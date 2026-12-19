import * as T from 'three'
import {Surface,noise,random} from './graphics.ts'
import {autumn,winter} from './routes.ts'
import {frame} from './route.ts'
import {ranges,type loadRelief} from './ranges.ts'

const vertexShader=`
varying vec3 world;
varying vec3 rockCoord;
void main(){
 rockCoord=position;
 world=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`
const common=`
varying vec3 world;
varying vec3 rockCoord;
uniform sampler2D grain;
uniform sampler2D panorama;
uniform float day;
uniform vec3 sun;
float n(vec2 p){return texture2D(grain,p/256.).r;}
float fbm(vec2 p){
 return .52*n(p)+.255*n(p*2.13)+.13*n(p*4.21)+.065*n(p*8.46)+.03*n(p*17.16);
}
vec3 haze(vec3 d){
 if(day>.5)return vec3(.69,.789,.875);
 float i=max(0.,dot(d,sun));
 return mix(vec3(.63,.703,.796),vec3(.99,.702,.455),pow(i,3.)) + vec3(.13,.135,.09)*pow(i,22.);
}
vec3 glare(vec3 d){
 float r=length(d-sun);
 return vec3(1.,.57,.2)*(.37*exp(-r*10.)+.65*exp(-r*41.));
}`
export function landscape(scene:T.Scene,panorama:T.Texture,relief?:Awaited<ReturnType<typeof loadRelief>>,stone?:T.Texture){
  const rand=random(324)
  const grain=new T.DataTexture(Uint8Array.from({length:65536},()=>rand()*255),256,256,T.RedFormat)
  grain.magFilter=grain.minFilter=T.LinearFilter
  grain.wrapS=grain.wrapT=T.RepeatWrapping
  grain.needsUpdate=true
  const uniforms={
    grain:{value:grain},panorama:{value:panorama},
    day:{value:0},sun:{value:new T.Vector3(.415,.174,-1).normalize()}
  }
  const sky=new T.Mesh(new T.SphereGeometry(9800,48,32),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,vertexShader,fragmentShader:common+`
    void main(){
      vec3 d=normalize(world-cameraPosition);
      // In Qwantani the sun is at pixel 1228,477. Align with the light
      // and lift it just above the saddle for the opening vista.
      float u=.59961+(atan(d.z,d.x)+1.1774)/6.283185;
      float v=.5+asin(clamp(d.y,-1.,1.))*.31831-.017;
      vec3 raw=texture2D(panorama,vec2(u,v)).rgb;
      vec3 col=pow(raw/(raw+vec3(1.8,2.52,3.21)),vec3(.59));
      vec2 p=d.xz/(max(.0,d.y)+.062)*vec2(1.9,1.42);
      float cloud=fbm(p+vec2(fbm(2.*p),fbm(p+18.))*.74);
      float rim=fbm(p*5.7+cloud*.9);
      float alpha=smoothstep(.494,.637,cloud+.23*(rim-.5));
      vec3 tint=mix(vec3(1.,.693,.459),vec3(.393,.33,.401),smoothstep(.48,.673,cloud));
      col=mix(col,tint,alpha*.72*smoothstep(.02,.18,d.y));
      col=mix(haze(d),col,smoothstep(-.02,.108,d.y));
      if(day>.5){
        col=mix(vec3(.744,.827,.91),vec3(.113,.392,.706),1.-exp(-max(0.,d.y)*4.5));
        col=mix(col,vec3(.98,.99,1.)-.18*smoothstep(.57,.74,cloud),alpha*.85);
      }
      float dist=length(d-sun);
      col+=glare(d)*.43+vec3(1.,.91,.73)*(1.-smoothstep(.010,.012,dist));
      gl_FragColor=vec4(col,1.);
    }`
  }))
  // Draw only the pixels that remain uncovered after the opaque terrain.
  sky.renderOrder=10
  scene.add(sky)

  // Irregular concentric ridges, with the snow line broken up by steep faces.
  const rock=new T.ShaderMaterial({side:T.DoubleSide,uniforms,vertexShader,fragmentShader:common+`
    void main(){
      vec3 d=normalize(world-cameraPosition);
      vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
      vec2 p=(rockCoord.xz+rockCoord.y*vec2(.31,.43))*.018;
      float v=fbm(p);
      float rocks=fbm(vec2(p.x*3.,p.y*.83)+v*1.9);
      float cracks=fbm(p*6.+rocks*2.7);
      float light=smoothstep(-.14,.91,dot(normal,normalize(vec3(.82,.48,-.31)))+.75*(rocks-.5));
      float slope=1.-abs(normal.y);
      float elevation=rockCoord.y+158.*(v-.5)+213.*(rocks-.5)+174.*(cracks-.5);
      float snow=smoothstep(290.,361.,elevation-570.*slope+165.*(v-.5));
      vec3 col=mix(vec3(.077,.116,.184),vec3(.68,.426,.286),light)*(.22+.89*v+.62*cracks);
      col=mix(col,vec3(.427,.531,.695)+vec3(.69,.405,.198)*light,snow);
      vec3 lower=mix(vec3(.036,.073,.098),vec3(.254,.264,.17),rocks*cracks*2.);
      col=mix(lower*(.4+light+v*.63),col,smoothstep(45.,243.,elevation));
      col=mix(col,col*vec3(.82,1.,1.16)+vec3(.073,.099,.098),day);
      float t=length(world-cameraPosition);
      float fog=1.-exp(-t*.000116*clamp(1.26-rockCoord.y*.0014,.48,1.8));
      vec3 mist=mix(vec3(.484,.549,.66),haze(d),.41);
      col=mix(col,mist,fog);
      float cloudbank=(1.-smoothstep(10.,97.,abs(rockCoord.y+53.+120.*(rocks-.5))));
      col=mix(col,haze(d),.25*(1.-smoothstep(-95.,187.,rockCoord.y+rocks*65.)));
      col=mix(col,mist+vec3(.15,.102,.056),cloudbank*smoothstep(.34,.62,v+cracks*.21)*.48);
      gl_FragColor=vec4(col+glare(d)*.79,1.);
    }`})
  if(relief&&stone)ranges(scene,relief,uniforms,common,stone)
  else for(const [radius,base,height] of [[5100,105,719],[3100,-83,465],[1780,-154,317]]){
    // Separate bounds allow frustum culling on the back of the massif.
    for(let slice=0;slice<12;slice++){
      const surf=new Surface(),cols=radius>4000?111:58
      for(let row=0;row<48;row++)for(let i=0;i<cols;i++){
        const a=(slice+i/(cols-1))*Math.PI/6
        const r=radius*(.54+row*.016)
        const x=Math.sin(a)*r,z=-Math.cos(a)*r
        const u=x/960,v=z/960
        // Warp drainage lines before accumulating successively smaller ridges.
        const bend=noise(u*2,v*2)-.5
        let f=0,weight=1
        for(let j=1;j<=64;j*=2){
          const ridge=1-Math.abs(2*noise((u+.17*bend)*j,(v-.11*bend)*j)-1)
          f+=ridge*ridge*weight/Math.pow(j,.79)
          weight=.28+.72*ridge
        }
        const saddle=Math.exp(-((a-.398)**2)/.014)
        const peak=(angle:number,width:number)=>Math.exp(-Math.abs(2*Math.sin((a-angle)*.5))/width)
        const massif=.68+peak(.735,.155)*.99+peak(5.96,.21)*.83+peak(.051,.125)*.69+peak(1.38,.26)
        const spine=31+9*bend+3*Math.sin(a*7)
        const section=Math.exp(-((row-spine)**2)/185)
        const amp=(.32+.23*f+.428*noise(u*.86,v*.86))*massif*section
        const y=base+height*amp*(1-.71*saddle)-(1-Math.min(1,row/32))*510
        surf.vertex([x,y,z],0,0)
      }
      const mesh=new T.Mesh(surf.grid(cols),rock)
      mesh.renderOrder=8
      mesh.userData.parallax=1-radius/6200
      scene.add(mesh)
      mesh.name='ridge'
    }
  }
  const ridges=scene.children.filter(c=>c.name==='ridge')
  const origin=frame(0)
  const valley=new T.ShaderMaterial({side:T.DoubleSide,uniforms,vertexShader,fragmentShader:common+`
    void main(){
      vec3 d=normalize(world-cameraPosition);
      vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
      vec2 p=world.xz*.052+world.y*.025;
      float v=fbm(p);
      float trees=fbm(p*2.7+v);
      float light=max(0.,dot(normal,normalize(vec3(.71,.42,-.45)))+.43*(trees-.5));
      vec3 forest=mix(vec3(.049,.092,.081),vec3(.317,.337,.15),smoothstep(.35,.76,v+trees*.22));
      vec3 c=mix(forest,vec3(.376,.326,.266),smoothstep(.24,.76,1.-normal.y+.58*(v-.5)));
      c*=(.37+.97*light)*(.58+trees*.81);
      float dist=length(world-cameraPosition);
      float fog=1.-exp(-dist*.00054);
      // Wisps in the valley floor, with a second layer of distant pine colour.
      float mistLine=1.-smoothstep(4.,72.,abs(world.y+66.+(v-.5)*68.));
      fog+=.34*mistLine*smoothstep(.35,.68,trees)*smoothstep(80.,415.,dist);
      vec3 mist=mix(vec3(.51,.514,.613),haze(d),.43);
      gl_FragColor=vec4(mix(c,mist,fog)+glare(d)*.5,1.);
    }`})
  if(relief){
    valley.defines={AUTUMN:Number(autumn),WINTER:Number(winter)}
    valley.vertexShader=vertexShader.replace('rockCoord=position;', 'rockCoord=vec3(uv,0.);')
    valley.fragmentShader=common+`
    void main(){
      vec3 d=normalize(world-cameraPosition);
      vec3 normal=normalize(cross(dFdx(world),dFdy(world)));
      vec2 p=world.xz*.084+vec2(.073,-.052)*world.y;
      float stand=fbm(p*.34),tree=fbm(p*3.+stand);
      float light=smoothstep(-.28,.82,dot(normal,sun)+tree-.54);
      vec3 color=mix(vec3(.021,.071,.074),vec3(.204,.226,.098),smoothstep(.26,.85,stand));
      vec3 nearTint=vec3(.23,.243,.142);
      #if AUTUMN
        color=mix(color,vec3(.47,.237,.081),smoothstep(.38,.76,stand+.14*tree));
        nearTint=vec3(.285,.192,.099);
      #elif WINTER
        float cover=smoothstep(.57,.98,normal.y+stand*.34+world.y*.00086+tree*.42-.29);
        color=mix(color,vec3(.68,.76,.82),cover);
        nearTint=vec3(.72,.76,.83);
      #endif
      color*= (.42+tree*1.01)*(.61+light*.85);
      float dist=length(world-cameraPosition);
      vec3 mist=mix(vec3(.43,.5,.61),haze(d),.32);
      float vapour=(1.-smoothstep(6.,59.,abs(world.y+54.+(stand-.5)*88.)))*smoothstep(.36,.8,tree);
      vec3 farColor=mix(color,mist,1.-exp(-min(dist,1560.)*.00055))+glare(d)*.46+vapour*.125;
      // Match the near hillside's FogExp2 along the 95 m overlap, then
      // transition to the lighter aerial perspective of the far bank.
      float depth=(viewMatrix*vec4(world,1.)).z*mix(.00184,.00142,day);
      vec3 air=mix(vec3(.62,.65,.72),vec3(.675,.77,.843),day);
      #if AUTUMN
        depth=(viewMatrix*vec4(world,1.)).z*mix(.00143,.00126,day);
        air=mix(vec3(.74,.714,.706),vec3(.769,.824,.843),day);
      #elif WINTER
        depth=(viewMatrix*vec4(world,1.)).z*mix(.00142,.00119,day);
        air=mix(vec3(.694,.757,.835),vec3(.757,.831,.898),day);
      #endif
      vec3 hillside=mix(nearTint*(.78+.46*tree),air,1.-exp(-depth*depth));
      gl_FragColor=vec4(mix(hillside,farColor,smoothstep(98.,302.,rockCoord.x)),1.);
    }`
  }
  function update(cam:T.Camera){
    sky.position.copy(cam.position)
    for(const m of ridges){
      const parallax=.026*m.userData.parallax
      m.position.set(cam.position.x*(1-parallax),origin.y+(cam.position.y-origin.y)*.65,cam.position.z*(1-parallax))
    }
  }
  function daylight(day:boolean){
    uniforms.day.value=Number(day)
    uniforms.sun.value.set(.415,day?.93:.174,-1).normalize()
  }
  return Object.assign(update,{valley,daylight})
}
