import {bend} from './distance.ts'
import {hz,integrate,smooth,type Action,type Event,type Frame,type Lesson,type Point,type Pose} from './engine.ts'

const pi=Math.PI
export const bus={x:1.75,z:6.62,w:1.21,l:4.65}
export const row=Array.from({length:10},(_,i)=>({x:5.25,z:7+i*7,w:1.04,l:3.1}))
export const rails=[-2.6,-.84,.84,2.6]
export function covered(a:Point,b:Point,box:typeof bus){
  let near=0,far=1
  for(const [x,d,w] of [[a.x-box.x,b.x-a.x,box.w],[a.z-box.z,b.z-a.z,box.l]]){
    if(Math.abs(d)<1e-8){if(Math.abs(x)>w)return false;continue}
    const u=(-w-x)/d,v=(w-x)/d
    near=Math.max(near,Math.min(u,v));far=Math.min(far,Math.max(u,v))
  }
  return near<=far
}
export function gap(x:number,z:number,p:Pose,w=.93,l=2.18){
  const u=x-p.x,v=z-p.z,c=Math.cos(p.angle),s=Math.sin(p.angle)
  return Math.max(Math.abs(u)-.46-w*Math.abs(c)-l*Math.abs(s),Math.abs(v)-1.12-l*Math.abs(c)-w*Math.abs(s),
    Math.abs(u*c-v*s)-w-.46*Math.abs(c)-1.12*Math.abs(s),Math.abs(u*s+v*c)-l-.46*Math.abs(s)-1.12*Math.abs(c))
}
function slowing(t:number,start:number,z:number,v:number,decel:number){
  const u=Math.min(v/decel,t-start)
  return z-v*u+Math.max(0,u)**2*decel/2
}
export function convoy(t:number){
  return [slowing(t,-.85,4,12,4.5),slowing(t,-1.55,-6,12,4.1)]
}
export function adjacent(id:string,t:number):Pose[]{
  if(id==='010')return [...convoy(t).map((z,i)=>({x:4.21-i*.73,z,angle:pi})),{x:1.75,z:30-11*t,angle:pi}]
  if(id==='008')return [{x:-1.67,z:-26+10*t,angle:0}]
  if(id==='006')return [[1.75,11],[1.75,-10],[5.25,-12],[5.25,-26],[1.75,-24],[1.75,-38],[5.25,-40]].map(([x,z])=>({x,z:z-t*3.2,angle:pi}))
  return []
}
export function subject(id:string,t:number):Pose{
  if(id==='004')return {x:-2,z:-59+8*t,angle:0}
  if(id==='005'){
    const u=Math.max(0,t-7.3),s=u<2?u*u:4+4*(u-2)
    const a=Math.max(0,Math.min(pi/2,(s-5.8)/9))
    return {x:4.22+9*(1-Math.cos(a))+Math.max(0,s-5.8-9*a),z:15.8-Math.min(s,5.8)-9*Math.sin(a),angle:pi-a}
  }
  if(id==='006'){
    const x=(t:number)=>5.25-2.07*smooth((t-.52)/2.8)
    return {x:x(t),z:4-3.2*t,angle:pi-Math.atan((x(t+.01)-x(t-.01))/.064)}
  }
  if(id==='007'){
    const turn=Math.max(0,Math.min(pi/2,(t-1)*.8))
    return {x:2.18-5*(1-Math.cos(turn))-Math.max(0,(t-1)*4-5*turn),
      z:t<1?5+4*(1-t)+Math.min(3,1-t)**2+Math.max(0,-2-t)*6:5-5*Math.sin(turn),angle:pi+turn}
  }
  if(id==='008'){
    const d=t*3.5-10.2,turn=Math.max(0,Math.min(Math.PI/2,d/3.1))
    return {x:1-Math.min(0,d)-3.1*Math.sin(turn),z:3.1*(1-Math.cos(turn))+Math.max(0,d-turn*3.1),angle:-pi/2+turn}
  }
  if(id==='009')return {x:Math.min(8.52,1.75+1.39*Math.max(0,t-.04)),z:0,angle:pi/2}
  return {x:5.25,z:slowing(t,.8,10.4,12,5.6),angle:pi}
}
export function drive(c:Lesson,id:Action):ReturnType<Lesson['build']>{
  const {rider:r,id:n}=c
  const frames:Frame[]=[],events:Event[]=[]
  const slow=id==='slow',shift=id==='shift',fast=id==='accelerate'
  const stopAt=({cab:12.9,axle:18.9,line:8.7,behind:26} as Partial<Record<Action,number>>)[id]
  let speed=r.speed,z=r.decisionZ+speed*r.approach,seen=Infinity,instability=0,onMetal=false
  const once=(time:number,label:string)=>{if(!events.some(e=>e.label===label))events.push({time,label})}
  for(let i=-r.approach*hz;i<=hz*20;i++){
    const t=i/hz,p=subject(n,t),u=Math.max(0,t)
    let x=r.x,a=0,hidden=false,roll=0
    if(i===-r.approach*hz)once(t,'Подъезд')
    if(n==='004'){
      const change=shift?smooth((u-1.62)/.63):slow?smooth(u/2.5)*.49:0
      x+=change
      const metal=rails.some(d=>Math.abs(z-1.08-(x-2.2)*.62-d)<.19||Math.abs(z+1-(x-2.2)*.62-d)<.19)
      if(slow&&speed>7)a=-3.6
      if(id==='brake'&&z<3.96&&speed>6)a=-6
      if(metal){
        once(t,'Колесо на металле')
        instability=Math.max(instability,(speed/16)**2+Math.abs(a)/7+(shift&&u<2.26?1.12:0))
      }
      if(onMetal&&!metal&&z< -3)once(t,'Оба колеса на асфальте')
      onMetal=metal
      const elapsed=t-(events.find(e=>e.label==='Колесо на металле')?.time??t)
      roll=instability*.115*Math.sin(10*elapsed)*Math.exp(-elapsed*1.5)
      x+=roll*.89
    }else if(n==='005'){
      x+=(id==='behind'?0:1.05)*smooth(u/2.24)
      a=-(r.speed**2)/(2*(r.decisionZ-stopAt!))
      if(t>=7.3)once(t,'Зелёный сигнал')
      if(z-1.12<10.45&&t<7.3)once(t,'Пересечение стоп-линии')
      if(p.angle<pi)once(t,'Кабина поворачивает')
      if(p.x>11&&id==='behind'){a=speed<10?2.65:0;once(t,'Путь освободился')}
    }else if(n==='006'){
      x+=slow?1.69*smooth(u/2):id==='hold'?-.29*smooth(u/1.58):0
      if(t>=-.46)once(t,'Сигнал перестроения')
      if(p.x<5.24)once(t,'Промежуток сужается')
      if(slow&&speed>3.2)a=-2.3
      if(fast&&speed<15)a=2.75
      if(id==='hold'&&t>2.56&&speed>3.1)a=-3.35
    }else if(n==='007'){
      if(t>=-.65)once(t,'Включён левый указатель')
      if(t>1)once(t,'Начало поворота')
      x+=bend(z)+(slow?0:id==='right'?1.31:-3.86)*smooth(u/1.87)
      if(slow&&speed>5)a=-3.85
      if(fast&&speed<20)a=3.45
    }else if(n==='008'||n==='009'){
      const yard=n==='008'
      x+=shift?(yard?-3.41*smooth((u-1.4)/1.32):.74*smooth(u/1.33)):0
      hidden=yard?row.some(b=>covered({x,z},{x:p.x-2.18,z:p.z-.94},b)):
        covered({x,z},{x:p.x+.28,z:0},bus)
      if(!hidden){seen=Math.min(seen,t);once(t,yard?'Виден край машины':'Виден пешеход')}
      if(fast&&speed<18)a=2.85
      if(slow){
        a=yard?-3.16:-3.05
        if(yard?p.x+Math.abs(Math.sin(p.angle))*2.18+Math.abs(Math.cos(p.angle))*.93<x-1.2:p.x>7.23){a=speed<12?2.9:0;once(t,'Путь освободился')}
      }else if(t>seen+.8)a=-6.5
    }else{
      if(t>=-.85)once(t,'Стоп-сигналы вдали')
      if(t>=.8)once(t,'Тормозит ближайший автомобиль')
      if(shift)x-=3.5*smooth((u-.92)/1.66)
      a=slow?-2.76:fast&&t<1.53?1.3:t>=1.55?-6.65:0
    }
    if(i<0)a=0
    let clearance=n==='004'?Math.abs(z):n==='009'?gap(x,z,p,.24,.31):n==='005'?gap(x,z,p,1.22,4.48):gap(x,z,p)
    for(const q of adjacent(n,t))clearance=Math.min(clearance,gap(x,z,q))
    if(n==='007'&&id==='right'&&i>0)clearance=Math.min(clearance,4.26+bend(z)-x-.46)
    const angle=Math.atan((x-(frames.at(-1)?.x??x))*hz/Math.max(.5,speed))
    frames.push({t,x,z,speed,angle,door:0,p,roll,hidden,braking:i>=0&&a<0&&speed>0,hard:a< -5,gap:clearance})
    if(n!=='004'&&clearance<=(n==='009'?.36:0))break
    if(n==='009'&&!slow&&speed===0||z< -16||n==='005'&&id!=='behind'&&t>11.8||n==='006'&&t>=5.4||n==='010'&&speed===0)break
    ;({z,speed}=integrate(z,speed,a))
  }
  const last=frames.at(-1)!,min=Math.min(...frames.map(f=>f.gap))
  const result=n==='004'?instability>1?'contact':instability>.6?'close':'clear':
    min<=(n==='009'?.36:0)?'contact':min<1||events.some(e=>e.label==='Пересечение стоп-линии')?'close':
    last.speed===0?'stopped':'clear'
  return {frames,events,result}
}
