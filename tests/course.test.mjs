import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {course} from '../src/academy/course.ts'
import {record,shuffled} from '../src/academy/engine.ts'
import {heavy} from '../src/academy/actors.ts'
import {truck} from '../src/academy/transport.ts'
import {bus,row,adjacent,gap} from '../src/academy/situations.ts'

for(const c of course)test(c.id+' · four repeatable strategies and a common approach',()=>{
  assert.equal(new Set(c.actions.map(a=>a.id)).size,4)
  const start=record(c,c.actions[0].id)
  for(const a of shuffled(c.actions)){
    const r=record(c,a.id)
    assert.equal(r.action,a)
    assert.deepEqual(r.frames,record(c,a.id).frames)
    assert.ok(r.events.every(e=>e.time>=r.frames[0].t&&e.time<=r.last.t))
    for(const f of r.frames){
      assert.ok([f.x,f.z,f.speed,f.angle,f.p.x,f.p.z,f.gap].every(Number.isFinite))
      if(f.t<0)assert.deepEqual(f,start.at(f.t))
      if(c.id==='006'||c.id==='010'){
        for(const q of adjacent(c.id,f.t))assert.ok(gap(f.p.x,f.p.z,q,1.42,3.2)>0,'cars overlap')
      }
    }
    if(r.grade==='Предпочтительно')assert.ok(['clear','stopped'].includes(r.result),c.id)
    if(c.id==='009')assert.ok(r.nearest>0)
    if(c.id==='005'&&a.id==='behind'){
      assert.ok(r.stop.z>21.5&&r.resume.t>7.3&&r.last.z<0)
    }
    if(c.id==='004')assert.ok(r.frames.some(f=>Math.abs(f.roll)>.001))
  }
})
test('real parked vans and bus block approaching threats in both directions',()=>{
  for(const id of ['008','009']){
    const c=course.find(c=>c.id===id)
    const r=record(c,'hold'),yard=id==='008'
    const obstacles=(yard?row:[bus]).map(p=>{
      const g=yard?truck().root:heavy(true).root
      g.position.set(p.x,0,p.z);g.updateMatrixWorld();return g
    })
    const ray=new Raycaster()
    const blocked=(t,dx,dz,y)=>{
      const f=r.at(t),a=new Vector3(f.x,1.72,f.z),b=new Vector3(f.p.x+dx,y,f.p.z+dz)
      ray.far=a.distanceTo(b);ray.set(a,b.sub(a).normalize())
      return ray.intersectObjects(obstacles,true).length>0
    }
    for(let i=-16;i<=0;i++)for(const k of [-1,1])for(const d of [-1,1]){
      assert.ok(blocked(i/4,k*(yard?2.16:.26),d*(yard?.93:.22),yard?1.32:1.75),id+' hidden '+i)
    }
    assert.ok(!blocked(r.seen+.32,yard?-2.16:.24,yard?-.92:0,1.46))
  }
})
