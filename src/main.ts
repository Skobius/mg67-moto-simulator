import {selected,winter,autumn} from './routes.ts'
import * as T from 'three'
import {buildWorld} from './world.ts'
import {landscape} from './sky.ts'
import {motorcycle} from './bike.ts'
import {ChaseCamera} from './camera.ts'
import {vehicles} from './vehicles.ts'
import {controls} from './input.ts'
import {Ride} from './ride.ts'
import {step} from './handling.ts'
import {telemetry} from './telemetry.ts'
import {route,point,frame} from './route.ts'
import {AudioEngine} from './audio.ts'
import {loadSurfaces} from './materials.ts'
import {photoMode} from './photo.ts'
import {levels,quality} from './quality.ts'
import {academy} from './academy/academy.ts'
import {mainMenu} from './menu.ts'
import type {Model} from './models.ts'
import {hud} from './hud.ts'

export async function game(canvas:HTMLCanvasElement){
  const maps=await loadSurfaces()
  let setting=quality()
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const screen=renderer.domElement
  screen.setAttribute('aria-label','MG67 Moto Simulator — '+selected.title)
  document.body.append(screen)
  const scene=new T.Scene()
  const camera=new ChaseCamera(47,1,.075,12000)
  scene.fog=new T.FogExp2(0xb7bdca,.00131)
  scene.environment=maps.sky
  scene.environmentRotation.y=1.804
  scene.environmentIntensity=.49
  renderer.toneMapping=T.NeutralToneMapping
  renderer.toneMappingExposure=1.09
  const sun=new T.DirectionalLight(0xffcd98,4.65)
  sun.castShadow=true
  sun.shadow.mapSize.set(2048,2048)
  Object.assign(sun.shadow.camera,{left:-27,right:27,bottom:-27,top:27,near:1,far:190})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.025;sun.shadow.bias=-.0002;sun.shadow.radius=1.5
  const ambient=new T.HemisphereLight(0xb9d3ff,0x775944,.82)
  scene.add(ambient,sun,sun.target)
  const sky=landscape(scene,maps.sky),world=buildWorld(scene,sky.valley,maps),traffic=vehicles(scene)
  const direction=new T.Vector3(38,28,-85)
  function lighting(day:boolean){
    sky.daylight(day)
    direction.y=day?78:28
    sun.color.set(day?0xfff4e3:0xffcd98)
    sun.intensity=winter?3.2:autumn?3.93:day?4.22:4.65
    if(winter)sun.color.set(day?0xe5f2ff:0xffe6cc)
    ambient.intensity=day?1.32:.82
    scene.environmentIntensity=day?.41:.49
    scene.fog!.color.set(winter?0xc1dbef:day?0xc1daed:0xb7bdca)
    dirty=true
  }
  const garageCamera=new T.PerspectiveCamera(38,1,.08,12000)
  const bikes=new Map<Model,ReturnType<typeof motorcycle>>()
  function pick(id:Model){
    if(!bikes.has(id)){
      const bike=motorcycle(id)
      bikes.set(id,bike);scene.add(bike.root)
    }
    for(const [name,bike] of bikes)bike.root.visible=name===id
    return bikes.get(id)!
  }
  const ride=new Ride(route),audio=new AudioEngine()
  let dirty=true
  function reset(){
    ride.reset();camera.update(ride,1);dirty=true
  }
  function home(){
    reset();menu.open()
  }
  const show=hud(ride,reset,home)
  const debug=telemetry(ride)
  const menu=mainMenu(audio,({model,mode,preset,sensitivity})=>{
    ride.reset(model,mode,preset,sensitivity)
    camera.helmet=camera.wide=false;camera.update(ride,1)
    dirty=true
  },()=>{dirty=true},value=>{
    setting=value
    resize()
  },lighting)
  const school=academy(renderer,maps,audio,()=>{dirty=true})
  if(location.hash==='#ride')document.getElementById('simulator')!.click()
  const photo=photoMode(ride,screen,()=>{dirty=true})
  const input=controls(ride,()=>audio.start(),()=>{
    audio.muted=!audio.muted
    if(!audio.muted)audio.start()
  },reset,()=>{camera.cycle();camera.update(ride,1);dirty=true},home,debug.toggle)

  function previewBike(){
    const bike=pick(menu.selection.model)
    const s=0,f=frame(s)
    bike.root.position.set(...point(s))
    bike.root.rotation.set(Math.atan(f.grade),-f.a,0,'YXZ')
    bike.update(0,0,false)
    const portrait=innerWidth<=innerHeight
    const a=menu.garage?1.26:.78
    const range=portrait?Math.max(10.3,5.25/camera.aspect):Math.max(menu.selection.model==='Enduro'?4.82:4.29,5.1/camera.aspect)
    const target=new T.Vector3(...point(s,0,.98))
    garageCamera.position.copy(target).add(new T.Vector3(-Math.sin(a)*range,.49,Math.cos(a)*range))
    garageCamera.lookAt(target)
    garageCamera.setViewOffset(innerWidth,innerHeight,portrait?0:-innerWidth*.177,portrait?innerHeight*.247:innerHeight*.022,innerWidth,innerHeight)
    sky(garageCamera);world(s,setting);traffic(ride,false)
    sun.target.position.copy(target)
    sun.position.copy(target).add(direction)
    renderer.render(scene,garageCamera)
    document.getElementById('loading')?.remove()
    screen.dataset.phase='menu'
    screen.dataset.model=menu.selection.model
  }
  function resize(){
    camera.aspect=innerWidth/innerHeight
    camera.updateProjectionMatrix()
    const q=levels[setting]
    screen.dataset.quality=setting
    if(sun.shadow.mapSize.x!==q.shadow){
      sun.shadow.mapSize.set(q.shadow,q.shadow)
      sun.shadow.map?.dispose()
      sun.shadow.map=null
    }
    renderer.setPixelRatio(Math.min(q.dpr,devicePixelRatio,Math.sqrt(q.pixels/(innerWidth*innerHeight))))
    renderer.setSize(innerWidth,innerHeight)
    dirty=true
  }
  window.addEventListener('resize',resize)
  resize();reset()
  let last=performance.now(),acc=0,previous=''
  function tick(time:number){
    const dt=Math.max(0,Math.min(.15,(time-last)/1000))
    last=time
    if(school.active&&!school.launcher){
      school.update(dt,dirty);dirty=false;previous='menu'
      return
    }
    if(menu.active||school.active){
      if(dirty){audio.update(ride);previewBike();dirty=false;previous='menu'}
      return
    }
    acc+=dt
    while(acc>=step){
      acc-=step
      ride.step(input(time-acc*1000),step)
    }
    debug.draw()
    audio.update(ride)
    if(!photo.active)show(audio.muted,previous==='menu')
    if(!dirty&&ride.phase!=='riding'&&ride.phase===previous)return
    if(previous==='menu'||ride.phase==='ready')camera.update(ride,1)
    else camera.update(ride,dt)
    dirty=false;previous=ride.phase
    const s=ride.s,f=frame(s)
    const bike=pick(ride.model)
    bike.root.position.set(...point(s,ride.offset))
    bike.root.rotation.set(Math.atan(f.grade),-f.a-ride.heading,0,'YXZ')
    const view=photo.active?photo.view():camera
    const helmet=camera.helmet&&!photo.active
    bike.update(ride.bike.lean,ride.bike.spin,ride.bike.braking,ride.bike.speed,helmet,photo.active)
    world(s,setting,photo.active); sky(view);traffic(ride)
    sun.target.position.set(...point(Math.round(s/3)*3+12))
    sun.position.copy(sun.target.position).add(direction)
    renderer.render(scene,view)
    if(photo.active)photo.capture()
    screen.dataset.phase=ride.phase
    screen.dataset.model=ride.model
    screen.dataset.camera=photo.active?'photo':camera.helmet?'helmet':camera.wide?'wide':'chase'
    screen.dataset.impact=ride.protection>0?ride.lastImpact:''
    screen.dataset.penalty=String(ride.penalty)
    screen.dataset.metres=s.toFixed(2)
    screen.dataset.offset=ride.offset.toFixed(2)
    screen.dataset.heading=ride.heading.toFixed(4)
    screen.dataset.lean=ride.bike.lean.toFixed(4)
    screen.dataset.blocked=String(ride.blocked)
  }
  renderer.setAnimationLoop(tick)
}
