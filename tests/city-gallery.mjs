import {chromium} from 'playwright'
import {createServer} from 'vite'
import assert from 'node:assert/strict'
const server=await createServer({server:{port:4198,strictPort:true,host:'127.0.0.1'}})
await server.listen()
let browser
try{
  browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  const p=await browser.newPage({viewport:{width:1440,height:810}})
  const issues=[]
  p.on('pageerror',e=>issues.push(e.message))
  p.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
  p.on('response',r=>{if(r.status()>=400)issues.push(r.url())})
  await p.goto('http://127.0.0.1:4198/screenshots/premium/index.html#city-001')
  assert.equal(await p.inputValue('#edition'),'city')
  assert.equal(await p.locator('#scene option').count(),20)
  for(let i=0;i<20;i++){
    await p.selectOption('#scene',{index:i})
    const id=p.url().split('#city-')[1]
    assert.equal(parseInt(id),Math.floor(i/2)+1)
    for(const mode of ['base','current']){
      const [path,w,h]=await p.locator('#'+mode).evaluate(async img=>{
        await img.decode();return [img.src,img.naturalWidth,img.naturalHeight]
      })
      assert.ok(path.endsWith('/city/'+(mode==='base'?'before':'after')+'/'+id+'.jpg'))
      assert.deepEqual([w,h],[1440,810])
    }
    assert.equal(await p.isVisible('#film'),i<2)
  }
  for(const mode of ['before','after','split','slide']){
    await p.click('[data-mode='+mode+']')
    assert.equal(await p.getAttribute('[data-mode='+mode+']','aria-pressed'),'true')
  }
  await p.focus('#slider');await p.keyboard.press('ArrowRight')
  assert.equal(await p.inputValue('#slider'),'51')
  await p.selectOption('#edition','seasons')
  assert.ok(p.url().includes('#seasons-'))
  await p.selectOption('#edition','city')
  const film=await p.locator('#film').evaluate(a=>new Promise((resolve,reject)=>{
    const video=document.createElement('video')
    video.onerror=()=>reject(Error('decode failed'))
    video.onloadeddata=()=>resolve([video.videoWidth,video.videoHeight,video.duration])
    video.src=a.href
  }))
  assert.deepEqual(film,[1280,720,9])
  for(const width of [1440,390]){
    await p.setViewportSize({width,height:820})
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
  }
  await p.selectOption('#edition','release')
  assert.equal(await p.locator('#scene option').count(),14)
  for(let i=0;i<14;i++){
    await p.selectOption('#scene',{index:i})
    const id=p.url().split('#release-')[1]
    for(const mode of ['base','current']){
      const [path,w,h]=await p.locator('#'+mode).evaluate(async img=>{
        await img.decode();return [img.src,img.naturalWidth,img.naturalHeight]
      })
      assert.ok(path.endsWith('/release/'+(mode==='base'?'before':'after')+'/'+id+'.jpg'))
      assert.deepEqual([w,h],[1440,810])
    }
  }
  const seconds=await p.locator('#film').evaluate(a=>new Promise((resolve,reject)=>{
    const video=document.createElement('video')
    video.onerror=()=>reject(Error('demo decode failed'))
    video.onloadeddata=()=>resolve(video.duration)
    video.src=a.href
  }))
  assert.ok(seconds>=45&&seconds<=90)
  assert.deepEqual(issues,[])
  console.log(browser.version(), '20 city and 14 release pairs, controls, slider, editions, widths, MP4',film,seconds)
}finally{await browser?.close();await server.close()}
