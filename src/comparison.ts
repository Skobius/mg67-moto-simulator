import * as T from 'three'
import type {Surfaces} from './materials.ts'
import type {loadBike} from './premium.ts'
import {point,frame,route} from './route.ts'
import {routes,selected} from './routes.ts'
import {ChaseCamera} from './camera.ts'
import {Ride} from './ride.ts'
import './comparison.css'

const views:Record<string,[number,string][]>={
  alpine:[[0,'Хребет'],[25,'Обочина'],[337,'Вираж'],[880,'Мост'],[1260,'Скалы'],
    [1920,'Тоннель'],[2450,'Лес'],[4352,'Асфальт'],[5850,'Озеро'],[7550,'Подъём']],
  autumn:[[196,'Роща'],[470,'Деревня'],[966,'Деревянный мост'],[1550,'Серпантин'],
    [2720,'Озеро'],[3790,'Переправа'],[5860,'Обочина']],
  north:[[0,'Хребты'],[196,'Снежный лес'],[790,'Посёлок'],[1860,'Скалы'],
    [2540,'Дорога'],[3650,'Замёрзшее озеро'],[6120,'Перевал']]
}

// The bike, lights and common surface maps survive a switch. Release the
// instanced buffers as well as textures held only by custom shader uniforms.
function clearScenery(scene:T.Scene,sun:T.DirectionalLight,maps:Surfaces){
  const keep=new Set<T.Texture>(Object.values(maps))
  const resources=new Set<{dispose():void}>()
  function texture(value:unknown){
    if(value instanceof T.Texture&&!keep.has(value))resources.add(value)
  }
  for(const node of [...scene.children]){
    if(node instanceof T.Light||node===sun.target)continue
    node.removeFromParent()
    node.traverse(obj=>{
      if(!(obj instanceof T.Mesh))return
      if(obj instanceof T.InstancedMesh)resources.add(obj)
      resources.add(obj.geometry)
      for(const mat of [obj.material].flat()){
        if(resources.has(mat))continue
        resources.add(mat)
        Object.values(mat).forEach(texture)
        if(mat instanceof T.ShaderMaterial)for(const u of Object.values(mat.uniforms))texture(u.value)
      }
    })
  }
  for(const item of resources)item.dispose()
}

export function compare(renderer:T.WebGLRenderer,scene:T.Scene,maps:Surfaces,
  bike:NonNullable<Awaited<ReturnType<typeof loadBike>>>,sun:T.DirectionalLight,direction:T.Vector3,
  modern:boolean,resize:()=>void,rebuild:(modern:boolean)=>Promise<void>,draw:(s:number,view:T.Camera)=>void){
  const ride=new Ride(route),camera=new ChaseCamera(47,1,.075,12000)
  const bar=document.createElement('section')
  bar.id='nature-view'
  bar.setAttribute('aria-label','Сравнение природы')
  const poses=views[selected.id]
  bar.innerHTML=`
    <select id="compare-season" aria-label="Сезон">${routes.map(r=>'<option value="'+r.id+'">'+r.title+'</option>').join('')}</select>
    <select id="compare-spot" aria-label="Ракурс">${poses.map(([s,name])=>'<option value="'+s+'">'+name+' · '+s+' м</option>').join('')}</select>
    <div role="group" aria-label="Окружение">
      <button id="classic">Классика</button><button id="alpine">Новая</button>
    </div>
    <button id="apply">К заезду →</button>
    <output role="status" hidden></output>`
  document.body.append(bar)
  const season=bar.querySelector<HTMLSelectElement>('#compare-season')!
  const list=bar.querySelector<HTMLSelectElement>('#compare-spot')!
  const status=bar.querySelector('output')!
  const old=bar.querySelector<HTMLButtonElement>('#classic')!,fresh=bar.querySelector<HTMLButtonElement>('#alpine')!
  const url=new URL(location.href)
  season.value=selected.id
  let busy=false
  function render(){
    if(busy)return
    const s=Number(list.value),f=frame(s)
    scene.add(bike.root)
    sun.target.position.set(...point(Math.round(s/3)*3+12))
    sun.position.copy(sun.target.position).add(direction)
    ride.s=s;ride.elapsed=s/25;ride.bike.speed=25
    ride.bike.lean=T.MathUtils.clamp(f.curve*23,-.48,.48)
    camera.aspect=innerWidth/innerHeight
    camera.update(ride,1)
    if([5850,2720,3650].includes(s)){
      if(camera.aspect<1)camera.position.set(...point(s-5,-4.4,2.1))
      else camera.position.set(...point(s-3,-3.6,2.1))
      camera.lookAt(...point(s,camera.aspect<1?0:1.3,1.45))
    }
    camera.updateProjectionMatrix()
    bike.root.position.set(...point(s))
    bike.root.rotation.set(Math.atan(f.grade),-f.a,0,'YXZ')
    bike.update(ride.bike.lean,-s/.35,false,25)
    draw(s,camera)
    old.setAttribute('aria-pressed',String(!modern))
    fresh.setAttribute('aria-pressed',String(modern))
    renderer.domElement.dataset.phase='compare'
    renderer.domElement.dataset.metres=String(s)
  }
  async function change(next:boolean){
    if(busy||modern===next)return
    busy=true;bar.inert=true
    status.hidden=false;status.textContent='Загружаем окружение…'
    renderer.domElement.dataset.phase='loading'
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    bike.root.removeFromParent()
    clearScenery(scene,sun,maps)
    renderer.renderLists.dispose()
    try{
      await rebuild(next)
      busy=false;modern=next
      render()
      status.hidden=true;bar.inert=false
      ;(modern?fresh:old).focus({preventScroll:true})
    }catch{
      status.textContent='Не удалось загрузить окружение. Esc — вернуться к выбору трассы.'
    }
  }
  function navigate(action:'apply'|'leave'|'season'){
    if(action!=='season')url.searchParams.delete('compare')
    if(action!=='leave')url.searchParams.set('nature',modern?'alpine':'classic')
    if(action==='season')url.searchParams.set('route',season.value)
    if(action==='apply')url.searchParams.set('start','1')
    url.hash='ride'
    location.replace(url)
  }
  season.onchange=()=>navigate('season')
  list.onchange=render
  old.onclick=()=>change(false)
  fresh.onclick=()=>change(true)
  bar.querySelector<HTMLButtonElement>('#apply')!.onclick=()=>navigate('apply')
  window.addEventListener('keydown',e=>{
    if(e.code==='Escape')navigate('leave')
    if(e.code==='Space'&&!(e.target instanceof HTMLSelectElement)&&!(e.target instanceof HTMLButtonElement)){
      e.preventDefault()
      if(!e.repeat)void change(!modern)
    }
  })
  window.addEventListener('resize',()=>{resize();render()})
  resize();render()
}
