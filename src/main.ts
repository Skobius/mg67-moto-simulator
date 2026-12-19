import {selected,winter,autumn} from './routes.ts'
import {loadStone} from './stone.ts'
import {loadFir} from './fir.ts'
import {loadRelief} from './ranges.ts'
import * as T from 'three'
import {buildWorld} from './world.ts'
import {landscape} from './sky.ts'
import {loadBike,releaseBike} from './premium.ts'
import {showroom} from './studio.ts'
import {ChaseCamera} from './camera.ts'
import {vehicles} from './vehicles.ts'
import {controls} from './input.ts'
import {Ride} from './ride.ts'
import {step} from './handling.ts'
import {telemetry} from './telemetry.ts'
import {route,point,frame} from './route.ts'
import {AudioEngine} from './audio.ts'
import {loadSurfaces,loadShared,loadSnow,type Surfaces} from './materials.ts'
import {photoMode} from './photo.ts'
import {levels,quality,renderScale} from './quality.ts'
import {academy} from './academy/academy.ts'
import {mainMenu} from './menu.ts'
import type {Model} from './models.ts'
import {hud} from './hud.ts'

export async function game(canvas:HTMLCanvasElement,failure:(reason:string)=>void){
  const loader=document.getElementById('loading')!
  let shared:ReturnType<typeof loadShared>|undefined
  let setting=quality(),scale=renderScale()
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  const screen=renderer.domElement
  screen.setAttribute('aria-label','MG67 Moto Simulator — '+selected.title)
  document.body.append(screen)
  const scene=new T.Scene()
  const params=new URLSearchParams(location.search)
  const comparing=params.get('compare')==='1'
  let enhanced=params.get('nature')!=='classic'
  const camera=new ChaseCamera(47,1,.075,12000)
  const fog=new T.FogExp2(0xb7bdca,.00131)
  scene.fog=fog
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
  let sky:ReturnType<typeof landscape>,world:ReturnType<typeof buildWorld>,traffic:ReturnType<typeof vehicles>
  let dayMode=false
  const direction=new T.Vector3(38,28,-85)
  function lighting(day:boolean){
    dayMode=day
    sky?.daylight(day)
    direction.y=day?78:28
    sun.color.set(day?0xfff4e3:enhanced?0xffd5a5:0xffcd98)
    sun.intensity=winter?3.2:autumn?3.93:day?4.22:4.65
    if(winter)sun.color.set(day?0xe5f2ff:0xffe6cc)
    ambient.color.set(0xb9d3ff);ambient.groundColor.set(0x775944);fog.density=.00131
    ambient.intensity=day?1.32:.82
    scene.environmentIntensity=day?.41:.49
    fog.color.set(winter?0xc1dbef:day?0xc1daed:0xb7bdca)
    if(enhanced){
      ambient.color.set(day?0xcde3ff:0xb2d0ff)
      ambient.groundColor.set(0x807367)
      ambient.intensity=day?1.38:1.04
      fog.density=day?.00142:.00184
      fog.color.set(day?0xacc4d7:0x9ea6b8)
      if(winter){
        ambient.color.set(0xd8e8ff);ambient.groundColor.set(0xa6b6c8)
        ambient.intensity=day?1.17:.96
        sun.color.set(day?0xfff8ec:0xffe6ce)
        fog.density=day?.00119:.00142
        fog.color.set(day?0xc1d4e5:0xb1c1d5)
        scene.environmentIntensity=.34
      }else if(autumn){
        ambient.color.set(0xd6e8ff);ambient.groundColor.set(0x92745b)
        ambient.intensity=day?1.45:1.13
        sun.color.set(day?0xfff2d8:0xffdfb8)
        fog.density=day?.00126:.00143
        fog.color.set(day?0xc4d2d7:0xbdb6b4)
      }
    }
    dirty=true
  }
  const garageCamera=new T.PerspectiveCamera(38,1,.08,12000)
  const rear=new T.WebGLRenderTarget(384,160)
  const rearCamera=new T.PerspectiveCamera(54,384/160,.15,12000)
  let mirrorAt=-Infinity
  let studio:ReturnType<typeof showroom>|undefined
  let active:Awaited<ReturnType<typeof loadBike>>|undefined
  let selectedBike:Model|undefined,pending:AbortController|undefined
  let bikeReady:Promise<void>|undefined
  function pick(id:Model){
    if(id===selectedBike)return pending?undefined:active
    selectedBike=id
    pending?.abort()
    const request=new AbortController()
    pending=request
    delete screen.dataset.loaded
    screen.setAttribute('aria-busy','true')
    bikeReady=loadBike(id,request.signal,rear.texture).then(bike=>{
      if(!bike)return
      if(request.signal.aborted){releaseBike(bike.root,rear.texture);return}
      if(active)releaseBike(active.root,rear.texture)
      pending=undefined
      active=bike
      screen.dataset.loaded=bike.source
      screen.setAttribute('aria-busy','false')
      dirty=true
    })
    return undefined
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
  },()=>{dirty=true},(value,percent)=>{
    setting=value;scale=percent
    resize()
  },lighting)
  async function scenery(surfaces:Promise<Surfaces>){
    const [maps,relief,stones,fir,grove,snow]=await Promise.all([surfaces,
      enhanced?loadRelief():undefined,enhanced?loadStone():undefined,
      enhanced?shared!.then(m=>loadFir(m.bark)):undefined,
      enhanced&&autumn?import('./grove.ts').then(async g=>g.loadGrove((await shared!).bark)):undefined,
      enhanced&&winter?loadSnow():undefined])
    scene.environment=maps.sky
    sky=landscape(scene,maps.sky,relief,maps.rock)
    lighting(dayMode)
    world=buildWorld(scene,sky.valley,maps,stones,fir,relief?.skyline,grove,snow)
    return maps
  }
  // The launcher needs only a still from the game. A lesson never constructs
  // the mountain route or decodes the rider and motorcycle models.
  async function prepare(simulator:boolean){
    // Academy owns the cancellable loading state and can retry a failed pack.
    if(!simulator){
      shared??=loadShared().catch(error=>{shared=undefined;throw error})
      return shared
    }
    screen.dataset.phase='loading'
    document.getElementById('status')!.textContent='Подготовка маршрута и мотоцикла…'
    loader.style.display='grid'
    document.body.inert=true
    try{
      shared??=loadShared()
      if(!world){
        pick(menu.selection.model)
        const maps=await scenery(loadSurfaces(shared))
        await bikeReady
        if(comparing&&active){
          const {compare}=await import('./comparison.ts')
          compare(renderer,scene,maps,active,sun,direction,enhanced,resize,
            async modern=>{
              sky=undefined!;world=undefined!
              enhanced=modern
              await scenery(Promise.resolve(maps))
            },(s,pose)=>{
              world(s,setting,false,pose,sun,s/25)
              sky(pose)
              renderer.render(scene,pose)
            })
        }else traffic=vehicles(scene)
      }
      const maps=await shared
      loader.style.display='none'
      return maps
    }catch(error){
      failure('Не удалось загрузить сцену MG67. Проверьте соединение и доступность файлов.')
      console.error(error)
      return undefined
    }finally{
      document.body.inert=false
    }
  }
  if(comparing){
    document.getElementById('menu')!.hidden=true
    await prepare(true)
    return
  }
  let direct=params.get('start')==='1'&&location.hash==='#ride'
  const school=academy(renderer,prepare,audio,()=>{dirty=true})
  if(location.hash==='#ride')document.getElementById('simulator')!.click()
  else{
    const poster=new Image()
    const portrait=matchMedia('(orientation:portrait)').matches
    poster.src=import.meta.env.BASE_URL+'cards/launcher'+(portrait?'-tall':'')+'.jpg'
    // Keep the launcher usable even if only its decorative cover failed.
    await poster.decode().catch(()=>{})
    document.body.classList.add('cover')
    loader.style.display='none'
    screen.dataset.phase='menu'
  }
  const photo=photoMode(ride,screen,()=>{dirty=true})
  const input=controls(ride,()=>audio.start(),()=>{
    audio.muted=!audio.muted
    if(!audio.muted)audio.start()
  },reset,()=>{camera.cycle();camera.update(ride,1);dirty=true},home,()=>{debug.toggle();dirty=true})

  function previewBike(){
    const bike=pick(menu.selection.model)
    if(!bike)return
    if(menu.garage&&menu.active){
      studio??=showroom(renderer,()=>{dirty=true})
      bike.update(0,0,false,0,false,false,0,studio.pilot)
      studio.render(bike.root,menu.selection.model)
      screen.dataset.phase='menu'
      screen.dataset.model=menu.selection.model
      return
    }
    if(bike.root.parent!==scene)scene.add(bike.root)
    const s=0,f=frame(s)
    bike.root.position.set(...point(s))
    bike.root.rotation.set(Math.atan(f.grade),-f.a,0,'YXZ')
    bike.update(0,0,false)
    const portrait=innerWidth<=innerHeight
    const a=.78
    const range=portrait?Math.max(10.3,5.25/camera.aspect):Math.max(menu.selection.model==='Enduro'?4.82:4.29,5.1/camera.aspect)
    const target=new T.Vector3(...point(s,0,.98))
    garageCamera.position.copy(target).add(new T.Vector3(-Math.sin(a)*range,.49,Math.cos(a)*range))
    garageCamera.lookAt(target)
    garageCamera.setViewOffset(innerWidth,innerHeight,portrait?0:-innerWidth*.177,portrait?innerHeight*.247:innerHeight*.022,innerWidth,innerHeight)
    sun.target.position.copy(target)
    sun.position.copy(target).add(direction)
    sky(garageCamera);world(s,setting,false,garageCamera,sun);traffic(ride,false)
    renderer.render(scene,garageCamera)
    document.body.classList.remove('cover')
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
    renderer.setPixelRatio(Math.min(q.dpr,devicePixelRatio,Math.sqrt(q.pixels/(innerWidth*innerHeight)))*scale/100)
    renderer.setSize(innerWidth,innerHeight)
    document.getElementById('render-scale')!.title=screen.width+' × '+screen.height+' пикселей. Меньше масштаб — ниже нагрузка.'
    dirty=true
  }
  window.addEventListener('resize',resize)
  resize();reset()
  let last=performance.now(),acc=0,previous=''
  function tick(time:number){
    const started=debug.enabled?performance.now():0
    const dt=Math.max(0,Math.min(.15,(time-last)/1000))
    last=time
    if(school.active&&!school.launcher){
      school.update(dt,dirty);dirty=false;previous='menu'
      return
    }
    if(direct&&menu.active&&!school.active&&active){
      direct=false
      const url=new URL(location.href)
      url.searchParams.delete('start')
      history.replaceState(null,'',url)
      document.getElementById('start')!.click()
    }
    if(menu.active||school.active){
      if(!world||document.body.inert)return
      if(dirty){audio.update(ride);previewBike();dirty=false;previous='menu'}
      return
    }
    const bike=pick(ride.model)
    if(!bike)return
    if(bike.root.parent!==scene)scene.add(bike.root)
    acc+=dt
    while(acc>=step){
      acc-=step
      ride.step(input(time-acc*1000),step)
    }
    audio.update(ride)
    if(!photo.active)show(audio.muted,previous==='menu')
    if(!dirty&&ride.phase!=='riding'&&ride.phase===previous)return
    if(previous==='menu'||ride.phase==='ready')camera.update(ride,1)
    else camera.update(ride,dt)
    dirty=false;previous=ride.phase
    const s=ride.s,f=frame(s)
    bike.root.position.set(...point(s,ride.offset))
    bike.root.rotation.set(Math.atan(f.grade),-f.a-ride.heading,0,'YXZ')
    const view=photo.active?photo.view():camera
    const helmet=camera.helmet&&!photo.active
    bike.update(ride.bike.lean,ride.bike.spin,ride.bike.braking,ride.bike.speed,helmet,photo.active,ride.bike.steering,true,
      ride.bike.acceleration,ride.phase==='ready'?1:ride.phase==='riding'?dt:0)
    sun.target.position.set(...point(Math.round(s/3)*3+12))
    sun.position.copy(sun.target.position).add(direction)
    // Only the frames that redraw mirrors need geometry outside the main frustum.
    const refreshMirror=helmet&&time-mirrorAt>(setting==='Low'?160:83)
    world(s,setting,photo.active,refreshMirror?undefined:view,sun,ride.elapsed); sky(view);traffic(ride)
    if(debug.enabled){
      debug.begin(renderer)
      renderer.info.autoReset=false
      renderer.info.reset()
    }
    if(!helmet)mirrorAt=-Infinity
    else if(refreshMirror){
      // Share a single mirrored pass between both lenses, including moving traffic.
      const prev=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate
      rearCamera.position.set(...point(s,ride.offset,1.42))
      rearCamera.rotation.set(-.096-Math.atan(f.grade),Math.PI-f.a-ride.heading,0,'YXZ')
      bike.root.visible=false
      try{
        renderer.shadowMap.autoUpdate=false
        renderer.setRenderTarget(rear)
        renderer.render(scene,rearCamera)
        mirrorAt=time
      }finally{
        renderer.setRenderTarget(prev);renderer.shadowMap.autoUpdate=auto;bike.root.visible=true
      }
    }
    renderer.render(scene,view)
    if(debug.enabled){
      debug.draw(time,started,renderer,setting)
      renderer.info.autoReset=true
    }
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
