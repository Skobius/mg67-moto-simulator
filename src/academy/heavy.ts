import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {workshop} from '../workshop.ts'
import type {XYZ} from '../graphics.ts'
import {bus,subject} from './situations.ts'
import {flashing} from './transport.ts'

const radius=.508
const surface=(color:number,metalness=.1,roughness=.53)=>new T.MeshStandardMaterial({color,metalness,roughness})
const lamp=(color:number)=>new T.MeshBasicMaterial({color,toneMapped:false})

// Wheel axis along X. One shared mesh per axle end, including studs and hub.
function roadWheel(){
  const parts:T.BufferGeometry[]=[]
  function part(geometry:T.BufferGeometry,color:number){
    const c=new T.Color(color),g=geometry.toNonIndexed(),n=g.attributes.position.count
    const colors=new Float32Array(n*3)
    for(let i=0;i<n;i++)c.toArray(colors,3*i)
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    parts.push(g)
  }
  const profile=[[.282,-.135],[.445,-.134],[radius,-.104],[radius,.105],[.452,.13],[.274,.135]]
  part(new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),28).rotateZ(-Math.PI/2),0x171719)
  const disc=(r:number,w:number,x:number,color:number)=>
    part(new T.CylinderGeometry(r,r,w,24).rotateZ(-Math.PI/2).translate(x,0,0),color)
  disc(.289,.265,0,0x939ca4)
  disc(.123,.07,.111,0x36393e)
  disc(.089,.043,.144,0xbec5ce)
  for(let i=0;i<10;i++){
    const a=i*Math.PI*.2,y=Math.cos(a),z=Math.sin(a)
    part(new T.CylinderGeometry(.036,.036,.012,7).rotateZ(1.571).translate(.134,.211*y,.211*z),0x272d33)
    part(new T.CylinderGeometry(.014,.014,.032,6).rotateZ(1.571).translate(.162,.11*y,.11*z),0xd6d0cc)
  }
  return mergeGeometries(parts)
}

