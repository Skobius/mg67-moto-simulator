import {chromium} from 'playwright'
import {preview} from 'vite'
import assert from 'node:assert/strict'

// Use the same production entry path for both builds. A first pass warms shaders.
const outDir=process.argv[2]||'dist'
const server=await preview({build:{outDir},preview:{host:'127.0.0.1',port:4186,strictPort:true}})
let browser
try{
  browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  const p=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:1})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const phase=s=>p.waitForSelector('canvas[data-phase='+s+']')
  const t=Date.now()
  await p.goto('http://127.0.0.1:4186/moto-simulator/')
  await phase('menu')
  await p.click('#simulator')
  if(outDir==='dist')await p.waitForSelector('canvas[data-phase=menu][data-loaded=Adventure]')
  assert.equal(await p.inputValue('#quality'),'Medium')
  console.log(outDir,browser.version(),Date.now()-t,'ms',await p.evaluate(()=>{
    const c=document.querySelector('canvas[data-phase]');return [c.width,c.height,c.dataset.loaded]
  }))
  if(outDir==='dist')assert.equal(await p.getAttribute('canvas[data-phase]','data-loaded'),'Adventure')
  await p.click('#start')
  for(let n=0;n<4;n++){
    await phase('ready')
    await p.keyboard.down('w')
    await phase('riding')
    const result=await p.evaluate(()=>new Promise(resolve=>{
      const intervals=[],canvas=document.querySelector('[data-metres]')
      requestAnimationFrame(start=>{
        let last=start
        function frame(time){
          intervals.push(time-last);last=time
          if(time-start<10000)return requestAnimationFrame(frame)
          intervals.sort((a,b)=>a-b)
          resolve({raf:+(intervals.length*1000/(time-start)).toFixed(2),p95:+intervals[Math.floor(.95*intervals.length)].toFixed(1),metres:canvas.dataset.metres})
        }
        requestAnimationFrame(frame)
      })
    }))
    console.log(n||'warmup',result)
    await p.keyboard.up('w')
    await p.keyboard.press('r')
  }
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
