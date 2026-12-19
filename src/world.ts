import {clipInstances} from './visibility.ts'
import type {loadFir} from './fir.ts'
import {meadow,vergePlants} from './meadow.ts'
import {alpine,autumn,winter,selected,bridges,lakeAt,village,villages} from './routes.ts'
import {maple,localDetails} from './seasons.ts'
import * as T from 'three'
import {Surface,canvasMap,grain,noise,random,type XYZ} from './graphics.ts'
import {landmarks} from './landmarks.ts'
import {bridge,rail,tunnel,edge,length,frame,point} from './route.ts'
import {pine,herbs,spruces,shrubs} from './vegetation.ts'
import {roadFinish,type Surfaces} from './materials.ts'
import {levels,type Quality} from './quality.ts'
import {clamp} from './ride.ts'

const tints=[0xa9d59e,0x92be86,0xd9cf8f,0x94b67e,0xc0c996]
type Model=readonly [T.BufferGeometry,T.Material]
const white=new T.Color()
const cube=new T.BoxGeometry()
function box(color:number,metalness=0):Model{
  return [cube,new T.MeshStandardMaterial({color,metalness,roughness:.48})]
}
export class Batch {
  private static readonly transform=new T.Object3D()
  private list=new Map<Model,{matrices:number[],colors:number[]}>()
  put(model:Model,p:XYZ,size:XYZ,yaw=0,color=white,tilt=0){
    // Only the matrix and tint reach the GPU. Do not retain a scene node
    // for every needle, leaf and pebble while building a section.
    const instance=Batch.transform
    instance.position.set(...p); instance.scale.set(...size)
    instance.rotation.set(tilt,yaw,0,'YXZ')
    instance.updateMatrix()
    if(!this.list.has(model))this.list.set(model,{matrices:[],colors:[]})
    const {matrices,colors}=this.list.get(model)!
    instance.matrix.toArray(matrices,matrices.length)
    color.toArray(colors,colors.length)
  }
  build(group:T.Group){
    for(const [[geometry,material],{matrices,colors}] of this.list){
      const mesh=new T.InstancedMesh(geometry,material,matrices.length/16)
      mesh.instanceMatrix.array.set(matrices)
      mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(colors),3)
      mesh.castShadow=mesh.receiveShadow=true
      group.add(mesh)
    }
  }
}

const distances=[5.65,6.1,6.7,7.5,9,11,14,18,23,29,38,53,70,95,132,180,240,310]
const lodge=(s:number)=>Math.abs(s-6170)<23||Math.abs(s-6040)<15
const onSpan=(s:number)=>alpine?s>=bridge[0]&&s<=bridge[1]:bridges.some(([a,b])=>s>=a&&s<=b)
const inBore=(s:number)=>alpine&&s>=tunnel[0]&&s<=tunnel[1]
// End the lake against two moraine ridges. Both terrain grids share the
// shoreline heights so the water plane terminates inside solid ground.
function moraine(s:number,d:number){
  const distance=Math.min(Math.abs(s-5270),Math.abs(s-6420))
  const height=1-T.MathUtils.smoothstep(distance,25,175+noise(d*.009,3)*105)
  return -235+height*(212+32*noise(s*.027,d*.015))
}
function terrainVertex(s:number,d:number,premium=false):XYZ {
  const f=frame(s),k=Math.abs(d)-5.65
  const p=clamp(k/26,0,1), blend=p*p*(3-2*p)
  const x=f.x+d*(f.rx*(1-blend)+blend),z=f.z+d*f.rz*(1-blend)
  const a=noise(s*.056,d*.09),b=noise(s*.013,d*.033)
  if(!alpine){
    const lake=T.MathUtils.smoothstep(510-Math.abs(s-lakeAt),0,180)
    const cut=bridges.reduce((n,[a,b])=>Math.max(n,clamp(Math.min(s-a,b-s)/14,0,1)),0)
    const villagePad=village(s)&&d<0&&k<23
    const rise=(winter?.62:.18)*(.39+1.05*b)
    let h=k*(d<0?rise:-.24-.24*b)+Math.min(1,k/5)*(a*2.7-1)
    if(premium){
      const hill=noise(s*.0047,d*.011)
      const spread=T.MathUtils.smoothstep(k,12,100)
      h=T.MathUtils.lerp(h,k*(d<0?(winter?.8:.33)*(.39+1.23*hill):-.29-.16*hill),spread*.9)
      h+=Math.min(k,4)*(.57*noise(s*.14,d*.31)-.28)
      if(winter&&k<4)h+=Math.min(1,k*2)*(.16+.48*a)*(1-k/4)
    }
    if(premium&&d<0){
      const offset=Math.min(...villages.map(v=>Math.abs(v-s)))
      const pad=(1-T.MathUtils.smoothstep(offset,84,119))*(1-T.MathUtils.smoothstep(k,18,42))
      h*=1-.89*pad
      h-=T.MathUtils.smoothstep(k,120,305)*Math.max(0,h+95)
    }else if(villagePad)h*=.11
    if(d>0&&lake>0)h=T.MathUtils.lerp(h,-k*.96,lake)
    return [x,f.y+h-.13-cut*21,z]
  }
  const canyon=clamp(Math.min(s-bridge[0],bridge[1]-s)/48,0,1)
  let y=-.13+Math.min(k,1)*(.38*a-.24)
  const cliff=clamp(Math.max(Math.min(s-1080,2340-s),Math.min(s-4100,5160-s))/80,0,1)
  const detail=clamp((k-20)/85,0,1)
  const hill=b*(1-detail)+noise(s*.003,d*.008)*detail
  if(d<0){
    y+=k*(.23+hill*(.64+.3*cliff))+Math.min(1,k/4)*(a*3+noise(s*.4,d*.5)-1.4)
    y+=Math.min(k,10)*1.1*cliff
    if(inBore(s)&&k<1.6)y=-.13
  }else{
    y-=k*(.48+hill*.53)+Math.min(1,k/5)*(a*3-1.6)
  }
  y-=canyon*Math.max(0,125-1.1*k)*(1+.12*(noise(s*.044,d*.08)-.5))
  const clearance=clamp((36-Math.abs(s-rail))/22,0,1)
  y+=clearance*Math.min(0,6+Math.max(0,k-38)-y)
  return [x,d>35?Math.max(f.y+y,moraine(s,d)):f.y+y,z]
}

