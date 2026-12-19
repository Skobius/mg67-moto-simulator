// Local Vite harness only. A fixed road pose isolates render cost from the driver.
// Pass "before" to load tracked sources from the original Visual Upgrade 01 commit.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {relative} from 'node:path'
const label=process.argv[2]||'review'
assert.match(label,/^[a-z0-9-]+$/)
const output='.temp/rider-'+label
await mkdir(output,{recursive:true})
const vite=await createServer({server:{host:'127.0.0.1',port:4178,strictPort:true,hmr:false},
  plugins:[{name:'rider-profile',enforce:'pre',load(id){
    if(label!=='before')return
    const path=relative(process.cwd(),id).replaceAll('\\','/')
    if(/^src\/[a-z0-9/.-]+\.(ts|css)$/i.test(path))return execFileSync('git',['show','093ac12:'+path],{encoding:'utf8'})
  },transform(code,id){
    if(!id.endsWith('/src/main.ts'))return
    return code.replace('ride.step(input(time-acc*1000),step)',
      'ride.step(bench.controls || input(time-acc*1000),step)').replace('renderer.setAnimationLoop(tick)',`
      const bench={manual:false,now:0}
      window.probe={bench,ride,renderer,camera,scene,sun,bike:()=>active,render(dt=1/60){
        dirty=true
        last=bench.now
        bench.now+=dt*1000
        renderer.info.reset()
        tick(bench.now)
        const {calls,triangles}=renderer.info.render
        return [calls,triangles]
      },pose(s,bank,steer,speed,acceleration,braking){
        ride.s=s;ride.elapsed=s/25;ride.bike.speed=speed;ride.bike.spin=-s/.35
        ride.traffic.step(ride.elapsed)
        ride.bike.steering=steer;ride.bike.lean=bank
        ride.bike.braking=braking;ride.bike.acceleration=acceleration;ride.phase='ready'
      },rear:()=>mirrorAt=-Infinity}
      renderer.setAnimationLoop(t=>{if(!bench.manual)tick(t)})`)
  }}]})
