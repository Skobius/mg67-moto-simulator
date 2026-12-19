import * as T from 'three'
import {winter,autumn} from './routes.ts'
import {Surface} from './graphics.ts'

// Shift the pass and the reflected skyline by exactly the same samples.
const offset=winter?384:autumn?1432:0
const scale=winter?1.13:autumn?.74:1
const summit=(value:number)=>(value*12-720)*scale

// North Cascades elevation profiles, remapped into two continuous curved
// mountain ranges. The red channel is elevation, green/blue are slopes.
export async function loadRelief(){
  const texture=await new T.TextureLoader().loadAsync(import.meta.env.BASE_URL+'nature/relief.png')
  texture.flipY=false
  texture.wrapS=T.RepeatWrapping
  const canvas=document.createElement('canvas')
  canvas.width=2048;canvas.height=320
  const c=canvas.getContext('2d')!
  c.drawImage(texture.image,0,0)
  const data=c.getImageData(0,0,2048,320).data
  // Elevation angle of the highest visible sample per azimuth. The lake
  // can reflect the mountain silhouette without a second scene pass.
  const profile=new Uint8Array(2048)
  for(let i=0;i<2048;i++)for(let row=0;row<160;row+=3){
    const height=summit(data[4*(row*2048+(i+offset)%2048)])
    const angle=Math.atan2(height+62,4150+row*18)
    if(angle>0)profile[i]=Math.max(profile[i],Math.round(angle*510))
  }
  const skyline=new T.DataTexture(profile,2048,1,T.RedFormat)
  skyline.wrapS=T.RepeatWrapping
  skyline.minFilter=skyline.magFilter=T.LinearFilter
  skyline.needsUpdate=true
  return {texture,data,skyline}
}

export function ranges(scene:T.Scene,relief:Awaited<ReturnType<typeof loadRelief>>,
  shared:Record<string,T.IUniform>,common:string,rock:T.Texture){
  const material=new T.ShaderMaterial({
    defines:{WINTER:Number(winter),AUTUMN:Number(autumn)},side:T.DoubleSide,uniforms:{...shared,relief:{value:relief.texture},stone:{value:rock}},
    vertexShader:`
      varying vec3 world,vLocal;
      varying vec2 slopeUV;
      void main(){
        slopeUV=uv; vLocal=position;
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:common+`
    varying vec3 vLocal;
    varying vec2 slopeUV;
    uniform sampler2D relief,stone;
    void main(){
      vec3 eye=world-cameraPosition,d=normalize(eye);
      vec3 field=texture2D(relief,slopeUV).rgb;
      float nearBand=step(.5,slopeUV.y);
      vec2 outwards=normalize(vLocal.xz);
      vec2 slopes=(field.gb-vec2(.502))*3.65;
      vec2 perp=vec2(-outwards.y,outwards.x);
      vec2 flanks=perp*slopes.x+outwards*slopes.y;
      vec3 normal=normalize(vec3(flanks.x,1.,flanks.y));
      float height=vLocal.y;
      vec2 p=vec2(slopeUV.x*1680.+vLocal.y*.026,vLocal.y*.128+dot(outwards,vLocal.xz)*.042);
      float drift=fbm(p*.15+vec2(.013*height,.0));
      float dust=n(p*1.67);
      vec3 rockSample=texture2D(stone,p*.037+vec2(.035*drift)).rgb;
      float detail=clamp(dot(rockSample,vec3(.69,1.15,.42)),.08,1.5);
      float light=smoothstep(-.02,.58,dot(normal,normalize(sun+vec3(.92,.10,.9)))+.3*(dust-.5));
      float strata=fbm(vec2(p.x*.57+p.y*.23,p.y*.31)+drift*2.);
      float cover=height-(1.-normal.y)*741.+(drift-.48)*482.+(strata-.5)*760.+(dust-.5)*143.-164.*detail;
      float snow=smoothstep(371.,472.,cover)*(1.-nearBand);
      float timber=(1.-smoothstep(80.,331.,height+150.*drift-75.))*smoothstep(.16,.59,normal.y);
      vec3 slate=mix(vec3(.066,.099,.156),vec3(.35,.326,.298),detail*.59+strata*.51);
      vec3 forest=mix(vec3(.046,.089,.092),vec3(.238,.256,.143),drift*dust*1.36);
      #if WINTER
        snow=smoothstep(-158.,42.,cover+94.*normal.y-46.*nearBand-139.*(1.-normal.y));
        forest=mix(forest,vec3(.39,.46,.53),smoothstep(.3,.72,dust+.09*drift));
      #elif AUTUMN
        forest=mix(forest,vec3(.42,.225,.079),smoothstep(.33,.86,drift+.25*dust));
        timber=max(timber,nearBand*.81);
      #endif
      vec3 albedo=mix(mix(slate,forest,timber),vec3(.85,.84,.86)*(.89+dust*.15),snow);
      vec3 ambient=mix(vec3(.62,.67,.78),vec3(.72,.79,.87),day);
      vec3 rim=mix(vec3(.65,.39,.2),vec3(.51,.46,.39),day);
      vec3 col=albedo*(ambient+rim*light)*(.77+strata*.46);
      float depth=length(eye);
      vec3 air=mix(vec3(.48,.52,.62),vec3(.59,.71,.83),day);
      float fog=1.-exp(-depth*.000125*clamp(1.14-height*.0011,.36,1.3));
      float vapour=fbm(vec2(slopeUV.x*391.,height*.041)+drift*.5);
      float plume=(1.-smoothstep(2.,76.,abs(height-42.+(vapour-.48)*71.)))*smoothstep(.36,.79,vapour);
      col=mix(col,air,fog);
      col=mix(col,mix(air,haze(d),.33),.34*(1.-smoothstep(-135.,445.,height)));
      col=mix(col,vec3(.93,.88,.86),plume*.4);
      gl_FragColor=vec4(col+glare(d)*.61,1.);
    }`
  })
  for(const near of [0,1])for(let slice=0;slice<16;slice++){
    const section=new Surface()
    for(let j=0;j<=53;j++){
      const row=j*3,r=(near?2370:4150)+row*(near?11.8:18)
      for(let i=0;i<=64;i++){
        const col=(slice*64+i)*2,angle=col*Math.PI/1024
        const y=summit(relief.data[4*((row+160*near)*2048+(col+offset)%2048)])
        const height=row===0?-1200:near?y*.95-13:y
        section.vertex([Math.sin(angle)*r,height,-Math.cos(angle)*r],(col+offset+.5)/2048,(row+160*near+.5)/320)
      }
    }
    const mesh=new T.Mesh(section.grid(65),material)
    mesh.name='ridge'
    mesh.userData.parallax=near?1.8:.35
    mesh.renderOrder=near?7:8
    scene.add(mesh)
  }
}
