// Identical camera poses for the two renderers. Only the test server exposes the fixture.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {relative} from 'node:path'
import assert from 'node:assert/strict'
import {clearance} from './clearance.mjs'
const [name='preview',...custom]=process.argv.slice(2)
assert.match(name,/^[a-z0-9-]+$/)
const season=custom[0]?.startsWith('--route=')?custom.shift().slice(8):null
if(season)assert.ok(['alpine','autumn','north'].includes(season))
const folder=season?'.temp/seasons05/'+name+'/'+season:'.temp/nature04/'+name
await mkdir(folder,{recursive:true})
const shots=season?{
  alpine:[0,25,337,'337h','880p',2450,4352,'5850p',5910],
  autumn:[0,104,196,470,510,966,1550,2190,2600,2720,'2720p','2650p',3790,4490,5860,6350,'196h','2190h'],
  north:[0,104,196,790,1500,1860,2540,2635,3500,3650,'3650p','3590p',4740,6120,6730,7000,'196h','2635h']
}[season]:[0,25,76,140,214,287,337,400,475,545,658,753,880,1260,1920,2450,3690,4352,5550,5850,5910,6050,7550,8200,'337h','25h','2450h','5850p','880p']
const server=await createServer({server:{host:'127.0.0.1',port:4177,hmr:false},
  plugins:[{name:'nature-inspection',enforce:'pre',load(id){
    if(name!=='before')return
    const path=relative(process.cwd(),id).replaceAll('\\','/')
    if(/^src\/[a-z0-9/.-]+\.(ts|css)$/i.test(path))return execFileSync('git',['show',(season?'a039d25:':'5ed2906:')+path],{encoding:'utf8'})
  },transform(code,id){
    if(name==='audit'&&id.endsWith('/src/world.ts'))return code.replace('// Geometry is immutable.',`
      window.audit=(${clearance.toString()})(T,frame,edge,length,groups,{
        rock:stones,chip:[chips],tree:[fir.stem,...fir.far,...fir.crowns,...(grove??[]).flatMap(t=>[t.crown,t.stem,t.far])],
        shrubs:[bush],meadow:meadowModels?[grass,meadowModels.tuft,meadowModels.flowers]:[],posts:[marker,pole,post,...signs]
      })
      // Geometry is immutable.`)
    if(!id.endsWith('/src/main.ts'))return
    return code.replace('renderer.setAnimationLoop(tick)',`
      let fixed=false
      window.inspectPass=(s,mode,film)=>{
        fixed=true
        ride.reset()
        ride.s=s;ride.elapsed=s/25;ride.bike.spin=-s/.35;ride.bike.speed=25
        ride.traffic.step(ride.elapsed)
        ride.bike.lean=Math.max(-.48,Math.min(.48,frame(s).curve*23))
        ride.phase='ready'
        camera.helmet=mode==='h'
        previous='menu';dirty=true;mirrorAt=-Infinity
        last=ride.elapsed*1000;acc=0
        tick(last)
        if(mode==='p'){
          const c=new T.PerspectiveCamera(51,innerWidth/innerHeight,.075,12000)
          c.position.set(...point(s-3,-3.6,2.1))
          c.lookAt(...point(s,1.3,1.45))
          world(s,setting,true,c,sun,ride.elapsed);sky(c);renderer.render(scene,c)
        }
        if(film)return screen.toDataURL('image/jpeg',.91)
      }
      renderer.setAnimationLoop(t=>{if(!fixed)tick(t)})`)
  }}]})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  const p=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:1})
  p.setDefaultTimeout(75000)
  const errors=[]
  p.on('console',m=>{if(m.type()==='error'||/INVALID_|fallback|Using built-in/.test(m.text())){console.log(m.text().slice(0,800));errors.push(m.text())}})
  p.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  await p.goto(server.resolvedUrls.local[0]+'?route='+(season??'alpine')+'&nature='+(!season&&name==='before'?'classic':'alpine')+'#ride')
  await p.waitForSelector('canvas[data-phase=menu][data-loaded=Adventure]')
  if(name==='audit'){
    const report=await p.evaluate(()=>window.audit)
    console.log(JSON.stringify(report))
    assert.equal(Object.keys(report.counts).length,season==='north'?5:6)
    assert.deepEqual(report.hits,[])
  }else if(name==='covers'){
    await p.selectOption('#quality','High')
    await p.addStyleTag({content:'body>*:not(canvas){display:none!important}'})
    for(const [file,width,height] of [['launcher',1920,1080],['launcher-tall',1080,1600]]){
      await p.setViewportSize({width,height})
      await p.waitForFunction(w=>document.querySelector('body>canvas').width===w,width)
      await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))))
      await p.screenshot({path:folder+'/'+file+'.jpg',quality:88})
    }
  }else{
    await p.click('#start')
    await p.waitForSelector('canvas[data-phase=ready]')
    await p.addStyleTag({content:'body>*:not(canvas){display:none!important}'})
    if(name==='film'){
      const start=Number(custom[0]??210)
      assert.ok(Number.isFinite(start)&&start>=0&&start<=8200)
      for(let i=0;i<240;i++){
        const data=await p.evaluate(s=>window.inspectPass(s,'',true),start+i*25/30)
        await writeFile(folder+'/'+i+'.jpg',Buffer.from(data.split(',')[1],'base64'))
      }
    }else for(const shot of custom.length?custom:shots){
      assert.match(String(shot),/^\d+[hp]?$/)
      await p.evaluate(id=>window.inspectPass(parseInt(id),String(id).slice(-1)),shot)
      await p.screenshot({path:folder+'/'+shot+'.jpg',quality:94})
      console.log(shot)
    }
  }
  assert.deepEqual(errors,[])
}finally{await browser?.close();await server.close()}
