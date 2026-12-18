// Response times in seconds. Arcade steers relative to the road.
export const presets={
  Arcade:  {rise:.13,release:.09,roll:1,damping:0,assistLimit:0,gravel:.48},
  Balanced:{rise:.12,release:.105,roll:1.14,damping:1.28,assistLimit:4.2,gravel:1},
  Expert:  {rise:.09,release:.115,roll:1.06,damping:0,assistLimit:0,gravel:1.18}
}
export type Preset=keyof typeof presets
export type Settings={preset:Preset,sensitivity:number}
export const step=1/120
const key='mg67.handling.v2'
export function preferences():Settings{
  try{
    const value=JSON.parse(localStorage.getItem(key)??'null')
    if(value&&Object.hasOwn(presets,value.preset)&&typeof value.preset==='string'&&
      Number.isFinite(value.sensitivity)&&value.sensitivity>=.7&&value.sensitivity<=1.3){
      return {preset:value.preset,sensitivity:value.sensitivity}
    }
  }catch{ /* Private browsing can deny storage. */ }
  return {preset:'Arcade',sensitivity:1}
}
export function savePreferences({preset,sensitivity}:Settings){
  try{localStorage.setItem(key,JSON.stringify({preset,sensitivity}))}catch{ /* Session only. */ }
}
