import {frame,length} from '../src/route.ts'

// Test driver. Operates the same three digital controls as the keyboard.
// Plan braking on the approach and leave some lateral grip for corrections.
export function driver(s,x,v,heading,lean,preset='Arcade') {
  let target=34
  for(let d=0;d<120 && s+d<length;d+=3){
    const radius=1/Math.max(.001,Math.abs(frame(s+d).curve))
    target=Math.min(target,Math.sqrt(6.6*radius+11*Math.max(0,d-v*.36)))
  }
  const brake=v>target+1
  const throttle=!brake&&v<target-.45
  if(preset==='Arcade'){
    const projected=x+.2*v*heading
    return {brake,throttle,steer:Math.abs(projected)>.31?-Math.sign(projected):0}
  }
  const turn=frame(s+.24*v).curve*v*v
  const correction=turn-2.7*x-2.86*v*heading-2.9*lean
  const steer=Math.abs(correction)>3.2?Math.sign(correction):0
  return {brake,throttle,steer}
}
