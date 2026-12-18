import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {transmission} from './ride.ts'
import {names} from './ru.ts'
import {models,type Model} from './models.ts'
import {canvasMap,random,type XYZ} from './graphics.ts'

// Local origin between contact patches. All rigid details are batched by finish.
type Finish=T.Material
function paint(color:number,metalness=.1,roughness=.56){
  return new T.MeshStandardMaterial({color,metalness,roughness})
}
export function workshop(group:T.Group,pose?: (v:T.Vector3)=>void) {
  const batches=new Map<Finish,T.BufferGeometry[]>()
  function part(geo:T.BufferGeometry,mat:Finish,p:XYZ,rot:XYZ=[0,0,0]){
    const g=geo.index?geo.toNonIndexed():geo
    g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2]);g.translate(...p)
    if(pose){
      const p=g.getAttribute('position'),v=new T.Vector3()
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i);pose(v)
        p.setXYZ(i,v.x,v.y,v.z)
      }
      g.computeVertexNormals()
    }
    if(!batches.has(mat))batches.set(mat,[])
    batches.get(mat)!.push(g)
  }
  function box(p:XYZ,size:XYZ,m:Finish,r=.01,rot?:XYZ){
    part(new RoundedBoxGeometry(...size,1,r),m,p,rot)
  }
  function oval(p:XYZ,size:XYZ,m:Finish,rot?:XYZ){
    part(new T.SphereGeometry(1,18,12).scale(...size),m,p,rot)
  }
  function rod(a:XYZ,b:XYZ,r:number,m:Finish,end=r,sides=12){
    const from=new T.Vector3(...a),to=new T.Vector3(...b)
    const dir=to.clone().sub(from)
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize())
    part(new T.CylinderGeometry(end,r,dir.length(),sides).applyQuaternion(q),m,from.lerp(to,.5).toArray())
  }
  function loop(p:XYZ,r:number,thickness:number,m:Finish,rot:XYZ=[0,Math.PI/2,0]){
    part(new T.TorusGeometry(r,thickness,7,r>.1?44:22),m,p,rot)
  }
  function finish(){
    for(const [mat,parts] of batches){
      const mesh=new T.Mesh(mergeGeometries(parts),mat)
      mesh.castShadow=!mat.transparent;mesh.receiveShadow=true
      group.add(mesh)
    }
  }
  return {box,oval,rod,part,loop,finish}
}

