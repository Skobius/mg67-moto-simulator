import * as T from 'three'
import {workshop} from './workshop.ts'
import {models,type Model} from './models.ts'
import {transmission} from './ride.ts'
import {canvasMap,random,type XYZ} from './graphics.ts'

// Separate close-up mesh. Keep both camera rigs and the Academy rear pass intact.
export function cockpit(model:Model,rear?:T.Texture){
  const root=new T.Group(),sport=model==='Sport',trail=model==='Enduro'
  root.position.set(0,sport?-.076:0,sport?-.126:-.053)
  // Author in chassis coordinates, then rotate each assembly around its real pivot.
  function pivot(parent:T.Group,name:string,origin:XYZ){
    const joint=new T.Group(),parts=new T.Group()
    joint.name=name
    joint.position.set(...origin)
    parts.position.copy(joint.position).negate()
    parent.add(joint);joint.add(parts)
    return {joint,parts,batch:workshop(parts)}
  }
  const fixed=workshop(root)
  const stem=pivot(root,'Handlebar',[0,1.17,-.504])
  const brake=pivot(stem.parts,'Brake lever',[.242,1.24,-.596])
  const fingers=pivot(stem.parts,'Brake fingers',[.366,1.275,-.526])
  const {part,rod,box,loop,finish}=stem.batch
  const pbr=(color:number,metalness=0,roughness=.54)=>new T.MeshStandardMaterial({color,metalness,roughness})
  const alloy=pbr(0xc0c6c8,.78,.26),titanium=pbr(0x60676d,.68,.33),brass=pbr(0xca9446,.7,.27)
  const abs=pbr(0x202327,.16,.41),rubber=pbr(0x141519,0,.8),shell=pbr(models[model].color,.3,.22)
  const crimson=pbr(0xe82e24,.16,.36),trim=pbr(0xcad1d6,.15,.46),armour=pbr(0x303339,.38,.29)
  const leather=pbr(0x48484c,.025,.51),randomize=random(116)
  const cloth=pbr(0x555962,.015,.87)
  // Two small tileable swatches. Generate them in memory once per cockpit.
  function swatch(woven:boolean){
    const texture=canvasMap(128,128,c=>{
      const pixels=c.createImageData(128,128)
      for(let y=0;y<128;y++)for(let x=0;x<128;x++){
        const i=4*(x+y*128)
        const relief=woven?((x+2*y)%4<2?36:-42):0
        pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=185+relief+(randomize()-.5)*(woven?42:100)
        pixels.data[i+3]=255
      }
      c.putImageData(pixels,0,0)
    })
    texture.repeat.set(woven?2:1,woven?3:1)
    return texture
  }
  leather.map=leather.bumpMap=swatch(false)
  leather.bumpScale=.00025
  cloth.map=swatch(true)
  const glass=pbr(0xa6c8e0,.1,.15)
  glass.transparent=true;glass.opacity=.145;glass.depthWrite=false;glass.side=T.DoubleSide
  const mirror=rear?new T.MeshBasicMaterial({map:rear,toneMapped:false}):pbr(0xb7cfe0,.95,.095)
  function sweep(points:XYZ[],r:number,m:T.Material,batch=stem.batch){
    const path=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
    batch.part(new T.TubeGeometry(path,points.length*3,r,8),m,[0,0,0])
  }
  function pad(position:XYZ,size:XYZ,m:T.Material,rot:XYZ=[0,0,0],batch=stem.batch){
    batch.part(new T.SphereGeometry(1,10,7).scale(...size),m,position,rot)
  }
  // Rounded cross sections fitted along the sloping wrist, palm and sleeve.
  function cuff(k:number,sections:XYZ[],m:T.Material){
    const g=new T.PlaneGeometry(1,1,24,sections.length-1)
    const v=g.getAttribute('position'),uv=g.getAttribute('uv')
    sections.forEach(([z,w,h],j)=>{
      for(let i=0;i<=24;i++){
        const a=-Math.PI*.5-i/12*Math.PI
        const x=Math.cos(a)*w
        const pleat=m===cloth?.0028*Math.sin(5*a+2*j)*Math.sin(j*.8):0
        v.setXYZ(j*25+i,k*(.386+(.545+z)*.34)+x,1.236+Math.sin(a)*(h+pleat)-k*x*.14,z)
        uv.setXY(j*25+i,i/24,(z-sections[0][0])*(m===cloth?2:6))
      }
    })
    g.computeVertexNormals()
    part(g,m,[0,0,0])
  }
  // A curved, tapered screen with rolled edges and a dipped top line.
  const shield=new T.PlaneGeometry(1,1,32,8)
  const points=shield.getAttribute('position'),height=trail?.212:sport?.314:.456
  for(let i=0;i<points.count;i++){
    const u=points.getX(i)*2,v=points.getY(i)+.5
    points.setXYZ(i,u*(.216-.038*v),1.04+height*v-.053*v*u**8,-.893+.181*v+.085*u*u)
  }
  shield.computeVertexNormals()
  fixed.part(shield,glass,[0,0,0])
  const edge=glass.clone()
  edge.opacity=.42
  sweep(Array.from({length:9},(_,i)=>new T.Vector3().fromBufferAttribute(points,i*4).toArray()),.0024,edge,fixed)
  fixed.oval([0,.951,-.257],[.239,.145,.438],shell)
  box([0,1.11,-.472],[.36,.063,.151],titanium,.021)
  rod([0,1.134,-.444],[0,1.158,-.444],.036,alloy,.036,6)
  rod([0,1.157,-.444],[0,1.163,-.444],.021,rubber)
  const bezel=new T.Shape()
  bezel.moveTo(-.094,-.018)
  bezel.quadraticCurveTo(-.112,.045,-.076,.05)
  bezel.lineTo(.062,.061)
  bezel.quadraticCurveTo(.121,.062,.105,-.011)
  bezel.quadraticCurveTo(.098,-.056,.014,-.055)
  bezel.lineTo(-.064,-.048)
  bezel.quadraticCurveTo(-.091,-.045,-.094,-.018)
  for(const k of [-1,1]){
    const x=(n:number)=>k*n
    // Forged bar, clamp caps, fork adjusters and soft hoses.
    sweep([[0,1.178,-.504],[x(.12),1.178,-.504],[x(.221),1.229,-.561],[x(.294),1.227,-.545],[x(.47),1.217,-.508]],.017,titanium)
    for(const [h,r,m] of [[1.14,.043,brass],[1.15,.034,alloy],[1.157,.022,titanium],[1.163,.015,brass]] as const)
      rod([x(.138),h-.022,-.47],[x(.138),h,-.47],r,m,r,12)
    box([x(.086),1.172,-.506],[.045,.082,.084],abs,.009)
    for(const z of [-.533,-.479])rod([x(.086),1.212,z],[x(.086),1.219,z],.009,alloy,.009,6)
    sweep([[x(.29),1.22,-.561],[x(.208),1.232,-.633],[x(.133),1.213,-.628],[x(.047),1.128,-.533]],.005,rubber)
    sweep([[x(.27),1.224,-.544],[x(.222),1.193,-.506],[x(.128),1.153,-.542],[x(.04),1.123,-.497]],.004,abs)
    // Recessed mirror lens. Each mirror samples its own half of the rear view.
    sweep([[x(.243),1.246,-.551],[x(.287),1.326,-.596],[x(.414),1.371,-.682],[x(.499),1.393,-.703]],.009,abs)
    rod([x(.243),1.238,-.551],[x(.27),1.302,-.581],.015,titanium,.011)
    const pivot:XYZ=[x(.535),1.419,-.665],tilt:XYZ=[-.15,-k*.303,k*.064]
    const caseGeo=new T.ExtrudeGeometry(bezel,{depth:.021,curveSegments:8,bevelSegments:2,bevelSize:.007,bevelThickness:.006})
    const face=new T.ShapeGeometry(bezel,8)
    const coords=face.getAttribute('position'),uv=face.getAttribute('uv')
    for(let i=0;i<coords.count;i++)uv.setXY(i,.5-.23*k-coords.getX(i)*2.1,(coords.getY(i)+.056)*8.35)
    part(caseGeo.translate(0,0,-.027),abs,pivot,tilt)
    part(face.translate(0,0,.001),mirror,pivot,tilt)
    // Levers, reservoir, switchgear and ribbed grips.
    rod([x(.303),1.227,-.543],[x(.471),1.217,-.508],.024,rubber)
    // Ribs exposed at either end of the glove, no hidden toruses inside the palm.
    for(const i of [1,2,16,17])loop([x(.308+i*.009),1.227-i*.0005,-.543+i*.0019],.024,.0014,abs)
    rod([x(.463),1.217,-.51],[x(.489),1.216,-.503],.026,titanium,.021)
    box([x(.283),1.228,-.546],[.067,.087,.085],abs,.013)
    box([x(.283),1.228,-.509],[.055,.073,.018],rubber,.008)
    box([x(.282),1.242,-.501],[.042,.029,.021],k>0?crimson:titanium,.006,[-.34,0,0])
    box([x(.282),1.209,-.498],[.035,.014,.016],k>0?abs:crimson,.004)
    if(k>0){
      loop([.282,1.241,-.489],.007,.00125,trim,[-.34,0,0])
      rod([.282,1.245,-.49],[.282,1.253,-.493],.00135,trim)
      for(const dx of [-.01,-.005,0,.005,.01])
        rod([.282+dx,1.205,-.489],[.282+dx,1.213,-.489],.001,titanium,.001,5)
    }else{
      // Beam selector and hazard switch.
      sweep([[-.281,1.248,-.49],[-.273,1.246,-.49],[-.272,1.239,-.488],[-.281,1.236,-.487],[-.281,1.248,-.49]],.0012,trim)
      for(const y of [1.238,1.243,1.248])
        rod([-.293,y,-.489],[-.284,y,-.489],.001,trim,.001,5)
      for(const side of [-1,1])rod([-.282,1.214,-.489],[-.282+side*.006,1.205,-.489],.001,trim,.001,5)
      rod([-.288,1.205,-.489],[-.276,1.205,-.489],.001,trim,.001,5)
    }
    box([x(.241),1.233,-.565],[.042,.059,.089],abs,.01)
    rod([x(.241),1.259,-.596],[x(.241),1.27,-.596],.009,alloy,.009,6)
    const lever=k>0?brake.batch:stem.batch
    sweep([[x(.242),1.24,-.596],[x(.292),1.255,-.628],[x(.367),1.253,-.618],[x(.474),1.235,-.58]],.008,alloy,lever)
    pad([x(.474),1.235,-.58],[.014,.014,.014],alloy,[0,0,0],lever)
    if(k>0){
      box([.206,1.271,-.585],[.069,.061,.071],abs,.011)
      box([.206,1.3,-.585],[.073,.012,.075],titanium,.004)
      for(let i=0;i<4;i++)rod([.188,1.307,-.601+i*.01],[.224,1.307,-.601+i*.01],.0015,abs,.0015,6)
      rod([.206,1.275,-.552],[.206,1.275,-.547],.013,titanium)
      rod([.206,1.275,-.547],[.206,1.275,-.545],.009,brass)
      for(const dx of [-.022,.022])rod([.206+dx,1.305,-.585],[.206+dx,1.309,-.585],.005,alloy)
    }
    // Finger joints curl forward over the throttle. A moulded shell sits over the knuckles.
    cuff(k,[[-.563,.009,.006],[-.546,.038,.031],[-.533,.055,.038],[-.502,.06,.044],[-.478,.058,.043],[-.438,.05,.036],[-.389,.05,.034]],leather)
    cuff(k,[[-.435,.057,.039],[-.414,.063,.046],[-.393,.056,.042],[-.365,.066,.049],[-.349,.064,.043],[-.315,.075,.061],[-.295,.07,.057],[-.263,.08,.068],[-.249,.078,.062],[-.19,.084,.086],[.081,.091,.092]],cloth)
    cuff(k,[[-.379,.066,.05],[-.372,.07,.052],[-.342,.071,.053],[-.336,.068,.052]],rubber)
    box([x(.448),1.287,-.359],[.071,.012,.033],abs,.006,[.02,k*.24,0])
    box([x(.449),1.294,-.361],[.042,.002,.006],crimson,.001,[0,k*.24,0])
    // Narrow reflective piping, segmented wrist flex panels and knuckle protector.
    for(const d of [0,.009]){
      sweep([[x(.432+d),1.281,-.336],[x(.437+d),1.299,-.315],[x(.449+d),1.294,-.295],
        [x(.46+d),1.306,-.263],[x(.465+d),1.299,-.249],[x(.489+d),1.324,-.19],[x(.506+d),1.324,-.132]],.0024,d?armour:rubber)
    }
    cuff(k,[[-.417,.064,.047],[-.411,.063,.047]],trim)
    cuff(k,[[-.41,.063,.047],[-.403,.062,.046]],crimson)
    for(let i=0;i<3;i++){
      const z=-.446+i*.009
      cuff(k,[[z,.054,.039],[z+.004,.058,.044],[z+.008,.055,.039]],abs)
    }
    pad([x(.404),1.27,-.484],[.057,.017,.041],armour,[.18,0,-.145*k])
    sweep([[x(.352),1.273,-.49],[x(.368),1.279,-.458],[x(.403),1.278,-.447],[x(.446),1.267,-.461]],.002,trim)
    sweep([[x(.357),1.278,-.492],[x(.37),1.282,-.463],[x(.404),1.281,-.452],[x(.443),1.27,-.467]],.003,crimson)
    for(let j=0;j<4;j++){
      const u=.365+j*.025,y=1.286-.003*Math.abs(1-j)-j*.0015
      pad([x(u),y,-.494+j*.004],[.012,.01,.024],abs,[.16,0,-.14*k])
      pad([x(u),y+.009,-.496+j*.004],[.004,.002,.012],titanium,[.16,0,0])
    }
    pad([x(.37),1.23,-.464],[.042,.035,.057],leather,[.33,k*.51,0])
    sweep([[x(.388),1.231,-.442],[x(.351),1.214,-.465],[x(.337),1.203,-.494],[x(.334),1.196,-.535],[x(.346),1.207,-.556]],.018,leather)
    sweep([[x(.379),1.252,-.434],[x(.344),1.236,-.464],[x(.325),1.215,-.486]],.002,rubber)
    for(let i=0;i<4;i++){
      const a=.346+i*.028,z=-.541+i*.006,h=1.267-i*.004
      const covering=k>0&&i<2
      const joint=covering?fingers.batch:stem.batch
      const radius=.0145-.001*Math.max(0,i-1)
      const path:XYZ[]=covering
        ?[[a+.013,1.27,-.492],[a+.006,1.274,z],[a,1.283,-.575],[a,1.276,-.617+i*.004],
          [a,1.254,-.642+i*.004],[a+.002,1.231,-.633+i*.004]]
        :[[x(a+.013),h,-.491],[x(a+.004),h+.003,z],[x(a),h-.004,z-.025],[x(a),1.226,z-.042],
          [x(a),1.199,z-.031],[x(a-.003),1.19,z-.003]]
      sweep(path,radius,leather,joint)
      pad(path[path.length-1],[radius,radius,radius],leather,[0,0,0],joint)
      const top=covering?1.286:h+.015
      pad([x(a+.003),top,z],[.012,.006,.02],armour,[covering?-.14:.27,0,0])
      for(const delta of [-.012,-.006,.002])
        rod([x(a-.005),top+.005,z+delta],[x(a+.011),top+.005,z+delta],.0015,rubber,.0015,6)
    }
  }
  const display=canvasMap(512,224,()=>{})
  display.generateMipmaps=false;display.minFilter=T.LinearFilter
  const c=(display.image as HTMLCanvasElement).getContext('2d')!
  const tilt:XYZ=[-.527,0,0]
  fixed.box([0,1.269,-.63],[.292,.148,.061],abs,.022,tilt)
  fixed.box([0,1.283,-.604],[.273,.129,.012],armour,.006,tilt)
  fixed.part(new T.PlaneGeometry(.247,.108),new T.MeshBasicMaterial({map:display,toneMapped:false}),[0,1.288,-.596],tilt)
  finish();fixed.finish();brake.batch.finish();fingers.batch.finish()
  // This near-camera proxy receives shade from the scene but isn't a second shadow caster.
  root.traverse(o=>{o.castShadow=false})
  let previous=-1,stop=false
  let turn=0,pull=0
  function update(speed:number,braking:boolean,steering=0,dt=1/60){
    const target=-T.MathUtils.clamp(steering,-1,1)*(.052-.025*Math.min(1,speed/20))
    const squeeze=braking?1:0
    turn=dt>=1?target:T.MathUtils.damp(turn,target,16,dt)
    pull=dt>=1?squeeze:T.MathUtils.damp(pull,squeeze,22,dt)
    stem.joint.rotation.y=turn
    brake.joint.rotation.y=-.068*pull
    fingers.joint.rotation.x=-.072*pull
    fingers.joint.position.z=-.526+.006*pull
    const value=Math.round(speed*3.6)
    if(value===previous&&braking===stop)return
    previous=value;stop=braking
    const {gear,rpm}=transmission(speed,models[model].top)
    const face=c.createLinearGradient(0,0,120,224)
    face.addColorStop(0,'#1c3441');face.addColorStop(1,'#080e15')
    c.fillStyle=face;c.fillRect(0,0,512,224)
    const accent=trail?'#ffa135':sport?'#ff4944':'#63d6ff'
    c.fillStyle=accent;c.font='italic 900 29px Arial';c.fillText('MG67',17,39)
    for(let i=0;i<30;i++){
      c.fillStyle=i>rpm/360?'#39454d':i>23?'#ff3928':accent
      c.fillRect(122+i*12.6,14,10,25)
    }
    c.fillStyle='#f6fafc';c.font='italic 900 154px Arial';c.fillText(String(value),13,184)
    c.font='bold 33px Arial';c.fillText('км/ч',279,181)
    c.fillStyle=braking?'#ff3321':accent;c.fillRect(389,65,108,136)
    c.fillStyle='#101822';c.font='bold 117px Arial';c.fillText(String(gear),411,175)
    display.needsUpdate=true
  }
  update(0,false)
  return {root,update}
}
