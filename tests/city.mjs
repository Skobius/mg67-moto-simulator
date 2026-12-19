// Private Vite fixture. Use independent builds for the city A/B comparison.
import {build,preview} from 'vite'
import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
import {relative} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const [name,...args]=process.argv.slice(2)
assert.match(name,/^[a-z0-9-]+$/)
const folder='.temp/city06/'+name,outDir=folder+'/build'
const before=name==='before'||name.startsWith('before-')
await mkdir(folder,{recursive:true})
const ids=Array.from({length:10},(_,i)=>String(i+1).padStart(3,'0')).filter(id=>!args.some(a=>/^\d+$/.test(a))||args.includes(id))
const hook=`
  if(params.has('probe')){
    const {classroom}=await import('./academy/view.ts')
    const {course}=await import('./academy/course.ts')
    const {record}=await import('./academy/engine.ts')
    const maps=await loadShared()
    let room,run
    resize()
    document.body.replaceChildren(screen)
    window.probe={renderer,async open(id,action='hold'){
      room?.dispose()
      const c=course.find(c=>c.id===id)
      run=record(c,c.actions.some(a=>a.id===action)?action:c.actions[0].id)
      room=await classroom(renderer,maps,id)
      this.room=room
      return {id,action:run.action.id,seen:run.seen,closest:run.closest.t,end:run.last.t}
    },draw(t=0,c='rider'){room.render(run,t,c);return run.at(t)}}
    return
  }
`
await build({logLevel:'error',build:{outDir,emptyOutDir:true},plugins:[{
  name:'city-probe',enforce:'pre',load(id){
    if(!before)return
    const path=relative(process.cwd(),id).replaceAll('\\','/')
    if(/^src\/[a-z0-9/.-]+\.(ts|css)$/i.test(path))return execFileSync('git',['show','4a78bfe:'+path],{encoding:'utf8'})
  },transform(code,id){
    if(id.endsWith('/src/main.ts'))return code.replace('  const school=academy',hook+'\n  const school=academy')
    if(id.endsWith('/src/academy/view.ts'))return code.replace('return {render,dispose}', 'return {render,dispose,scene,eye,cast,park,van}')
  }
}]})
const server=await preview({base:'/moto-simulator/',build:{outDir},preview:{host:'127.0.0.1',port:4191,strictPort:true}})
let browser
try{
  browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  const p=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:1})
  p.setDefaultTimeout(75000)
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  p.on('console',m=>{if(m.type()==='error'||/INVALID_|fallback/.test(m.text())){errors.push(m.text());console.log(m.text().slice(0,600))}})
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  await p.goto('http://127.0.0.1:4191/moto-simulator/?probe')
  await p.waitForFunction(()=>window.probe)
  console.log(browser.version(),await p.evaluate(()=>[probe.renderer.domElement.width,probe.renderer.domElement.height]))
  const log=[]
  for(const id of ids){
    const meta=await p.evaluate(id=>probe.open(id),id)
    if(args.includes('--film')&&id==='001'){
      const slow=await p.evaluate(()=>probe.open('001','slow'))
      const duration=Math.min(9,4.2+slow.end)
      for(let i=0;i<Math.floor(duration*24);i++){
        const jpg=await p.evaluate(t=>{
          probe.draw(t)
          return probe.renderer.domElement.toDataURL('image/jpeg',.95).split(',')[1]
        },i/24-4.2)
        await writeFile(folder+'/'+i+'.jpg',Buffer.from(jpg,'base64'))
      }
      console.log('001 slow, 24 fps',duration)
      assert.deepEqual(errors,[])
      continue
    }
    const capture=async (key,time,camera='rider')=>{
      const f=await p.evaluate(([t,c])=>probe.draw(t,c),[time,camera])
      await p.screenshot({path:folder+'/'+id+key+'.jpg',quality:94})
      return f
    }
    await capture('-approach',-1.6)
    const f=await capture('',0)
    await capture('-reveal',Math.min(meta.end,Math.max(meta.seen+.35,meta.closest-.45)))
    if(id==='003')await capture('-surface',1.92)
    if(id==='005')await capture('-turn',10.7)
    if(id==='009')await capture('-crossing',1.85)
    await capture('-driver',Math.min(meta.end,meta.closest-.2),'driver')
    const metrics=await p.evaluate(async bench=>{
      const {renderer}=probe
      const wait=()=>new Promise(requestAnimationFrame)
      const frames=[]
      if(bench)for(let pass=0;pass<3;pass++){
        probe.draw(-3);await wait()
        let last=await wait()
        for(let i=1;i<=120;i++){
          probe.draw(-3+i/40)
          const now=await wait()
          frames.push(now-last);last=now
        }
      }
      probe.draw(0)
      return {frames,calls:renderer.info.render.calls,tris:renderer.info.render.triangles,memory:{...renderer.info.memory}}
    },args.includes('--bench'))
    const dt=[...metrics.frames].sort((a,b)=>a-b)
    const stats={fps:dt.length?+(1000*dt.length/dt.reduce((a,b)=>a+b)).toFixed(2):null,p95:dt[Math.ceil(dt.length*.95)-1],over:dt.filter(x=>x>50).length}
    log.push({meta,f,metrics,stats})
    console.log(id,meta.seen,meta.closest,meta.end,metrics.calls,metrics.tris,JSON.stringify(stats))
    assert.deepEqual(errors,[])
    await writeFile(folder+'/metrics.json',JSON.stringify(log))
  }
}finally{await browser?.close();await server.close()}
