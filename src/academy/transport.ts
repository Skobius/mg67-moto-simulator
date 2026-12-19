import * as T from 'three'
import {workshop} from '../bike.ts'
import {canvasMap} from '../graphics.ts'
export {minibus as truck} from './van.ts'
import {parked} from './parking.ts'
import {smooth} from './engine.ts'

const finish=(color:number,metalness=.1,roughness=.53)=>new T.MeshStandardMaterial({color,metalness,roughness})
// Passenger van, +Z is the rear. The lights have independent materials.
export const flashing=(t:number)=>Math.cos(t*8)>.03
const lamp=(color:number)=>new T.MeshBasicMaterial({color,toneMapped:false})
export function occupiedCar(){
  const root=new T.Group(),hinge=new T.Group(),person=new T.Group()
  root.add(hinge,person)
  const b=workshop(root),d=workshop(hinge),a=workshop(person)
  const paint=finish(0x356788,.42,.29),tyre=finish(0x15181b),rim=finish(0xb7bdc1,.63,.24)
  const tint=new T.MeshStandardMaterial({color:0x7299b3,transparent:true,opacity:.26,depthWrite:false,side:T.DoubleSide})
  const tail=lamp(0xdd2314),headlamp=finish(0xb3c2c8,.35,.17),leather=finish(0x302a29)
  const belt=finish(0x2a414c,.42,.23)
  const dark=finish(0x101419,.28,.4)
  root.position.set(parked.x,0,parked.z)
  hinge.position.set(parked.pivotX-parked.x,0,parked.pivotZ)
  b.box([0,1.52,.11],[1.77,.12,2.95],paint,.056)
  b.box([0,1.225,1.725],[1.69,.67,.023],tint,.008,[-.57,0,0])
  b.box([0,1.224,-1.607],[1.69,.83,.022],tint,.008,[.76,0,0])
  b.box([0,.39,2.25],[1.69,.19,.053],tyre)
  b.box([0,.599,2.267],[.55,.14,.026],rim)
  // This car keeps the cut-out for the moving door. The opaque sill
  // ends under the belt line, leaving the driver's shoulders visible.
  b.box([0,.53,0],[1.68,.64,4.52],paint,.154)
  b.box([0,.85,1.724],[1.696,.232,1.027],paint,.1)
  b.box([0,.85,-1.69],[1.696,.229,1.079],paint,.092)
  b.box([0,.875,-1.053],[1.604,.19,.32],dark,.074)
  b.box([0,.597,-2.253],[.998,.279,.041],tyre,.019)
  b.box([0,.344,-2.218],[1.493,.112,.058],dark,.022)
  b.box([0,.384,2.284],[1.16,.071,.032],dark)
  b.box([0,.62,2.265],[.654,.21,.019],tyre)
  b.box([0,.62,2.279],[.508,.117,.013],rim)
  b.box([0,.504,-2.292],[.498,.121,.023],rim)
  b.box([0,1.412,1.65],[.48,.045,.065],tail)
  b.box([0,1.18,.356],[1.559,.239,.158],leather,.07)
  b.box([0,1.329,-.94],[.195,.078,.073],tyre,.022)
  for(let j=0;j<4;j++)b.box([0,.533+j*.062,-2.278],[.963,.015,.011],belt)
  for(const k of [-1,1]){
    b.box([k*.579,.78,-2.237],[.475,.171,.094],dark,.035)
    b.box([k*.58,.792,-2.268],[.435,.119,.052],headlamp,.023)
    b.box([k*.58,.739,-2.303],[.41,.016,.018],rim)
    b.box([k*.581,.755,2.247],[.437,.146,.069],tail,.027)
    b.box([k*.615,.73,2.283],[.198,.024,.016],headlamp)
    b.box([k*.859,.933,.925],[.096,.076,1.395],belt)
    b.box([k*.927,.807,1.36],[.043,.044,.214],rim)
    b.box([k*.848,.284,0],[.088,.123,2.36],tyre)
    b.box([k*.423,1.25,.25],[.319,.248,.17],leather,.063)
    b.box([k*.829,1.222,.235],[.096,.582,.15],dark)
    b.box([k*.859,1.436,.91],[.046,.055,1.372],belt)
    b.box([k*.826,1.222,1.538],[.119,.643,.18],paint,.052,[-.42,0,0])
    for(const z of [-1.46,1.45]){
      b.rod([k*.67,.355,z],[k*.938,.355,z],.35,tyre,.35,28)
      b.rod([k*.938,.355,z],[k*.946,.355,z],.211,rim,.211,20)
      b.rod([k*.947,.355,z],[k*.95,.355,z],.178,dark,.178,20)
      for(let j=0;j<7;j++){
        const a=j*2*Math.PI/7
        b.rod([k*.958,.355,z],[k*.956,.355+.189*Math.cos(a),z+.189*Math.sin(a)],.023,rim,.015)
      }
      b.rod([k*.961,.355,z],[k*.971,.355,z],.063,rim)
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
  b.box([.849,.806,-.47],[.09,.312,1.37],paint)
  b.box([.855,1.21,-.47],[.021,.54,1.37],tint)
  const l=parked.length
  d.box([0,.688,l/2],[.13,.599,l],paint,.049)
  d.box([.076,.736,l/2],[.045,.39,l-.11],tyre)
  d.box([0,.969,l/2],[.106,.054,l],dark)
  d.box([.103,.791,.62],[.088,.059,.513],leather,.022)
  d.box([.105,.869,.53],[.037,.04,.166],rim)
  d.box([-.105,1.037,.182],[.189,.085,.033],belt,.012)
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
  a.oval([0,.458,-.116],[.021,.028,.023],skin)
  for(const k of [-1,1]){
    a.oval([.045*k,.488,-.106],[.015,.009,.009],tyre)
    a.rod([.132*k,.25,-.107],[.055*k,.334,-.099],.023,leather)
  }
  a.rod([.13,.263,0],[.212,.18,-.21],.068,coat)
  a.rod([.212,.18,-.21],[.214,.291,-.344],.047,skin)
  a.rod([-.14,.264,0],[-.339,.17,-.223],.068,coat)
  // Push at the armrest, then release when it goes beyond reach.
  const forearm=new T.Group(),arm=workshop(forearm)
  arm.rod([0,0,0],[0,1,0],.052,skin,.041)
  const hand=new T.Group(),palm=workshop(hand)
  palm.oval([0,0,0],[.056,.053,.08],skin)
  root.add(forearm,hand)
  const up=new T.Vector3(0,1,0),reach=new T.Vector3()
  b.finish();d.finish();a.finish();arm.finish();palm.finish()
  return {root,hinge,update(t:number,angle:number){
    hinge.rotation.y=-angle
    person.position.z=-.29+.12*smooth((t+1.9)/1.44)
    person.rotation.y=smooth((t+1.54)/1.39)*1.15
    person.position.x=-.34-.18*smooth((t+1.43)/1.18)
    person.rotation.z=.22*smooth((t+1.33)/1.16)
    person.updateMatrix();hinge.updateMatrix()
    hand.position.set(.108,.842,.862).applyMatrix4(hinge.matrix)
    forearm.position.set(-.339,.17,-.223).applyMatrix4(person.matrix)
    reach.subVectors(hand.position,forearm.position)
    reach.clampLength(.22,.336)
    hand.position.copy(forearm.position).add(reach)
    forearm.scale.y=reach.length()
    forearm.quaternion.setFromUnitVectors(up,reach.normalize())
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
