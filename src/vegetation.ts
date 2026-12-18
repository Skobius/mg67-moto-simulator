import * as T from 'three'
import {canvasMap,random} from './graphics.ts'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Build a cutout atlas from branches and individual sprays of needles.
export function pine(variant=0,snow=false){
  const rand=random(2333+variant*1723)
  const map=canvasMap(512,1024,c=>{
    c.lineCap='round'
    c.fillStyle='#563d2b'
    c.beginPath(); c.moveTo(247,1024);c.lineTo(256,0);c.lineTo(265,1024);c.fill()
    function branch(x:number,y:number,dx:number,dy:number,w:number,col:string){
      c.strokeStyle=col;c.lineWidth=w
      c.beginPath();c.moveTo(x,y);c.lineTo(x+dx,y+dy);c.stroke()
    }
    for(let i=0;i<119+variant*13;i++){
      const p=rand()**1.25, y=8+p*(834-variant*87)
      const side=rand()<.5?-1:1
      const len=(8+(218-variant*16)*p**(.74+variant*.21))*(.22+rand()*.78)
      const fall=len*(rand()*.45+.05-variant*.09)
      const color=['#252e25','#303f2a','#485132','#344227','#626633','#536134'][Math.floor(rand()*6)]
      branch(256,y,len*side,fall,3,'#49362b')
      for(let j=0;j<len*.32+7;j++){
        const a=rand(),x=256+len*side*a,by=y+fall*a
        const reach=(.15+rand()*.85)*Math.min(49,9+len*.5)*(1.2-a*.52)
        const dx=reach*(rand()-.34)*side,dy=reach*(rand()-.42)
        branch(x,by,dx,dy,2.4,color)
        for(let k=0;k<11;k++){
          const t=rand()
          branch(x+t*dx,by+t*dy,(rand()-.4)*14*side,(rand()-.56)*21,1.05+rand()*2.1,snow?(rand()<.61?'#d9ebf4':'#254343'):rand()<.38?'#222b21':color)
        }
      }
    }
  })
  map.anisotropy=4
  const geometry=mergeGeometries([0,Math.PI/3,Math.PI*2/3].map(a=>new T.PlaneGeometry(.45,1).translate(0,.5,0).rotateY(a)))
  return [geometry,new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.42,alphaToCoverage:true})] as const
}
// Near crowns have staggered woody whorls around a tapered, textured trunk.
// Each branch uses the same needle sprite, bent into a shallow fan.
export function spruces(bark:T.Texture,snow=false){
  const trunk=new T.CylinderGeometry(.0017,.015,1,7,1).translate(0,.5,0)
  const uv=trunk.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setY(i,uv.getY(i)*12)
  const stem=[trunk,new T.MeshLambertMaterial({map:bark,color:0xb6a79b})] as const
  const map=canvasMap(256,256,c=>{
    const r=random(975)
    c.lineCap='round'
    function stroke(x:number,y:number,u:number,v:number,w:number,col:string){
      c.strokeStyle=col;c.lineWidth=w
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
    }
    stroke(128,256,128,5,4,'#453723')
    for(let i=0;i<124;i++){
      const y=10+r()*239,side=i%2?1:-1
      const w=(8+y*.39)*(.26+r()*.73)*side,h=Math.abs(w)*(.15+r()*.59)
      const col=['#354326','#535e2c','#65703b','#83813f','#414f25'][i%5]
      stroke(128,y,128+w,y-h,2,col)
      for(let j=0;j<20;j++){
        const d=r(),x=128+w*d,v=y-h*d
        stroke(x,v,x+(r()-.15)*24*side,v-9-r()*19,1+r()*3,snow?(r()<.64?'#f3fcff':'#245052'):r()<.5?'#293822':col)
      }
    }
  })
  map.anisotropy=2
  const needles=new T.MeshLambertMaterial({map,color:0xbbc5c6,side:T.DoubleSide,alphaTest:.41,alphaToCoverage:true})
  const crowns=[0,1,2].map(variant=>{
    const parts:T.BufferGeometry[]=[],r=random(224+variant)
    for(let j=0;j<96;j++){
      const p=j/96,y=1-(.79-.09*variant)*p
      const span=(.018+(.165+variant*.016)*Math.pow(p,.68+variant*.15))*(.61+r()*.54)
      const drop=span*(.33+r()*.44-variant*.13)
      const g=new T.PlaneGeometry(span*.83,span,2,1)
      const a=g.getAttribute('position')
      for(let i=0;i<a.count;i++){
        const t=a.getY(i)/span+.5
        a.setXYZ(i,a.getX(i)*(.86+.12*t),y-drop*t-Math.abs(a.getX(i))*.67,t*span)
      }
      g.computeVertexNormals()
      parts.push(g.rotateY(j*2.399+r()*.55))
    }
    return [mergeGeometries(parts),needles] as const
  })
  return {stem,crowns}
}
export function shrubs(){
  const r=random(581)
  const map=canvasMap(256,192,c=>{
    for(let i=0;i<46;i++){
      const x=18+220*r(),y=24+r()*87+Math.abs(x-128)*.32
      c.beginPath();c.moveTo(128,192);c.lineTo(x,y);c.lineWidth=2;c.strokeStyle='#514134';c.stroke()
      for(let j=0;j<90;j++){
        const v=r()**1.5
        c.fillStyle=['#68712f','#494f1e','#93904a','#424d26','#777e30'][j%5]
        c.beginPath();c.ellipse(x+(128-x)*v+r()*39-18,y+(192-y)*v+r()*36-18,3,6,r()*4,0,6.29);c.fill()
      }
    }
  })
  return [mergeGeometries([0,1.05,2.1].map(a=>new T.PlaneGeometry(1.7,1).translate(0,.5,0).rotateY(a))),
    new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.42,alphaToCoverage:true})] as const
}
export function herbs(){
  const r=random(724)
  const map=canvasMap(256,128,c=>{
    for(let i=0;i<390;i++){
      const x=r()*256,h=r()**1.8*105*Math.sin(Math.PI*x/256)**.7,tip=x+r()*41-19
      c.fillStyle=['#96a456','#869448','#506230','#d2ba67','#859441'][i%5]
      c.beginPath();c.moveTo(x,128);c.lineTo(tip,128-h);c.lineTo(x+3.4,128);c.fill()
      if(i%22===0){
        c.fillStyle=i%2?'#ffde84':i%3?'#c793f5':'#fff4d5'
        c.beginPath();c.arc(tip,128-h,3.8,0,Math.PI*2);c.fill()
      }
    }
  })
  map.anisotropy=2
  return [mergeGeometries([0,1.57].map(a=>new T.PlaneGeometry(2,1).translate(0,.5,0).rotateY(a))),
    new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.4,alphaToCoverage:true})] as const
}