// Reuse a single 96 m section of terrain while placing its vegetation.
function terrainSection(start:number,premium:boolean){
  const grid=[-1,1].map(side=>Array.from({length:49},(_,row)=>
    distances.map(d=>terrainVertex(start+row*2,side*d,premium))))
  // Anchor foliage on the actual mesh triangles, including coarse outer rows.
  function ground(s:number,d:number):XYZ{
    const side=Math.sign(d),u=Math.abs(d)
    const j=Math.max(1,distances.findIndex(x=>x>=u))
    const a=distances[j-1],b=distances[j],t=Math.floor(s/2)*2
    const p=(u-a)/(b-a),q=(s-t)/2
    const rows=grid[Number(side>0)],i=(t-start)/2
    const near=rows[i][j-1],far=rows[i+1][j]
    const l=rows[i][j],r=rows[i+1][j-1]
    const result:XYZ=[0,0,0]
    for(let i=0;i<3;i++){
      result[i]=side<0
        ? near[i]*(1-Math.max(p,q))+far[i]*Math.min(p,q)+l[i]*Math.max(0,p-q)+r[i]*Math.max(0,q-p)
        : near[i]*Math.max(0,1-p-q)+far[i]*Math.max(0,p+q-1)+l[i]*Math.min(p,1-q)+r[i]*Math.min(q,1-p)
    }
    return result
  }
  return {grid,ground}
}

