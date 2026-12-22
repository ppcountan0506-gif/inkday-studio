import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {Script} from 'node:vm'
import app from '../worker/index.js'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_studio.sql','utf8'))
const env={DB:{prepare:s=>({bind:(...v)=>({first:()=>db.prepare(s).get(...v),run:()=>({meta:db.prepare(s).run(...v)}),all:()=>({results:db.prepare(s).all(...v)})})})},VAULT_KEY:btoa('T'.repeat(32)),BUCKET:{put(){},get(){return {arrayBuffer:()=>new ArrayBuffer(20),httpMetadata:{contentType:'image/png'}}}}}
let page=await (await app.fetch(new Request('https://ink.test/'),env)).text()
assert.equal(page.split('</script>').length,2)
const client=page.split('<script>')[1].split('</script>')[0]
new Script(client)
for(const [,name] of client.matchAll(/\$\('([a-zA-Z]+)'\)/g))assert(page.includes('id="'+name+'"'),name)
let drafts=0,pubs=0,img=0,bad=true,wpStatus='draft',modified='first',bridge=true
const sample=JSON.parse(readFileSync('assets/sample.json','utf8'))
global.fetch=async (url,opts)=>{
 const ret=x=>Response.json(x)
 if(url.includes('googleapis.com')){
 if(!url.includes('generateContent'))return ret({name:'model'})
 let payload=JSON.parse(opts.body)
 if(payload.tools)return ret({candidates:[{content:{parts:[{text:'測試'}]},groundingMetadata:{groundingChunks:[{web:{uri:'https://example.com/ref'}}]}}]})
 if(payload.generationConfig?.imageConfig){
 if(bad){bad=false;return ret({error:'busy'})}
 return ret({candidates:[{content:{parts:[{inlineData:{data:btoa('test'),mimeType:'image/png'}}]}}]})
 }
 return ret({candidates:[{content:{parts:[{text:JSON.stringify(sample)}]}}]})
 }
 assert.equal(url.split('/')[2],'wp.test')
 if(url.includes('users/me'))return ret({id:4,capabilities:{edit_posts:true,upload_files:true}})
 if(url.includes('posts?'))return ret([])
 if(url.includes('media?'))return ret({id:++img,source_url:'https://wp.test/image.png'})
 if(url.includes('media/'))return ret({})
 if(opts.method==='GET'&&url.includes('posts/1?'))return ret({id:1,status:wpStatus,modified_gmt:modified})
 const post=JSON.parse(opts.body)
 assert.equal(post.status,'draft')
 assert.equal(post.slug,'台灣-geo-guide')
 await new Promise(resolve=>setTimeout(resolve,10))
 if(url.endsWith('posts'))return ret({id:++drafts,status:'draft',modified_gmt:modified})
 assert.deepEqual(post.inkday_yoast,{title:'SEO 專用',description:'專用描述'})
 assert(post.content.includes('https://wp.test/image.png'))
 assert(post.content.includes('FAQPage'))
 assert(post.content.includes('https://example.com/ref'))
 assert(post.content.includes('</script>'))
 pubs++
 return ret({id:1,status:'draft',slug:post.slug,modified_gmt:modified,inkday_yoast:bridge?post.inkday_yoast:undefined,content:{raw:post.content}})
}
async function api(op,body={},who='test'){
 const r=await app.fetch(new Request('https://ink.test/api',{method:'POST',headers:{'oai-authenticated-user-id':who,origin:'https://ink.test','x-ink':'1'},body:JSON.stringify({op,...body})}),env)
 let data=await r.text()
 assert(!data.includes('secretTest'))
 return JSON.parse(data)
}
assert((await api('home',{},'')).error)
assert((await api('setup',{group:'google',key:'secretTest',text:'gemini-3.5-flash-lite',image:'gemini-3.1-flash-image'})).google)
const wp={group:'wp',site:'https://wp.test',user:'test',pass:'abcd EFgh 1234 ijkl MNop 5678'}
const normal=global.fetch
let wpCalls=0
global.fetch=async (url,options)=>{
 wpCalls++
 assert.equal(url,'https://wp.test/wp-json/wp/v2/users/me?context=edit&_fields=id,capabilities')
 assert.equal(options.headers.Authorization,'Basic '+btoa('test:abcdEFgh1234ijklMNop5678'))
 assert.equal(options.redirect,'manual')
 return normal(url,options)
}
for(const pass of ['','short','abc!'.repeat(6)]){
 assert((await api('setup',{...wp,pass})).error.includes('應用程式密碼'))
}
assert.equal(wpCalls,0)
assert((await api('setup',{...wp,site:'https://wp.test/'})).wp)
assert.equal(wpCalls,1)
assert((await api('setup',{...wp,pass:''})).wp)
assert((await api('setup',{...wp,pass:'',site:'https://elsewhere.test'})).error)
assert.equal(wpCalls,2)
for(const [code,msg] of [['rest_not_logged_in','Authorization'],['incorrect_password','未接受'],['invalid_username','登入帳號'],['application_passwords_disabled_for_user','未啟用'],['other','未通過身分驗證']]){
 global.fetch=async()=>Response.json({code,message:'secretTest'},{status:401})
 assert((await api('setup',wp)).error.includes(msg))
}
global.fetch=async()=>Response.json({id:4,capabilities:{edit_posts:true}})
assert((await api('setup',wp)).error.includes('上傳媒體'))
global.fetch=normal
assert((await api('home')).settings.wp)
console.log('PASS WordPress password format, correct Basic header, origin binding, 401 reasons, capability checks')
assert(!db.prepare("SELECT data FROM studio WHERE id='config'").get().data.includes('secretTest'))
assert((await api('setup',{...wp,site:'http://wp.test'})).error)
const d=await api('generate',{topic:'GEO',count:2,format:'guide',search:true})
assert(d.id,JSON.stringify(d))
let id=d.id
assert((await api('get',{id},'another')).error)
assert.equal((await api('home')).list.length,1)
assert((await api('image',{id,i:1})).error)
for(const [i,b] of d.blocks.entries())if(b.t==='pic')assert((await api('image',{id,i})).blocks[i].src)
assert.equal((await api('save',{id,title:'新標題',blocks:d.blocks})).title,'新標題')
assert(d.seoTitle&&d.seoDescription&&d.slug)
const seo=await api('save',{id,title:'新標題',blocks:d.blocks,slug:'https://wp.test/blog/台灣-GEO_Guide/?ref=abc',seoTitle:'SEO 專用',seoDescription:'專用描述'})
assert.equal(seo.slug,'台灣-geo-guide')
assert.equal((await api('get',{id})).seoTitle,'SEO 專用')
const opts={id,site:wp.site}
const results=await Promise.all([api('draft',opts),api('draft',opts)])
assert(results.some(r=>r.wpEdit&&!r.wpWarning&&!r.published),JSON.stringify(results))
assert.equal(pubs,1)
assert((await api('publish',opts)).error)
bridge=false
assert((await api('draft',opts)).wpWarning.includes('Yoast'))
modified='edited'
assert((await api('draft',opts)).error.includes('已有修改'))
wpStatus='publish'
assert((await api('draft',opts)).error.includes('已不在草稿'))
assert.equal(drafts,1);assert.equal(img,2)
assert.equal((await api('sample')).blocks[1].src,'/sample0')
console.log('PASS page, encrypted credentials, isolation, generate, image retry, edit, slug, Yoast, draft-only, duplicate and stale checks, demo')
// Simulate Google's structured 429, omitted details, a second text limit and recovery.
const request=global.fetch
let searches=0,writes=0,blocked=true,denyText=false,searchCode=429
const now=Date.now()
let elapsed=0
Date.now=()=>now+elapsed
global.fetch=async (url,opts)=>{
 if(url.includes('generateContent')){
  const payload=JSON.parse(opts.body)
  if(payload.tools){
   searches++
   if(blocked)return Response.json({error:{message:'secretTest',details:[{retryDelay:'7.2s'},{violations:[{quotaId:'RequestsPerMinute'}]}]}},{status:searchCode,headers:{'Retry-After':'20'}})
  }else{
   writes++
   if(denyText)return Response.json({error:{message:'secretTest'}},{status:429})
   if(blocked){
    const input=JSON.parse(payload.contents[0].parts[0].text)
    assert.equal(input.urls.length,0)
    assert.equal(input.notes,'')
    assert(payload.systemInstruction.parts[0].text.includes('未連網查證'))
   }
  }
 }
 return request(url,opts)
}
const ask={topic:'測試',search:true,format:'guide',count:0}
const fallback=await api('generate',ask)
assert(fallback.searchSkipped && fallback.notice.includes('未連網查證'))
assert(!fallback.blocks.some(b=>b.t==='link'))
assert.equal(fallback.searchPause.until,now+20000)
assert.equal((await api('get',{id:fallback.id})).notice,fallback.notice)
assert.equal((await api('home')).list.length,3)
assert.equal((await api('home')).searchPause.reason,'已達每分鐘上限。')
assert((await api('generate',{...ask,search:false,searchPaused:true})).searchSkipped)
assert((await api('generate',ask)).searchSkipped)
assert.equal(searches,1);assert.equal(writes,3)
elapsed+=21000
assert.equal((await api('home')).searchPause,null)
blocked=false
assert((await api('generate',ask)).blocks.some(b=>b.t==='link'))
assert.equal(searches,2)
blocked=true;denyText=true
const both=await api('generate',ask)
assert(both.error.includes('生成文章')&&both.error.includes('429')&&both.error.includes('已略過搜尋'))
assert.equal(writes,5)
elapsed+=21000
searchCode=403
assert((await api('generate',ask)).error.includes('403'))
assert.equal(writes,5)
denyText=false
assert((await api('generate',{...ask,search:false})).id)
assert.equal(searches,4)
console.log('PASS search 429, clean draft, cooldown, expiry, two 429s, 403, search off')
global.fetch=async (url,opts)=>{
 if(url.includes('generateContent')&&JSON.parse(opts.body).tools)return Response.json({error:{code:429,status:'RESOURCE_EXHAUSTED'}},{status:429})
 return request(url,opts)
}
const generic=await api('generate',ask)
assert(generic.id && generic.searchSkipped)
assert.equal(generic.searchPause.until,Date.now()+300000)
assert(!generic.notice.includes('429'))
console.log('PASS generic RESOURCE_EXHAUSTED without retry info')

