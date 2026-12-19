import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {workshop} from './workshop.ts'
import type {XYZ} from './graphics.ts'

// Local axes match the lesson poses: forward is -Z, the road plane is y=0.
// The deformation of the panels never feeds back into the scenario footprint.
const radius=.342,axle=1.34
const rigs=new WeakMap<T.Group,{wheels:T.Mesh[],stop?:T.MeshBasicMaterial,turn?:T.MeshBasicMaterial}>()
const finish=(color:number,metalness=.1,roughness=.52)=>new T.MeshStandardMaterial({color,metalness,roughness})
const lamp=(color:number)=>new T.MeshBasicMaterial({color,toneMapped:false})
type Builder=ReturnType<typeof workshop>

// A section is ordered from the left sill, across the bonnet, to the right
// sill. Keep shared vertices until normals are computed at the panel seams.
function panel(rows:XYZ[][]){
  const cols=rows[0].length,indices:number[]=[]
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<cols-1;j++){
    const a=i*cols+j,b=a+cols
    indices.push(a,b,a+1,b,b+1,a+1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(rows.flat(2),3))
  geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(rows.length*cols*2),2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function carriage(b:Builder,paint:T.Material,trim:T.Material,simple=false){
  const stations=[-2.18,-2.14,-2.06,-1.89,-.82,-.58,-.06,.42,.76,.89,1.88,2.06,2.14,2.18]
  const subdivisions=simple?8:18
  for(const z of [-axle,axle]){
    for(let i=0;i<=subdivisions;i++)stations.push(z+.388*Math.cos(i*Math.PI/subdivisions))
  }
  const sections=stations.sort((a,b)=>a-b).map(z=>{
    const over=Math.abs(z)-axle
    const arch=Math.sqrt(Math.max(0,.388**2-over**2))
    const sill=arch>.001?.34+arch:.21
    const end=T.MathUtils.smoothstep(Math.abs(z),1.82,2.26)
    const shoulder=.925+z*.035-(z<0?.024:.085)*end
    const width=.903+.017*Math.exp(-over*over*6)-.052*end
    const side:XYZ[]=[
      [width-.095,sill,z],[width-.026,sill+.023,z],
      [width-.018,sill+(shoulder-sill)*.32,z],[width-.006,shoulder-.105,z],
      [width,shoulder-.051,z],[width-.011,shoulder-.029,z],
      [width-.044,shoulder,z],[width-.12,shoulder+.012,z],[width*.71,shoulder+.019,z]
    ]
    if(simple)side.splice(2,2)
    if(!simple&&z<-.91)side[7][1]+=.024*T.MathUtils.smoothstep(-z,.91,1.42)
    const left=side.map(([x,y,z]):XYZ=>[-x,y,z])
    return [...left,[0,shoulder+.03,z] as XYZ,...side.reverse()]
  })
  b.part(panel(sections),paint,[0,0,0])
  for(const face of [sections[0],sections.at(-1)!]){
    const edge=face.slice(simple?3:5,simple?-3:-5)
    b.part(panel([edge,edge.map(([x,,z])=>[x,.246,z])]),paint,[0,0,0])
  }
  if(!simple)for(const z of [-axle,axle])for(const k of [-1,1]){
    const well:XYZ[][]=[]
    for(let i=0;i<=24;i++){
      const a=i*Math.PI/24,y=.342+.382*Math.sin(a),s=z+.382*Math.cos(a)
      well.push([[k*.89,y,s],[k*.686,y,s]])
    }
    b.part(panel(well),trim,[0,0,0])
  }
  b.box([0,.495,0],[1.38,.568,4.29],trim,.04)
  for(const k of [-1,1]){
    b.box([k*.872,.242,0],[.082,.085,1.93],trim,.018)
    b.box([k*.911,.26,0],[.008,.016,1.84],paint)
  }
}

function cabin(b:Builder,paint:T.Material,chrome:T.Material,trim:T.Material,variant:number,simple=false){
  const glass=simple?finish(0x182634,.51,.21):finish(0x263e50,.28,.14)
  if(!simple){glass.transparent=true;glass.opacity=.66;glass.depthWrite=false}
  glass.side=T.DoubleSide
  // z, half width, edge of roof, lower edge of glazing
  const extended=variant!==0
  const frames=[
    [-1.17,.816,.924,.887],[-1.09,.799,.985,.888],[-.536,.724,1.298,.908],
    [-.406,.711,1.354,.91],[-.16,.7,1.395,.916],[.45,.699,1.394,.941],
    ...(extended?[
      [1.046,.703,1.388,.965],[1.431,.722,1.356,.982],[1.919,.791,1.014,.992],[1.954,.804,.993,.988]
    ]:[
      [.72,.703,1.352,.951],[.886,.711,1.308,.956],[1.475,.773,1.054,.977],[1.559,.79,1.016,.981]
    ])
  ]
  const cross=frames.map(([z,w,y])=>[-1,-.94,-.77,0,.77,.94,1].map((s):XYZ=>[s*w,y+.054*(1-s*s),z]))
  b.part(panel(cross.slice(0,4)),glass,[0,0,0])
  b.part(panel(cross.slice(3,8)),paint,[0,0,0])
  b.part(panel(cross.slice(7)),glass,[0,0,0])
  for(const k of [-1,1]){
    const rows=frames.map(([z,w,y,base]):XYZ[]=>[[k*.849,base,z],[k*w,y,z]])
    b.part(panel(rows),glass,[0,0,0])
    if(!simple)for(let i=1;i<rows.length;i++){
      b.rod(rows[i-1][0],rows[i][0],.014,chrome,.014,7)
      b.rod(rows[i-1][1],rows[i][1],.031,paint,.031,8)
    }
    b.part(panel([rows[7],rows[8],rows[9]]),paint,[k*.012,-.005,0])
    b.rod([k*.85,.91,.157],[k*.7,1.38,.221],.049,trim,.043,8)
    b.rod([k*.842,.97,1.12],[k*.706,1.354,extended?1.071:.807],.032,trim,.037,8)
    b.rod([k*.825,.975,extended?1.894:1.471],rows[7][1],.067,paint,.057,12)
    b.rod([k*.816,.916,-1.146],rows[3][1],.036,paint,.034,11)
    if(simple){
      b.rod(rows[3][1],rows[6][1],.023,paint,.021,7)
      b.rod([k*.843,.965,-.81],[k*.964,1.029,-.79],.024,trim,.021,6)
      b.box([k*.967,1.044,-.794],[.206,.119,.149],paint)
      b.box([k*.967,1.043,-.716],[.168,.082,.012],chrome)
      b.rod([k*.835,.925,-1.161],[k*.707,1.348,-.409],.019,trim,.022,6)
      b.rod([k*.831,.909,-1.16],[k*.82,.985,1.191],.012,chrome,.012,6)
      continue
    }
    b.box([k*.396,.905,.454],[.511,.443,.169],trim,.063)
    b.box([k*.396,1.16,.474],[.285,.19,.143],trim,.053)
    // Door shut lines, handles and the mirror housing.
    for(const z of [-.899,.154,.946]){
      b.rod([k*.892,.281,z],[k*.916,.821,z+.041],.005,trim,.005,5)
    }
    for(const z of [.042,.85])b.box([k*.91,.815+.035*z,z],[.033,.036,.191],chrome,.015)
    b.rod([k*.835,.965,-.811],[k*.964,1.029,-.791],.023,trim)
    b.box([k*.967,1.044,-.794],[.206,.119,.149],paint,.053)
    b.box([k*.967,1.043,-.726],[.18,.087,.021],chrome,.009)
  }
  if(simple)return
  // The driver is carried by the rigid pose of the seat.
  const coat=finish(0x354858),skin=finish(0xb67856)
  b.oval([-.38,1.024,.266],[.226,.216,.127],coat)
  b.oval([-.38,1.225,.209],[.101,.132,.114],skin)
  b.oval([-.38,1.299,.224],[.108,.081,.118],trim)
  b.box([0,.946,.949],[1.37,.252,.175],trim,.067)
  b.box([0,.934,-.611],[1.395,.153,.553],trim,.052)
  b.loop([-.38,1.037,-.285],.178,.014,trim,[-.48,0,0])
  for(const k of [-1,1]){
    b.rod([-.38+k*.173,1.059,.208],[-.38+k*.185,1.057,-.252],.061,coat,.04,10)
    b.oval([-.38+k*.17,1.062,-.259],[.046,.05,.058],skin)
  }
}

function fascias(b:Builder,paint:T.Material,chrome:T.Material,trim:T.Material,stop:T.Material,turn:T.Material,variant:number){
  const white=lamp(0xfff2d5),lens=finish(0x611316,.24,.21)
  const slat=(p:XYZ,size:XYZ,m:T.Material,angle=0)=>b.part(new T.BoxGeometry(...size),m,p,[0,0,angle])
  for(const k of [-1,1]){
    b.box([0,.381,k*2.091],[1.788,.297,.205],paint,.091)
    b.box([0,.239,k*2.101],[1.717,.063,.193],trim,.027)
    b.box([0,.549,k*2.195],[.516,.145,.023],trim,.009)
    b.box([0,.549,k*2.208],[.486,.119,.012],chrome)
    for(let j=0;j<6;j++)slat([.055*j-.161,.547,k*2.218],[.029,.058,.006],trim)
    const signal=k<0?turn:trim
    b.box([k*.644,.727,-2.163],[.527,.162,.065],trim,.032,[0,0,k*.128])
    slat([k*.617,.742,-2.202],[.214,.062,.015],white)
    for(let j=0;j<3;j++)slat([k*(.502+j*.071),.711,-2.205],[.055,.03,.008],chrome)
    slat([k*.592,.667,-2.204],[.327,.019,.01],white,k*.124)
    slat([k*.804,.765,-2.206],[.165,.086,.016],signal,k*.155)
    slat([k*.883,.782,-1.973],[.027,.035,.231],signal)
    slat([k*.911,.776,-1.053],[.035,.051,.131],signal)
    b.box([k*.643,.775,2.164],[.52,.164,.079],lens,.028,[0,0,k*.086])
    slat([k*.622,.82,2.209],[.441,.034,.009],stop,k*.087)
    slat([k*.535,.734,2.209],[.258,.022,.009],stop,k*.087)
    slat([k*.803,.77,2.21],[.144,.051,.01],signal,k*.087)
    b.box([k*.871,.804,1.978],[.055,.095,.361],lens,.021)
    b.box([k*.706,.388,-2.184],[.269,.159,.044],trim,.018,[0,0,k*.132])
    slat([k*.706,.365,-2.209],[.192,.014,.009],chrome,k*.133)
    slat([k*.685,.341,2.2],[.213,.037,.019],lens)
  }
  b.box([0,.716,-2.169],[.821,.123,.052],trim,.021)
  slat([0,.766,-2.198],[.811,.019,.007],chrome)
  b.box([0,.39,-2.186],[1.085,.211,.041],trim,.019)
  for(let i=-1;i<=1;i++)slat([0,.376+i*.044,-2.21],[.968,.011,.008],chrome)
  b.box([0,.778,2.18],[.777,.068,.025],lens)
  b.box([0,1.066,variant?1.839:1.468],[.411,.033,.081],stop,.014)
}

function wheelGeometry(simple=false){
  // One draw per rotating wheel. Bake tyre, spokes and hub colours so that
  // steering does not duplicate draw calls for each individual spoke.
  const parts:T.BufferGeometry[]=[]
  function part(geometry:T.BufferGeometry,color:number){
    const g=geometry.index?geometry.toNonIndexed():geometry
    const c=new T.Color(color),colors=new Float32Array(g.attributes.position.count*3)
    for(let i=0;i<colors.length;i+=3)c.toArray(colors,i)
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    parts.push(g)
  }
  const tire=0x141619,alloy=0xc9d1db
  const disc=(r:number,w:number,x:number,color:number)=>
    part(new T.CylinderGeometry(r,r,w,simple?14:28).rotateZ(Math.PI/2).translate(x,0,0),color)
  disc(radius,.172,0,tire)
  if(simple){
    disc(.224,.018,.091,0x353942)
    for(let i=0;i<5;i++)part(new T.BoxGeometry(.012,.205,.05).translate(.11,.104,0).rotateX(i*Math.PI*.4),alloy)
    disc(.069,.018,.112,alloy)
    return mergeGeometries(parts)
  }
  disc(.315,.199,0,tire)
  disc(.23,.013,.102,0x353942)
  disc(.171,.014,.109,0x67696b)
  part(new T.TorusGeometry(.221,.013,6,30).rotateY(Math.PI/2).translate(.115,0,0),alloy)
  for(let j=0;j<5;j++)for(const k of [-1,1]){
    const arm=new T.BoxGeometry(.016,.195,.024).rotateX(k*.164).translate(.119,.123,0)
    part(arm.rotateX(j*Math.PI*.4),alloy)
  }
  disc(.061,.025,.121,alloy)
  disc(.036,.017,.127,0x454954)
  for(let i=0;i<5;i++){
    const bolt=new T.CylinderGeometry(.009,.009,.012,6).rotateZ(Math.PI/2).translate(.136,.047,0)
    part(bolt.rotateX(i*Math.PI*.4),tire)
  }
  return mergeGeometries(parts)
}

// The bumper rolls back around the wheel arch. Deform its fittings together
// with the body to keep the lamps seated and the centre of each lens in place.
function sculpt(root:T.Group,variant:number){
  for(const node of root.children){
    if(!(node instanceof T.Mesh))continue
    const vertices=node.geometry.attributes.position
    for(let i=0;i<vertices.count;i++){
      const x=vertices.getX(i),z=vertices.getZ(i),y=vertices.getY(i)
      const curve=T.MathUtils.smoothstep(Math.abs(z),1.81,2.18)
      const corner=.128*Math.max(0,Math.abs(x)-.384)
      // Raise the greenhouse without changing the lights or axle positions.
      if(variant>0&&y>.885){
        const lift=variant===2?.393:.089
        vertices.setY(i,y+(y-.885)*lift)
      }
      if(curve>0)vertices.setZ(i,z-Math.sign(z)*curve*corner)
      if(y>.65&&y<.88&&z< -1.88)vertices.setY(i,y+Math.pow(Math.abs(x)/.9,3)*.027)
    }
  }
}

function addWheels(root:T.Group,simple:boolean){
  const geo=wheelGeometry(simple),rim=new T.MeshStandardMaterial({vertexColors:true,metalness:.28,roughness:.5})
  const wheels:T.Mesh[]=[]
  for(const k of [-1,1])for(const z of [-axle,axle]){
    const wheel=new T.Mesh(geo,rim)
    wheel.position.set(k*.808,radius,z)
    wheel.scale.x=k;wheel.name='wheel'
    wheel.castShadow=wheel.receiveShadow=true
    root.add(wheel);wheels.push(wheel)
  }
  return wheels
}

// Background versions keep the panel silhouette. Five opaque batches share
// one transform each so the street can instance every parked example.
function simplified(variant:number,moving:boolean){
  const root=new T.Group(),b=workshop(root)
  const paint=finish([0x832d21,0xe6e1d3,0x36688b][variant],.49,.27)
  const trim=finish(0x171b22,.12,.65),chrome=finish(0xa6b0bd,.58,.285)
  const tail=moving?lamp(0xe92c1b):finish(0x8c1e19)
  const beam=moving?lamp(0xfff0c2):chrome
  paint.side=trim.side=T.DoubleSide
  b.box=(p,size,m,_r,rot)=>b.part(new T.BoxGeometry(...size),m,p,rot)
  carriage(b,paint,trim,true)
  cabin(b,paint,chrome,trim,variant,true)
  for(const k of [-1,1]){
    if(!moving)for(const z of [-axle,axle]){
      b.rod([k*.66,radius,z],[k*.926,radius,z],radius,trim,radius,16)
      b.rod([k*.926,radius,z],[k*.932,radius,z],.207,chrome,.207,16)
      b.rod([k*.933,radius,z],[k*.936,radius,z],.186,trim,.186,14)
      for(let j=0;j<5;j++){
        const a=j*Math.PI*.4
        b.box([k*.941,radius+.104*Math.cos(a),z+.104*Math.sin(a)],[.016,.226,.036],chrome,0,[a,0,0])
      }
    }
    b.box([k*.63,.724,-2.163],[.495,.151,.078],trim,0,[0,0,.097*k])
    b.box([k*.62,.715,-2.204],[.432,.062,.015],beam,0,[0,0,.093*k])
    b.box([k*.619,.741,2.157],[.467,.144,.084],tail)
    b.box([k*.625,.792,2.206],[.351,.026,.015],chrome)
    b.box([0,.516,k*2.186],[.495,.129,.019],chrome)
    for(let j=-2;j<=2;j++)b.box([.068*j,.516,k*2.198],[.031,.057,.006],trim)
    b.box([0,.267,k*2.147],[1.618,.081,.132],trim)
    b.box([k*.91,.815,.079],[.033,.036,.184],chrome)
    b.box([k*.91,.839,.859],[.033,.036,.184],chrome)
    b.box([k*.687,.394,-2.179],[.195,.089,.056],trim)
    b.box([k*.631,.327,2.189],[.216,.026,.019],tail)
    if(variant===2)b.box([k*.607,1.436,.159],[.039,.042,1.083],chrome)
  }
  // Keep the grille, wiper blades and lamp inserts in the existing batches.
  for(const k of [-1,1]){
    b.box([k*.347,1.004,-1.075],[.583,.016,.018],trim,0,[0,0,.052])
    b.box([k*.625,.773,-2.206],[.447,.018,.014],chrome,0,[0,0,.093*k])
    b.box([k*.695,.394,-2.211],[.153,.016,.011],chrome)
    b.box([k*.607,.704,2.205],[.301,.014,.017],trim)
  }
  b.box([0,.715,-2.182],[.78,.142,.019],trim)
  for(const y of [.68,.717,.411])b.box([0,y,-2.211],[.736,.009,.009],chrome)
  b.box([0,.764,-2.196],[.78,.018,.019],chrome)
  b.box([0,.379,-2.182],[.953,.119,.047],trim)
  b.box([0,.366,-2.211],[.887,.011,.01],chrome)
  b.finish();sculpt(root,variant)
  if(moving)rigs.set(root,{wheels:addWheels(root,true)})
  return root
}

export function parkedModel(variant:number):T.Group{
  return simplified(variant,false)
}

export function roadCar(variant:number):T.Group{
  return simplified(variant,true)
}

export function saloon(variant:number):T.Group{
  const root=new T.Group(),b=workshop(root)
  const paint=finish([0xb82e20,0xe6e1d3,0x36688b][variant],.49,.26)
  const trim=finish(0x171b22,.12,.65),chrome=finish(0xbac7ce,.58,.285)
  const stop=lamp(0xa11916),turn=lamp(0x71300c)
  paint.side=trim.side=T.DoubleSide
  carriage(b,paint,trim)
  cabin(b,paint,chrome,trim,variant)
  fascias(b,paint,chrome,trim,stop,turn,variant)
  if(variant===2)for(const k of [-1,1]){
    b.rod([k*.606,1.389,-.231],[k*.606,1.445,-.138],.022,chrome)
    b.rod([k*.606,1.445,-.138],[k*.606,1.445,.734],.022,chrome)
    b.rod([k*.606,1.445,.734],[k*.606,1.377,.811],.022,chrome)
  }
  b.finish();sculpt(root,variant)
  rigs.set(root,{wheels:addWheels(root,false),stop,turn})
  return root
}

export function carSignal(root:T.Group,lit:boolean):void{
  rigs.get(root)?.turn?.color.setHex(lit?0xffae13:0x71300c)
}

// Absolute travel and wheel angle are supplied by the existing animation.
// Seeking backward in a replay restores exactly the earlier pose.
export function driveCar(root:T.Group,travel:number,steer:number,brake:boolean):void{
  rigs.get(root)?.stop?.color.setHex(brake?0xff3222:0xa11916)
  driveRoadCar(root,travel,steer)
}

export function driveRoadCar(root:T.Group,travel:number,steer:number):void{
  const rig=rigs.get(root)
  if(!rig)return
  for(const wheel of rig.wheels)wheel.rotation.set(-travel/radius,wheel.position.z<0?steer:0,0,'YXZ')
}
