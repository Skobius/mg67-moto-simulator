import {preview} from 'vite'
import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const tag=process.argv[2]||'after'
assert.ok(['before','after'].includes(tag))
const outDir=tag==='before'?'.temp/v3-original':'dist'
const server=await preview({base:'/moto-simulator/',build:{outDir},preview:{host:'127.0.0.1',port:4188,strictPort:true}})
let browser
try{
  browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  const log=[],errors=[]
  for(let n=0;n<4;n++){
    const p=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:1})
    p.setDefaultTimeout(75000)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    const measure=async label=>{
      const row=await p.evaluate(()=>{
        const entries=['navigation','resource'].flatMap(kind=>performance.getEntriesByType(kind))
          .filter(e=>e.name.startsWith(location.origin))
        return {ms:Math.round(performance.now()),body:entries.reduce((s,e)=>s+e.encodedBodySize,0),
          transfer:entries.reduce((s,e)=>s+e.transferSize,0),
          files:entries.map(e=>[new URL(e.name).pathname,e.encodedBodySize])}
      })
      console.log(n,label,row.ms,row.body,row.transfer,row.files.length)
      log.push({n,label,...row})
    }
    await p.goto('http://127.0.0.1:4188/moto-simulator/')
    await p.waitForSelector('canvas[data-phase=menu]')
    await p.waitForSelector('#loading',{state:'hidden'})
    await p.waitForSelector('#simulator')
    await measure('home')
    if(tag==='after'){
      const {files}=log.at(-1)
      assert.ok(files.some(([url,size])=>url.endsWith('launcher.jpg')&&size>0))
      assert.ok(!files.some(([url])=>/\/(models|maps|nature)\//.test(url)))
    }
    if(n===3){
      await p.click('#training')
      await p.click('[data-begin="001"]')
      await p.waitForSelector('#notice')
      await p.waitForSelector('[data-choice=slow]')
      await measure('lesson')
      if(tag==='after')assert.deepEqual(log.at(-1).files.filter(([url])=>/\.glb$|rock_face|\/nature\//.test(url)).map(([url])=>url.split('/').pop()),['grove.glb'])
    }else{
      await p.click('#simulator')
      await p.click('#start')
      await p.waitForSelector('canvas[data-loaded=Adventure][data-phase=ready]')
      await measure('ride')
      const assets=log.at(-1).files.filter(([url])=>url.endsWith('.glb')||url.endsWith('relief.png'))
      assert.deepEqual(assets.map(([url])=>url.split('/').pop()).sort(),tag==='before'?['adventure.glb','rider.glb']:
        ['adventure.glb','fir.glb','relief.png','rider.glb','stone.glb'])
    }
    await p.close()
  }
  await writeFile('.temp/loads-'+tag+'.json',JSON.stringify(log))
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
