import {alpine} from './routes.ts'
import * as T from 'three'
import {workshop} from './bike.ts'
import {point,frame,length,rail} from './route.ts'
import type {Ride} from './ride.ts'

const coat=(color:number)=>new T.MeshStandardMaterial({color,metalness:.43,roughness:.32})
const tyre=coat(0x161719),glass=coat(0x20323d),alloy=coat(0xabb1b4)
const headlamp=new T.MeshBasicMaterial({color:0xfff3c7}),tail=new T.MeshBasicMaterial({color:0xff3622})

export function car(index:number,parked=false){
  const g=new T.Group()
  const {box,rod,part,finish}=workshop(g)
  const wagon=index===1,high=index===2
  const body=coat([0xa63829,0xe6e1d3,0x36688b][index])
  const front=parked?alloy:headlamp,rear=parked?coat(0x891c17):tail
  const h=high?1.69:1.45,roof=wagon?2.36:1.76
  box([0,.6,0],[1.84,.77,4.36],body,.22)
  box([0,.31,0],[1.86,.19,4.33],tyre,.07)
  const cabin=new T.BufferGeometry()
  const corners:number[]=[]
  for(const k of [-1,1]){
    for(const side of [-1,1]){
      const z=side*1.52+.2,top=side*roof/2+.26
      corners.push(k*.82,.93,z,k*.738,h-.07,top)
      rod([k*.82,.93,z],[k*.738,h-.07,top],.048,body)
    }
    rod([k*.82,.93,.26],[k*.738,h-.07,.26],.044,body)
  }
  cabin.setAttribute('position',new T.Float32BufferAttribute(corners,3))
  cabin.setIndex([0,1,5,0,5,4, 2,6,7,2,7,3, 0,2,3,0,3,1, 4,5,7,4,7,6])
  const windows=cabin.toNonIndexed()
  windows.computeVertexNormals()
  const vertices=windows.getAttribute('position').count
  windows.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(2*vertices),2))
  part(windows,glass,[0,0,0])
  box([0,h-.065,.26],[1.54,.135,roof+.1],body,.064)
  for(const k of [-1,1]){
    for(const z of [-1.34,1.34]){
      rod([k*.74,.345,z],[k*.96,.345,z],.342,tyre,.342,24)
      rod([k*.956,.345,z],[k*.964,.345,z],.21,alloy,.21,16)
      rod([k*.963,.345,z],[k*.97,.345,z],.12,tyre)
    }
    box([k*.96,1.048,-.88],[.224,.117,.164],body,.035)
    box([k*.617,.745,-2.16],[.456,.117,.083],front,.032)
    box([k*.627,.735,2.162],[.452,.138,.084],rear,.038)
    for(const z of [.02,1.1])box([k*.924,.844,z],[.026,.041,.199],alloy)
    box([k*.923,.48,.12],[.024,.049,1.96],tyre)
    box([k*.81,.38,2.163],[.175,.04,.044],rear)
    box([k*.625,.89,2.121],[.427,.021,.032],alloy)
    box([0,.48,2.186*k],[.49,.136,.021],alloy)
    if(wagon)box([k*.62,h+.023,.26],[.043,.05,roof],tyre)
  }
  for(const k of [-1,1]){
    box([k*.908,.64,.04],[.031,.02,3.54],body)
    box([k*.936,.53,.27],[.018,.66,.014],tyre)
    box([k*.964,1.052,-.79],[.176,.081,.013],glass)
    for(const z of [-1.34,1.34])for(let i=0;i<5;i++){
      const a=i*Math.PI*.4
      rod([k*.97,.345,z],[k*.97,.345+.2*Math.cos(a),z+.2*Math.sin(a)],.021,alloy)
    }
  }
  box([0,h-.136,roof/2+.299],[.49,.044,.05],rear)
  box([0,.691,-2.191],[.78,.214,.038],tyre,.015)
  for(let i=-3;i<=3;i++)box([i*.096,.69,-2.213],[.013,.16,.012],alloy)
  box([0,.36,-2.176],[1.33,.088,.052],glass,.02)
  box([0,.653,2.187],[.52,.045,.02],tyre)
  box([0,.334,2.173],[1.51,.088,.046],tyre)
  finish()
  return g
}

export function vehicles(scene:T.Scene){
  const fleet=[0,1,2].map(i=>car(i))
  fleet.push(...fleet.map(v=>v.clone()))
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
      v.position.set(...point(car.s,car.x))
      v.rotation.set(car.speed<0?-Math.atan(f.grade):Math.atan(f.grade),-f.a+(car.speed<0?Math.PI:0),0,'YXZ')
    }
    train.visible=alpine&&ride.s>rail-650&&ride.s<rail+75
    if(train.visible)train.position.set(crossing.x+((ride.elapsed*19+290)%820)-140,crossing.y+13,crossing.z)
  }
}
