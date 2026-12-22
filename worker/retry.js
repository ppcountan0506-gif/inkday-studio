// Only a typed response from the writing step qualifies, never an ambiguous network error.
async function requestDraft(opts,send,remember,wait,report){
 let body=opts
 for(let n=0;n<=2;n++){
  try{
   return await send(body)
  }catch(e){
   if(e.code!=='WRITER_BUSY'||!e.resume)throw e
   remember(e.resume)
   const delay=Math.max(e.delay||0,n===0?3:9)
   if(n===2||delay>30||Date.now()+delay*1000>=e.resume.expires){
    const hint=e.delay?'請至少等待 '+e.delay+' 秒。':''
    throw Error(e.message+hint+'已暫停自動重試，稍後可繼續上次寫作。')
   }
   body={resume:e.resume.token}
   if(!await wait(delay,n+1))throw Error('已停止重試，稍後可繼續上次寫作。')
   report('正在重試 Gemini 寫作（'+(n+1)+'/2）…')
  }
 }
}
