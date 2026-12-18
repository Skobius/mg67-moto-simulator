import {createServer} from 'vite'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
const server=await createServer({plugins:[{name:'three-entry',resolveId(id){if(id==='/cards-three.js')return id},load(id){if(id==='/cards-three.js')return "export * from 'three'"}}],server:{host:'127.0.0.1',port:4178,strictPort:true,hmr:false}})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  const page=await browser.newPage({viewport:{width:720,height:405}})
  await page.route('**/cards.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><link rel="icon" href="data:,">'}))
  await page.goto('http://127.0.0.1:4178/cards.html')
  page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
  await mkdir('public/cards',{recursive:true})
  const ids=await page.evaluate(async()=>{
    const {classroom}=await import('/src/academy/view.ts')
    const {course}=await import('/src/academy/course.ts')
    const {record}=await import('/src/academy/engine.ts')
    const maps=await (await import('/src/materials.ts')).loadSurfaces()
    const T=await import('/cards-three.js')
    const renderer=new T.WebGLRenderer({antialias:true})
    renderer.setSize(720,405);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap
    renderer.toneMapping=T.NeutralToneMapping;renderer.toneMappingExposure=1.09
    window.shot=id=>{
      const c=course.find(c=>c.id===id),room=classroom(renderer,maps,id)
      room.render(record(c,c.actions[0].id),0,'rider')
      const data=renderer.domElement.toDataURL('image/jpeg',.84).split(',')[1]
      room.dispose()
      return data
    }
    return course.map(c=>c.id)
  })
  for(const id of ids){
    const jpeg=await page.evaluate(id=>window.shot(id),id)
    await writeFile('public/cards/'+id+'.jpg',Buffer.from(jpeg,'base64'))
    console.log(id,jpeg.length)
  }
}finally{await browser?.close();await server.close()}
