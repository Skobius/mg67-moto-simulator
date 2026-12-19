import * as T from 'three'
import {Surface,canvasMap,random} from '../graphics.ts'
import type {SharedSurfaces} from '../materials.ts'
import {daylight} from './city.ts'
import {bend,hole} from './distance.ts'
import {saloon,driveCar} from '../fleet.ts'
import type {loadFir} from '../fir.ts'
import {masonry} from './avenue.ts'
import {shadows} from './transport.ts'
import {herbs,shrubs} from '../vegetation.ts'
import {Batch} from '../world.ts'

export function country(scene:T.Scene,m:SharedSurfaces,exit:boolean,near:Awaited<ReturnType<typeof loadFir>>){
  const sun=daylight(scene,m),rnd=random(904)
  const surface=(geo:T.BufferGeometry,mat:T.Material)=>{
    const mesh=new T.Mesh(geo,mat)
    mesh.receiveShadow=true;scene.add(mesh);return mesh
  }
  const asphalt=new T.MeshStandardMaterial({map:m.asphalt,normalMap:m.normal,roughnessMap:m.rough,
    normalScale:new T.Vector2(.47,.47),roughness:.89,color:0xa6a7af})
  const stripe=masonry(m.asphalt,'paint')
  function strip(x:number,width:number,y:number,mat:T.Material,from=120,to=-120){
    const road=new Surface()
    for(let z=from;z>=to;z--){
      for(const k of [-1,1]){
        const u=x+k*width/2
        road.vertex([bend(z)+u,y,z],u/5,z/5)
      }
    }
    surface(road.grid(2),mat)
  }
  strip(0,8.52,0,asphalt)
  strip(0,10.44,-.014,new T.MeshStandardMaterial({map:m.gravel}))
  for(let i=-14;i<=14;i++)strip(0,.14,.012,stripe,i*8+2,i*8-2)
  const meadow=new T.MeshStandardMaterial({map:m.ground,vertexColors:true,side:T.DoubleSide})
  const trees=new T.Group();scene.add(trees)
  const instances=new Map<T.BufferGeometry,{mat:T.Material,matrices:T.Matrix4[],colors:T.Color[]}>()
  const forest=new Batch(),far=near.far,bush=shrubs(),grass=herbs()
  const box=new T.BoxGeometry(),leaf=new T.MeshStandardMaterial({roughness:.87})
  const dummy=new T.Object3D()
  function place(g:T.BufferGeometry,x:number,y:number,z:number,w:number,h:number,d:number,color:number,rot=0){
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.y=rot;dummy.updateMatrix()
    if(!instances.has(g))instances.set(g,{mat:leaf,matrices:[],colors:[]})
    const a=instances.get(g)!
    a.matrices.push(dummy.matrix.clone());a.colors.push(new T.Color(color).multiplyScalar(.78+rnd()*.36))
  }
  const height=(x:number,z:number)=>exit&&Math.abs(z)<5?-.04:-.04+Math.max(0,x-6)*(.11+.07*Math.sin(z*.104)+.042*Math.cos(x*.17+z*.075))
  for(const k of [-1,1]){
    if(exit&&k<0){strip(-4,.135,.01,stripe,120,4);strip(-4,.135,.01,stripe,-4,-120)}else strip(k*4,.135,.01,stripe)
    const land=new Surface()
    for(let z=120;z>=-120;z-=2){
      for(let j=0;j<=32;j++){
        const d=5.1+j*2
        land.vertex([bend(z)+k*d,height(d,z),z],d/5,z/5,new T.Color(0xb6b779).multiplyScalar(1+rnd()))
      }
    }
    surface(land.grid(33),meadow)
    for(let i=0;i<298;i++){
      const z=119-rnd()*238,d=7+rnd()**1.45*41,x=bend(z)+k*d,y=height(d,z)
      if(exit&&k<0&&Math.abs(z)<6)continue
      const h=5+rnd()*11
      const tint=new T.Color(0xe4f7dc).multiplyScalar(.69+rnd()*.65),yaw=rnd()*6.28
      if(d<12)forest.put(near.stem,[x,y,z],[h,h,h],yaw)
      forest.put(d<12?near.crowns[i%3]:far[i%3],[x,y,z],[h,h,h],yaw,tint)
    }
    for(let i=0;i<1800;i++){
      const z=119-rnd()*238,d=5.19+rnd()**2*5.1,x=bend(z)+k*d
      if(exit&&k<0&&Math.abs(z)<5)continue
      const shrub=d>6.2&&i%5===0,h=shrub?.65+rnd()*1.55:.21+rnd()*.44
      forest.put(shrub?bush:grass,[x,height(d,z),z],[h,h,h],rnd()*3)
    }
    for(let z=-110;z<=110;z+=10){
      if(exit&&k<0&&z===0)continue
      const x=bend(z)+k*4.89
      place(box,x,.42,z,.139,.88,.153,0xebece1)
      place(box,x,.68,z,.144,.186,.158,0x22262c)
      place(box,x,.687,z+.086,.099,.085,.014,k===1?0xf24118:0xffffff)
    }
  }
  forest.build(trees)
  for(const [g,a] of instances){
    const mesh=new T.InstancedMesh(g,a.mat,a.matrices.length)
    a.matrices.forEach((v,i)=>{mesh.setMatrixAt(i,v);mesh.setColorAt(i,a.colors[i])})
    mesh.castShadow=true;mesh.receiveShadow=true;trees.add(mesh)
  }
  // Continuous, layered ridges beyond the tree line. No cliff meshes in the road.
  const rock=new T.MeshStandardMaterial({map:m.gravel,vertexColors:true,side:T.DoubleSide})
  for(const band of [0,1]){
    const ridge=new Surface()
    for(let i=0;i<28;i++){
      const v=i/27
      for(let j=0;j<=140;j++){
        const x=(j-70)*2.65
        const h=26+band*14+Math.cos(x*.054+band*5)*8+Math.sin(x*.213+band)*2+Math.cos(x*.09)*3
        const y=-14+v*(h+8*Math.sin(v*Math.PI)+rnd()*2)
        const z=-90-45*v-38*band+Math.sin(x*.26+v*5)*2
        ridge.vertex([x,y,z],x*.078,y*.071,
          new T.Color(band?0xb5b7ba:0x657657).multiplyScalar(.73+v*.49))
      }
    }
    surface(ridge.grid(141),rock)
  }
  if(exit){
    const road=surface(new T.BoxGeometry(58,.04,7),asphalt)
    road.position.set(-33,-.011,0)
    for(const z of [-4,4]){
      const timber=new T.MeshStandardMaterial({color:0xa58868,map:m.bark})
      for(const y of [.24,.61])surface(new T.BoxGeometry(39,.117,.099),timber).position.set(-28,y,z)
      for(let i=0;i<16;i++)surface(new T.BoxGeometry(.145,.85,.132),timber).position.set(-8.5-i*2.6,.392,z+.08)
    }
    return sun
  }
  const patch=canvasMap(512,512,c=>{
    c.translate(256,256)
    for(let j=0;j<4;j++){
      c.beginPath()
      for(let i=0;i<52;i++){
        const a=i/52*Math.PI*2,r=198-j*13+rnd()*36
        c.lineTo(r*Math.cos(a),r*Math.sin(a))
      }
      c.closePath();c.fillStyle=['#98928a','#635950','#362e29','#191a1d'][j];c.fill()
    }
    for(let i=0;i<2900;i++){
      const a=rnd()*Math.PI*2,r=rnd()**.5*205
      c.fillStyle=r>167?'#cabdb482':r>154?'#615043aa':'#66625964'
      c.fillRect(Math.cos(a)*r,Math.sin(a)*r,1+rnd()*6,1+rnd()*4)
    }
    for(let i=0;i<430;i++){
      const a=rnd()*Math.PI*2,r=rnd()*226
      c.fillStyle=r>160?'#c3aea3':'#493e38'
      c.fillRect(Math.cos(a)*r,Math.sin(a)*r,rnd()*11,rnd()*9)
    }
  })
  const damage=surface(new T.PlaneGeometry(hole.rx*2.15,hole.rz*2.15),new T.MeshStandardMaterial({map:patch,alphaTest:.5}))
  damage.rotation.x=-Math.PI/2;damage.position.set(hole.x,.014,hole.z)
  const other=saloon(1);shadows()(other,3.54,6.42);scene.add(other)
  return (z:number,t:number)=>{
    const q=t*12-18
    other.position.set(bend(q)-2,0,q);other.rotation.y=Math.PI
    driveCar(other,q,0,false)
    sun(z)
  }
}