let browser
try{
  await vite.listen()
  browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  const p=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:1})
  p.setDefaultTimeout(60000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  await p.goto('http://127.0.0.1:4178/#ride')
  await p.waitForSelector('[data-loaded=Adventure][data-phase=menu]')
  await p.click('#start')
  await p.waitForSelector('[data-phase=ready]')
  await p.addStyleTag({content:'#hint{display:none!important}'})
  const stats=await p.evaluate(async()=>{
    const {bench,renderer,bike,pose,render,camera,rear}=window.probe
    bench.manual=true
    renderer.info.autoReset=false
    const root=bike().root
    const textures=new Set(),mats=new Set(),geo=new Set()
    let tris=0,bytes=0
    root.traverse(o=>{
      if(!o.isMesh)return
      if(!geo.has(o.geometry)){
        geo.add(o.geometry)
        tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3
        for(const a of Object.values(o.geometry.attributes))bytes+=a.array.byteLength
        bytes+=o.geometry.index?.array.byteLength??0
      }
      for(const m of [o.material].flat()){
        mats.add(m)
        if(m.userData.pattern)textures.add(m.userData.pattern)
        for(const t of Object.values(m))if(t?.isTexture)textures.add(t)
      }
    })
    let textureBytes=0,largest=0
    for(const t of textures){
      const size=t.image.width*t.image.height
      textureBytes+=size*4*(t.generateMipmaps?4/3:1)
      largest=Math.max(largest,t.image.width,t.image.height)
    }
    const result={bike:{tris,materials:mats.size,geo:geo.size,textures:textures.size,largest,bytes,textureBytes},cases:{}}
    pose(337,.42,.25,25,0,false)
    const raf=()=>new Promise(r=>requestAnimationFrame(r))
    const sample=async(name,alwaysMirror=false)=>{
      for(let i=0;i<8;i++){await raf();render()}
      const samples=[]
      let d,prev=await raf(),start=prev
      do{
        if(alwaysMirror)rear()
        d=render()
        const t=await raf()
        samples.push(t-prev);prev=t
      }while(prev-start<2200)
      samples.sort((a,b)=>a-b)
      result.cases[name]=[...d,+(1000*samples.length/(prev-start)).toFixed(2),+samples[Math.floor(samples.length*.95)].toFixed(2)]
    }
    const updateCost=()=>{
      const active=bike()
      const start=performance.now()
      for(let i=0;i<2000;i++){
        active.update(.49*Math.sin(i/50),i*.25,false,25,false,false,.35,true,3,1/60)
        root.updateMatrixWorld()
        root.getObjectByName('MG67 Rider')?.skeleton.update()
      }
      return (performance.now()-start)/2000
    }
    updateCost()
    result.cpuMs=updateCost()
    await sample('all')
    renderer.shadowMap.autoUpdate=false
    await sample('staticShadows')
    root.visible=false
    await sample('noBike')
    root.visible=true
    renderer.shadowMap.autoUpdate=true
    camera.helmet=true
    await sample('mirrorEveryFrame',true)
    await sample('normalMirror')
    camera.helmet=false
    result.objects={...renderer.info.memory}
    render()
    return result
  })
  console.log(label,browser.version(),JSON.stringify(stats))
  if(process.argv.includes('--sync')){
    // Force completion with a one-pixel readback. This measures wall time
    // including the driver round trip, not pure GPU time or interactive FPS.
    const timings=await p.evaluate(()=>{
      const {renderer,scene,camera,bike,render}=window.probe
      render()
      const root=bike().root
      const pilot=root.children[0].children[0].children[1]
      const gl=renderer.getContext(),pixel=new Uint8Array(4)
      const results={}
      const cases=['full','noPilot','cachedShadow','cachedNoPilot','world']
      for(let round=0;round<6;round++){
        for(const name of round%2?[...cases].reverse():cases){
          const sample=results[name]??={times:[],calls:0}
          root.visible=name!=='world'
          pilot.visible=name!=='noPilot'&&name!=='cachedNoPilot'
          renderer.shadowMap.autoUpdate=name==='full'||name==='noPilot'
          renderer.shadowMap.needsUpdate=true
          for(let i=0;i<12;i++){
            renderer.info.reset()
            const start=performance.now()
            renderer.render(scene,camera)
            gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
            if(i>=2)sample.times.push(performance.now()-start)
            sample.calls=renderer.info.render.calls
          }
        }
      }
      root.visible=pilot.visible=renderer.shadowMap.autoUpdate=true
      if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL readback failed')
      return Object.fromEntries(Object.entries(results).map(([name,{times,calls}])=>{
        times.sort((a,b)=>a-b)
        const q=f=>+times[Math.floor(times.length*f)].toFixed(2)
        return [name,{calls,p50:q(.5),p95:q(.95)}]
      }))
    })
    assert.ok(timings.full.calls>timings.noPilot.calls&&timings.full.calls>timings.cachedShadow.calls)
    console.log(label,'synchronous ms',JSON.stringify(timings))
  }
  if(process.argv.includes('--sequence')){
    await p.setViewportSize({width:960,height:540})
    // Four seconds of the actual 120 Hz ride simulation, eight steps per
    // recorded frame. Both revisions get the same schedule of digital inputs.
    await p.evaluate(()=>{
      const {ride,bench}=window.probe
      ride.reset('Adventure')
      ride.s=288;ride.bike.speed=25
      bench.controls={steer:0,brake:false,throttle:true}
    })
    const sampled=[]
    for(let i=0;i<60;i++){
      const data=await p.evaluate(i=>{
        const {ride,bench,render}=window.probe
        for(let j=0;j<4;j++){
          const t=(i+j/4)/15
          const brake=t>=1.08&&t<1.6
          bench.controls={steer:t>.35&&t<.96?-1:t>1.55&&t<2.26?1:0,throttle:!brake,brake}
          render(1/60)
        }
        return [ride.s,ride.bike.lean,ride.bike.braking,ride.penalty,ride.elapsed]
      },i)
      sampled.push(data)
      await p.screenshot({path:output+'/frame-'+i+'.jpg',quality:84})
    }
    assert.ok(sampled.some(([,l])=>l<-.5)&&sampled.some(([,l])=>l>.5))
    assert.ok(sampled.some(([,,b])=>b)&&sampled.every(([,,,n])=>!n))
    console.log('sequence',sampled.at(-1))
  }
  assert.deepEqual(errors,[])
}finally{await browser?.close();await vite.close()}
