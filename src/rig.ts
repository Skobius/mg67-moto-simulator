import * as T from 'three'
import type {Model} from './models.ts'

// Metres in bike coordinates, +Y up, nose along -Z. The grip centres are
// measured on the Grip primitives. Foot contact is the sole, not the ankle.
export const saddles={
  Adventure:{hip:[1.029,.302],shoulder:[1.513,.093],grip:[.3595,1.257,-.2755],peg:[.221,.389,.24],knee:[.287,.792,-.074],elbow:.42},
  Sport:{hip:[.943,.29],shoulder:[1.235,-.119],grip:[.2865,.897,-.344],peg:[.217,.429,.32],knee:[.265,.7,-.08],elbow:.31},
  Enduro:{hip:[1.072,.174],shoulder:[1.575,.045],grip:[.345,1.304,-.238],peg:[.192,.375,.18],knee:[.243,.813,-.156],elbow:.55}
}
const V=T.Vector3
const {smoothstep,clamp}=T.MathUtils
// Rest landmarks in the Mint mesh, turned to face down the road. Independent
// bone matrices are absolute in the pelvis frame, solved from the two ends of
// each segment. This avoids inherited non-uniform scale at a joint.
const pelvis=new V(0,-.015,0),collar=new V(0,.554,.044),helmet=new V(0,.793,-.005)
const spanX=new V(),spanY=new V(),spanZ=new V()
function segment(b:T.Bone,a:T.Vector3,end:T.Vector3,width:number,length:number){
  spanY.subVectors(end,a)
  const stretch=length?spanY.length()/length:1
  spanY.normalize()
  spanX.set(1,0,0).addScaledVector(spanY,-spanY.x).normalize()
  spanZ.crossVectors(spanX,spanY)
  b.matrix.makeBasis(spanX.multiplyScalar(width),spanY.multiplyScalar(stretch),spanZ.multiplyScalar(width)).setPosition(a)
  b.matrixWorldNeedsUpdate=true
}
function landmark(k:number){
  return {
    hip:new V(k*.102,-.019,0),knee:new V(k*.157,-.462,.016),ankle:new V(k*.169,-.842,.055),
    shoulder:new V(k*.21,.541,.052),elbow:new V(k*.314,.278,.055),wrist:new V(k*.35,.055,-.067)
  }
}

// Bind once per GLB. The four largest influences overlap at the shoulder,
// collar and groin. Identical positions on opposite UV islands get identical weights.
export function bindSuit(g:T.BufferGeometry){
  g.rotateY(Math.PI)
  const pos=g.getAttribute('position'),index=[],weight=[]
  for(let i=0;i<pos.count;i++){
    const x=Math.abs(pos.getX(i)),y=pos.getY(i)
    const side=pos.getX(i)>0?3:9
    const split=.18+Math.max(0,.35-y)*.119
    const arm=smoothstep(x,split,split+.029+.052*smoothstep(y,.36,.51))
      * (1-smoothstep(y,.537,.675)) * smoothstep(y,-.187,-.157)
    const leg=(1-arm)*(1-smoothstep(y,-.111,.108))*smoothstep(x,.001,.076)
    const upper=1-arm-leg
    const head=smoothstep(y,.629,.675)
    const chest=smoothstep(y,.007,.304)
    const forearm=1-smoothstep(y,.207,.335)
    const hand=1-smoothstep(y,.022,.104)
    const calf=1-smoothstep(y,-.52,-.392)
    const boot=1-smoothstep(y,-.844,-.717)
    const influences=[
      [0,upper*(1-chest)],[1,upper*(chest-head)],[2,upper*head],
      [side,arm*(1-forearm)],[side+1,arm*(forearm-hand)],[side+2,arm*hand],
      [side+3,leg*(1-calf)],[side+4,leg*(calf-boot)],[side+5,leg*boot]
    ].sort((a,b)=>b[1]-a[1]).slice(0,4)
    const total=influences.reduce((s,v)=>s+v[1],0)
    for(const [joint,w] of influences){index.push(joint);weight.push(w/total)}
  }
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(index,4))
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weight,4))
  return g
}

