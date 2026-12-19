import test from 'node:test'
import assert from 'node:assert/strict'
import {Raycaster,Vector3} from 'three'
import {lesson,simulate,visible,oncoming,local,clearance,hz} from '../src/academy/scenario.ts'
import {record,shuffled} from '../src/academy/engine.ts'
import {parking,parked,doorGap} from '../src/academy/parking.ts'
import {distanceLesson,rim,bend} from '../src/academy/distance.ts'
import {occupiedCar,flashing,truck} from '../src/academy/transport.ts'
import {saloon as car,carSignal} from '../src/fleet.ts'

test('the approach is identical and the whole opposing car is behind the minibus at decision time',()=>{
  const runs=lesson.actions.map(a=>simulate(a.id))
  for(let i=-Math.round(lesson.rider.approach*hz);i<=0;i++){
    const t=i/hz,f=runs[0].at(t)
    for(const run of runs)assert.deepEqual(run.at(t),f)
    assert.equal(visible({x:lesson.rider.x,z:f.z},f.p),false)
    assert.equal(Math.round(f.speed*3.6),48)
  }
})
test('actual vehicle meshes occlude the car from rider eye height and then reveal it',()=>{
  const minibus=truck().root,auto=car(0)
  minibus.updateMatrixWorld()
  const run=simulate('hold'),ray=new Raycaster(),eye=new Vector3(),target=new Vector3()
  function inView(t){
    const {z,p}=run.at(t)
    eye.set(lesson.rider.x,1.72,z)
    auto.position.set(p.x,0,p.z)
    auto.rotation.y=Math.PI+p.angle
    auto.updateMatrixWorld()
    for(const mesh of auto.children){
      const vertices=mesh.geometry.getAttribute('position')
      for(let i=0;i<vertices.count;i+=13){
        target.fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld)
        ray.far=target.distanceTo(eye)
        ray.set(eye,target.sub(eye).normalize())
        if(!ray.intersectObject(minibus,true).length)return true
      }
    }
    return false
  }
  for(const t of [-4.2,-3,-2,-1,0,run.seen-.1])assert.equal(inView(t),false,'early appearance at '+t)
  assert.ok(inView(run.seen+.1))
})
test('right hand traffic, tangent left turn, constant speed, no truck intersection',()=>{
  const c=lesson.car,r=lesson.rider
  assert.ok(c.x<0&&lesson.truck.left>0&&lesson.truck.right<lesson.city.lane&&r.x>lesson.city.lane)
  let prev=oncoming(-4.2)
  for(let i=-419;i<400;i++){
    const p=oncoming(i/100)
    assert.ok(Math.abs(Math.hypot(p.x-prev.x,p.z-prev.z)-c.speed*.01)<.00001)
    assert.ok(p.angle>=prev.angle)
    for(const side of [-.92,.92])for(const end of [-2.18,2.18])assert.ok(local(p,side,end).z<lesson.truck.front)
    prev=p
  }
  assert.ok(prev.x>r.x&&prev.z===c.exitZ&&prev.angle===Math.PI/2)
})
test('identical car trajectory, separation and stopping are determined by the motion',()=>{
  const [fast,steady,early]=lesson.actions.map(a=>simulate(a.id))
  for(const r of [fast,steady,early]){
    assert.deepEqual(r.at(1.7).p,oncoming(1.7))
    assert.ok(r.seen>0&&r.seen<1)
    assert.equal(r.last.z,simulate(r.action.id).last.z)
  }
  assert.ok(fast.first.speed>steady.first.speed&&steady.first.speed>early.first.speed)
  assert.ok(clearance(fast.last.z,fast.last.p)<=0&&fast.last.speed>0)
  assert.ok(steady.nearest>0&&steady.nearest<2&&steady.last.speed===0)
  assert.ok(early.nearest>5&&early.stop.z-1.12>9.5&&early.stop.speed===0)
  assert.ok(early.resume.p.x-2.18>lesson.rider.x+.46&&early.resume.t<lesson.greenUntil)
  assert.ok(early.last.z< -20&&early.last.speed>0&&early.last.t<lesson.greenUntil)
})

