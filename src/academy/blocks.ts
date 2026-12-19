import * as T from 'three'
import {canvasMap,random} from '../graphics.ts'
import type {SharedSurfaces} from '../materials.ts'
import {quality} from '../quality.ts'

const stores=[
  ['ПЕКАРНЯ','#763d2d'],['КНИГИ','#273849'],['ЦВЕТЫ','#38574e'],['КОФЕ','#38312c'],
  ['ТКАНИ','#915341'],['КЕРАМИКА','#34474a'],['АТЕЛЬЕ','#5d4140'],['ГАСТРОНОМ','#294a51']
]

// Bakery, library, florist, cafe and tailor's shop. Two neighbouring bays
// usually show different interiors; a separate pane is reserved for doors.
function display(c:CanvasRenderingContext2D,rng:()=>number,tile:number){
  c.fillStyle=['#523529','#473730','#35443d','#563b30','#65534a','#302d29','#252a2c'][tile-5]
  c.fillRect(0,0,256,256)
  c.fillStyle='#ffddb0';c.fillRect(18,23,220,4)
  const glow=c.createLinearGradient(0,23,0,116)
  glow.addColorStop(0,'#ffb35a9c');glow.addColorStop(1,'#77452f00')
  c.fillStyle=glow;c.fillRect(18,27,220,96)
  if(tile===11){
    c.fillStyle='#121923';c.fillRect(0,74,256,182)
    c.strokeStyle='#bbb8b1';c.lineWidth=2;c.strokeRect(151,103,67,54)
    c.fillStyle='#d3c7b1';c.font='bold 14px Arial';c.fillText('9 – 21',165,136)
    return
  }
  if(tile===5||tile===6){
    for(let j=0;j<3;j++){
      c.fillStyle='#966344';c.fillRect(17,130+39*j,222,4)
      for(let k=0;k<16;k++){
        c.fillStyle=['#bd7556','#d6ae81','#dfdac1','#576451','#654134'][Math.floor(rng()*5)]
        if(tile===6)c.fillRect(21+k*13,130+39*j,6+6*rng(),-9-rng()*21)
        else{
          c.fillStyle=k%2?'#f0be65':'#c38843'
          c.beginPath();c.ellipse(20+k*14,115+39*j,6,16,.47,0,Math.PI*2);c.fill()
        }
      }
    }
  }else if(tile===7){
    for(let j=0;j<5;j++){
      const x=j*47+31,y=201-rng()*56
      c.fillStyle='#b78461';c.fillRect(x-13,y,26,34)
      for(let k=0;k<45;k++){
        c.fillStyle=['#a2ac5c','#567342','#667033','#3c5a36','#89a96b','#f2cea7'][k%6]
        c.beginPath();c.ellipse(x+rng()*60-30,y-rng()*88,5,11,rng()*Math.PI,0,Math.PI*2);c.fill()
      }
    }
  }else if(tile===9){
    for(const x of [68,184]){
      c.fillStyle=x===68?'#ba7047':'#eadbbe'
      c.beginPath();c.ellipse(x,99,16,22,0,0,Math.PI*2);c.fill()
      c.beginPath();c.moveTo(x-25,123);c.lineTo(x+25,123);c.lineTo(x+38,219)
      c.lineTo(x-38,219);c.fill()
    }
  }else{
    for(const x of [48,174,217]){
      const h=78+43*rng()
      c.fillStyle='#352920';c.fillRect(x,0,3,h)
      c.fillStyle='#ffe2ad';c.beginPath();c.arc(x,h,13,0,Math.PI*2);c.fill()
    }
    c.fillStyle='#251e1a';c.fillRect(0,174,256,82)
    c.fillStyle='#cf9e68';c.fillRect(9,170,237,7)
    for(let j=0;j<19;j++)c.fillRect(14+j*12,181,4,73)
    if(tile===10){
      c.fillStyle='#8c4937';c.fillRect(27,65,68,88)
      c.fillStyle='#f9dec3';c.font='bold 24px Georgia';c.fillText('≈',48,114)
    }
  }
}

