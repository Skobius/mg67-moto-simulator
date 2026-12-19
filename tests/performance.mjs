import {sample} from './measure.mjs'
// Profile disposable builds, never expose measurement hooks on the public page.
import {build,preview} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {relative} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
const [version='after',...flags]=process.argv.slice(2)
assert.ok(['before','after'].includes(version))
const nature=flags.includes('--nature')
const seasons=flags.includes('--seasons')
const folder='.temp/performance-'+(seasons?'seasons-':nature?'nature-':'')+version
const outDir=folder+'/build'
await mkdir(folder,{recursive:true})
const prefix='http://127.0.0.1:4189/moto-simulator/'
const hook=`
  const bench={manual:false,now:0,stamp:[],gas:{throttle:true,brake:false,steer:0},
    ride,renderer,scene,sun,camera,
    reset(s,inside){
      this.manual=true
      ride.reset()
      ride.s=s;ride.bike.speed=25;ride.bike.spin=-s/.35
      ride.traffic.step(0)
      camera.helmet=inside
      camera.update(ride,1)
      this.now=1000;acc=0;last=1000;previous='menu'
      mirrorAt=-Infinity;dirty=true
      tick(this.now)
    },
    step(){
      this.stamp.length=0
      renderer.info.autoReset=false
      renderer.info.reset()
      this.stamp.push(performance.now())
      tick(this.now+=1000/60)
      this.stamp.push(performance.now())
    }}
  window.bench=bench
  renderer.setAnimationLoop(t=>{if(!bench.manual)tick(t)})`
if(!flags.includes('--reuse'))await build({logLevel:'error',build:{outDir,emptyOutDir:true},
  plugins:[{name:'performance',enforce:'pre',load(id){
    if(version!=='before')return
    const path=relative(process.cwd(),id).replaceAll('\\','/')
    if(/^src\/[a-z0-9/.-]+\.(ts|css)$/i.test(path))return execFileSync('git',['show',(seasons?'a039d25:':nature?'5ed2906:':'06f5433:')+path],{encoding:'utf8'})
  },transform(code,id){
    if(!id.endsWith('/src/main.ts'))return
    const change=(match,next)=>{
      assert.ok(code.includes(match),match)
      code=code.replace(match,next)
    }
    change('ride.step(input(time-acc*1000),step)','ride.step(bench.manual?bench.gas:input(time-acc*1000),step)')
    for(const s of ['bike.update(ride.bike.lean',version==='before'&&!nature&&!seasons?'world(s,setting,photo.active':'sun.target.position.set(...point(Math.round','if(!helmet)mirrorAt=-Infinity','renderer.render(scene,view)']){
      change(s,'if(bench.manual)bench.stamp.push(performance.now());'+s)
    }
    change('renderer.setAnimationLoop(tick)',hook)
    return code
  }}]})
const server=await preview({base:'/moto-simulator/',build:{outDir},preview:{host:'127.0.0.1',port:4189,strictPort:true}})
let browser
try{
  browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  const errors=[]
  for(const id of (nature?['alpine']:flags.includes('--reverse')?['north','autumn','alpine']:['alpine','autumn','north'])){
    const p=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:1})
    p.setDefaultTimeout(75000)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const t=Date.now()
    await p.goto(prefix+'?route='+id+'#ride')
    await p.waitForSelector('canvas[data-phase=menu][data-loaded=Adventure]')
    const menu=Date.now()-t
    assert.equal(await p.inputValue('#quality'),'Medium')
    await p.click('#start')
    await p.waitForSelector('canvas[data-phase=ready]')
    const pos=nature?231:{alpine:2360,autumn:2120,north:2540}[id]
    const profile=await p.evaluate(s=>{
      const b=window.bench,{renderer,scene,sun}=b,gl=renderer.getContext()
      b.reset(s,false)
      const mats=new Set(),tex=new Set()
      let meshes=0,instances=0,casters=0,blended=0
      scene.traverse(m=>{
        if(!m.isMesh)return
        meshes++
        if(m.isInstancedMesh)instances+=m.instanceMatrix.count
        if(m.castShadow)casters++
        if(m.material.transparent)blended++
        for(const mat of [m.material].flat()){
          mats.add(mat)
          for(const t of Object.values(mat))if(t?.isTexture)tex.add(t)
        }
      })
      const groups={},render=renderer.renderBufferDirect
      renderer.renderBufferDirect=function(cam,scene,g,m,o,group){
        const {calls,triangles}=this.info.render
        render.call(this,cam,scene,g,m,o,group)
        const label=cam===sun.shadow.camera?'shadow':o.isSkinnedMesh?'pilot':o.name==='ridge'?'ridge':
          o.isInstancedMesh?(m.alphaTest?'plants':g.type==='DodecahedronGeometry'?'rocks':'instances'):
          m.isShaderMaterial?'shader':'rest'
        const a=groups[label]??=[0,0]
        a[0]+=this.info.render.calls-calls;a[1]+=this.info.render.triangles-triangles
      }
      b.step()
      renderer.renderBufferDirect=render
      return {groups,meshes,instances,casters,blended,mats:mats.size,textures:tex.size,
        shadow:sun.shadow.mapSize.x,buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],
        heap:performance.memory?.usedJSHeapSize,memory:{...renderer.info.memory}}
    },pos)
    assert.deepEqual(profile.buffer,[1280,720])
    console.log(id,menu,JSON.stringify(profile))
    const result={id,version,menu,browser:browser.version(),pos,profile,runs:[]}
    for(const [index,inside] of [false,false,false,false,true].entries()){
      if(index===4&&flags.includes('--quick')||index===1&&flags.includes('--prepare-pair'))break
      const run=await p.evaluate(sample,{pos,inside,count:inside?90:180})
      if(index===0||inside)await p.screenshot({path:folder+'/'+id+(inside?'-helmet':'')+'.jpg',quality:94})
      const f=run.frames,avg=i=>+(f.reduce((n,r)=>n+r[i],0)/f.length).toFixed(3)
      console.log(index,run.s.toFixed(3),[0,1,2,3,4,5,6,7].map(avg).join(' '),'gpu',run.gpu.length)
      result.runs.push(run)
    }
    assert.equal(new Set(result.runs.slice(0,4).map(r=>r.s)).size,1)
    await writeFile(folder+'/'+id+'.json',JSON.stringify(result))
    await p.close()
    assert.deepEqual(errors,[])
  }
}finally{await browser?.close();await server.close()}
