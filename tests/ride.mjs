import {chromium} from 'playwright'
import {preview} from 'vite'
import {mkdir} from 'node:fs/promises'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {length,frame} from '../src/route.ts'
import {driver} from './driver.mjs'

const server=await preview({preview:{port:4173,strictPort:true,host:'127.0.0.1'}})
let browser
try {
  const folder='.temp/ride/'
  await mkdir(folder,{recursive:true})
  const channel=process.env.MG67_BROWSER||'chrome'
  browser=await chromium.launch({channel,chromiumSandbox:true})
  const page=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:1})
  const errors=new Set(),warnings=new Set()
  page.on('pageerror',e=>errors.add(e.message))
  page.on('console',m=>{
    if(m.type()==='error'||m.text().includes('INVALID_OPERATION'))errors.add(m.text().slice(0,800))
    else if(m.type()==='warning')warnings.add(m.text().slice(0,150))
  })
  const {keyboard:k}=page
  const shot=async name=>page.screenshot({path:folder+name+'.jpg',quality:94})
  const phase=state=>page.waitForSelector('[data-phase='+state+']',{timeout:15000})
  const snapshot=()=>{
    const {metres,offset,phase,heading,lean,blocked,impact,model,penalty,camera}=document.querySelector('[data-metres]').dataset
    const text=id=>document.getElementById(id).textContent
    return {s:Number(metres),x:Number(offset),speed:Number(text('speed')),time:text('timer'),stage:text('stage'),phase,
      impact,model,camera,penalty:Number(penalty),heading:Number(heading),lean:Number(lean),blocked:blocked==='true'}
  }
  const read=()=>page.evaluate(snapshot)
  const started=Date.now()
  await page.goto('http://127.0.0.1:4173/moto-simulator/')
  await phase('menu')
  await page.click('#simulator')
  console.log('Chrome',browser.version(),'ready ms',Date.now()-started,await page.evaluate(()=>{
    const gl=document.querySelector('canvas[data-phase]').getContext('webgl2')
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
  }))
  const heap=()=>page.evaluate(()=>performance.memory?Math.round(performance.memory.usedJSHeapSize/1048576):null)
  await shot('01-menu')
  await page.click('#sound')
  assert.equal(await page.getAttribute('#sound','aria-pressed'),'false')
  await page.click('#sound')
  assert.equal(await page.inputValue('#preset'),'Arcade')
  await page.click('[data-mode="Free Ride"]')
  async function select(model,photo){
    await page.click('#garage')
    await page.click('[data-bike='+model+']')
    await page.waitForSelector('canvas[data-model='+model+']')
    if(photo)await shot(photo)
    await page.click('#select')
  }
  async function start(model){
    await page.click('#start')
    await phase('ready')
    const initial=await read()
    assert.equal(initial.model,model)
    assert.equal(initial.speed,0)
    assert.equal(initial.s,0)
  }
  for(const [model,photo] of [['Sport','02-sport'],['Enduro','03-enduro']]){
    await select(model,photo)
    await start(model)
    assert.equal((await read()).time,'Свободная поездка')
    await k.down('w')
    await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>25)
    await k.press('c')
    await page.waitForSelector('canvas[data-camera=wide]')
    await delay(840)
    await shot('04-wide-'+model)
    await page.waitForFunction(()=>+document.querySelector('[data-metres]').dataset.metres>=60)
    await k.up('w')
    const state=await read()
    assert.ok(state.speed>50&&!state.blocked&&state.penalty===0&&state.time==='Свободная поездка')
    console.log('Free Ride, Arcade first bend',model,state.s)
    await k.press('g');await phase('menu')
  }
  await select('Adventure','05-garage')
  assert.equal(await page.inputValue('#preset'),'Arcade')
  await page.click('[data-mode="Time Attack"]')
  await start('Adventure')
  await shot('06-start')
  assert.equal((await read()).camera,'chase')
  await k.press('m')
  await page.waitForSelector('#muted')
  await k.press('m')
  await k.down('w')
  await k.down('d')
  await page.waitForSelector('[data-impact=edge]',{timeout:8000})
  const shoulder=await read()
  assert.ok(shoulder.x>=4.64 && shoulder.speed>25 && !shoulder.blocked)
  assert.equal(shoulder.penalty,4)
  await shot('07-slide')
  await delay(350)
  const slide=await read()
  assert.ok(slide.s>shoulder.s&&slide.speed>shoulder.speed-10)
  await k.up('d')
  await k.down('ArrowLeft')
  await page.waitForFunction(()=>Number(document.querySelector('[data-offset]').dataset.offset)<4)
  await k.up('ArrowLeft');await k.up('w')
  const recovered=await read()
  assert.ok(!recovered.blocked && recovered.speed>0)
  await k.down('ArrowDown')
  await page.waitForFunction(()=>document.querySelector('#speed').textContent==='0')
  await k.up('ArrowDown')
  console.log('Shoulder and recovery',shoulder,recovered)
  await k.press('p');await phase('paused')
  const frozen=await read()
  await delay(350)
  assert.deepEqual(await read(),frozen)
  assert.ok(await page.locator('#modal button').first().evaluate(el=>el===document.activeElement && el.matches(':focus-visible')))
  await k.press('Escape');await phase('riding')
  await k.press('r')
  await phase('ready')
  await k.down('ArrowUp');await k.down('ArrowRight')
  await page.waitForFunction(()=>Number(document.querySelector('[data-lean]').dataset.lean)>.25)
  await k.up('ArrowRight');await k.up('ArrowUp')
  await k.down('w')
  await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)>32)
  await k.up('w');await k.down('s')
  await page.waitForFunction(()=>Number(document.querySelector('#speed').textContent)<10)
  await k.up('s');await k.press('r')
  await phase('ready')
  assert.equal((await read()).time,'00:00.000')
  console.log('PASS mute toggle, arrows, pause/focus, W/S, restart')
  const held=new Set(),inputs=new Set()
  let count=0,brakes=0,advised=false
  async function steer(state,targetX=0){
    const keys=driver(state.s,state.x-targetX,state.speed/3.6,state.heading,state.lean)
    const wanted=new Set()
    if(keys.throttle)wanted.add('w')
    if(keys.brake)wanted.add('s')
    if(keys.steer)wanted.add(keys.steer>0?'d':'a')
    for(const key of held)if(!wanted.has(key)){
      await k.up(key)
      held.delete(key)
    }
    for(const key of wanted)if(!held.has(key)){
      await k.down(key)
      held.add(key)
      if(key==='s')brakes++
      if(key==='a'||key==='d'){inputs.add(key);count++}
    }
  }
  async function release(){
    for(const key of held)await k.up(key)
    held.clear()
  }
  // Take the opposing lane deliberately, then steer away under protection.
  // Read the first impact frame, independent of Playwright polling or JPEG encoding.
  const impactFrame=page.evaluate(()=>new Promise(resolve=>{
    const start=performance.now()
    function inspect(){
      const d=document.querySelector('[data-metres]').dataset
      if(d.impact==='car'){
        resolve({s:+d.metres,x:+d.offset,penalty:+d.penalty,
          speed:+document.getElementById('speed').textContent,
          message:document.getElementById('incident').textContent})
      }else if(+d.metres>110||performance.now()-start>16000)resolve(null)
      else requestAnimationFrame(inspect)
    }
    requestAnimationFrame(inspect)
  }))
  const approach=Date.now()
  let oncoming
  while(Date.now()-approach<16000){
    const state=await read()
    assert.ok(!state.blocked,JSON.stringify(state))
    if(state.impact==='car'||state.s>110)break
    await steer(state,-2.42)
    if(!oncoming&&state.s>49)oncoming=shot('08-oncoming')
    await delay(55)
  }
  await release()
  const contact=await impactFrame
  console.log('First impact frame',contact)
  assert.ok(contact,'No car contact on first approach')
  assert.equal(contact.penalty,5)
  assert.ok(contact.speed<35,'impact speed '+contact.speed)
  assert.ok(Math.abs(contact.x)>1,'impact offset '+contact.x)
  assert.match(contact.message,/Защита/i)
  assert.ok(oncoming)
  await oncoming
  await shot('09-impact')
  await page.waitForFunction(()=>Math.abs(+document.querySelector('[data-offset]').dataset.offset)<.65,{},{timeout:2000})
  while((await read()).s<116&&Date.now()-approach<21000){
    await steer(await read())
    await delay(68)
  }
  await release()
  const clear=await read()
  assert.ok(clear.s>=116&&!clear.blocked&&clear.speed>contact.speed&&clear.penalty===5)
  console.log('Contact and recovery',contact,clear)
  await k.press('r')
  await phase('ready')
  // Play a complete run in real time. Read telemetry and press keys only.
  const captures=[[337,'11-turn'],[875,'13-bridge'],[1920,'15-tunnel'],[3255,'16-railway'],
    [4352,'17-serpentine'],[5910,'18-valley'],[8350,'19-gantry']]
  const photos=[]
  const stages=new Set()
  let gentle=false,tight=false,fast=false,brakedAhead=false,priorBrake=-1000
  let maxRoll=0
  count=brakes=0;inputs.clear()
  const t0=Date.now()
  await k.down('w');held.add('w')
  await phase('riding')
  const sample=page.evaluate(()=>new Promise(resolve=>{
    let n=0
    const start=performance.now()
    const frame=t=>{if(t-start>=10000)resolve(n*1000/(t-start));else{n++;requestAnimationFrame(frame)}}
    requestAnimationFrame(frame)
  }))
  const fullRun=page.evaluate(()=>new Promise(resolve=>{
    const canvas=document.querySelector('[data-metres]'),durations=[]
    let last=performance.now()
    const frame=t=>{
      durations.push(t-last);last=t
      if(canvas.dataset.phase!=='finished')return requestAnimationFrame(frame)
      durations.sort((a,b)=>a-b)
      resolve({raf:durations.length*1000/durations.reduce((a,b)=>a+b,0),
        p95ms:durations[Math.floor(durations.length*.95)],over50ms:durations.filter(d=>d>50).length,frames:durations.length})
    }
    requestAnimationFrame(frame)
  }))
  console.log('Start heap MiB',await heap())
  // Keep the original assertion visible if closing the page also rejects
  // the pending performance sample on a failed or timed-out run.
  void fullRun.catch(()=>{})
  let logAt=t0+20000
  while(Date.now()-t0<420000){
    const state=await read()
    if(Date.now()>=logAt){
      logAt=Date.now()+20000
      console.log('Progress',state.phase,state.s,state.time,state.speed,'km/h, penalty',state.penalty)
    }
    stages.add(state.stage)
    if(state.phase==='finished')break
    assert.ok(!state.blocked,'Hit barrier at '+state.s)
    await steer(state)
    const curvature=Math.abs(frame(state.s).curve)
    maxRoll=Math.max(maxRoll,Math.abs(state.lean))
    if(held.has('s'))priorBrake=state.s
    if(Math.abs(state.lean)>.25){
      if(curvature>.003&&curvature<.009)gentle=true
      if(curvature>.018){
        tight=true
        if(state.s-priorBrake>1&&state.s-priorBrake<60)brakedAhead=true
      }
      if(state.speed>100&&curvature>.003)fast=true
    }
    if(!advised && await page.locator('#caution:visible').filter({hasText:/Тормоз/}).count()){
      advised=true
      photos.push(shot('10-brake'))
    }
    if(captures.length&&state.s>=captures[0][0]){
      const [,name]=captures.shift()
      photos.push(shot(name))
      console.log(name,state.s,state.time,state.speed,'km/h, heap MiB',await heap())
    }
    await delay(52)
  }
  await release()
  await Promise.all(photos)
  console.log('End of control loop',await read())
  console.log('Turns',{gentle,tight,fast,brakedAhead,maxRoll})
  assert.ok(brakes>0&&advised&&gentle&&tight&&fast&&brakedAhead)
  await phase('finished')
  console.log('Full run display timings',await fullRun)
  await shot('20-finish')
  const result=await read()
  assert.equal(result.s,length)
  assert.equal(await page.innerText('#final'),result.time)
  console.log('Final time and penalty',result.time,result.penalty)
  assert.equal(result.penalty,0)
  assert.equal(captures.length,0)
  assert.equal(stages.size,6)
  assert.equal(inputs.size,2)
  assert.ok(await page.getByRole('heading',{name:'Финиш'}).isVisible())
  console.log('Finish',await read(),await page.locator('#stats').innerText(),'brakes',brakes,'steer events',count,'wall ms',Date.now()-t0,'rAF/s first 10s',await sample)
  await page.getByRole('button',{name:/Ещё заезд/i}).click()
  await phase('ready')
  assert.equal((await read()).s,0)
  await k.down('w');await phase('riding');await k.up('w')
  await page.reload()
  await phase('menu')
  await page.click('#simulator')
  await page.waitForSelector('#mode-note',{state:'visible'})
  assert.match(await page.innerText('#mode-note'),/Туристический · Личный рекорд/i)
  const record=await page.innerText('#mode-note')
  assert.ok(record.includes(result.time))
  for(const id of ['Sport','Enduro']){
    await select(id)
    assert.doesNotMatch(await page.innerText('#mode-note'),/Личный рекорд/i)
  }
  await select('Adventure')
  assert.equal(await page.innerText('#mode-note'),record)
  console.log('PASS persisted record isolated by class',record)
  console.log('Warnings',Array.from(warnings).slice(0,4))
  assert.deepEqual([...errors],[])
  console.log('PASS full ride, finish, second start, no console errors')
}finally{
  await browser?.close()
  server.httpServer.close()
}
