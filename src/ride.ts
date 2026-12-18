import {models,type Model,type Mode} from './models.ts'
import {Traffic} from './traffic.ts'
import {presets,type Preset} from './handling.ts'

export type Input={throttle:boolean,brake:boolean,steer:number}
export type Course={length:number, edge:number,boundary?:(s:number,side:number,halfWidth:number)=>number,frame:(metres:number)=>{curve:number,grade:number}}
export const clamp=(n:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,n))
export const smooth=(x:number,target:number,k:number,dt:number)=>x+(target-x)*(1-Math.exp(-dt*k))

const gravity=9.81
export class Bike {
  readonly spec:typeof models[Model]
  readonly tuning:typeof presets[Preset]
  readonly sensitivity:number
  constructor(model:Model='Adventure',preset:Preset='Arcade',sensitivity=1){
    this.spec=models[model]
    this.tuning=presets[preset]
    this.sensitivity=clamp(sensitivity,.7,1.3)
  }
  steering=0
  private assistTime=0
  assistForce=0
  gravel=0
  acceleration=0
  slowing='none'
  speed=0
  lean=0
  rollRate=0
  yawRate=0
  spin=0
  braking=false
  drive=0

  update(input:Input,dt:number,grade:number,rough:boolean,heading=0,curve=0) {
    const v=this.speed,spec=this.spec,tune=this.tuning
    // Crossing the painted line does nothing. Only the tyre on gravel changes grip.
    this.gravel=smooth(this.gravel,rough?1:0,rough?6:11,dt)
    if(!rough&&this.gravel<.001)this.gravel=0
    const grip=spec.grip+(spec.dirt-spec.grip)*this.gravel
    const air=.00125*v*v
    const gravelDrag=this.gravel*tune.gravel*(1.15+.097*v)*5.4/spec.dirt
    const slope=gravity*grade
    const demand=input.brake?-spec.brake:input.throttle?spec.power*(1-(v*3.6/spec.top)**2)+air:-.62
    this.braking=input.brake
    this.drive=smooth(this.drive,demand,input.brake?13:9,dt)
    const tyreForce=clamp(this.drive,-grip*.88,grip*.84)
    const traction=tyreForce>0?tyreForce*(1-.55*this.gravel*clamp((v-8)/14,0,1)):tyreForce
    const net=traction-air-slope-gravelDrag
    this.speed=v===0&&demand<=0?0:clamp(v+net*dt,0,spec.top/3.6)
    if(this.speed===0&&demand<=0)this.drive=0
    this.spin-=this.speed*dt/.35
    this.acceleration=(this.speed-v)/dt
    this.slowing=this.acceleration>=-.1?'none':input.brake||traction< -1?'brake':
      gravelDrag>Math.max(air,slope)?'gravel':slope>air?'uphill':input.throttle?'drag':'coast'

    // A held key can always reach full lock. Sensitivity changes the initial response.
    const manual=clamp(input.steer,-1,1)
    const agility=spec.roll/13
    if(tune===presets.Arcade){
      // A tap changes the line, not the permanent direction of travel.
      const rate=manual===0||manual*this.steering<0?1/tune.release:agility*this.sensitivity/tune.rise
      this.steering=smooth(this.steering,manual,rate,dt)
      const load=curve*this.speed**2
      const bank=clamp(.48*this.steering*Math.min(1,this.speed/12)+clamp(.037*load,-.5,.5),-.7,.7)
      const lean=smooth(this.lean,bank,7*agility,dt)
      this.rollRate=(lean-this.lean)/dt
      this.lean=lean
      return
    }
    const rise=tune.rise*(.76+Math.min(1.15,v/46)*.8)/(agility*this.sensitivity)
    const rate=manual===0||manual*this.steering<0?1/tune.release:1/rise
    this.steering+=clamp(manual-this.steering,-dt*rate,dt*rate)
    const lateral=Math.sqrt(grip*grip-traction*traction)
    const limit=Math.min(lateral,this.speed**2/spec.radius,gravity*Math.tan(spec.bank))
    const response=(spec.roll-Math.min(this.speed,60)*.055)*tune.roll
    // Dampen residual lateral speed only on release. No offset or route target.
    const lateralSpeed=this.speed*Math.sin(heading)
    const predicted=lateralSpeed+gravity*Math.tan(this.lean)*.5/response
    this.assistTime=manual?1.7:Math.max(0,this.assistTime-dt)
    const authority=Math.min(tune.assistLimit,limit*.68)*Math.min(1,this.assistTime/.55)
    const restore=clamp(-predicted*tune.damping,-authority,authority)*(1-Math.abs(this.steering))
    this.assistForce=manual||!this.assistTime?0:smooth(this.assistForce,restore,16,dt)
    // Let the steering damper settle the front wheel without a second full
    // bank in the opposite direction. Applied yaw still turns the velocity.
    const request=clamp(this.steering*limit+this.assistForce*.24,-limit,limit)
    const target=Math.atan(request/gravity)
    const rollAccel=response*response*(target-this.lean)-1.9*response*this.rollRate
    this.rollRate=clamp(this.rollRate+rollAccel*dt,-3.45,3.45)
    this.lean+=this.rollRate*dt
    const sideForce=clamp(gravity*Math.tan(this.lean)+.76*this.assistForce,-limit,limit)
    this.yawRate=this.speed>.01?sideForce/this.speed:0
  }
}

