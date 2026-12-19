import {chromium} from 'playwright'
import {preview} from 'vite'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'

const id=process.argv[2]
assert.ok(['autumn','north'].includes(id))
globalThis.location={search:'?route='+id}
const {driver}=await import('./driver.mjs')
const {selected}=await import('../src/routes.ts')
const server=await preview({preview:{port:4173,host:'127.0.0.1',strictPort:true}})
let browser
try{
  const path='.temp/'+id+'/'
  await mkdir(path,{recursive:true})
  browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  const p=await browser.newPage({viewport:{width:1440,height:810}})
  const errors=new Set()
  p.on('pageerror',e=>errors.add(e.message))
  p.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_OPERATION'))errors.add(m.text())})
  p.on('response',r=>{if(r.status()>=400)errors.add(r.url())})
  const phase=s=>p.waitForSelector('canvas[data-phase='+s+']')
  const shot=name=>p.screenshot({path:path+name+'.jpg',quality:90})
  const k=p.keyboard
  await p.goto('http://127.0.0.1:4173/moto-simulator/')
  await p.click('#simulator')
  await p.click('#routes')
  await p.locator('#route-picker img').evaluateAll(list=>Promise.all(list.map(i=>i.decode())))
  await shot('routes')
  await p.click('[data-route='+id+']')
  await p.waitForURL(url=>url.searchParams.get('route')===id)
  await phase('menu')
  assert.ok((await p.innerText('#lobby h1')).replace(/\s+/g,' ').toLowerCase().includes(selected.title.toLowerCase()))
  await p.click('[data-mode="Free Ride"]')
  await p.click('#garage')
  await p.click('[data-bike=Enduro]');await p.click('#select');await p.click('#start');await phase('ready')
  await k.down('w');await p.waitForFunction(()=>+document.querySelector('[data-metres]').dataset.metres>=55)
  await k.up('w');await k.press('c');await k.press('c')
  await p.waitForSelector('canvas[data-camera=helmet]')
  assert.equal(await p.innerText('#timer').then(t=>t.toLowerCase()),'свободная поездка')
  await k.press('g');await phase('menu')
  await p.click('[data-mode="Time Attack"]')
  await p.click('#garage');await p.click('[data-bike=Adventure]');await p.click('#select')
  await p.click('#start');await phase('ready')
  const held=new Set(),stages=new Set(),captures=id==='autumn'?[196,470,966,2710,3790,5930]:[196,790,1860,3650,4740,6120]
  const start=Date.now()
  const metrics=p.evaluate(()=>new Promise(resolve=>{
    const d=document.querySelector('[data-metres]').dataset,times=[]
    let last=performance.now()
    const tick=t=>{
      times.push(t-last);last=t
      if(d.phase!=='finished')return requestAnimationFrame(tick)
      times.sort((a,b)=>a-b)
      resolve({raf:times.length*1000/times.reduce((a,b)=>a+b),p95:times[Math.floor(times.length*.95)],frames:times.length,over50:times.filter(t=>t>50).length})
    }
    requestAnimationFrame(tick)
  }))
  let reportAt=start+30000
  while(Date.now()-start<420000){
    const d=await p.evaluate(()=>({...document.querySelector('[data-metres]').dataset,speed:+document.querySelector('#speed').textContent,stage:document.querySelector('#stage').textContent}))
    if(Date.now()>reportAt){console.log(id,d.stage,d.metres,d.penalty);reportAt+=30000}
    stages.add(d.stage)
    if(d.phase==='finished')break
    const keys=driver(+d.metres,+d.offset,d.speed/3.6,+d.heading,+d.lean)
    const want=new Set()
    if(keys.throttle)want.add('w')
    if(keys.brake)want.add('s')
    if(keys.steer)want.add(keys.steer>0?'d':'a')
    for(const key of held)if(!want.has(key)){await k.up(key);held.delete(key)}
    for(const key of want)if(!held.has(key)){await k.down(key);held.add(key)}
    if(+d.metres>=captures[0]){
      console.log(id,d.stage,d.metres,d.penalty)
      await shot(String(captures.shift()))
    }
    await delay(55)
  }
  for(const key of held)await k.up(key)
  await phase('finished')
  assert.equal(+await p.getAttribute('canvas[data-phase]','data-metres'),selected.length)
  assert.equal(stages.size,6)
  assert.equal(captures.length,0)
  await shot('finish')
  console.log(id,await p.innerText('#final'),await p.innerText('#stats'),await metrics)
  assert.equal(+await p.getAttribute('canvas[data-phase]','data-penalty'),0)
  await k.press('r');await phase('ready')
  await k.press('g');await phase('menu')
  const rec=await p.innerText('#mode-note')
  assert.match(rec,/Личный рекорд/i)
  await p.reload();await phase('menu')
  assert.equal(await p.innerText('#mode-note'),rec)
  await p.click('#routes');await p.click('[data-route=alpine]');await phase('menu')
  assert.doesNotMatch(await p.innerText('#mode-note'),/Личный рекорд/i)
  assert.deepEqual([...errors],[])
  console.log('PASS',id,rec)
}finally{await browser?.close();server.httpServer.close()}
