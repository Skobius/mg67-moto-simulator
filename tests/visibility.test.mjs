import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {clipInstances} from '../src/visibility.ts'

function fixture(){
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),4)
  for(let i=0;i<4;i++){
    mesh.setMatrixAt(i,new T.Matrix4().makeTranslation(i*10,0,0))
    mesh.setColorAt(i,new T.Color(i/4,.5,.5))
  }
  mesh.computeBoundingSphere()
  const clip=clipInstances(mesh)
  function check(...ids){
    assert.equal(mesh.count,ids.length)
    assert.equal(mesh.visible,!!ids.length)
    ids.forEach((id,i)=>{
      const matrix=new T.Matrix4(),color=new T.Color()
      mesh.getMatrixAt(i,matrix);mesh.getColorAt(i,color)
      assert.equal(matrix.elements[12],id*10)
      assert.equal(color.r,id/4)
    })
  }
  return {clip,mesh,check}
}
const frustum=x=>new T.Frustum().setFromProjectionMatrix(
  new T.Matrix4().makeOrthographic(x-1,x+1,1,-1,-1,1))

test('An off-screen caster survives clipping, the shadow pass draws only its prefix',()=>{
  const {mesh,clip,check}=fixture()
  clip(frustum(0),frustum(20),4)
  check(2,0)
  mesh.onBeforeShadow();check(2)
  mesh.onAfterShadow();check(2,0)
  const version=mesh.instanceMatrix.version
  clip(frustum(0),frustum(20),4)
  assert.equal(mesh.instanceMatrix.version,version)
  clip(frustum(20),frustum(20),4)
  check(2)
  clip(frustum(100),frustum(110),4)
  check()
  assert.equal(mesh.castShadow,false)
})

test('Mirror and preset changes restore full source order and preserve edge intersections',()=>{
  const {clip,check}=fixture()
  clip(frustum(0),frustum(30),4);check(3,0)
  clip(undefined,undefined,2);check(0,1)
  clip(undefined,undefined,4);check(0,1,2,3)
  clip(frustum(11.45),undefined,4);check(1)
  clip(frustum(30),frustum(20),2);check()
  clip(frustum(30),frustum(20),4);check(2,3)
})
