import {strict as assert} from 'node:assert'
import {spawn} from 'node:child_process'
import {createServer} from 'node:net'
import {once} from 'node:events'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {DatabaseSync} from 'node:sqlite'
const dir=mkdtempSync(join(tmpdir(),'inkday-test-'))
const listener=createServer().listen(0,'127.0.0.1')
await once(listener,'listening')
const port=listener.address().port
listener.close()
const url='http://127.0.0.1:'+port
const password='dummy-local-test-password'
let child
async function start(pw=''){
 child=spawn(process.execPath,['scripts/server.mjs'],{env:{...process.env,INKDAY_DATA_DIR:dir,PORT:String(port),INKDAY_PASSWORD:pw,PUBLIC_ORIGIN:''},stdio:['ignore','pipe','inherit']})
 await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Server exited before startup')})])
}
async function stop(){
 if(child?.exitCode===null&&!child.signalCode){child.kill();await once(child,'exit')}
}
const headers={'x-ink':'1',origin:url}
const api=async (op,fields={},extra={})=>fetch(url+'/api',{method:'POST',headers:{...headers,...extra},body:JSON.stringify({op,...fields})})
try{
 await start()
 assert((await (await fetch(url)).text()).includes('網址與 Yoast SEO'))
 assert.equal((await api('home',{}, {origin:'https://other.test'})).status,403)
 assert.equal((await api('home',{}, {'x-ink':''})).status,403)
 const d=await (await api('sample')).json()
 assert(d.id)
 const newDoc=await (await api('save',{id:d.id,blocks:d.blocks,title:d.title,slug:'Test-Page',seoTitle:'獨立版測試',seoDescription:'資料保留測試'})).json()
 assert.equal(newDoc.slug,'test-page')
 await stop()
 const db=new DatabaseSync(join(dir,'studio.sqlite'))
 db.prepare('INSERT INTO images VALUES(?,?,?)').run('owner/file/abcd','image/webp',readFileSync('assets/shop.webp'))
 const key=await crypto.subtle.importKey('raw',Buffer.from(readFileSync(join(dir,'vault.key'),'utf8'),'base64'),'AES-GCM',false,['encrypt'])
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:Buffer.from('owner')},key,Buffer.from(JSON.stringify({key:'dummy',text:'gemini-test'})))
 db.prepare('INSERT INTO studio VALUES(?,?,?,?)').run('owner','config',JSON.stringify({iv:Buffer.from(iv).toString('base64'),cipher:Buffer.from(cipher).toString('base64')}),Date.now())
 db.close()
 await start(password)
 assert.equal((await fetch(url)).status,401)
 assert.equal((await api('get',{id:d.id})).status,401)
 const auth={authorization:'Basic '+Buffer.from('inkday:'+password).toString('base64'),'oai-authenticated-user-id':'other'}
 assert.equal((await (await api('home',{},auth)).json()).settings.google,true)
 assert.equal((await (await api('get',{id:d.id},auth)).json()).seoTitle,'獨立版測試')
 assert.deepEqual(Buffer.from(await (await fetch(url+'/file/abcd',{headers:auth})).arrayBuffer()),readFileSync('assets/shop.webp'))
 console.log('PASS Node restart, SQLite, vault, image, origin, owner and login')
}finally{
 await stop()
 rmSync(dir,{recursive:true,force:true})
}
