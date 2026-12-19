import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

type Model=readonly [T.BufferGeometry,T.Material]

// Three adapted Norway spruces share a trunk, a branch atlas and a pair
// of baked views per silhouette. All meshes are in units of tree height.
export async function loadFir(bark:T.Texture){
  const {scene}=await new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'nature/fir.glb')
  function part(name:string){
    const node=scene.getObjectByName(name)
    if(!(node instanceof T.Mesh)||!node.geometry.index)throw new Error('Missing spruce mesh '+name)
    return node
  }
  const stem:Model=[part('trunk').geometry,new T.MeshLambertMaterial({map:bark,color:0xbba596})]
  function foliage(prefix:string,near:boolean):Model[]{
    const material=part(prefix+'0').material as T.MeshStandardMaterial
    if(!material.map)throw new Error('Missing spruce texture '+prefix)
    const needles=new T.MeshLambertMaterial({
      map:material.map,vertexColors:near,side:T.DoubleSide,
      alphaTest:material.alphaTest,alphaToCoverage:true,
      color:new T.Color(1.54,1.39,1.64)
    })
    // Baked normals follow the crown envelope on both sides of each spray.
    needles.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal *= faceDirection;')
    }
    return [0,1,2].map(i=>[part(prefix+i).geometry,needles])
  }
  return {stem,crowns:foliage('spruce',true),far:foliage('distant',false)}
}
