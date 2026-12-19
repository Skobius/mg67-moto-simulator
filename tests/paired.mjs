// Run performance.mjs before and after first. Pair passes from two local
// builds with idle instrumented pages between turns. No parallel rendering.
import {preview} from 'vite'
import {chromium} from 'playwright'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {sample} from './measure.mjs'
const servers=[]
const nature=process.argv.includes('--nature')
const path=process.argv.includes('--seasons')?'.temp/performance-seasons-':nature?'.temp/performance-nature-':'.temp/performance-'
let browser
try{
  const variants=['before','after']
  browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  for(const [index,name] of variants.entries()){
    await mkdir(path+'pair-'+name,{recursive:true})
    servers.push(await preview({base:'/moto-simulator/',build:{outDir:path+name+'/build'},
      preview:{host:'127.0.0.1',port:4190+index,strictPort:true}}))
  }
  for(const id of (nature?['alpine']:['north','autumn','alpine'])){
    const cases=[],errors=[]
    for(const [index,name] of variants.entries()){
      const data=JSON.parse(await readFile(path+name+'/'+id+'.json','utf8'))
      if(cases.length){
        assert.equal(data.browser,cases[0].data.browser)
        assert.deepEqual(data.profile.buffer,cases[0].data.profile.buffer)
        assert.equal(data.pos,cases[0].data.pos)
      }
      data.runs=[]
      const p=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:1})
      p.setDefaultTimeout(75000)
      p.on('pageerror',e=>errors.push(e.message))
      p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
      await p.goto('http://127.0.0.1:'+(4190+index)+'/moto-simulator/?route='+id+'#ride')
      await p.waitForSelector('canvas[data-phase=menu][data-loaded=Adventure]')
      assert.equal(await p.inputValue('#quality'),'Medium')
      await p.click('#start');await p.waitForSelector('canvas[data-phase=ready]')
      await p.evaluate(s=>window.bench.reset(s,false),data.pos)
      cases.push({p,name,data})
    }
    const positions=nature?[['alpine',231],['forest',2360],['lake',5850]]:[[id,cases[0].data.pos]]
    for(const [key,pos] of positions){
      for(const {data} of cases){data.runs=[];data.pos=pos}
      for(let i=0;i<5;i++){
        for(const {p,name,data} of cases){
          await p.bringToFront()
          assert.equal(await p.evaluate(()=>document.visibilityState),'visible')
          const r=await p.evaluate(sample,{pos,inside:false,count:180})
          data.runs.push(r)
          console.log(key,i,name,r.s.toFixed(3),Math.round(r.frames.reduce((t,f)=>t+f[0],0)))
        }
        cases.reverse()
      }
      for(const {p,name,data} of cases){
        data.profile.memory=await p.evaluate(()=>({...window.bench.renderer.info.memory}))
        await writeFile(path+'pair-'+name+'/'+key+'.json',JSON.stringify(data))
      }
    }
    for(const {p} of cases)await p.close()
    assert.deepEqual(errors,[])
  }
}finally{await browser?.close();for(const server of servers)await server.close()}
