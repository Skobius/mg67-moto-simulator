import {preview} from 'vite'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const server=await preview({base:'/moto-simulator/',preview:{host:'127.0.0.1',port:4195,strictPort:true}})
let browser
try{
  browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  const p=await browser.newPage({viewport:{width:1440,height:810},deviceScaleFactor:1})
  p.setDefaultTimeout(75000)
  const errors=[],assets=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  p.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
  p.on('request',r=>{if(r.url().includes('/nature/'))assets.push(r.url().split('/').pop())})
  await p.addInitScript(()=>{
    const counts={buffers:0,textures:0}
    const proto=WebGL2RenderingContext.prototype
    for(const [kind,key] of [['Buffer','buffers'],['Texture','textures']]){
      const create=proto['create'+kind],drop=proto['delete'+kind],live=new WeakSet()
      proto['create'+kind]=function(){
        const item=create.call(this)
        if(item){live.add(item);counts[key]++}
        return item
      }
      proto['delete'+kind]=function(item){
        if(live.delete(item))counts[key]--
        return drop.call(this,item)
      }
    }
    window.objects=counts
  })
  const menu=()=>p.waitForSelector('canvas[data-phase=menu][data-loaded=Sport]')
  await p.goto('http://127.0.0.1:4195/moto-simulator/?bike=Sport&mode=free#ride')
  await menu()
  assert.deepEqual(assets.sort(),['fir.glb','relief.png','stone.glb'])
  await p.focus('#garage')
  await p.keyboard.press('Tab')
  assert.ok(await p.locator('#compare').evaluate(e=>e.matches(':focus-visible')))
  await p.keyboard.press('Enter')
  await p.waitForSelector('canvas[data-phase=compare]')
  const select='#compare-spot'
  const scene=()=>p.screenshot({clip:{x:0,y:0,width:1440,height:550}})
  const at=()=>p.getAttribute('canvas[data-phase]','data-metres')
  const ready=id=>p.waitForSelector('#'+id+'[aria-pressed=true]')
  const memory=()=>p.evaluate(()=>({...window.objects}))
  for(const [route,n] of [['alpine',10],['autumn',7],['north',7]]){
    if(route!=='alpine'){
      await p.selectOption('#compare-season',route)
      await p.waitForURL(url=>url.searchParams.get('route')===route)
      await ready('alpine')
    }
    const poses=await p.locator(select+' option').evaluateAll(nodes=>nodes.map(e=>e.value))
    assert.equal(poses.length,n)
    const images=[]
    for(const s of poses){
      await p.selectOption(select,s)
      assert.equal(await at(),s)
      images.push(await scene())
    }
    await p.evaluate(()=>document.activeElement.blur())
    await p.keyboard.press('Space')
    await ready('classic')
    assert.equal(await at(),poses.at(-1))
    for(const [i,s] of poses.entries()){
      await p.selectOption(select,s)
      assert.equal(await at(),s)
      assert.ok(!(await scene()).equals(images[i]),'Unchanged landscape at '+s)
    }
    await p.click('#alpine');await ready('alpine')
    const first=await memory()
    await p.click('#classic');await ready('classic')
    await p.click('#alpine');await ready('alpine')
    const repeat=await memory()
    console.log(route,poses.length,first,repeat)
    assert.deepEqual(repeat,first)
  }
  await p.setViewportSize({width:390,height:844})
  await p.selectOption(select,'3650')
  await p.click('#classic');await ready('classic')
  await p.focus('#alpine')
  await p.keyboard.press('Tab')
  assert.ok(await p.locator('#apply').evaluate(e=>e.matches(':focus-visible')))
  assets.length=0
  await p.keyboard.press('Space')
  await p.waitForSelector('canvas[data-phase=ready][data-loaded=Sport]')
  assert.equal(await p.getAttribute('[data-mode="Free Ride"]','aria-pressed'),'true')
  assert.equal(new URL(p.url()).searchParams.get('nature'),'classic')
  assert.deepEqual(assets,[])
  assert.deepEqual(errors,[])
  console.log('PASS production comparison, 24 poses, WebGL disposal, keyboard, portrait, classic ride')
}finally{await browser?.close();await server.close()}