// Run the actual browser retry loop against the Worker with an accelerated clock.
const requestDraft=new Script(readFileSync('worker/retry.js','utf8')+'\nrequestDraft').runInThisContext()
elapsed+=310000
let plan=[],attempts=0,lookups=0,waits=[],resume
global.fetch=async (url,opts)=>{
 if(url.includes('generateContent')){
  const payload=JSON.parse(opts.body)
  if(payload.tools)lookups++
  else{
   attempts++
   const {status=200,retry,detail}=plan.shift()||{}
   if(status!==200)return Response.json({error:{message:'secretTest',details:detail?[{retryDelay:detail}]:[]}},{status,headers:retry?{'Retry-After':String(retry)}:{}})
  }
 }
 return request(url,opts)
}
async function send(params){
 const r=await api('generate',params)
 if(r.error)throw Object.assign(new Error(r.error),r)
 return r
}
const run=(opts=ask,cancel=false)=>requestDraft(opts,send,v=>resume=v,async s=>{waits.push(s);elapsed+=s*1000;return !cancel},()=>{})
plan=[{status:503},{status:503,detail:'10.2s',retry:10}]
let before=(await api('home')).list.length
const restored=await run()
assert(restored.id&&restored.blocks.some(b=>b.t==='link'&&b.url==='https://example.com/ref'))
assert.deepEqual(waits,[3,11])
assert.equal(lookups,1)
assert.equal(attempts,3)
assert.equal((await api('home')).list.length,before+1)
assert.equal((await api('home')).resume,null)
assert((await api('generate',{resume:resume.token})).expired)
plan=Array(3).fill({status:503});waits=[]
await assert.rejects(run(),/繼續上次寫作/)
assert.deepEqual(waits,[3,9])
assert.equal(attempts,6)
assert.equal((await api('home')).list.length,before+1)
const recovery=(await api('home')).resume
assert.equal(recovery.opt.topic,ask.topic)
assert.equal((await api('home',{},'other')).resume,null)
assert((await api('generate',{resume:recovery.token},'other')).expired)
assert((await run({resume:recovery.token})).id)
assert.equal(lookups,2)
plan=[{status:503,retry:60}];waits=[]
await assert.rejects(run(),/60 秒/)
assert.equal(waits.length,0)
assert((await api('generate',{resume:resume.token})).error.includes('60 秒'))
elapsed+=1801000
assert.equal((await api('home')).resume,null)
plan=[{status:503}]
await assert.rejects(run(ask,true),/停止/)
assert.deepEqual(waits,[3])
for(const status of [400,403,429]){
 plan=[{status}];waits=[]
 await assert.rejects(run(),new RegExp('HTTP '+status))
 assert.equal(waits.length,0)
}
assert.equal(pubs,2)
console.log('PASS writing 503: bounded retries, Retry-After, cache reuse, recovery, isolation, expiry, cancel, no replay of other failures')

