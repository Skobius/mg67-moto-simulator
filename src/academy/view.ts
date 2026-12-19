import * as T from 'three'
import {motorcycle} from '../bike.ts'
import {loadFir} from '../fir.ts'
import {quality} from '../quality.ts'
import {loadGrove} from '../grove.ts'
import {minibus} from './van.ts'
import {actors} from './actors.ts'
import {bus,row} from './situations.ts'
import type {SharedSurfaces} from '../materials.ts'
import {city} from './city.ts'
import {country} from './country.ts'
import {shadows,occupiedCar} from './transport.ts'
import {lesson,local} from './scenario.ts'
import {parked} from './parking.ts'
import {hole} from './distance.ts'
import type {Attempt,Camera,Frame,Point} from './engine.ts'

function analysisLayer(scene:T.Scene,id:string){
  const group=new T.Group()
  scene.add(group)
  const street=id==='002',rural=id==='003'
  const ring=new T.Mesh(new T.RingGeometry(.87,1,60),new T.MeshBasicMaterial({color:0xff4841,toneMapped:false}))
  ring.rotation.x=-Math.PI/2;ring.position.set(rural?hole.x:street?3.57:lesson.rider.x,.082,rural?0:street?-.54:lesson.car.exitZ)
  ring.scale.setScalar(rural?.94:street?1.06:1.98);group.add(ring)
  if(id>='004')ring.scale.setScalar(1.42)
  const swing=new T.Mesh(new T.CircleGeometry(parked.length,42,Math.PI*.5,parked.max),
    new T.MeshBasicMaterial({color:0xff9a25,transparent:true,opacity:.6,side:T.DoubleSide}))
  swing.position.set(parked.pivotX,.1,parked.pivotZ);swing.rotation.x=Math.PI/2
  if(street)group.add(swing)
  const t=lesson.truck
  const occluder=street?new T.Vector4(4.29,-2.26,6.15,2.26):new T.Vector4(t.left,t.front,t.right,t.rear)
  if(id==='009')occluder.set(bus.x-bus.w,bus.z-bus.l,bus.x+bus.w,bus.z+bus.l)
  if(id==='008')occluder.set(row[0].x-row[0].w,3.9,row[0].x+row[0].w,73.1)
  const mask=new T.Mesh(new T.PlaneGeometry(160,220),new T.ShaderMaterial({
    uniforms:{eye:{value:new T.Vector2()},bounds:{value:occluder},angle:{value:0}},
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 world;
      void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`uniform vec2 eye;uniform vec4 bounds;uniform float angle;varying vec2 world;
      bool clipped(vec2 from,vec2 to,vec4 box,float low,float high){
        vec2 a=(box.xy-from)/(to-from),b=(box.zw-from)/(to-from);
        vec2 lo=min(a,b),hi=max(a,b);
        return max(max(lo.x,lo.y),low)<=min(min(hi.x,hi.y),high);
      }
      void main(){
        ${id==='005'?`
        mat2 r=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
        vec2 d=r*(world-bounds.xy);
        if(d.x<1.22||d.x>4.5||d.y< -4.5||d.y>6.||d.y< -4.5+(d.x-1.22)*.45)discard;
        `:rural?`
        if(abs(world.x)>4.2)discard;
        mat2 r=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
        vec2 a=r*(eye-bounds.xy),b=r*(world-bounds.xy);
        if(!clipped(a,b,vec4(-.92,-2.18,.92,2.18),1.-.97/1.72,1.-.21/1.72)
          && !clipped(a,b,vec4(-.76,-1.4,.76,.9),1.-1.66/1.72,1.-.93/1.72))discard;`:`
        if(${id==='008'?'abs(world.y)>75.':street?'abs(world.x)>6.5':'min(abs(world.x),abs(world.y))>7.12'})discard;
        if(!clipped(eye,world,bounds,0.,1.))discard;`}
        float hatch=step(.73,fract((world.x-world.y)*1.6));
        gl_FragColor=vec4(1.,.34,.22,.21+hatch*.31);
      }`
  }))
  mask.rotation.x=-Math.PI/2;mask.position.y=.044;group.add(mask)
  mask.visible=['001','002','003','005','008','009'].includes(id)
  const paths=new T.Group()
  group.add(paths)
  const blue=new T.MeshBasicMaterial({color:0x36deff,toneMapped:false})
  const orange=new T.MeshBasicMaterial({color:0xff932d,toneMapped:false})
  function path(points:Point[],material:T.Material){
    const unique=points.filter((p,i)=>!i||Math.hypot(p.x-points[i-1].x,p.z-points[i-1].z)>.001)
    if(unique.length<2)return
    const curve=new T.CatmullRomCurve3(unique.map(p=>new T.Vector3(p.x,.085,p.z)))
    paths.add(new T.Mesh(new T.TubeGeometry(curve,160,.084,6,false),material))
  }
  let previous:Attempt|undefined
  return (run:Attempt,f:Frame,top:boolean)=>{
    group.visible=top
    if(!top)return
    if(run!==previous){
      paths.children.forEach(p=>(p as T.Mesh).geometry.dispose())
      paths.clear()
      const sample=run.frames.filter((_,i)=>i%8===0)
      sample.push(run.last)
      path(sample,blue);path(sample.map(f=>f.p),orange)
      previous=run
    }
    mask.material.uniforms.eye.value.set(f.x,f.z)
    if(id>='004'){
      const q=run.closest
      ring.position.set(q.x,.082,id==='004'?0:q.z)
    }
    if(rural||id==='005'){
      occluder.set(f.p.x,f.p.z,0,0)
      mask.material.uniforms.angle.value=f.p.angle-(id==='005'?Math.PI:0)
    }
  }
}

