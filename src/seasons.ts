import * as T from 'three'
import {canvasMap,noise,random,type XYZ} from './graphics.ts'
import {edge,frame,point} from './route.ts'
import {architecture} from './cabins.ts'
import {autumn,bridges,lakeAt,villages,winter} from './routes.ts'
import {Batch} from './world.ts'
import type {Surfaces} from './materials.ts'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export function maple(variant:number){
  const rand=random(81342+variant)
  const map=canvasMap(640,960,c=>{
    c.lineCap='round'
    const palettes=[['#823816','#bd4512','#ea7020','#ffa024'],['#9c4812','#ca7917','#ffab14','#ffe275'],['#6d2510','#a62912','#cf4214','#f88626']]
    const colors=palettes[variant]
    function limb(x:number,y:number,u:number,v:number,w:number){
      c.strokeStyle='#48301e';c.lineWidth=w
      c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
    }
    limb(320,960,319,400,21)
    for(let i=0;i<38;i++){
      const a=i*2.39,d=Math.sqrt(rand()),x=320+Math.cos(a)*d*248,y=376+Math.sin(a)*d*292
      limb(320,694-i*6,x,y,4+rand()*6)
      for(let j=0;j<12;j++){
        const u=x+rand()*109-55,v=y-rand()*85
        limb(x,y,u,v,2)
        for(let l=0;l<38;l++){
          const h=rand()*65-32
          c.fillStyle=colors[Math.max(0,Math.min(3,Math.floor(rand()*2+1-h/26)))]
          c.beginPath();c.ellipse(u+rand()*72-36,v+h,3+rand()*9,3+rand()*6,rand()*3,0,Math.PI*2);c.fill()
        }
      }
    }
  })
  map.anisotropy=4
  const geo=mergeGeometries([0,Math.PI/3,Math.PI*2/3].map(a=>new T.PlaneGeometry(.72,1).translate(0,.5,0).rotateY(a)))
  return [geo,new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.47,alphaToCoverage:true})] as const
}
function fallenLeaves(){
  // A folded blade with a bright midrib and lobed edges, batched per section.
  const shape=[[0,-1],[.21,-.51],[.72,-.63],[.49,-.13],[.93,.11],[.31,.41],[.08,.54],[0,1],[-.08,.54],[-.31,.41],[-.93,.11],[-.49,-.13],[-.72,-.63],[-.21,-.51]]
  const positions=[0,.008,0],colors=[1,1,1],indices:number[]=[]
  shape.forEach(([x,z],i)=>{
    positions.push(x*.078,.002*Math.abs(z),z*.088)
    const tint=.69-.22*x
    colors.push(tint,tint,tint)
    indices.push(0,1+(i+1)%shape.length,i+1)
  })
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setIndex(indices);geometry.computeVertexNormals()
  const model=[geometry,new T.MeshLambertMaterial({vertexColors:true})] as const
  const shades=[0xc75c20,0xffbb39,0xba4321,0x965328,0xdf9021,0xb3903c].map(c=>new T.Color(c))
  function scatter(batch:Batch,start:number){
    const r=random(4137+start)
    for(let i=0;i<32;i++){
      const side=r()<.5?-1:1,center=start+1.6+r()*92.8,offset=4.5+r()*.62
      for(let j=0;j<12;j++){
        const s=center+(r()-.5)*3,d=j<2?1.85+r()*2.38:offset+(r()-.5)*.8
        const size=.47+r()*.67,f=frame(s)
        const gravel=d>edge
        // Match the fall from the asphalt lip to the gravel shoulder.
        const height=(gravel?-.13*(d-edge):0)+(Math.abs(d-4.32)<.18?.018:.007)+r()*.005
        const yaw=(gravel?side*Math.PI/2+(r()-.5)*.58:r()*Math.PI*2)
        const slope=(gravel?.13*side*Math.sin(yaw):0)+f.grade*Math.cos(yaw)
        batch.put(model,point(s,d*side,height),[size,1,size],yaw-f.a,shades[Math.floor(r()*shades.length)],Math.atan(slope))
      }
    }
  }
  return {geometry,scatter}
}

