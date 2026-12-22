// Single-owner Node.js server. Loopback by default, authenticated HTTPS proxy on Railway.
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {randomBytes,timingSafeEqual,createHash} from 'node:crypto'
import {resolve,join} from 'node:path'
import app from '../worker/index.js'

const port=Number(process.env.PORT||3000)
if(!Number.isInteger(port)||port<1||port>65535)throw Error('PORT 必須是 1 到 65535 的整數。')
const local='http://127.0.0.1:'+port
const password=process.env.INKDAY_PASSWORD||''
const railway=!!process.env.RAILWAY_PROJECT_ID
const volume=process.env.RAILWAY_VOLUME_MOUNT_PATH
const domain=process.env.RAILWAY_PUBLIC_DOMAIN
if(railway&&(!domain||!volume?.startsWith('/')||volume==='/')){
 throw Error('Railway 需要預設公開網域及永久儲存空間，請設定後重新部署。')
}
const external=railway?'https://'+domain:process.env.PUBLIC_ORIGIN
const origin=external?new URL(external).origin:local
if(external && (!origin.startsWith('https://')||external.replace(/\/$/,'')!==origin||password.length<16)){
 throw Error('反向代理需指定 HTTPS PUBLIC_ORIGIN 和至少 16 碼的 INKDAY_PASSWORD。')
}
const digest=s=>createHash('sha256').update(s).digest()
const expected=digest('Basic '+Buffer.from('inkday:'+password).toString('base64'))
const dir=resolve(railway?volume:process.env.INKDAY_DATA_DIR||'data')
process.umask(0o077)
mkdirSync(dir,{recursive:true,mode:0o700})
const keyFile=join(dir,'vault.key'),dbFile=join(dir,'studio.sqlite')
if(!existsSync(keyFile)){
 if(existsSync(dbFile))throw Error('資料庫已存在，請還原原本的 vault.key。')
 writeFileSync(keyFile,randomBytes(32).toString('base64'),{flag:'wx',mode:0o600})
}
const VAULT_KEY=readFileSync(keyFile,'utf8').trim()
if(Buffer.from(VAULT_KEY,'base64').length!==32)throw Error('請還原正確的 vault.key。')
const db=new DatabaseSync(dbFile)
db.exec('PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;')
if(!db.prepare('PRAGMA user_version').get().user_version){
 db.exec('BEGIN IMMEDIATE;\n'+readFileSync('drizzle/0000_studio.sql','utf8')+'\nCREATE TABLE images (key TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL); PRAGMA user_version=1; COMMIT;')
}
const env={VAULT_KEY,DB:{
 prepare(sql){
  const stmt=db.prepare(sql)
  return {bind:(...v)=>({
   first:()=>stmt.get(...v),all:()=>({results:stmt.all(...v)}),run:()=>({meta:stmt.run(...v)})
  })}
 }
},BUCKET:{
 put(key,bytes,{httpMetadata}){
  db.prepare('INSERT OR REPLACE INTO images VALUES(?,?,?)').run(key,httpMetadata.contentType,bytes)
 },
 get(key){
  const row=db.prepare('SELECT mime,data FROM images WHERE key=?').get(key)
  if(!row)return null
  return {body:row.data,httpMetadata:{contentType:row.mime},arrayBuffer:()=>row.data.slice().buffer}
 }
}}
createServer(async(req,res)=>{
 const fail=(status,msg)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify({error:msg}))}
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cross-Origin-Resource-Policy','same-origin')
 res.setHeader('Cache-Control','no-store')
 try{
  if(railway&&req.method==='GET'&&req.url==='/healthz'){
   res.writeHead(200,{'Content-Type':'text/plain'});res.end('ok');return
  }
  const url=new URL(req.url,origin)
  if(req.headers.host!==url.host||url.origin!==origin||!req.url.startsWith('/')||
    (req.headers.origin&&req.headers.origin!==origin))return fail(403,'網址不符。')
  if(password&&!timingSafeEqual(expected,digest(req.headers.authorization||''))){
   res.setHeader('WWW-Authenticate','Basic realm="InkDay", charset="UTF-8"')
   return fail(401,'請先登入 InkDay。')
  }
  if(!['GET','POST'].includes(req.method))return fail(405,'不支援此操作。')
  const chunks=[]
  let size=0
  for await(const chunk of req){
   size+=chunk.length
   if(size>2*1024*1024)return fail(413,'文章過大。')
   chunks.push(chunk)
  }
  const headers={'oai-authenticated-user-id':'owner','x-ink':req.headers['x-ink']||''}
  if(req.headers.origin)headers.origin=req.headers.origin
  const request=new Request(url,{method:req.method,headers,body:req.method==='POST'?Buffer.concat(chunks):undefined})
  const response=await app.fetch(request,env)
  const body=Buffer.from(await response.arrayBuffer())
  res.writeHead(response.status,Object.fromEntries(response.headers))
  res.end(body)
 }catch{if(!res.headersSent)fail(500,'工作室無法完成請求。')}
}).listen(port,railway?'0.0.0.0':'127.0.0.1',()=>console.log('InkDay · '+origin))
