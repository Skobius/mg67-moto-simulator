import {alpine,autumn,winter,selected,bridges,lakeAt,village} from './routes.ts'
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
  list=new Map<Model,T.Object3D[]>()
  put(model:Model,p:XYZ,size:XYZ,yaw=0,color=white,tilt=0){
    const instance=new T.Object3D()
    instance.position.set(...p); instance.scale.set(...size)
    instance.rotation.set(tilt,yaw,0,'YXZ')
    instance.updateMatrix()
    instance.userData.color=color
    if(!this.list.has(model))this.list.set(model,[])
    this.list.get(model)!.push(instance)
  }
  build(group:T.Group){
    for(const [[geometry,material],items] of this.list){
      const mesh=new T.InstancedMesh(geometry,material,items.length)
      items.forEach((item,i)=>{
        mesh.setMatrixAt(i,item.matrix);mesh.setColorAt(i,item.userData.color)
      })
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
function terrainVertex(s:number,d:number):XYZ {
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
    if(villagePad)h*=.11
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
function terrainSection(start:number){
  const grid=[-1,1].map(side=>Array.from({length:49},(_,row)=>
    distances.map(d=>terrainVertex(start+row*2,side*d))))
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

export function buildWorld(scene:T.Scene,valley:T.Material,m:Surfaces){
  const r=random(selected.seed),trees=[0,1,2].map(i=>autumn?maple(i):pine(i,winter)),grass=herbs()
  const stone=m.rock,near=spruces(m.bark,winter),bush=shrubs()
  const season=alpine?null:localDetails(scene,m)
  const structures=season?.update??landmarks(scene,m.concrete)
  const road=roadFinish(m)
  const boreRoad=road.clone()
  boreRoad.onBeforeCompile=road.onBeforeCompile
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
  const verge=new T.MeshLambertMaterial({map:winter?null:m.ground,side:T.DoubleSide,vertexColors:true})
  const cliffFace=new T.MeshStandardMaterial({map:stone,normalMap:m.relief,normalScale:new T.Vector2(.7,.7),
    color:0x9eb5d3,roughness:.98,side:T.DoubleSide})
  const gravel=new T.MeshStandardMaterial({map:m.gravel,color:0x9db0d0,bumpMap:m.gravel,bumpScale:.038,roughness:.89})
  if(winter){gravel.map=null;gravel.color.setHex(0xe7f4ff);rockMat.color.setHex(0xfafcff)}
  const paint=grain('road')
  const stripe=new T.MeshStandardMaterial({color:0xffffff,map:paint,roughness:.74,emissive:0x6a6b69})
  const yellow=new T.MeshStandardMaterial({color:0xffbc53,roughness:.78,emissive:0x4a2710})
  const metal=new T.MeshStandardMaterial({color:0xbac0c4,roughness:.29,metalness:.76,side:T.DoubleSide})
  const post=box(0x92908a,.34), reflector=box(0xf45229), pole=box(0x4c4946)
  const signs:Model[]=[-1,1].map(side=>[new T.BoxGeometry(),new T.MeshStandardMaterial({map:canvasMap(128,128,c=>{
    c.fillStyle='#ffae13';c.fillRect(0,0,128,128)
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
    const {grid,ground}=terrainSection(start)
    const mid=start+48,span=onSpan(mid),bore=inBore(mid)
    const forest=mid>2300&&mid<3240||mid>6500&&mid<7100
    const cliff=alpine&&(mid>1120&&mid<2300||mid>4140&&mid<5120)
    const open=mid<670||mid>5280&&mid<6410||mid>7600
    const tree=trees[Math.floor(r()*trees.length)]
    groups.push({g,s:start});scene.add(g)
    function add(surf:Surface,n:number,mat:T.Material,cast=false){
      const mesh=new T.Mesh(surf.grid(n),mat)
      mesh.receiveShadow=true; mesh.castShadow=cast; g.add(mesh)
    }
    function strip(profile:number[][],mat:T.Material,tile=8,cast=false){
      const surf=new Surface()
      for(let i=0;i<=96;i++){
        const s=start+i
        profile.forEach(([d,h],j)=>surf.vertex(point(s,d,h),j/(profile.length-1),s/tile))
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
        const tint=new T.Color(0xffffff).multiplyScalar(wear*(.76+.4*noise(d*.74,s*.046)))
        pavement.vertex(point(s,d),(d+edge)/3,s/3,tint)
      }
    }
    if(!span)season?.scatter(batch,start)
    add(pavement,33,bore?boreRoad:road)
    strip([[-5.65,-.13],[-edge,0]],gravel,2)
    strip([[edge,0],[5.65,-.13]],gravel,2)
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
      for(let i=0;i<=96;i+=2){
        for(let col=0;col<distances.length;col++){
          const j=side<0?distances.length-1-col:col
          const d=distances[j],p=rows[i/2][j]
          const tone=tints[Math.floor(noise(i*.075+start*.075,d*.17)*5)]
          const color=new T.Color(tone).multiplyScalar(1.38)
          if(side<0&&d>6.1) color.lerp(new T.Color(0xc9d2ce),cliff?.88:.3)
          if(winter)color.setHex(0xd8ebff).multiplyScalar(.79+.23*noise(d*.33,i*.13))
          if(autumn)color.setHex(0xd3a16d)
          slope.vertex(p,(d+.52*p[1])/3.7,(start+i)/3.7,color)
        }
      }
      const hillside=new T.Mesh(slope.grid(distances.length),side<0&&(span||cliff)?cliffFace:verge)
      hillside.receiveShadow=true
      scene.add(hillside)
      slopes.push({mesh:hillside,s:start})
      if(span||bore||winter)continue
      for(let j=0;j<260;j++){
        const s=start+r()*96,d=side*(5.69+r()**2*4.5)
        const p=ground(s,d)
        const h=.36+r()*.56,angle=r()*6
        if(cliff&&side<0&&d< -6.18)continue
        p[1]-=h*.18
        leaves.put(grass,p,[h*.87,h,h*.87],angle)
      }
    }

    if(!alpine&&span){batch.build(g);continue}
    strip([[5.98,.54],[5.84,.58],[5.84,.62],[5.91,.7],[5.84,.78],[5.84,.82],[5.98,.86]],metal,8,true)
    for(let i=0;i<96;i+=3){
      const s=start+i,f=frame(s)
      batch.put(post,point(s,6,.29),[.16,1.23,.14],-f.a)
      if(i%6===0)batch.put(reflector,point(s,5.815,.71),[.048,.105,.21],-f.a)
      const direction=frame(s+1).curve
      if(!span&&!bore&&i%15===0&&Math.abs(direction)>.009){
        const d=direction<0?6.48:-6.16
        batch.put(pole,point(s,d,.85),[.07,2.4,.07],-f.a)
        batch.put(signs[Number(direction>0)],point(s,d,1.75),[.88,.88,.08],-f.a+Math.sign(d)*-.32)
      }
    }
    if(span||bore){batch.build(g);continue}
    for(let j=0;j<(cliff?170:85);j++){
      const s=start+r()*96,sz=.22+r()**1.8*4.1
      const d=-5.73-r()*(cliff?1.4:5)-sz*1.33
      const p=ground(s,d);p[1]-=sz*(cliff?1.15:.8)
      batch.put(rock,p,[sz,sz*(.86+r()*.72),sz*1.18],r()*6,new T.Color(0xb7d2ef).multiplyScalar(.81+r()*.68),r()*.8)
    }
    const garden=random(start+8932)
    for(let i=0;!winter&&i<40;i++){
      const s=start+garden()*96
      const d=-6.1-garden()**1.5*2.9
      const p=ground(s,d),sz=.36+garden()*.95
      p[1]-=sz*.22
      leaves.put(bush,p,[sz*1.35,sz*.94,sz],garden()*6,new T.Color(0xc8d094))
    }
    for(let i=0;i<65;i++){
      const s=start+r()*96,d=(r()<.5?1:-1)*(6.43+r()*5),p=ground(s,d)
      const sz=.12+r()*.58
      p[1]-=.12
      if(i%3||winter)batch.put(rock,p,[sz,.7*sz,sz],r()*6,new T.Color(0xa6a198))
      else leaves.put(bush,p,[sz*1.7,sz*1.6,sz*1.7],r()*6,new T.Color(0xe4eeba))
    }
    function spruce(index:number,p:XYZ,h:number,angle:number,tint:T.Color,close:boolean){
      const size:XYZ=[h,h,h]
      if(!alpine&&Math.abs(start-lakeAt)<470&&p[0]>frame(mid).x)return
      if(autumn){leaves.put(trees[index],p,[h*.83,h,h*.83],angle,tint);return}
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
      p[1]-=Math.min(h*.26,3)
      spruce(j%3,p,h,r()*6,new T.Color(0xe4f7e4).multiplyScalar(.59+r()*.84),Math.abs(d)<20)
    }
    // Forest high on the uphill side. Vary density by altitude.
    for(let i=0;i<(forest?215:135);i++){
      const s=start+r()*96,d=-11-92*r(),h=10+16*r()
      if(Math.abs(s-rail)<14||!alpine&&village(s)&&d> -27)continue
      const p=ground(s,d)
      p[1]-=h*.24
      leaves.put(tree,p,[h,h,h],r()*6,new T.Color(0xcfd5bd).multiplyScalar(.55+r()*.54))
    }
    // Isolated pines above the guardrail cast moving bands of shade.
    for(let i=0;i<5;i++){
      const s=start+i*19+r()*15
      if(lodge(s)||(open&&s>60&&noise(s/28,8)<.68)||Math.abs(s-rail)<14||noise(s/90,22)<.24)continue
      const d=10+r()*2.5,h=18+r()*6,p=ground(s,d)
      p[1]-=1.2
      const rotation=r()*6
      if(s>14&&s<42)continue // Keep the sun in view at the start.
      spruce(i%3,p,h*1.16,rotation,white,true)
    }
    // Clusters on the outer bank break up sunlight on the pavement.
    const extra=random(91827+start)
    for(let i=0;i<8;i++){
      const s=start+extra()*96
      if(s>14&&s<42)continue
      if(lodge(s)||Math.abs(s-rail)<18||s>5500&&s<6240||noise(s*.027,5)<.44)continue
      const d=9+extra()*4,p=ground(s,d),h=19+extra()*8
      p[1]-=1.2
      spruce(i%3,p,h,extra()*6,white,true)
    }
    batch.build(g)
    for(const mesh of g.children)if(mesh instanceof T.InstancedMesh&&mesh.geometry===boulder)rocks.push({mesh,s:start})
    for(const layer of [leaves,detail,proxy]){
      const group=new T.Group()
      layer.build(group);g.add(group)
      for(const mesh of group.children)foliage.push({mesh:mesh as T.InstancedMesh,s:start,near:layer===detail,distant:layer===proxy})
    }
  }

  // A continuous valley floor and opposite bank follow the road at a safe offset.
  for(let section=-80;section<length+310;section+=480){
    const bank=new Surface()
    for(let s=section;s<=section+480;s+=8){
      const f=frame(s)
      for(let i=0;i<84;i++){
        const d=152+i*18,x=f.x+d
        const center=393+Math.sin(s/180)*63
        const k=Math.abs(d-center)
        const ridge=noise(s/189,d/152)*.39+noise(s/57,d/46)*.14+noise(s/19,d/18)*.045
        const basin=T.MathUtils.smoothstep(s,5080,5530)*(1-T.MathUtils.smoothstep(s,6250,6600))
        const y=-200+Math.max(0,k-35-basin*179)*(.235+ridge)
        const elevation=d<center?Math.min(y,f.y-d*.48):Math.min(y,6+ridge*315)
        bank.vertex([x,Math.max(elevation,moraine(s,d)),f.z],x/18,s/18)
      }
    }
    scene.add(new T.Mesh(bank.grid(84),valley))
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
      void main(){world=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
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
  scene.add(water)
  const lake=new Surface()
  for(let s=5270;s<=6420;s+=10){
    const f=frame(s)
    for(const d of [31,1360])lake.vertex([f.x+d,-62,f.z],0,0)
  }
  if(alpine)scene.add(new T.Mesh(lake.grid(2),water.material))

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
  return (s:number,quality:Quality,photo=false)=>{
    const q=levels[quality]
    structures(s)
    for(const {mesh,s:start} of rocks)mesh.visible=start<s+q.detail*1.95
    for(const {mesh,s:start,near,distant} of foliage){
      const range=start-s,close=range<q.detail
      mesh.visible=range<(mesh.material===grass[1]||mesh.material===bush[1]?q.detail:q.range)&&range> -(photo?525:142)&&(!near||close)&&(!distant||!close)
      if(!mesh.visible)continue
      mesh.count=Math.ceil(mesh.instanceMatrix.count*q.trees)
      mesh.castShadow=range<58&&mesh.material!==grass[1]
    }
    for(const hill of slopes)hill.mesh.visible=hill.s+96>s-240&&hill.s<s+1370
    for(const {g,s:start} of groups)g.visible=start+96>s-(photo?525:35)&&start<s+Math.max(520,q.range)
  }
}
