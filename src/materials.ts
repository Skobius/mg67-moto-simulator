import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {canvasMap,random} from './graphics.ts'

const loader=new T.TextureLoader()
async function map(name:string){
  const t=await loader.loadAsync(import.meta.env.BASE_URL+'maps/'+name+'.jpg')
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.anisotropy=name==='asphalt_02_diff'?8:name.endsWith('diff')?4:2
  if(name.endsWith('_diff'))t.colorSpace=T.SRGBColorSpace
  return t
}

export async function loadShared(){
  const [asphalt,normal,rough,ground,gravel,concrete,bark,sky]=await Promise.all([
    map('asphalt_02_diff'),map('asphalt_02_nor_gl'),map('asphalt_02_rough'),
    map('forest_ground_04_diff'),
    map('gravelly_sand_diff'),map('concrete_wall_004_diff'),map('bark_brown_02_diff'),
    new HDRLoader().loadAsync(import.meta.env.BASE_URL+'maps/qwantani_sunset_puresky_2k.hdr')
  ])
  // Direct light has its own shadow caster. Limit the disc in the IBL to
  // avoid counting it twice, while retaining the bright horizon.
  const pixels=sky.image.data as Uint16Array
  const peak=T.DataUtils.toHalfFloat(18)
  for(let i=0;i<pixels.length;i++)if(pixels[i]>peak)pixels[i]=peak
  sky.mapping=T.EquirectangularReflectionMapping
  sky.wrapS=T.RepeatWrapping
  asphalt.rotation=normal.rotation=rough.rotation=-.327
  return {asphalt,normal,rough,ground,gravel,concrete,bark,sky}
}
export async function loadSnow(){
  const [powder,normal]=await Promise.all([map('snow_01_diff'),map('snow_01_nor_gl')])
  return {powder,normal}
}
export type SharedSurfaces=Awaited<ReturnType<typeof loadShared>>

export async function loadSurfaces(common=loadShared()){
  const [shared,rock,relief]=await Promise.all([common,map('rock_face_03_diff'),map('rock_face_03_nor_gl')])
  return {...shared,rock,relief}
}
export type Surfaces=Awaited<ReturnType<typeof loadSurfaces>>

export function roadFinish(m:Surfaces,enhanced=false){
  const road=new T.MeshStandardMaterial({map:m.asphalt,normalMap:m.normal,normalScale:new T.Vector2(.43,.43),
    roughnessMap:m.rough,roughness:.85,vertexColors:true,color:0xdbdef0})
  // Fine aggregate stays in metres. Macro cracks and repairs repeat only every 59 m.
  const rng=random(842)
  const wear=canvasMap(512,2048,c=>{
    c.fillStyle='#fff';c.fillRect(0,0,512,2048)
    for(let i=0;i<41;i++){
      let x=rng()*512,y=rng()*2048
      const angle=rng()*6.28
      c.beginPath();c.moveTo(x,y)
      for(let j=0;j<9+rng()*35;j++){
        x+=Math.cos(angle)*3+rng()*8-4;y+=Math.sin(angle)*4+rng()*7-3
        c.lineTo(x,y)
      }
      c.lineWidth=.6+rng()*1.7;c.strokeStyle='rgba(28,22,18,.29)';c.stroke()
    }
    for(let i=0;i<5000;i++){
      c.fillStyle='rgba(37,34,32,.08)'
      c.fillRect(rng()*512,rng()*2048,.4+rng()*2,rng()*16)
    }
  })
  wear.anisotropy=2
  road.addEventListener('dispose',()=>wear.dispose())
  if(enhanced){
    road.normalScale.set(.82,.82)
    road.roughness=1
    road.color.setHex(0xbcc4cf)
  }
  road.onBeforeCompile=shader=>{
    shader.uniforms.repairs={value:wear}
    if(enhanced){
      shader.uniforms.shoulder={value:m.gravel}
      shader.vertexShader='varying float carriage;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\n carriage=uv.x;')
      shader.fragmentShader='varying float carriage;\n'+shader.fragmentShader
    }
    shader.fragmentShader='uniform sampler2D repairs,shoulder;\n'+shader.fragmentShader.replace('#include <map_fragment>',enhanced?`
      vec2 uv=vMapUv;
      vec2 q=mat2(.801,.599,-.599,.801)*uv;
      vec3 chip=texture2D(map,q*1.89).rgb;
      vec3 mixmap=texture2D(map,q*.173).rgb;
      vec3 bitumen=textureGrad(map,uv*.735+mixmap.rg*.072,dFdx(uv)*.735,dFdy(uv)*.735).rgb;
      float grit=smoothstep(.04,.31,chip.r);
      float metre=abs(carriage-1.55);
      diffuseColor.rgb*=mix(bitumen,chip,.31+.29*grit)*(.74+mixmap.r*1.8);
      vec2 patchCoord=mat2(.947,-.321,.321,.947)*uv*vec2(3./9.3,3./59.);
      diffuseColor.rgb*=mix(vec3(1.),texture2D(repairs,patchCoord+mixmap.rg*.025).rgb,.64);
      float border=smoothstep(1.38,1.58,metre+.16*grit+.18*mixmap.g);
      diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(shoulder,q).rgb*.62,border*.8);
    `:`
      // Angle the aggregate relative to the painted lane so the long
      // fissure in the scan cannot become an unbroken longitudinal seam.
      vec2 uv=vMapUv;
      vec3 aggregate=texture2D(map,uv).rgb;
      vec3 patchColor=texture2D(map,vMapUv*0.49+vec2(.31,.77)).rgb;
      diffuseColor.rgb*=mix(aggregate,patchColor,.26);
      diffuseColor.rgb*=texture2D(repairs,(mat2(.947,-.321,.321,.947)*uv)*vec2(3./9.3,3./59.)).rgb;
    `)
  }
  if(enhanced)road.customProgramCacheKey=()=>'alpine-asphalt'
  return road
}
