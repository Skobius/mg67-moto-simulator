import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {readFileSync as read} from 'node:fs'
import {bindSuit,ridingSuit,saddles} from '../src/rig.ts'
function model(name){
  const b=read('public/models/'+name+'.glb')
  const off=28+b.readUInt32LE(12)
  const g=JSON.parse(b.toString('utf8',20,off-8))
  function position(primitive){
    const a=g.accessors[primitive.attributes.POSITION],v=g.bufferViews[a.bufferView]
    const attr=new T.BufferAttribute(new Float32Array(3*a.count),3)
    for(let i=0;i<a.count;i++){
      const n=off+(v.byteOffset||0)+(a.byteOffset||0)+(v.byteStride||12)*i
      attr.setXYZ(i,b.readFloatLE(n),b.readFloatLE(n+4),b.readFloatLE(n+8))
    }
    return attr
  }
  return {g,position}
}
const pilot=model('rider')
const geo=bindSuit(new T.BufferGeometry().setAttribute('position',pilot.position(pilot.g.meshes[0].primitives[0])))

test('Rider GLB matches the exact mesh used to bind the suit',()=>{
  const data=read('public/models/rider.glb')
  assert.equal(createHash('sha256').update(data).digest('hex'),'d4922689554032ad475bcf68d82560779673f38af7794f426469356a674232f7')
  assert.equal(pilot.g.images.length,3)
  assert.ok(pilot.g.images.every(i=>!i.uri&&i.bufferView!==undefined))
  for(let i=0;i<geo.attributes.position.count;i++){
    const v=new T.Vector4().fromBufferAttribute(geo.attributes.skinWeight,i)
    assert.ok(Math.abs(v.manhattanLength()-1)<1e-6&&Math.min(...v.toArray())>=0)
  }
})
for(const name of Object.keys(saddles))test(name+' · hands follow the fork, boots keep contact and head settles',()=>{
  const {g,position}=model(name.toLowerCase()),fork=new T.Group()
  const node=g.nodes.find(n=>n.name==='Fork')
  fork.quaternion.fromArray(node.rotation);fork.position.fromArray(node.translation)
  const source=fork.quaternion.clone()
  const rig=ridingSuit(name,geo,new T.MeshBasicMaterial(),fork),mesh=rig.root.children[0]
  assert.equal(mesh.skeleton.bones.length,15)
  const handles=position(g.meshes[node.mesh].primitives.find(p=>g.materials[p.material].name==='Grip'))
  const frame=g.nodes.find(n=>n.name==='Body')
  const pegs=position(g.meshes[frame.mesh].primitives.find(p=>g.materials[p.material].name==='Alu'))
  const neutral=rig.skull.clone()
  const point=new T.Vector3(),v=new T.Vector3()
  for(const bank of [0,.68,-.68]){
    fork.quaternion.copy(source);fork.rotateY(bank*.045)
    rig.pose(bank,bank?31:0,bank>0?-7:bank<0?5:0,bank>0,1)
    rig.root.updateMatrixWorld(true)
    if(bank)assert.equal(Math.sign(rig.skull.x),Math.sign(bank))
    for(const limb of rig.limbs){
      const k=Math.sign(limb.grip.x)
      const peg=new T.Vector3(...saddles[name].peg);peg.x*=k
      // Top of the alloy platform. Do not confuse the lower pedal rubber
      // in front of it with the platform that supports the rider's weight.
      let height=-Infinity
      for(let i=0;i<pegs.count;i++){
        v.fromBufferAttribute(pegs,i)
        if(Math.abs(v.x+peg.x)<.04&&Math.abs(v.z+peg.z)<.024&&Math.abs(v.y-peg.y)<.022)height=Math.max(height,v.y)
      }
      assert.ok(Math.abs(height-peg.y)<.005,'platform height '+height+' vs '+peg.y)
      const box=new T.Box3()
      for(let i=0;i<handles.count;i++){
        v.fromBufferAttribute(handles,i).applyQuaternion(fork.quaternion).add(fork.position)
        v.x*=-1;v.z*=-1
        if(v.x*k>0)box.expandByPoint(v)
      }
      const error=limb.grip.distanceTo(box.getCenter(v))
      assert.ok(error<.003,'anchor drift vs imported grip '+error+' at '+bank)
      let boot=Infinity,glove=Infinity,sole=Infinity
      for(let i=0;i<geo.attributes.position.count;i++){
        const x=geo.attributes.position.getX(i)*k,y=geo.attributes.position.getY(i)
        if(x<0)continue
        point.fromBufferAttribute(mesh.geometry.attributes.position,i)
        mesh.applyBoneTransform(i,point)
        assert.ok(Number.isFinite(point.lengthSq())&&mesh.boundingSphere.containsPoint(point))
        if(y<-.78){
          boot=Math.min(boot,peg.distanceTo(point))
          if(Math.abs(point.x-peg.x)<.04&&Math.abs(point.z-peg.z)<.03)sole=Math.min(sole,point.y)
        }
        if(y<.09&&x>.26)glove=Math.min(glove,limb.grip.distanceTo(point))
      }
      assert.ok(Math.abs(sole-height)<.008,'sole relative to platform '+(sole-height))
      assert.ok(boot<.015,'distance to footpeg '+boot)
      assert.ok(glove<.015,'distance to handle '+glove)
    }
  }
  const banked=rig.skull.clone()
  rig.pose(0,0,0,false,1/60)
  assert.ok(rig.skull.distanceTo(banked)<.026&&rig.skull.distanceTo(neutral)>.05)
  for(let i=0;i<180;i++)rig.pose(0,0,0,false,1/60)
  assert.ok(rig.skull.distanceTo(neutral)<.00001)
  const atRate=hz=>{
    rig.pose(0,0,0,false,1)
    for(let i=0;i<hz/2;i++)rig.pose(.42,29,-6,true,1/hz)
    return rig.skull.clone()
  }
  assert.ok(atRate(30).distanceTo(atRate(120))<.00001)
  rig.pose(0,20,6,false,1)
  const forward=rig.skull.z
  rig.pose(0,20,-7,true,1)
  assert.ok(rig.skull.z<forward-.02)
})
