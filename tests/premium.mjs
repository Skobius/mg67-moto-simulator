// Standalone Vite harness. The fixture exists only in this test server.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const label=process.argv[2]||'preview'
assert.match(label,/^[a-z0-9-]+$/i)
// The baseline was recorded in the d6a4fd5 tree before adding the GLBs.
if(label==='base')assert.ok(!existsSync('src/premium.ts'),'Use the Portfolio checkpoint for baseline shots')
const folder='.temp/'+label
await mkdir(folder,{recursive:true})
const vite=await createServer({server:{host:'127.0.0.1',port:4175,strictPort:true,hmr:false},
  plugins:[{name:'comparison',enforce:'pre',transform(code,id){
    if(!id.endsWith('/src/main.ts'))return
    return code.replace('renderer.setAnimationLoop(tick)',`
      window.stats=()=>[renderer.info.memory.geometries,renderer.info.memory.textures,renderer.info.render.triangles,renderer.info.render.calls]
      window.hasSkeleton=()=>active.root.getObjectByName('MG67 Rider')?.skeleton?.bones.length===15
      window.axles=()=>['Wheel_Front','Wheel_Rear','Fork'].map(name=>active.root.getObjectByName(name).rotation.toArray().slice(0,3))
      window.fixture=(s,model='Adventure')=>{
        ride.reset(model)
        ride.s=s;ride.elapsed=s/25;ride.bike.speed=25;ride.bike.spin=-s/.35
        ride.traffic.step(ride.elapsed)
        ride.bike.steering=s===337?.6:0
        ride.bike.lean=Math.max(-.48,Math.min(.48,frame(s).curve*23))
        ride.phase='ready'
        previous='menu'
        dirty=true
      }
      renderer.setAnimationLoop(tick)`)
  }}]})
