// Capture the real UI of each release. No camera, game or time hooks.
import {chromium} from 'playwright'
import {preview} from 'vite'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const tag=process.argv[2]
assert.ok(['one','audit','two'].includes(tag))
const outDir=tag==='one'?'.temp/rc7/live1':'dist',folder='.temp/rc7/'+tag+'-shots'
await mkdir(folder,{recursive:true})
const url='http://127.0.0.1:4193/moto-simulator/'
const server=await preview({build:{outDir},preview:{host:'127.0.0.1',port:4193,strictPort:true}})
let browser
try{
 browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
 const p=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:1})
 await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 p.setDefaultTimeout(75000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const click=s=>p.click(s),wait=s=>p.waitForSelector(s)
 const shot=async n=>{await p.waitForTimeout(360);await p.screenshot({path:folder+'/'+n+'.jpg',quality:92});console.log(n)}
 const ready=async(name='Adventure')=>{if(tag!=='one')await wait('canvas[data-loaded='+name+']')}
 await p.goto(url);await wait('#simulator');await shot('home')
 await click('#training');await wait('[data-begin]');await shot('catalog')
 await click('[data-begin="001"]');await wait('#notice')
 await wait('[data-choice=slow]');await click('[data-choice=slow]');await click('#continue')
 await wait('#replay');await shot('report');await click('#replay');await click('#pause-replay')
 for(const [name,view,t] of [['city','rider',0],['traffic','rider',2.2],['plan','plan',1.9]]){
   await click('[data-view='+view+']')
   await p.locator('#scrub').fill(String(t))
   await p.waitForFunction(t=>Math.abs(+document.querySelector('#academy').dataset.time-t)<.002,t)
   await shot(name)
 }
 await p.goto(url);await click('#simulator');await ready();await shot('lobby')
 await click('#garage')
 for(const model of ['Enduro','Sport','Adventure']){
   await click('[data-bike='+model+']');await ready(model);await shot(model)
 }
 await click('#select')
 for(const id of ['alpine','autumn','north']){
   if(id!=='alpine'){
     await p.goto(url+'?route='+id+'#ride');await wait('#start');await ready()
   }
   await click('#start');await wait('canvas[data-phase=ready]')
   await shot(id)
   if(id==='alpine'){
     await p.keyboard.press('c');await p.keyboard.press('c')
     await wait('canvas[data-camera=helmet]');await shot('helmet')
   }
 }
 assert.deepEqual(errors,[])
 console.log('PASS',browser.version(),tag)
}finally{await browser?.close();await server.close()}
