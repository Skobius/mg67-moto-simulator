import * as T from 'three'
import {workshop} from '../bike.ts'
import {saloon,driveCar,carSignal,roadCar} from '../fleet.ts'
import {flashing,shadows,truck} from './transport.ts'
import {heavy} from './heavy.ts'
import {adjacent,bus,row} from './situations.ts'
import {hz,type Attempt,type Frame,type Pose} from './engine.ts'
export {heavy}

const solid=(color:number)=>new T.MeshStandardMaterial({color,roughness:.65})
function walker(){
  const root=new T.Group(),torso=new T.Group(),b=workshop(torso)
  root.add(torso)
  const blue=solid(0x263953),jacket=solid(0xb95125),skin=solid(0xd4a17c)
  const hair=solid(0x412d25),dark=solid(0x242632),white=solid(0xe4ddca)
  b.oval([0,1.14,0],[.214,.34,.139],jacket)
  b.oval([0,1.33,0],[.244,.134,.142],jacket)
  b.oval([0,.931,0],[.203,.107,.144],jacket)
  b.oval([0,1.418,.077],[.179,.092,.133],blue)
  b.rod([0,.93,-.132],[0,1.417,-.128],.01,dark)
  b.rod([0,1.4,0],[0,1.563,0],.073,skin)
  b.oval([0,1.598,0],[.102,.139,.111],skin)
  b.oval([0,1.642,.028],[.108,.118,.115],hair)
  b.oval([0,1.599,-.11],[.02,.024,.021],skin)
  for(const k of [-1,1]){
    b.oval([k*.044,1.622,-.1],[.012,.009,.009],dark)
    b.oval([k*.1,1.602,0],[.016,.031,.023],skin)
    b.rod([k*.172,1.37,-.084],[k*.173,1.04,-.075],.022,dark)
  }
  b.oval([0,1.16,.19],[.179,.246,.105],blue)
  b.oval([0,1.087,.251],[.14,.122,.058],dark)
  b.finish()
  const limbs=[-1,1].map(k=>{
    const leg=new T.Group(),arm=new T.Group(),shin=new T.Group(),elbow=new T.Group()
    const l=workshop(leg),a=workshop(arm),s=workshop(shin),e=workshop(elbow)
    leg.position.set(k*.099,.89,0);arm.position.set(k*.216,1.356,0)
    shin.position.y=-.412;elbow.position.y=-.292
    leg.add(shin);arm.add(elbow)
    l.rod([0,0,0],[0,-.415,0],.106,blue,.079)
    s.oval([0,0,0],[.079,.089,.082],blue)
    s.rod([0,0,0],[0,-.392,0],.079,blue,.061)
    s.oval([0,-.391,-.041],[.079,.068,.146],dark)
    s.oval([0,-.435,-.044],[.081,.023,.148],white)
    a.oval([0,0,0],[.082,.084,.085],jacket)
    a.rod([0,0,0],[0,-.293,0],.084,jacket,.066)
    e.oval([0,0,0],[.066,.066,.066],jacket)
    e.rod([0,0,0],[0,-.24,0],.067,jacket,.051)
    e.rod([0,-.235,0],[0,-.27,0],.054,blue)
    e.oval([0,-.318,0],[.042,.074,.051],skin)
    root.add(leg);torso.add(arm);l.finish();a.finish();s.finish();e.finish()
    return {leg,arm,shin,elbow,k}
  })
  return {root,update(x:number){
    const u=(x-1.75)*Math.PI*10/6.77,weight=Math.min(1,u,Math.max(0,10*Math.PI-u))
    const stride=Math.sin(u)*weight
    for(const {leg,arm,shin,elbow,k} of limbs){
      const swing=Math.max(0,Math.cos(u)*k)*weight
      leg.rotation.x=k*stride*.392+swing*.27
      shin.rotation.x=-swing*.61
      arm.rotation.x=-k*stride*.36-.12
      elbow.rotation.x=.31-k*stride*.14
    }
    torso.rotation.y=.095*stride
    torso.position.y=-.045*stride*stride
    for(const {leg} of limbs)leg.position.y=.89+torso.position.y
  }}
}
const move=(obj:T.Object3D,p:Pose)=>{
  obj.position.set(p.x,0,p.z)
  obj.rotation.y=Math.PI+p.angle
}
// Integrate distance once per recording. Scrubbing and slow motion use the same wheel poses.
function track(poses:Pose[],wheelbase:number){
  let travel=0
  return poses.map((p,i)=>{
    const a=poses[i-1]??p,b=poses[i+1]??p
    travel+=Math.hypot(p.x-a.x,p.z-a.z)
    const steer=Math.atan2((b.angle-a.angle)*wheelbase,Math.max(.0001,Math.hypot(b.x-a.x,b.z-a.z)))
    return {travel,steer}
  })
}
export function actors(scene:T.Scene,id:string){
  const shade=shadows(),lorry=id==='005'?heavy(false):null,person=id==='009'?walker():null
  const auto=lorry?.root??person?.root??saloon(id==='003'?2:id==='006'?1:0)
  shade(auto,lorry?4.2:person?1:3.54,lorry?12:person?1:6.42);scene.add(auto)
  const extras=adjacent(id,0).map((_,i)=>{
    const g=(id==='006'&&i>=3?roadCar:saloon)((i+1)%3);shade(g,3.54,6.42);scene.add(g)
    return g
  })
  let last:Attempt|undefined,path:ReturnType<typeof track>,lanes:ReturnType<typeof track>[]
  if(id==='009'){
    const coach=heavy(true)
    coach.update(0);coach.root.position.set(bus.x,0,bus.z)
    shade(coach.root,4.5,12);scene.add(coach.root)
  }
  if(id==='008'){
    const van=truck();van.blink(.26,false)
    shade(van.root,3.54,8.2)
    van.root.position.set(0,0,0);van.root.updateMatrixWorld()
    van.root.traverse(o=>{
      if(!(o instanceof T.Mesh))return
      const body=o.material.color.getHex()===0xdadeda
      if(body)o.material.color.set(0xffffff)
      const batch=new T.InstancedMesh(o.geometry,o.material,row.length)
      batch.castShadow=o.castShadow;batch.receiveShadow=o.receiveShadow
      row.forEach((q,i)=>{
        batch.setMatrixAt(i,new T.Matrix4().makeTranslation(q.x,0,q.z).multiply(o.matrixWorld))
        if(body)batch.setColorAt(i,new T.Color([0xc3cfde,0x80674e,0x94a2a3,0xeae3d7][i%4]))
      })
      scene.add(batch)
    })
  }
  return {auto,update(run:Attempt,f:Frame,inside:boolean){
    if(last!==run){
      last=run
      path=track(run.frames.map(v=>v.p),lorry?5.4:2.68)
      const other=extras.length?run.frames.map(v=>adjacent(id,v.t)):[]
      lanes=extras.map((_,i)=>track(other.map(p=>p[i]),2.68))
    }
    const i=Math.round((f.t-run.frames[0].t)*hz),{travel,steer}=path[i],t=f.t
    move(auto,f.p);auto.visible=!inside
    if(lorry)lorry.update(t,travel,steer)
    else if(person)person.update(f.p.x)
    else{
      driveCar(auto,travel,steer,id==='010'?t>=.8:id==='007'&&t>=-2&&t<=1)
      const signal=id==='001'?f.p.angle<Math.PI/2:id==='006'?t>=-.46&&t<3.32:
        id==='007'?t>=-.65&&t<2.97:id==='008'&&f.p.angle<0
      carSignal(auto,signal&&flashing(t))
    }
    adjacent(id,t).forEach((q,j)=>{
      move(extras[j],q)
      driveCar(extras[j],lanes[j][i].travel,0,id==='010'&&j<2&&t>=(j?-1.55:-.85))
    })
  }}
}
