import {chromium} from 'playwright'
import {preview} from 'vite'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {course} from '../src/academy/course.ts'
import {record} from '../src/academy/engine.ts'

const server=await preview({preview:{port:4176,strictPort:true,host:'127.0.0.1'}})
const dir=process.argv.includes('--capture')?'screenshots/release/':'.temp/academy-release/'
let browser
try{
  await mkdir(dir,{recursive:true})
  browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  const p=await browser.newPage({viewport:{width:1440,height:810}})
  const issues=[],shots=[],timings=[]
  p.on('pageerror',e=>{issues.push(e.message);console.error(e)})
  p.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_OPERATION'))issues.push(m.text())})
  p.on('response',r=>{if(r.status()>=400)issues.push(r.url())})
  // Observe real Web Audio nodes without changing the mix reaching the destination.
  await p.addInitScript(()=>{
    const taps=[],sources=[],contexts=new Set(),connect=AudioNode.prototype.connect
    AudioNode.prototype.connect=function(node,...args){
      if(node===this.context.destination){
        contexts.add(this.context)
        const tap=this.context.createAnalyser()
        tap.fftSize=2048;connect.call(this,tap);taps.push(tap)
      }
      if(this instanceof OscillatorNode||this instanceof AudioBufferSourceNode)sources.push(this)
      return connect.call(this,node,...args)
    }
    window.measure=()=>({
      count:sources.length,contexts:contexts.size,
      motor:sources.find(s=>s instanceof OscillatorNode)?.frequency.value,
      peak:Math.max(0,...taps.map(tap=>{
        const values=new Float32Array(tap.fftSize)
        tap.getFloatTimeDomainData(values)
        return Math.max(...values.map(Math.abs))
      }))
    })
  })
  const root=p.locator('#academy')
  const state=s=>p.waitForSelector('#academy[data-page='+s+']',{timeout:30000})
  const clock=t=>p.waitForFunction(t=>+document.querySelector('#academy').dataset.time>=t,t)
  const shot=async(name,title)=>{
    const data=await root.evaluate(e=>[e.dataset.time,document.querySelector('canvas[data-phase]').dataset.camera])
    const section=name==='catalog'?'.catalog':name==='results'?'.finish-course':null
    if(section){
      await p.setViewportSize({width:1440,height:1950})
      await p.locator(section+' img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())))
      await p.locator(section).screenshot({path:dir+name+'.jpg',quality:92})
      await p.setViewportSize({width:1440,height:810})
    }else await p.screenshot({path:dir+name+'.jpg',quality:92})
    shots.push({name,title,time:data[0],camera:data[1]})
  }
  const captureReport=()=>writeFile(dir+'frames.json',JSON.stringify({browser:'Chrome '+browser.version(),viewport:'1440×810',sections:'catalog, results @ 1440×1950, cropped to panel',timings,orders,shots},null,2)+'\n')
  const click=q=>p.click(q,{timeout:15000})
  const sound=()=>p.evaluate(()=>window.measure())
  const quiet=async()=>{
    await p.waitForTimeout(500)
    const s=await sound()
    assert.ok(s.peak<.0002,JSON.stringify(s))
  }
  const fits=async(selector='#academy')=>assert.ok(await p.locator(selector).evaluate(e=>e.scrollWidth<=e.clientWidth+1),selector)
  await p.goto('http://127.0.0.1:4176/moto-simulator/')
  await p.waitForSelector('canvas[data-phase=menu]')
  await shot('home','Меню')
  await p.keyboard.press('Tab');await p.keyboard.press('Tab')
  assert.ok(await p.locator('#training').evaluate(e=>e.matches(':focus-visible')))
  await p.keyboard.press('Enter')
  await p.waitForSelector('[data-begin]')
  assert.equal(await root.locator('.cards article').count(),10)
  assert.equal((await sound()).contexts,0)
  await shot('catalog','Каталог')
  let sources
  const orders={}
  for(const c of course){
    const id=c.id
    await click('[data-begin="'+id+'"]')
    await state('approach')
    await clock(-3.9)
    const measure=p.evaluate(()=>new Promise(resolve=>{
      const intervals=[],start=performance.now()
      let last=start
      const loop=t=>{
        if(t>last)intervals.push(t-last)
        last=t
        if(t-start<2600)return requestAnimationFrame(loop)
        intervals.sort((a,b)=>a-b)
        resolve({raf:intervals.length*1000/(t-start),p95:intervals[Math.floor(intervals.length*.95)],frames:intervals.length})
      }
      requestAnimationFrame(loop)
    }))
    await clock(-3.1)
    const engine=await sound()
    assert.ok(engine.peak>.001&&engine.contexts===1,JSON.stringify(engine))
    sources??=engine.count
    assert.equal(engine.count,sources)
    await p.keyboard.press('Space')
    assert.match(await p.innerText('#notice'),/сохранена/)
    if(id==='001'){
      await click('#academy-sound');await quiet()
      await click('#academy-sound')
      await p.focus('#volume');await p.keyboard.press('ArrowLeft')
      assert.equal(await p.inputValue('#volume'),'65')
    }
    const performance=await measure
    console.log(id,performance,engine)
    timings.push({id,...performance})
    await clock(-.67)
    await shot(id+'-road',c.title)
    await state('question')
    await quiet()
    assert.equal(await root.getAttribute('data-speed'),String(Math.round(c.rider.speed*3.6)))
    assert.equal(await root.getAttribute('data-time'),'0.000')
    assert.doesNotMatch(await root.innerText(),/скрыт|выбоин|дверь|пешеход|из двора/i)
    assert.equal(await root.locator('[aria-pressed=true]').count(),0)
    assert.ok(await p.isDisabled('#continue'))
    await shot(id+'-question',c.question)
    const rolls=new Set()
    for(const a of c.actions){
      const ids=()=>p.locator('[data-choice]').evaluateAll(list=>list.map(b=>b.dataset.choice))
      const order=await ids()
      assert.deepEqual(order.slice().sort(),c.actions.map(a=>a.id).sort())
      rolls.add(order.join())
      const run=record(c,a.id)
      await click('[data-choice='+a.id+']')
      assert.deepEqual(await ids(),order)
      await click('#continue')
      await state('outcome')
      await clock(1.05)
      const active=await sound()
      assert.equal(active.count,sources)
      assert.ok(active.peak>.001,JSON.stringify(active))
      if(a.a!==0)assert.ok(Math.abs(active.motor-engine.motor)>.15)
      await clock(id==='001'?1.66:id==='002'?1.91:id==='005'?10.1:id==='009'?1.94:Math.min(1.43,run.last.t-.15))
      await shot(id+'-motion-'+a.id,c.title+' · '+a.label)
      if(id==='001'&&a.id==='hold'){
        await clock(2.18);await shot('near','Резкое торможение')
      }
      if(id==='001'&&a.id==='slow'){
        await clock(3.21)
        assert.equal(await root.getAttribute('data-speed'),'0')
        await clock(6.6)
        assert.ok(+await root.getAttribute('data-speed')>0)
        await shot('resume','Продолжение поездки')
      }
      await state('freeze')
      assert.ok(await p.locator('.result').evaluate((e,k)=>e.classList.contains(k),run.result))
      assert.equal(await root.getAttribute('data-speed'),String(Math.round(run.last.speed*3.6)))
      await shot(id+'-'+a.id,c.outcomes[run.result])
      await state('report')
      assert.ok((await root.innerText()).includes(c.full))
      console.log(id,a.id,run.result,'motor Hz',active.motor,'peak',active.peak)
      assert.ok((await root.innerText()).includes(a.label))
      assert.ok((await root.innerText()).includes(run.grade))
      if(id==='010')assert.match(await root.innerText(),/Дальние стоп-сигналы загорелись на 1,\d с раньше/)
      if(id==='004')assert.match(await root.innerText(),/До первого рельса/)
      if(a===c.actions[0]){
        await shot(id+'-report','Разбор · '+c.title)
        await click('#replay');await state('replay')
        await click('#pause-replay')
        assert.equal(await root.getAttribute('data-paused'),'true')
        await quiet()
        assert.ok(await p.isVisible('.cue.noted'))
        await click('#reveal')
        const at=await root.getAttribute('data-time')
        if(id<'004')assert.equal(at,run.lamp.t.toFixed(3))
        else assert.ok(run.events.some(e=>e.time.toFixed(3)===at))
        for(const [view,title] of Object.entries(c.cameras)){
          await click('[data-view='+view+']')
          assert.equal(await root.getAttribute('data-time'),at)
          await shot(id+'-'+view+'-view',title+' · '+c.title)
        }
        await click('[data-view=plan]')
        await p.focus('#scrub');await p.keyboard.press('Home')
        assert.equal(await root.getAttribute('data-time'),(-c.rider.approach).toFixed(3))
        // Measure the interval between actual browser clicks, excluding automation latency.
        await p.evaluate(()=>{
          window.clicks=[]
          document.querySelector('#pause-replay').addEventListener('click',()=>window.clicks.push(performance.now()),true)
        })
        for(const rate of [.25,.5,1]){
          await p.selectOption('#rate',String(rate))
          const t=+await root.getAttribute('data-time')
          await click('#pause-replay')
          await p.waitForTimeout(540)
          await click('#pause-replay')
          const dt=+await root.getAttribute('data-time')-t
          const measured=dt*1000/await p.evaluate(()=>window.clicks.at(-1)-window.clicks.at(-2))
          assert.ok(Math.abs(measured-rate)<rate*.43,JSON.stringify({rate,measured,dt}))
        }
        await p.selectOption('#events',{label:'Выбор действия'})
        assert.equal(await root.getAttribute('data-time'),'0.000')
        await click('#reveal');await click('#pause-replay')
        await clock(id==='001'?1.28:id==='002'?1.87:1.55)
        await click('#pause-replay')
        await shot(id+'-plan','Схема · '+c.title)
        if(id==='002'){
          await click('[data-view=driver]')
          await shot('door','Дверь со стороны автомобиля')
        }
        await click('#decision')
      }else if(a!==c.actions.at(-1))await click('#retry')
      else{
        assert.equal(await root.locator('.comparison .current').count(),1)
        assert.equal(await root.locator('.comparison .row').count(),5)
        await shot(id+'-comparison','Сравнение · '+c.title)
        break
      }
      await state('question')
      assert.equal(await root.getAttribute('data-time'),'0.000')
    }
    orders[id]=rolls.size
    if(id==='010'){
      await captureReport()
      await click('#course-results');await state('results')
      assert.equal(await p.locator('[data-review]').count(),10)
      await shot('results','Итоги курса')
    }
    await click('#academy-back');await state('catalog')
    await quiet()
  }
  console.log('distinct orders',orders)
  assert.ok(Object.values(orders).some(n=>n>1))
  await p.reload();await click('#training')
  await p.waitForSelector('[data-begin]')
  assert.match(await p.innerText('.progress'),/10 из 10/)
  const progress=await p.evaluate(()=>JSON.parse(localStorage.getItem('mg67.academy.02')))
  assert.ok(course.every(({id})=>progress[id].length===4))
  await shot('complete','Пройденные уроки')
  await click('#course-results');await state('results')
  await click('[data-review="008"]');await state('approach')
  assert.equal(await root.getAttribute('data-lesson'),'008')
  await click('#academy-back');await state('catalog')
  p.once('dialog',d=>d.accept())
  await click('#reset-progress')
  assert.match(await p.innerText('.progress'),/0 из 10/)
  assert.equal(await p.evaluate(()=>localStorage.getItem('mg67.academy.02')),null)
  await p.setViewportSize({width:390,height:844});await fits()
  await click('[data-begin="002"]');await state('question');await fits()
  await click('[data-choice=slow]');await click('#continue')
  await state('report');await fits()
  await click('#replay');await click('#pause-replay');await fits()
  await p.keyboard.press('Escape');await click('#academy-back');await fits()
  await p.keyboard.press('Escape');await state('home');await fits()
  await click('#simulator');await fits('#menu')
  await click('#garage');await fits('#menu')
  await p.setViewportSize({width:1440,height:810})
  await click('[data-bike=Sport]');await shot('garage','Гараж');await click('#select')
  await click('[data-mode="Free Ride"]');await shot('simulator','Мотосимулятор')
  await click('#start');await p.waitForSelector('canvas[data-phase=ready]')
  await p.keyboard.down('w')
  await p.waitForFunction(()=>+document.querySelector('canvas[data-phase]').dataset.metres>5)
  await p.keyboard.up('w');await p.keyboard.press('p')
  await p.waitForSelector('canvas[data-phase=paused]')
  await shot('pause','Пауза')
  await p.keyboard.press('g')
  await click('#wordmark');await state('home')
  await quiet()
  assert.deepEqual(issues,[])
  console.log('PASS',browser.version(),shots.length,'images, 40 actions, ten replays, audio, mobile, garage, ride, progress, no console errors')
  await captureReport()
}finally{
  await browser?.close()
  server.httpServer.close()
}
