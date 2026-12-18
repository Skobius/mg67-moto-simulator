import {alpine,autumn,selected,bridges} from './routes.ts'
// Distances in metres along the horizontal centre line. +X right, -Z forward.
export const length = selected.length
export const bridge=[768,1056] as const
export const tunnel=[1824,2016] as const
export const rail=alpine?3360:-5000
export const sectors=autumn?[
  [0,'Янтарная роща'],[960,'Через ручей'],[1920,'Старое село'],[2688,'Тихая вода'],[3744,'Два берега'],[5376,'Листопад']
] as const:!alpine?[
  [0,'Ледяное ущелье'],[1152,'Еловый лес'],[2304,'У подножия'],[3456,'Озёрный лёд'],[4608,'Горный приют'],[6144,'Белый гребень']
] as const:[
  [0,'Закатный хребет'],[1440,'Гранитный перевал'],[2760,'Сосновая долина'],
  [4080,'Королевские виражи'],[5520,'Вдоль озера'],[7056,'К вершине']
] as const
export const sectorAt=(s:number)=>sectors.filter(([start])=>s>=start).length-1
export const distance=(metres:number)=>(metres/1000).toFixed(2).replace('.',',')+' км'
export const edge = 4.65
const start = -80
const end = length + 320

function bearing(s:number) {
  if(!alpine){
    const t=Math.max(0,s)
    const blend=Math.min(1,t/96,Math.max(0,(length-t)/128))
    const deck=bridges.reduce((k,[lo,hi])=>Math.min(k,Math.max(lo-t,t-hi,0)/115),1)
    const wave=autumn?.52*Math.sin(t/68)+.23*Math.sin(t/42)+.24*Math.sin(t/181):
      -.56*Math.sin(t/58)+.28*Math.sin(t/99)-.115*Math.sin(t/23)+.22*Math.sin(t/256)
    return wave*blend*deck*deck*(3-2*deck)
  }
  // Taper each group of bends into tangent straights at both ends.
  if(s>460){
    for(const [from,to,amp,scale] of bends){
      if(s<from||s>to)continue
      const t=s-from
      const ramp=Math.min(1,t/96,(to-s)/96)
      const wave=Math.sin(t/scale)+.24*Math.sin(t/23)+.09*Math.sin(t/13)
      return amp*wave*(.5-.5*Math.cos(Math.PI*ramp))
    }
    return 0
  }
  return (.5+.5*Math.cos(Math.PI*Math.max(0,s-380)/80))*(-.38*Math.sin((s-3)/38) - .24*Math.sin(s/78) + .13*Math.sin(s/14)
    + .28*Math.sin(s/160) - .11*Math.sin(s/23))
}
const bends=[
  [460,696,.49,49],[1110,1740,.65,56],[2090,2660,.79,58],
  [2710,3160,.5,85],[3530,4050,.55,63],[4080,5080,.84,57],
  [5140,5510,.52,70],[5560,6120,.35,92],[6370,6930,.57,49],
  [7030,7600,.79,64],[7670,8330,.63,62]
]
function altitude(s:number) {
  if(!alpine)return autumn?12*Math.sin(s/273)+4*Math.cos(s/101)+.9*Math.sin(s/50):
    32*Math.sin((s-280)/588)+8*Math.cos(s/193)-1.9*Math.sin(s/63)
  return 33*Math.cos((s+240)/550) + 10*Math.sin((s-100)/142) + 1.4*Math.cos(s/46)
}
const xs:number[]=[], zs:number[]=[]
let x=0, z=0
for(let s=start;s<=end;s++) {
  xs.push(x); zs.push(z)
  x+=Math.sin(bearing(s+.5)); z-=Math.cos(bearing(s+.5))
}
export function frame(s:number) {
  const d=Math.min(end-.001,Math.max(start,s))-start
  const i=Math.floor(d), t=d-i, a=bearing(s)
  return {
    x:xs[i]+(xs[i+1]-xs[i])*t, z:zs[i]+(zs[i+1]-zs[i])*t, y:altitude(s),
    a, rx:Math.cos(a), rz:Math.sin(a), grade:(altitude(s+1)-altitude(s-1))/2,
    curve:(bearing(s+1)-bearing(s-1))/2
  }
}
export function point(s:number, lateral=0, height=0):[number,number,number] {
  const f=frame(s)
  return [f.x+f.rx*lateral,f.y+height,f.z+f.rz*lateral]
}
// Usable lateral clearance at the tyre or body, from the road cross sections.
export function boundary(s:number,side:number,halfWidth:number){
  if(side>0)return 5.84-halfWidth
  if(!alpine)return 5.54
  if(s>=bridge[0]&&s<=bridge[1])return 5.82-halfWidth
  if(s>=tunnel[0]&&s<=tunnel[1])return 5.83-halfWidth
  return 5.65-.11 // tyre meets the hillside beyond the gravel
}
export const route={length,edge,frame,boundary}