// Intersect two spheres. The pole chooses the outward/downward solution.
const axis=new V(),pole=new V()
function elbowIK(a:T.Vector3,b:T.Vector3,k:number,spread:number,out:T.Vector3){
  axis.subVectors(b,a)
  const d=axis.length()
  axis.normalize()
  const t=(.292**2-.282**2+d*d)/(2*d)
  const offset=Math.sqrt(Math.max(.0004,.292**2-t*t))
  pole.set(k*spread,-1,.59)
  pole.addScaledVector(axis,-pole.dot(axis)).normalize()
  return out.copy(a).addScaledVector(axis,t).addScaledVector(pole,offset)
}

export function ridingSuit(model:Model,geometry:T.BufferGeometry,material:T.Material,fork:T.Object3D){
  const root=new T.Group()
  const mesh=new T.SkinnedMesh(geometry.clone(),material)
  mesh.name='MG67 Rider'
  mesh.castShadow=mesh.receiveShadow=true
  // Local bone motion never escapes this conservative bound. Avoid skinning
  // every vertex on the CPU to infer a new bounding volume.
  mesh.boundingSphere=new T.Sphere(new V(0,1.14,0),1.25)
  root.add(mesh)
  const bones:T.Bone[]=[]
  function bone(name:string){
    const b=new T.Bone()
    b.name=name;b.matrixAutoUpdate=false
    bones.push(b);mesh.add(b)
    return b
  }
  const base=bone('Pelvis'),chest=bone('Spine'),head=bone('Helmet')
  base.matrix.setPosition(pelvis)
  segment(chest,pelvis,collar,1,0)
  head.matrix.setPosition(helmet)
  const cfg=saddles[model],sport=model==='Sport'
  const [hipY,hipZ]=cfg.hip,[sy,sz]=cfg.shoulder
  const hips=new V(0,hipY,hipZ),spine=new V(),skull=new V()
  const forkRest=fork.quaternion.clone()
  const limbs=[1,-1].map(k=>{
    const ref=landmark(k),suffix=k>0?'R':'L'
    const upper=bone('Arm'+suffix),lower=bone('Forearm'+suffix),hand=bone('Glove'+suffix)
    const thigh=bone('Thigh'+suffix),shin=bone('Calf'+suffix),foot=bone('Boot'+suffix)
    segment(upper,ref.shoulder,ref.elbow,1,0)
    segment(lower,ref.elbow,ref.wrist,1,0)
    hand.matrix.setPosition(ref.wrist)
    segment(thigh,ref.hip,ref.knee,1,0)
    segment(shin,ref.knee,ref.ankle,1,0)
    foot.matrix.setPosition(ref.ankle)
    const [gx,gy,gz]=cfg.grip,[px,py,pz]=cfg.peg,[kx,ky,kz]=cfg.knee
    const grip=new V(k*gx,gy,gz)
    // Undo the imported bike's Y half-turn, then invert the rest fork.
    const anchor=new V(-grip.x,grip.y,-grip.z).sub(fork.position).applyQuaternion(forkRest.clone().invert())
    const hip=new V(.119*k,hipY,hipZ),knee=new V(k*kx,ky,kz),ankle=new V(k*px,py+.109,pz+.036)
    const shoulder=new V(),elbow=new V(),wrist=new V()
    const upperLength=ref.shoulder.distanceTo(ref.elbow),foreLength=ref.elbow.distanceTo(ref.wrist)
    return {grip,knee,ankle,wrist,shoulder,elbow,ground(){
      segment(thigh,hip,knee,.91,ref.hip.distanceTo(ref.knee))
      segment(shin,knee,ankle,.91,ref.knee.distanceTo(ref.ankle))
      foot.matrix.makeRotationX(-.11).scale(new V(.88,.9,.9)).setPosition(ankle)
    },reach(){
      grip.copy(anchor).applyQuaternion(fork.quaternion).add(fork.position)
      grip.x*=-1;grip.z*=-1
      shoulder.set(spine.x+k*.206,spine.y-k*bank*.019,spine.z+k*bank*.025)
      wrist.copy(grip);wrist.y+=.028;wrist.z+=.058
      elbowIK(shoulder,wrist,k,cfg.elbow+(sport?.32:0)*Math.abs(bank),elbow)
      if(sport)elbow.x=k*Math.max(.341,k*elbow.x)
      segment(upper,shoulder,elbow,.94,upperLength)
      segment(lower,elbow,wrist,.96,foreLength)
      hand.matrix.makeRotationX(.98).scale(handScale).setPosition(wrist)
      hand.matrixWorldNeedsUpdate=true
    }}
  })
  mesh.updateMatrixWorld(true)
  const skeleton=new T.Skeleton(bones)
  mesh.bind(skeleton)
  for(const limb of limbs)limb.ground()
  base.matrix.makeScale(1,.95,.94).setPosition(hips)
  const headAngles=new T.Euler(0,0,0,'YXZ'),headScale=new V(1,1,1),handScale=new V(.95,.55,.88)
  let bank=0,load=0,look=0,tuck=0
  function pose(lean:number,speed:number,acceleration:number,braking:boolean,dt:number){
    const ease=(rate:number)=>dt>=1?1:1-Math.exp(-dt*rate)
    bank+=(lean-bank)*ease(7.5)
    look+=(lean-look)*ease(11)
    const force=clamp(-acceleration/9+(braking&&speed>1?.17:0),-.85,1)
    load+=(force-load)*ease(8)
    tuck+=(smoothstep(speed,11,45)-tuck)*ease(4.5)
    const drop=tuck*(sport?.049:.036)+load*.03
    spine.set(bank*(sport?.186:.133),sy-drop*.65-Math.abs(bank)*.017,sz-drop)
    segment(chest,hips,spine,.974,.569)
    skull.set(spine.x+look*.045,spine.y+(sport?.166:.221)-drop*.38,spine.z-(sport?.181:.098)-drop*.4)
    headAngles.set(-.065-load*.073-tuck*.039,-look*.44,look*.49)
    head.matrix.makeRotationFromEuler(headAngles).scale(headScale).setPosition(skull)
    head.matrixWorldNeedsUpdate=true
    for(const limb of limbs)limb.reach()
  }
  pose(0,0,0,false,1)
  fitInseam(mesh,model)
  return {root,pose,limbs,skull}
}
// Preserve the outside silhouette while easing the inseam over the seat and
// tank. These are conservative half-widths measured on the three body meshes.
// The legs stay on the pegs, so fit their bind positions just once on load.
function fitInseam(mesh:T.SkinnedMesh,model:Model){
  const [radius,taper,top]={
    Adventure:[.208,.19,.968],Sport:[.202,.18,.874],Enduro:[.163,.118,1.005]
  }[model]
  mesh.updateMatrixWorld(true)
  const {position,skinWeight,skinIndex}=mesh.geometry.attributes
  const p=new V(),offset=new V(),blend=new T.Matrix4()
  const frames=mesh.skeleton.bones.map((b,i)=>b.matrixWorld.clone().multiply(mesh.skeleton.boneInverses[i]))
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i)
    if(p.y>-.025||p.y<-.54||Math.abs(p.x)>.17)continue
    const k=Math.sign(p.x)
    mesh.applyBoneTransform(i,p)
    const pressure=(1-smoothstep(p.z,.156,.25))*(1-smoothstep(p.y,top-.012,top+.033))
    const edge=radius-taper*Math.max(0,p.z)
    const d=edge-Math.abs(p.x)
    if(d<-.035||!pressure)continue
    const split=smoothstep(Math.abs(p.x),0,.036)
    const push=d>.035?d:(d+.035)**2/.14
    offset.set(k*push*pressure*split,Math.max(0,top-p.y)*pressure*(1-split),0)
    blend.elements.fill(0)
    for(let j=0;j<4;j++){
      const weight=skinWeight.getComponent(i,j)
      if(!weight)continue
      const matrix=frames[skinIndex.getComponent(i,j)]
      for(let n=0;n<16;n++)blend.elements[n]+=matrix.elements[n]*weight
    }
    blend.invert().setPosition(0,0,0)
    offset.applyMatrix4(blend)
    p.fromBufferAttribute(position,i).add(offset)
    position.setXYZ(i,p.x,p.y,p.z)
  }
}
