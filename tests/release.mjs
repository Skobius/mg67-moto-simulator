import {preview} from 'vite'
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const server=await preview({preview:{port:4177,host:'127.0.0.1',strictPort:true}})
const url='http://127.0.0.1:4177/moto-simulator/'
const dir='.temp/release/'
let browser
try{
  await mkdir(dir,{recursive:true})
  browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  const errors=new Set()
  const p=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true})
  p.on('pageerror',e=>errors.add(e.message))
  p.on('console',m=>{if(m.type()==='error'||m.text().includes('INVALID_OPERATION'))errors.add(m.text())})
  p.on('request',r=>{if(!r.url().startsWith(url)&&/^https?:/.test(r.url()))errors.add(r.url())})
  p.on('response',r=>{if(r.status()>=400)errors.add(r.url())})
  await p.addInitScript(()=>{
    const counts={}
    for(const name of ['Buffer','Texture','Program','Framebuffer','Renderbuffer','VertexArray']){
      const proto=WebGL2RenderingContext.prototype
      const make=proto['create'+name],drop=proto['delete'+name],alive=new WeakSet()
      counts[name]=0
      proto['create'+name]=function(...args){
        const obj=make.apply(this,args)
        if(obj){alive.add(obj);counts[name]++}
        return obj
      }
      proto['delete'+name]=function(obj){
        if(alive.delete(obj))counts[name]--
        return drop.call(this,obj)
      }
    }
    window.objects=counts
  })
  const tap=q=>p.tap(q)
  const shot=name=>p.screenshot({path:dir+name+'.jpg',quality:92})
  const state=s=>p.waitForSelector('#academy[data-page='+s+']')
  const fits=async(q='#academy')=>assert.ok(await p.locator(q).evaluate(e=>e.scrollWidth<=e.clientWidth+1),q)
  await p.goto(url)
  await p.waitForSelector('[data-phase=menu]')
  await tap('#about');await fits('#project-info');await shot('about')
  assert.match(await p.innerText('#project-info'),/Глеб Симдянкин/)
  assert.equal(await p.getAttribute('#project-info a','href'),'https://github.com/Skobius/mg67-moto-simulator')
  await tap('#project-info button');await tap('#training');await fits()
  await tap('[data-begin="009"]');await tap('#notice');await state('question')
  await fits();await shot('phone');await tap('[data-choice=slow]');await tap('#continue')
  await state('report');await fits();await tap('#replay');await tap('#pause-replay')
  await tap('[data-view=driver]');await fits()
  await p.setViewportSize({width:844,height:390});await fits();await shot('replay')
  await tap('#academy-back');await tap('#academy-back');await state('catalog')
  await p.setViewportSize({width:390,height:844})
  await p.reload();await tap('#training');await p.waitForSelector('#resume-lesson')
  let baseline
  for(let i=0;i<3;i++){
    for(const id of ['005','008','009']){
      await tap('[data-begin="'+id+'"]');await state('approach')
      await p.waitForTimeout(650)
      await tap('#academy-back');await state('catalog')
    }
    const stats=await p.evaluate(()=>window.objects)
    console.log('After catalog return',i+1,JSON.stringify(stats))
    baseline??=stats
    assert.deepEqual(stats,baseline)
  }
  await tap('#academy-back');await tap('#simulator');await tap('#routes')
  await fits('#route-picker');await shot('routes-mobile')
  await tap('[data-route=north]');await p.waitForURL(/route=north/)
  await p.waitForSelector('[data-phase=menu]');await fits('#menu')
  await tap('#wordmark');await state('home')
  await p.setViewportSize({width:1440,height:810})
  await tap('#about');await shot('info');await p.keyboard.press('Escape')
  await p.waitForSelector('dialog[open]',{state:'hidden'})
  assert.deepEqual([...errors],[])
  const unsupported=await browser.newPage()
  await unsupported.addInitScript(()=>{HTMLCanvasElement.prototype.getContext=()=>null})
  await unsupported.goto(url);await unsupported.waitForSelector('#reload')
  assert.match(await unsupported.innerText('#status'),/WebGL 2/)
  const flaky=await browser.newPage()
  await flaky.route('**/maps/*.hdr',route=>route.abort(),{times:1})
  await flaky.goto(url);await flaky.click('#simulator');await flaky.waitForSelector('#reload')
  assert.match(await flaky.innerText('#status'),/загрузить/)
  await flaky.click('#reload');await flaky.click('#simulator')
  await flaky.waitForSelector('[data-phase=menu][data-loaded=Adventure]')
  console.log('PASS',browser.version(),'touch, replay, scene disposal, route change, WebGL unavailable, failed HDR and recovery')
}finally{await browser?.close();server.httpServer.close()}
