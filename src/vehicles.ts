import {alpine} from './routes.ts'
import * as T from 'three'
import {workshop} from './bike.ts'
import {point,frame,length,rail} from './route.ts'
import type {Ride} from './ride.ts'

const coat=(color:number)=>new T.MeshStandardMaterial({color,metalness:.43,roughness:.32})
const tyre=coat(0x161719),glass=coat(0x20323d)
export function vehicles(scene:T.Scene){
  const fleet=Array.from({length:6},(_,i)=>roadCar(i%3))
  const moving=new T.Group()
  scene.add(moving)
  const train=new T.Group(),red=coat(0xa41f22),ivory=coat(0xf0efe5)
  const t=workshop(train)
  if(alpine)for(let i=0;i<5;i++){
    const x=-i*14.6
    t.box([x,1.96,0],[14.2,3,2.94],red,.22)
    t.box([x,3.46,0],[13.84,.28,2.73],ivory,.13)
    t.box([x,.44,0],[13.6,.64,2.48],tyre,.12)
    t.box([x,1.35,0],[14.26,.24,2.98],ivory)
    for(let j=-4;j<=4;j++)t.box([x+1.48*j,2.38,0],[1.22,1.02,2.99],glass,.08)
    for(const k of [-1,1])t.box([x+7.08*k,2.4,0],[.12,1.17,2.42],glass)
  }
  t.finish()
  scene.add(train)
  const crossing=frame(rail)
  return (ride:Ride,visible=true)=>{
    moving.visible=visible
    fleet.forEach(v=>v.visible=false)
    if(visible)for(const car of ride.traffic.cars){
      if(car.s<ride.s-55||car.s>ride.s+640||car.s>length+165)continue
      const v=fleet[car.variant+(car.speed<0?3:0)]
      if(!v.parent)moving.add(v)
      v.visible=true
      // Ease cars into view in the distant haze and beyond the finish.
      v.scale.setScalar(T.MathUtils.smoothstep(Math.min(ride.s+640-car.s,length+165-car.s),0,100))
      const f=frame(car.s)
      const direction=Math.sign(car.speed)
      driveRoadCar(v,car.s*direction,-Math.atan(2.68*f.curve*direction))
      v.position.set(...point(car.s,car.x))
      v.rotation.set(car.speed<0?-Math.atan(f.grade):Math.atan(f.grade),-f.a+(car.speed<0?Math.PI:0),0,'YXZ')
    }
    train.visible=alpine&&ride.s>rail-650&&ride.s<rail+75
    if(train.visible)train.position.set(crossing.x+((ride.elapsed*19+290)%820)-140,crossing.y+13,crossing.z)
  }
}
import {roadCar,driveRoadCar} from './fleet.ts'