export function motorcycle(model:Model='Adventure',rear?:T.Texture){
  const sport=model==='Sport',enduro=model==='Enduro',touring=model==='Adventure'
  const root=new T.Group()
  const chassis=new T.Group()
  root.add(chassis)
  const black=paint(0x15181c,.21),rubber=paint(0x181818,0,.92),rim=paint(0x393839,.65,.31)
  const metal=paint(0xb4b3ad,.61,.31),silver=paint(0xd3cfc4,.38,.38),gun=paint(0x484644,.54)
  const gold=paint(0xc89144,.55),red=paint(0xc72219,.32,.28),shell=paint(models[model].color,.24,.25)
  const jacket=paint(0x24262a,.03,.87),textile=paint(0x393b3e,.04,.81),leather=paint(0x15161a,.04,.49)
  const visor=paint(0x16232c,.4,.14), trim=paint(0x99978c,.13,.61)
  const stop=new T.MeshBasicMaterial({color:0xff2112}),diode=new T.MeshBasicMaterial({color:0xff9983})
  const {box,oval,rod,part,loop,finish}=workshop(chassis)
  const accent=sport?silver:enduro?gold:red
  const rnd=random(102)
  const weave=canvasMap(256,256,c=>{
    c.fillStyle='#e7e7ec';c.fillRect(0,0,256,256)
    for(let i=0;i<256;i+=4){
      c.fillStyle='#b1b1b6';c.fillRect(i,0,1,256);c.fillRect(0,i,256,1)
    }
    for(let i=0;i<2300;i++){c.fillStyle='#a5a5a8';c.fillRect(rnd()*256,rnd()*256,2,1)}
  })
  jacket.map=textile.map=weave
  jacket.color.set(0x32353b);textile.color.set(0x54565a)
  const etched=canvasMap(256,256,c=>{
    c.fillStyle='#eeeeef';c.fillRect(0,0,256,256)
    for(let i=0;i<500;i++){
      c.fillStyle='rgba(77,75,73,'+rnd()*.18+')';c.fillRect(rnd()*256,rnd()*256,100,1)
    }
  })
  silver.map=etched;silver.metalness=.68;silver.roughness=.34
  metal.roughness=.235
  rubber.color.set(0x27272a)
  // Side panel in z/y coordinates, extruded across the bike.
  function fairing(k:number,x:number,points:number[][],m:Finish,depth=.014){
    const shape=new T.Shape(points.map(([z,y])=>new T.Vector2(-z,y)))
    const plate=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:.004,bevelSize:.004,bevelSegments:2})
    part(plate,m,[k*x-depth*.5,0,0],[0,Math.PI/2,0])
  }
  const narrow=enduro?.77:1
  const screenHeight=sport?.28:enduro?.17:.582
  const fender=paint(enduro?0xff7614:sport?0xc41520:0x31353a)
  const lamp=new T.MeshBasicMaterial({color:0xffedc1})
  const mirror=paint(0x9aafbd,.86,.12)
  mirror.emissive.set(0x293443)
  const wheels:T.Group[]=[]
  for(const rear of [true,false]){
    const z=rear?.79:-.79
    const wheel=new T.Group()
    wheel.position.set(0,.35,z);chassis.add(wheel);wheels.push(wheel)
    const w=workshop(wheel)
    const width=(rear?(sport?.127:.112):.072)*narrow
    w.part(new T.TorusGeometry(.292,.058,20,64).rotateY(Math.PI/2).scale(width/.058,1,1),rubber,[0,0,0])
    w.rod([-.102,0,0],[.102,0,0],.059,gun)
    for(const k of [-1,1]){
      w.loop([k*width*.58,0,0],.247,.018,rim)
      w.loop([k*width*.71,0,0],.25,.0048,gold)
      const disc=k*(width*.81+.008)
      w.part(new T.RingGeometry(.103,.158,48).rotateY(k*Math.PI/2),metal,[disc,0,0])
      w.loop([disc,0,0],.157,.003,gun)
      w.loop([disc,0,0],.117,.005,gun)
      for(let j=0;j<20;j++){
        const a=j*Math.PI/10,cs=Math.cos(a),sn=Math.sin(a)
        w.rod([disc,.139*cs,.139*sn],[disc+.002*k,.139*cs,.139*sn],.006,black,.006,6)
        if(j%4===0)w.rod([disc,.042*cs,.042*sn],[disc,.116*cs,.116*sn],.011,gun,.016,7)
      }
      box([disc,.428,z+.121],[.047,.096,.06],sport?red:gold,.012,[-.5,0,0])
      w.loop([k*width*.84,0,0],.272,.0035,gun)
      for(let j=0;j<(sport?6:20);j++){
        const a=Math.PI*j/(sport?3:10)
        w.rod([.044*k,.045*Math.cos(a+.46*k),.045*Math.sin(a+.46*k)],[width*.52*k,.24*Math.cos(a),.24*Math.sin(a)],sport?.026:.0037,sport?rim:metal,sport?.014:.003,6)
      }
      if(!sport)for(let i=0;i<42;i++){
        const a=(i+(k>0?.3:0))*Math.PI/21
        w.part(new T.BoxGeometry(width*.79,enduro?.036:.016,.034).rotateY(k*.24).translate(k*width*.41,.343,0).rotateX(a),rubber,[0,0,0])
      }
    }
    w.finish()
  }
  if(enduro)chassis.scale.set(1,1.08,1.015)
  oval([0,.53,-.075],[.235,.274,.344],gun)
  box([0,.284,-.085],[.35,.105,.48],metal,.045)
  oval([0,.9,-.275],[.29*narrow,sport?.19:.245,.425],shell,[-.14,0,0])
  oval([0,1,-.32],[.242,.18,.38],red)
  box([0,.867,.26],[.369,.154,.82],leather,.07,[-.125,0,0])
  box([0,.96,.6],[.38*narrow,.118,.41],touring?black:shell,.052,[sport?-.24:0,0,0])
  // Nose, vented fairings, radiator and stacked running lamps.
  box([0,.71,-.43],[.37,.33,.15],rim,.025,[.21,0,0])
  for(let i=0;i<9;i++)box([0,.57+.032*i,-.516],[.34,.011,.036],gun,.004)
  box([0,1.042,-.701],[sport?.47:.348,.255,.263],shell,.08,[.2,0,0])
  box([0,.98,-.842],[enduro?.218:.337,.122,.069],visor,.032,[.22,0,0])
  box([0,.887,-.847],[enduro?.174:.281,.061,.455],fender,.032,[-.11,0,0])
  oval([0,enduro?.836:.704,-.823],[.107,.046,.276],fender)
  for(const k of [-1,1]){
    const x=k*.25
    // Separate clutch cover, finned cylinders, fasteners, bash plate and header.
    rod([k*.19,.539,-.059],[k*.258,.539,-.059],.125,black,.117,24)
    rod([k*.256,.539,-.059],[k*.27,.539,-.059],.099,gun,.095,24)
    loop([k*.272,.539,-.059],.078,.004,metal)
    for(let i=0;i<8;i++){
      const a=i*.7854,y=.539+.105*Math.cos(a),z=-.059+.105*Math.sin(a)
      rod([x,y,z],[k*.268,y,z],.007,metal,.007,6)
    }
    for(let j=0;j<4;j++)box([k*.172,.317+j*.02,-.24],[.021,.009,.105],black,.002)
    rod([k*.135,.627,-.34],[k*.145,.314,-.358],.031,gun)
    rod([k*.145,.314,-.358],[k*.14,.271,.11],.033,gun)
    for(let i=0;i<8;i++)loop([k*.1,.681+i*.032,.259-i*.014],.046,.009,red,[1.97,0,0])
    rod([k*.1,.62,.284],[k*.1,.92,.16],.023,metal)
    for(let i=0;i<4;i++)rod([k*.099,.916+i*.015,-.61],[k*.099,.924+i*.015,-.61],.043,gun)
    box([k*.082,1.005,-.879],[.126,.034,.018],lamp,.006,[.19,0,-k*.18])
    oval([k*.206*narrow,.531,-.14],[.085,.14,.136],rim)
    for(let i=0;i<5;i++)box([k*.195*narrow,.55+.037*i,-.22],[.157,.014,.235],gun,.004)
    rod([k*.108,.61,-.36],[k*.114,.254,-.27],.026,gold)
    rod([k*.114,.254,-.27],[k*.17,.32,.281],.026,gun)
    if(!sport){
      fairing(k,.286*narrow,[[-.78,1.077],[-.37,1.14],[-.12,1.054],[-.25,.84],[-.49,.78],[-.68,.874]],shell,.053)
      fairing(k,.319*narrow,[[-.76,1.065],[-.43,1.061],[-.235,.98],[-.26,.921],[-.5,.997]],accent)
      fairing(k,.32*narrow,[[-.59,.929],[-.315,.895],[-.418,.806],[-.56,.84]],black)
      for(let i=0;i<3;i++)box([k*.33*narrow,.86+i*.018,-.489],[.011,.005,.092],gun,.002,[-.14,0,0])
      if(touring){
        rod([k*.295,.49,-.06],[k*.352,.706,-.486],.017,gun)
        rod([k*.352,.706,-.486],[k*.352,.871,-.571],.017,gun)
        rod([k*.352,.871,-.571],[k*.281,.995,-.689],.017,gun)
        rod([k*.297,.586,-.251],[k*.119,.439,-.316],.015,gun)
        rod([k*.318,.826,-.643],[k*.318,.826,-.71],.055,black)
        rod([k*.318,.826,-.71],[k*.318,.826,-.718],.04,lamp)
      }
    }
    if(sport){
      fairing(k,.312,[[-.55,.707],[-.26,.545],[-.113,.49],[-.141,.406],[-.43,.501]],silver)
      fairing(k,.306,[[-.502,.895],[-.105,.863],[-.303,.738],[-.404,.745]],black)
      fairing(k,.313,[[-.48,.916],[-.108,.88],[-.311,.867]],silver)
      box([k*.228,.673,-.272],[.135,.662,.52],shell,.062,[.32,0,-k*.083])
      box([k*.282,.707,-.26],[.049,.101,.355],black,.022,[-.41,0,0])
      box([k*.159,.937,.72],[.094,.137,.546],fender,.04,[-.28,0,0])
    }else{
      rod([k*.281,.359,-.02],[k*.29,.724,-.377],.015,metal)
      rod([k*.29,.724,-.377],[k*.151,.862,-.18],.016,metal)
    }
  }
  box([0,.828,.722],[.27,.14,.49],black,.04)
  for(const k of [-1,1]){
    rod([k*.107,.35,.79],[k*.127,.49,.018],.048,gun,.075)
    rod([k*.072,.35,-.79],[k*.106,1.24,-.523],.031,gold)
    rod([k*.072,.35,-.79],[k*.086,.635,-.7],.043,black)
    rod([k*.181,.46,0],[k*.142,1.02,-.52],.036,black)
    rod([k*.181,.46,0],[k*.158,.92,.72],.031,red)
    rod([k*.15,.83,.14],[k*.21,.92,.73],.026,gun)
    rod([k*.18,.41,.13],[k*.36,.41,.13],.023,metal)
    rod([k*.11,.935,.75],[k*.254,.965,.87],.021,metal)
    rod([k*.254,.965,.87],[k*.242,.92,.34],.02,metal)
    rod([k*.14,.38,.12],[k*.169,.513,.95],.058,rim,.093)
    rod([k*.171,.47,.67],[k*.171,.551,.99],.081,metal,.085)
    rod([k*.171,.551,.99],[k*.171,.563,1.013],.068,gun)
    rod([k*.171,.563,1.013],[k*.171,.564,1.017],.05,rubber)
    loop([k*.171,.563,1.012],.068,.006,metal,[-.245,0,0])
    for(const z of [.749,.925])loop([k*.171,.47+(z-.67)*.254,z],.084,.007,gun,[-.249,0,0])
    box([k*.23,.87,.91],[.082,.04,.045],gold)
    if(touring){
      // Brushed aluminium panniers, rubber corners, latches and side rails.
      const x=k*.383
      box([x,.764,.657],[.296,.431,.564],silver,.043)
      box([x,.922,.657],[.308,.052,.579],black,.014)
      box([x,.967,.657],[.307,.06,.577],metal,.017)
      for(const sign of [-1,1]){
        for(const h of [.59,.957])box([x+sign*.115,h,.916],[.077,.085,.075],black,.017)
        rod([x+sign*.132,.62,.926],[x+sign*.132,.89,.926],.008,metal)
        for(const h of [.662,.847])oval([x+sign*.107,h,.94],[.009,.009,.006],gun)
        box([x+sign*.12,.961,.402],[.075,.074,.085],black)
      }
      box([x,.911,.952],[.071,.124,.03],black,.008)
      box([x,.917,.971],[.047,.062,.015],gun,.004)
      oval([x,.882,.978],[.009,.009,.004],metal)
      for(const h of [.636,.855]){
        box([k*.534,h,.666],[.009,.017,.456],gun,.003)
        for(const z of [.48,.84])rod([k*.533,h,z],[k*.545,h,z],.011,silver,.011,7)
      }
      for(const dx of [-.077,.077])box([x+dx,.765,.942],[.012,.203,.01],metal,.004)
      box([x,.6,.943],[.148,.022,.008],red,.003)
    }
    // Hand guards and mirrors.
    rod([0,1.182,-.516],[k*.228,1.2,-.549],.021,metal)
    rod([k*.228,1.2,-.549],[k*.46,1.204,-.473],.022,gun)
    rod([k*.306,1.204,-.52],[k*.472,1.204,-.469],.029,rubber)
    box([k*.293,1.212,-.529],[.067,.095,.086],black,.018)
    box([k*.296,1.237,-.484],[.033,.026,.008],red,.004)
    rod([k*.286,1.246,-.551],[k*.493,1.223,-.579],.008,metal)
    oval([k*.491,1.225,-.578],[.017,.017,.017],metal)
    for(const z of [-.57,-.49]){
      box([k*.128,1.202,z],[.048,.033,.057],gun)
      rod([k*.128,1.218,z],[k*.128,1.228,z],.011,metal,.011,6)
    }
    rod([k*.326,1.2,-.523],[k*.522,1.436,-.624],.011,black)
    oval([k*.544,1.451,-.634],[.102,.062,.025],black,[0,-.28*k,.17*k])
    if(rear){
      const disk=new T.CircleGeometry(1,36).scale(.095,.056,1)
      const uv=disk.getAttribute('uv')
      for(let i=0;i<uv.count;i++)uv.setX(i,.5-.23*k-(uv.getX(i)-.5)*.49)
      part(disk,new T.MeshBasicMaterial({map:rear,toneMapped:false}),[k*.528,1.46,-.604],[0,-.28*k,.17*k])
    }else oval([k*.544,1.451,-.614],[.095,.055,.024],mirror,[0,-.28*k,.17*k])
    for(let i=0;i<4;i++)rod([k*(.23+i*.011),1.197,-.524],[k*(.231+i*.011),1.216,-.523],.018,gun)
    oval([k*.43,1.227,-.625],[.12,.065,.051],black)
    box([k*.206*narrow,1.018,-.489],[.12*narrow,.217,.364],shell,.056,[.21,0,0])
  }
  if(touring){
    box([0,1.054,.729],[.55,.064,.412],gun,.028)
    box([0,1.223,.754],[.557,.304,.414],silver,.038)
    box([0,1.354,.754],[.571,.036,.426],rubber,.014)
    box([0,1.401,.754],[.573,.068,.429],metal,.025)
    box([0,1.22,.963],[.162,.069,.015],black)
    for(let i=0;i<3;i++)box([-.036+.036*i,1.22,.973],[.023,.043,.005],i===2?red:silver,.001,[0,0,-.32])
    for(const k of [-1,1]){
      box([k*.222,1.159,.963],[.086,.034,.014],red,.005)
      box([k*.155,1.344,.969],[.066,.118,.027],black)
      box([k*.155,1.341,.987],[.038,.057,.015],metal)
      for(const z of [.579,.93]){
        box([k*.249,1.401,z],[.082,.071,.089],black,.013)
        box([k*.242,1.106,z],[.075,.068,.078],black,.014)
      }
      rod([k*.155,1.45,.62],[k*.155,1.45,.89],.012,black)
    }
  }
  box([0,.781,.98],[.16,.19,.075],black,.015,[-.34,0,0])
  box([0,.68,1.035],[.205,.139,.032],rim,.01,[-.34,0,0])
  const plate=canvasMap(256,128,c=>{
    c.fillStyle='#d9dbcf';c.fillRect(0,0,256,128);c.fillStyle='#1f2c37'
    c.fillRect(0,0,27,128);c.font='900 72px Arial';c.fillText('MG67',36,94)
  })
  box([0,.68,1.056],[.19,.099,.009],new T.MeshStandardMaterial({map:plate}),.003,[-.34,0,0])
  box([0,.92,.92],[.33,.092,.116],black,.035)
  box([0,.925,.982],[.282,.051,.016],stop,.014)
  box([0,.931,.993],[.213,.009,.005],diode,.003)
  // Backlit TFT, shared by the exterior and the helmet view.
  const display=canvasMap(512,256,()=>{})
  display.generateMipmaps=false;display.minFilter=T.LinearFilter
  const context=(display.image as HTMLCanvasElement).getContext('2d')!
  box([0,1.297,-.603],[.326,.187,.055],black,.022,[-.514,0,0])
  box([0,1.31,-.577],[.293,.144,.011],new T.MeshBasicMaterial({map:display,toneMapped:false}),.005,[-.514,0,0])
  let lastSpeed=-1
  function instruments(speed:number){
    const value=Math.round(speed*3.6)
    if(value===lastSpeed)return
    lastSpeed=value
    const c=context,{gear,rpm}=transmission(speed,models[model].top)
    const face=c.createLinearGradient(0,0,0,256)
    face.addColorStop(0,'#1c3446');face.addColorStop(1,'#0b1017')
    c.fillStyle=face;c.fillRect(0,0,512,256)
    c.fillStyle='#56727e';c.fillRect(20,59,472,2)
    c.fillStyle='#b9ccdc';c.font='bold italic 33px Arial';c.fillText('MG67',22,43)
    c.fillStyle='#ffa443';c.fillText(names[model].toUpperCase(),180,43,305)
    c.fillStyle='#ffffff';c.font='bold italic 139px Arial';c.fillText(String(value),26,194)
    c.font='bold 30px Arial';c.fillText('км/ч',273,189)
    c.fillStyle='#de3324';c.fillRect(385,84,100,115)
    c.fillStyle='#fff';c.font='bold 91px Arial';c.fillText(String(gear),409,173)
    for(let i=0;i<32;i++){
      c.fillStyle=i>rpm/340?'#374651':i>24?'#ff3e32':'#fff'
      c.fillRect(20+i*15,221,11,14)
    }
    display.needsUpdate=true
  }
  const glass=new T.MeshPhysicalMaterial({color:0xa5bed1,roughness:.17,transparent:true,opacity:.32,side:T.DoubleSide})
  box([0,1.065+screenHeight*.43,-.868+screenHeight*.19],[.432*narrow,screenHeight,.021],glass,.01,[.42,0,0])
  if(touring)for(const k of [-1,1])rod([k*.214,1.065,-.874],[k*.214,1.573,-.644],.006,metal)

  if(touring){
    // Rear rack, pillion grab bar and fastening straps.
    for(const k of [-1,1]){
      rod([k*.17,.945,.575],[k*.173,1.049,.77],.014,metal)
      rod([k*.173,1.049,.77],[k*.133,1.045,.824],.014,metal)
      box([k*.364,1.001,.66],[.03,.013,.51],gun,.004)
    }
    rod([-.133,1.045,.824],[.133,1.045,.824],.014,metal)
  }
  finish()
  // Keep the seat and hands planted while moving the upper body.
  const tuck=sport?-.41:enduro?.105:0
  const pose=(p:T.Vector3)=>{
    const amount=T.MathUtils.smoothstep(p.y,.92,1.46)*T.MathUtils.smoothstep(p.z,-.37,-.18)
    const a=amount*tuck,y=p.y-1,z=p.z-.18
    p.y=1+y*Math.cos(a)-z*Math.sin(a)
    p.z=.18+y*Math.sin(a)+z*Math.cos(a)
  }
  const body=new T.Group()
  chassis.add(body)
  const rider=workshop(body,touring?undefined:pose)
  const gloves=workshop(chassis)
  // Tailored jacket rings, varying depth, shoulder width and forward tuck.
  function torso(y:number,w:number,h:number,d:number,z:number,m:Finish,tilt=-.25){
    rider.oval([0,y,z],[w,h,d],m,[tilt,0,0])
  }
  torso(1.015,.212,.173,.215,.18,jacket)
  torso(1.251,.239,.366,.19,.063,jacket,-.4)
  torso(1.415,.282,.208,.18,-.021,textile,-.4)
  torso(1.508,.293,.123,.177,-.065,trim)
  torso(1.541,.256,.1,.152,-.089,jacket)
  rider.box([0,1.32,.204],[.324,.362,.063],jacket,.03,[-.394,0,0])
  rider.box([0,1.427,.197],[.18,.015,.008],trim,.003,[-.394,0,0])
  for(let i=0;i<3;i++)rider.box([-.036+.036*i,1.37,.228],[.022,.052,.009],i===2?red:trim,.002,[-.39,0,-.35])
  for(const k of [-1,1]){
    const hip:XYZ=[k*.132,1.016,.156], knee:XYZ=[k*.281,.835,-.215],boot:XYZ=[k*.282,.509,.143]
    rider.rod(hip,knee,.126,jacket,.105)
    rider.oval(knee,[.11,.116,.122],leather)
    rider.rod(knee,boot,.102,jacket,.078)
    rider.rod(boot,[k*.278,.718,-.075],.084,leather,.098)
    rider.box([k*.283,.503,.072],[.149,.148,.315],leather,.05)
    rider.box([k*.283,.445,.069],[.154,.039,.334],rubber,.015)
    for(let j=0;j<3;j++){
      rider.box([k*.351,.545+j*.047,.104-j*.038],[.036,.022,.119],gun,.006,[-.27,0,0])
      rider.rod([k*.34,.681+j*.02,-.115-j*.014],[k*.26,.681+j*.02,-.139-j*.014],.014,textile)
    }
    const shoulder:XYZ=[k*.235,1.482,-.068], elbow:XYZ=[k*.425,1.271,-.023], hand:XYZ=[k*.39,1.208,-.49]
    rider.oval(shoulder,[.107,.11,.13],leather)
    rider.rod(shoulder,elbow,.11,textile,.086)
    rider.rod([k*.293,1.421,-.055],[k*.326,1.386,-.05],.108,red,.104)
    rider.rod([k*.27,1.446,-.062],[k*.29,1.425,-.056],.112,trim,.109)
    rider.oval(elbow,[.091,.089,.092],leather)
    const forearm=new T.Vector3(...elbow)
    pose(forearm)
    gloves.rod(forearm.toArray(),hand,.09,jacket,.061)
    gloves.rod([k*.403,1.228,-.335],hand,.075,leather,.061)
    gloves.rod([k*.404,1.233,-.317],[k*.403,1.23,-.33],.079,trim)
    gloves.oval(hand,[.083,.062,.073],leather)
    gloves.oval([k*.389,1.255,-.463],[.064,.025,.048],gun)
    gloves.oval([k*.332,1.203,-.45],[.03,.026,.06],leather,[0,k*.46,0])
    for(let i=0;i<4;i++){
      const x=k*(.344+i*.031),z=-.525+i*.008
      gloves.rod([x,1.245,z+.025],[x,1.189,z-.025],.018,leather)
      gloves.oval([x,1.258,z+.012],[.015,.014,.026],black)
    }
    for(let j=0;j<4;j++){
      const y=1.293+j*.026,z=.229-j*.011
      rider.rod([k*.168,y,z],[k*.195,y,z-.069],.012,leather)
    }
    rider.rod([k*.158,1.14,.229],[k*.179,1.437,.119],.007,accent)
    rider.rod([k*.304,1.477,.016],[k*.24,1.558,-.018],.022,gun)
    rider.rod([k*.165,1.154,.231],[k*.218,1.451,.102],.012,trim)
  }
  for(const k of [-1,1]){
    rider.rod([k*.13,1.16,.258],[k*.15,1.445,.146],.009,leather)
    rider.rod([k*.148,1.47,.125],[k*.26,1.49,.051],.014,leather)
    for(let i=0;i<3;i++){
      const y=1.302+i*.022,x=.39-i*.017
      rider.rod([k*(x+.035),y,.065],[k*(x-.027),y-.03,.079],.009,leather)
    }
  }
  rider.rod([0,1.51,-.079],[0,1.692,-.156],.138,leather)
  rider.finish();gloves.finish()
  // The rider keeps their eyes closer to the horizon as the chassis banks.
  const neck=new T.Group(),helmet=new T.Group()
  neck.position.set(0,1.65,-.16)
  helmet.position.copy(neck.position).negate()
  // The head follows the shoulder line.
  neck.position.sub(new T.Vector3(0,1,.18)).applyAxisAngle(new T.Vector3(1,0,0),tuck).add(new T.Vector3(0,1,.18))
  neck.add(helmet);chassis.add(neck)
  const head=workshop(helmet)
  head.oval([0,1.767,-.181],[.177,.194,.217],shell,[-.22,0,0])
  head.oval([0,1.686,-.159],[.169,.108,.202],black)
  head.oval([0,1.784,-.254],[.181,.119,.172],visor)
  head.oval([0,1.854,-.308],[.189,.028,.157],black)
  for(const k of [-1,1]){
    head.oval([k*.059,1.901,-.047],[.022,.016,.067],rim,[.69,0,-k*.23])
    head.oval([k*.168,1.77,-.172],[.016,.039,.042],gun)
  }
  for(let i=0;i<2;i++){
    const y=1.827+i*.016
    for(const k of [-1,1])head.rod([k*.023,y,.027],[k*.128,y-.018,-.028],.008,i?rim:red)
  }
  head.box([0,1.753,.033],[.09,.031,.009],black,.004,[.06,0,0])
  head.box([0,1.753,.039],[.055,.009,.004],red,.002)
  for(const k of [-1,1]){
    head.rod([k*.155,1.737,-.095],[k*.147,1.76,-.044],.012,red)
    head.oval([k*.169,1.783,-.16],[.015,.026,.026],metal)
  }
  head.oval([0,1.873,-.043],[.139,.027,.093],rim,[.4,0,0])
  head.oval([0,1.862,-.032],[.154,.017,.096],black,[.35,0,0])
  for(const k of [-1,1]){
    head.rod([k*.156,1.717,-.094],[k*.113,1.701,-.025],.016,gun)
    head.rod([k*.113,1.701,-.025],[k*.018,1.691,.024],.012,gun)
    head.rod([k*.137,1.867,-.254],[k*.147,1.829,-.073],.013,accent)
  }
  head.finish()
  const glowMap=canvasMap(128,128,c=>{
    const radial=c.createRadialGradient(64,64,0,64,64,64)
    radial.addColorStop(0,'#ff401e');radial.addColorStop(.24,'#fc1d02aa');radial.addColorStop(1,'#fc1d0200')
    c.fillStyle=radial;c.fillRect(0,0,128,128)
  })
  const glow=new T.Sprite(new T.SpriteMaterial({map:glowMap,blending:T.AdditiveBlending,depthWrite:false,transparent:true}))
  glow.position.set(0,.93,1.028);glow.scale.set(.73,.38,1);chassis.add(glow)
  const shadow=new T.Mesh(new T.PlaneGeometry(1.66,3.8),new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:canvasMap(128,128,c=>{
    const g=c.createRadialGradient(64,64,4,64,64,63)
    g.addColorStop(0,'#0c0907dc');g.addColorStop(1,'#0c090700')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })}))
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.024;root.add(shadow)
  return {root,update(lean:number,spin:number,braking:boolean,speed=0,helmetView=false,photo=false){
    body.visible=neck.visible=!helmetView
    if(photo||helmetView||lastSpeed<0||speed===0)instruments(speed)
    neck.rotation.x=tuck*.25
    neck.rotation.z=lean*.38
    neck.rotation.y=-lean*.23
    chassis.rotation.z=-lean
    chassis.position.y=.078*(1-Math.cos(lean))
    wheels.forEach(w=>w.rotation.x=spin)
    glow.material.opacity=braking?1:.44
    diode.color.set(braking?0xffead8:0xff725e)
  }}
}