let browser
try{
  await vite.listen()
  browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  const p=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:1})
  p.setDefaultTimeout(60000)
  const errors=[]
  const loaded=new Set()
  p.on('response',r=>{if(r.url().endsWith('.glb'))loaded.add(r.url().split('/').pop())})
  p.on('pageerror',e=>{if(errors.length<3)console.log(e.message);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
  p.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.url())})
  const phase=x=>p.waitForSelector('canvas[data-phase='+x+']')
  const shot=async n=>p.screenshot({path:folder+'/'+n+'.jpg',quality:94})
  const start=Date.now()
  await p.goto('http://127.0.0.1:4175/',{waitUntil:'networkidle'})
  await phase('menu')
  await p.click('#training')
  await p.click('[data-begin="001"]')
  await p.click('#notice')
  await p.waitForSelector('[data-choice=slow]')
  await p.addStyleTag({content:'#academy{visibility:hidden!important}'})
  await shot('academy')
  await p.reload()
  await phase('menu')
  if(label!=='base')assert.deepEqual([...loaded],['grove.glb'],'001 loads only the city grove, never a rider or motorcycle GLB')
  await p.click('#simulator')
  if(label!=='base')await p.waitForSelector('canvas[data-phase=menu][data-loaded=Adventure]')
  console.log(browser.version(),label,'ready ms',Date.now()-start)
  console.log(await p.evaluate(()=>{
    const gl=document.querySelector('canvas[data-phase]').getContext('webgl2')
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
  }))
  console.log('buffer',await p.evaluate(()=>{const c=document.querySelector('[data-phase]');return [c.width,c.height]}))
  if(label!=='base')assert.deepEqual([...loaded].sort(),['adventure.glb','fir.glb','grove.glb','rider.glb','stone.glb'])
  await shot('menu')
  await p.click('#garage')
  const counts=new Map()
  for(const name of ['Adventure','Sport','Enduro','Adventure','Sport','Enduro','Adventure']){
    await p.click('[data-bike='+name+']')
    await p.waitForSelector('canvas[data-model='+name+']')
    if(label!=='base')await p.waitForSelector('canvas[data-loaded='+name+']')
    const stats=await p.evaluate(()=>window.stats())
    console.log(name,stats)
    // The launcher has already uploaded the first pilot. A bike-only
    // showroom reload can release that geometry, but must never add more.
    if(counts.has(name)&&label!=='base'){
      const [geometry,textures]=counts.get(name)
      assert.ok(stats[0]<=geometry&&stats[1]<=textures,'GPU resource count grew for '+name)
    }
    counts.set(name,stats.slice(0,2))
    await shot(name)
  }
  if(label!=='base'){
    assert.deepEqual([...loaded].sort(),['adventure.glb','enduro.glb','fir.glb','grove.glb','rider.glb','sport.glb','stone.glb'])
    await p.click('#toggle-rider')
    await p.mouse.move(1100,370);await p.mouse.down();await p.mouse.move(1003,370,{steps:5});await p.mouse.up()
    for(const name of ['Sport','Enduro','Adventure']){
      await p.click('[data-bike='+name+']')
      await p.waitForSelector('canvas[data-model='+name+'][data-loaded='+name+']')
      await shot('pilot-'+name)
    }
    assert.ok(await p.evaluate(()=>!!window.hasSkeleton()),'Rider must be skinned')
    if(label.startsWith('suit-')){
      await p.addStyleTag({content:'#menu.studio{opacity:0}'})
      for(const [angle,steps] of [['front',4],['rear',-7]]){
        for(let i=0;i<Math.abs(steps);i++)await p.click(steps>0?'#rotate-right':'#rotate-left')
        for(const name of ['Sport','Enduro','Adventure']){
          await p.click('[data-bike='+name+']')
          await p.waitForSelector('canvas[data-model='+name+'][data-loaded='+name+']')
          await p.waitForTimeout(125)
          await p.screenshot({path:folder+'/'+angle+'-'+name+'.jpg',quality:94,clip:{x:675,y:75,width:650,height:625}})
        }
      }
    }
    await p.click('#rotate-right')
    await p.click('#rotate-left')
    await p.click('#toggle-rider')
  }
  await p.click('#select')
  await p.click('#start')
  await phase('ready')
  await p.waitForTimeout(800)
  await p.keyboard.down('w')
  await phase('riding')
  const sample=await p.evaluate(()=>new Promise(resolve=>{
    const frames=[],t0=performance.now()
    let last=t0
    function step(t){
      frames.push(t-last);last=t
      if(t-t0<10000)return requestAnimationFrame(step)
      frames.sort((a,b)=>a-b)
      resolve({raf:frames.length*1000/(t-t0),p95:frames[Math.floor(frames.length*.95)],long:frames.filter(ms=>ms>33.4).length})
    }
    requestAnimationFrame(step)
  }))
  console.log(sample,await p.evaluate(()=>window.stats()))
  await p.keyboard.up('w')
  await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
  console.log('sample end',await p.getAttribute('[data-metres]','data-metres'),errors.slice(0,2))
  await p.addStyleTag({content:'#hint{display:none!important}'})
  async function pose(s,model='Adventure'){
    await p.evaluate(([s,model])=>window.fixture(s,model),[s,model])
    await p.waitForFunction(([s,model])=>{
      const d=document.querySelector('[data-metres]').dataset
      return +d.metres===s&&d.model===model&&d.phase==='ready'
    },[s,model])
    await p.waitForTimeout(125)
  }
  let axles
  for(const s of [104,337]){
    await pose(s)
    await shot('road-'+s)
    if(label!=='base'){
      const current=await p.evaluate(()=>window.axles())
      if(axles){
        for(let i=0;i<3;i++)assert.notDeepEqual(axles[i],current[i])
        assert.notEqual(+await p.getAttribute('[data-lean]','data-lean'),0)
      }
      axles=current
    }
  }
  if(await p.locator('#quality').count()){
    for(const name of ['Sport','Enduro','Adventure']){
      await pose(104,name)
      await shot('road-'+name)
    }
    await p.keyboard.press('c')
    await p.waitForSelector('[data-camera=wide]')
    await pose(5910)
    await shot('wide')
    await p.keyboard.press('c')
    await p.waitForSelector('[data-camera=helmet]')
    for(const name of ['Adventure','Sport','Enduro']){
      await pose(104,name)
      await shot('helmet-'+name)
    }
    await p.keyboard.press('c')
    await p.waitForSelector('[data-camera=chase]')
  }
  if(label!=='base')for(const id of ['autumn','north']){
    await p.goto('http://127.0.0.1:4175/?route='+id+'#ride')
    await phase('menu')
    await p.click('#start')
    await phase('ready')
    await p.addStyleTag({content:'#hint{display:none!important}'})
    await pose(104)
    await shot('season-'+id)
  }
  assert.deepEqual(errors,[])
  console.log('PASS',folder)
}finally{await browser?.close();await vite.close()}
