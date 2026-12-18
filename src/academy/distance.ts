import {hz,smooth,integrate,type Event,type Action,type Frame,type Point,type Pose,type Lesson} from './engine.ts'

export const hole={x:2.81,z:0,rx:.5,rz:.64}
export const bend=(z:number)=>z>48?1.28*smooth((z-48)/68):z< -26?-6*smooth((-26-z)/54):0
export function leader(t:number):Pose{
  const z=22-t*14
  const path=(d:number)=>2.77-1.6*(smooth((22-d)/18)-smooth((-d-5)/20))+bend(d)
  return {x:path(z),z,angle:Math.PI-Math.atan((path(z-.01)-path(z+.01))/.02)}
}
// Clip the segment in the lead vehicle's local axes and in height.
// Body and passenger compartment have different widths and heights.
export function obscured(eye:Point,target:Point,p:Pose){
  const c=Math.cos(p.angle),s=Math.sin(p.angle)
  const relative=(v:Point)=>[(v.x-p.x)*c-(v.z-p.z)*s,(v.x-p.x)*s+(v.z-p.z)*c]
  const [x,z]=relative(eye),[u,v]=relative(target)
  function intersects(w:number,l:number,low:number,high:number,offset:number){
    let a=Math.max(0,1-high/1.72),b=Math.min(1,1-low/1.72)
    for(const [start,delta,size] of [[x,u-x,w],[z+offset,v-z,l]]){
      if(Math.abs(delta)<1e-8){if(Math.abs(start)>size)return false;continue}
      const i=(-size-start)/delta,j=(size-start)/delta
      a=Math.max(a,Math.min(i,j));b=Math.min(b,Math.max(i,j))
    }
    return a<=b
  }
  return intersects(.92,2.18,.21,.97,0)||intersects(.76,1.15,.93,1.66,.25)
}
export const rim=Array.from({length:16},(_,i)=>({x:hole.x+hole.rx*Math.cos(i*Math.PI/8),z:hole.rz*Math.sin(i*Math.PI/8)}))
export const distanceLesson:Lesson={
  id:'003',title:'Дистанция и обзор дороги',full:'Скрытое препятствие',
  description:'На пригородной дороге впереди идёт автомобиль. Оцените дистанцию и видимость.',
  question:'Какую стратегию движения выберете?',
  rider:{x:2.77,speed:14,decisionZ:35,approach:4},
  actions:[
    {id:'accelerate',label:'Сблизиться',text:'Сократить дистанцию до впереди идущего автомобиля.',a:2.8},
    {id:'hold',label:'Сохранить дистанцию',text:'Сохранить текущую дистанцию и скорость.',a:0},
    {id:'slow',label:'Увеличить дистанцию',text:'Увеличить дистанцию для обзора покрытия впереди.',a:-3.1},
    {id:'shift',label:'Изменить позицию',text:'Сместиться в полосе для обзора, оставив ту же дистанцию.',a:0,risk:1,note:'Изменение позиции помогает видеть дорогу, но не заменяет запас пространства при торможении машины впереди.'}
  ],
  cameras:{rider:'Мотоциклист',plan:'Сверху',driver:'Сбоку'},
  outcomes:{contact:'Наезд на выбоину',close:'Резкая реакция',clear:'Плавный проезд',stopped:'Остановка'},
  details:{
    contact:'После сближения времени на изменение траектории не хватило. Переднее колесо попало на край выбоины. Модель не прогнозирует падение.',
    close:'Когда стала видна выбоина, запас времени был небольшим. Понадобилось интенсивное торможение.',
    clear:'С увеличением дистанции появилось больше времени оценить покрытие. Мотоцикл плавно замедлился и проехал мимо повреждения.',
    stopped:'Мотоцикл остановился до повреждения.'
  },
  explanation:'Автомобиль закрывал выбоину. Когда он сместился, открылся асфальт за ним. Дистанция влияет и на обзор, и на время от обнаружения до встречи с препятствием.',
  strategy:'Оставляйте запас для оценки покрытия и движения вокруг. Внезапная помеха не означает, что встречная полоса свободна.',
  build:drive
}
function drive(id:Action):ReturnType<Lesson['build']>{
  const {rider,actions}=distanceLesson,action=actions.find(a=>a.id===id)!
  let speed=rider.speed,z=rider.decisionZ+rider.approach*speed,seen=Infinity,response=Infinity
  let severe=false,passed=false
  const frames:Frame[]=[],events:Event[]=[{time:-4,label:'Обзор дороги ограничен'}]
  for(let i=-rider.approach*hz;i<=hz*8;i++){
    const t=i/hz,p=leader(t)
    const viewingOffset=id==='shift'&&t>0?.47*smooth(t/1.1):Math.min(.29,Math.max(0,z-p.z-13)*.24)
    const x=rider.x+bend(z)+viewingOffset*(1-smooth((t-response)/1.3))-1.4*(smooth((t-response)/1.83)-smooth((-z-5)/20))
    const angle=Math.atan((x-(frames.at(-1)?.x??x))*hz/speed)
    const hidden=rim.every(q=>obscured({x,z},q,p))
    if(i===1)events.push({time:t,label:'Автомобиль смещается'})
    if(!hidden&&!isFinite(seen)){
      seen=t;response=t+.91
      events.push({time:t,label:'Виден край выбоины'})
    }
    const wheelZ=z-1.08
    const gap=Math.hypot((x-hole.x)/(hole.rx+.085),wheelZ/hole.rz)-1
    if(!passed&&z< -2){passed=true;events.push({time:t,label:'Повреждение позади'})}
    if(t>=response&&t-response<1/hz){
      severe=wheelZ/speed<1.38
      if(!severe)events.push({time:t,label:'Плавное изменение пути'})
    }
    const a=i<=0?0:passed?(speed<14?2.45:0):t<response?action.a:
      speed>8?(severe?-5.9:-1.35):0
    frames.push({t,x,z,speed,p,braking:a<0,hard:a< -5,angle,door:0,hidden,gap})
    if(gap<=0||z< -25)break
    ;({z,speed}=integrate(z,speed,a))
  }
  return {frames,events,result:frames.at(-1)!.gap<=0?'contact':severe?'close':'clear'}
}
