import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Raycaster,Vector3} from 'three'
import {course} from '../src/academy/course.ts'
import {record,hz} from '../src/academy/engine.ts'
import {local} from '../src/academy/scenario.ts'
import {bus,row} from '../src/academy/situations.ts'
import {heavy} from '../src/academy/heavy.ts'
import {minibus} from '../src/academy/van.ts'
import {saloon,roadCar,parkedModel,carSignal,driveCar,driveRoadCar} from '../src/fleet.ts'

function snapshot(g){
  return g.children.map(m=>[m.material.color.getHex(),m.rotation.x,m.rotation.y])
}

test('detailed and light vehicles retain the footprint, steering axles and rewindable wheel pose',()=>{
  for(const make of [saloon,roadCar,parkedModel])for(const variant of [0,1,2]){
    const car=make(variant),bounds=new Box3().setFromObject(car,true)
    const size=bounds.getSize(new Vector3())
    assert.ok(size.x>=1.82&&size.x<=2.16&&size.z>=4.31&&size.z<=4.49&&size.y>1.3&&size.y<1.78,JSON.stringify(size))
    if(make===parkedModel)continue
    const update=make===saloon?driveCar:driveRoadCar
    update(car,0,0,false)
    const start=snapshot(car)
    update(car,5,.31,true);carSignal(car,true)
    const active=snapshot(car)
    assert.equal(active.filter(([,a])=>a<-10).length,4)
    assert.equal(active.filter(([,a,b])=>a<-10&&b===.31).length,2)
    if(make===saloon){
      assert.ok(active.some(([v])=>v===0xff3222))
      assert.ok(active.some(([v])=>v===0xffae13))
    }
    update(car,0,0,false);carSignal(car,false)
    assert.deepEqual(snapshot(car),start)
  }
})

test('005 releases brakes on green, turns on the front axle and rewinds',()=>{
  const truck=heavy(false)
  truck.update(0)
  const start=snapshot(truck.root)
  assert.ok(start.some(([v])=>v===0xff3220))
  assert.ok(start.some(([v])=>v===0xffac14))
  truck.update(11,12,-.32)
  const turn=snapshot(truck.root)
  assert.equal(turn.filter(([,a,b])=>a<-1&&b===-.32).length,2)
  assert.ok(!turn.some(([v])=>v===0xff3220))
  truck.update(0)
  assert.deepEqual(snapshot(truck.root),start)
})

test('sight lines through the new shuttle and bus agree with lesson detection across choices',()=>{
  for(const id of ['001','008','009']){
    const c=course.find(c=>c.id===id)
    const obstacles=(id==='008'?row:id==='009'?[bus]:[null]).map(p=>{
      const g=id==='009'?heavy(true).root:minibus().root
      if(p)g.position.set(p.x,0,p.z)
      g.updateMatrixWorld()
      return g
    })
    const ray=new Raycaster(),eye=new Vector3()
    const clear=(q,y)=>{
      const v=new Vector3(q.x,y,q.z).sub(eye)
      ray.far=v.length();ray.set(eye,v.normalize())
      return ray.intersectObjects(obstacles,true).length===0
    }
    for(const action of c.actions){
      const run=record(c,action.id)
      const first=run.frames.find(f=>{
        if(f.t<run.seen-.25)return false
        eye.set(f.x,1.72,f.z)
        if(id==='009')return clear({x:f.p.x+.28,z:0},1.72)
        if(id==='008')return clear({x:f.p.x-2.18,z:f.p.z-.94},1.33)
        return [-.92,.92].some(x=>[-2.18,2.18].some(z=>[.33,.74,1.42].some(y=>clear(local(f.p,x,z),y))))
      })
      assert.ok(Math.abs(first.t-run.seen)<=(id==='008'?3/hz:0),id+' / '+action.id+' '+first.t+' vs '+run.seen)
    }
  }
})
