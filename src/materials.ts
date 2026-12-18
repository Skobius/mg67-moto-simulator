import * as T from 'three'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {canvasMap,random} from './graphics.ts'

export async function loadSurfaces(){
  const loader=new T.TextureLoader()
  async function map(name:string){
    const t=await loader.loadAsync(import.meta.env.BASE_URL+'maps/'+name+'.jpg')
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.anisotropy=name==='asphalt_02_diff'?8:name.endsWith('diff')?4:2
    if(name.endsWith('_diff'))t.colorSpace=T.SRGBColorSpace
    return t
  }
  const [asphalt,normal,rough,rock,relief,ground,gravel,concrete,bark,sky]=await Promise.all([
    map('asphalt_02_diff'),map('asphalt_02_nor_gl'),map('asphalt_02_rough'),
    map('rock_face_03_diff'),map('rock_face_03_nor_gl'),map('forest_ground_04_diff'),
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
  return {asphalt,normal,rough,rock,relief,ground,gravel,concrete,bark,sky}
}
export type Surfaces=Awaited<ReturnType<typeof loadSurfaces>>

export function roadFinish(m:Surfaces){
  m.asphalt.rotation=m.normal.rotation=m.rough.rotation=-.327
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
  road.onBeforeCompile=shader=>{
    shader.uniforms.repairs={value:wear}
    shader.fragmentShader='uniform sampler2D repairs;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      // Angle the aggregate relative to the painted lane so the long
      // fissure in the scan cannot become an unbroken longitudinal seam.
      vec2 uv=vMapUv;
      vec3 aggregate=texture2D(map,uv).rgb;
      vec3 patchColor=texture2D(map,vMapUv*0.49+vec2(.31,.77)).rgb;
      diffuseColor.rgb*=mix(aggregate,patchColor,.26);
      diffuseColor.rgb*=texture2D(repairs,(mat2(.947,-.321,.321,.947)*uv)*vec2(3./9.3,3./59.)).rgb;
    `)
  }
  return road
}
