// Compare the saved release and the new dist sequentially with the real UI and audio.
import {chromium} from 'playwright'
import {preview} from 'vite'
import {writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {course} from '../src/academy/course.ts'

const dir='.temp/city06/'
await mkdir(dir,{recursive:true})
const logs={}
function stats(times){
  const a=[...times].sort((a,b)=>a-b)
  return [a.length,+(1000*a.length/a.reduce((a,b)=>a+b)).toFixed(2),+a[Math.ceil(.95*a.length)-1].toFixed(2),a.filter(t=>t>50).length]
}
for(const [version,outDir] of [['before',dir+'original'],['after','dist']]){
  const server=await preview({base:'/moto-simulator/',build:{outDir},preview:{host:'127.0.0.1',port:4197,strictPort:true}})
  let browser
  try{
    browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
    const page=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:1})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
    await page.goto('http://127.0.0.1:4197/moto-simulator/')
    await page.click('#training')
    const rows=logs[version]=[]
    for(const {id} of course){
      await page.click('[data-begin="'+id+'"]')
      await page.waitForSelector('#academy[data-page=approach]')
      const sample=await page.evaluate(async()=>{
        const root=document.querySelector('#academy'),wait=()=>new Promise(requestAnimationFrame)
        const canvas=document.querySelector('canvas[data-phase]')
        while(+root.dataset.time< -3.75)await wait()
        const frames=[]
        let last=await wait()
        const begin=+root.dataset.time
        while(+root.dataset.time< -.35&&root.dataset.page==='approach'){
          const now=await wait()
          frames.push(now-last);last=now
        }
        return {begin,end:+root.dataset.time,width:canvas.width,height:canvas.height,frames}
      })
      assert.ok(sample.begin< -3.4&&sample.frames.length>1)
      rows.push({id,...sample})
      console.log(version,id,...stats(sample.frames))
      await page.keyboard.press('Escape')
      await page.waitForSelector('#academy[data-page=catalog]')
    }
    console.log(browser.version(),version,...stats(rows.flatMap(r=>r.frames)))
    assert.deepEqual(errors,[])
    await writeFile(dir+'live.json',JSON.stringify(logs))
  }finally{await browser?.close();await server.close()}
}
