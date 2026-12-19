import * as T from 'three'
import {canvasMap,random,type XYZ} from '../graphics.ts'
import type {loadGrove} from '../grove.ts'
import type {SharedSurfaces} from '../materials.ts'
import {Batch} from '../world.ts'
import {quality} from '../quality.ts'

export type Grove=Awaited<ReturnType<typeof loadGrove>>

// Reuse the two-sided branch atlas. Map gold and rust to summer greens
// in linear space, keeping the luminance, baked occlusion and veins.
export function avenue(scene:T.Scene,grove:Grove){
  const detail=quality()==='High'?85:quality()==='Low'?26:54
  const queues=new Map<number,[Batch,Batch]>()
  const rng=random(725)
  for(const [,mat] of [grove[0].far,grove[0].crown]){
    mat.customProgramCacheKey=()=>'canopy'
    mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal *= faceDirection;')
        .replace('#include <map_fragment>',`
          #include <map_fragment>
          float brightness=dot(diffuseColor.rgb,vec3(.38,.54,.08));
          diffuseColor.rgb=vec3(.011,.026,.008)+brightness*vec3(.187,.358,.072);
        `)
    }
  }
  function tree(x:number,z:number){
    const row=Math.floor(z/21)
    if(!queues.has(row))queues.set(row,[new Batch(),new Batch()])
    const [near,far]=queues.get(row)!
    const index=rng()<.36?0:rng()<.6?1:2
    const model=grove[index],h=8.7+rng()*5.6
    const w=Math.min(h*(.8+.16*rng()),(Math.min(Math.abs(x),Math.abs(z))-6.5)/[.31,.49,.39][index])
    const dims:XYZ=[Math.max(4,w),h,h*.78],p:XYZ=[x,.13,z]
    const spin=rng()*6.28,tint=new T.Color().setRGB(.74+rng()*.52,.8+rng()*.26,.65+rng()*.41)
    near.put(model.stem,p,dims,spin)
    near.put(model.crown,p,dims,spin,tint)
    far.put(model.far,p,dims,spin,tint)
  }
  function build(){
    const layers=[...queues].map(([row,queue])=>{
      const [near,far]=queue.map(layer=>{
        const group=new T.Group()
        layer.build(group);scene.add(group)
        return group
      })
      for(const tree of far.children)tree.castShadow=false
      return {z:row*21+10.5,near,far}
    })
    return (z:number)=>{
      for(const o of layers){
        o.near.visible=Math.abs(o.z-z)<detail
        o.far.visible=!o.near.visible
      }
    }
  }
  return {tree,build}
}

