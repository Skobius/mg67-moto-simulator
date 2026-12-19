import {batchMetalwork} from './metalwork.ts'
import {luggage,rallyPaint} from './livery.ts'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {ridingSuit} from './rig.ts'
import {loadSuit} from './suit.ts'
import {pilot} from './rider.ts'
import {canvasMap} from './graphics.ts'
import {cockpit} from './cockpit.ts'
import {motorcycle} from './bike.ts'
import type {Model} from './models.ts'

const loader=new GLTFLoader()
const files:Partial<Record<Model,string>>={Adventure:'adventure',Sport:'sport',Enduro:'enduro'}
const wheelRadius={Adventure:[.345,.335],Sport:[.3,.32],Enduro:[.348,.335]}

function contactShadow(){
  const texture=canvasMap(128,128,c=>{
    const f=c.createRadialGradient(64,64,0,64,64,64)
    f.addColorStop(0,'#06070aff');f.addColorStop(.45,'#080a0cb0');f.addColorStop(1,'#080a0c00')
    c.fillStyle=f;c.fillRect(0,0,128,128)
  })
  const mat=new T.MeshBasicMaterial({map:texture,transparent:true,opacity:.85,depthWrite:false})
  const base=new T.Group()
  for(const [z,width,length] of [[0,1.52,3.31],[-.746,.34,.92],[.746,.51,1.04]]){
    const patch=new T.Mesh(new T.PlaneGeometry(width,length),mat)
    patch.rotation.x=-Math.PI/2;patch.position.set(0,.019,z);base.add(patch)
  }
  return base
}

// Imported meshes have +Z forward. Keep their authored axle pivots and wheel radii.
// Simulation, contact patches and collision widths stay in Ride.
function detailed(model:Model,visual:T.Group,mirror:T.Texture,suit:Awaited<ReturnType<typeof loadSuit>>){
  const node=(name:string)=>{
    const part=visual.getObjectByName(name)
    if(!part)throw new Error('Missing bike node '+name)
    return part
  }
  const front=node('Wheel_Front'),rear=node('Wheel_Rear'),fork=node('Fork')
  const frontRest=front.rotation.x,forkRest=fork.quaternion.clone()
  const root=new T.Group(),chassis=new T.Group(),outside=new T.Group()
  const rider=suit?ridingSuit(model,suit.geometry,suit.material,fork):pilot(model)
  root.add(chassis,contactShadow());chassis.add(outside);outside.add(visual,rider.root)
  visual.rotation.y=Math.PI
  node('Side_Stand').visible=false
  if(model==='Adventure')luggage(outside)
  const stop:T.MeshStandardMaterial[]=[]
  // The shared shadow material can keep its last map uniform across draws.
  // Keep the GLB's private bitmaps out of it when switching bikes.
  const bikeDepth=new T.MeshDepthMaterial()
  visual.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const m=o.material as T.MeshStandardMaterial
    o.castShadow=!m.transparent;o.receiveShadow=true
    if(m.name==='Lamp_Red')stop.push(m)
    if(m.name==='Lamp_LED')m.emissiveIntensity=2.2
    if(m.name==='Screen'){m.depthWrite=false;m.opacity=.29;m.color.set(0x697e89);m.side=T.DoubleSide}
    if(m.name==='Alu'){m.metalness=.79;m.roughness=.38}
    if(m.name==='Paint_Sand'){rallyPaint(o,m);m.roughness=.26;m.metalness=.31}
    if(m.name==='Paint_Graphite')m.color.set(0x272d37)
    if(m.name==='Plastic_Red')m.color.set(0xff6314)
    if(m.name==='Mirror'){m.metalness=.9;m.roughness=.13}
    if(o.castShadow&&m.map)o.customDepthMaterial=bikeDepth
  })
  batchMetalwork(visual)
  const tail=new T.Sprite(new T.SpriteMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    map:canvasMap(64,64,c=>{
      const g=c.createRadialGradient(32,32,1,32,32,32)
      g.addColorStop(0,'#ff453b');g.addColorStop(.32,'#ff150681');g.addColorStop(1,'#ff000000')
      c.fillStyle=g;c.fillRect(0,0,64,64)
    })
  }))
  const sport=model==='Sport',trail=model==='Enduro'
  tail.position.set(0,sport?.944:trail?.954:.897,sport?.931:trail?1.015:.861)
  tail.scale.set(trail?.21:.39,.16,1)
  outside.add(tail)
  let inside:ReturnType<typeof cockpit>|undefined
  const [rf,rr]=wheelRadius[model]
  return {root,update(lean:number,spin:number,braking:boolean,speed=0,helmetView=false,_photo=false,steering=0,showPilot=true,acceleration=0,dt=1){
    chassis.rotation.z=-lean;chassis.position.y=.078*(1-Math.cos(lean))
    outside.visible=!helmetView
    if(helmetView&&!inside){
      inside=cockpit(model,mirror)
      if(trail)inside.root.scale.set(1,1.08,1.015)
      chassis.add(inside.root)
    }
    if(inside)inside.root.visible=helmetView
    if(helmetView){inside!.update(speed,braking,steering,dt);return}
    rider.root.visible=showPilot
    fork.quaternion.copy(forkRest)
    fork.rotateY(-steering*(.052-.025*Math.min(1,speed/20)))
    if(showPilot){
      if('pose' in rider)rider.pose(lean,speed,acceleration,braking,dt)
      else rider.neck.rotation.set(0,-lean*.23,lean*.38)
    }
    front.rotation.x=frontRest-spin*.35/rf
    rear.rotation.x=-spin*.35/rr
    for(const m of stop)m.emissiveIntensity=braking?24:7
    tail.material.opacity=braking?1:.42
  }}
}

// Meshes and embedded bitmaps are private to this GLB. The environment
// belongs to the scene and is never disposed on a garage selection change.
export function releaseBike(root:T.Object3D,mirror?:T.Texture){
  root.removeFromParent()
  const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),textures=new Set<T.Texture>()
  root.traverse(o=>{
    if(o instanceof T.SkinnedMesh){o.skeleton.dispose();o.geometry.dispose();return}
    if(o instanceof T.Mesh){
      geometries.add(o.geometry)
      if(o.customDepthMaterial)materials.add(o.customDepthMaterial)
    }
    if(o instanceof T.Mesh||o instanceof T.Sprite)for(const m of [o.material].flat())materials.add(m)
  })
  for(const m of materials){
    for(const v of Object.values(m))if(v instanceof T.Texture&&v!==mirror)textures.add(v)
    m.dispose()
  }
  geometries.forEach(g=>g.dispose())
  for(const t of textures){t.dispose();if(t.image instanceof ImageBitmap)t.image.close()}
}
export async function loadBike(model:Model,signal:AbortSignal,mirror:T.Texture){
  const file=files[model]
  if(file){
    let scene:T.Group|undefined
    try{
      const suit=loadSuit(loader)
      const response=await fetch(import.meta.env.BASE_URL+'models/'+file+'.glb',{signal})
      if(!response.ok)throw new Error('GLB '+response.status)
      const glb=await loader.parseAsync(await response.arrayBuffer(),'')
      scene=glb.scene
      return {...detailed(model,scene,mirror,await suit),source:model}
    }catch(error){
      if(scene)releaseBike(scene)
      if(signal.aborted)return
      console.warn('Using built-in bike',model,error)
    }
  }
  return {...motorcycle(model,mirror),source:'fallback'}
}
