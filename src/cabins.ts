import * as T from 'three'
import {canvasMap,random,type XYZ} from './graphics.ts'
import {frame,point} from './route.ts'
import {winter} from './routes.ts'
import type {Batch} from './world.ts'

// All villages and bridges on a route share the same small set of models.
export function architecture(){
  const grain=random(562)
  const boards=canvasMap(512,256,c=>{
    for(let y=0;y<256;y+=16){
      c.fillStyle=grain()<.5?'#eddfcf':'#fff4e8';c.fillRect(0,y,512,16)
      c.fillStyle='#594637';c.fillRect(0,y,512,1.4)
      for(let j=0;j<90;j++){
        c.fillStyle='rgba(71,49,26,.14)'
        c.fillRect(grain()*512,y+grain()*16,grain()*98,.4+grain())
      }
      c.fillStyle='rgba(68,44,32,.4)'
      c.beginPath();c.ellipse(grain()*512,y+8,6,2,0,0,Math.PI*2);c.fill()
    }
  })
  const cube=new T.BoxGeometry()
  const plain=[cube,new T.MeshStandardMaterial({roughness:.79})] as const
  const siding=[cube,new T.MeshStandardMaterial({map:boards,bumpMap:boards,bumpScale:.013})] as const
  const glass=[cube,new T.MeshBasicMaterial()] as const
  const end=new T.Shape().moveTo(-.5,0).lineTo(.5,0).lineTo(0,1).closePath()
  const gable=[new T.ExtrudeGeometry(end,{depth:1,bevelEnabled:false}).translate(0,0,-.5),plain[1]] as const
  const timber=0x54382a,snow=0xe7f0fa

  function cabin(batch:Batch,s:number,d:number){
    const r=random(813+s),yaw=-frame(s).a
    const origin=point(s,d),cos=Math.cos(yaw),sin=Math.sin(yaw)
    const at=(x:number,y:number,z:number):XYZ=>[origin[0]+x*cos+z*sin,origin[1]+y,origin[2]+z*cos-x*sin]
    function box(x:number,y:number,z:number,w:number,h:number,b:number,color:number,model:readonly [T.BufferGeometry,T.Material]=plain){
      batch.put(model,at(x,y,z),[w,h,b],yaw,new T.Color(color))
    }
    const width=3.1+r()*.72,depth=4+r()*1.25,base=winter?1.06:.58
    const tall=r()<(winter?.74:.35),eave=base+(tall?5.36:2.99)
    const pitch=(winter?.79:.49)+r()*.19,ridge=eave+width*pitch
    const stain=[0xae6540,0xcf905e,0x874737,0xb47c51,0xe4c49d][Math.floor(r()*5)]
    const shutters=[0x304b42,0x872f24,0x41494b][Math.floor(r()*3)]
    const tile=r()<.45?0x783c30:0x494447
    box(0,base-1.6,0,width*2+.14,3.2,depth*2+.14,0x80776c)
    box(0,eave-1.5,0,width*2,3,depth*2,stain,siding)
    if(tall){
      box(0,base+1.2,0,width*2,2.4,depth*2,0xe4d2b4)
      box(0,base+2.42,0,width*2+.18,.22,depth*2+.18,timber)
    }
    box(0,eave-.02,0,width*2,width*pitch,depth*2,stain,gable)
    const run=width+.68,angle=Math.atan(pitch)
    for(const k of [-1,1]){
      function panel(h:number,thickness:number,color:number){
        batch.put(plain,at(k*run/2,ridge-run*pitch/2+h,0),
          [depth*2+1.48,thickness,run/Math.cos(angle)+.14],yaw+Math.PI/2,new T.Color(color),angle*k)
      }
      panel(0,.23,timber)
      panel(winter?.29:.16,winter?.31:.1,winter?snow:tile)
      box(width,eave-1.5,k*(depth-.08),.19,3,.18,timber)
    }
    box(0,ridge+(winter?.38:.16),0,.28,.21,depth*2+1.52,winter?snow:tile)
    box(-1.25,ridge-.27,-1.7,.74,2.84,.85,0x724e43)
    box(-1.25,ridge+1.21,-1.7,.95,.18,1.04,winter?snow:0x47372e)

    // Both street-facing walls and the gable seen on approach.
    function windowAt(y:number,z:number,front=0){
      const piece=(offset:number,u:number,v:number,w:number,h:number,color:number,lit=false)=>{
        const model=lit?glass:plain
        if(front)box(z+u,y+v,front*(depth+offset),w,h,.065,color,model)
        else box(width+offset,y+v,z+u,.065,h,w,color,model)
      }
      piece(.035,0,0,1.42,1.48,timber)
      piece(.081,0,0,1.16,1.21,r()<(winter?.81:.27)?0xffc578:0x536571,true)
      piece(.12,0,0,.065,1.3,timber)
      piece(.123,0,.15,1.24,.063,timber)
      for(const k of [-1,1])piece(.025,k*.93,0,.4,1.35,shutters)
      piece(.137,0,-.7,1.58,.12,winter?snow:0xd9ae85)
    }
    for(const k of [-1,1]){
      windowAt(base+1.38,k*depth*.61)
      windowAt(base+1.38,k*width*.49,1)
      if(tall){
        windowAt(base+3.77,k*depth*.61)
        windowAt(base+3.77,k*width*.49,1)
      }
    }
    windowAt(base+1.38,0,-1)
    if(pitch>.66)windowAt(eave+.79,0,1)
    box(width+.06,base+1.09,0,.15,2.18,1.25,shutters)
    box(width+.15,base+1.56,0,.06,.6,.77,0xeaa562,glass)
    const porch=tall?depth*1.6:2.65
    box(width+.57,base+2.34,0,1.64,.2,porch,timber)
    if(winter)box(width+.57,base+2.48,0,1.66,.14,porch,snow)
    for(const k of [-1,1])box(width+1.18,base+.24,k*(porch/2-.16),.15,4.1,.15,timber)
    if(tall){
      box(width+1.28,base+3.31,0,.14,.12,porch,timber)
      for(let i=0;i<=16;i++)box(width+1.28,base+2.84,porch*(i/16-.5),.09,.92,.16,timber)
    }
    for(let i=0;i<4;i++)box(width+.33*i+.16,base*(.5-i/8)-.25,0,.34,base*(1-i/4)+.48,1.83,0x8e8072)
    for(const k of [-1,1]){
      for(const z of [1.7,4.3,6.9])box(5.7,.15,k*z,.16,2.45,.16,timber)
      for(const y of [.65,1.16])box(5.7,y,k*4.3,.14,.13,5.25,stain)
      if(winter)box(5.7,1.27,k*4.3,.15,.11,5.25,snow)
    }
  }

  function bridge(batch:Batch,lo:number,hi:number){
    const r=random(lo)
    for(let i=0;i<=(hi-lo)*2;i++){
      const s=lo+i*.5,f=frame(s),grade=Math.atan(f.grade)
      if(s<hi)batch.put(siding,point(s+.25,0,-.071),[11.53,.174,.484],-f.a,
        new T.Color(0xbe9570).multiplyScalar(.78+r()*.4),grade)
      if(i%24===0)batch.put(plain,point(s,.11,-.42),[11.86,.57,.53],-f.a,new T.Color(timber),grade)
      for(const side of [-1,1]){
        // Clear the asymmetric shoulder limits, including the metal post caps.
        const d=side>0?5.98:-5.76
        if(i%6===0){
          batch.put(plain,point(s,d,.25),[.22,2.07,.24],-f.a,new T.Color(timber))
          batch.put(plain,point(s,d,1.28),[.26,.14,.28],-f.a,new T.Color(0x373033))
          if(i%12===0)batch.put(plain,point(s,d,1.07),[.1,.18,.26],-f.a,new T.Color(0xffbf5d))
          if(i%24===0)batch.put(siding,point(s,d*.75,-11),[1.12,21,1.37],-f.a,new T.Color(0x908679))
        }
        if(i%6===3){
          for(const y of [-.42,.34,1.12]){
            batch.put(plain,point(s,d,y),[y<0?.5:.19,y<0?.69:.17,3.01],-f.a,new T.Color(y<0?timber:0x9a6841),grade)
          }
          for(const k of [-1,1])batch.put(plain,point(s,d+.046*k,.73),[.086,.12,3.04],-f.a,new T.Color(0x76452c),grade+k*.25)
        }
      }
    }
  }
  return {cabin,bridge}
}
