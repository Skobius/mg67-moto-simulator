// Standalone Vite harness. The fixture exists only in this test server.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
const folder='.temp/scenery'
await mkdir(folder,{recursive:true})
const vite=await createServer({server:{host:'127.0.0.1',port:4175,strictPort:true,hmr:false},
  plugins:[{name:'scenery',transform(code,id){
    if(!id.endsWith('/src/main.ts'))return
    return code.replace('renderer.setAnimationLoop(tick)',`
      window.surfaceVisible=()=>{
        const water=scene.getObjectByName('seasonal-lake')
        if(!water)return false
        const origin=water.position.clone()
        origin.y+=30
        return new T.Raycaster(origin,new T.Vector3(0,-1,0)).intersectObject(water).length>0
      }
      window.fixture=(s,model='Adventure')=>{
        ride.reset(model)
        ride.s=s;ride.elapsed=s/25;ride.bike.speed=25;ride.bike.spin=-s/.35
        ride.traffic.step(ride.elapsed)
        ride.bike.lean=Math.max(-.48,Math.min(.48,frame(s).curve*23))
        ride.phase='ready'
        previous='menu'
        dirty=true
      }
      renderer.setAnimationLoop(tick)`)
  }}]})
let browser
try{
  await vite.listen()
  browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  const p=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:1})
  const errors=[]
  p.on('pageerror',e=>{if(errors.length<3)console.log(e.message);errors.push(e.message)})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
  p.on('response',r=>{if(!r.ok()&&r.status()!==304)errors.push(r.url())})
  const phase=x=>p.waitForSelector('canvas[data-phase='+x+']')
  const shot=async n=>p.screenshot({path:folder+'/'+n+'.jpg',quality:94})
  for(const [id,spots] of [['alpine',[875,104]],['autumn',[205,483,987,2190,2640,3090,3790,5860]],['north',[190,788,1800,3130,3670,4770,6512]]]){
    await p.goto('http://127.0.0.1:4175/?route='+id+'#ride')
    await phase('menu')
    if(id!=='alpine')assert.ok(await p.evaluate(()=>window.surfaceVisible()),id+' lake must face upwards')
    await shot('menu-'+id)
    await p.click('#start');await phase('ready')
    await p.addStyleTag({content:'#hint{display:none!important}'})
    for(const s of spots){
      await p.evaluate(s=>window.fixture(s),s)
      await p.waitForFunction(s=>+document.querySelector('[data-metres]').dataset.metres===s,s)
      await p.waitForTimeout(170)
      await shot(id+'-'+s)
      if(s===spots[0]&&process.argv.includes('--cards')){
        await p.addStyleTag({content:'main{display:none!important}'})
        await p.screenshot({path:'public/cards/'+id+'.jpg',quality:84})
        await p.addStyleTag({content:'main{display:block!important}'})
      }
    }
    console.log(id,spots)
  }
  assert.deepEqual(errors,[])
}finally{await browser?.close();await vite.close()}
