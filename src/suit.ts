import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {ridingGear} from './tailoring.ts'
import {bindSuit} from './rig.ts'

// One immutable suit per WebGL session. Skeletons and transforms stay private
// to the selected motorcycle. An unavailable rider must not disable its GLB.
let shared:Promise<T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>|undefined>|undefined
export function loadSuit(loader:GLTFLoader){
  return shared??=prepare(loader).catch(error=>{
    shared=undefined
    console.warn('Using built-in rider',error)
    return undefined
  })
}

async function prepare(loader:GLTFLoader){
  const glb=await loader.loadAsync(import.meta.env.BASE_URL+'models/rider.glb')
  const template=glb.scene.children[0]
  if(!(template instanceof T.Mesh)||!(template.material instanceof T.MeshStandardMaterial))throw Error('Missing suit')
  const material=template.material
  const maps=new Set([material.map,material.metalnessMap,material.roughnessMap,material.normalMap])
  await Promise.all([...maps].map(async texture=>{
    if(!texture||typeof createImageBitmap==='undefined')return
    const original=texture.image as ImageBitmap
    const bitmap=await createImageBitmap(original,{resizeWidth:1024,resizeHeight:1024,resizeQuality:'high',colorSpaceConversion:'none'})
    texture.image=bitmap
    texture.needsUpdate=true
    original.close?.()
  }))
  ridingGear(material)
  bindSuit(template.geometry)
  return template as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
}