test('left indicators alternate on simulation time, front and rear, with independent brake lights',()=>{
  const van=truck(),opposing=car(0),blink=(t,active)=>carSignal(opposing,active&&flashing(t))
  const colors=g=>g.children.filter(m=>m.isMesh).map(m=>m.material.color.getHexString())
  const sample=(t,brake=true)=>{
    van.blink(t,brake);blink(t,true)
    return [colors(van.root),colors(opposing)]
  }
  const a=sample(0),b=sample(.26)
  assert.ok(a[0].includes('ffac14')&&!b[0].includes('ffac14'))
  assert.ok(a[1].includes('ffae13')&&!b[1].includes('ffae13'))
  assert.deepEqual(a,sample(0))
  assert.ok(a[0].includes('ff2e20')&&!sample(0,false)[0].includes('ff2e20'))
  blink(0,false);assert.ok(!colors(opposing).includes('ffae13'))
})

test('hinge, rendered door and collision footprint agree throughout the swing',()=>{
  const model=occupiedCar(),end=new Vector3()
  for(let i=0;i<16;i++){
    const angle=i*parked.max/15
    model.update(2,angle);model.root.updateMatrixWorld()
    end.set(0,.68,parked.length).applyMatrix4(model.hinge.matrixWorld)
    assert.ok(Math.abs(end.x-(parked.pivotX-parked.length*Math.sin(angle)))<1e-6)
    assert.ok(Math.abs(end.z-(parked.pivotZ+parked.length*Math.cos(angle)))<1e-6)
    assert.ok(doorGap(end.x,end.z,angle)<=0)
  }
  assert.ok(doorGap(3.44,0,0)>0&&doorGap(3.44,0,parked.max)<0)
})

test('all twelve runs have reproducible events and geometry, staying in the lane',()=>{
  for(const c of [lesson,parking,distanceLesson]){
    const runs=c.actions.map(a=>record(c,a.id))
    assert.equal(new Set(c.actions.map(a=>a.id)).size,4)
    assert.deepEqual(runs.slice(0,3).map(r=>r.result),['contact','close','clear'])
    assert.ok(runs[0].nearest<=0&&runs[1].nearest>0&&runs[2].nearest>runs[1].nearest)
    for(const run of runs){
      assert.deepEqual(run.events,record(c,run.action.id).events)
      assert.ok(run.events.every(e=>e.time>=-c.rider.approach&&e.time<=run.last.t))
      for(const f of run.frames){
        if(f.t<=0){assert.deepEqual(f,runs[0].at(f.t));assert.ok(f.hidden)}
        if(c===parking)assert.ok(f.x-.46>0&&f.x+.46<4.05)
        if(c===distanceLesson){
          assert.ok(f.z-f.p.z>4&&f.x-bend(f.z)>.46&&f.x-bend(f.z)<3.54)
          assert.ok(f.p.x-bend(f.p.z)>.92&&f.p.x-bend(f.p.z)<3.08)
        }
      }
      if(run.result==='clear')assert.ok(run.last.z< -18&&run.last.speed>0)
    }
  }
})

test('the real leading vehicle hides the road damage until after the question',()=>{
  const auto=car(2),ray=new Raycaster(),eye=new Vector3(),target=new Vector3()
  function covered(f){
    eye.set(f.x,1.72,f.z)
    auto.position.set(f.p.x,0,f.p.z);auto.rotation.y=Math.PI+f.p.angle
    auto.updateMatrixWorld()
    return rim.every(q=>{
      target.set(q.x,.014,q.z)
      ray.far=target.distanceTo(eye)
      ray.set(eye,target.sub(eye).normalize())
      return ray.intersectObject(auto,true).length>0
    })
  }
  const margins=[]
  for(const action of distanceLesson.actions){
    const run=record(distanceLesson,action.id)
    for(let i=-16;i<=0;i++)assert.ok(covered(run.at(i/4)),'visible at '+i/4)
    assert.ok(!covered(run.at(run.seen+.15)))
    margins.push(run.closest.t-run.seen)
  }
  assert.ok(margins[0]<margins[1]&&margins[1]<margins[2])
})
test('Fisher-Yates preserves IDs and original order in the lesson definition',()=>{
  const initial=lesson.actions.map(a=>a.id)
  const orders=new Set()
  for(let a=0;a<4;a++)for(let b=0;b<3;b++)for(let c=0;c<2;c++){
    const draws=[a/4,b/3,c/2]
    orders.add(shuffled(lesson.actions,()=>draws.shift()).map(x=>x.id).join())
  }
  assert.equal(orders.size,24)
  assert.deepEqual(lesson.actions.map(a=>a.id),initial)
})