export function localDetails(scene:T.Scene,m:Surfaces,enhanced=false){
  const r=random(414)
  const builds=enhanced?architecture():null
  const leaves=autumn&&enhanced?fallenLeaves():null
  const groups:{s:number,g:T.Group}[]=[]
  const cube=new T.BoxGeometry()
  const wood=[cube,new T.MeshStandardMaterial({color:0xab6841,map:m.bark})] as const
  const plain=[cube,new T.MeshStandardMaterial({color:0xffffff})] as const
  const panes=[cube,new T.MeshBasicMaterial({color:winter?0xffce81:0xe9ebdb})] as const
  const scatter=[new T.CircleGeometry(.083,5).rotateX(-Math.PI/2),new T.MeshLambertMaterial({side:T.DoubleSide})] as const
  // The far shore occludes the edge of the water even from earlier bends.
  // Keep the near bank below the road, including the uphill winter approach.
  const bank=frame(lakeAt),level=bank.y-(winter?31:16)
  const segments=96,water=new T.CircleGeometry(1,segments)
  const coords=water.getAttribute('position'),uv=water.getAttribute('uv')
  uv.setXY(0,36,56)
  const shore:number[]=[],tiles:number[]=[],indices:number[]=[],colors:number[]=[]
  const divisions=enhanced?4:1
  for(let i=0;i<=segments*divisions;i++){
    const a=2*Math.PI*(i/divisions)/segments,c=Math.cos(a),s=Math.sin(a)
    const radius=1+.035*Math.cos(7*a)+.027*Math.sin(13*a)
    const x=268*c*radius,z=424*s*radius
    // Mapping scene +Z to local -Y reverses winding. Keep the top face visible.
    if(i%divisions===0){
      const vertex=segments-i/divisions+1
      coords.setXYZ(vertex,x,-z,0);uv.setXY(vertex,36+x/8,56-z/8)
    }
    const ridge=T.MathUtils.smoothstep(c,-.9,-.15)
    const peak=13+7*Math.sin(11*a)+3*Math.sin(31*a)
    const relief=enhanced?noise(x*.031,z*.037):0
    const crest=peak*ridge*(.79+.67*relief)
    const rings=enhanced?[
      [.94,-6],[.978+.016*relief,.6],[1.006,1.3+relief],[1.03,1.9+crest*.22],
      [1.071,3.8+crest*.85],[1.117,4.7+crest],[1.21,6+crest*1.86],[1.34,4+crest*1.47],[1.55,-180]
    ]:[[.975,-5],[1.015,2],[1.08,4+peak*ridge],[1.22,7+peak*ridge*2],[1.55,-180]]
    for(const [k,h] of rings){
      shore.push(x*k,h,z*k)
      if(enhanced){
        const dry=T.MathUtils.smoothstep(h,.5,5)
        const tint=(.77+noise(x*k*.084,z*k*.084)*.32)*(.64+.36*dry)
        colors.push(tint,tint,tint)
        tiles.push(i*.83,k*46)
      }else tiles.push(i*.97,k*20)
      const j=shore.length/3-1,n=rings.length
      if(i>0&&k!==rings[0][0])indices.push(j-n-1,j-1,j,j-n-1,j,j-n)
    }
  }
  const land=new T.BufferGeometry()
  land.setAttribute('position',new T.Float32BufferAttribute(shore,3))
  land.setAttribute('uv',new T.Float32BufferAttribute(tiles,2))
  if(enhanced)land.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  land.setIndex(indices);land.computeVertexNormals()
  const rim:T.Mesh=new T.Mesh(land,new T.MeshStandardMaterial({
    color:winter?0xdbe7f6:0x9b865f,map:winter?null:m.rock,side:T.DoubleSide,vertexColors:enhanced
  }))
  const lake:T.Mesh=new T.Mesh(water,new T.MeshStandardMaterial({
    color:winter?0x9fc8e3:0x276d7f,metalness:winter?.07:.18,roughness:winter?.52:.37,
    normalMap:m.normal,normalScale:new T.Vector2(.27,.27)
  }))
  lake.name='seasonal-lake'
  lake.rotation.x=-Math.PI/2
  lake.position.set(bank.x+254,level,bank.z)
  rim.position.copy(lake.position);scene.add(lake,rim)
  for(const s of villages){
    const g=new T.Group(),batch=new Batch()
    for(let j=-3;j<=3;j++){
      const q=s+j*23,d=-14-r()*5,yaw=-frame(q).a,facade=Math.floor(r()*4)
      if(builds){builds.cabin(batch,q,d);continue}
      const put=(x:number,y:number,z:number,w:number,h:number,b:number,color:number,lit=false)=>{
        const p:XYZ=point(q,d+x,y)
        p[0]+=Math.sin(yaw)*z;p[2]+=Math.cos(yaw)*z
        batch.put(lit?panes:plain,p,[w,h,b],yaw,new T.Color(color))
      }
      put(0,.4,0,7,5.8,10,[0xb4784e,0xe4cda1,0x965139,0xe6b984][facade])
      for(let k=0;k<8;k++)put(0,3.37+k*.26,0,7.88-k*.95,.31,10.64,winter?0xe4edf7:0x6a2c20)
      put(-1.5,4.87,2,1.08,2.1,1.14,0x69402f)
      for(const z of [-3.34,0,3.34]){
        put(3.55,1.65,z,.2,1.47,1.64,0x402e23)
        put(3.67,1.65,z,.12,1.28,1.37,0xffffff,true)
        put(3.75,1.65,z,.09,1.32,.08,0x453731)
      }
      for(const k of [-1,1])put(0,1.63,5.04*k,1.66,1.36,.1,0xffffff,true)
      for(let k=-4;k<=4;k++)put(5,.54,k*1.72,.14,1.25,.14,0x74452e)
      put(5,.82,0,.14,.12,14,0x865039)
    }
    batch.build(g);scene.add(g);groups.push({g,s})
  }
  for(const [lo,hi] of bridges){
    const g=new T.Group(),batch=new Batch()
    if(builds)builds.bridge(batch,lo,hi)
    else for(let i=0;i<(hi-lo)*2;i++){
      const s=lo+i*.5+.25,f=frame(s)
      batch.put(wood,point(s,0,-.071),[11.53,.174,.484],-f.a,new T.Color().setScalar(.85+r()*.7),Math.atan(f.grade))
      for(const k of [-1,1]){
        if(i%6===0)batch.put(wood,point(s,5.76*k,.3),[.22,1.94,.24],-f.a)
        if(i%2===0)batch.put(wood,point(s,5.76*k,1.12),[.23,.23,1.06],-f.a,undefined,Math.atan(f.grade))
      }
    }
    batch.build(g);scene.add(g);groups.push({g,s:lo})
  }
  return {
    lake,rim,leafGeometry:leaves?.geometry,
    update(s:number){for(const o of groups)o.g.visible=Math.abs(o.s-s)<690},
    scatter(batch:Batch,start:number){
      if(!autumn)return
      if(leaves)return leaves.scatter(batch,start)
      for(let i=0;i<380;i++){
        const s=start+r()*96,d=(r()<.5?1:-1)*(4.57-r()**4*2.7)
        batch.put(scatter,point(s,d,.015),[.5+r(),1,.45+r()*.36],r()*6,
          new T.Color([0xbc5a12,0xffbc28,0xb42e13][i%3]),Math.atan(frame(s).grade))
      }
    }
  }
}
