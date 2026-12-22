const paths={
pen:'M15 5l4 4M5 15L17 3a1.5 1.5 0 012 0l2 2a1.5 1.5 0 010 2L9 19l-6 2z M13 21h8',
books:'M4 4v16M8 4v16M12 6v14M16 4l5 15',
gear:'M10 2h4l.7 2.3 2 .9 2.4-.6 2 3.5-1.6 1.8v4.2l1.6 1.8-2 3.5-2.4-.6-2 .9L14 22h-4l-.7-2.3-2-.9-2.4.6-2-3.5 1.6-1.8V9.9L3 8.1l2-3.5 2.4.6 2-.9z M15.5 12a3.5 3.5 0 11-7 0 3.5 3.5 0 017 0',
sliders:'M4 6h5m4 0h7M4 12h10m4 0h2M4 18h2m4 0h10M13 6a2 2 0 11-4 0 2 2 0 114 0M18 12a2 2 0 11-4 0 2 2 0 114 0M10 18a2 2 0 11-4 0 2 2 0 114 0',
reset:'M3 5v5h5M3 10a9 9 0 119 11 9 9 0 01-8-5',
bulb:'M9 17c0-3-4-4-4-8a7 7 0 1114 0c0 4-4 5-4 8zM10 21h4',
doc:'M6 2h8l5 5v15H5V2zM14 2v6h5M9 12h6M9 16h5',down:'M6 9l6 6 6-6',
globe:'M22 12a10 10 0 11-20 0 10 10 0 1120 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
photo:'M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2M4 18l5-5 3 3 5-6 4 5M10 8a1.5 1.5 0 11-3 0 1.5 1.5 0 113 0',
spark:'M10 3Q11 12 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 3ZM19 2v6M16 5h6',
eye:'M2 12q10-16 20 0-10 16-20 0M15 12a3 3 0 11-6 0 3 3 0 116 0',copy:'M8 8h13v13H8zM4 16H3V3h13v1',
save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M8 21v-7h8v7',
wp:'M22 12A10 10 0 112 12a10 10 0 1120 0M4 8h4M6 8l4 11 3-8M10 8h4M12 8l4 11 2-8q1-3-1-4',
x:'M6 6l12 12M6 18L18 6',clock:'M22 12A10 10 0 112 12a10 10 0 1120 0M12 6v6l4 2'}
const icon=(n,w=18)=>'<svg width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[n]+'"/></svg>'
const $=id=>document.getElementById(id)
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon))
let cfg={text:'gemini-3.5-flash-lite',image:'gemini-3.1-flash-image'},doc,editing=false,dirty=false,busy=false,group,timer
async function api(op,data={}){
 const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','x-ink':'1'},body:JSON.stringify({op,...data})})
 const j=await r.json().catch(()=>({error:'連線中斷（HTTP '+r.status+'），請到文章庫及 WordPress 確認狀態。'}))
 if('searchPause' in j)searchState(j.searchPause)
 if(j.expired)rememberRetry(null)
 if(j.error)throw Object.assign(Error(j.error),{code:j.code,delay:j.delay,resume:j.resume})
 return j
}
function toast(v){clearTimeout(timer);$('toast').textContent=v;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,5200)}
function message(v){$('progress').textContent=v}
function disable(){
 for(const i of ['resume','preview','edit','save','publish','generate','ideas','libTab','connect','reset','copy'])$(i).disabled=busy
 if(doc?.published)$('edit').disabled=$('save').disabled=true
 for(const name of seoKeys)$(name).disabled=busy||!!doc?.published
 const label=doc?.published?'檢視 WordPress':doc?.post?'更新 WordPress 草稿':'存到 WordPress 草稿'
 const span=$('publish').querySelector('span')
 span.textContent=$('publish').title=label
 span.dataset.short=doc?.published?'檢視':doc?.post?'更新草稿':'送草稿'
 $('publish').setAttribute('aria-label',label)
}
async function task(f){
 if(busy)return
 busy=true;disable()
 try{await f()}catch(e){message(e.message);toast(e.message)}finally{busy=false;disable()}
}
let pauseTimer
function searchState(limit){
 clearTimeout(pauseTimer)
 const field=$('search'),hint=$('searchHint')
 const ms=limit?.until-Date.now()
 if(ms>0){
  field.checked=false
  field.disabled=true
  const until=new Date(limit.until).toLocaleString('zh-TW',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})
  hint.textContent='搜尋暫停至 '+until+'。'+limit.reason+'仍可直接寫稿。'
  pauseTimer=setTimeout(()=>searchState(limit),Math.min(ms+100,2147483647))
 }else{
  field.disabled=false
  hint.textContent='搜尋受限時，會自動略過搜尋並繼續寫稿。'
 }
}
function showModel(){
 if(doc)showSEO()
 $('model').innerHTML=icon('spark',15)+esc(cfg.text.replace('gemini-','Gemini ').replaceAll('-',' ').replace(/\b[a-z]/g,s=>s.toUpperCase()))
 $('connect').title=cfg.wp?cfg.site:'設定 Gemini 與 WordPress'
}
function wpFeedback(){
 let site=''
 try{site=wpHost($('site').value)}catch{}
 $('profileHint').hidden=!site
 if(site)$('profile').href=site+'/wp-admin/profile.php#application-passwords-section'
 else $('profile').removeAttribute('href')
 const retain=cfg.wp&&site===cfg.site&&$('user').value.trim()===cfg.user
 const pass=wpPassword($('pass').value)
 $('pass').placeholder=retain?'已儲存，留白保留密碼':'xxxx xxxx xxxx xxxx xxxx xxxx'
 const error=!pass&&retain?'':wpFormat(pass)
 $('passHint').textContent=pass?(error?'已輸入 '+pass.length+' 碼。'+error:'格式正確，共 24 碼。請測試連線確認。'):retain?'沿用已儲存的應用程式密碼。':'共 6 組，每組 4 碼。可直接貼上含空格的密碼。'
 $('passHint').style.color=pass&&error?'#ad360b':''
 return error
}
for(const id of ['site','user','pass'])$(id).oninput=()=>{$('message').textContent='';wpFeedback()}
function modal(g){
 if(!$('settings').open)$('settings').showModal()
 group=g
 $('continuePublish').hidden=true
 $('connectionHint').hidden=true
 const wp=g==='wp'
 $('googleTab').classList.toggle('active',!wp);$('wpTab').classList.toggle('active',wp)
 $('wpForm').hidden=!wp;$('googleForm').hidden=wp
 $('site').value=cfg.site||'';$('user').value=cfg.user||''
 $('pass').value=$('key').value=''
 $('key').placeholder=cfg.google?'已儲存，留白保留金鑰':'貼上 API 金鑰'
 if(wp)wpFeedback()
 $('textModel').value=cfg.text;$('imageModel').value=cfg.image
 $('unlink').hidden=!cfg[g];$('message').textContent=cfg[g]?'已連線':''
}
$('connect').onclick=()=>modal(cfg.google?'wp':'google')
$('googleTab').onclick=()=>modal('google');$('wpTab').onclick=()=>modal('wp')
document.querySelector('.close').onclick=()=>$('settings').close()
$('settings').onclose=()=>{returnToPublish=false;$('key').value=$('pass').value=''}
async function setup(e){
 e.preventDefault()
 const unlink=e.target===$('unlink')
 if(unlink&&!confirm('確定移除這組串接資料？'))return
 const g=group
 if(!unlink&&g==='wp'){
  const problem=wpFeedback()
  if(problem){$('message').textContent=problem;$('pass').focus();return}
 }
 $('message').textContent='正在檢查…'
 const controls=document.querySelectorAll('dialog button:not(.close)')
 controls.forEach(x=>x.disabled=true)
 try{
 cfg=await api(unlink?'disconnect':'setup',{group:g,...unlink?{}:g==='wp'?{site:$('site').value,user:$('user').value,pass:$('pass').value}:{key:$('key').value,text:$('textModel').value,image:$('imageModel').value}})
 showModel()
 if(g==='google')await api('home')
 if($('settings').open){
  modal(g)
  $('message').textContent=unlink?'已移除串接':'連線成功，已加密儲存。'
  if(g==='wp'&&returnToPublish&&cfg.wp){
   $('continuePublish').hidden=false
   $('continuePublish').scrollIntoView({block:'nearest'})
  }
 }
 }catch(err){$('message').textContent=err.message;$('message').focus()}
 finally{controls.forEach(x=>x.disabled=false)}
}
$('googleForm').onsubmit=$('wpForm').onsubmit=$('unlink').onclick=setup
function demo(){return fromAI(sample,demoSources.map(url=>({url})),[],{count:2,format:'guide',demo:true,topic:'連鎖門市 GEO'})}
const seoKeys=['slug','seoTitle','seoDescription']
function showSEO(){
 const slug=slugOf(doc.slug)||slugOf(doc.topic)||slugOf(doc.title)
 const base=doc.dest||cfg.site||''
 const url=doc.wpTemplate?.includes('%postname%')?doc.wpTemplate.replace('%postname%',slug):base+'/'+slug+'/'
 $('slugLabel').textContent='/'+slug+'/'
 $('permalink').textContent='預估網址　'+url
 $('titleCount').textContent=Array.from(doc.seoTitle).length+' 字'
 $('descCount').textContent=Array.from(doc.seoDescription).length+' 字'
}
for(const name of seoKeys)$(name).oninput=()=>{
 if(busy||doc.published)return
 doc[name]=$(name).value;dirty=true
 $('meta').firstChild.textContent='尚未儲存'
 showSEO()
}
function paint(d,edit=false){
 doc=d;editing=edit
 const defaults=seoFields(d)
 for(const name of seoKeys)$(name).value=d[name]??=defaults[name]
 showSEO()
 $('title').textContent=d.title;$('title').contentEditable=edit?'plaintext-only':'false'
 $('content').innerHTML=render(d,false,edit)
 const count=$('content').textContent.replace(/\s/g,'').length
 $('meta').innerHTML='<b>'+(!d.id?'示範文章':d.published?'已發布':dirty?'尚未儲存':d.wpEdit?'曾存至 WordPress':'草稿')+'</b><span>'+icon('doc',15)+count.toLocaleString('en-US')+' 字</span><span>'+icon('clock',15)+'約 '+Math.ceil(count/500)+' 分鐘</span>'
 $('wpEditor').hidden=!link(d.wpEdit)
 $('wpEditor').href=link(d.wpEdit)||'#'
 $('note').textContent=[edit?'直接點選標題、段落、表格或 FAQ 修改文字，完成後請存入文章庫。':'',d.notice,d.wpWarning,d.schemaWarning?'WordPress 可能過濾了 JSON-LD，請在網站檢查結構化資料。':''].filter(Boolean).join(' ')
 $('preview').classList.toggle('active',!edit);$('edit').classList.toggle('active',edit)
 disable()
}
document.querySelector('article').oninput=e=>{
 if(!editing)return
 const el=e.target
 if(el.id==='title')doc.title=el.innerText
 else{
 const {i,k}=el.dataset,b=doc.blocks[i]
 if(!b)return
 if(['q','v'].includes(k))b[k]=el.innerText
 else if(k.includes('-')){let [x,y]=k.split('-');b.v[x][y]=el.innerText}
 else b.v[k]=el.innerText
 }
 dirty=true;$('meta').firstChild.textContent='尚未儲存'
}
function canLeave(){return !dirty||confirm('還有未儲存的修改，要放棄修改嗎？')}
window.onbeforeunload=e=>{if(dirty||busy){e.preventDefault();e.returnValue=''}}
$('edit').onclick=()=>paint(doc,true);$('preview').onclick=()=>paint(doc)
$('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(doc.title+'\n\n'+$('content').innerText);toast('已複製文章文字')}catch{toast('瀏覽器無法存取剪貼簿，請選取內容複製。')}
}
async function save(){
 if(!doc.title.trim())throw Error('請輸入標題。')
 if(doc.slug&&!slugOf(doc.slug))throw Error('請輸入有效的文章網址代稱。')
 if(!doc.id){doc.id=(await api('sample')).id;doc.sample=true}
 if(editing)paint(doc)
 const updated=await api('save',{id:doc.id,title:doc.title,blocks:doc.blocks,slug:doc.slug,seoTitle:doc.seoTitle,seoDescription:doc.seoDescription})
 dirty=false;paint(updated)
}
$('save').setAttribute('aria-label','存入文章庫')
$('save').onclick=()=>task(async()=>{await save();toast('草稿已存入文章庫')})
const delivery=$('delivery')
let returnToPublish=false
function publishView(label,detail,mode='busy'){
 if(!delivery.open)delivery.showModal()
 $('deliveryTitle').textContent=label
 $('deliveryText').textContent=detail
 $('deliveryName').textContent=doc.title
 $('deliveryClose').hidden=mode==='busy'
 $('deliveryClose').textContent=mode==='confirm'?'返回編輯':'關閉'
 $('deliveryYes').hidden=mode!=='confirm'
 $('deliverySite').hidden=mode!=='success'
 $('deliverySite').href=mode==='success'?link(doc.published||doc.wpEdit):'#'
 $('deliverySite').textContent=doc.published?'查看已發布文章':'開啟 WordPress 草稿'
 $('deliverySettings').hidden=mode!=='error'
 delivery.dataset.mode=mode
}
delivery.oncancel=e=>{if(delivery.dataset.mode==='busy')e.preventDefault()}
$('deliveryClose').onclick=()=>delivery.close()
function openSetupForPost(reason){
 delivery.close()
 returnToPublish=true
 modal('wp')
 $('connectionHint').textContent=reason
 $('connectionHint').hidden=false
}
$('deliverySettings').onclick=()=>openSetupForPost('請測試 WordPress 連線。成功後可以回到這篇文章確認送出草稿。')
function beginPublish(afterSetup=false){
 if(busy||delivery.open)return
 if(doc.published){publishView('文章已發布',doc.published,'success');return}
 const previous=cfg.wp?cfg.site:''
 publishView('確認 WordPress 連線','正在讀取最新的串接設定…')
 return task(async()=>{
  try{
   const status=await api('destination')
   cfg={...cfg,...status};showModel()
   if(!cfg.wp)return openSetupForPost('尚未連線 WordPress。請先測試並儲存，成功後可繼續傳送本篇草稿。')
   const missing=doc.blocks.some(b=>b.t==='pic'&&!b.src)
   const warnings=[
    !doc.id||doc.sample?'這是示範文章，請確認要將範例存為 WordPress 草稿。':'',
    doc.searchSkipped?'本篇未連網查證，請先核對文章內容。':'',
    missing?'部分圖片尚未生成，繼續將略過缺少的圖片。':''
   ].filter(Boolean)
   if(warnings.length||afterSetup||previous!==cfg.site){
    publishView('確認儲存 WordPress 草稿',['草稿將存至　'+cfg.site,...warnings].join('\n'),'confirm')
    return
   }
   await sendArticle()
  }catch(err){publishView('未能確認連線',err.message,'error')}
 })
}
async function sendArticle(){
 let phase='儲存 InkDay 草稿'
 try{
  publishView(phase,'正在保留最新的修改…')
  await save()
  phase='儲存 WordPress 草稿'
  publishView(phase,'正在上傳圖片並儲存草稿到 '+cfg.site+'。請保持頁面開啟。')
  const result=await api('draft',{id:doc.id,site:cfg.site})
  paint(result)
  message('已存為 WordPress 草稿，尚未公開。')
  const detail=[cfg.site+' · 草稿 #'+result.post,'請到 WordPress 檢查後手動發布。',result.wpWarning||'網址代稱與 Yoast 標題、描述已同步。',result.schemaWarning?'請檢查 WordPress 是否保留 JSON-LD。':''].filter(Boolean).join('\n')
  publishView('已存為 WordPress 草稿',detail,'success')
 }catch(err){
  const info=err.message||'請稍後查看文章庫及 WordPress 紀錄。'
  message(info)
  publishView(phase+'未完成',info,'error')
 }
}
$('deliveryYes').onclick=()=>{
 if(!busy&&delivery.open&&delivery.dataset.mode==='confirm')return task(sendArticle)
}
$('publish').onclick=()=>beginPublish()
$('continuePublish').onclick=()=>{
 if(busy||!cfg.wp)return
 $('settings').close()
 beginPublish(true)
}
$('format').onchange=()=>{$('formatHint').textContent=$('format').value==='guide'?'約 3,500～4,500 字 · 含比較表及 8 題 FAQ':'約 1,500 字 · 含 3 題 FAQ'}
$('count').onclick=e=>{if(e.target.tagName==='BUTTON')for(const b of $('count').children){b.classList.toggle('active',e.target===b);b.setAttribute('aria-pressed',String(e.target===b))}}
$('reset').onclick=()=>{$('form').reset();$('format').onchange();$('count').lastChild.click();$('suggestions').replaceChildren();message('')}
$('ideas').onclick=()=>{
 if(!$('topic').reportValidity())return
 if(!cfg.google)return modal('google')
 task(async()=>{
 message('搜尋延伸關鍵字中…')
 const items=await api('ideas',{topic:$('topic').value})
 $('suggestions').replaceChildren(...items.map(s=>{const b=document.createElement('button');b.type='button';b.textContent=s;b.onclick=()=>{$('topic').value=s;$('suggestions').replaceChildren()};return b}))
 message('已取得 Gemini 建議，點選上方主題套用。')
 })
}
$('content').onclick=e=>{
 const i=e.target.dataset.picture;if(i===undefined||busy)return
 if(!cfg.google)return modal('google')
 task(async()=>{if(dirty)await save();message('正在建立圖片…');paint(await api('image',{id:doc.id,i}));message('已儲存圖片。')})
}
let retryDraft=null
function rememberRetry(saved){
 retryDraft=saved
 $('resume').hidden=!saved
 if(saved){
  const t=new Date(saved.expires).toLocaleTimeString('zh-TW',{hour:'2-digit',minute:'2-digit',hour12:false})
  $('resume').textContent='繼續上次寫作 · '+saved.opt.topic.slice(0,16)+'（至 '+t+'）'
  $('resume').title=saved.opt.topic
 }
}
function waitForWriter(seconds,attempt){
 return new Promise(resolve=>{
  const cancel=$('stopRetry')
  cancel.hidden=false
  const finish=go=>{clearInterval(interval);cancel.hidden=true;cancel.onclick=null;resolve(go)}
  const until=Date.now()+1000*seconds
  const update=()=>{
   const left=Math.ceil((until-Date.now())/1000)
   if(left<=0)return finish(true)
   message('Gemini 暫時忙碌，'+left+' 秒後重試寫作（'+attempt+'/2）。')
  }
  const interval=setInterval(update,500)
  cancel.onclick=()=>finish(false)
  update()
 })
}
$('resume').onclick=()=>{
 if(!retryDraft||busy)return
 if(Date.now()>=retryDraft.expires){rememberRetry(null);return message('暫存已過期，請重新生成。')}
 if(!cfg.google)return modal('google')
 if(!canLeave())return
 const {opt,token}=retryDraft
 $('topic').value=opt.topic
 $('audience').value=opt.audience||''
 $('format').value=opt.format
 $('format').onchange()
 $('count').children[opt.count]?.click()
 generate(opt,token)
}
$('form').onsubmit=e=>{
 e.preventDefault()
 if(!cfg.google)return modal('google')
 if(!canLeave())return
 const opts={topic:$('topic').value,format:$('format').value,audience:$('audience').value,count:+$('count').querySelector('.active').textContent,search:$('search').checked,searchPaused:$('search').disabled}
 generate(opts)
}
function generate(opts,token){
 task(async()=>{
 if(editing)paint(doc)
 message(token?'正在接續上次寫作…':opts.search?'正在搜尋資料與撰寫文章…':'Gemini 正在撰寫文章…')
 const d=await requestDraft(token?{resume:token}:opts,body=>api('generate',body),rememberRetry,waitForWriter,message)
 if(token||retryDraft?.opt.topic===opts.topic)rememberRetry(null)
 dirty=false;paint(d)
 let n=0
 for(const [i,b] of d.blocks.entries())if(b.t==='pic'){
 message('文字已存入文章庫，正在生成圖片 '+(++n)+' / '+opts.count)
 try{paint(await api('image',{id:d.id,i}))}catch(err){message('文章已生成。'+err.message+' 可在文中重試圖片。');toast('文章已生成，圖片尚未齊全');return}
 }
 message(d.searchSkipped?'文章已生成並儲存，請查核外部資料。':'文章已生成，草稿已存入文章庫。');toast(d.searchSkipped?'文章已生成 · 已略過搜尋':'文章已生成')
 if(innerWidth<890)document.querySelector('.paper').scrollIntoView()
 })
}
function library(show){
 $('library').hidden=!show;$('desk').hidden=show;$('libTab').classList.toggle('on',show);$('writeTab').classList.toggle('on',!show);window.scrollTo(0,0)
}
$('writeTab').onclick=()=>library(false)
$('libTab').onclick=()=>task(async()=>{
 const {list}=await api('home')
 $('list').innerHTML=list.length?list.map(d=>'<button class="entry" data-id="'+esc(d.id)+'">'+esc(d.title)+'<span>'+(d.published?'已發布':d.post?'已連結 WordPress':'草稿')+' · '+new Date(d.changed).toLocaleDateString('zh-TW')+'</span></button>').join(''):'<p class="empty">還沒有文章。生成或儲存一篇草稿後，就會出現在這裡。</p>'
 library(true)
})
$('list').onclick=e=>{
 const id=e.target.closest('button')?.dataset.id
 if(id&&canLeave())task(async()=>{const d=await api('get',{id});dirty=false;paint(d);$('topic').value=d.topic;message('');library(false)})
}
$('new').onclick=()=>{if(canLeave()){dirty=false;$('reset').click();paint(demo());library(false);$('topic').focus()}}
paint(demo());showModel()
api('home').then(r=>{cfg=r.settings;showModel();if(!busy&&r.resume)rememberRetry(r.resume)}).catch(e=>message(e.message))
