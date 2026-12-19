import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// Imported rig pivots are a rendering contract. A different export or an
// external texture dependency should fail here before it reaches the garage.
for(const model of ['adventure','sport','enduro']){
  test(model+' · self-contained glTF, attribution and axle hierarchy',()=>{
    const bytes=readFileSync(new URL('../public/models/'+model+'.glb',import.meta.url))
    assert.equal(bytes.toString('ascii',0,4),'glTF')
    assert.equal(bytes.readUInt32LE(4),2)
    assert.equal(bytes.readUInt32LE(8),bytes.length)
    assert.equal(bytes.toString('ascii',16,20),'JSON')
    const {asset,nodes,images,buffers}=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
    assert.equal(asset.extras.author,'vinish.dev')
    assert.equal(asset.extras.licenseUrl,'https://creativecommons.org/licenses/by/4.0/')
    assert.ok(images.length>0&&images.every(i=>Number.isInteger(i.bufferView)))
    assert.ok([...buffers,...images].every(item=>!item.uri))
    const part=name=>{
      const index=nodes.findIndex(n=>n.name===name)
      assert.ok(index>=0,name)
      return index
    }
    assert.ok(nodes[part('Fork')].children.includes(part('Wheel_Front')))
    assert.ok(nodes[part('Swingarm')].children.includes(part('Wheel_Rear')))
    part('Side_Stand')
  })
}
