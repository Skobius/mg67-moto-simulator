import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

type Model=readonly [T.BufferGeometry,T.Material]
type Tree={stem:Model,crown:Model,far:Model}

// Silver birch, broad sugar maple, narrow sugar maple. Each is one unit tall.
export async function loadGrove(bark:T.Texture):Promise<Tree[]>{
  const {scene}=await new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'nature/grove.glb')
  function part(name:string){
    const node=scene.getObjectByName(name)
    if(!(node instanceof T.Mesh)||!node.geometry.index)throw new Error('Missing grove mesh '+name)
    return node
  }
  function textured(name:string){
    const material=part(name).material as T.MeshStandardMaterial
    if(!material.map)throw new Error('Missing grove texture '+name)
    return material
  }
  function foliage(name:string,vertexColors:boolean){
    const source=textured(name)
    const leaves=new T.MeshLambertMaterial({
      map:source.map,vertexColors,side:T.DoubleSide,
      alphaTest:source.alphaTest,alphaToCoverage:true
    })
    // Normals follow the whole crown. Back-facing leaves share its lighting.
    leaves.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal *= faceDirection;')
    }
    return leaves
  }
  const birch=new T.MeshLambertMaterial({map:textured('stem0').map,vertexColors:true})
  const maple=new T.MeshLambertMaterial({map:bark,vertexColors:true})
  const crown=foliage('crown0',true)
  const far=foliage('far0',false)
  return [0,1,2].map(i=>({
    stem:[part('stem'+i).geometry,i===0?birch:maple],
    crown:[part('crown'+i).geometry,crown],
    far:[part('far'+i).geometry,far]
  }))
}
