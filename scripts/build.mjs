import fs from 'node:fs'
const read=p=>fs.readFileSync(p,'utf8'), j=JSON.stringify
const photos=['shop','phone'].map(name=>fs.readFileSync('assets/'+name+'.webp').toString('base64'))
const sample=JSON.parse(read('assets/sample.json'))
let index=read('worker/index.html').replace('/*CSS*/',()=>read('worker/style.css')).replace('/*JS*/',()=>[read('worker/shared.js'),'const sample='+j(sample),read('worker/retry.js'),read('worker/client.js')].join('\n'))
fs.writeFileSync('worker/index.js','const SAMPLE='+j(sample)+', PAGE='+j(index)+', IMAGES='+j(photos)+', GUIDE='+j(read('assets/guide.txt'))+';\n'+read('worker/shared.js')+'\n'+read('worker/api.js'))
