import type { Model } from './models.ts'
import {transmission,type Ride} from './ride.ts'
import type {Frame} from './academy/engine.ts'
import {models} from './models.ts'

export class AudioEngine {
  private ctx?:AudioContext
  private gain?:GainNode
  private motor?:OscillatorNode
  private air?:GainNode
  private filter?:BiquadFilterNode
  private model?:Model
  private noise?:AudioBuffer
  private street?:ReturnType<typeof streetSound>
  volume=.7
  muted=false
  start(){
    if(this.muted||!window.AudioContext)return
    if(this.ctx){void this.ctx.resume();return}
    const ctx=this.ctx=new AudioContext()
    const master=this.gain=ctx.createGain()
    master.gain.value=0
    master.connect(ctx.destination)
    const motor=this.motor=ctx.createOscillator()
    this.filter=ctx.createBiquadFilter()
    motor.connect(this.filter).connect(master);motor.start()
    const buf=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
    this.noise=buf
    const data=buf.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    const wind=ctx.createBufferSource(), low=ctx.createBiquadFilter()
    low.frequency.value=750
    wind.buffer=buf;wind.loop=true
    this.air=ctx.createGain()
    wind.connect(low).connect(this.air).connect(master);wind.start()
  }
  update(ride:Ride){
    this.engine(ride.model,ride.bike.speed,Math.max(0,ride.bike.drive),ride.rough,ride.phase==='riding'?1:0)
  }
  silence(){
    if(!this.ctx)return
    this.gain!.gain.setTargetAtTime(0,this.ctx.currentTime,.028)
    this.street?.quiet()
  }
  lesson(f:Frame,active:boolean,urban:boolean,impact=false,walking=false){
    if(!this.ctx)return
    this.street??=streetSound(this.ctx,this.noise!)
    const level=this.muted?0:this.volume
    this.engine('Enduro',f.speed,f.braking?0:.46,false,active?level:0)
    this.street.update(f,active?level:0,urban,impact?level:0,walking)
  }
  private engine(model:Model,v:number,load:number,rough:boolean,level:number){
    if(!this.ctx)return
    const t=this.ctx.currentTime
    if(this.model!==model){
      this.model=model
      const tones={
        Adventure:[0,.7,.25,.5,.16,.13,.06,.12,.08,.04],
        Sport:[0,.31,.8,.25,.52,.33,.23,.09,.19,.12],
        Enduro:[0,1,.41,.62,.44,.17,.1,.25,.1,.14]
      }
      this.motor!.setPeriodicWave(this.ctx.createPeriodicWave(new Float32Array(10),Float32Array.from(tones[model])))
    }
    this.filter!.frequency.setTargetAtTime(190+v*9+load*97,t,.1)
    this.gain!.gain.setTargetAtTime(this.muted?0:.062*level,t,.042)
    this.motor!.frequency.setTargetAtTime(transmission(v,models[model].top).rpm/models[model].voice,t,.06)
    this.air!.gain.setTargetAtTime(Math.min(1.7,v*v/1260)+(rough?.45*Math.min(1,v/6):0),t,.08)
  }
}

// One reusable mix per context. A muted bus never starts a second set of loops.
function streetSound(ctx:AudioContext,noise:AudioBuffer){
  const bus=ctx.createGain(),hit=ctx.createGain()
  for(const node of [bus,hit]){node.gain.value=0;node.connect(ctx.destination)}
  function hiss(freq:number,output:AudioNode){
    const filter=ctx.createBiquadFilter(),source=ctx.createBufferSource()
    filter.frequency.value=freq;source.buffer=noise;source.loop=true
    source.connect(filter).connect(output);source.start()
  }
  const street=ctx.createGain(),brake=ctx.createGain()
  street.connect(bus);brake.connect(bus)
  hiss(440,street);hiss(3300,brake);hiss(160,hit)
  function voice(){
    const osc=ctx.createOscillator(),gain=ctx.createGain(),pan=ctx.createStereoPanner()
    osc.type='triangle';osc.connect(gain).connect(pan).connect(bus);osc.start()
    return (x:number,z:number,hz:number,level:number)=>{
      const d=Math.hypot(x,z),t=ctx.currentTime
      osc.frequency.setTargetAtTime(hz,t,.08)
      pan.pan.setTargetAtTime(x/Math.max(3,d),t,.04)
      gain.gain.setTargetAtTime(level/(1+d*.14),t,.045)
    }
  }
  const car=voice(),traffic=voice(),horn=voice()
  return {
    quiet(){
      bus.gain.setTargetAtTime(0,ctx.currentTime,.024)
      hit.gain.cancelScheduledValues(ctx.currentTime)
      hit.gain.setTargetAtTime(0,ctx.currentTime,.017)
    },
    update(f:Frame,volume:number,urban:boolean,impact:number,walking:boolean){
      const t=ctx.currentTime
      bus.gain.setTargetAtTime(volume,t,.033)
      street.gain.setTargetAtTime(urban?.044:.014,t,.07)
      brake.gain.setTargetAtTime(f.hard&&f.speed>3?.047:0,t,.04)
      car(f.p.x-f.x,f.p.z-f.z,87+Math.sin(f.t*2)*4+(f.p.z<f.z?9:-7),walking?0:.079)
      horn(.2,0,410,f.horn?.084:0)
      traffic(-3,15-f.z,58+Math.sin(f.t)*2,urban?.045:.012)
      if(impact){
        hit.gain.cancelScheduledValues(t)
        hit.gain.setValueAtTime(.67*impact,t)
        hit.gain.exponentialRampToValueAtTime(.0001,t+.32)
      }
    }
  }
}