export function buildWorld(scene:T.Scene,valley:T.Material,m:Surfaces,stones?:Model[],fir?:Awaited<ReturnType<typeof loadFir>>,skyline?:T.Texture,
  grove?:Awaited<ReturnType<typeof loadGrove>>,snow?:Awaited<ReturnType<typeof loadSnow>>){
  const firstStatic=scene.children.length
  const r=random(selected.seed),trees=fir?.far??[0,1,2].map(i=>autumn?maple(i):pine(i,winter)),grass=herbs()
  const stone=m.rock,near=fir??(autumn?null:spruces(m.bark,winter)),bush=shrubs()
  const season=alpine?null:localDetails(scene,m,!!stones)
  const meadowModels=fir&&!winter?meadow():null
  const structures=season?.update??landmarks(scene,m.concrete,!!stones)
  const premium=!!stones
  const frostBank=snow?snowfield(m,snow):null
  if(snow&&fir&&stones&&season&&frostBank){
    for(const [,mat] of stones)accumulation(mat,snow)
    frost(fir.crowns[0][1],true);frost(fir.far[0][1],false);frost(bush[1],true)
    season.rim.material=frostBank.field
  }
  const road=roadFinish(m,premium)
  if(snow)road.color.setHex(0xb2b9c3)
  if(grove){
    road.color.setHex(0xc9c5be)
    grass[1].color.setRGB(1.38,.83,.5)
    meadowModels?.tuft[1].color.setRGB(1.46,.86,.54)
  }
  const boreRoad=road.clone()
  boreRoad.onBeforeCompile=road.onBeforeCompile
  boreRoad.customProgramCacheKey=road.customProgramCacheKey
  boreRoad.color.setHex(0x454954);boreRoad.emissive.setHex(0x100d0b)
  const rockMat=new T.MeshStandardMaterial({map:stone,normalMap:m.relief,normalScale:new T.Vector2(.62,.62),roughness:.92,color:0xd9eeff,emissive:0x151514})
  const boulder=new T.DodecahedronGeometry(1,1)
  const pos=boulder.getAttribute('position')
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const v=.67+.35*noise(x*2+y*3,z*3)+.09*noise(x*8+y*12,z*11)
    pos.setXYZ(i,x*v,y*v,z*v)
  }
  boulder.computeVertexNormals()
  const uv=boulder.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*3,uv.getY(i)*3)
  const rocks:{mesh:T.InstancedMesh,s:number}[]=[]
  const rock:Model=[boulder,rockMat]
  const chips:Model=[new T.IcosahedronGeometry(1,0),rockMat]
  const verge=new T.MeshLambertMaterial({map:winter?null:m.ground,side:T.DoubleSide,vertexColors:true})
  const cliffFace=new T.MeshStandardMaterial({map:stone,normalMap:m.relief,normalScale:new T.Vector2(.7,.7),
    color:0x9eb5d3,roughness:.98,side:T.DoubleSide})
  const gravel=new T.MeshStandardMaterial({map:m.gravel,color:0x9db0d0,bumpMap:m.gravel,bumpScale:.038,roughness:.89})
  if(winter){gravel.map=null;gravel.color.setHex(0xe7f4ff);rockMat.color.setHex(0xfafcff)}
  if(snow)accumulation(rockMat,snow)
  const paint=grain('road')
  const stripe=new T.MeshStandardMaterial({color:0xffffff,map:paint,roughness:.74,emissive:0x6a6b69})
  const yellow=new T.MeshStandardMaterial({color:0xffbc53,roughness:.78,emissive:0x4a2710})
  if(premium){
    for(const paintLine of [stripe,yellow]){
      paintLine.map=paint
      paintLine.roughnessMap=m.rough
      paintLine.roughness=.97
      paintLine.bumpMap=paint
      paintLine.bumpScale=.003
      paintLine.emissive.multiplyScalar(.62)
    }
  }
  const metal=new T.MeshStandardMaterial({color:0xbac0c4,roughness:.29,metalness:.76,side:T.DoubleSide})
  const steel=new T.MeshStandardMaterial({color:0x8c949d,roughness:.42,metalness:.72,side:T.DoubleSide,
    roughnessMap:m.rough,bumpMap:m.rough,bumpScale:.0018})
  const stud:Model=[new T.SphereGeometry(1,6,4),steel]
  const marker=box(0xece6d6),insert=box(0x171a20)
  const fixtures=new Map<T.InstancedMesh,number>()
  const scree=new T.MeshStandardMaterial({map:m.gravel,color:0x9ca5ae,bumpMap:m.gravel,bumpScale:.034,roughness:1})
  scree.onBeforeCompile=shader=>{
    shader.uniforms.aggregate={value:m.rock}
    shader.fragmentShader='uniform sampler2D aggregate;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 grit=texture2D(aggregate,vMapUv*1.53).rgb;
      vec3 sand=texture2D(map,vMapUv*.57).rgb;
      diffuseColor.rgb*=mix(grit,sand,.51)*(.49+grit.r*2.7);
    `)
  }
  const field=new T.MeshLambertMaterial({map:m.ground,side:T.DoubleSide,vertexColors:true})
  field.onBeforeCompile=shader=>{
    shader.uniforms.outcrop={value:m.rock}
    shader.fragmentShader='uniform sampler2D outcrop;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 chips=texture2D(outcrop,vMapUv*.57).rgb;
      vec3 soil=texture2D(map,vMapUv).rgb;
      vec3 patchwork=texture2D(map,vMapUv*.18).rgb;
      float bare=smoothstep(.034,.18,patchwork.r+.47*soil.g+.24*chips.r);
      diffuseColor.rgb*=mix(soil*vec3(.62,.85,.67),chips*vec3(.53,.63,.74),bare*.92);
    `)
  }
  if(grove)field.color.setRGB(1.14,1.04,.81)
  const post=box(0x92908a,.34), reflector=box(0xf45229), pole=box(0x4c4946)
  const signs:Model[]=[-1,1].map(side=>[new T.BoxGeometry(),new T.MeshStandardMaterial({map:canvasMap(128,128,c=>{
    c.fillStyle='#ffae13';c.fillRect(0,0,128,128)
    if(stones){
      c.strokeStyle='#151b1b';c.lineWidth=7;c.strokeRect(4,4,120,120)
      c.strokeStyle='#ffcd5c';c.lineWidth=2;c.strokeRect(9,9,110,110)
    }
    c.translate(64,64);c.scale(side,1)
    c.fillStyle='#161810';c.beginPath()
    for(const [x,y] of [[-54,-64],[7,-64],[55,0],[7,64],[-54,64],[-6,0]])c.lineTo(x,y)
    c.fill()
  })})])
  const dash:Model=[cube,yellow]
  const groups:{g:T.Group,s:number}[]=[]
  const foliage:{mesh:T.InstancedMesh,s:number,near:boolean,distant:boolean}[]=[]
  const slopes:{mesh:T.Mesh,s:number}[]=[]
  for(let start=-96;start<length+190;start+=96){
    const g=new T.Group(),batch=new Batch(),leaves=new Batch(),detail=new Batch(),proxy=new Batch()
    const {grid,ground}=terrainSection(start,premium)
    // All strips follow exactly the same integer stations as the route.
    const stations=Array.from({length:97},(_,i)=>frame(start+i))
    function onRoad(i:number,d:number,h=0):XYZ{
      const f=stations[i]
      return [f.x+f.rx*d,f.y+h,f.z+f.rz*d]
    }
    const mid=start+48,span=onSpan(mid),bore=inBore(mid)
    const forest=premium&&!alpine?autumn?mid<410||mid>1300&&mid<2180||mid>4800&&mid<5700:
      mid>1140&&mid<2340||mid>5220&&mid<6070:mid>2300&&mid<3240||mid>6500&&mid<7100
    const cliff=alpine&&(mid>1120&&mid<2300||mid>4140&&mid<5120)
    const open=premium&&!alpine?Math.abs(mid-lakeAt)<510||winter&&(mid<510||mid>6100):mid<670||mid>5280&&mid<6410||mid>7600
    const tree=trees[Math.floor(r()*trees.length)]
    groups.push({g,s:start});scene.add(g)
    function add(surf:Surface,n:number,mat:T.Material,cast=false){
      const mesh=new T.Mesh(surf.grid(n),mat)
      mesh.receiveShadow=true; mesh.castShadow=cast; g.add(mesh)
    }
    function strip(profile:number[][],mat:T.Material,tile=8,cast=false){
      const surf=new Surface()
      for(let i=0;i<=96;i++){
        profile.forEach(([d,h],j)=>surf.vertex(onRoad(i,d,h),j/(profile.length-1),(start+i)/tile))
      }
      add(surf,profile.length,mat,cast)
    }
    // Place tyre wear on fixed paths in each lane. Continue UVs and vertex
    // colours across the seam between consecutive streaming sections.
    const pavement=new Surface()
    for(let i=0;i<=96;i++){
      const s=start+i
      for(let j=0;j<=32;j++){
        const d=(j/16-1)*edge,x=Math.abs(d)
        const track=(Math.abs(x-2.27)-.86)/.31
        const wear=.89-.24*Math.exp(-track*track)+.29*Math.max(0,x-3.74)
        const tint=new T.Color(0xffffff).multiplyScalar(premium?
          (.88-.32*Math.exp(-track*track*.47)+.32*Math.max(0,x-3.68))*(.54+.62*noise(d*.75,s*.033)+.13*noise(d*2,s*.32)):
          wear*(.76+.4*noise(d*.74,s*.046)))
        pavement.vertex(onRoad(i,d),(d+edge)/3,s/3,tint)
      }
    }
    if(!span)season?.scatter(batch,start)
    add(pavement,33,bore?boreRoad:road)
    if(frostBank){
      for(const side of [-1,1]){
        const drift=new Surface()
        for(let i=0;i<=96;i++){
          const s=start+i
          const bank=noise(s*.18,side+5),height=.14+.36*bank+.12*noise(s*.72,side)
          for(let j=0;j<=5;j++){
            const t=side<0?1-j/5:j/5
            const ridge=Math.max(0,1-Math.abs(t-.66-.14*(bank-.5))*3.8)
            drift.vertex(onRoad(i,side*(edge+t),-.13*t+height*ridge),t/2,s/2,
              new T.Color().setScalar(t*1.35+.32*bank-.13))
          }
        }
        add(drift,6,frostBank.shoulder)
      }
    }else{
      strip([[-5.65,-.13],[-edge,0]],premium?scree:gravel,premium?1:2)
      strip([[edge,0],[5.65,-.13]],premium?scree:gravel,premium?1:2)
    }
    if(Math.abs(frame(mid).curve)<.003&&!bore){
      for(let j=0;j<96;j+=12){
        const s=start+j
        batch.put(dash,point(s,0,.013),[.112,.01,4.2],-frame(s).a,white,Math.atan(frame(s).grade))
      }
    }else strip([[-.055,.009],[.055,.009]],yellow)
    for(const side of [-1,1]){
      const x=side*4.32
      strip([[x-.082,.012],[x+.082,.012]],stripe)
      const slope=new Surface()
      const rows=grid[Number(side>0)]
      const columns=premium&&side>0?distances.indexOf(95)+1:distances.length
      for(let i=0;i<=96;i+=2){
        for(let col=0;col<columns;col++){
          const j=side<0?distances.length-1-col:col
          const d=distances[j],p=rows[i/2][j]
          const tone=tints[Math.floor(noise(i*.075+start*.075,d*.17)*5)]
          const color=new T.Color(tone).multiplyScalar(1.38)
          if(side<0&&d>6.1) color.lerp(new T.Color(0xc9d2ce),cliff?.88:.3)
          if(winter)color.setHex(0xd8ebff).multiplyScalar(.79+.23*noise(d*.33,i*.13))
          if(autumn)color.setHex(premium?0xe7d2a7:0xd3a16d)
          if(grove)color.multiplyScalar(.65+.83*noise((start+i)*.04,d*.26))
          slope.vertex(p,(d+.52*p[1])/3.7,(start+i)/3.7,color)
        }
      }
      const face=side<0&&(cliff||span&&!grove)
      const hillside=new T.Mesh(slope.grid(columns),frostBank?.field??(face?cliffFace:premium?field:verge))
      hillside.receiveShadow=true
      scene.add(hillside)
      slopes.push({mesh:hillside,s:start})
      if(span||bore||winter)continue
      if(premium&&meadowModels)vergePlants(ground,start,side,cliff,meadowModels,leaves.put.bind(leaves))
      for(let j=0;j<(premium?103:260);j++){
        const s=start+r()*96,d=side*(5.69+r()**2*4.5)
        const p=ground(s,d)
        const h=.36+r()*.56,angle=r()*6
        if(cliff&&side<0&&d< -6.18)continue
        p[1]-=h*.18
        leaves.put(grass,p,[h*.87,h,h*.87],angle)
      }
    }

    if(!alpine&&span){batch.build(g);continue}
    strip([[5.98,.54],[5.84,.58],[5.84,.62],[5.91,.7],[5.84,.78],[5.84,.82],[5.98,.86]],premium?steel:metal,8,true)
    for(let i=0;i<96;i+=3){
      const s=start+i,f=frame(s)
      batch.put(post,point(s,6,.29),[.16,1.23,.14],-f.a)
      if(premium){
        for(const y of [.6,.8])batch.put(stud,point(s,5.831,y),[.02,.024,.024],-f.a)
        if(!span&&!bore&&i%24===0){
          if(snow){
            batch.put(pole,point(s,-5.82,1.35),[.055,1.55,.055],-f.a)
            batch.put(reflector,point(s,-5.82,1.97),[.073,.32,.073],-f.a)
          }
          batch.put(marker,point(s,-5.82,.38),[.14,1.26,.15],-f.a)
          batch.put(insert,point(s,-5.82,.795),[.145,.27,.156],-f.a)
          batch.put(reflector,point(s,-5.82,.8),[.054,.155,.16],-f.a)
        }
      }
      if(i%6===0)batch.put(reflector,point(s,5.815,.71),[.048,.105,.21],-f.a)
      const direction=frame(s+1).curve
      if(!span&&!bore&&i%15===0&&Math.abs(direction)>.009){
        const d=direction<0?6.48:-6.16
        batch.put(pole,point(s,d,.85),[.07,2.4,.07],-f.a)
        batch.put(signs[Number(direction>0)],point(s,d,1.75),[.88,.88,.08],-f.a+Math.sign(d)*-.32)
      }
    }
    if(span||bore){batch.build(g);continue}
    if(premium){
      // On tight bends the outer terrain grid gradually straightens, so
      // nominal lateral distance alone can overestimate the clearance.
      const guide=Array.from({length:89},(_,i)=>frame(start-40+i*2))
      function outcrop(model:Model,p:XYZ,size:XYZ,yaw:number,tint:T.Color,tilt:number){
        let distance=Infinity
        for(const f of guide)distance=Math.min(distance,(f.x-p[0])**2+(f.z-p[2])**2)
        const [w,h,l]=size
        const radius=Math.hypot(w,l+h*Math.sin(tilt))
        const scale=Math.min(1,(Math.sqrt(distance)-5.86)/radius)
        if(scale>.48)batch.put(model,p,[w*scale,h,l*scale],yaw,tint,tilt)
      }
      const ledge=random(41298+start)
      const clusters=noise(start*.007,5)
      for(let j=0;j<(autumn?1:4+10*clusters);j++){
        const s=start+ledge()*95.97
        if(Math.abs(s-rail)<22||!alpine&&village(s))continue
        const w=(autumn?.54:1)*(2.2+ledge()*5.4),depth=w*(1.12+ledge()*1.08)
        const d=-(7.6+Math.hypot(w,depth)*1.21+ledge()**2*15)
        const p=ground(s,d)
        p[1]-=w*.52
        outcrop(stones[j%4===0?2:0],p,[w,w*(.52+.96*ledge()),depth],-frame(s).a+ledge()*3.2,
          new T.Color(0xcbd6f0).multiplyScalar(.55+ledge()*.37),.29*ledge())
      }
      // Pick groups on the actual terrain triangles. Preserve a clear
      // corridor at the gravel lip even for a rotated, long slab.
      const rand=random(10437+start)
      for(let j=0;j<(cliff?16:autumn?3+clusters*3:4+clusters*9);j++){
        const station=rand()*96
        if(!alpine&&village(start+station))continue
        const scale=(autumn?.57:1)*((cliff?1.85:.77)+rand()**2*(cliff?3.5:2.85))
        const yaw=rand()*.65-.32
        for(let part=0;part<3;part++){
          const s=start+clamp(station+(rand()-.5)*scale*3,0,95.98)
          const h=scale*(part===0?1:.13+.52*rand())
          const w=h*(.74+.64*rand()),depth=h*(.8+1.23*rand())
          const d=-(5.86+1.18*Math.hypot(w,depth)+rand()**2*2.7)
          const p=ground(s,d)
          p[1]-=h*.27
          outcrop(stones[part===0&&j%3||cliff?0:1+(part+j)%2],p,[w,h*(cliff?1.65:.58+rand()*.83),depth],
            -frame(s).a+yaw+rand()*6.28,new T.Color(0xe4e9f9).multiplyScalar(.65+rand()*.44),.37*rand()-.11)
        }
      }
    }else for(let j=0;j<(cliff?170:85);j++){
      const s=start+r()*96,sz=.22+r()**1.8*4.1
      const d=-5.73-r()*(cliff?1.4:5)-sz*1.33
      const p=ground(s,d);p[1]-=sz*(cliff?1.15:.8)
      batch.put(rock,p,[sz,sz*(.86+r()*.72),sz*1.18],r()*6,new T.Color(0xb7d2ef).multiplyScalar(.81+r()*.68),r()*.8)
    }
    const garden=random(start+8932)
    for(let i=0;(!winter||snow)&&i<(snow?16:40);i++){
      const s=start+garden()*96
      const d=-6.1-garden()**1.5*2.9
      if(premium&&cliff&&d< -6.53)continue
      const p=ground(s,d),sz=.36+garden()*.95
      p[1]-=sz*.22
      if(premium&&Math.abs(d)<6.65&&sz>.88)continue
      leaves.put(bush,p,[sz*1.35,sz*.94,sz],garden()*6,new T.Color(grove?[0xffb871,0xea7946,0xcac883][i%3]:0xc8d094))
    }
    for(let i=0;i<65;i++){
      const s=start+r()*96,d=(r()<.5?1:-1)*(6.43+r()*5),p=ground(s,d)
      const sz=.12+r()*(premium?.23:.58)
      if(premium&&cliff&&d<0)continue
      p[1]-=.12
      if(i%3||winter)batch.put(premium?chips:rock,p,[sz,.7*sz,sz],r()*6,new T.Color(0xa6a198))
      else leaves.put(bush,p,[sz*1.7,sz*1.6,sz*1.7],r()*6,new T.Color(0xe4eeba))
    }
    function plant(index:number,p:XYZ,h:number,angle:number,tint:T.Color,close:boolean,d:number){
      if(!alpine&&Math.abs(start-lakeAt)<470&&(premium?d>0:p[0]>frame(mid).x))return
      // Mix individuals within groves. Keep both LODs on one transform,
      // including low branches which could otherwise reach over the road.
      const stand=noise(p[0]*.046,p[2]*.039)
      if(grove&&stand+.32*Math.sin(angle)>.23){
        const cultivar=stand<.45?0:stand>.76?1:index
        const {stem,crown,far}=grove[cultivar]
        const spread=[.36,.51,.39][cultivar]
        const height=Math.min((Math.abs(d)-5.35)/spread,h*(.63+stand*.21))
        const size:XYZ=[height*(.84+.13*Math.cos(angle)),height,height*.94]
        const color=new T.Color(index===0&&stand<.57?0xb2d9b8:stand>.81?0xe6b3b0:0xf9fafa)
        color.multiplyScalar(.8+.29*Math.cos(3*angle)+.28*stand)
        if(close){
          detail.put(stem,p,size,angle)
          detail.put(crown,p,size,angle,color)
          proxy.put(far,p,size,angle,color)
        }else leaves.put(far,p,size,angle,color)
        return
      }
      const width=premium?h*(.69+.06*index+.19*stand):h
      const size:XYZ=[width,h,width]
      if(!near){leaves.put(trees[index],p,[h*.83,h,h*.83],angle,tint);return}
      if(close){
        detail.put(near.stem,p,size,angle)
        detail.put(near.crowns[index],p,size,angle,tint)
        proxy.put(trees[index],p,size,angle,tint)
      }else leaves.put(trees[index],p,size,angle,tint)
    }
    for(let j=0;j<(forest?365:open?132:225);j++){
      const s=start+r()*96,side=r()<.28?-1:1
      const d=side*(7.4+r()**1.42*141)
      const p=ground(s,d)
      const h=Math.min((Math.abs(d)-5.6)*4,7+r()*16)
      if(!alpine&&village(s)&&d<0&&d> -27)continue
      if(d>0&&lodge(s)&&d<40)continue
      if(d>0&&d<13&&s<45)continue
      if(Math.abs(s-rail)<14||d>0&&d<(open?38:14)&&noise(s/36,4)<.66)continue
      if(d>0&&noise(s*.021,d*.031)<.28)continue
      if(premium&&(d>94||d<0&&Math.abs(d)<20&&(cliff||noise(s*.045,6)<.32)||alpine&&d>0&&s>5270&&s<6420&&p[1]< -61))continue
      p[1]-=premium?Math.min(h*.078,1.15):Math.min(h*.26,3)
      plant(j%3,p,h,r()*6,new T.Color(0xe4f7e4).multiplyScalar(.59+r()*.84),Math.abs(d)<20,d)
    }
    // Forest high on the uphill side. Vary density by altitude.
    for(let i=0;i<(forest?215:135);i++){
      const s=start+r()*96,d=-11-92*r(),h=10+16*r()
      if(Math.abs(s-rail)<14||!alpine&&village(s)&&d> -27||premium&&cliff&&d> -25)continue
      const p=ground(s,d)
      p[1]-=h*(premium?.062:.24)
      const spin=r()*6,tint=new T.Color(0xcfd5bd).multiplyScalar(.55+r()*.54)
      if(premium)plant(i%3,p,h,spin,tint,Math.abs(d)<17,d)
      else leaves.put(tree,p,[h,h,h],spin,tint)
    }
    // Isolated trees above the guardrail cast moving bands of shade.
    for(let i=0;i<5;i++){
      const s=start+i*19+r()*15
      if(lodge(s)||(open&&s>60&&noise(s/28,8)<.68)||Math.abs(s-rail)<14||noise(s/90,22)<.24)continue
      const d=10+r()*2.5,h=18+r()*6,p=ground(s,d)
      p[1]-=1.2
      const rotation=r()*6
      if(s>14&&s<42)continue // Keep the sun in view at the start.
      plant(i%3,p,premium?Math.min((d-5.7)*4.5,h*1.04):h*1.16,rotation,white,true,d)
    }
    // Clusters on the outer bank break up sunlight on the pavement.
    const extra=random(91827+start)
    for(let i=0;i<8;i++){
      const s=start+extra()*96
      if(s>14&&s<42)continue
      if(lodge(s)||Math.abs(s-rail)<18||(alpine||!premium)&&s>5500&&s<6240||noise(s*.027,5)<.44)continue
      const d=9+extra()*4,p=ground(s,d),h=19+extra()*8
      p[1]-=1.2
      plant(i%3,p,premium?Math.min((d-5.7)*4.5,h):h,extra()*6,white,true,d)
    }
    batch.build(g)
    for(const mesh of g.children)if(mesh instanceof T.InstancedMesh&&(mesh.geometry===boulder||stones?.some(([geo])=>geo===mesh.geometry)))rocks.push({mesh,s:start})
    for(const layer of [leaves,detail,proxy]){
      const group=new T.Group()
      layer.build(group);g.add(group)
      for(const mesh of group.children)foliage.push({mesh:mesh as T.InstancedMesh,s:start,near:layer===detail,distant:layer===proxy})
    }
  }

  // Anchor tree belts to the very same rim vertices as the distant beach.
  // Leave the near shore open so the road and water remain unobstructed.
  const shoreline=new T.Group()
  if(season&&fir){
    const row=season.rim.geometry.getAttribute('position'),batch=new Batch(),rng=random(5587)
    for(let i=0;i<row.count;i++){
      const x=row.getX(i),z=row.getZ(i),y=row.getY(i)
      if(y<1.6||x< -113||noise(x*.019,z*.023)<.21||rng()<.34)continue
      const h=7+rng()*18,yaw=rng()*6
      const model=grove&&rng()<.59?grove[i%3].far:fir.far[i%3]
      batch.put(model,[x,y-h*.15,z],[h,h,h],yaw,new T.Color().setScalar(.55+rng()*.49))
    }
    batch.build(shoreline)
    shoreline.position.copy(season.rim.position)
    for(const tree of shoreline.children)tree.castShadow=false
    scene.add(shoreline)
  }

  // A continuous valley floor and opposite bank follow the road at a safe offset.
  for(let section=-80;section<length+310;section+=480){
    const bank=new Surface()
    // Keep fine sampling where the two moraine ridges meet the lake.
    const interval=premium&&(section+480<5000||section>6670)?16:8
    for(let s=section;s<=section+480;s+=interval){
      const f=frame(s)
      for(let i=0;i<84;i++){
        const d=(premium?77:152)+i*18,x=f.x+d
        const center=393+Math.sin(s/180)*63
        const k=Math.abs(d-center)
        const ridge=noise(s/189,d/152)*.39+noise(s/57,d/46)*.14+noise(s/19,d/18)*.045
        const basin=premium&&!alpine?0:T.MathUtils.smoothstep(s,5080,5530)*(1-T.MathUtils.smoothstep(s,6250,6600))
        const y=-200+Math.max(0,k-35-basin*179)*(.235+ridge)
        const elevation=d<center?Math.min(y,f.y-d*.48):stones?
          Math.min(y,-59+ridge*216+35*Math.sin(s*.01)):Math.min(y,6+ridge*315)
        const height=Math.max(elevation,premium&&!alpine?-235:moraine(s,d))-(premium?T.MathUtils.smoothstep(d,1260,1560)*146:0)
        bank.vertex([x,premium&&i<5?T.MathUtils.lerp(terrainVertex(s,d,premium)[1]-(i?0:14),height,i/5):height,f.z],premium?d:x/18,s/18)
      }
    }
    const farBank=new T.Mesh(bank.grid(84),valley)
    if(premium)farBank.renderOrder=5
    scene.add(farBank)
  }
  // The river lies below the level lake, hidden by the terminal ridges.
  const surface=new Surface()
  for(let s=-80;s<length+310;s+=10){
    const f=frame(s)
    for(const d of [195,1100])surface.vertex([f.x+d,-190,f.z],0,0)
  }
  const water=new T.Mesh(surface.grid(2),new T.ShaderMaterial({
    uniforms:{sky:{value:m.sky},ripples:{value:m.normal}},side:T.DoubleSide,
    vertexShader:`varying vec3 world;
      void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader:`varying vec3 world; uniform sampler2D sky,ripples;
      void main(){
        vec3 view=normalize(world-cameraPosition);
        vec2 rough=texture2D(ripples,world.xz*vec2(.021,.055)).xy-.5;
        vec3 d=reflect(view,normalize(vec3(rough.x*.085,1.,rough.y*.09)));
        float u=.59961+(atan(d.z,d.x)+1.1774)/6.283185;
        vec3 hdr=texture2D(sky,vec2(u,.483+asin(d.y)/3.14159)).rgb;
        vec3 env=pow(hdr/(hdr+vec3(2.4,2.7,3.)),vec3(.62));
        vec3 color=mix(vec3(.051,.221,.254),env,pow(1.-abs(view.y),3.)*.58);
        gl_FragColor=vec4(mix(color,vec3(.72,.74,.78),smoothstep(180.,1550.,length(world-cameraPosition))*.61),1.);
      }`
  }))
  const sunlight=new T.Vector3(.415,.174,-1).normalize()
  if(skyline){
    water.renderOrder=6
    water.material.defines={AUTUMN:Number(autumn)}
    water.material.uniforms.flow={value:0}
    water.material.uniforms.skyline={value:skyline}
    water.material.uniforms.sunlight={value:sunlight}
    water.material.uniforms.center={value:season?.lake.position??new T.Vector3()}
    water.material.uniforms.granite={value:m.rock}
    // At a fixed pose the water is still, including during photo export.
    // Lightweight reflection approximation, no second world render.
    water.material.fragmentShader=`
      varying vec3 world;
      uniform sampler2D sky,ripples,skyline,granite;
      uniform vec3 sunlight,center;
      uniform float flow;
      void main(){
        vec3 dir=normalize(world-cameraPosition);
        float distanceToEye=length(world-cameraPosition);
        vec2 st=world.xz;
        vec2 a=texture2D(ripples,st*vec2(.007,.027)+flow*vec2(.002,-.006)).rg-.5;
        vec2 b=texture2D(ripples,st.yx*vec2(.14,.08)+flow*vec2(.008,-.01)).rg-.5;
        float close=1.-smoothstep(45.,160.,distanceToEye);
        float ripple=close*sin(st.x*.83+sin(st.y*.74+flow*.51)+flow*.43)*sin(st.y*2.35+flow*.82);
        a*=.46+.54*close;
        b*=.25+.75*close;
        vec3 normal=normalize(vec3(a.x*.29+b.y*.12+ripple*.013,1.,a.y*.39+b.x*.24+ripple*.009));
        vec3 ray=reflect(dir,normal);
        float u=.59961+(atan(ray.z,ray.x)+1.1774)/6.283185;
        vec3 raw=texture2D(sky,vec2(u,.497+asin(ray.y)/3.14159)).rgb;
        vec3 env=pow(raw/(raw+vec3(2.4,2.7,3.)),vec3(.62));
        float glint=max(0.,dot(ray,sunlight));
        float bearing=atan(ray.x,-ray.z)/6.283185;
        float r=texture2D(skyline,vec2(bearing,.5)).r*.5;
        float delta=asin(ray.y)-r;
        vec3 rock=mix(vec3(.153,.222,.266),vec3(.39,.47,.52),smoothstep(-.072,-.009,delta));
        // Project the same summit profile, breaking it into scree and snow.
        vec2 face=vec2(149.*bearing,ray.y*21.);
        float slope=texture2D(granite,face).r;
        float snow=smoothstep(.103,.171,r+delta*.73+slope*.19);
        rock=mix(rock*(.78+slope*1.7),vec3(.75,.79,.84),snow*.83);
        float forest=1.-smoothstep(.032,.096,ray.y+.024*b.y-.011*sin(74.*bearing));
        #if AUTUMN
          // Intersect reflected rays with the elliptical opposite shore.
          vec2 pos=(st-center.xz)/vec2(268.,424.);
          vec2 stepRay=ray.xz/vec2(268.,424.);
          float along=dot(pos,stepRay),q=max(dot(stepRay,stepRay),1e-10);
          float t=(sqrt(max(0.,along*along-q*(dot(pos,pos)-1.)))-along)/q;
          vec2 bank=pos+t*stepRay;
          float angle=atan(bank.y,bank.x);
          float hill=13.+7.*sin(11.*angle)+3.*sin(31.*angle);
          float line=ray.y*t;
          forest=1.-smoothstep(6.,28.,line-hill*1.6-slope*27.);
          rock=mix(rock,mix(vec3(.111,.145,.105),vec3(.47,.282,.112),slope*2.6),forest);
        #else
          rock=mix(rock,vec3(.069,.145,.131)*(.81+slope*1.9),forest);
        #endif
        if(sunlight.y>.4)env=mix(vec3(.68,.81,.9),vec3(.24,.45,.72),max(ray.y,0.));
        vec3 reflected=mix(rock,env,smoothstep(-.009,.014,delta));
        float shallows=1.-smoothstep(74.,188.,distanceToEye+47.*a.x);
        vec3 base=mix(vec3(.036,.235,.292),vec3(.091,.413,.397),shallows);
        #if AUTUMN
          base=mix(vec3(.035,.209,.242),vec3(.093,.335,.291),shallows);
        #endif
        vec3 color=mix(base,reflected,.31+.59*pow(1.-abs(dir.y),3.));
        color+=vec3(1.,.74,.47)*(.52*pow(glint,390.)+1.6*pow(glint,4420.));
        gl_FragColor=vec4(mix(color,vec3(.62,.705,.78),smoothstep(320.,1800.,distanceToEye)*.69),1.);
      }`
  }
  if(season&&skyline){
    season.lake.material=snow?lakeIce(snow):water.material
    season.lake.renderOrder=6
  }
  scene.add(water)
  const lake=new Surface()
  for(let s=5270;s<=6420;s+=10){
    const f=frame(s)
    for(const d of [31,1360])lake.vertex([f.x+d,-62,f.z],0,0)
  }
  if(alpine){
    const reservoir=new T.Mesh(lake.grid(2),water.material)
    reservoir.renderOrder=water.renderOrder
    scene.add(reservoir)
  }

  const gantries=new T.Group()
  for(const s of [0,length]){
    const f=frame(s),finish=s>0
    const banner=canvasMap(1024,128,c=>{
      c.fillStyle='#161921';c.fillRect(0,0,1024,128)
      c.fillStyle='#fff'
      for(let i=0;i<32;i++)for(let j=0;j<4;j++)if((i+j)%2===0&&(i<5||i>26))c.fillRect(i*32,j*32,32,32)
      c.font='italic 900 78px Arial';c.textAlign='center'
      c.fillText(finish?'Ф И Н И Ш':'С Т А Р Т',512,91)
    })
    const b=new Batch()
    if(finish)b.put([cube,new T.MeshBasicMaterial({map:banner})],point(s,0,5),[11.5,1.4,.24],-f.a)
    if(finish)for(const d of [-5.88,5.88])b.put(pole,point(s,d,2.15),[.32,6.12,.32],-f.a)
    const checks:Model[]=[[cube,pole[1]],[cube,stripe]]
    for(let j=0;j<24;j++)for(let i=0;i<2;i++)b.put(checks[(j+i)%2],point(s+i*.38+(finish?0:1.55),j*.38-4.37,.021),[.38,.009,.38],-f.a)
    b.build(gantries)
  }
  scene.add(gantries)
  // Hide small hardware and scree beyond the near LOD.
  if(premium)for(const {g,s} of groups)for(const child of g.children){
    if(child instanceof T.InstancedMesh&&(child.material===steel||child.material===marker[1]||child.material===insert[1]||child.geometry===chips[0]||child.geometry===season?.leafGeometry)){
      fixtures.set(child,s)
      child.castShadow=false
    }
  }
  // Only world meshes are stationary. Lights, moving traffic, rider and sky
  // are outside this range. Freeze local transforms and cache whole bounds
  // before the quality setting reduces the number of visible instances.
  for(const node of scene.children.slice(firstStatic)){
    node.updateMatrixWorld(true)
    node.traverse(obj=>{
      obj.matrixAutoUpdate=false
      obj.matrixWorldAutoUpdate=false
      if(obj instanceof T.InstancedMesh)obj.computeBoundingSphere()
    })
  }
  // Geometry is immutable. Repack only batches with hundreds of triangles
  // per instance, where per-instance clipping saves enough vertex work.
  const dense=new Map<T.InstancedMesh,ReturnType<typeof clipInstances>>()
  for(const {mesh} of rocks)dense.set(mesh,clipInstances(mesh))
  for(const {mesh,near} of foliage){
    // Wide autumn crowns overlap many road sections. Clip even the cheap
    // impostors and their shadows before submitting alpha-tested fragments.
    if(grove||near&&mesh.geometry.index!.count>=300||mesh.material===meadowModels?.tuft[1])
      dense.set(mesh,clipInstances(mesh))
  }
  const banks=scene.children.filter((o):o is T.Mesh=>o instanceof T.Mesh&&o.material===valley)
  for(const o of banks)o.geometry.computeBoundingBox()
  for(const {mesh} of slopes)mesh.geometry.computeBoundingBox()
  const frustum=new T.Frustum(),clip=new T.Matrix4()
  return (s:number,quality:Quality,photo=false,view?:T.Camera,sun?:T.DirectionalLight,elapsed=0)=>{
    if(skyline){
      water.material.uniforms.flow.value=elapsed
      if(sun)sunlight.set(.415,sun.position.y-sun.target.position.y>50?.93:.174,-1).normalize()
    }
    // Long strips have loose bounding spheres. Only tighten culling for
    // non-casters in single-camera passes. Mirrors need the rear bank too.
    if(view){
      view.updateMatrixWorld()
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse))
    }
    if(sun){
      sun.updateMatrixWorld()
      sun.target.updateMatrixWorld()
      sun.shadow.updateMatrices(sun)
    }
    const shadows=sun?.shadow.getFrustum()
    const primary=view?frustum:undefined
    for(const o of banks)o.visible=!view||frustum.intersectsBox(o.geometry.boundingBox!)
    const q=levels[quality]
    structures(s)
    if(season&&fir){
      // The unlit back of the basin would project above the horizon from
      // earlier bends. Lower it behind the valley before culling the lake.
      const distance=Math.abs(s-lakeAt)
      const drop=165*T.MathUtils.smoothstep(distance,670,1080)
      for(const node of [season.rim,season.lake,shoreline]){
        node.visible=distance<1080
        node.matrixWorld.elements[13]=node.position.y-drop
      }
    }
    const back=photo?525:35
    for(const [mesh,start] of fixtures)mesh.visible=start<s+q.detail
    for(const {mesh,s:start} of rocks){
      mesh.visible=start<s+q.detail*(stones?1.18:1.95)&&start+96>s-back
      if(mesh.visible)dense.get(mesh)!(primary,shadows,mesh.instanceMatrix.count)
    }
    const canopy=grove&&quality!=='High'&&!photo
    const treeRange=canopy?q.range*.76:q.range
    const nearRange=canopy?q.detail*.72:q.detail
    for(const {mesh,s:start,near,distant} of foliage){
      const range=start-s,close=range<nearRange
      const herb=mesh.material===meadowModels?.tuft[1]||mesh.material===meadowModels?.flowers[1]
      mesh.visible=range<(herb?Math.min(55,q.detail):mesh.material===grass[1]||mesh.material===bush[1]?nearRange:treeRange)&&range> -(photo?525:142)&&(!near||close)&&(!distant||!close)
      if(!mesh.visible)continue
      // Write the road, rock and opaque vehicle depths before alpha-tested
      // foliage. Near sections occlude more expensive foliage farther away.
      mesh.renderOrder=1+Math.max(0,Math.floor(range/96))*.1
      const density=canopy&&range>150?.72:1
      mesh.count=Math.ceil(mesh.instanceMatrix.count*q.trees*density)
      mesh.castShadow=range<(grove?36:58)&&mesh.material!==grass[1]&&!herb
      dense.get(mesh)?.(primary,mesh.castShadow?shadows:undefined,mesh.count)
    }
    for(const hill of slopes)hill.mesh.visible=hill.s+96>s-240&&hill.s<s+1370&&(!view||frustum.intersectsBox(hill.mesh.geometry.boundingBox!))
    for(const {g,s:start} of groups)g.visible=start+96>s-back&&start<s+Math.max(520,q.range)
  }
}
import type {loadGrove} from './grove.ts'
import type {loadSnow} from './materials.ts'
import {accumulation,frost,snowfield,lakeIce} from './snow.ts'
