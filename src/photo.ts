import * as T from 'three'
import {frame,point} from './route.ts'
import type {Ride} from './ride.ts'

export function photoMode(ride:Ride,screen:HTMLCanvasElement,redraw:()=>void){
  const camera=new T.PerspectiveCamera(42,1,.075,12000)
  const bar=document.createElement('div')
  bar.id='photo-guide'
  bar.hidden=true
  bar.textContent='Фото   /   Мышь или стрелки — обзор   ·   Колесо — зум   ·   Enter — сохранить   ·   Esc — вернуться'
  document.body.append(bar)
  let active=false,save=false,azimuth=0,elevation=0,distance=4
  let drag:number|undefined
  const clamp=T.MathUtils.clamp
  function rotate(dx:number,dy:number){
    azimuth-=dx*.006
    elevation=clamp(elevation+dy*.005,-.05,1.12)
    redraw()
  }
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.altKey||e.metaKey||!document.body.classList.contains('playing'))return
    if(!active&&(e.code!=='KeyF'||e.repeat||ride.phase!=='riding'&&ride.phase!=='ready'))return
    e.preventDefault();e.stopPropagation()
    if(e.code==='KeyF'&&!e.repeat||e.code==='Escape'){
      active=!active
      if(ride.phase!=='ready')ride.pause()
      document.body.classList.toggle('photograph',active)
      bar.hidden=!active
      azimuth=-.78;elevation=.18;distance=4.2
      drag=undefined;save=false
      redraw()
    }else if(e.code==='Enter'&&!e.repeat){save=true;redraw()}
    else if(e.code==='ArrowLeft'||e.code==='ArrowRight')rotate(e.code==='ArrowLeft'?21:-21,0)
    else if(e.code==='ArrowDown'||e.code==='ArrowUp')rotate(0,e.code==='ArrowDown'?-17:17)
  },true)
  screen.addEventListener('pointerdown',e=>{
    if(!active)return
    drag=e.pointerId
    screen.setPointerCapture(drag)
  })
  screen.addEventListener('pointermove',e=>{
    if(active&&drag===e.pointerId)rotate(e.movementX,e.movementY)
  })
  screen.addEventListener('lostpointercapture',()=>{drag=undefined})
  screen.addEventListener('wheel',e=>{
    if(!active)return
    e.preventDefault()
    distance=clamp(distance+e.deltaY*.003,2.2,6)
    redraw()
  },{passive:false})
  return {
    get active(){return active},
    view(){
      const f=frame(ride.s),target=new T.Vector3(...point(ride.s,ride.offset,1.04))
      const a=azimuth-f.a-ride.heading
      const range=distance*Math.cos(elevation)
      const dx=range*Math.sin(a),dz=range*Math.cos(a)
      // Stay on the road side of the guardrail and cut bank at low angles.
      const offset=ride.offset+dx*f.rx+dz*f.rz
      const correction=clamp(offset,-5.43,5.43)-offset
      camera.position.copy(target).add(new T.Vector3(dx+correction*f.rx,distance*Math.sin(elevation),dz+correction*f.rz))
      camera.aspect=innerWidth/innerHeight
      camera.updateProjectionMatrix()
      camera.lookAt(target)
      return camera
    },
    capture(){
      if(!save)return
      save=false
      const name='MG67-'+ride.model+'-'+Math.round(ride.s)+'m.png'
      // Copy immediately after rendering. No persistent WebGL backbuffer.
      screen.toBlob(blob=>{
        if(!blob)return
        const a=document.createElement('a')
        a.href=URL.createObjectURL(blob);a.download=name;a.click()
        setTimeout(()=>URL.revokeObjectURL(a.href),10000)
      })
    }
  }
}
