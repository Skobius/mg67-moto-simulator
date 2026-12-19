import type {WebGLRenderer} from 'three'
import type {Ride} from './ride.ts'
import {frame} from './route.ts'
import {names,controlsRu,reasons} from './ru.ts'
import {step} from './handling.ts'

const deg=(r:number)=>(r*180/Math.PI).toFixed(1)+'°'
const qualityRu:Record<string,string>={Low:'Низкое',Medium:'Среднее',High:'Высокое'}
export function telemetry(ride:Ride){
  const panel=document.createElement('pre')
  panel.id='telemetry'
  panel.hidden=true
  document.querySelector('main')!.append(panel)
  let first=-1,count=0,cpu=0,rough=ride.rough,phase=ride.phase
  // One non-blocking timer query in flight, only while F2 is visible.
  let pending:WebGLQuery|null=null,gl:WebGL2RenderingContext
  let ext:{TIME_ELAPSED_EXT:number,GPU_DISJOINT_EXT:number}|null|undefined
  let measuring=false,gpu:number|undefined
  function begin(renderer:WebGLRenderer){
    gl=renderer.getContext() as WebGL2RenderingContext
    if(ext===undefined)ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    if(!ext)return
    if(pending){
      const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT)
      if(!disjoint&&!gl.getQueryParameter(pending,gl.QUERY_RESULT_AVAILABLE))return
      gpu=disjoint?undefined:gl.getQueryParameter(pending,gl.QUERY_RESULT)/1e6
      gl.deleteQuery(pending)
    }
    pending=gl.createQuery()
    if(pending){
      gl.beginQuery(ext.TIME_ELAPSED_EXT,pending)
      measuring=true
    }
  }
  function show(stats:string){
    const b=ride.bike
    rough=ride.rough
    const contact=ride.protection>0?reasons[ride.lastImpact]+' · '+ride.protection.toFixed(1)+' с':'нет'
    panel.textContent=stats+[
      names[ride.model]+'  /  '+controlsRu[ride.preset]+'  '+Math.round(ride.sensitivity*100)+'%',
      'Скорость '+(b.speed*3.6).toFixed(2)+' км/ч   '+b.acceleration.toFixed(2)+' м/с²',
      'Клавиши  '+ride.rawSteer+'   Руль '+b.steering.toFixed(2),
      'Наклон   '+deg(b.lean)+'   Курс '+deg(frame(ride.s).a+ride.heading),
      'Угол     '+deg(ride.heading)+'   Смещение '+ride.offset.toFixed(2)+' м',
      'Покрытие  '+(rough?'гравий':'асфальт')+'   Гравий '+Math.round(100*b.gravel)+'%',
      'Помощь   '+(Math.abs(b.assistForce)<.01?'выкл.':b.assistForce.toFixed(2)+' м/с²'),
      'Потери   '+(ride.impact>0?reasons[ride.lastImpact]:reasons[b.slowing]),
      'Контакт  '+contact+'   Удары '+ride.collisions,
      'Шаг      '+((ride.stepTime||step)*1000).toFixed(3)+' мс    F2 скрыть'
    ].join('\n')
  }
  // Sample rendered frames only. The tick duration includes any driver waits.
  function draw(time:number,started:number,renderer:WebGLRenderer,setting:string){
    if(panel.hidden)return
    if(measuring){
      gl.endQuery(ext!.TIME_ELAPSED_EXT)
      measuring=false
    }
    const reset=first<0||phase!==ride.phase||ride.phase!=='riding'
    phase=ride.phase
    if(reset){
      first=time
      count=cpu=0
    }else{
      cpu+=performance.now()-started
      count++
    }
    const elapsed=time-first
    if(!reset&&elapsed<250&&rough===ride.rough)return
    const {render,memory}=renderer.info
    const {width,height}=renderer.domElement
    const timing=count&&elapsed>0
      ?(1000*count/elapsed).toFixed(1)+' FPS   '+(elapsed/count).toFixed(1)+' мс   CPU '+(cpu/count).toFixed(1)+' мс'
      :'FPS —   Кадр —   CPU —'
    show([
      (qualityRu[setting]??setting)+' качество   '+width+' × '+height,
      timing+'   GPU '+(gpu===undefined||reset?'—':gpu.toFixed(1)+' мс'),
      'Вызовы '+render.calls+'   Треугольники '+render.triangles,
      'Текстуры '+memory.textures+'   Геометрии '+memory.geometries
    ].join('\n')+'\n\n')
    if(elapsed>=250){first=time;count=cpu=0}
  }
  return {begin,draw,get enabled(){return !panel.hidden},toggle(){
    panel.hidden=!panel.hidden
    first=-1
    if(pending)gl.deleteQuery(pending)
    pending=null;gpu=undefined
    if(!panel.hidden)show('')
  }}
}
