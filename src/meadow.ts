import * as T from 'three'
import {random,canvasMap,type XYZ} from './graphics.ts'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Bunchgrass silhouettes: no blended surfaces or texture per flower.
export function meadow(){
  const rand=random(442764)
  const pos:number[]=[],colors:number[]=[]
  const color=new T.Color()
  function blade(x:number,z:number,h:number,w:number,angle:number,bend:number,tip:number){
    const dx=Math.cos(angle)*w,dz=Math.sin(angle)*w
    pos.push(x-dx,0,z-dz,x+dx,0,z+dz,x-bend*Math.sin(angle),h,z+bend*Math.cos(angle))
    color.setHex(0x484534).toArray(colors,colors.length)
    color.setHex(0x56582e).toArray(colors,colors.length)
    color.setHex(tip).toArray(colors,colors.length)
  }
  for(let i=0;i<48;i++){
    const a=rand()*6.28,d=rand()*.45
    blade(Math.cos(a)*d,Math.sin(a)*d,(1-d)*(.4+rand()*.6),.015+rand()*.018,
      rand()*6.28,rand()*.21,[0xc8be6c,0x93933e,0xd3be78,0xa9a949][i%4])
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  // Soft illumination across a tuft keeps the blades legible at grazing angles.
  const normals=new Float32Array(pos.length)
  for(let i=1;i<pos.length;i+=3)normals[i]=1
  geo.setAttribute('normal',new T.BufferAttribute(normals,3))
  const tuft=[geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})] as const
  const bloom=canvasMap(512,512,c=>{
    for(let i=0;i<12;i++){
      const x=45+rand()*422,y=60+rand()*260,dx=rand()*56-28
      c.strokeStyle='#485427';c.lineWidth=3
      c.beginPath();c.moveTo(256+(x-256)*.45,512);c.quadraticCurveTo(x,y+163,x+dx,y);c.stroke()
      for(let j=0;j<20;j++){
        const w=2+5*j/20
        c.fillStyle=['#a69bdb','#8568ba','#c0b9f1','#464883','#a087d3'][j%5]
        c.beginPath();c.ellipse(x+dx+(rand()-.5)*w*2.6,y-51+j*3.2,w,w*.69,.2,0,Math.PI*2);c.fill()
      }
      for(let j=0;j<9;j++){
        c.fillStyle=j%2?'#62742e':'#8b963e'
        c.beginPath();c.ellipse(x+dx*.5,y+65+rand()*140,6,36,j%2?.94:-.98,0,Math.PI*2);c.fill()
      }
    }
  })
  const flowers=[mergeGeometries([0,1.57].map(a=>new T.PlaneGeometry(.96,1).translate(0,.5,0).rotateY(a))),
    new T.MeshLambertMaterial({map:bloom,side:T.DoubleSide,alphaTest:.42,alphaToCoverage:true})] as const
  return {tuft,flowers}
}

export function vergePlants(ground:(s:number,d:number)=>XYZ,start:number,side:number,cliff:boolean,
  models:ReturnType<typeof meadow>,put:(kind:ReturnType<typeof meadow>['tuft']|ReturnType<typeof meadow>['flowers'],p:XYZ,size:XYZ,yaw:number,tint:T.Color)=>void){
  const rand=random(641925+start*side+side*2312)
  for(let i=0;i<43;i++){
    const anchor=i*2.23+rand(),size=.23+rand()*.41
    const width=rand()**2*(side<0&&cliff?.55:1.75)
    for(let j=0;j<6;j++){
      const s=start+Math.min(95.97,anchor+rand()*1.7)
      const d=side*(5.68+width+rand()*.53)
      const p=ground(s,d),h=size*(.52+rand()*.68)
      p[1]-=.032
      const flower=i%7===1&&j%2===0
      put(flower?models.flowers:models.tuft,p,flower?[h,h*1.6,h]:[h*1.34,h,h*1.4],rand()*6.28,
        new T.Color(flower?0xffffff:0xfff9df).multiplyScalar(.69+rand()*.48))
    }
  }
}
