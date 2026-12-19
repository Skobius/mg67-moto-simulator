import {preview} from 'vite'
import {chromium} from 'playwright'
import {once} from 'node:events'
import {sample} from './measure.mjs'

// Record only aggregate collection times in the disposable test browser.
// Kept separate from FPS measurements to avoid trace overhead.
const browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
try{
  for(const name of ['before','after']){
    const server=await preview({base:'/moto-simulator/',build:{outDir:'.temp/performance-'+name+'/build'},
      preview:{host:'127.0.0.1',port:4192,strictPort:true}})
    const p=await browser.newPage({viewport:{width:1440,height:810}})
    const c=await p.context().newCDPSession(p)
    let events=[]
    c.on('Tracing.dataCollected',({value})=>{
      for(const e of value)if(e.ph==='X'&&['MinorGC','MajorGC'].includes(e.name))events.push([e.name,e.dur/1000])
    })
    async function record(stage,fn){
      events=[]
      await c.send('Tracing.start',{categories:'devtools.timeline,v8',transferMode:'ReportEvents'})
      await fn()
      const done=once(c,'Tracing.tracingComplete')
      await c.send('Tracing.end')
      await done
      console.log(name,stage,events.length,events.filter(([label])=>label==='MajorGC').length,
        events.reduce((n,[,ms])=>n+ms,0).toFixed(2),Math.max(0,...events.map(([,ms])=>ms)).toFixed(2))
    }
    try{
      p.setDefaultTimeout(75000)
      await record('startup',async()=>{
        await p.goto('http://127.0.0.1:4192/moto-simulator/?route=north#ride')
        await p.waitForSelector('canvas[data-phase=menu][data-loaded=Adventure]')
      })
      await p.click('#start');await p.waitForSelector('canvas[data-phase=ready]')
      const args={pos:2540,inside:false,count:180}
      await p.evaluate(sample,args)
      await record('ride',async()=>{for(let i=0;i<3;i++)await p.evaluate(sample,args)})
    }finally{await p.close();await server.close()}
  }
}finally{await browser.close()}
