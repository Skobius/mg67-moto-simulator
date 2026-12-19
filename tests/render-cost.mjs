// Run after performance.mjs. Diagnostic substitutions exist only in this page.
import {preview} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const tag=process.argv[2]||'before'
assert.ok(['before','after'].includes(tag))
const outDir='.temp/performance-'+tag+'/build'
const server=await preview({base:'/moto-simulator/',build:{outDir},preview:{host:'127.0.0.1',port:4189,strictPort:true}})
let browser
try{
  browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  for(const [id,s] of [['north',2540],['autumn',2120],['alpine',2360]]){
    const p=await browser.newPage({viewport:{width:1440,height:810}})
    p.setDefaultTimeout(75000)
    await p.goto('http://127.0.0.1:4189/moto-simulator/?route='+id+'#ride')
    await p.waitForSelector('canvas[data-phase=menu][data-loaded=Adventure]')
    await p.click('#start');await p.waitForSelector('canvas[data-phase=ready]')
    const data=await p.evaluate(async s=>{
      const b=window.bench,{renderer:r,scene,camera}=b
      const gl=r.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
      if(!ext)return null
      b.reset(s,false)
      b.step()
      const direct=r.renderBufferDirect
      let exclude=''
      r.renderBufferDirect=function(cam,sc,g,m,o,group){
        if(exclude==='plants'&&o.isInstancedMesh&&o.material.alphaTest||
           exclude==='rocks'&&g.type==='DodecahedronGeometry'||
           exclude==='mountains'&&o.name==='ridge'||
           exclude==='valley'&&m.isShaderMaterial&&g.attributes.position.count===5124||
           exclude==='suit'&&o.isSkinnedMesh)return
        direct.call(this,cam,sc,g,m,o,group)
      }
      const result={},pending=[]
      const wait=()=>new Promise(requestAnimationFrame)
      const poll=()=>{
        if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
          for(const [q] of pending)gl.deleteQuery(q)
          pending.length=0
        }
        while(pending.length&&gl.getQueryParameter(pending[0][0],gl.QUERY_RESULT_AVAILABLE)){
          const [q,name]=pending.shift()
          result[name].times.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
          gl.deleteQuery(q)
        }
      }
      for(let i=0;i<30;i++){await wait();r.render(scene,camera)}
      const names=['all','shadow','plants','rocks','mountains','valley','suit']
      for(let i=0;i<42;i++){
        for(const name of names){
          await wait();poll()
          r.info.reset()
          exclude=name
          r.shadowMap.autoUpdate=name!=='shadow'
          const q=gl.createQuery()
          gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
          r.render(scene,camera)
          gl.endQuery(ext.TIME_ELAPSED_EXT)
          pending.push([q,name])
          result[name]??={times:[],calls:r.info.render.calls,tris:r.info.render.triangles}
        }
        // Always reuse a full shadow map, even on the reverse sweep.
        names.splice(2,5,...names.slice(2).reverse())
      }
      for(let i=0;i<20&&pending.length;i++){await wait();poll()}
      for(const row of Object.values(result)){
        row.times.sort((a,b)=>a-b)
        row.n=row.times.length
        row.ms=+row.times[Math.floor(row.n/2)]?.toFixed(3)
        delete row.times
      }
      return result
    },s)
    console.log(id,JSON.stringify(data))
    await p.close()
  }
}finally{await browser?.close();await server.close()}
