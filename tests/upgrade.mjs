// One isolated browser profile, two local releases at the same origin.
// Unpack the original 1.0 dist into .temp/rc7/live1 before running this check.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {preview} from 'vite'

const original='.temp/rc7/live1',host='127.0.0.1',port=4196
const url='http://'+host+':'+port+'/moto-simulator/'
const fixture={
  'mg67.academy.02':JSON.stringify({'001':['hold','slow'],last:'001'}),
  'mg67.alpine-8400.v2.Adventure':'312.25',
  'mg67.graphics':'Low',
  'mg67.handling.v2':JSON.stringify({preset:'Balanced',sensitivity:1.15})
}
const browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
try{
  const context=await browser.newContext({viewport:{width:1440,height:810}})
  await context.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort())
  const errors=[]
  let firstEntry
  for(const outDir of [original,'dist']){
    const expected=await readFile(outDir+'/index.html','utf8')
    const server=await preview({build:{outDir},preview:{host,port,strictPort:true}})
    const p=await context.newPage()
    try{
      p.setDefaultTimeout(60000)
      p.on('pageerror',e=>errors.push(e.message))
      p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
      p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
      // Only the old page receives fixture data. Its init script dies with that page.
      if(outDir===original)await p.addInitScript(data=>{
        for(const [key,value] of Object.entries(data))localStorage.setItem(key,value)
      },fixture)
      const response=await p.goto(url)
      assert.equal(await response.text(),expected)
      const entry=await p.getAttribute('script[type=module][src]','src')
      assert.ok(entry)
      if(outDir===original)firstEntry=entry
      else assert.notEqual(entry,firstEntry,'Expected the upgraded bundle')
      await p.click('#training')
      assert.match(await p.innerText('.progress'),/1 из 10/)
      assert.match(await p.innerText('#resume-lesson'),/01$/)
      assert.match(await p.innerText('[data-begin="001"]'),/Пройти снова/)
      await p.click('#academy-back')
      await p.click('#simulator')
      await p.waitForSelector('#mode-note')
      assert.match(await p.innerText('#mode-note'),/Личный рекорд\s*·\s*05:12\.250/)
      assert.equal(await p.inputValue('#quality'),'Low')
      assert.equal(await p.inputValue('#preset'),'Balanced')
      assert.equal(await p.inputValue('#sensitivity'),'115')
      const saved=await p.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(fixture))
      assert.deepEqual(saved,fixture)
      assert.deepEqual(errors,[])
      console.log(outDir,entry,'progress, record, quality and handling OK')
    }finally{
      await p.close()
      await server.close()
    }
  }
  console.log('PASS',browser.version(),'same-origin 1.0 to 2.0 save compatibility')
}finally{await browser.close()}
