export type Point={x:number,z:number}
export type Pose=Point & {angle:number}
export type Action='accelerate'|'hold'|'slow'|'shift'|'horn'|'brake'|'cab'|'axle'|'line'|'behind'|'trust'|'right'|'late'
export type Camera='rider'|'plan'|'driver'
export type Outcome='contact'|'close'|'clear'|'stopped'
export type Frame=Point & {t:number,speed:number,p:Pose,braking:boolean,hard?:boolean,roll?:number,horn?:boolean,angle:number,door:number,hidden:boolean,gap:number}
export type Event={time:number,label:string}
export type Lesson={
  id:string,title:string,full:string,description:string,question:string,
  rider:{x:number,speed:number,decisionZ:number,approach:number},
  actions:readonly {id:Action,label:string,text:string,a:number,risk?:number,note?:string}[],
  cameras:Record<Camera,string>,outcomes:Record<Outcome,string>,details:Record<Outcome,string>,
  explanation:string,strategy:string,
  build:(action:Action)=>{frames:Frame[],events:Event[],result:Outcome}
}
export function shuffled<T>(items:readonly T[],random=Math.random){
  const copy=items.slice()
  for(let i=copy.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1))
    ;[copy[i],copy[j]]=[copy[j],copy[i]]
  }
  return copy
}
export const grades=['Предпочтительно','С ограничениями','Повышенный риск','Существенная ошибка']
export const hz=120
export function smooth(t:number){
  const u=Math.min(1,Math.max(0,t))
  return u*u*(3-2*u)
}
export function record(config:Lesson,id:Action){
  const action=config.actions.find(a=>a.id===id)!
  const {frames,events,result}=config.build(id)
  const last=frames.at(-1)!,offset=Math.round(config.rider.approach*hz)
  const at=(t:number)=>frames[Math.max(0,Math.min(frames.length-1,offset+Math.round(t*hz)))]
  const first=frames.find(f=>f.t>=0&&!f.hidden)??last
  const lamp=at(events.find(e=>e.label==='Появление фары')?.time??first.t)
  const closest=frames.slice(offset).reduce((a,b)=>a.gap<=b.gap?a:b)
  const braking=frames.find(f=>f.braking)
  const stop=frames.find(f=>f.speed===0)
  const resume=stop&&frames.find(f=>f.t>stop.t&&f.speed>0)
  events.push({time:0,label:'Выбор действия'})
  if(braking)events.push({time:braking.t,label:'Начало торможения'})
  if(stop)events.push({time:stop.t,label:'Остановка'})
  if(resume)events.push({time:resume.t,label:'Движение возобновлено'})
  if(result==='close')events.push({time:closest.t,label:'Минимальный интервал'})
  events.push({time:last.t,label:config.outcomes[result]})
  events.sort((a,b)=>a.time-b.time)
  return {config,action,grade:grades[action.risk??(id==='slow'?0:id==='hold'?2:3)],frames,events,result,first,last,nearest:closest.gap,closest,seen:first.t,lamp,stop,resume,at}
}
export type Attempt=ReturnType<typeof record>
export function integrate(z:number,speed:number,a:number){
  const next=Math.max(0,speed+a/hz)
  return {z:z-(speed+next)/(2*hz),speed:next}
}
