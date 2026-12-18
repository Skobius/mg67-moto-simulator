import {record,type Lesson,type Action,type Attempt} from './engine.ts'
const key='mg67.academy.02'
export function progress(lessons:Lesson[]){
  const done=new Map<string,Set<Action>>()
  let persistent=true,last=''
  try{
    const saved=JSON.parse(localStorage.getItem(key)??'{}')
    last=lessons.find(c=>c.id===saved?.last)?.id??''
    for(const c of lessons){
      const ids=saved?.[c.id]
      if(!Array.isArray(ids))continue
      const valid=ids.filter((id:Action)=>c.actions.some(a=>a.id===id))
      if(valid.length)done.set(c.id,new Set(valid))
    }
  }catch{persistent=false}
  function save(){
    const data=Object.fromEntries([...done].map(([id,runs])=>[id,[...runs]]))
    try{
      if(last||done.size)localStorage.setItem(key,JSON.stringify({...data,last}))
      else localStorage.removeItem(key)
      persistent=true
    }catch{persistent=false}
  }
  return {
    get persistent(){return persistent},get last(){return last},get count(){return done.size},
    latest(c:Lesson){return c.actions.find(a=>a.id===[...done.get(c.id)??[]].at(-1))},
    attempts(run:Attempt){
      return new Map([...done.get(run.config.id)??[]].map(id=>[id,id===run.action.id?run:record(run.config,id)]))
    },
    begin(c:Lesson){last=c.id;save()},
    complete(run:Attempt){
      const id=run.config.id,ids=done.get(id)??new Set<Action>()
      ids.delete(run.action.id);ids.add(run.action.id);done.set(id,ids);save()
    },
    reset(){last='';done.clear();save()}
  }
}
