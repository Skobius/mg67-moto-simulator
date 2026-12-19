export const levels={
  Low:{pixels:565000,dpr:1,shadow:768,trees:.48,range:375,detail:65},
  Medium:{pixels:922000,dpr:1.25,shadow:1280,trees:.77,range:470,detail:102},
  High:{pixels:3250000,dpr:2,shadow:2048,trees:1,range:730,detail:185}
}
export type Quality=keyof typeof levels
const key='mg67.graphics'
export function quality():Quality{
  try{
    const q=localStorage.getItem(key)
    if(q&&Object.hasOwn(levels,q))return q as Quality
  }catch{ /* Storage disabled */ }
  return 'Medium'
}
export function saveQuality(q:Quality){
  try{localStorage.setItem(key,q)}catch{ /* Session only */ }
}

const scaleKey='mg67.renderScale'
export const percentages=[70,85,100]
export function renderScale(){
  try{
    const n=Number(localStorage.getItem(scaleKey))
    if(percentages.includes(n))return n
  }catch{ /* Storage disabled */ }
  return 100
}
export function saveRenderScale(percent:number){
  try{localStorage.setItem(scaleKey,String(percent))}catch{ /* Session only */ }
}
