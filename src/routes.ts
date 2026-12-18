export const routes=[
  {id:'alpine',title:'Альпийский перевал',length:8400,description:'Серпантин, тоннель и железнодорожный виадук',seed:6781},
  {id:'autumn',title:'Золотая осень',length:6720,description:'Лиственные рощи, деревни и деревянные мосты',seed:12383},
  {id:'north',title:'Северный перевал',length:7488,description:'Снежные гребни, горные посёлки и замёрзшее озеро',seed:73574}
] as const
const id=new URLSearchParams(globalThis.location?.search).get('route')
export const selected=routes.find(c=>c.id===id)??routes[0]
export const autumn=selected.id==='autumn',winter=selected.id==='north',alpine=selected.id==='alpine'
export const routeIndex=routes.indexOf(selected)
export const bridges=autumn?[[960,1056],[3744,3840]]:[]
export const villages=autumn?[510,2210,4470,5960]:[830,2620,4790,6790]
export const lakeAt=autumn?2720:3650
export const village=(s:number)=>villages.some(v=>Math.abs(s-v)<97)