// UVs on the street are world metres. Do not repeat the scan in the
// driving direction or bake any extra hazards into the bitumen.
export function pavement(m:SharedSurfaces,wet:boolean){
  const road=new T.MeshStandardMaterial({map:m.asphalt,normalMap:m.normal,normalScale:new T.Vector2(.71,.71),
    roughnessMap:m.rough,roughness:wet?.34:.95,color:wet?0x777e84:0xaeb4be,metalness:wet?.21:0})
  road.onBeforeCompile=shader=>{
    shader.uniforms.dust={value:m.gravel}
    shader.vertexShader='varying vec2 street;\n'+shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\n street=position.xy;')
    shader.fragmentShader='varying vec2 street; uniform sampler2D dust;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=street;
      vec2 st=mat2(.882,.471,-.471,.882)*vMapUv;
      vec3 chip=texture2D(map,st*1.72).rgb;
      vec3 stone=texture2D(map,vMapUv*.85).rgb;
      vec3 patchwork=texture2D(map,st*.135).rgb;
      float verge=smoothstep(6.32,7.23,abs(p.x)+chip.g*.76);
      float wheelPath=abs(abs(mod(p.x,3.5)-1.75)-.86);
      float grip=1.-smoothstep(.0,.54,wheelPath+.12*patchwork.r);
      vec3 grain=mix(stone,chip,.36+chip.r*.32)*(.76+patchwork.g*1.83);
      diffuseColor.rgb*=mix(grain*(1.-grip*.29),texture2D(dust,st).rgb*.72,verge*.55);
    `)
  }
  return road
}

// Instanced boxes use unit UVs. Sample paving, curb aggregate and paint in
// metres so that a short curb and a hundred-metre sidewalk share the scale.
export function masonry(map:T.Texture,kind:'paint'|'pavers'|'concrete'){
  const mat=new T.MeshStandardMaterial({map,roughness:.89})
  mat.customProgramCacheKey=()=>kind
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 site;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      #ifdef USE_INSTANCING
        site=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      #else
        site=(modelMatrix*vec4(transformed,1.)).xyz;
      #endif
    `)
    shader.fragmentShader='varying vec3 site;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 uv=site.xz+site.y*.67;
      float fleck=texture2D(map,uv*.43).r;
      float grit=texture2D(map,uv*2.7).g;
      ${kind==='paint'?`
        diffuseColor.rgb=vec3(.8,.805,.785)*(.71+fleck*.69+grit*.52);
        diffuseColor.rgb*=.71+.29*smoothstep(.018,.087,grit+.18*fleck);
      `:kind==='pavers'?`
        vec2 tile=uv*vec2(2.,2.8);
        tile.x+=mod(floor(tile.y),2.)*.5;
        float tileTint=fract(.72*floor(tile.x)+.31*floor(tile.y));
        vec2 edge=abs(fract(tile)-.5);
        float seam=smoothstep(.463,.499,max(edge.x,edge.y))*(1.-smoothstep(.08,.51,length(fwidth(tile))));
        diffuseColor.rgb=vec3(.32,.33,.32)*(.36+.24*tileTint+fleck*1.32+grit*.43)*(1.-seam*.67);
      `:`
        diffuseColor.rgb=vec3(.49,.493,.5)*(.31+fleck+grit*.71);
      `}
    `)
  }
  return mat
}

export function streetKit(scene:T.Scene,m:SharedSurfaces){
  const b=new Batch(),cube=new T.BoxGeometry(),steel=new T.MeshStandardMaterial({metalness:.37,roughness:.48})
  const bar=[cube,steel] as const
  const cap=[new T.CylinderGeometry(.313,.32,.009,36),new T.MeshStandardMaterial({
    metalness:.49,roughness:.68,map:canvasMap(256,256,c=>{
      c.fillStyle='#414341';c.fillRect(0,0,256,256)
      c.strokeStyle='#24282b';c.lineWidth=7
      for(const r of [112,98,36]){
        c.beginPath();c.arc(128,128,r,0,Math.PI*2);c.stroke()
      }
      c.lineWidth=3
      for(let j=0;j<20;j++){
        c.beginPath();c.moveTo(128+Math.cos(j*.314)*41,128+Math.sin(j*.314)*41)
        c.lineTo(128+Math.cos(j*.314)*97,128+Math.sin(j*.314)*97);c.stroke()
      }
    })})] as const
  const slat=[cube,new T.MeshStandardMaterial({map:m.bark,color:0xb5805f})] as const
  const silver=new T.Color(0x9b9f9e),dark=new T.Color(0x333d43)
  for(const side of [-1,1]){
    for(const z of [-78,-33,34,72]){
      b.put(cap,[side*6.37,.003,z+side*2],[1,1,1],z)
      const x=side*12.23
      for(let i=0;i<5;i++)b.put(slat,[x+side*(i-2)*.112,.61,z],[.1,.07,2.1])
      for(let i=0;i<3;i++)b.put(slat,[x+side*(.29+i*.022),.77+i*.122,z],[.058,.102,2.1])
      for(const k of [-1,1]){
        b.put(bar,[x,.37,z+.81*k],[.39,.45,.069],0,dark)
        b.put(bar,[x+side*.276,.8,z+.81*k],[.054,.63,.055],0,dark)
      }
    }
    for(const z of [-62,-27,22,57,88]){
      for(let i=0;i<8;i++){
        const s=z+i*1.53
        b.put(bar,[side*9.97,.59,s],[.055,.9,.055],0,dark)
        if(i===7)continue
        for(const y of [.57,1.01])b.put(bar,[side*9.97,y,s+.765],[.041,.051,1.54],0,silver)
      }
    }
  }
  const group=new T.Group()
  b.build(group);scene.add(group)
}
