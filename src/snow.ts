import * as T from 'three'
import type {loadSnow,Surfaces} from './materials.ts'
type Snow=Awaited<ReturnType<typeof loadSnow>>

// The same exposure calculation works for the ground and rotated instances.
// Keep the boundary tied to the surface as the camera and sun move.
export function accumulation(material:T.Material,snow:Snow,terrain=false){
  material.customProgramCacheKey=()=>terrain?'snow-ground':'snow-cap'
  material.onBeforeCompile=shader=>{
    shader.uniforms.powder={value:snow.powder}
    shader.vertexShader='varying vec4 drift;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 site=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        site=instanceMatrix*site;
      #endif
      drift=vec4((modelMatrix*site).xyz,inverseTransformDirection(transformedNormal,viewMatrix).y);
    `)
    shader.fragmentShader='uniform sampler2D powder; varying vec4 drift;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=drift.xz+drift.y*vec2(.31,-.27);
      float grains=texture2D(powder,p*.23).r;
      float folds=texture2D(powder,p*.061).g;
      float exposed=clamp(drift.w,0.,1.)+clamp(drift.y*.0009,-.08,.12)
        + (grains-.57)*.41+(folds-.57)*.51 + diffuseColor.r*.19;
      float cap=smoothstep(${terrain?'.36,.61':'.26,.56'},exposed);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.88,.95)*(.28+.38*grains+.17*folds),cap);
    `)
  }
}

// Wind-scoured streaks expose blue ice. Static coordinates keep the surface
// still in photo mode and avoid an extra reflection pass.
export function lakeIce(snow:Snow){
  return new T.ShaderMaterial({
    uniforms:{powder:{value:snow.powder},ridges:{value:snow.normal}},
    vertexShader:`
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform sampler2D powder,ridges;
      varying vec3 world;
      void main(){
        vec2 p=world.xz*.012;
        float grain=texture2D(powder,p*5.).g;
        float wind=texture2D(powder,vec2(p.x*3.,p.y*.36)).r;
        vec2 waves=texture2D(ridges,p*.8).xy-.5;
        float driftMask=texture2D(powder,p*.53+waves*.19).g;
        float breaks=abs(fract(p.x*.62+sin(p.y*4.)*.31+waves.x*.11)-.5);
        float vein=1.-smoothstep(.0,.004+fwidth(breaks),breaks);
        float snow=smoothstep(.57,.74,.46*driftMask+.39*wind+.15*grain);
        vec3 glaze=vec3(.27,.47,.55)+grain*.19+vein*.18+waves.y*.24;
        vec3 col=mix(glaze,vec3(.83,.88,.93)*(.83+wind*.22),snow);
        float dist=length(world-cameraPosition);
        gl_FragColor=vec4(mix(col,vec3(.71,.81,.89),smoothstep(80.,660.,dist)*.66),1.);
      }`
  })
}

export function snowfield(m:Surfaces,snow:Snow){
  const field=new T.MeshStandardMaterial({map:m.rock,normalMap:snow.normal,normalScale:new T.Vector2(.47,.47),
    roughness:.94,side:T.DoubleSide,vertexColors:true})
  accumulation(field,snow,true)
  const shoulder=new T.MeshStandardMaterial({map:snow.powder,normalMap:snow.normal,normalScale:new T.Vector2(.72,.72),
    roughness:.95,vertexColors:true})
  shoulder.onBeforeCompile=shader=>{
    shader.uniforms.grit={value:m.gravel}
    shader.fragmentShader='uniform sampler2D grit;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      vec3 dirt=texture2D(grit,vMapUv*1.83).rgb;
      float cover=smoothstep(.04,.75,vColor.r+.74*dirt.r+.52*diffuseColor.g-.29);
      diffuseColor.rgb=mix(.53*dirt,diffuseColor.rgb*vec3(.76,.82,.91),cover);
    `)
  }
  return {field,shoulder}
}

// Needle brightness encodes exposed branch tips in the existing atlas.
// Use it for both near foliage and the distant baked silhouettes.
export function frost(mat:T.Material,near:boolean){
  mat.customProgramCacheKey=()=>near?'rime':'frost'
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;').replace('#include <color_fragment>',`
      #include <color_fragment>
      float needle=dot(diffuseColor.rgb,vec3(.3,.63,.07));
      float cluster=smoothstep(${near?'.016,.039':'.012,.031'},needle);
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.69,.86,.95),
        vec3(.71,.81,.93)*(.39+.53*min(needle*8.,1.)),cluster);
    `)
  }
}
