import test from 'node:test'
import assert from 'node:assert/strict'
import {Ride} from '../src/ride.ts'
import {route,frame,boundary} from '../src/route.ts'
import {step,presets} from '../src/handling.ts'
import {KeyTimeline} from '../src/input.ts'
import {ChaseCamera} from '../src/camera.ts'

const flat={...route,frame:()=>({grade:0,curve:0})}
function rolling({model='Adventure',preset='Arcade',sensitivity=1,kmh=100,x=0,course=flat}={}){
  const r=new Ride(course,model,'Time Attack',preset,sensitivity)
  r.phase='riding';r.bike.speed=kmh/3.6;r.offset=x
  return r
}
function run(r,n,steer=0,throttle=false,brake=false){
  for(let i=0;i<n;i++)r.step({steer,throttle,brake},step)
}

test('moderate asphalt steering costs no speed across classes, presets and patch seams',()=>{
  for(const model of ['Adventure','Sport','Enduro'])for(const preset of Object.keys(presets)){
    for(const direction of [-1,1])for(const gas of [true,false]){
      const a=rolling({model,preset}),b=rolling({model,preset})
      a.s=b.s=95.7
      for(let i=0;i<120;i++){
        run(a,1,0,gas);run(b,1,i<36?direction:0,gas)
        assert.equal(a.bike.speed,b.bike.speed)
        assert.equal(b.rough,false)
        assert.equal(b.collisions,0)
      }
      assert.ok(b.s>96&&b.offset*direction>.25)
      assert.equal(b.bike.speed>100/3.6,gas)
    }
  }
})
test('real Alpine Pass straights remain asphalt across adjacent 96 m sections',()=>{
  for(const x of [0,4.64,-4.64]){
    const r=rolling({course:route,x,preset:'Balanced'})
    r.s=765
    run(r,440,0,true)
    assert.ok(r.s>864)
    assert.equal(r.offset,x)
    assert.ok(!r.rough&&!r.penalty&&r.bike.speed>100/3.6)
  }
  assert.ok(boundary(900,1,.26)>boundary(900,1,.54))
  assert.equal(boundary(0,-1,.54),5.65-.11)
})
test('Arcade releases the steering progressively, with limited opposite bank and gentle centring outside the middle',()=>{
  for(const kmh of [25,65,100,150]){
    const tap=rolling({kmh}),hold=rolling({kmh})
    run(tap,12,1);run(hold,60,1)
    assert.ok(tap.bike.steering>0&&tap.bike.lean>0)
    const before=tap.bike.steering
    run(tap,1)
    assert.ok(tap.bike.steering>0&&tap.bike.steering<before)
    run(tap,347)
    assert.ok(tap.offset>.05&&tap.offset<.75)
    for(let i=0;i<300;i++){
      run(hold,1)
      assert.ok(hold.bike.lean>-.18)
    }
    assert.ok(hold.offset>tap.offset&&hold.offset<4)
    assert.ok(hold.bike.assistForce<0)
  }
  const r=rolling({x:2})
  run(r,240)
  assert.ok(r.offset>.75&&r.offset<2)
})
test('manual modes only assist after a turn, sensitivity changes tap response',()=>{
  const results=[]
  for(const preset of ['Balanced','Expert']){
    const r=rolling({preset})
    r.heading=.05;run(r,10)
    assert.equal(r.bike.assistForce,0)
    run(r,20,1);run(r,80)
    results.push(r.heading)
    run(r,1,1)
    assert.equal(r.bike.assistForce,0)
  }
  assert.ok(results[0]<results[1])
  const low=rolling({sensitivity:.7}),high=rolling({sensitivity:1.3})
  run(low,10,1);run(high,10,1)
  assert.ok(low.bike.steering<high.bike.steering)
})
test('gravel resistance ramps up gradually and the rider can steer back on either side',()=>{
  for(const model of ['Adventure','Sport','Enduro'])for(const side of [-1,1]){
    const r=rolling({model,x:side*4.85})
    run(r,60)
    assert.ok(r.bike.speed*3.6>89&&r.bike.speed*3.6<97)
    run(r,36,-side,true);run(r,60,0,true)
    assert.ok(!r.rough&&r.collisions===0&&r.bike.speed>25)
  }
  const graze=rolling({x:5.29})
  graze.heading=.035
  run(graze,2)
  assert.equal(graze.collisions,1)
  assert.ok(!graze.blocked&&graze.bike.speed>18)
  run(graze,48,-1,true);run(graze,60,0,true)
  assert.ok(!graze.rough&&!graze.blocked&&graze.collisions===1)
})
test('Arcade glances on either rail ease back on release without killing momentum',()=>{
  for(const side of [-1,1])for(const kmh of [60,100,150]){
    const r=rolling({x:side*4.6,kmh})
    for(let i=0;i<120&&!r.edgeSide;i++)run(r,1,side,true)
    assert.equal(r.edgeSide,side)
    const v=r.bike.speed
    run(r,30,side,true)
    run(r,100,0,true)
    assert.ok(!r.rough&&!r.blocked&&r.collisions===1)
    assert.ok(r.bike.speed>v-3)
  }
})
test('brushing a car takes little speed and separates gradually on either side',()=>{
  for(const side of [-1,1]){
    const r=rolling()
    const car=r.traffic.cars[0]
    r.s=car.s-3.2
    r.offset=car.x+side*1.12
    run(r,1)
    assert.equal(r.lastImpact,'brush')
    assert.ok(r.bike.speed*3.6>99)
    run(r,19)
    assert.ok(Math.abs(car.x-r.offset)>1.38&&r.collisions===1)
    run(r,26)
    assert.ok(r.bike.speed*3.6>90&&r.bike.speed*3.6<97)
  }
})
test('a short press between display frames survives, replay is independent of display frequency',()=>{
  function replay(hz){
    const timeline=new KeyTimeline(),r=rolling()
    const transitions=[[0,'KeyW',true],[107,'KeyD',true],[207,'KeyD',false],
      [860,'ArrowLeft',true],[991,'ArrowLeft',false],[1333,'KeyW',false],[1512,'KeyS',true]]
    let ticks=0,peak=0
    for(let i=1;i<=hz*2;i++){
      const now=i*1000/hz
      while(transitions.length&&transitions[0][0]<=now){
        const [at,key,down]=transitions.shift()
        timeline.change(key,down,at)
      }
      while((ticks+1)*hz<=i*120){
        r.step(timeline.sample(++ticks*1000/120),step)
        peak=Math.max(peak,r.bike.lean)
      }
    }
    assert.ok(peak>.1)
    return [r.s,r.offset,r.heading,r.bike.speed,r.bike.lean,r.bike.drive]
  }
  const baseline=replay(120)
  for(const hz of [30,60,90,144])assert.deepEqual(replay(hz),baseline)
  const keys=new KeyTimeline()
  keys.change('KeyA',true,1);keys.change('KeyA',false,2)
  assert.equal(keys.sample(8).steer,-1)
  assert.equal(keys.sample(17).steer,0)
})
test('chase and wide camera keep a stable horizon through steering, braking and a camera change',()=>{
  const r=rolling({course:route}),cam=new ChaseCamera(47,16/9,.075,12000)
  r.s=770;cam.update(r,1)
  const start=cam.position.z-frame(r.s).z
  for(let i=0;i<100;i++){
    if(i===20)cam.wide=true
    const oldFov=cam.fov,oldYaw=cam.rotation.y
    run(r,2,i<12?1:0,i<35,i>=35)
    cam.update(r,1/60)
    assert.ok(Math.abs(cam.rotation.z)<.03)
    assert.ok(Math.abs(cam.rotation.y-oldYaw)<.04)
    assert.ok(Math.abs(cam.fov-oldFov)<.15)
  }
  assert.ok(cam.position.z-frame(r.s).z>start+2)
})
