import {alpine,selected} from './routes.ts'
export const models={
  Adventure:{halfWidth:.54,top:180,power:7.4,brake:9.6,grip:11.6,dirt:5.4,radius:9,roll:13,bank:.82,voice:95,color:0xeee9dd},
  Sport:{halfWidth:.31,top:250,power:10.2,brake:10.6,grip:12.8,dirt:4.7,radius:11,roll:12,bank:.88,voice:61,color:0xed262a},
  Enduro:{halfWidth:.26,top:150,power:6.6,brake:8.7,grip:10.9,dirt:9.2,radius:6,roll:16,bank:.79,voice:123,color:0xf78a24}
}
export type Model=keyof typeof models
export type Mode='Time Attack'|'Free Ride'
export const recordKey=(id:Model)=>(alpine?'mg67.alpine-8400.v2.':'mg67.'+selected.id+'-'+selected.length+'.v1.')+id

export function bestTime(id:Model,seconds?:number){
  try{
    const key=recordKey(id)
    const previous=Number(localStorage.getItem(key))
    const best=previous>0&&Number.isFinite(previous)?previous:Infinity
    if(seconds!==undefined && seconds>0 && seconds<best){
      localStorage.setItem(key,String(seconds))
      return seconds
    }
    return best
  }catch{return Infinity}
}
