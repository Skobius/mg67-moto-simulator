import * as T from 'three'
import {canvasMap,random,type XYZ} from '../graphics.ts'
import type {Surfaces} from '../materials.ts'
import {car} from '../vehicles.ts'
import {shadows} from './transport.ts'
import {rails} from './situations.ts'
import {lesson} from './scenario.ts'
import {levels,quality} from '../quality.ts'

const pi=Math.PI
const solid=(color:number)=>new T.MeshStandardMaterial({color})
function label(text:string,bg:string){
  return new T.MeshBasicMaterial({map:canvasMap(512,96,c=>{
    c.fillStyle=bg;c.fillRect(0,0,512,96)
    c.font='bold 54px Arial';c.fillStyle='#ffefd6';c.textAlign='center';c.fillText(text,256,66)
  })})
}
export function daylight(scene:T.Scene,m:Surfaces){
  scene.background=new T.Color(0x9ecfff)
  scene.fog=new T.FogExp2(0xb4cce1,.009)
  scene.environment=m.sky;scene.environmentIntensity=.38
  const sun=new T.DirectionalLight(0xffe6c1,4.2)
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
    fragmentShader:`varying vec3 d;
    void main(){
      vec3 v=normalize(d);
      vec3 col=mix(vec3(.85,.91,1.),vec3(.11,.41,.88),smoothstep(.0,.63,v.y));
      col+=vec3(1.,.88,.62)*pow(max(0.,dot(v,normalize(vec3(-.44, .68,-1.)))),12.)*.75;
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
  }))
  scene.add(sky)
  return (z:number)=>{
    const centre=Math.max(0,z-14)
    sun.target.position.set(0,0,centre);sun.position.set(-42,58,centre-48)
  }
}
export function city(scene:T.Scene,m:Surfaces,parking=false,id='001'){
  const light=daylight(scene,m)
  const rand=random(427+Number(id)*53),shade=shadows(),length=lesson.city.halfLength
  const batches=new Map<T.Material,T.Matrix4[]>()
  const dummy=new T.Object3D()
  function box(pos:XYZ,size:XYZ,mat:T.Material,rot=0,tilt=0){
    dummy.position.set(...pos);dummy.rotation.set(tilt,rot,0,'YXZ')
    dummy.scale.set(...size);dummy.updateMatrix()
    if(!batches.has(mat))batches.set(mat,[])
    batches.get(mat)!.push(dummy.matrix.clone())
  }
  const paint=solid(0xe4dfd1),trim=solid(0xe0d5bf),metal=solid(0x383e42),black=solid(0x15191e)
  const sidewalk=new T.MeshStandardMaterial({map:m.concrete,color:0xdbd6cf})
  const curb=solid(0x98958c)
  const asphalt=new T.MeshStandardMaterial({map:m.asphalt,normalMap:m.normal,normalScale:new T.Vector2(.62,.62),roughnessMap:m.rough,roughness:.83,color:0xadaeb7})
  if(id==='004'){
    asphalt.color.set(0x697280);asphalt.roughness=.24;asphalt.metalness=.29
    scene.background=new T.Color(0x91a6b0)
    const steel=new T.MeshStandardMaterial({color:0xc9d2dc,metalness:.8,roughness:.17})
    for(const d of rails){
      for(const [w,h,mat] of [[.22,.013,black],[.116,.019,steel],[.027,.023,trim]] as const)
        box([0,h,d-2.2*.62],[21,.006,w],mat,-Math.atan(.62))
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
  const fleet=[0,1,2].map(i=>car(i,true))
  const parkingSpots=fleet.map(()=>[] as T.Matrix4[])
  for(const body of fleet)shade(body,3.52,6.45)
  function park(model:number,x:number,y:number,z:number){
    const transform=new T.Matrix4().makeRotationY(x<0?pi:0)
    parkingSpots[model].push(transform.setPosition(x,y,z))
  }
  const walls=[0xc9b79e,0xadb5bc,0xc18667,0xdacdb8,0x8b999d].map(color=>new T.MeshStandardMaterial({color,map:m.concrete}))
  const panes=[0x304257,0x526576,0x435361,0x242c35].map(color=>new T.MeshStandardMaterial({color,roughness:.2,metalness:.6}))
  const fabric=[0x8d3b29,0x194743,0x303743].map(solid)
  const signs=[label('КОФЕ','#352820'),label('АПТЕКА','#195e51'),label('КНИГИ','#273245')]
  const trunk=new T.MeshStandardMaterial({map:m.bark})
  const leaves=canvasMap(256,256,c=>{
    for(let i=0;i<1700;i++){
      const a=rand()*6.28,r=rand()**.59*119
      c.fillStyle=['#a2af40','#557628','#6d912c','#3d6324','#acb951'][i%5]
      c.beginPath();c.ellipse(128+r*Math.cos(a),128+r*Math.sin(a),3+rand()*8,2+rand()*4,a,0,pi*2);c.fill()
    }
  })
  const foliage=new T.MeshStandardMaterial({map:leaves,alphaTest:.53,side:T.DoubleSide,roughness:.87})
  const crowns:T.Matrix4[]=[]
  function tree(x:number,z:number){
    const h=5+rand()*2.2
    box([x,2.38,z],[.32,4.76,.32],trunk,.53)
    for(let i=0;i<7;i++){
      const a=i*2.4,r=i===6?0:1.55
      const y=h+rand()+(i===6?1.66:0)
      const dx=Math.cos(a)*r,dz=Math.sin(a)*r
      box([x+dx*.5,(y+2.42)*.5,z+dz*.5],[.13,y-1.97,.13],trunk,pi/2-a,Math.atan(r/(y-2.42)))
      for(let j=0;j<5;j++){
        dummy.position.set(x+dx+rand()-.5,y+rand()-.5,z+dz+rand()-.5)
        dummy.rotation.set(rand()*2-1,j*1.25,rand()*3)
        dummy.scale.set(2.35+rand()*1.7,2.4+rand()*1.8,1);dummy.updateMatrix()
        crowns.push(dummy.matrix.clone())
      }
    }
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
          box([19,5.8,9*d],[10,11.6,10],walls[1])
          for(let j=0;j<3;j++)box([13.97,2+3.3*j,8*d],[.1,1.79,4.36],panes[1])
        }
      }else{
        box([11*k,.069,0],[8,.14,21],sidewalk)
        box([20*k,8,0],[12,16,28],walls[2])
        for(let j=-4;j<=4;j++)for(let l=0;l<5;l++)
          box([13.96*k,1.9+l*3,j*3],[.17,2,1.8],panes[l%4])
        tree(10*k,5);tree(9*k,-5)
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
      box([k*20,7.99,0],[12,16,28],walls[4])
      for(let j=-4;j<=4;j++){
        for(let l=0;l<4;l++){
          box([k*14,5+l*3,j*3],[.25,2.1,1.7],trim)
          box([k*13.85,5+l*3,j*3],[.13,1.89,1.52],panes[l])
        }
        box([k*13.92,1.92,j*3],[.3,3.2,2.85],panes[1])
      }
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
        if(i<3)tree((16+i*12)*k,10.49*d)
        if(i%2===0){
          box([k*9.79,4.1,z+4],[.155,8.2,.155],metal)
          box([k*8.55,8.14,z+4],[2.65,.12,.12],metal)
          box([k*7.24,8.05,z+4],[1.12,.18,.41],black)
          box([k*7.24,7.956,z+4],[.88,.022,.28],lit)
          box([k*9.79,.57,z+4],[.29,1.14,.29],metal)
        }
        if(!parking&&i%3!==1){
          box([8.55*k,.138,z],[2.63,.045,7.8],curb)
          park(Math.floor(rand()*3),k*8.59,.16,z)
        }
      }
      for(let i=0;i<5;i++){
        for(let j=0;j<12;j++)box([k*11.23,.154,d*(14+i*20+j*1.666)],[7.38,.008,.024],curb)
        const z=d*(24+20*i),h=4+Math.floor(rand()*4),wall=walls[Math.floor(rand()*walls.length)]
        const x=14.1+rand(),shop=Math.floor(rand()*3)
        box([k*(x+6),h*1.61,z],[12,h*3.22,19.94],wall)
        if(!i){
          const face=d*(Math.abs(z)-10)
          for(const y of [3.8,h*3.22-.33,h*3.22])box([k*(x+6),y,face],[12.35,.25,.72],trim)
          for(let col=0;col<4;col++){
            const xx=k*(x+1.6+col*2.9)
            box([xx,1.83,face],[2.55,3.36,.21],panes[3])
            box([xx,3.09,face-d*.47],[2.89,.16,1.14],fabric[shop])
            for(let j=1;j<h;j++){
              const y=j*3.16+2.26
              box([xx,y,face],[1.84,2.31,.24],trim)
              box([xx,y,face-d*.16],[1.61,2.11,.1],panes[(j+col)%4])
              box([xx,y,face-d*.23],[.08,2.17,.06],trim)
              box([xx,y-1.1,face-d*.23],[1.96,.14,.53],trim)
            }
          }
        }
        for(const y of [3.8,h*3.22-.33,h*3.22])box([k*x,y,z],[.77,.25,20],trim)
        box([k*(x+5),h*3.22+.73,z+1],[6,1.44,8],curb)
        for(let col=-3;col<=3;col++){
          const zz=z+col*2.74
          box([k*x,1.76,zz],[.16,3.14,2.47],panes[3])
          box([k*(x-.131),1.69,zz],[.058,3.02,.083],metal)
          box([k*(x-.131),2.52,zz],[.058,.07,2.48],metal)
          box([k*(x-.197),.372,zz],[.36,.41,2.7],curb)
          if(col%2===0)box([k*(x-.138),2.81,zz],[.024,.054,1.97],lit)
          box([k*(x-.54),3.05,zz],[1.27,.14,2.73],fabric[shop],0,.04)
          box([k*(x-1.1),2.92,zz],[.15,.32,2.74],fabric[shop])
          for(let j=1;j<h;j++){
            const y=j*3.16+2.26
            box([k*x,y,zz],[.2,2.28,1.73],trim)
            box([k*(x-.13),y,zz],[.08,2.11,1.53],panes[Math.floor(rand()*4)])
            box([k*(x-.185),y,zz],[.045,2.11,.066],trim)
            box([k*(x-.19),y+.51,zz],[.05,.069,1.61],trim)
            box([k*(x-.16),y-1.15,zz],[.49,.14,1.88],trim)
            if(col%3===0){
              box([k*(x-.54),y-1.15,zz],[1.24,.18,2.32],curb)
              box([k*(x-1.09),y-.36,zz],[.09,.088,2.26],metal)
              for(let j=-3;j<=3;j++)box([k*(x-1.09),y-.75,zz+j*.35],[.04,.81,.04],metal)
            }
          }
        }
        box([k*(x-.24),3.43,z],[.26,.66,3.52],signs[shop])
        if(i<3)box([k*(37+20*i),8.5,22*d],[19.9,17,15],walls[i])
        const height=22+((i*17+d*3+k*4)%18)
        box([k*(5+i*14),height*.5,d*(118+i*3)],[13,height,11],walls[i])
        for(let j=1;j*3<height;j++)box([k*(5+i*14),j*3,d*(112.4+i*3)],[12,1.49,.22],panes[2])
      }
    }
  }
  function batch(geometry:T.BufferGeometry,mat:T.Material,matrices:T.Matrix4[]){
    const mesh=new T.InstancedMesh(geometry,mat,matrices.length)
    matrices.forEach((v,i)=>mesh.setMatrixAt(i,v))
    if(mat===foliage){
      const shades=[0xaec090,0xa7ba80,0x88af8a,0xe5ca80,0x789271]
      matrices.forEach((v,i)=>{
        const tint=new T.Color(shades[Math.floor(i/35)%5])
        mesh.setColorAt(i,tint.multiplyScalar(Math.min(1.2,.39+(v.elements[13]-4)*.21)))
      })
    }
    mesh.castShadow=mat!==paint&&!mat.transparent;mesh.receiveShadow=true;scene.add(mesh)
  }
  // Keep the material batches from the original vehicles, including contact shadows.
  fleet.forEach((car,i)=>{
    for(const part of car.children){
      if(!(part instanceof T.Mesh)||!parkingSpots[i].length)continue
      part.updateMatrix()
      batch(part.geometry,part.material,parkingSpots[i].map(m=>m.clone().multiply(part.matrix)))
    }
  })
  for(const [mat,matrices] of batches)batch(new T.BoxGeometry(),mat,matrices)
  batch(new T.PlaneGeometry(),foliage,crowns)
  return (z:number,t:number)=>{
    light(z)
    if(id==='005'){
      const go=t>=7.3
      stopLens.color.set(go?0x361d20:0xff2411)
      amber.color.set(!go&&t>6.36?0xffbe24:0x332711)
      lens.color.set(go?0x00ff91:0x133028)
    }
  }
}
