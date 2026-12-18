import * as T from 'three'
import {frame,point} from './route.ts'
import {clamp,smooth,type Ride} from './ride.ts'

export class ChaseCamera extends T.PerspectiveCamera {
  wide=false
  helmet=false
  cycle(){
    const helmet=this.wide
    this.wide=!this.helmet&&!this.wide
    this.helmet=helmet
  }
  private yaw=0
  private side=0
  private blend=0
  private roll=0
  private pitch=0
  private load=0
  update(ride:Ride,dt:number){
    const s=ride.s,v=ride.bike.speed,f=frame(s)
    const follow=(from:number,to:number,rate:number)=>dt>=1?to:smooth(from,to,rate,dt)
    this.blend=follow(this.blend,this.wide?1:0,4.6)
    // Aim into the visible road while preserving the player's line of sight.
    const ahead=frame(s+clamp(6+v*.39,6,24))
    const preview=clamp(ahead.a-f.a,-.34,.34)
    const target=f.a+preview*(.36+.07*this.blend)+clamp(ride.heading,-.46,.46)*.46
    this.yaw=follow(this.yaw,target,13)
    this.side=follow(this.side,ride.offset,16)
    this.roll=follow(this.roll,-ride.bike.lean*(.034-.014*this.blend),8)
    this.pitch=follow(this.pitch,Math.atan(.75*f.grade+.25*ahead.grade),12)
    this.load=follow(this.load,clamp(ride.bike.acceleration/10,-1,1),5.5)

    if(this.helmet){
      const lean=ride.bike.lean,bank=lean*.12
      const scale=ride.model==='Enduro'?1.08:1
      const height=ride.model==='Sport'?1.626:1.715
      const yaw=f.a+ride.heading
      const shift=Math.sin(lean)*(height-.27)
      const reach=ride.model==='Sport'?.162:.062
      this.position.set(...point(s,ride.offset))
      this.position.x+=shift*Math.cos(yaw)+reach*Math.sin(yaw)
      this.position.z+=shift*Math.sin(yaw)-reach*Math.cos(yaw)
      this.position.y+=(height*Math.cos(lean)+.21*(1-Math.cos(lean)))*scale
      this.rotation.set(this.pitch-.258+this.load*.005,-yaw-preview*.16,-bank,'YXZ')
      this.fov=78+Math.min(3,v*.055)
      this.updateProjectionMatrix()
      return
    }
    const narrow=Math.max(0,1.35-this.aspect)
    const back=4.78+v*.005+narrow*1.78+this.blend*2.9+this.load*.115
    const shock=ride.impact**2
    const bob=shock*.62*Math.sin(ride.elapsed*93)+(.003+.01*ride.bike.gravel)*Math.sin(s*3.1)*Math.min(1,v/8)
    const shift=back*Math.sin(this.yaw-f.a)
    const lateral=clamp(this.side-shift,-4.32,4.32)+shift
    this.position.set(...point(s,lateral,2.035+.0012*v+bob+this.blend*1.32))
    this.position.x-=Math.sin(this.yaw)*back
    this.position.z+=Math.cos(this.yaw)*back
    this.position.y+=frame(s-back).y-f.y
    const pitch=this.pitch-.142-narrow*.037-this.blend*.085+this.load*.008
    this.rotation.set(pitch,-this.yaw+shock*.053*Math.sin(ride.elapsed*65),this.roll,'YXZ')
    const angle=follow(this.fov,47+Math.min(5.5,v*.105)+this.load*.42,5)
    if(Math.abs(this.fov-angle)>.001){this.fov=angle;this.updateProjectionMatrix()}
  }
}
