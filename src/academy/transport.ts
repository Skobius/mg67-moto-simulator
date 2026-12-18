import * as T from 'three'
import {workshop} from '../bike.ts'
import {canvasMap} from '../graphics.ts'
import {lesson} from './scenario.ts'
import {parked} from './parking.ts'
import {smooth} from './engine.ts'

const finish=(color:number,metalness=.1,roughness=.53)=>new T.MeshStandardMaterial({color,metalness,roughness})
// Passenger van, +Z is the rear. The lights have independent materials.
export const flashing=(t:number)=>Math.cos(t*8)>.03
const lamp=(color:number)=>new T.MeshBasicMaterial({color,toneMapped:false})
export function truck(){
  const root=new T.Group(),b=workshop(root),t=lesson.truck
  const body=finish(0xdadeda,.27,.31),rim=finish(0xa6acb2,.76,.22)
  const trim=finish(0x28292b),glass=finish(0x142a37,.56,.14),rubber=finish(0x111215)
  const turn=lamp(0xffa014),stop=lamp(0xfa2919),off=lamp(0x842216),white=lamp(0xfff4ce)
  b.box([0,1.08,0],[2.12,1.54,6.2],body,.19)
  b.box([0,1.93,.11],[2.08,1.53,5.98],body,.22)
  b.box([0,2.667,.25],[1.84,.11,5.21],body,.05)
  b.box([0,2.01,-2.863],[1.88,.94,.13],glass,.06,[-.14,0,0])
  for(const k of [-1,1]){
    for(const z of [-2.04,1.91]){
      b.rod([k*.82,.405,z],[k*1.065,.405,z],.41,rubber,.41,32)
      b.rod([k*1.065,.405,z],[k*1.079,.405,z],.265,rim,.265,24)
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4,y=.405+.176*Math.cos(a),q=z+.176*Math.sin(a)
        b.rod([k*1.078,y,q],[k*1.084,y,q],.049,trim)
      }
      b.rod([k*1.08,.405,z],[k*1.09,.405,z],.093,trim)
    }
    for(let i=0;i<4;i++){
      const z=-2.08+1.414*i
      b.box([k*1.035,1.966,z],[.05,.916,1.385],trim,.022)
      b.box([k*1.059,1.965,z],[.024,.83,1.28],glass)
      b.box([k*1.065,1.374,z+.49],[.046,.058,.215],trim)
    }
    b.box([k*1.065,.903,0],[.041,.134,5.98],trim)
    b.rod([k,1.86,-2.45],[k*1.274,1.83,-2.62],.037,trim)
    b.box([k*1.29,1.99,-2.59],[.21,.39,.148],trim,.054)
    b.box([k*1.29,1.99,-2.519],[.17,.339,.019],rim)
    b.box([k*.445,1.966,3.102],[.826,.91,.045],trim,.02)
    b.box([k*.445,1.966,3.13],[.758,.831,.02],glass)
    b.box([k*.445,1.638,3.15],[.58,.027,.02],rubber,.01,[0,0,k*.135])
    b.box([k*.953,1.39,3.07],[.158,.873,.098],off,.039)
    b.box([k*.953,1.62,3.123],[.145,.323,.039],stop)
    b.box([k*.953,1.34,3.123],[.168,.211,.039],k<0?turn:off)
    b.box([k*.953,1.16,3.123],[.145,.096,.039],rim)
    b.box([k*.729,1.03,-3.103],[.433,.2,.04],white)
    b.box([k*.935,1.21,-3.072],[.14,.122,.043],k<0?turn:rim)
    b.box([0,.53,k*3.077],[2.1,.283,.155],trim,.069)
    b.box([0,.701,k*3.132],[.54,.146,.039],body)
  }
  b.box([0,1.32,3.114],[.018,2,.024],trim)
  b.box([.149,1.176,3.136],[.237,.078,.042],trim)
  b.box([0,2.526,3.106],[.63,.068,.07],stop)
  b.box([0,1.109,-3.104],[.964,.45,.05],trim)
  for(let i=0;i<4;i++)b.box([0,.96+i*.089,-3.14],[.909,.026,.03],rim)
  b.finish()
  root.position.set((t.left+t.right)/2,0,(t.front+t.rear)/2)
  return {root,blink(time:number,braking=true){
    turn.color.set(flashing(time)?0xffac14:0x81330c)
    stop.color.set(braking?0xff2e20:0x8e1110)
  }}
}
export function indicators(root:T.Group,side=-1){
  const turn=lamp(0xffae13),b=workshop(root)
  for(const k of [-1,1])b.box([side*.812,.777,k*2.206],[.181,.14,.044],turn)
  b.box([side*.933,.78,-1.13],[.044,.069,.17],turn)
  b.finish()
  return (time:number,active:boolean)=>turn.color.set(active&&flashing(time+.18)?0xffae13:0x92400d)
}
export function occupiedCar(){
  const root=new T.Group(),hinge=new T.Group(),person=new T.Group()
  root.add(hinge,person)
  const b=workshop(root),d=workshop(hinge),a=workshop(person)
  const paint=finish(0x356788,.42,.29),tyre=finish(0x15181b),rim=finish(0xb7bdc1,.63,.24)
  const tint=new T.MeshStandardMaterial({color:0x7299b3,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide})
  const tail=lamp(0xdd2314)
  root.position.set(parked.x,0,parked.z)
  hinge.position.set(parked.pivotX-parked.x,0,parked.pivotZ)
  b.box([0,.58,0],[1.68,.78,4.52],paint,.17)
  b.box([0,1.52,.11],[1.77,.12,2.95],paint,.056)
  b.box([0,1.225,1.725],[1.69,.67,.023],tint,.008,[-.57,0,0])
  b.box([0,1.224,-1.607],[1.69,.83,.022],tint,.008,[.76,0,0])
  b.box([0,.39,2.25],[1.69,.19,.053],tyre)
  b.box([0,.599,2.267],[.55,.14,.026],rim)
  for(const k of [-1,1]){
    for(const z of [-1.46,1.45]){
      b.rod([k*.67,.355,z],[k*.938,.355,z],.35,tyre,.35,28)
      b.rod([k*.938,.355,z],[k*.946,.355,z],.211,rim,.211,20)
      b.rod([k*.947,.355,z],[k*.95,.355,z],.11,tyre)
    }
    b.box([k*.597,.79,2.221],[.45,.116,.064],tail)
    b.box([k*.57,.788,-2.202],[.498,.139,.058],rim)
    b.box([k*.845,1.21,.917],[.021,.54,1.39],tint)
    b.box([k*.879,.699,.943],[.097,.53,1.401],paint)
    b.box([k*.854,1.21,.257],[.071,.59,.081],tyre)
    b.rod([k*.825,.91,1.917],[k*.818,1.519,1.559],.057,paint)
    b.rod([k*.825,.91,-1.891],[k*.818,1.519,-1.324],.051,paint)
    b.box([k*.425,.986,.15],[.5,.378,.175],tyre,.069)
  }
  b.box([.855,1.21,-.47],[.021,.54,1.37],tint)
  const l=parked.length
  d.box([0,.688,l/2],[.13,.599,l],paint,.049)
  d.box([.076,.736,l/2],[.045,.39,l-.11],tyre)
  d.box([0,1.22,l/2],[.021,.49,l],tint)
  for(const z of [.025,l-.025])d.box([0,1.22,z],[.048,.51,.049],tyre)
  d.box([0,1.461,l/2],[.053,.052,l],paint)
  d.box([-.082,.878,l-.207],[.047,.048,.22],rim)
  d.box([-.112,1.037,.117],[.2,.11,.142],paint,.05)
  const skin=finish(0xd59f74),coat=finish(0xf7b04d)
  coat.emissive.set(0x71400b)
  person.position.set(-.419,.869,-.29)
  a.oval([0,.186,0],[.237,.289,.158],coat)
  a.oval([0,.469,0],[.118,.146,.119],skin)
  a.oval([0,.543,.021],[.129,.087,.129],finish(0x684130))
  a.oval([-.099,.466,-.054],[.023,.043,.027],skin)
  a.rod([.13,.263,0],[.212,.18,-.21],.068,coat)
  a.rod([.212,.18,-.21],[.214,.291,-.344],.047,skin)
  a.rod([-.14,.264,0],[-.339,.17,-.223],.068,coat)
  b.finish();d.finish();a.finish()
  return {root,hinge,update(t:number,angle:number){
    hinge.rotation.y=-angle
    person.position.z=-.29+.12*smooth((t+1.9)/1.44)
    person.rotation.y=smooth((t+1.54)/1.39)*1.15
    person.position.x=-.34-.18*smooth((t+1.43)/1.18)
    person.rotation.z=.22*smooth((t+1.33)/1.16)
    tail.color.set(t<.75?0xef2616:0x831916)
  }}
}
export function shadows(){
  const map=canvasMap(64,64,c=>{
    const g=c.createRadialGradient(32,32,8,32,32,32)
    g.addColorStop(0,'#090815e8');g.addColorStop(.58,'#100e1eaa');g.addColorStop(1,'#100e1e00')
    c.fillStyle=g;c.fillRect(0,0,64,64)
  })
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
  return (parent:T.Object3D,w:number,h:number)=>{
    const shade=new T.Mesh(new T.PlaneGeometry(w,h),mat)
    shade.rotation.x=-Math.PI/2;shade.position.y=.019;parent.add(shade)
  }
}
