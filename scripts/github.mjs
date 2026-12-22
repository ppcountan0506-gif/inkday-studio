// One-time upload from the source ZIP, using your own GitHub CLI login.
import {execFileSync} from 'node:child_process'
import {mkdtempSync,copyFileSync,mkdirSync,rmSync,lstatSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,dirname} from 'node:path'

const files=[
 '.gitignore','README.md','package.json','assets/guide.txt','assets/sample.json','assets/phone.webp','assets/shop.webp',
 'drizzle/0000_studio.sql','scripts/build.mjs','scripts/server.mjs','scripts/github.mjs','scripts/test.mjs','scripts/test-server.mjs',
 'worker/api.js','worker/index.html','worker/client.js','worker/retry.js','worker/style.css','worker/shared.js',
 'wordpress/inkday-yoast/inkday-yoast.php'
]
const dir=mkdtempSync(join(tmpdir(),'inkday-source-'))
function run(cmd,...args){
 return execFileSync(cmd,args,{cwd:dir,encoding:'utf8',stdio:['ignore','pipe','inherit'],env:{...process.env,GIT_TERMINAL_PROMPT:'0'}}).trim()
}
const git=(...args)=>run('git','-c','credential.helper=','-c','credential.helper=!gh auth git-credential',...args)
const gh=(...args)=>run('gh',...args)
try{
 const login=gh('api','--hostname','github.com','user','--jq','.login')
 if(!/^[a-z0-9-]+$/i.test(login))throw Error('請先執行 gh auth login 登入 GitHub。')
 for(const file of files){
  if(!lstatSync(file).isFile())throw Error('請使用完整的原始碼 ZIP。')
  mkdirSync(dirname(join(dir,file)),{recursive:true})
  copyFileSync(file,join(dir,file))
 }
 git('init','-q','-b','main')
 git('add','--',...files)
 git('-c','user.name=InkDay Studio','-c','user.email='+login+'@users.noreply.github.com','commit','-qm','InkDay Studio')
 const name=login+'/inkday-studio'
 const api=(...args)=>JSON.parse(gh('api','--hostname','github.com',...args))
 const repo=api('--method','POST','/user/repos','-f','name=inkday-studio','-F','private=true')
 if(repo.full_name!==name||repo.private!==true||api('/repos/'+name).visibility!=='private')throw Error('無法確認私人儲存庫，已停止上傳。')
 const url='https://github.com/'+name
 git('push',url+'.git','main:main')
 if(git('rev-parse','HEAD')!==api('/repos/'+name+'/commits/main').sha)throw Error('請確認 GitHub 的最新版本。')
 console.log('私人儲存庫已建立並驗證。',url)
}finally{
 rmSync(dir,{recursive:true,force:true})
}
