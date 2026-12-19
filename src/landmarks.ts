import * as T from 'three'
import {bridge,rail,tunnel,point,frame,length} from './route.ts'
import {Surface,canvasMap,type XYZ} from './graphics.ts'
import {workshop} from './bike.ts'

export function landmarks(scene:T.Scene,stone:T.Texture,enhanced=false){
  const concrete=new T.MeshStandardMaterial({color:0xf9faff,map:stone,bumpMap:stone,bumpScale:.043,roughness:.88,side:T.DoubleSide})
  const steel=new T.MeshStandardMaterial({color:0x9ca5aa,metalness:.63,roughness:.35,side:T.DoubleSide})
  const red=new T.MeshStandardMaterial({color:0xc53725,metalness:.28})
  if(enhanced){
    concrete.color.setHex(0xcabeb2)
    steel.roughness=.46
    red.color.setHex(0xa32d22)
    red.roughness=.42
    red.bumpMap=stone
    red.bumpScale=.003
  }
  const dark=new T.MeshStandardMaterial({color:0x282e36})
  const glow=new T.MeshBasicMaterial({color:0xffdf98})
  const groups:{g:T.Group,start:number,end:number}[]=[]
  function section(start:number,end:number){
    const g=new T.Group()
    scene.add(g);groups.push({g,start,end})
    return g
  }
  function ribbon(g:T.Group,from:number,to:number,profile:number[][],mat:T.Material){
    const surf=new Surface()
    for(let s=from;s<=to;s+=2){
      profile.forEach(([d,h],i)=>surf.vertex(point(s,d,h),i/2,(s-from)/7))
    }
    const mesh=new T.Mesh(surf.grid(profile.length),mat)
    mesh.castShadow=mesh.receiveShadow=true
    g.add(mesh)
  }

  const span=section(...bridge),v=workshop(span)
  ribbon(span,...bridge,[[-5.65,-.13],[-6.3,-.13],[-6.3,-1.7],[6.3,-1.7],[6.3,-.13],[5.65,-.13]],concrete)
  ribbon(span,...bridge,[[-6,.48],[-5.83,.61],[-5.94,.76],[-5.82,.85]],steel)
  for(const s of [816,1008]){
    v.box(point(s,0,-38),[12.6,72.7,4.2],concrete)
    for(const k of [-1,1]){
      v.box(point(s,k*6.9,10),[1.46,25,2.1],red,.07)
      v.box(point(s,k*6.9,22.7),[1.5,.4,2.2],glow)
    }
    for(const y of [15,21])v.box(point(s,0,y),[14.9,1.4,1.6],red,.14)
  }
  function cable(s:number,d:number):XYZ {
    const h=s<816?21*(s-768)/48:s>1008?21*(1056-s)/48:4+17*((s-912)/96)**2
    return point(s,d,h)
  }
  for(let s=768;s<1056;s+=4){
    v.box(point(s,-6,.36),[.14,1.08,.14],steel,0)
    for(const k of [-1,1]){
      const d=k*6.7
      v.rod(cable(s,d),cable(s+4,d),.116,red)
      if(s%8===0&&s>768)v.rod(point(s,d,-.68),cable(s,d),.045,steel)
    }
  }
  v.finish()

  const bore=section(...tunnel),u=workshop(bore)
  // Rock overburden tapers into the hillside behind the portals.
  const crown=new Surface()
  for(let s=tunnel[0]+1;s<tunnel[1];s+=2){
    const t=Math.sin(Math.PI*(s-tunnel[0])/(tunnel[1]-tunnel[0]))
    for(const [x,h] of [[-36,-1],[-28,17+12*t],[-8,10+11*t],[0,10+6*t],[5,8+4*t],[8,3+3*t],[11,-6]]){
      crown.vertex(point(s,x,h+t*Math.sin(.63*s+x)),x/6,s/6)
    }
  }
  const cap=new T.Mesh(crown.grid(7),concrete)
  cap.castShadow=cap.receiveShadow=true
  bore.add(cap)
  const arch=[]
  for(let i=0;i<=24;i++){
    const a=i/24*Math.PI
    arch.push([6.56*Math.cos(a),2.6+6.56*Math.sin(a)])
  }
  const wall=new T.MeshStandardMaterial({map:stone,bumpMap:stone,bumpScale:.037,color:0xb6b8bf,emissive:0x231913,side:T.DoubleSide})
  if(enhanced){
    wall.color.setHex(0xb9c2c8)
    wall.roughness=.67
    wall.bumpScale=.052
    wall.emissive.setHex(0x302a22)
  }
  ribbon(bore,...tunnel,[[6.56,-.6],...arch,[-6.56,-.6]],wall)
  for(const s of tunnel){
    for(let i=1;i<arch.length;i++){
      const [x,y]=arch[i-1],[x2,y2]=arch[i]
      u.rod(point(s,x,y),point(s,x2,y2),.54,concrete,.54,8)
    }
    for(const k of [-1,1]){
      u.box(point(s,7.53*k,1.7),[2.2,4.5,2],concrete)
      u.box(point(s,4.18*k,6.1),[.87,.55,.42],dark)
      u.box(point(s,4.18*k,6.1),[.51,.19,.47],glow)
    }
  }
  ribbon(bore,...tunnel,[[-6.58,1.42],[-5.98,1.25],[-5.68,.22],[-5.62,-.13]],concrete)
  for(let s=tunnel[0];s<tunnel[1];s+=6){
    for(const k of [-1,1]){
      u.box(point(s,k*5.87,4.91),[.22,.16,3.8],glow,.01,[Math.atan(frame(s).grade),0,0])
      u.box(point(s,k*5.76,.85),[.08,.2,.26],glow)
    }
  }
  u.finish()

  const railway=section(rail,rail),r=workshop(railway)
  r.box(point(rail,285,11.74),[790,2,5.4],concrete)
  for(const z of [-1,1])r.box(point(rail- z,285,12.85),[790,.26,.23],steel)
  for(let x=-70;x<680;x+=28){
    r.box(point(rail,x,-90),[3,202,4],concrete)
    r.box(point(rail,x,9.76),[8,2,4.6],concrete,.3)
  }
  r.finish()

  // Cantilevered lake lookout and an alpine lodge on the tangent straight.
  const terrace=section(6018,6200)
  const boards=canvasMap(256,256,c=>{
    c.fillStyle='#be8554';c.fillRect(0,0,256,256)
    for(let j=0;j<12;j++){
      c.fillStyle=j%3?'#ae7244':'#c2895a';c.fillRect(0,j*22,256,20)
      for(let i=0;i<5;i++){
        c.fillStyle='#905d3e';c.fillRect(50+67*Math.sin(i+j),22*j+4*i,84,1)
      }
    }
  })
  const timber=new T.MeshStandardMaterial({color:0xe9c9b6,roughness:.82,map:boards})
  const slate=new T.MeshStandardMaterial({color:0x252731,metalness:.29,roughness:.46})
  const plaster=new T.MeshStandardMaterial({color:0xead8b2})
  const panes=new T.MeshStandardMaterial({color:0x4c5961,metalness:.56,roughness:.18,emissive:0x7d4920})
  for(const [s,deep,wide] of [[6040,7,17],[6170,17,29]]){
    const deck=new T.Group()
    deck.position.set(...point(s,6,-.25));deck.rotation.y=-frame(s).a
    terrace.add(deck)
    const b=workshop(deck)
    b.box([deep/2,0,0],[deep,.44,wide],concrete)
    for(let i=0;i<5;i++){
      const z=wide*(i/4-.5)
      b.box([deep-.7,-9,z],[.43,18,.48],concrete)
      b.rod([deep-.7,-6,z],[deep*.32,-.22,z],.18,steel)
    }
    for(const k of [-1,1]){
      const z=k*wide*.5
      for(let x=0;x<=deep;x+=1.35)b.rod([x,.2,z],[x,1.34,z],.044,slate)
      for(const y of [.68,1.31])b.rod([0,y,z],[deep,y,z],.055,timber)
    }
    if(s===6040){
      for(let i=-8;i<=8;i++)b.rod([deep,.2,i],[deep,1.34,i],.044,slate)
      for(const y of [.7,1.31])b.rod([deep,y,-8.5],[deep,y,8.5],.055,timber)
      for(const z of [-4,3]){
        b.box([3.5,.69,z],[.54,.085,2.4],timber)
        b.box([3.23,1.05,z],[.1,.42,2.4],timber)
        for(const j of [-.88,.88])b.box([3.46,.46,z+j],[.38,.47,.12],slate)
      }
    }else{
      b.box([10,1.95,0],[9,3.54,16],plaster)
      b.box([10,5.08,0],[9.2,2.92,16.2],timber)
      for(let i=0;i<16;i++)b.box([10,6.55+i*.16,0],[9.2-i*.57,.17,16.2],timber)
      for(const k of [-1,1]){
        b.box([10+2.88*k,7.44,0],[6.68,.27,18.55],slate,.015,[0,0,-.51*k])
        for(let i=-8;i<=8;i++)b.box([10+2.88*k,7.59,i],[6.57,.065,.09],steel,.005,[0,0,-.51*k])
        for(const x of [7,10,13])for(const y of [2.05,5.08]){
          b.box([x,y,k*8.15],[1.39,1.58,.15],dark)
          b.box([x,y,k*8.24],[1.18,1.38,.03],panes)
          b.box([x,y,k*8.28],[.09,1.48,.06],plaster)
          b.box([x,y,k*8.28],[1.21,.08,.07],plaster)
          for(const j of [-1,1])b.box([x+j*.92,y,k*8.17],[.4,1.6,.18],timber)
          b.box([x,y-.85,k*8.29],[1.76,.18,.38],timber)
          for(let j=-4;j<=4;j++)b.oval([x+j*.18,y-.69,k*8.34],[.12,.13,.11],red)
        }
      }
      for(let i=-3;i<=3;i++){
        for(const y of [2,5])b.box([5.36,y,i*2.2],[.19,1.65,1.35],panes)
        b.box([4.3,1.98,i*2.2+1],[.22,3.6,.19],timber)
        b.box([4.23,3.04,i*2.2],[.2,.26,.23],glow)
      }
      b.box([4.92,3.67,0],[2.12,.28,17],timber)
      b.box([3.95,4.59,0],[.12,.17,17],timber)
      for(let i=-30;i<=30;i++)b.box([3.95,4.17,i*.28],[.09,.92,.16],timber)
      b.box([12,8.6,4],[.88,2.03,1],concrete)
      b.box([12,9.68,4],[1.1,.14,1.2],slate)
    }
    b.finish()
  }

  const finish=section(length-180,length+50),flags=workshop(finish)
  const flag=new T.MeshBasicMaterial({side:T.DoubleSide,map:canvasMap(128,512,c=>{
    c.fillStyle='#be1a25';c.fillRect(0,0,128,512)
    c.translate(100,480);c.rotate(-Math.PI/2)
    c.fillStyle='white';c.font='italic 900 106px Arial';c.fillText('MG67',64,0)
  })})
  for(let s=length-124;s<length+38;s+=12){
    for(const k of [-1,1]){
      const f=frame(s)
      const pole=k*(6.5+.49*Math.cos(.58))
      flags.rod(point(s-.49*Math.sin(.58),pole,-2.5),point(s-.49*Math.sin(.58),pole,5.9),.056,steel)
      flags.box(point(s,k*6.5,3.87),[1.04,4.16,.045],flag,.01,[0,-f.a+k*.58,0])
    }
  }
  flags.finish()
  return (s:number)=>{
    for(const {g,start,end} of groups)g.visible=s>=start-710&&s<=end+90
  }
}