// Exercise the shipped click handlers with a minimal DOM and no browser confirm().
const nodes=new Map()
function element(name){
 if(!nodes.has(name))nodes.set(name,{
  name,firstChild:{},style:{},dataset:{},classList:{toggle(){}},querySelector:element,
  open:false,showModal(){assert(!this.open);this.open=true},
  close(){this.open=false;this.onclose?.()},removeAttribute(){},setAttribute(){},scrollIntoView(){},focus(){},
  _text:'',get textContent(){return this._text},set textContent(s){this._text=s}
 })
 return nodes.get(name)
}
let connected=false, published=0, saveCalls=0, savedDoc, requestFailure=false
const settings=()=>({wp:connected,site:connected?'https://wp.test':'',text:'gemini-test',image:'gemini-image',google:true})
async function simulate(path,req){
 const {op}=JSON.parse(req.body)
 if(op==='home')return Response.json({settings:settings()})
 if(op==='destination')return Response.json({wp:connected,site:settings().site})
 if(op==='setup'){connected=true;return Response.json(settings())}
 if(op==='sample')return Response.json({id:'step1'})
 if(op==='save'){saveCalls++;savedDoc=JSON.parse(req.body);return Response.json(savedDoc)}
 if(op==='draft'){
  if(requestFailure)return Response.json({error:'建立 WordPress 草稿失敗。WordPress HTTP 401'},{status:400})
  published++;return Response.json({...savedDoc,wpEdit:'https://wp.test/wp-admin/post.php?post=1&action=edit',post:1})
 }
 throw Error('Unexpected operation')
}
const context={fetch:simulate,URL,document:{getElementById:element,querySelectorAll:()=>[],querySelector:element},window:{},setTimeout(){},clearTimeout(){}}
new Script(client).runInNewContext(context)
await new Promise(ok=>setImmediate(ok))
element('seoTitle').value='測試 SEO 標題'
element('seoTitle').oninput()
element('preview').onclick()
assert.equal(element('seoTitle').value,'測試 SEO 標題')
await element('publish').onclick()
assert.equal(element('settings').open,true)
assert.equal(element('connectionHint').hidden,false)
element('user').value='test'
element('site').value='https://wp.test'
element('pass').value=wp.pass
await element('wpForm').onsubmit({preventDefault(){},target:element('wpForm')})
assert.equal(element('continuePublish').hidden,false)
element('continuePublish').onclick()
await new Promise(ok=>setImmediate(ok))
assert.equal(element('delivery').dataset.mode,'confirm')
assert.equal(published,0)
element('deliveryClose').onclick()
new Script("paint({...doc,id:'real',blocks:[...doc.blocks,{t:'pic',src:'',v:'photo'}]})").runInNewContext(context)
await element('publish').onclick()
assert(element('deliveryText').textContent.includes('圖片'))
assert.equal(published,0)
requestFailure=true
await element('deliveryYes').onclick()
assert.equal(element('delivery').dataset.mode,'error')
assert(element('deliveryText').textContent.includes('401'))
element('deliveryClose').onclick()
requestFailure=false
await element('publish').onclick()
await Promise.all([element('deliveryYes').onclick(),element('deliveryYes').onclick()])
assert.equal(published,1)
assert.equal(savedDoc.seoTitle,'測試 SEO 標題')
assert(element('deliveryTitle').textContent.includes('草稿'))
assert.equal(element('delivery').dataset.mode,'success')
assert.equal(element('deliverySite').href,'https://wp.test/wp-admin/post.php?post=1&action=edit')
element('deliveryClose').onclick()
new Script("paint({...doc,id:'real2',published:'',blocks:doc.blocks.filter(b=>b.t!=='pic')})").runInNewContext(context)
await element('publish').onclick()
assert.equal(published,2)
assert.equal(saveCalls,3)
console.log('PASS draft handlers: missing settings, reconnect, cancel, missing photo, 401, success, double click, standard one click')