export function heavy(coach:boolean){
  const root=new T.Group(),{part,box,rod,finish}=workshop(root)
  const side=coach?bus.w:1.22,end=coach?bus.l:4.48
  const paint=surface(coach?0xf9ad22:0x167974,.25,.29)
  const light=surface(0xd0d5d6,.31,.39),alloy=surface(0x929ca6,.59,.31)
  const dark=surface(0x21252d,.14,.53),rubber=surface(0x101215,0,.79),glass=surface(0x132537,.47,.12)
  const red=surface(0x941b14,.18,.27),amber=lamp(0xffbe38),white=lamp(0xfff6dd)
  const lens=surface(0x884619,.21,.23)
  const stop=lamp(0xff3220),turn=lamp(0xffac14)
  const axles=coach?[-3,2.63]:[-3.34,2,3.21]
  function bar(p:XYZ,size:XYZ,m:T.Material,rot?:XYZ){
    part(new T.BoxGeometry(...size),m,p,rot)
  }
  function vent(x:number,y:number,z:number,width:number,rows:number){
    bar([x,y,z],[width,.058*rows,.04],rubber)
    for(let i=0;i<rows;i++)bar([x,y+.058*(i-(rows-1)/2),z],[width-.04,.019,.057],alloy)
  }
  function enclosure(section:number[][],width:number,m:T.Material){
    const points=section.map(([z,y])=>new T.Vector2(-z,y))
    const shell=new T.ExtrudeGeometry(new T.Shape(points),{depth:width,bevelEnabled:false})
    part(shell.rotateY(Math.PI/2),m,[-width*.5,0,0])
  }
  // Body profile follows the arch openings, leaving the full side of each
  // tyre exposed. The truck has a separate cargo box and under-run frame.
  const nose=coach?-end:-end+.101
  const skirt=[[nose,.351]]
  for(const z of axles)for(let i=0;i<=12;i++){
    const a=i*Math.PI/12
    if(i===0)skirt.push([z-.579,.351])
    skirt.push([z-.579*Math.cos(a),.521+.573*Math.sin(a)])
    if(i===12)skirt.push([z+.579,.351])
  }
  bar([0,.6,0],[1.658,.7,end*2-.23],dark)

  if(coach){
    // Full-height structural panels between the passenger glazing and the
    // windscreen keep the crosswalk occluded up to the scripted sight line.
    const inset=side-.09
    enclosure([...skirt,[end,.351],[end,2.85],[end-.093,3.118],[-end+.066,3.118],[-end,2.89]],inset*2,paint)
    box([0,3.101,0],[2.376,.158,9.12],light,.075)
    box([0,3.22,.921],[1.742,.23,3.36],light,.11)
    for(const z of [.142,1.683]){
      rod([0,3.331,z],[0,3.356,z],.579,dark,.579,24)
      for(let j=-4;j<=4;j++)bar([j*.12,3.36,z],[.026,.018,Math.sqrt(1.36-(j*.24)**2)],alloy)
    }
    for(const z of [-2.745,3.732])box([0,3.172,z],[1.131,.088,.954],alloy,.041)
    // Electronic route number, geometric segments independent of fonts.
    function number(x:number,y:number,z:number){
      bar([x,y,z],[.91,.413,.041],rubber)
      for(const row of [-1,0,1])bar([x-.132,y+.14*row,z],[.178,.031,.048],amber)
      bar([x-.214,y,z],[.029,.29,.048],amber)
      bar([x-.053,y-.07,z],[.029,.143,.048],amber)
      bar([x+.124,y+.14,z],[.18,.031,.048],amber)
      bar([x+.141,y,z],[.029,.306,.048],amber,[0,0,-.394])
    }
    number(0,2.848,end+.021)
    for(const k of [-1,1]){
      // Recess glazing and folding doors inside the pillars. An external
      // skin would delay the first sight of the pedestrian on the right.
      const x=k*inset
      for(const z of [-end+.041,end-.041])bar([k*(side-.045),1.649,z],[.09,2.587,.082],paint)
      bar([x,2.023,0],[.02,1.246,9.13],rubber)
      for(let j=0;j<7;j++){
        const z=1.293*(j-3)
        bar([x+k*.011,2.027,z],[.016,1.118,1.237],glass)
        bar([x+k*.022,2.263,z],[.014,.033,1.244],dark)
        bar([x+k*.024,2.046,z+.601],[.014,1.125,.031],alloy)
      }
      bar([x,1.353,0],[.034,.116,9.24],light)
      bar([x,1.23,0],[.044,.074,9.23],dark)
      for(const z of [-3.676,-1.838,0,1.838,3.676])
        bar([x,1.023,z],[.032,.349,.017],dark)
      // Passenger doors face the kerb, on the right in local coordinates.
      if(k>0)for(const centre of [-3.981,-.168]){
        for(const leaf of [-1,1]){
          const z=centre+leaf*.288
          bar([inset+.046,1.487,z],[.036,2.32,.585],rubber)
          box([inset+.07,1.516,z],[.024,2.07,.514],glass,.011)
          bar([inset+.083,1.32,z],[.014,.046,.528],dark)
        }
        bar([side-.06,.362,centre],[.12,.064,1.208],alloy)
      }
      bar([k*.872,2.938,end],[.174,.062,.032],stop)
      bar([k*.93,1.23,end],[.319,.339,.071],dark)
      bar([k*.93,1.299,end+.038],[.267,.122,.016],stop)
      bar([k*.93,1.161,end+.038],[.267,.096,.016],red)
      bar([k*.894,.646,end+.042],[.281,.061,.019],red)
      box([0,.478,k*end],[2.419,.28,.138],dark,.056)
    }
    box([0,2.028,end],[2.231,1.045,.079],rubber,.036)
    box([0,2.036,end+.032],[2.083,.894,.045],glass,.021)
    bar([0,2.424,end+.056],[.591,.061,.022],stop)
    vent(0,1.252,end+.016,1.39,5)
    box([0,2.067,-end],[2.293,1.724,.094],glass,.046)
    bar([0,2.051,-end-.05],[.058,1.691,.021],rubber)
  }else{
    // Raised box, three axles, under-run guards and double cargo doors.
    enclosure([...skirt.slice(0,16),[-2.417,.351],[-2.417,2.719],[-4.134,2.719],[nose,2.316]],2.398,paint)
    box([0,2.232,.899],[2*side,2.286,6.842],light,.047)
    box([0,2.144,-4.309],[2.263,.822,.165],glass,.078,[-.193,0,0])
    enclosure([[-4.232,2.717],[-3.448,3.059],[-2.654,3.212],[-2.481,2.717]],2.141,paint)
    box([0,.559,-4.364],[2.41,.349,.181],dark,.084)
    vent(0,1.117,-4.39,1.329,10)
    const gate=end-.168
    bar([0,1.131,.835],[2.441,.165,6.964],dark)
    bar([0,1.997,gate],[2.384,2.179,.093],dark)
    bar([0,.348,end-.059],[2.358,.134,.116],alloy)
    for(const k of [-1,1]){
      const x=k*side
      box([k*1.192,2.098,-3.544],[.069,.873,1.586],rubber,.031)
      box([k*1.227,2.123,-3.544],[.033,.747,1.449],glass,.016)
      bar([x,1.784,-2.681],[.028,1.789,.018],dark)
      bar([x,1.595,-2.882],[.056,.087,.233],rubber)
      bar([x,1.507,-4.135],[.052,.128,.277],k>0?turn:lens)
      bar([x,2.253,.887],[.017,2.198,6.853],light)
      for(let j=0;j<24;j++)bar([x,2.29,-2.389+j*.283],[.038,1.966,.044],light)
      for(const y of [1.223,3.313])bar([x,y,.884],[.076,.091,6.917],alloy)
      for(const z of [-2.49,4.259])bar([x,2.284,z],[.074,2.18,.099],alloy)
      box([k*.879,.741,-1.501],[.621,.582,1.636],alloy,.133)
      for(const z of [-2.021,-.96])bar([k*1.18,.749,z],[.041,.576,.081],dark)
      for(const y of [.498,.837])bar([k*1.173,y,.348],[.089,.09,1.881],alloy)
      for(const z of [2,3.21]){
        bar([k*.977,.349,z+.582],[.451,.519,.034],rubber)
        bar([k*.961,1.052,z],[.521,.045,.984],dark)
      }
      bar([k*.598,2.018,gate+.043],[1.154,2.078,.035],light)
      for(const offset of [.28,.88]){
        bar([k*offset,2.032,gate+.085],[.038,2.169,.043],alloy)
        bar([k*offset,1.462,gate+.104],[.081,.208,.057],dark)
        bar([k*(offset+.133),1.462,gate+.146],[.279,.041,.046],alloy)
      }
      for(const y of [1.255,2.025,2.85])bar([k*1.102,y,gate+.069],[.197,.084,.057],alloy)
      bar([k*.609,3.014,gate+.076],[1.147,.052,.034],red)
      bar([k*1.144,2.014,gate+.076],[.055,2.044,.031],red)
      bar([k*.906,.655,gate],[.597,.311,.175],rubber)
      bar([k*.846,.704,gate+.091],[.322,.129,.036],stop)
      bar([k*1.088,.704,gate+.091],[.148,.129,.036],k>0?turn:lens)
      bar([k*.905,.555,gate+.091],[.499,.068,.025],red)
    }
  }
  for(const k of [-1,1]){
    rod([k*1.16,2.464,-end+.288],[k*1.361,2.407,-end+.116],.043,dark)
    box([k*1.359,2.17,-end+.12],[.195,.546,.211],dark,.053)
    box([k*1.359,2.17,-end+.218],[.156,.471,.042],alloy,.02)
    box([k*.876,.895,nose+.025],[.513,.286,.187],dark,.057)
    bar([k*.841,.938,nose-.079],[.314,.154,.034],white)
    bar([k*1.071,.937,nose-.079],[.129,.15,.036],!coach&&k>0?turn:lens)
    bar([k*1.076,coach?3.015:3.31,coach?end+.021:end-.139],[.129,.044,.036],red)
    for(const z of [-2.253,.784,3.689])
      bar([k*side,1.184,z],[.096,.047,.124],amber)
  }
  const plate=coach?end+.036:end-.102
  bar([0,.816,plate],[.561,.143,.036],light)
  for(let i=-3;i<=3;i++)bar([i*.059,.816,plate+.025],[.031,.076,.022],dark)
  finish()
  const geometry=roadWheel(),metal=surface(0xffffff,.29,.49)
  metal.vertexColors=true
  const wheels:T.Mesh[]=[]
  for(const k of [-1,1])for(const z of axles){
    const wheel=new T.Mesh(geometry,metal)
    wheel.position.set(k*(side-.128),radius,z)
    wheel.scale.x=k
    wheel.castShadow=wheel.receiveShadow=true
    root.add(wheel);wheels.push(wheel)
  }
  return {root,update(t:number,travel=0,steer=0,brake=coach||t<7.3){
    stop.color.set(brake?0xff3220:0x971b14)
    turn.color.set(!coach&&subject('005',t).angle>Math.PI/2&&flashing(t)?0xffac14:0x80450f)
    if(!coach)for(const wheel of wheels)
      wheel.rotation.set(-travel/radius,wheel.position.z<0?steer:0,0,'YXZ')
  }}
}
