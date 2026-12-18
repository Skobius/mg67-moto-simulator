import test from 'node:test'
import assert from 'node:assert/strict'
import {Ride,Bike,brakeAdvice} from '../src/ride.ts'
import {driver} from './driver.mjs'
import {route,frame,length} from '../src/route.ts'

const gas={throttle:true,brake:false,steer:0}
function run(r,n,keys=gas){for(let i=0;i<n;i++)r.step(keys,1/120)}
test('clock, brake, pause and reset',()=>{
  const r=new Ride(route)
  run(r,120,{...gas,throttle:false}); assert.equal(r.elapsed,0)
  run(r,240);assert.ok(r.bike.speed>11)
  r.pause();const s=r.s
  run(r,240);assert.equal(r.s,s);r.pause()
  run(r,240,{...gas,brake:true});assert.equal(r.bike.speed,0)
  r.reset();assert.deepEqual(r,new Ride(route))
})
test('continuous centre line with bounded grade and curvature',()=>{
  for(let i=0;i<length;i++){
    const a=frame(i),b=frame(i+1)
    assert.ok(Math.abs(Math.hypot(a.x-b.x,a.z-b.z)-1)<1e-8)
    assert.ok(Math.abs(a.grade)<.21&&Math.abs(a.curve)<.032)
  }
})
test('W alone leaves the road and stays stopped until the rider steers back',()=>{
  const r=new Ride(route)
  run(r,25*120)
  assert.ok(r.blocked&&r.rough&&r.s>300&&r.s<700)
  const stopped=r.s,side=Math.sign(r.offset)
  run(r,180*120)
  assert.equal(r.s,stopped)
  assert.equal(r.bike.speed,0)
  run(r,120,{...gas,steer:side})
  assert.equal(r.s,stopped)
  run(r,60,{...gas,steer:-side})
  run(r,180)
  assert.ok(!r.blocked&&!r.rough&&r.s>stopped)
})
test('speed, grip and roll inertia constrain a change of direction',()=>{
  function turn(speed,brake=false){
    const bike=new Bike('Adventure','Balanced')
    bike.speed=speed
    for(let i=0;i<60;i++)bike.update({steer:1,brake,throttle:false},1/120,0,false)
    return bike
  }
  const b=turn(20)
  assert.ok(b.lean>.65&&b.lean<.83)
  assert.ok(turn(40).yawRate<b.yawRate*.55)
  assert.ok(turn(20,true).lean<b.lean)
  assert.ok(turn(5).lean<.3)
  const previous=b.lean
  b.update({...gas,steer:-1},1/120,0,false)
  assert.ok(b.lean>0&&Math.abs(b.lean-previous)<.03)
  for(let i=0;i<90;i++)b.update({...gas,steer:-1},1/120,0,false)
  assert.ok(b.lean<-.6)
})
test('momentum persists on throttle release and braking stops sooner',()=>{
  function rollout(brake){
    const b=new Bike()
    b.speed=25
    for(let i=0;i<120;i++)b.update({steer:0,brake,throttle:false},1/120,0,false)
    return b.speed
  }
  assert.ok(rollout(false)>22&&rollout(false)<25)
  assert.ok(rollout(true)<17)
})
test('advice anticipates tight turns without changing speed or steering',()=>{
  const course={length:300,edge:4,frame:s=>({curve:s>60?-.02:0,grade:0})}
  assert.equal(brakeAdvice(course,0,15),null)
  assert.deepEqual(brakeAdvice(course,0,34),{direction:'left',kmh:65})
  const r=new Ride(course)
  run(r,360)
  assert.equal(r.offset,0)
  assert.equal(r.bike.lean,0)
})
test('both shoulders allow restarting after prolonged outward steering on an independent course',()=>{
  const course={length:300,edge:4,frame:()=>({grade:0,curve:0})}
  for(const steer of [-1,1]){
    const r=new Ride(course)
    run(r,360)
    run(r,1200,{...gas,steer})
    assert.ok(r.blocked&&Math.abs(r.offset)<=4.62)
    assert.equal(Math.sign(r.offset),steer)
    run(r,150,{...gas,steer:-steer})
    assert.ok(!r.rough&&!r.blocked)
  }
})
function attempt(mode){
  const r=new Ride(route,'Adventure','Time Attack','Balanced')
  for(let n=0;n<4000&&!r.blocked&&r.phase!=='finished';n++){
    const keys=driver(r.s,r.offset,r.bike.speed,r.heading,r.bike.lean,r.preset)
    if(mode!=='brake')keys.brake=false
    if(mode==='full')keys.throttle=true
    // The impact can end and a held inward key can move the bike again
    // within 100 ms. Observe the stop on the exact step where it occurs.
    for(let i=0;i<12&&!r.blocked;i++)run(r,1,keys)
  }
  return r
}
test('same steering strategy runs wide at full throttle and when only coasting',()=>{
  for(const mode of ['full','coast']){
    const r=attempt(mode)
    assert.ok(r.roughTime>0&&r.penalty>0)
  }
})
test('braking before turns allows a complete run and restart',()=>{
  const r=attempt('brake')
  assert.equal(r.phase,'finished')
  assert.equal(r.s,length)
  assert.equal(r.roughTime,0)
  const t=r.elapsed
  assert.ok(t>240&&t<360)
  run(r,120);assert.equal(t,r.elapsed)
  r.reset();assert.equal(r.phase,'ready')
})
test('class-specific engine, top speed, agility and gravel grip',()=>{
  function accelerate(model,rough,n){
    const bike=new Bike(model,'Balanced')
    for(let i=0;i<n;i++)bike.update({...gas,steer:1},1/120,0,rough)
    return bike
  }
  for(const [model,top] of [['Adventure',180],['Sport',250],['Enduro',150]]){
    assert.ok(Math.abs(accelerate(model,false,4800).speed*3.6-top)<.1)
  }
  assert.ok(accelerate('Sport',false,240).speed>accelerate('Adventure',false,240).speed)
  assert.ok(accelerate('Enduro',true,360).speed>accelerate('Sport',true,360).speed)
  assert.ok(accelerate('Enduro',false,100).lean>accelerate('Adventure',false,100).lean)
})
test('Arcade helps through the first bend and allows a quick correction at speed',()=>{
  for(const model of ['Adventure','Sport','Enduro']){
    for(const mode of ['Time Attack','Free Ride']){
      const r=new Ride(route,model,mode,'Arcade')
      for(let i=0;i<6000&&!r.edgeSide;i++)run(r,1)
      assert.ok(r.edgeSide&&r.s>300&&r.s<1600)
      const penalty=r.penalty,v=r.bike.speed
      assert.equal(penalty>0,mode==='Time Attack')
      run(r,36)
      assert.ok(r.bike.speed>v*.9)
      run(r,28,{...gas,steer:-r.edgeSide})
      run(r,36)
      assert.ok(!r.rough&&!r.blocked&&r.protection>0)
      assert.equal(r.penalty,penalty)
      assert.equal(r.collisions,1)
    }
  }
})
test('both traffic lanes, collision, recovery, immunity and clock by mode',()=>{
  const flat={length:3000,edge:4.65,frame:()=>({grade:0,curve:0})}
  for(const mode of ['Time Attack','Free Ride'])for(const lane of [0,1]){
    const r=new Ride(flat,'Adventure',mode)
    const car=r.traffic.cars[lane]
    r.offset=car.x;r.bike.speed=27;r.s=car.s-3.2
    run(r,1)
    assert.equal(r.lastImpact,'car')
    assert.ok(r.impact>0&&r.protection>2&&r.bike.speed<8)
    assert.ok(Math.abs(r.offset)>2,'Recovery must not snap to centre')
    assert.equal(r.penalty,mode==='Time Attack'?5:0)
    assert.equal(r.total,r.elapsed+r.penalty)
    run(r,47)
    assert.ok(Math.abs(r.offset)<.02)
    r.offset=car.x
    r.s=car.s
    run(r,20)
    assert.equal(r.collisions,1)
    r.offset=0
    run(r,300)
    assert.equal(r.protection,0)
    assert.ok(r.bike.speed>15)
    assert.equal(r.collisions,1)
    r.reset()
    assert.equal(r.penalty,0)
    assert.equal(r.collisions,0)
  }
})
test('Arcade at touring speed needs only occasional taps without previewing turns',()=>{
  for(const model of ['Adventure','Sport','Enduro']){
    const r=new Ride(route,model)
    let taps=0
    // Read only the current lane position and speed every quarter second.
    for(let i=0;i<1440&&r.phase!=='finished';i++){
      const steer=Math.abs(r.offset)>.85?-Math.sign(r.offset):0
      if(steer)taps++
      run(r,30,{throttle:r.bike.speed*3.6<95,brake:false,steer})
    }
    assert.equal(r.phase,'finished',model)
    assert.equal(r.collisions,0,model)
    assert.ok(taps>0&&taps<100,model)
  }
})
test('all classes finish Alpine Pass with keyboard input and active traffic',()=>{
  for(const model of ['Adventure','Sport','Enduro']){
    const r=new Ride(route,model)
    for(let i=0;i<4320&&!r.blocked&&r.phase!=='finished';i++){
      run(r,10,driver(r.s,r.offset,r.bike.speed,r.heading,r.bike.lean))
    }
    assert.equal(r.s,length,model)
    assert.equal(r.penalty,0)
    assert.equal(r.phase,'finished')
  }
})
