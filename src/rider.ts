import * as T from 'three'
import {canvasMap,random,type XYZ} from './graphics.ts'
import type {Model} from './models.ts'
import {workshop} from './workshop.ts'

// Y up, nose along -Z. Anchors measured from each bike in metres, after the half turn.
const fit={
  Adventure:{seat:.93,hip:.267,shoulder:[1.49,.104],elbow:[1.265,.042],grip:[.359,1.257,-.275],peg:[.215,.38,.073],knee:[.241,.795,-.103]},
  Sport:{seat:.844,hip:.26,shoulder:[1.214,-.089],elbow:[1.005,-.054],grip:[.287,.897,-.344],peg:[.18,.404,.17],knee:[.237,.706,-.122]},
  Enduro:{seat:.964,hip:.147,shoulder:[1.54,.063],elbow:[1.372,.064],grip:[.345,1.304,-.238],peg:[.176,.397,.085],knee:[.181,.816,-.203]}
}
type Ring=[number,number,number,number,number]
// Each ring follows the tangent of the centre line. The jacket and limbs
// keep their elliptical cross-sections as the rider folds over the tank.
function loft(rows:Ring[],segments=24){
  const pos:number[]=[],uv:number[]=[],tri:number[]=[]
  const path=rows.map(([x,y,z])=>new T.Vector3(x,y,z))
  for(let i=0;i<rows.length;i++){
    const axis=path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(i-1,0)]).normalize()
    const depth=axis.clone().cross(new T.Vector3(1,0,0)).normalize()
    const across=depth.clone().cross(axis)
    for(let j=0;j<=segments;j++){
      const a=2*Math.PI*j/segments
      const pt=path[i].clone().addScaledVector(across,Math.cos(a)*rows[i][3]).addScaledVector(depth,Math.sin(a)*rows[i][4])
      pos.push(...pt.toArray());uv.push(j/segments,i/(rows.length-1))
      const q=i*(segments+1)+j
      if(i&&j)tri.push(q-segments-2,q-segments-1,q,q-segments-2,q,q-1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(tri);geo.computeVertexNormals()
  return geo
}
export function pilot(model:Model){
  const root=new T.Group(),neck=new T.Group(),w=workshop(root),h=workshop(neck)
  const sport=model==='Sport',trail=model==='Enduro'
  const {seat:y,hip:z,shoulder:[sy,sz],grip:[gx,gy,gz],elbow:[ey,ez],peg:[px,py,pz],knee:[kx,ky,kz]}=fit[model]
  const finish=(color:number,roughness=.63,metalness=.04)=>new T.MeshStandardMaterial({color,roughness,metalness})
  const shell=finish(trail?0xe9e6db:0x1c2028,.265,.32),visor=finish(0x263346,.095,.85)
  const black=finish(0x141519,.58),plate=finish(0x2d3036,.41,.13),trim=finish(0xc8cac4,.45,.25)
  const accent=finish(trail?0xff6513:0xe32a1e,.43),suit=finish(0x34363e,.84),panel=finish(sport?0xc52224:trail?0xa9a497:0x656972,.72)
  const rnd=random(633)
  const seam=finish(0x6a6d75,.79)
  const grain=canvasMap(256,256,c=>{
    c.fillStyle='#eee';c.fillRect(0,0,256,256)
    for(let j=0;j<256;j+=3)for(let i=0;i<256;i+=3){
      c.fillStyle='rgba(0,0,0,'+(.065+rnd()*.3)+')';c.fillRect(i+(j%2),j,2,2)
    }
  })
  grain.repeat.set(3,2)
  suit.map=panel.map=suit.bumpMap=grain;suit.bumpScale=.0006
  const cloth=(rings:Ring[],mat=suit)=>w.part(loft(rings),mat,[0,0,0])
  const curve=(p:XYZ[],r:number,m:T.Material)=>w.part(new T.TubeGeometry(new T.CatmullRomCurve3(p.map(v=>new T.Vector3(...v))),p.length*3,r,6),m,[0,0,0])
  const back=(t:number)=>z+(sz-z)*t
  const high=(t:number)=>y+.085+(sy-y-.085)*t
  const torso=(sections: [number,number,number][],m=suit)=>cloth(sections.map(([t,a,b])=>[0,high(t),back(t),a,b]),m)
  torso([[-.20,.06,.06],[-.12,.166,.134],[.04,.183,.156],[.17,.169,.133],[.22,.176,.144],[.25,.17,.138],[.32,.161,.126],[.57,.182,.137],[.78,.208,.151],[.91,.222,.145],[1,.217,.132],[1.08,.165,.099],[1.14,.09,.079],[1.15,.01,.01]])
  torso([[.11,.178,.15],[.155,.18,.15],[.18,.179,.146]],black)
  torso([[.87,.223,.153],[.99,.23,.142],[1.055,.2,.121],[1.105,.14,.098]],panel)
  torso([[1.04,.115,.098],[1.13,.115,.1],[1.17,.107,.094]],black)
  const bend=Math.atan2(sz-z,sy-y-.085)
  const spine=(x:number,t:number,d:number):XYZ=>[x,high(t)-d*Math.sin(bend),back(t)+d*Math.cos(bend)]
  // Back protector and accordion panels sit proud of the fabric, not the spine.
  w.box(spine(0,.63,.138),[.218,.33,.047],black,.023,[bend,0,0])
  for(let i=0;i<5;i++)w.box(spine(0,.42+i*.087,.164),[.142+i*.006,.027,.009],plate,.004,[bend,0,0])
  const patch=canvasMap(512,160,c=>{
    c.fillStyle='#16171b';c.fillRect(0,0,512,160)
    c.translate(52,0);c.transform(1,0,-.23,1,0,0)
    c.font='900 119px Arial';c.fillStyle='#f3f2ea';c.fillText('MG',15,123)
    c.fillStyle='#f03827';c.fillText('67',212,123);c.fillRect(366,38,19,85);c.fillRect(395,38,11,85)
  })
  const badge=new T.MeshStandardMaterial({map:patch,roughness:.65})
  w.part(new T.PlaneGeometry(.202,.063),badge,spine(0,.86,.166),[bend,0,0])
  const headY=sy+(sport?.166:.229),headZ=sz-(sport?.186:.092)
  neck.position.set(0,headY,headZ);root.add(neck)
  w.rod([0,sy,sz],[0,headY,headZ],.09,black,.078)
  h.part(loft([ [0,-.151,-.035,.081,.099],[0,-.14,-.024,.13,.159],[0,-.097,-.012,.151,.184],[0,-.03,0,.159,.189],[0,.055,0,.16,.187],[0,.11,.008,.142,.159],[0,.15,.014,.101,.122],[0,.175,.02,.046,.054],[0,.18,.02,0,0] ],40),shell,[0,0,0])
  // Curved optical visor and a separate rubber seal. Longitude runs ear to ear.
  function visorStrip(low:number,top:number,r:number,m:T.Material){
    const g=new T.PlaneGeometry(1,1,38,8),p=g.getAttribute('position')
    for(let i=0;i<p.count;i++){
      const a=p.getX(i)*3.02,t=p.getY(i)+.5
      const v=low+(top-low)*t+.019*Math.abs(Math.sin(a))
      p.setXYZ(i,-(.159+r)*Math.sin(a),v,-.019-(.191+r)*Math.cos(a)*(1-2*v*v))
    }
    g.computeVertexNormals();h.part(g,m,[0,0,0])
  }
  visorStrip(-.058,.083,.003,black);visorStrip(-.049,.074,.006,visor)
  h.oval([0,-.093,-.059],[.149,.056,.165],shell)
  for(let i=0;i<3;i++)h.box([0,-.093-i*.008,-.222],[.071-i*.01,.004,.006],plate,.002)
  h.box([0,-.103,-.219],[.079,.024,.017],black,.007)
  h.oval([0,.086,.129],[.137,.025,.077],black,[.31,0,0])
  h.oval([0,.096,.129],[.142,.018,.078],shell,[.31,0,0])
  h.box([0,-.062,.182],[.115,.021,.011],black,.005)
  h.part(new T.PlaneGeometry(.089,.028),badge,[0,.016,.193])
  for(let i=0;i<4;i++)h.box([0,.058-i*.006,.19],[.075-i*.009,.004,.01],black,.002)
  for(const k of [-1,1]){
    h.rod([k*.159,.016,-.023],[k*.173,.016,-.023],.036,black)
    h.rod([k*.173,.016,-.023],[k*.175,.016,-.023],.024,plate)
    h.rod([k*.175,.016,-.023],[k*.177,.016,-.023],.012,black,.012,6)
    h.rod([k*.177,.016,-.023],[k*.178,.016,-.023],.006,trim,.006,6)
    for(let i=0;i<3;i++)h.box([k*(.125-i*.005),-.094,-.163-i*.01],[.01,.026,.004],black,.002,[.23,-k*.68,.12*k])
    h.oval([k*.063,.153,-.044],[.021,.013,.077],black,[.38,0,0])
    for(const [dy,r,m] of [[0,.01,accent],[.024,.005,trim]] as const){
      const path=[[.155,-.009,.023],[.145,-.028,.085],[.11,-.06,.134],[.062,-.073,.161],[.008,-.074,.175]]
      h.part(new T.TubeGeometry(new T.CatmullRomCurve3(path.map(([x,y,z])=>new T.Vector3(x*k,y+dy,z))),20,r,7),m,[0,0,0])
    }
    if(trail)h.oval([k*.056,.101,-.162],[.092,.014,.114],shell,[.13,0,0])
    curve([spine(k*.115,.24,.103),spine(k*.128,.55,.102),spine(k*.152,.9,.119),spine(k*.17,1.01,.091)],.006,black)
    curve([spine(k*.124,.28,.107),spine(k*.139,.59,.099),spine(k*.159,.88,.107)],.0035,trim)
    const hip:XYZ=[.101*k,y+.079,z],knee:XYZ=[kx*k,ky,kz],ankle:XYZ=[px*k,py+.084,pz+.014]
    const shoulder:XYZ=[k*.193,sy,sz],elbow:XYZ=[k*(sport?.346:.368),ey,ez],hand:XYZ=[k*gx,gy,gz]
    function limb(a:XYZ,b:XYZ,rows:number[][],m=suit){
      cloth(rows.map(([t,r,d])=>[a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2]),r,d??r]),m)
    }
    limb(hip,knee,[[-.18,.05],[-.07,.103,.119],[.26,.105,.118],[.64,.092,.094],[.85,.081,.089],[1,.077]])
    // Side piping and a stretch panel above the knee armour.
    const outer=(t:number,d:number):XYZ=>[hip[0]+(knee[0]-hip[0])*t+k*d,hip[1]+(knee[1]-hip[1])*t,hip[2]+(knee[2]-hip[2])*t]
    curve([outer(.09,.101),outer(.29,.111),outer(.51,.103),outer(.71,.091)],.006,black)
    curve([outer(.18,.112),outer(.34,.113),outer(.52,.105),outer(.67,.096)],.0024,trim)
    for(let i=0;i<5;i++){
      const t=.686+i*.034,r=.097-i*.0021
      limb(hip,knee,[[t,r],[t+.014,r+.002],[t+.027,r-.002]],i===0?seam:plate)
    }
    limb(knee,ankle,[[0,.079],[.26,.077],[.52,.068],[1,.052]])
    w.oval(knee,[.085,.095,.092],black)
    w.oval([k*(kx+.056),ky,kz-.037],[.035,.071,.061],plate)
    limb(knee,ankle,[[.34,.075],[.38,.081],[.57,.08],[.79,.062],[1.14,.063]],black)
    for(const t of [.4,.56,.77])limb(knee,ankle,[[t,.081-.03*(t-.4)],[t+.04,.082-.03*(t-.4)]],plate)
    w.box([k*px,py+.019,pz-.04],[.12,.03,.277],black,.013,[-.115,0,0])
    w.oval([k*px,py+.066,pz-.046],[.062,.062,.141],black,[-.15,0,0])
    w.oval([k*px,py+.055,pz-.125],[.065,.044,.068],plate)
    w.oval(shoulder,[.095,.093,.11],panel)
    limb(shoulder,elbow,[[0,.092],[.21,.094],[.36,.091],[.64,.079],[.8,.072],[.86,.079],[.91,.07],[1,.071]])
    limb(shoulder,elbow,[[.275,.096],[.43,.092]],accent)
    limb(shoulder,elbow,[[.436,.093],[.49,.091]],trim)
    w.oval([k*.233,sy+.015,sz],[.058,.077,.089],plate,[0,0,k*.3])
    limb(shoulder,elbow,[[.547,.086],[.583,.087]],black)
    limb(shoulder,elbow,[[.595,.085],[.61,.083]],trim)
    for(let i=0;i<3;i++){
      const t=.68+i*.046
      limb(shoulder,elbow,[[t,.078],[t+.017,.081],[t+.034,.076]],plate)
    }
    w.oval(elbow,[.077,.079,.079],black)
    w.oval([elbow[0]+k*.056,ey+.003,ez],[.032,.061,.061],plate)
    for(let i=0;i<3;i++)w.box([elbow[0]+k*.086,ey+.017-.015*i,ez],[.005,.006,.049],black,.002,[-.29,0,0])
    limb(elbow,hand,[[0,.07],[.17,.077],[.25,.072],[.32,.073],[.59,.057],[.82,.046],[1,.041]])
    limb(elbow,hand,[[.54,.063],[.59,.066],[.83,.051],[1,.045]],black)
    limb(elbow,hand,[[.6,.066],[.65,.064]],plate)
    limb(elbow,hand,[[.665,.063],[.69,.062]],trim)
    limb(elbow,hand,[[.7,.062],[.755,.059]],black)
    w.oval([hand[0],gy+.026,gz+.01],[.067,.044,.062],black)
    w.oval([hand[0],gy+.058,gz+.011],[.055,.017,.036],plate)
    for(let j=0;j<4;j++){
      const dx=(j-1.5)*.026,x=k*(gx+dx),u=gz+dx*.35
      curve([[x,gy+.053,u],[x,gy+.034,u-.036],[x,gy-.004,u-.041],[x,gy-.028,u-.022]],.013,black)
    }
    w.oval([hand[0]-.042*k,gy-.009,gz+.026],[.023,.022,.04],black)
  }
  w.finish();h.finish()
  return {root,neck}
}
