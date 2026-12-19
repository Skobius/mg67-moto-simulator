import * as T from 'three'

// For the expensive rocks and branch meshes, the bounds of a whole 96 m
// section are too loose. Pack shadow casters first, then visible extras.
// The main pass keeps offscreen casters too, so no second upload is needed.
export function clipInstances(mesh:T.InstancedMesh){
  const original=mesh.instanceMatrix.clone(),colors=mesh.instanceColor!.clone()
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
  if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere()
  const transform=new T.Matrix4()
  const bounds=Array.from({length:mesh.count},(_,i)=>{
    mesh.getMatrixAt(i,transform)
    return mesh.geometry.boundingSphere!.clone().applyMatrix4(transform)
  })
  const slots=new Int32Array(mesh.count).fill(-1)
  const extra=new Int32Array(mesh.count)
  let count=0,casters=0,changed=false
  function include(i:number){
    if(slots[count]!==i){
      mesh.instanceMatrix.copyAt(count,original,i)
      mesh.instanceColor!.copyAt(count,colors,i)
      slots[count]=i
      changed=true
    }
    count++
  }
  mesh.onBeforeShadow=()=>{mesh.count=casters}
  mesh.onAfterShadow=()=>{mesh.count=count}
  return (view:T.Frustum|undefined,shadow:T.Frustum|undefined,limit:number)=>{
    count=0;changed=false
    let others=0
    for(let i=0;i<limit;i++){
      if(shadow?.intersectsSphere(bounds[i]))include(i)
      else if(!view||view.intersectsSphere(bounds[i]))extra[others++]=i
    }
    casters=count
    for(let i=0;i<others;i++)include(extra[i])
    mesh.count=count
    mesh.castShadow=casters>0
    mesh.visible=count>0
    if(changed){
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor!.needsUpdate=true
    }
  }
}