// Twelve panes and eight fascia boards share one atlas. Glass is inset
// behind the geometry of the sill and the jambs, with a different room in
// each bay so the whole street never repeats as a single texture.
function windows(){
  const rng=random(273)
  return canvasMap(1024,1024,c=>{
    for(let i=0;i<12;i++){
      c.save()
      c.translate(i%4*256,Math.floor(i/4)*256)
      c.beginPath();c.rect(0,0,256,256);c.clip()
      const shop=i>=5
      c.fillStyle=shop?'#241f1d':['#212e38','#2e353c','#504432','#28323b'][i%4]
      c.fillRect(0,0,256,256)
      if(shop){
        display(c,rng,i)
      }else{
        const depth=12+rng()*161
        c.fillStyle=i%2?'#736c67':'#c4baaa';c.fillRect(0,0,256,depth)
        c.fillStyle='#151c2766'
        for(let j=0;j<depth;j+=6)c.fillRect(0,j,256,2)
        for(const x of [0,256])for(let j=0;j<15;j++){
          c.fillStyle=['#d0bfa966','#b4aa9944','#dddace55','#1b182844'][j%4]
          c.fillRect(x+(x?-j*4:j*4),0,4,256)
        }
      }
      const reflected=c.createLinearGradient(0,0,0,256)
      reflected.addColorStop(0,shop?'#8497ab60':'#acc4d7cc')
      reflected.addColorStop(1,shop?'#26374532':'#20334266')
      c.fillStyle=reflected;c.fillRect(0,0,256,256)
      c.fillStyle=shop?'#142c4050':'#142c4099'
      for(let j=0;j<3;j++)c.fillRect(j*99-12,54+154*rng(),99,215)
      c.fillStyle='#101921';c.fillRect(0,0,256,17)
      c.fillStyle=shop?'#161c20':i%2?'#786353':'#d7d4cb'
      c.fillRect(shop?126:89,0,7,256);c.fillRect(0,shop?58:77,256,6)
      if(i===2||i===4)c.fillRect(168,0,7,256)
      c.strokeStyle='#1f262b';c.lineWidth=13;c.strokeRect(0,0,256,256)
      c.restore()
    }
    stores.forEach(([text,color],i)=>{
      const x=(i%2)*512,y=768+Math.floor(i/2)*64
      c.fillStyle=color;c.fillRect(x,y,512,64)
      c.fillStyle='#ffedcd';c.textAlign='center';c.font='bold 39px Arial'
      c.fillText(text.split('').join(' '),x+256,y+46)
    })
  })
}

type Batch={matrices:number[],colors:number[]}
const bucket=():Batch=>({matrices:[],colors:[]})
const iron=0x343b40,sandstone=0xe5dac1,slate=0x50555a
const styles=[
  {wall:0xe6d4ad,trim:0xf9eed7,awning:0x653a2d},
  {wall:0xb77859,trim:0xd9c8ac,awning:0x26433e},
  {wall:0x919ca1,trim:0x38414a,awning:0x293740},
  {wall:0xd4c9b8,trim:0xfbedd7,awning:0x344c50}
]

