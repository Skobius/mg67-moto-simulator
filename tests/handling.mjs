// Same probe can run against v0.2.0. All runs start in identical conditions.
import {Ride} from '../src/ride.ts'
import {route} from '../src/route.ts'

const flat={...route,frame:()=>({grade:0,curve:0})}
const round=x=>Number(x.toFixed(3))
function sample({model='Adventure',kmh=100,x=0,frames=120,hold=0,steer=1,throttle=true,course=flat}={}){
  const r=new Ride(course,model)
  r.bike.speed=kmh/3.6
  r.offset=x
  r.phase='riding'
  let peak=0,drop=0
  for(let i=0;i<frames&&!r.blocked;i++){
    const v=r.bike.speed
    r.step({throttle,steer:i<hold?steer:0,brake:false},1/120)
    drop=Math.max(drop,(v-r.bike.speed)*3.6)
    peak=Math.max(peak,Math.abs(r.bike.lean)*180/Math.PI)
  }
  return {speed:round(r.bike.speed*3.6),offset:round(r.offset),heading:round(r.heading*180/Math.PI),
    peakLean:round(peak),s:round(r.s),roughMs:round(r.roughTime*1000),maxStepLoss:round(drop),blocked:r.blocked}
}
for(const throttle of [true,false]){
  for(const hold of [0,12,36])console.log({throttle,holdMs:hold*1000/120,...sample({throttle,hold})})
}
for(const model of ['Adventure','Sport','Enduro']){
  for(const x of [4.64,4.85])console.log(model,x,sample({model,x,frames:60,throttle:false}))
}
console.log('W from start',sample({course:route,kmh:0,frames:1200}))
console.log('short tap, 3s',sample({hold:12,frames:360,throttle:false}))
