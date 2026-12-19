// Static hosting rehearsal. The private key stays in this process. No system trust changes.
import {createServer,get} from 'node:https'
import {execFileSync} from 'node:child_process'
import {readFileSync,readdirSync,statSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {extname} from 'node:path'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const gitSSL='C:/Program Files/Git/usr/bin/openssl.exe'
const pem=execFileSync(existsSync(gitSSL)?gitSSL:'openssl',['req','-x509','-newkey','rsa:2048','-nodes',
  '-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1','-keyout','-','-out','-'],
  {encoding:'utf8',stdio:['ignore','pipe','ignore']})
const offset=pem.indexOf('-----BEGIN CERTIFICATE-----')
assert.ok(offset>0)
const cert=pem.slice(offset)
const prefix='/moto-simulator/'
const mime={'.glb':'model/gltf-binary','.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.png':'image/png','.txt':'text/plain','.hdr':'application/octet-stream'}
const files=new Map()
let bytes=0
for(const f of readdirSync('dist',{recursive:true})){
  if(!statSync('dist/'+f).isFile())continue
  const body=readFileSync('dist/'+f),type=mime[extname(f)]
  assert.ok(type,f)
  const url=prefix+f.replaceAll('\\','/')
  if(/\.(js|html|css)$/.test(f)){
    assert.doesNotMatch(body.toString(),/localhost|127\.0\.0\.1|['"]\/(?:cards|maps|assets|models)\//i)
  }
  bytes+=body.length
  files.set(url,{body,type,etag:'"'+createHash('sha256').update(body).digest('hex')+'"'})
}
const server=createServer({key:pem.slice(0,offset),cert},(req,res)=>{
  let path=req.url.split('?')[0]
  if(path===prefix)path+='index.html'
  const f=files.get(path)
  if(!f){res.writeHead(404);return res.end()}
  res.setHeader('content-type',f.type)
  res.setHeader('cache-control',path.startsWith(prefix+'assets/')?'public, max-age=31536000, immutable':'no-cache')
  res.setHeader('etag',f.etag)
  if(req.headers['if-none-match']===f.etag){res.writeHead(304);return res.end()}
  res.end(f.body)
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const request=(path,headers={})=>new Promise((resolve,reject)=>{
  get({host:'127.0.0.1',port:server.address().port,path,ca:cert,headers},res=>{
    const chunks=[]
    res.on('data',v=>chunks.push(v))
    res.on('end',()=>resolve({code:res.statusCode,headers:res.headers,body:Buffer.concat(chunks),trusted:res.socket?.authorized}))
  }).on('error',reject)
})
try{
  for(const [path,f] of files){
    const res=await request(path)
    assert.equal(res.code,200);assert.ok(res.body.equals(f.body))
    assert.equal(res.headers['content-type'],f.type)
    assert.equal(res.headers['cache-control'].includes('immutable'),/\/assets\/.*-[\w-]{8}\./.test(path))
    assert.equal((await request(path,{'if-none-match':res.headers.etag})).code,304)
  }
  for(const path of [prefix,prefix+'?route=north',prefix+'?route=autumn']){
    const res=await request(path)
    assert.equal(res.code,200)
    assert.ok(res.body.equals(files.get(prefix+'index.html').body))
    for(const [,src] of res.body.toString().matchAll(/src="([^"]+)"/g))assert.ok(files.has(src),src)
  }
  assert.equal((await request('/')).code,404)
  assert.equal((await request(prefix+'missing.js')).code,404)
  console.log('PASS HTTPS, all files and MIME, ETag 304, paths, 404, bytes',files.size,bytes)
}finally{server.close()}
