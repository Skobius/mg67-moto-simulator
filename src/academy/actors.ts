import * as T from 'three'
import {workshop} from '../bike.ts'
import {car} from '../vehicles.ts'
import {flashing,indicators,shadows,truck} from './transport.ts'
import {adjacent,bus,row} from './situations.ts'
import type {Frame,Pose} from './engine.ts'

const solid=(color:number)=>new T.MeshStandardMaterial({color,roughness:.48})
const lamp=(color:number)=>new T.MeshBasicMaterial({color,toneMapped:false})
export function heavy(coach:boolean){
  const root=new T.Group(),b=workshop(root),paint=solid(coach?0xf9ad22:0x167974)
  const dark=solid(0x172431),trim=solid(0xd8dcd6),tyre=solid(0x17191b)
  const turn=lamp(0x8e4007),stop=lamp(0xa41f16)
  b.box([0,.66,0],[2.43,.57,9],dark,.1)
  if(coach){
    b.box([0,1.79,0],[2.42,2.77,9.3],paint,.18)
    b.box([0,2.06,0],[2.45,1.24,9.34],dark,.12)
    b.box([0,2.89,4.64],[1.35,.35,.052],dark)
    for(let i=0;i<2;i++)b.box([-.32+i*.62,2.89,4.67],[.42,.09,.04],lamp(0xffbd36))
    for(let j=-4;j<=4;j++)b.box([0,2,j],[2.46,1.37,.07],paint)
  }else{
    b.box([0,2,.98],[2.44,2.72,6.99],trim,.052)
    b.box([0,1.62,-3.48],[2.41,2.26,2.02],paint,.13)
    b.box([0,2.05,-3.59],[2.42,.84,1.9],dark,.08)
    b.box([0,2.86,-3.36],[2.34,.5,1.56],paint,.18)
    for(const k of [-1,1]){
      b.box([k*.53,2,4.49],[1,2.47,.05],solid(0xafb9c1))
      b.box([k*.32,1.97,4.55],[.051,2.3,.039],dark)
      b.box([k*1.35,2.06,-4.29],[.17,.54,.22],dark,.04)
      b.box([k*1.21,.89,1],[.05,.11,6.88],paint)
    }
  }
  for(const k of [-1,1]){
    for(const z of coach?[-3,2.63]:[-3.34,2,3.21]){
      b.rod([k*.83,.52,z],[k*1.23,.52,z],.515,tyre,.515,24)
      b.rod([k*1.22,.52,z],[k*1.25,.52,z],.29,trim)
      b.rod([k*1.25,.52,z],[k*1.27,.52,z],.13,dark)
    }
    const l=coach?4.7:4.59
    b.box([k*.89,.84,l],[.38,.21,.08],stop)
    b.box([k*1.06,1.05,l],[.24,.15,.08],turn)
    if(!coach)b.box([1.23,1.02,-4.18],[.056,.17,.26],turn)
  }
  b.finish()
  return {root,update(t:number){
    stop.color.set(coach||t<7.3?0xff3220:0x971b14)
    turn.color.set(!coach&&t<12.5&&flashing(t)?0xffac14:0x80450f)
  }}
}
function walker(){
  const root=new T.Group(),torso=new T.Group(),b=workshop(torso)
  root.add(torso)
  const blue=solid(0x21395e),jacket=solid(0xcc5725),skin=solid(0xd4a17c)
  b.oval([0,1.15,0],[.22,.37,.15],jacket)
  b.oval([0,1.58,0],[.106,.151,.117],skin)
  b.oval([0,1.68,.012],[.115,.084,.126],blue)
  b.finish()
  const limbs=[-1,1].map(k=>{
    const leg=new T.Group(),arm=new T.Group(),l=workshop(leg),a=workshop(arm)
    leg.position.set(k*.108,.89,0);arm.position.set(k*.213,1.38,0)
    l.rod([0,0,0],[0,-.8,0],.097,blue,.068)
    l.oval([0,-.81,-.043],[.083,.076,.155],solid(0x28272a))
    a.rod([0,0,0],[0,-.52,-.08],.076,jacket,.057)
    a.oval([0,-.56,-.09],[.06,.091,.065],skin)
    root.add(leg,arm);l.finish();a.finish();return {leg,arm,k}
  })
  return {root,update(t:number){
    const u=Math.min(4.72,Math.max(0,t-.04))
    const stride=Math.sin(u*6)*.46
    for(const {leg,arm,k} of limbs){leg.rotation.x=k*stride;arm.rotation.x=-k*stride*.79}
    torso.position.y=Math.abs(stride)*.093
  }}
}
const move=(obj:T.Object3D,p:Pose)=>{
  obj.position.set(p.x,0,p.z)
  obj.rotation.y=Math.PI+p.angle
}
function brakes(g:T.Group){
  const red=lamp(0x941e16),b=workshop(g)
  for(const k of [-1,1])b.box([k*.63,.74,2.226],[.47,.16,.056],red)
  b.box([0,1.317,1.19],[.48,.06,.05],red)
  b.finish()
  return (on:boolean)=>red.color.set(on?0xff3021:0x842016)
}
export function actors(scene:T.Scene,id:string){
  const shade=shadows(),large=id==='005'?heavy(false):id==='009'?walker():null
  const auto=large?.root??car(id==='003'?2:0)
  shade(auto,id==='005'?4.2:id==='009'?1:3.54,id==='005'?12:id==='009'?1:6.42);scene.add(auto)
  const stop=['007','010'].includes(id)?brakes(auto):null
  const blink=['001','006','007'].includes(id)?indicators(auto):null
  const extras=adjacent(id,0).map((_,i)=>{
    const g=car((i+1)%3);shade(g,3.54,6.42);scene.add(g)
    return {g,stop:brakes(g)}
  })
  if(id==='009'){
    const coach=heavy(true)
    coach.update(0);coach.root.position.set(bus.x,0,bus.z)
    shade(coach.root,4.5,12);scene.add(coach.root)
  }
  if(id==='008'){
    const van=truck();van.blink(.26,false)
    for(const [i,q] of row.entries()){
      const g=van.root.clone();g.position.set(q.x,0,q.z)
      g.traverse(o=>{
        if(o instanceof T.Mesh&&o.material.color?.getHex()===0xdadeda){
          o.material=o.material.clone()
          o.material.color.set([0xc3cfde,0x80674e,0x94a2a3,0xeae3d7][i%4])
        }
      })
      scene.add(g);shade(g,3.54,8.2)
    }
  }
  return {auto,update(f:Frame,inside:boolean){
    move(auto,f.p);auto.visible=!inside;large?.update(f.t)
    blink?.(f.t,id==='001'?f.p.angle<Math.PI/2:id==='006'?f.t>=-.46&&f.t<3.32:f.t>=-.65&&f.t<2.97)
    stop?.(id==='010'?f.t>=.8:f.t>=-2&&f.t<=1)
    adjacent(id,f.t).forEach((q,i)=>{
      move(extras[i].g,q)
      extras[i].stop(id==='010'&&i<2&&f.t>=(i? -1.55:-.85))
    })
  }}
}
