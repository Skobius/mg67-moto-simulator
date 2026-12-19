// Read-only preflight. Print categories and filenames only, never matched text or author identities.
import {execFileSync} from 'node:child_process'
import {statSync,readFileSync,readdirSync} from 'node:fs'
import {resolve,relative} from 'node:path'
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:12e6}).trim()
import {createHash} from 'node:crypto'
// Reviewed original Poly Haven JPEGs. EXIF contains resolution and format fields only.
const technicalExif=new Set([
  '446261c8d9ae49e5ca9858fe590a71a53cbd3c3b5fcf54f6adcc5c14a649c14f',
  '50a4dda30875020c64385261aa7e00e2155b592302fa6794165f58fae73cbd2c',
  'bc1624594ce807f04eaa023f6f9df93ffefd20904570cd46ca302b954ef80eec',
  'ea48e0e47ad42c8bd312476178b1248ec66f0eb19156a26a1c222f2a40caaf2d',
  'c6423169583f31715cf0636954bad524e806848a5f2861fcea6794275f726ff0'
])
const rules={
  privateKey:/-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----/,
  keyId:/\b(?:gh[pousr]_[a-zA-Z0-9]{28,}|github_pat_[a-zA-Z0-9_]{35,}|AKIA[A-Z0-9]{16}|sk-[A-Za-z0-9_-]{30,}|xox[baprs]-[\w-]{25,})\b/,
  assignment:/(?:password|passwd|secret|access[_-]?token|api[_-]?key|authorization)\s*['"]?\s*[:=]\s*['"]?[^\s'"]{7,}/i,
  credentialURL:/\b(?:https?|ssh|ftp):\/\/[^/\s"'@]+@/i,
  privateURL:/https?:\/\/(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.|[\w.-]+\.(?:internal|local)\b)/i,
  personal:/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|[A-Z]:[\\/](?:work|users)[\\/]|\/(?:home|Users)\/[\w.-]+/i
}
const alerts=new Set(),domains=new Set()
let count=0,bytes=0,largest=0,binary=0
function inspect(path,data){
  count++;bytes+=data.length;largest=Math.max(largest,data.length)
  if(/(?:^|\/)(?:\.env[^/]*|\.npmrc|\.git-credentials|id_rsa|id_ed25519|node_modules|\.ssh|dist|\.temp|[^/]+\.(?:key|pem|pfx|p12))($|\/)/i.test(path))alerts.add('excluded file '+path)
  if(data.length>10*1024**2)alerts.add('large '+path)
  if(/\.(?:png|jpg|hdr)$/i.test(path)){
    binary++
    if((data.includes(Buffer.from('Exif\0\0'))||data.includes(Buffer.from('GPSLatitude')))&&!technicalExif.has(createHash('sha256').update(data).digest('hex')))alerts.add('image metadata '+path)
    return
  }
  if(path.endsWith('.glb')){
    binary++
    if(data.toString('ascii',0,4)!=='glTF'||data.toString('ascii',16,20)!=='JSON')throw Error('Invalid GLB '+path)
    const end=20+data.readUInt32LE(12)
    if(end>data.length)throw Error('Incomplete GLB '+path)
    const json=data.subarray(20,end)
    const {images=[],buffers=[]}=JSON.parse(json.toString())
    if([...images,...buffers].some(entry=>entry.uri))alerts.add('external reference '+path)
    if(data.includes(Buffer.from('GPSLatitude')))alerts.add('image metadata '+path)
    data=json
  }
  const value=data.toString('utf8')
  for(const [key,re] of Object.entries(rules))if(re.test(value))alerts.add(key+' '+path)
  for(const m of value.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)){
    if(path==='ASSETS.md'&&m[1]==='s3.amazonaws.com'&&value.startsWith('/elevation-tiles-prod/terrarium/12/',m.index+m[0].length))continue
    // libx264 writes its project URL into the encoder information.
    if(path==='screenshots/premium/nature/alpine.mp4'&&m[1]==='www.videolan.org'&&value.startsWith('/x264',m.index+m[0].length))continue
    domains.add(m[1])
  }
}
if(process.argv[2]){
  const dir=resolve(process.argv[2])
  if(!/^mg67-source-[0-9a-f]+$/.test(relative(resolve('.temp'),dir)))throw Error('Use an isolated local release directory')
  for(const name of readdirSync(dir,{recursive:true})){
    if(name.startsWith('.git/')||name.startsWith('.git\\'))continue
    const file=resolve(dir,name)
    if(statSync(file).isFile())inspect(name.replaceAll('\\','/'),readFileSync(file))
  }
}else{
  const commits=git('rev-list','--all').split('\n')
  const metadata=git('log','--all','--format=%ae%n%ce').split('\n')
  console.log('commits',commits.length,'non-anonymised identities',new Set(metadata.filter(v=>!v.endsWith('@users.noreply.github.com')&&!v.endsWith('.invalid'))).size)
  inspect('commit-messages',Buffer.from(git('log','--all','--format=%B')))
  const objects=git('rev-list','--objects','--all').split('\n')
  const stream=execFileSync('git',['cat-file','--batch'],{input:objects.map(o=>o.split(' ')[0]).join('\n')+'\n',maxBuffer:256*1024**2})
  let cursor=0
  for(const object of objects){
    const end=stream.indexOf(10,cursor)
    const [,type,size]=stream.toString('ascii',cursor,end).split(' ')
    const data=stream.subarray(end+1,end+1+(+size))
    if(type==='blob')inspect(object.slice(object.indexOf(' ')+1),data)
    cursor=end+2+(+size)
  }
}
const allowed=new Set('127.0.0.1 localhost mg67.ru registry.npmjs.org github.com www.github.com vite.dev threejs.org www.w3.org www.consultant.ru dmv.ny.gov creativecommons.org vinish.dev models.vinish.dev mint.gg polyhaven.com opencollective.com tidelift.com sponsors.ossfriends.com feross.org www.patreon.com docs.github.com cli.github.com nginx.org www.dmv.ca.gov www.gov.uk moto-a74.ru'.split(' '))
// Verified source links for the Norway spruce and USGS terrain in ASSETS.md.
for(const d of ['tevy.dev','registry.opendata.aws'])allowed.add(d)
for(const d of domains)if(!allowed.has(d))console.log('unclassified domain',d.length,'chars',createHash('sha256').update(d).digest('hex').slice(0,8))
console.log({count,bytes,largest,binary,domains:domains.size,otherDomainCount:[...domains].filter(d=>!allowed.has(d)).length,alerts:[...alerts]})
if(alerts.size||[...domains].some(d=>!allowed.has(d)))process.exitCode=1
