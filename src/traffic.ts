// Each stream cycles well beyond the ends of the visible route. Equal
// longitudinal speeds within each lane prevent rear-ending in slow corners.
export class Traffic {
  cars:{s:number,x:number,speed:number,variant:number}[]=[]
  private span:number
  constructor(length:number){
    const count=Math.ceil((length+2200)/1050)
    this.span=count*1050
    for(let i=0;i<count;i++){
      this.cars.push({s:i*1050+165,x:-2.42,speed:-17,variant:i%3})
      this.cars.push({s:i*1050+295,x:2.42,speed:13,variant:(i+1)%3})
    }
  }
  step(dt:number){
    for(const car of this.cars){
      car.s+=dt*car.speed
      if(car.s < -1000)car.s+=this.span
      if(car.s >= this.span-1000)car.s-=this.span
    }
  }
  contact(s:number,x:number,yaw:number,lean:number){
    const width=1.38+Math.abs(Math.sin(yaw))*.7
    for(const car of this.cars){
      if(Math.abs(s-car.s)>=3.15)continue
      const gap=x+.32*Math.sin(lean)-car.x
      if(Math.abs(gap)<width)return {gap,width}
    }
  }
}
