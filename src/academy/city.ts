import * as T from 'three'
import {canvasMap,random,type XYZ} from '../graphics.ts'
import type {SharedSurfaces} from '../materials.ts'
import {avenue,pavement,masonry,streetKit,type Grove} from './avenue.ts'
import {blocks} from './blocks.ts'
import {parkedModel} from '../fleet.ts'
import {shadows} from './transport.ts'
import {rails} from './situations.ts'
import {lesson} from './scenario.ts'
import {levels,quality} from '../quality.ts'

const pi=Math.PI
const solid=(color:number)=>new T.MeshStandardMaterial({color})
export function daylight(scene:T.Scene,m:SharedSurfaces,wet=false){
  scene.background=new T.Color(0x9ecfff)
  scene.fog=new T.FogExp2(wet?0x9ca9b5:0xb5c4d2,wet?.0081:.0062)
  scene.environment=m.sky
  scene.environmentIntensity=wet?.37:.43
  scene.environmentRotation.y=1.804
  const sun=new T.DirectionalLight(wet?0xd4e1f3:0xffe6c6,wet?1.55:4.05)
  sun.castShadow=true
  const resolution=levels[quality()].shadow
  sun.shadow.mapSize.set(resolution,resolution)
  Object.assign(sun.shadow.camera,{left:-37,right:37,top:37,bottom:-37,near:1,far:170})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.021;sun.shadow.bias=-.00015;sun.shadow.radius=2
  scene.add(sun,sun.target,new T.HemisphereLight(0xc8dfff,0xffdac0,1.08))
  const sky=new T.Mesh(new T.SphereGeometry(195,32,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,vertexShader:`varying vec3 d;
    void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    uniforms:{panorama:{value:m.sky},cloud:{value:m.concrete},wet:{value:Number(wet)}},
    fragmentShader:`
      varying vec3 d;
      uniform sampler2D panorama,cloud;
      uniform float wet;
      void main(){
        vec3 eye=normalize(d);
        vec2 st=eye.xz/(max(.0,eye.y)+.07)*vec2(.13,.092);
        float veil=texture2D(cloud,st).g;
        float vapor=sin(st.x*14.+sin(st.y*13.))*.075+sin(st.y*20.+st.x*4.)*.041;
        veil=clamp(veil*.82+texture2D(cloud,st*3.).r*.35+vapor+.11,0.,1.);
        vec2 uv=vec2(.59+atan(eye.z,eye.x)/6.283185,.5+asin(eye.y)/3.14159);
        vec3 env=texture2D(panorama,uv).rgb;
        vec3 cloudColor=vec3(.968,.928,.84)*(.87+.22*veil);
        vec3 sky=mix(vec3(.77,.85,.92),vec3(.18,.445,.74),1.-exp(-max(eye.y,0.)*4.2));
        sky=mix(sky,cloudColor,smoothstep(.32,.68,veil+env.r*.11)*.87);
        sky=mix(sky,vec3(.53,.61,.7)*(.92+veil*.43),wet*.88);
        vec3 sun=normalize(vec3(-.72,.91,-1.));
        gl_FragColor=vec4(sky+vec3(.36,.26,.18)*pow(max(0.,dot(eye,sun)),17.),1.);
      }`
  }))
  sky.renderOrder=9
  scene.add(sky)
  return (z:number)=>{
    const centre=Math.max(0,z-14)
    sun.target.position.set(0,0,centre);sun.position.set(-32,53,centre-62)
  }
}
export function city(scene:T.Scene,m:SharedSurfaces,parking:boolean,id:string,grove:Grove){
  const light=daylight(scene,m,id==='004')
  const moveBlocks=blocks(scene,m,id)
  const planting=avenue(scene,grove)
  streetKit(scene,m)
  const rand=random(427+Number(id)*53),shade=shadows(),length=lesson.city.halfLength
  const batches=new Map<T.Material,T.Matrix4[]>()
  const dummy=new T.Object3D()
  function box(pos:XYZ,size:XYZ,mat:T.Material,rot=0,tilt=0){
    dummy.position.set(...pos);dummy.rotation.set(tilt,rot,0,'YXZ')
    dummy.scale.set(...size);dummy.updateMatrix()
    if(!batches.has(mat))batches.set(mat,[])
    batches.get(mat)!.push(dummy.matrix.clone())
  }
  const paint=masonry(m.asphalt,'paint'),trim=solid(0xe0d5bf),metal=solid(0x383e42),black=solid(0x15191e)
  const sidewalk=masonry(m.concrete,'pavers')
  const curb=masonry(m.gravel,'concrete')
  const asphalt=pavement(m,id==='004')
  if(id==='004'){
    scene.background=new T.Color(0x91a6b0)
    const steel=new T.MeshStandardMaterial({color:0xc9d2dc,metalness:.8,roughness:.17})
    for(const d of rails){
      for(const [w,h,mat] of [[.22,.013,black],[.116,.019,steel],[.027,.023,trim]] as const)
        box([0,h,d-2.2*.62],[21,.006,w],mat,-Math.atan(.62))
      for(const k of [-1,1])box([0,.021,d-2.2*.62+.112*k],[21,.007,.018],steel,-Math.atan(.62))
      if(d<0)box([0,5.55,d-2.2*.62],[22,.025,.025],metal,-Math.atan(.62))
    }
    for(const side of [-1,1])box([side*8.15,3,side*5.05-3.1],[.14,6,.14],metal)
  }
  const road=new T.PlaneGeometry(length*2,length*2)
  const uv=road.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*38,uv.getY(i)*38)
  const surface=new T.Mesh(road,asphalt)
  surface.rotation.x=-pi/2;surface.receiveShadow=true;scene.add(surface)
  const marking=(x:number,z:number,w:number,h:number,r=0)=>box([x,.005,z],[w,.009,h],paint,r)
  const lens=new T.MeshBasicMaterial({color:0x00ef85,toneMapped:false})
  const red=new T.MeshBasicMaterial({color:0xff3120,toneMapped:false})
  const sign=new T.MeshBasicMaterial({map:canvasMap(128,128,c=>{
    c.fillStyle='#d5f338';c.fillRect(0,0,128,128)
    c.fillStyle='#125da8';c.fillRect(10,10,108,108)
    c.beginPath();c.moveTo(64,17);c.lineTo(110,106);c.lineTo(18,106);c.fillStyle='white';c.fill()
    c.strokeStyle='#171822';c.lineWidth=7
    c.beginPath();c.arc(65,51,3,0,pi*2);c.moveTo(65,58);c.lineTo(61,77);c.lineTo(48,94)
    c.moveTo(60,73);c.lineTo(81,93);c.moveTo(50,72);c.lineTo(64,61);c.lineTo(78,73);c.stroke()
  })})
  const stopLens=new T.MeshBasicMaterial({color:0x341e20})
  const amber=new T.MeshBasicMaterial({color:0x332711})
  function signal(x:number,y:number,z:number,k:number,cross=false){
    box([x,y,z],cross?[.28,1.45,.53]:[.53,1.45,.28],black)
    {
      box([x,y,z],cross?[.14,1.56,.64]:[.64,1.56,.14],metal)
      for(let i=-1;i<=1;i++){
        const d=.235*k
        box([x+(cross?d:0),y+i*.44+.19,z+(cross?0:d)],cross?[.31,.035,.43]:[.43,.035,.31],black)
      }
    }
    for(let i=-1;i<=1;i++){
      const light=new T.Mesh(new T.CylinderGeometry(.171,.171,.12,24),cross?i===1?red:metal:i===-1?lens:i===1?stopLens:amber)
      light.position.set(x+(cross?.17*k:0),y+i*.44,z+(cross?0:.17*k))
      if(cross)light.rotation.z=pi/2
      else light.rotation.x=pi/2
      scene.add(light)
    }
  }
  const blue=new T.MeshBasicMaterial({map:canvasMap(128,128,c=>{
    c.fillStyle='#175c9e';c.fillRect(0,0,128,128)
    c.fillStyle='white';c.font='bold 110px Arial';c.fillText('P',26,105)
  })})
  const lit=new T.MeshBasicMaterial({color:0xffe6b5})
  const fleet=[0,1,2].map(parkedModel)
  const parkingSpots=fleet.map(()=>[] as T.Matrix4[])
  for(const body of fleet)shade(body,3.52,6.45)
  function park(model:number,x:number,y:number,z:number){
    const transform=new T.Matrix4().makeRotationY(x<0?pi:0)
    parkingSpots[model].push(transform.setPosition(x,y,z))
  }
  function tree(x:number,z:number){
      planting.tree(x,z)
      box([x,.164,z],[1.22,.037,1.37],metal)
      for(let j=-4;j<=4;j++)box([x+j*.125,.187,z],[.049,.015,1.26],black)
  }
  function crossing(k:number){
    for(const d of [-1,1]){
      marking(.095*d,59*k,.095,96)
      marking(59*k,.095*d,96,.095)
    }
    for(let i=0;i<16;i++){
      marking(3.5*k,(16+i*6)*k,.13,2.9)
      marking((16+i*6)*k,3.5*k,2.9,.13)
      marking((16+i*6)*k,-3.5*k,2.9,.13)
      marking(-3.5*k,(16+i*6)*k,.13,2.9)
      if(i>=8)continue
      marking((.44+i*.87)*k,8.35,.49,2.25)
      marking((.44+i*.87)*k,-8.35,.49,2.25)
      marking(8.35,(.44+i*.87)*k,2.25,.49)
      marking(-8.35,(.44+i*.87)*k,2.25,.49)
    }
    // One half of each crossing per side, two lanes each way.
    marking(3.5*k,10.45*k,6.88,.33)
    marking(10.45*k,-3.5*k,.33,6.88)
    marking(7*k,59*k,.12,96)
    for(const z of [25,49,73]){
      marking(5.25*k,z*k,.2,3.9)
      for(const d of [-1,1])marking((5.25+d*.32)*k,(z-1.31)*k,.22,1.55,d*.46)
      marking(1.75*k,(z+.5)*k,.2,2.9)
      marking(1.36*k,(z-1)*k,.97,.2)
      for(const d of [-1,1])marking(1.22*k,(z-1+d*.33)*k,.22,1.12,d*.93)
    }
    const x=k*7.52,z=k*9.92
    box([x,3.31,z],[.15,6.62,.15],metal)
    box([k*5.7,6.47,z],[3.75,.13,.13],metal)
    signal(k*4.12,5.83,z,k);signal(x,3.65,z+.19*k,k)
    box([x,2.36,z+.13*k],[.88,.88,.08],sign)
    box([z,2.3,-x],[.13,4.6,.13],metal)
    signal(z+.16*k,3.71,-x,k,true)
  }
  for(const k of [-1,1]){
    if(!parking&&id!=='005'&&id!=='001'){
      const multi=['006','009','010'].includes(id)
      for(let j=-15;j<=15;j++){
        const z=7*j
        if(id!=='009'||j!==0){
          if(multi)marking(k*3.5,z,.126,3)
          if(multi||k>0)marking(multi?.102*k:0,z,.1,multi?7:3)
        }
        if(!multi){
          if(id==='008')marking(4.05*k,z,.11,2.1)
          if(id==='008'&&k<0&&j%3===0&&j!==0)park(1,k*5.39,0,z)
        }
      }
      if(id==='009'){
        for(let i=0;i<8;i++)marking((.44+i*.87)*k,0,.49,3.2)
        box([7.47*k,1.67,1.8*k],[.12,3.34,.12],metal)
        box([7.47*k,3.02,1.82*k],[.93,.93,.12],sign)
      }
      if(id==='008'&&k>0){
        for(const d of [-1,1]){
          box([12,.07,7*d],[10,.14,7],sidewalk)
        }
      }else{
        box([11*k,.069,0],[8,.14,21],sidewalk)
        if(id==='009'&&k>0){
          // The shelter stays behind the kerb, clear of the crossing and the walking path.
          const solidWood=solid(0x966347)
          const glass=new T.MeshStandardMaterial({color:0x9dcad3,transparent:true,opacity:.32,depthWrite:false,roughness:.14})
          box([9.34,2.77,6.1],[2.5,.15,5.6],black)
          box([8.1,2.74,6.1],[.08,.13,5.6],blue)
          box([10.3,1.51,6.1],[.045,2.36,5.16],glass)
          box([9.38,1.5,8.63],[1.84,2.37,.045],glass)
          for(const d of [-1,0,1]){
            box([10.24,1.45,6.1+2.55*d],[.09,2.62,.1],metal)
            box([9.69,.36,5.46+d],[.4,.42,.09],metal)
            box([9.51+d*.145,.6,5.46],[.13,.08,2.92],solidWood)
          }
          box([10.16,1.71,7.96],[.08,1.25,.78],trim)
          for(let j=0;j<9;j++)box([10.11,2.22-j*.12,7.96],[.024,j?.023:.13,.66],j?metal:blue)
          box([8.33,1.46,8.63],[.1,2.6,.1],metal)
        }else tree(10*k,5)
        tree(9*k,-5)
      }
    }else if(parking){
      for(let j=0;j<16;j++){
        const z=k*(j*6.8+3.4)
        marking(0,z,.138,3.8)
        marking(k*4.05,z,.093,1.56)
        marking(k*5.22,z,2.38,.074)
        if(j>0&&j<13&&(k<0||j>4)){
          park((j+(k>0?0:1))%3,k*5.22,0,j*6.8*k)
        }
        if(j<11&&j%3!==2){
          park((j+1)%3,k*5.22,0,-(j+1)*6.8*k)
        }
      }
      box([k*11.37,.073,0],[9.67,.147,21],sidewalk)
      box([k*6.66,.102,0],[.23,.21,20],curb)
      tree(9.52*k,-4);tree(9.52*k,6)
      const pole=k*6.97
      box([pole,1.84,16*k],[.089,3.68,.089],metal)
      box([pole,3.31,16*k],[.85,.85,.1],blue)
    }else crossing(k)
    for(const d of [-1,1]){
      box([k*11.87,.074,d*59],[9.36,.15,98],sidewalk)
      box([k*59,.075,d*11.8],[98,.15,9.3],sidewalk)
      box([k*8.6,.074,d*8.59],[2.84,.15,2.82],sidewalk)
      // Corner paving, drainage, posts at the approaches to the zebra.
      for(let j=0;j<3;j++){
        box([k*(8.1+j*.73),.52,d*9.78],[.104,.89,.104],metal)
        box([k*(8.1+j*.73),.83,d*9.78],[.11,.07,.11],trim)
      }
      for(let j=0;j<6;j++){
        box([6.73*k,.009,(11+j*16)*d],[.45,.016,.69],metal)
        for(let l=0;l<6;l++)box([6.73*k,.02,(10.74+j*16+l*.1)*d],[.36,.012,.057],black)
      }
      for(let j=0;j<49;j++){
        if(parking)box([6.876*k,.074,(11+j*2)*d],[.69,.15,2],sidewalk)
        box([(parking?6.66:7.24)*k,.102,(11+j*2)*d],[.24,.205,1.97],curb)
        box([(11+j*2)*k,.103,7.24*d],[1.97,.205,.24],curb)
      }
      for(let i=0;i<8;i++){
        const z=(14.5+12*i)*d
        tree(10.63*k,z)
        if(i<3&&(id==='005'||id==='001'))tree((16+i*12)*k,10.49*d)
        if(i%2===0){
          box([k*9.79,4.1,z+4],[.155,8.2,.155],metal)
          box([k*8.55,8.14,z+4],[2.65,.12,.12],metal)
          box([k*7.24,8.05,z+4],[1.12,.18,.41],black)
          box([k*7.24,7.956,z+4],[.88,.022,.28],lit)
          box([k*9.79,.57,z+4],[.29,1.14,.29],metal)
        }
        if(!parking&&i%3!==1&&!(id==='009'&&i===0&&d>0&&k>0)){
          box([8.55*k,.138,z],[2.63,.045,7.8],curb)
          park(Math.floor(rand()*3),k*8.59,.16,z)
        }
      }
    }
  }
  function batch(geometry:T.BufferGeometry,mat:T.Material,matrices:T.Matrix4[]){
    const mesh=new T.InstancedMesh(geometry,mat,matrices.length)
    matrices.forEach((v,i)=>mesh.setMatrixAt(i,v))
    mesh.castShadow=mat!==paint&&!mat.transparent;mesh.receiveShadow=true;scene.add(mesh)
  }
  // Keep the material batches from the original vehicles, including contact shadows.
  fleet.forEach((car,i)=>{
    car.updateMatrixWorld(true)
    car.traverse(part=>{
      if(!(part instanceof T.Mesh)||!parkingSpots[i].length)return
      batch(part.geometry,part.material,parkingSpots[i].map(m=>m.clone().multiply(part.matrixWorld)))
    })
  })
  for(const [mat,matrices] of batches)batch(new T.BoxGeometry(),mat,matrices)
  const moveTrees=planting.build()
  return (z:number,t:number)=>{
    light(z);moveBlocks(z);moveTrees(z)
    if(id==='005'){
      const go=t>=7.3
      stopLens.color.set(go?0x361d20:0xff2411)
      amber.color.set(!go&&t>6.36?0xffbe24:0x332711)
      lens.color.set(go?0x00ff91:0x133028)
    }
  }
}