// One section contains several adjoining buildings. The shell shades the
// roadway, while small details are culled together and never cast shadows.
export function blocks(scene:T.Scene,m:SharedSurfaces,id:string){
  const cube=new T.BoxGeometry()
  const stone=new T.MeshStandardMaterial({map:m.concrete,roughness:.89})
  stone.onBeforeCompile=shader=>{
    // Preserve the concrete grain in metres, including long cornices.
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      vec3 site=(instanceMatrix*vec4(position,1.)).xyz;
      vec3 axis=abs(normalize(mat3(instanceMatrix)*normal));
      vMapUv=(axis.y>.5?site.xz:axis.x>.5?site.zy:site.xy)*.21;
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      diffuseColor.rgb*=mix(vec3(1.),texture2D(map,vMapUv).rgb,.45);
    `)
  }
  const atlas=windows()
  const glass=new T.MeshStandardMaterial({map:atlas,roughness:.28,metalness:.22,
    emissiveMap:atlas,emissive:0xffffff,emissiveIntensity:.23})
  const solid=new T.MeshLambertMaterial()
  const transform=new T.Object3D(),color=new T.Color()
  const budget=quality()
  const sections:{body:T.InstancedMesh,detail:T.InstancedMesh,min:number,max:number}[]=[]
  const seed=Number(id)
  function section(min:number,max:number){
    const body=bucket(),detail=bucket()
    const verts:number[]=[],uv:number[]=[],indices:number[]=[]
    function box(batch:Batch,x:number,y:number,z:number,w:number,h:number,d:number,tint:number,yaw=0,tilt=0){
      transform.position.set(x,y,z);transform.scale.set(w,h,d)
      transform.rotation.set(tilt,yaw,0,'YXZ');transform.updateMatrix()
      transform.matrix.toArray(batch.matrices,batch.matrices.length)
      color.set(tint).toArray(batch.colors,batch.colors.length)
    }
    // Coordinates in a wall's tangent frame. +p projects out into the street.
    function frontage(x:number,z:number,nx:number,nz:number,width:number,storeys:number,style:number,tenant:number,near:boolean){
      const rand=random(Math.floor(157*x+2167*z+3291*seed))
      const yaw=Math.atan2(nx,nz)
      function part(u:number,y:number,p:number,w:number,h:number,d:number,tint:number,fine=false,tilt=0){
        box(fine?detail:body,x+u*nz+p*nx,y,z-u*nx+p*nz,w,h,d,tint,yaw,tilt)
      }
      function pane(u:number,y:number,p:number,w:number,h:number,tile:number){
        const mark=tile>=12,i=mark?tile-12:tile
        const du=mark?512:256,dv=mark?64:256
        const s=(i*du)%1024,t=(mark?768:0)+Math.floor(i*du/1024)*dv
        const first=verts.length/3
        for(const [a,b] of [[0,0],[1,0],[1,1],[0,1]]){
          const dx=u+w*(a-.5)
          verts.push(x+dx*nz+p*nx,y+(b-.5)*h,z-dx*nx+p*nz)
          uv.push((s+3+a*(du-6))/1024,1-(t+3+(1-b)*(dv-6))/1024)
        }
        indices.push(first,first+1,first+2,first,first+2,first+3)
      }
      const {trim,awning}=styles[style],modern=style===2
      const bays=Math.round(width/(modern?3.8:3.18)),step=width/bays
      const top=4+3.16*storeys
      part(0,1.97,.055,width,3.94,.13,modern?iron:0xad9d89)
      part(0,.27,.15,width,.54,.32,slate)
      part(0,3.96,.14,width+.22,.22,.46,trim)
      part(0,top-.24,.2,width+.42,.37,.45,trim)
      part(0,top+.035,.21,width+.54,.11,.58,slate)
      if(!modern)part(0,top-.58,.12,width+.18,.13,.29,trim)
      for(let i=0;i<bays;i++){
        const u=(i+.5)*step-width*.5,door=i===Math.floor(bays*.5)
        const arch=style===0&&i%2===0
        const w=modern?step-.22:arch?1.86:1.55
        const jamb=u-step/2+.11
        part(jamb,2,.19,.3,3.95,.36,trim)
        part(u,1.8,.14,step-.26,2.77,.14,iron)
        const displayTile=[5,6,7,8,9,10,9,5][tenant]
        const sideTile=tenant%2?7:10
        pane(u,door?1.65:1.81,.223,step-.44,door?2.91:2.55,door?11:i%3===0?sideTile:displayTile)
        if(near){
          part(u,1.78,.225,.064,2.66,.08,iron,true)
          if(door){
            for(let j=0;j<2;j++)part(u,.188+j*.085,.52-j*.18,step-.26,.095,.85-j*.3,0x948f86,true)
            for(const side of [-1,1])part(u+.13*side,1.37,.29,.034,.64,.053,0xc0ad83,true)
          }else if(!modern&&tenant!==1&&tenant!==6){
            // Separate canvas valances with a return above each display.
            part(u,3.01,.71,step-.34,.074,1.21,awning,false,.32)
            part(u,2.73,1.25,step-.34,.21,.076,awning,true)
            part(u,2.65,1.294,step-.34,.028,.012,sandstone,true)
            if(tenant===0||tenant===4)for(let stripe=-2;stripe<=2;stripe++)
              part(u+stripe*.45,3.052,.71,.12,.012,1.21,0xd7b990,true,.32)
          }else{
            part(u,3.18,.38,step-.3,.096,.52,iron,true)
            part(u,3.12,.53,step-.44,.035,.06,sandstone,true)
          }
        }
        for(let level=0;level<storeys;level++){
          const y=5.56+3.16*level,h=modern?2.72:arch?2.13:1.98
          const balcony=near&&level<4&&i%3===1&&style!==0
          part(u,y,.037,w+.18,h+.2,.12,trim)
          pane(u,y,.109,w,h,Math.floor(rand()*5))
          if(!near)continue
          part(u,y+h/2+.12,.14,w+.34,.15,.25,trim,true)
          if(arch)part(u,y+h/2+.25,.13,w+.52,.085,.36,sandstone,true)
          if(balcony){
            part(u,y-h/2-.13,.56,w+.55,.18,1.27,trim)
            part(u,y-h/2+.85,1.16,w+.55,.065,.09,iron,true)
            for(let j=0;j<=8;j++)part(u+(j/8-.5)*(w+.51),y-h/2+.4,1.16,.038,.9,.038,iron,true)
            for(const side of [-1,1])part(u+(w+.5)*side*.5,y-h/2+.85,.65,.065,.06,1.06,iron,true)
          }else part(u,y-h/2-.1,.18,w+.32,.105,.36,trim,true)
          if(modern)part(jamb,y,.19,.14,3.16,.35,trim,true)
        }
      }
      if(near&&!modern){
        for(const side of [-1,1]){
          const u=side*(width/2-.23)
          part(u,top*.5,.269,.079,top,.09,0x716c5f,true)
          for(let j=0;j<12;j++)part(u-side*.185,4.3+j*.58,.07,j%2?.63:.88,.535,.19,trim,true)
        }
      }
      const sign=Math.min(width*.67,5.1)
      part(0,3.52,.23,sign+.08,.69,.22,iron)
      pane(0,3.52,.355,sign,.615,12+tenant)
    }
    function house(x:number,z:number,w:number,d:number,floors:number,style:number,tenant:number,roadSide:number,end:number,near:boolean){
      const height=4+floors*3.16
      box(body,x,height/2,z,w,height,d,styles[style].wall)
      box(body,x,height+.13,z,w-.3,.26,d-.3,slate)
      box(body,x+1,height+.85,z-1,w*.41,1.65,d*.38,0x746e64)
      if(near){
        for(const k of [-1,1]){
          box(body,x-3,height+1.16,z+k*2,1.1,2.32,1.32,sandstone)
          box(detail,x-3,height+2.35,z+k*2,1.32,.16,1.57,iron)
          for(let j=0;j<5;j++)box(detail,x-3,height+1.69+j*.12,z+k*2,1.15,.048,1.38,iron)
        }
      }
      const driveway=id==='008'&&roadSide>0&&Math.abs(z)===9
      if(roadSide)frontage(x-roadSide*w/2,z,-roadSide,0,driveway?d-2:d,floors,style,tenant,near)
      if(end)frontage(x,z-end*d/2,0,-end,w,floors,style,tenant,near)
    }
    function finish(){
      function build(batch:Batch,mat:T.Material){
        const mesh=new T.InstancedMesh(cube,mat,batch.matrices.length/16)
        mesh.instanceMatrix.array.set(batch.matrices)
        mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(batch.colors),3)
        mesh.receiveShadow=true
        scene.add(mesh)
        return mesh
      }
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      geo.setIndex(indices);geo.computeVertexNormals()
      const windows=new T.Mesh(geo,glass)
      windows.receiveShadow=true;scene.add(windows)
      sections.push({body:build(body,stone),detail:build(detail,solid),min,max})
    }
    return {house,finish}
  }

  const junction=id==='001'||id==='005'
  if(!junction){
    const infill=section(-14,14)
    for(const side of [-1,1]){
      if(side>0&&id==='008'){
        // Keep the existing eight-metre access lane and the two inner
        // corners at (14, ±4). No trim projects into the emerging car's path.
        for(const end of [-1,1])infill.house(19,9*end,10,10,3,end>0?1:0,end>0?1:4,side,0,true)
        infill.house(51,0,12,25,5,2,3,side,0,false)
      }else{
        const style=(seed+Number(side>0))%4
        infill.house(side*20,0,12,27.88,3+(seed%3),style,(seed+side+2)%8,side,0,true)
      }
    }
    infill.finish()
  }
  for(const end of [-1,1]){
    const corner=section(end*24-24,end*24+24)
    const avenue=section(end*74-40,end*74+40)
    for(const side of [-1,1]){
      const block=Number(side>0)+2*Number(end>0)
      const theme=(block+seed-1)%4
      const shop=(block*3+seed-1)%8
      corner.house(side*21,end*24,14,20,[4,5,4,6][theme],theme,shop,side,junction?end:0,true)
      if(junction){
        corner.house(side*39,end*21,21.8,14,3+theme,(theme+1)%4,(shop+1)%8,0,end,true)
        corner.house(side*61,end*21,21.8,14,4,(theme+3)%4,(shop+2)%8,0,end,false)
      }
      for(let j=0;j<4;j++){
        const style=(theme+j+1)%4
        avenue.house(side*(21.32+.41*(j%2)),end*(44+20*j),14,19.86,3+(style+1)%4,
          style,(shop+2+j)%8,side,0,end>0&&j<3)
      }
      // Staggered skyline beyond the drivable city grid.
      for(let j=0;j<3;j++)avenue.house(side*(9+18*j),end*(128+6*j),17.8,12,6+(theme+j)%5,
        (theme+j+2)%4,(shop+3)%8,0,end,false)
    }
    corner.finish();avenue.finish()
  }
  return (z:number)=>{
    for(const group of sections){
      const distance=Math.max(group.min-z,z-group.max)
      group.body.castShadow=distance<37
      group.detail.visible=distance<(budget==='Low'?27:budget==='High'?83:54)
    }
  }
}