// Advisory only. Leave margin for rolling into a turn after braking.
export function brakeAdvice(course:Course,s:number,speed:number){
  if(speed<14)return null
  const lookAhead=Math.min(course.length-s,speed*.65+speed*speed/14)
  let mostUrgent=0, advice=null
  for(let d=0;d<=lookAhead;d+=3){
    const curve=course.frame(s+d).curve
    if(Math.abs(curve)<.004)continue
    const entry=Math.sqrt(7.5/Math.abs(curve))
    const margin=speed*speed-entry*entry-14*Math.max(0,d-speed*.65)
    if(margin>mostUrgent){
      mostUrgent=margin
      advice={direction:curve>0?'right':'left',kmh:Math.floor(entry*3.6/5)*5}
    }
  }
  return advice
}

export class Ride {
  phase:'ready'|'riding'|'paused'|'finished'='ready'
  bike:Bike
  traffic:Traffic
  model:Model
  mode:Mode
  preset:Preset
  sensitivity:number
  rawSteer=0
  stepTime=0
  edgeSide=0
  private recoveryX=0
  private slideTime=0
  private glancing=false
  private scrapeLoss=0
  penalty=0
  impact=0
  collisions=0
  protection=0
  lastImpact:'car'|'edge'|'brush'='edge'
  get total(){return this.elapsed+this.penalty}
  s=0
  offset=0
  heading=0
  elapsed=0
  maxSpeed=0
  roughTime=0
  blocked=false
  readonly course:Course
  constructor(course:Course,model:Model='Adventure',mode:Mode='Time Attack',preset:Preset='Arcade',sensitivity=1){
    this.course=course
    this.model=model
    this.mode=mode
    this.preset=preset
    this.sensitivity=sensitivity
    this.bike=new Bike(model,preset,sensitivity)
    this.traffic=new Traffic(course.length)
  }
  private crash(kind:'car'|'edge'|'brush',separation=0){
    const b=this.bike
    if(kind==='edge'){
      this.edgeSide=Math.sign(this.offset)
      this.heading=0
      this.recoveryX=0
    }
    if(this.protection>0)return
    this.lastImpact=kind
    this.collisions++
    this.impact=kind==='car'?.38:.16
    this.protection=2.4
    if(this.mode==='Time Attack')this.penalty+=kind==='car'?5:kind==='brush'?1:3
    if(kind==='car'){
      this.heading=0
      b.steering=0
      this.recoveryX=this.offset
      b.speed=Math.min(8,b.speed*.24)
      b.rollRate=b.drive=b.yawRate=0
      b.slowing='car contact'
    }else{
      // Remove at most 5.4 km/h over the slide, never in the contact frame.
      this.scrapeLoss=Math.min(1.5,b.speed*.06)
      this.recoveryX=separation
    }
  }
  private arcadeHeading(curve:number,dt:number){
    const b=this.bike,v=b.speed
    const load=curve*v*v
    // Gentle bends need very little input. Fast corners still push outwards.
    const drift=clamp(.002*load+.005*Math.sign(load)*Math.max(0,Math.abs(load)-7),-.24,.24)
    const steer=b.steering*(.32-.0025*Math.min(v,56))
    const centre=(this.offset-clamp(this.offset,-.75,.75))*.021
    const target=steer-drift-centre*(1-Math.abs(b.steering))
    const next=smooth(this.heading,target,7,dt)
    b.yawRate=(next-this.heading)/dt+curve*v
    b.assistForce=v*(curve*v-(steer-target)*(1-Math.exp(-7*dt))/dt)
    return next
  }
  get rough(){return Math.abs(this.offset)>this.course.edge}
  reset(model=this.model,mode=this.mode,preset=this.preset,sensitivity=this.sensitivity){
    Object.assign(this,new Ride(this.course,model,mode,preset,sensitivity))
  }
  pause(){
    if(this.phase==='riding') this.phase='paused'
    else if(this.phase==='paused') this.phase='riding'
  }
  step(input:Input,dt:number){
    if(this.phase==='ready' && input.throttle) this.phase='riding'
    if(this.phase!=='riding')return
    const b=this.bike,previousSpeed=b.speed
    this.rawSteer=input.steer
    this.stepTime=dt
    this.elapsed+=dt
    this.traffic.step(dt)
    const previousImpact=this.impact
    this.impact=Math.max(0,this.impact-dt)
    this.protection=Math.max(0,this.protection-dt)
    if(this.rough)this.roughTime+=dt
    const f=this.course.frame(this.s)
    if(this.edgeSide&&(input.steer*this.edgeSide<0||(this.glancing&&!input.steer))){
      this.heading=-this.edgeSide*.085
      b.steering=b.rollRate=b.yawRate=0
      this.edgeSide=0
      this.slideTime=0
      this.blocked=false
    }
    b.update(input,dt,f.grade,this.rough,this.heading,f.curve)
    if(this.scrapeLoss>0){
      const loss=Math.min(this.scrapeLoss,4.5*dt)
      this.scrapeLoss-=loss
      b.speed=Math.max(0,b.speed-loss)
      b.slowing=this.lastImpact==='edge'?'road edge':'car contact'
    }
    if(this.edgeSide){
      // Keep driving along the barrier. Only prolonged wall riding builds
      // enough friction to stop the bike. Steering in releases it immediately.
      b.lean=smooth(b.lean,0,14,dt)
      b.assistForce=b.yawRate=0
      this.slideTime+=dt
      const friction=clamp((this.slideTime-1.6)/1.5,0,1)*12
      b.speed=Math.max(0,b.speed-friction*dt)
      if(friction)b.slowing='road edge'
      this.blocked=b.speed===0
    }
    const wasRough=this.rough
    this.maxSpeed=Math.max(this.maxSpeed,b.speed)
    const ds=b.speed*Math.cos(this.heading)*dt/(1-f.curve*this.offset)
    this.offset+=b.speed*Math.sin(this.heading)*dt
    if(!this.edgeSide&&!this.recoveryX){
      this.heading=this.preset==='Arcade'?this.arcadeHeading(f.curve,dt):
        clamp(this.heading+b.yawRate*dt-f.curve*ds,-1.15,1.15)
    }
    this.s=Math.min(this.course.length,this.s+ds)
    // Ease the separation impulse across the visible impact instead of snapping.
    if(this.recoveryX){
      const ease=(t:number)=>{const u=t/(this.lastImpact==='brush'?.16:.38);return u*u*(3-2*u)}
      this.offset+=this.recoveryX*(ease(this.impact)-ease(previousImpact))
      if(!this.impact)this.recoveryX=0
    }
    const limit=this.course.boundary?.(this.s,Math.sign(this.offset),b.spec.halfWidth)??this.course.edge+.62
    if(this.edgeSide)this.offset=this.edgeSide*limit
    else if(Math.abs(this.offset)>limit){
      this.offset=Math.sign(this.offset)*limit
      // Only a fast run wide needs a deliberate correction in Arcade.
      this.glancing=this.preset==='Arcade'&&-Math.sign(this.offset)*f.curve*b.speed**2<20
      this.crash('edge')
    }else if(!this.protection){
      const hit=this.traffic.contact(this.s,this.offset,this.heading,b.lean)
      if(hit){
        const depth=hit.width-Math.abs(hit.gap)
        if(depth<.5)this.crash('brush',-Math.sign(hit.gap)*(depth+.1))
        else this.crash('car')
      }
    }
    b.acceleration=(b.speed-previousSpeed)/dt
    if(!wasRough&&this.rough&&this.mode==='Time Attack'&&!this.protection)this.penalty+=1
    if(this.s>=this.course.length) this.phase='finished'
  }
}
export function transmission(speed:number,top=180){
  const k=speed*3.6*180/top, gear=1+[44,72,100,128,154].filter(n=>k>=n).length
  const rpm=gear===1?1500+k*160:4900+(k-[0,44,72,100,128,154][gear-1])*130
  return {gear,rpm}
}
