import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

// One packed asset per summer scene. Both mossy variants share an atlas.
// The baked coordinates are centred on the origin with unit half-extents.
export async function loadStone():Promise<[T.BufferGeometry,T.Material][]>{
  const {scene}=await new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'nature/stone.glb')
  return scene.children.map(mesh=>{
    if(!(mesh instanceof T.Mesh)||!(mesh.material instanceof T.MeshStandardMaterial)){
      throw new Error('Invalid stone.glb mesh')
    }
    return [mesh.geometry,mesh.material]
  })
}