export async function classroom(renderer:T.WebGLRenderer,maps:SharedSurfaces,id:string){
  const scene=new T.Scene(),eye=new T.PerspectiveCamera(54,1,.04,320)
  const plan=new T.OrthographicCamera(-1,1,1,-1,.1,140)
  plan.up.set(0,0,-1)
  const street=id==='002',rural=id==='003',cross=id==='001'
  const light=rural||id==='007'
    ?country(scene,maps,id==='007',await loadFir(maps.bark))
    :city(scene,maps,street,id,await loadGrove(maps.bark))
  const haze=scene.fog
  const rear=quality()==='Low'?new T.WebGLRenderTarget(320,144):new T.WebGLRenderTarget(480,216)
  const rearCamera=new T.PerspectiveCamera(51,320/144,.15,150)
  let rearAt=-Infinity,lastPose=-Infinity
  const bike=motorcycle('Enduro',rear.texture),cast=actors(scene,id),layer=analysisLayer(scene,id)
  const van=cross?minibus():null,park=street?occupiedCar():null
  const shade=shadows()
  if(van){shade(van.root,3.88,8.9);scene.add(van.root)}
  if(park){shade(park.root,3.52,6.45);scene.add(park.root)}
  scene.add(bike.root)
  const dash=new T.Group()
  const panel=new T.Mesh(new T.BoxGeometry(1.75,.22,.49),new T.MeshStandardMaterial({color:0x212429}))
  panel.position.set(.25,-.36,-.57)
  const wheel=new T.Mesh(new T.TorusGeometry(.181,.025,12,48),new T.MeshStandardMaterial({color:0x11151c}))
  wheel.position.set(0,-.294,-.43);wheel.rotation.x=-.41
  const trim=new T.MeshStandardMaterial({color:0x54606b,metalness:.45})
  const hub=new T.Mesh(new T.CylinderGeometry(.066,.073,.06,24),panel.material)
  hub.rotation.x=Math.PI/2;wheel.add(hub)
  for(const k of [-1,1]){
    const spoke=new T.Mesh(new T.BoxGeometry(.143,.039,.037),trim)
    spoke.position.set(.109*k,-.016,0);spoke.rotation.z=-k*.19;wheel.add(spoke)
    const rim=new T.Mesh(new T.TorusGeometry(.064,.006,6,32),trim)
    rim.position.set(k*.079,-.235,-.53);rim.rotation.x=-.28
    const dial=new T.Mesh(new T.CircleGeometry(.064,32),wheel.material)
    const needle=new T.Mesh(new T.BoxGeometry(.005,.057,.003),new T.MeshBasicMaterial({color:0xf27236}))
    needle.position.set(.014,.019,.005);needle.rotation.z=-.66
    rim.add(dial,needle);dash.add(rim)
  }
  dash.add(panel,wheel);eye.add(dash);scene.add(eye)
  function render(run:Attempt,time:number,camera:Camera){
    const f=run.at(time),{p,x,z,speed}=f,aspect=innerWidth/innerHeight
    const top=camera==='plan',driver=camera==='driver'
    layer(run,f,top)
    van?.blink(f.t)
    const cab=id==='005',inside=driver&&(cross||cab||id==='008')
    cast.update(run,f,inside)
    park?.update(f.t,f.door)
    dash.visible=inside
    bike.root.position.set(x,0,z-.245)
    bike.root.rotation.y=-f.angle
    const delta=time-lastPose
    const steer=T.MathUtils.clamp((f.roll??0)*1.6,-1,1)
    bike.update(f.roll??0,(z-run.config.rider.decisionZ)/.334,f.braking,speed,camera==='rider',false,steer,true,0,
      delta<0||delta>.2?1:delta)
    lastPose=time
    light(top?Math.max(14,z*.5):z,f.t)
    scene.fog=top?null:haze
    if(top){
      const north=Math.min(cross?-12:-5,z-6,street||id==='004'?-4:p.z-6)
      const south=Math.max(cross?19:5,z+5,id==='004'?0:p.z+6)
      const h=Math.max((south-north)*.64,(cross?15:7.6)/aspect)
      plan.top=h;plan.bottom=-h;plan.right=h*aspect;plan.left=-plan.right
      const centre=(north+south)/2+.12*h
      plan.position.set(street?2:0,80,centre);plan.lookAt(street?2:0,0,centre);plan.updateProjectionMatrix()
    }else{
      eye.aspect=aspect;eye.fov=aspect<1?63:55
      eye.updateProjectionMatrix()
      if(inside){
        const seat=local(p,cab?-.58:-.36,cab?3.6:.28)
        eye.position.set(seat.x,cab?2.16:1.19,seat.z)
        eye.rotation.set(cab?-.31:-.135,Math.PI+p.angle+(cab?-.79*Math.max(0,1-(Math.PI-p.angle)):0),0,'YXZ')
      }else if(driver){
        if(street){
          eye.position.set(1.48,2.21,-4.24);eye.lookAt(3.94,.97,.45)
        }else{
          eye.position.set(-5.4,4.25,z-6);eye.lookAt(x,.75,z-4)
          eye.fov=65;eye.updateProjectionMatrix()
        }
      }else{
        eye.position.set(x,1.72,z)
        eye.rotation.set(-.103-(f.braking?.012:0),-f.angle*.7,-f.angle*.18+(f.roll??0),'YXZ')
        if(delta<0||Math.abs(time-rearAt)>.105){
          rearCamera.position.set(x,1.49,z+.24)
          rearCamera.rotation.set(-.092,Math.PI-f.angle,0,'YXZ')
          bike.root.visible=false
          const previous=renderer.shadowMap.autoUpdate
          // The first mirror pass must allocate this scene's depth texture.
          renderer.shadowMap.autoUpdate=!Number.isFinite(rearAt)
          try{
            renderer.setRenderTarget(rear)
            renderer.render(scene,rearCamera)
            rearAt=time
          }finally{
            renderer.setRenderTarget(null)
            renderer.shadowMap.autoUpdate=previous
            bike.root.visible=true
          }
        }
      }
    }
    renderer.render(scene,top?plan:eye)
  }
  function dispose(){
    rear.dispose()
    const shared=new Set<unknown>(Object.values(maps))
    const released=new Set<unknown>()
    scene.traverse(o=>{
      if(o instanceof T.DirectionalLight)o.shadow.dispose()
      if(o instanceof T.InstancedMesh)o.dispose()
      // Sprites own materials and maps, but share Three's quad geometry.
      if(o instanceof T.Mesh){
        if(!released.has(o.geometry))o.geometry.dispose()
        released.add(o.geometry)
      }else if(!(o instanceof T.Sprite))return
      for(const mat of [o.material].flat()){
        if(released.has(mat))continue
        for(const v of Object.values(mat))if(v instanceof T.Texture&&v!==rear.texture&&!shared.has(v)&&!released.has(v)){
          v.dispose();released.add(v)
        }
        mat.dispose();released.add(mat)
      }
    })
    scene.clear()
    renderer.renderLists.dispose()
  }
  return {render,dispose}
}
