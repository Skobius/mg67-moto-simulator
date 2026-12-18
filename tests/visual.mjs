// Standalone Vite harness. The fixture exists only in this test server.
import {execFileSync} from 'node:child_process'
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const label=process.argv[2]||'preview'
assert.match(label,/^[a-z0-9-]+$/i)
const folder=(['before','after'].includes(label)?'screenshots/sprint-04/':'.temp/')+label
await mkdir(folder,{recursive:true})
const vite=await createServer({server:{host:'127.0.0.1',port:4175,strictPort:true,hmr:false},
  plugins:[{name:'comparison',enforce:'pre',load(id){
    // Reproduce the checkpoint from Git without switching the working tree.
    const path=id.slice(process.cwd().length+1)
    if(label==='before'&&path==='src/start.ts')return "import './main.ts'"
    if(label==='before'&&/^src\/[a-z]+\.(ts|css)$/.test(path)){
      return execFileSync('git',['show','v0.3.0:'+path],{encoding:'utf8'})
    }
  },transform(code,id){
    if(!id.endsWith('/src/main.ts'))return
    return code.replace('renderer.setAnimationLoop(tick)',`
      window.fixture=(s,model='Adventure')=>{
        ride.reset(model)
        ride.s=s;ride.elapsed=s/25;ride.bike.speed=25;ride.bike.spin=-s/.35
        ride.traffic.step(ride.elapsed)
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
  const errors=[]
  p.on('pageerror',e=>{if(errors.length<3)console.log(e.message);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
  p.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.url())})
  const phase=x=>p.waitForSelector('canvas[data-phase='+x+']')
  const shot=async n=>p.screenshot({path:folder+'/'+n+'.jpg',quality:94})
  const start=Date.now()
  await p.goto('http://127.0.0.1:4175/',{waitUntil:'networkidle'})
  await phase('menu')
  if(await p.locator('#simulator').count())await p.click('#simulator')
  console.log(browser.version(),label,'ready ms',Date.now()-start)
  console.log(await p.evaluate(()=>{
    const gl=document.querySelector('canvas[data-phase]').getContext('webgl2')
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
  }))
  if(label==='after'){
    await p.selectOption('#quality','High')
    await p.waitForSelector('canvas[data-quality=High]')
  }
  console.log('buffer',await p.evaluate(()=>{const c=document.querySelector('[data-phase]');return [c.width,c.height]}))
  await shot('menu')
  await p.click('#garage')
  for(const name of ['Sport','Enduro','Adventure']){
    await p.click('[data-bike='+name+']')
    await p.waitForSelector('canvas[data-model='+name+']')
    await shot(name)
  }
  await p.click('#select')
  await p.click('#start')
  await phase('ready')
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
  console.log(sample)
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
  for(const s of [0,104,337,875,1920,3255,4352,5910,7250]){
    await pose(s)
    await shot('road-'+s)
  }
  if(await p.locator('#quality').count()){
    await pose(6135)
    await shot('lodge')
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
  assert.deepEqual(errors,[])
  console.log('PASS',folder)
}finally{await browser?.close();await vite.close()}
