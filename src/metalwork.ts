import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Only batch opaque, constant PBR finishes inside ONE rigid part. Keep the
// moving fork, wheels, textured leather, paintwork, glass and lamps separate.
export function batchMetalwork(root:T.Group){
  const groups=new Map<T.Object3D,T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]>()
  root.traverse(o=>{
    if(!(o instanceof T.Mesh)||!o.parent||!o.geometry.index)return
    const m=o.material
    if(!(m instanceof T.MeshStandardMaterial)||m.transparent||m.side!==T.FrontSide||
       m.emissive.getHex()!==0||m.name.startsWith('Lamp')||
       Object.values(m).some(v=>v instanceof T.Texture))return
    if(Object.keys(o.geometry.attributes).some(a=>a!=='position'&&a!=='normal'))return
    if(!groups.has(o.parent))groups.set(o.parent,[])
    groups.get(o.parent)!.push(o)
  })
  const finish=new T.MeshStandardMaterial({vertexColors:true})
  finish.name='Rigid PBR'
  finish.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec2 surface; varying vec2 factors;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nfactors=surface;')
    shader.fragmentShader='varying vec2 factors;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>','float roughnessFactor=factors.x;')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=factors.y;')
  }
  for(const [parent,parts] of groups){
    if(parts.length<2||parent.name==='Side_Stand')continue
    const sections=parts.map(part=>{
      const g=part.geometry,m=part.material
      part.updateMatrix()
      g.applyMatrix4(part.matrix)
      const n=g.getAttribute('position').count
      const color=new T.BufferAttribute(new Float32Array(n*3),3)
      const surface=new T.BufferAttribute(new Float32Array(n*2),2)
      for(let i=0;i<n;i++){
        color.setXYZ(i,m.color.r,m.color.g,m.color.b)
        surface.setXY(i,m.roughness,m.metalness)
      }
      g.setAttribute('color',color)
      g.setAttribute('surface',surface)
      return g
    })
    const geometry=mergeGeometries(sections)
    const batch=new T.Mesh(geometry,finish)
    batch.name=parent.name+' finishes'
    batch.castShadow=batch.receiveShadow=true
    for(const part of parts){parent.remove(part);part.geometry.dispose()}
    parent.add(batch)
  }
}
