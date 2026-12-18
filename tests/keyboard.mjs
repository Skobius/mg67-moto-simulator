// Open-loop keyboard probes on Alpine Pass, also usable on the v0.2.0 build.
// No route planner, game state injection, synthetic clock or scripted steering aid.
import {chromium} from 'playwright'
import {preview} from 'vite'
import {driver} from './driver.mjs'
import {mkdir} from 'node:fs/promises'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'

const server=await preview({preview:{port:4173,strictPort:true,host:'127.0.0.1'}})
let browser
try{
  browser=await chromium.launch({channel:process.env.MG67_BROWSER||'chrome',chromiumSandbox:true})
  const p=await browser.newPage({viewport:{width:1440,height:810}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const k=p.keyboard
  const phase=key=>p.waitForSelector('canvas[data-phase='+key+']')
  const read=()=>p.evaluate(()=>{
    const d=document.querySelector('canvas[data-phase]').dataset
    return {kmh:+document.querySelector('#speed').textContent,s:+d.metres,x:+d.offset,
      lean:+d.lean,heading:+d.heading,impact:d.impact,blocked:d.blocked==='true'}
  })
  const restart=async()=>{
    await k.up('w')
    await k.press('r')
    await phase('ready')
  }
  await p.goto('http://127.0.0.1:4173/moto-simulator/')
  await phase('menu')
  if(await p.locator('#simulator').count())await p.click('#simulator')
  const upgraded=await p.locator('#preset').count()
  const shots='.temp/keyboard/'
  if(upgraded){
    await mkdir(shots,{recursive:true})
    assert.equal(await p.inputValue('#preset'),'Arcade')
    await p.selectOption('#preset','Expert')
    await p.focus('#sensitivity')
    await k.press('ArrowRight')
    await p.reload()
    await phase('menu')
    if(await p.locator('#simulator').count())await p.click('#simulator')
    assert.equal(await p.inputValue('#preset'),'Expert')
    assert.equal(await p.inputValue('#sensitivity'),'105')
    for(const preset of ['Expert','Balanced']){
      await p.selectOption('#preset',preset)
      await p.click('#start')
      await phase('ready')
      await k.press('F2')
      await p.waitForSelector('#telemetry')
      assert.ok((await p.innerText('#telemetry')).includes(preset==='Expert'?'Продвинутое':'Сбалансированное'))
      await k.down('w')
      await p.waitForFunction(()=>+document.querySelector('#speed').textContent>=30)
      await k.down('a');await delay(200);await k.up('a')
      assert.ok((await read()).lean<0)
      await k.up('w');await k.press('F2')
      await k.press('g');await phase('menu')
    }
    assert.match(await p.innerText('#preset-note'),/сам/)
    await p.focus('#reset-handling')
    await k.press('Enter')
    assert.equal(await p.inputValue('#preset'),'Arcade')
    assert.match(await p.innerText('#preset-note'),/подруливай/)
    await p.screenshot({path:shots+'handling.jpg'})
    assert.equal(await p.inputValue('#sensitivity'),'100')
    await p.setViewportSize({width:390,height:844})
    await p.screenshot({path:shots+'handling-mobile.jpg'})
    await p.setViewportSize({width:1440,height:810})
  }
  await p.click('#start')
  await phase('ready')
  console.log('Chrome',browser.version())
  for(const [key,ms] of [['',100],['a',100],['ArrowRight',100],['a',500]]){
    await k.down('w')
    await p.waitForFunction(()=>+document.querySelector('#speed').textContent>=25)
    const begin=await read()
    if(key)await k.down(key)
    await delay(ms)
    if(key)await k.up(key)
    const released=await read()
    await delay(500)
    const settled=await read()
    console.log(key||'straight',ms,'km/h',begin.kmh,released.kmh,settled.kmh,
      'release x / lean',released.x,released.lean,'after 500ms',settled.x,settled.lean,settled.heading)
    assert.ok(settled.kmh>begin.kmh&&!settled.impact)
    if(key)assert.equal(Math.sign(released.lean),key==='a'?-1:1)
    await restart()
  }
  await k.down('w')
  await p.waitForFunction(()=>+document.querySelector('[data-metres]').dataset.metres>=100)
  const bend=await read()
  console.log('Arcade first bend',bend)
  assert.ok(!bend.blocked&&!bend.impact&&bend.kmh>70)
  await k.up('w')
  if(upgraded){
    await restart()
    assert.equal(await p.locator('#telemetry').isVisible(),false)
    await k.press('F2')
    // Use the test driver for the approach only. The road from 696 to 1110 m
    // is straight. All manoeuvres on it below are separate keyboard actions.
    const held=new Set()
    const begin=Date.now()
    while((await read()).s<748){
      const state=await read()
      assert.ok(!state.blocked&&Date.now()-begin<50000)
      const keys=driver(state.s,state.x,state.kmh/3.6,state.heading,state.lean)
      for(const [key,down] of Object.entries({w:keys.throttle,s:keys.brake,a:keys.steer<0,d:keys.steer>0})){
        if(down&&!held.has(key)){await k.down(key);held.add(key)}
        if(!down&&held.has(key)){await k.up(key);held.delete(key)}
      }
      await delay(65)
    }
    for(const key of held)await k.up(key)
    await k.down('w')
    await delay(850)
    const v0=await read()
    await k.down('d');await delay(340);await k.up('d')
    await delay(1000)
    const right=await read()
    await k.press('c')
    await k.down('ArrowLeft');await delay(340);await k.up('ArrowLeft')
    await delay(1000)
    const left=await read()
    await k.up('w')
    console.log('Straight + two changes under throttle',v0,right,left)
    assert.ok(v0.kmh>=110&&right.kmh>=v0.kmh&&left.kmh>=right.kmh)
    assert.ok(right.x-v0.x>.5&&right.x-left.x>.5&&!left.impact)
    await k.down('s')
    await p.waitForFunction(()=>+document.querySelector('#speed').textContent<=73)
    await k.up('s')
    await delay(250)
    const slow=await read()
    console.log('Braking',slow)
    assert.ok(slow.kmh<74&&slow.kmh>50)
    await k.press('c')
    await k.down('w');await k.down('d')
    await p.waitForSelector('canvas[data-impact=edge]',{timeout:4000})
    const gravel=await read()
    assert.ok(gravel.x>4.65&&!gravel.blocked)
    assert.match(await p.innerText('#telemetry'),/Покрытие +гравий/)
    await p.screenshot({path:shots+'gravel.jpg',quality:90})
    await k.up('d')
    await p.waitForFunction(()=>+document.querySelector('[data-offset]').dataset.offset<4.4,{},{timeout:2000})
    await k.up('w')
    console.log('Edge before release',gravel)
    const returned=await read()
    console.log('Glancing return',returned)
    assert.ok(returned.kmh>gravel.kmh-10&&!returned.blocked&&Math.abs(returned.x)<4.65)
    assert.match(await p.innerText('#telemetry'),/Покрытие +асфальт/)
    await k.press('F2')
    await p.waitForSelector('#telemetry',{state:'hidden'})
  }
  assert.deepEqual(errors,[])
  console.log('PASS keyboard probes')
}finally{
  await browser?.close()
  server.httpServer.close()
}
