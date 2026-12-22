const esc=v=>String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]))
function link(s){try{const u=new URL(s);if(['https:','http:'].includes(u.protocol)&&!u.username&&!u.password)return u.href}catch{}return ''}
const demoSources=['https://support.google.com/business/answer/3039617?hl=zh-Hant','https://developers.google.com/search/docs/appearance/ai-features?hl=zh-tw','https://developers.google.com/search/docs/appearance/structured-data/local-business?hl=zh-tw','https://support.google.com/analytics/answer/12923437?hl=zh-Hant']
function slugOf(value){
 let s=String(value||'').trim()
 if(/^https?:\/\//i.test(s)){
  try{s=new URL(s).pathname}catch{return ''}
 }
 s=s.split(/[?#]/)[0].split('/').filter(Boolean).pop()||''
 try{s=decodeURIComponent(s)}catch{}
 return Array.from(s.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-')).slice(0,90).join('').replace(/^-+|-+$/g,'')
}
function seoFields(a){
 const clean=(s,max)=>Array.from(String(s||'').replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim()).slice(0,max).join('')
 return {slug:slugOf(a.slug)||slugOf(a.topic)||slugOf(a.title),seoTitle:clean(a.seoTitle,150)||clean(a.title,150),seoDescription:clean(a.seoDescription,320)||clean(a.excerpt,320)}
}
function fromAI(a,urls,related,opt){
 const b=[],add=(t,v)=>b.push({t,v}),pic=(i,n)=>{if(opt.count>n)b.push({t:'pic',prompt:a.sections[i].image,v:a.sections[i].alt,src:opt.demo?'/sample'+n:''})}
 function table(cols,fields,rows){add('table',[cols,...rows.map(r=>fields.map(k=>r[k]))])}
 add('p',a.intro);pic(0,0)
 if(a.scenario)add('p',a.scenario)
 if(a.diagnosis){add('h2','先判斷你的狀況');table(['目前狀況','可能原因','先怎麼確認'],['signal','cause','action'],a.diagnosis)}
 a.sections.forEach((s,i)=>{
  add('h2',s.h2);add('p',s.summary);if(i===2)pic(i,1)
  add('h3',s.h3)
  if(s.steps){add('list',s.steps);add('quote','情境示例　'+s.example);add('p','如何驗收　'+s.check)}else add('p',s.body)
  if(urls[s.source])b.push({t:'link',v:'參考資料 · '+(urls[s.source].title||new URL(urls[s.source].url).host),url:urls[s.source].url})
 })
 if(a.options){
  add('h2',a.comparison_title);table(['選項','適合情境','限制與取捨'],['name','fit','limit'],a.options)
  add('h2',a.plan_title);table(['階段','執行內容','驗收方式'],['phase','task','result'],a.plan)
  add('h2','五個常見誤區');add('list',a.mistakes.map(m=>m.error+'。'+m.fix))
 }
 add('h2','常見問題');a.faq.forEach(f=>b.push({t:'faq',q:f.q,v:f.a}))
 if(a.conclusion){add('h2','結論');add('p',a.conclusion)}
 const r=related.find(r=>r.id===a.related);if(r)b.push({t:'link',v:'延伸閱讀 · '+r.title,url:r.url})
 return {...seoFields({...a,topic:opt.topic,excerpt:a.intro,slug:opt.demo?"local-geo-guide":a.slug}),title:a.title,blocks:b,topic:opt.topic,format:opt.format,excerpt:a.intro}
}
function render(d,wp=false,editing=false){
 const cell=(v,i,k,tag)=>'<'+tag+(editing?' contenteditable="plaintext-only" data-i="'+i+'" data-k="'+k+'"':'')+'>'+esc(v).replaceAll('\n','<br>')+'</'+tag+'>'
 return d.blocks.map(({t,v,q,url,src,media},i)=>{
 if(t==='list')return '<ol>'+v.map((s,k)=>cell(s,i,k,'li')).join('')+'</ol>'
 if(t==='table')return '<div class="tablewrap" style="overflow-x:auto"><table>'+v.map((r,x)=>'<tr>'+r.map((s,y)=>cell(s,i,x+'-'+y,x?'td':'th')).join('')+'</tr>').join('')+'</table></div>'
 if(t==='faq')return cell(q,i,'q','h3')+cell(v,i,'v','p')
 if(t==='pic'){
  let path=wp?link(media?.url):(/^\/(sample[01]|file\/[a-f0-9-]+)$/.test(src)?src:'')
  return path?'<figure><img alt="'+esc(v)+'" src="'+esc(path)+'" style="height:auto;max-width:100%"><figcaption>AI 生成示意圖</figcaption></figure>':wp?'':'<button class="retry" data-picture="'+i+'">＋ 生成段落圖片</button>'
 }
 if(t==='link')return link(url)?'<p><a href="'+esc(link(url))+'" target="_blank" rel="noreferrer">'+esc(v)+'</a></p>':''
 return cell(v,i,'v',t==='quote'?'blockquote':['h2','h3'].includes(t)?t:'p')
 }).join('\n')
}
function schema(d){
 const faq=d.blocks.filter(b=>b.t==='faq').map(b=>({'@type':'Question',name:b.q,acceptedAnswer:{'@type':'Answer',text:b.v}}))
 return '<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@graph':[{'@type':'BlogPosting',headline:d.title,description:d.excerpt,inLanguage:'zh-TW',image:d.blocks.filter(b=>b.media).map(b=>b.media.url)},...(faq.length?[{'@type':'FAQPage',mainEntity:faq}]:[])]}).replaceAll('<','\\u003c')+'<\/script>'
}

function wpHost(v){
 let u;try{u=new URL(v)}catch{throw new Error('請填入完整的 WordPress 網址，例如 https://example.com',{cause:'client'})}
 if(u.protocol!=='https:'||u.port||u.username||u.password||u.search||u.hash||!/^([a-z\d-]+\.)+[a-z]{2,}$/.test(u.hostname)||/\.(local|internal|localhost)$/.test(u.hostname))throw new Error('請使用公開的 HTTPS 網站首頁網址',{cause:'client'})
 return u.href.replace(/\/(wp-admin\/?)?$/,'')
}

function wpPassword(value){
 return String(value||'').replace(/\s/g,'')
}
function wpFormat(value){
 const pass=wpPassword(value)
 if(!pass)return '請貼上 WordPress 為 InkDay 產生的應用程式密碼。'
 if(!/^[a-zA-Z0-9]{24}$/.test(pass))return '應用程式密碼應為 24 個英數字，空格不計。請複製完整 6 組，勿使用登入密碼。'
 return ''
}
