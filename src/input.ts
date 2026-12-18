import type { Ride } from './ride.ts'
import {step} from './handling.ts'

// Sample transitions on the physics timeline, even when both events arrive
// between renders. A brief tap lasts at least one fixed step.
export class KeyTimeline {
  private keys=new Set<string>()
  private changes:{code:string,down:boolean,at:number}[]=[]
  change(code:string,down:boolean,at:number){
    for(let i=this.changes.length-1;i>=0;i--){
      const pending=this.changes[i]
      if(pending.code!==code)continue
      at=Math.max(at,pending.at+step*1000)
      break
    }
    this.changes.push({code,down,at})
  }
  clear(){
    this.keys.clear()
    this.changes.length=0
  }
  sample(at:number){
    for(let i=0;i<this.changes.length;){
      const event=this.changes[i]
      if(event.at>at){i++;continue}
      if(event.down)this.keys.add(event.code)
      else this.keys.delete(event.code)
      this.changes.splice(i,1)
    }
    const keys=this.keys
    return {
      throttle:keys.has('KeyW')||keys.has('ArrowUp'),
      brake:keys.has('KeyS')||keys.has('ArrowDown')||keys.has('Space'),
      steer:Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))
    }
  }
}

export function controls(ride:Ride,audio:()=>void,mute:()=>void,reset:()=>void,camera:()=>void,menu:()=>void,debug:()=>void) {
  const keys=new KeyTimeline()
  const driving=['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space']
  const mapped=[...driving,'KeyR','KeyP','Escape','KeyM','KeyC','KeyG','F2']
  const playing=()=>document.body.classList.contains('playing')
  window.addEventListener('keydown',e=>{
    if(!playing()||!mapped.includes(e.code)||e.ctrlKey||e.altKey||e.metaKey)return
    if(e.target instanceof HTMLButtonElement&&e.code==='Space')return
    e.preventDefault()
    if(e.repeat)return
    if(driving.includes(e.code))keys.change(e.code,true,e.timeStamp)
    if(e.code==='KeyW'||e.code==='ArrowUp')audio()
    if(e.code==='KeyR'){keys.clear();reset()}
    if(e.code==='Escape'||e.code==='KeyP')ride.pause()
    if(e.code==='KeyM')mute()
    if(e.code==='KeyC')camera()
    if(e.code==='F2')debug()
    if(e.code==='KeyG'){keys.clear();menu()}
  })
  window.addEventListener('keyup',e=>{
    if(playing()&&driving.includes(e.code))keys.change(e.code,false,e.timeStamp)
  })
  window.addEventListener('blur',()=>{
    keys.clear()
    if(ride.phase==='riding')ride.pause()
  })
  return (time:number)=>keys.sample(time)
}
