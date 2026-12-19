import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {XYZ} from './graphics.ts'

type Finish=T.Material
export function workshop(group:T.Group,pose?: (v:T.Vector3)=>void) {
  const batches=new Map<Finish,T.BufferGeometry[]>()
  function part(geo:T.BufferGeometry,mat:Finish,p:XYZ,rot:XYZ=[0,0,0]){
    const g=geo.index?geo.toNonIndexed():geo
    g.rotateX(rot[0]);g.rotateY(rot[1]);g.rotateZ(rot[2]);g.translate(...p)
    if(pose){
      const p=g.getAttribute('position'),v=new T.Vector3()
      for(let i=0;i<p.count;i++){
        v.fromBufferAttribute(p,i);pose(v)
        p.setXYZ(i,v.x,v.y,v.z)
      }
      g.computeVertexNormals()
    }
    if(!batches.has(mat))batches.set(mat,[])
    batches.get(mat)!.push(g)
  }
  function box(p:XYZ,size:XYZ,m:Finish,r=.01,rot?:XYZ){
    part(new RoundedBoxGeometry(...size,1,r),m,p,rot)
  }
  function oval(p:XYZ,size:XYZ,m:Finish,rot?:XYZ){
    part(new T.SphereGeometry(1,18,12).scale(...size),m,p,rot)
  }
  function rod(a:XYZ,b:XYZ,r:number,m:Finish,end=r,sides=12){
    const from=new T.Vector3(...a),to=new T.Vector3(...b)
    const dir=to.clone().sub(from)
    const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize())
    part(new T.CylinderGeometry(end,r,dir.length(),sides).applyQuaternion(q),m,from.lerp(to,.5).toArray())
  }
  function loop(p:XYZ,r:number,thickness:number,m:Finish,rot:XYZ=[0,Math.PI/2,0]){
    part(new T.TorusGeometry(r,thickness,7,r>.1?44:22),m,p,rot)
  }
  function finish(){
    for(const [mat,parts] of batches){
      const mesh=new T.Mesh(mergeGeometries(parts),mat)
      mesh.castShadow=!mat.transparent;mesh.receiveShadow=true
      group.add(mesh)
    }
  }
  return {box,oval,rod,part,loop,finish}
}
