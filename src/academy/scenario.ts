import {hz,integrate,smooth,record,type Action,type Event,type Frame,type Lesson,type Point,type Pose} from './engine.ts'
export {hz}
export type {Point,Pose,Action,Camera,Attempt} from './engine.ts'
export const lesson={
  build:intersection,
  id:'001',title:'Перекрёсток',full:'Скрытая опасность на перекрёстке',
  description:'Вы едете прямо по правой полосе. Наблюдайте за дорогой и выберите, как действовать дальше.',
  city:{lane:3.5,halfLength:110},
  truck:{left:.86,right:2.98,front:11,rear:17.2},
  rider:{x:5.25,speed:48/3.6,decisionZ:32,approach:4.2},
  car:{x:-1.75,zAtDecision:-15,speed:9.6,radius:7,exitZ:1.75},
  reaction:.66,brake:7.5,limit:12,greenUntil:13,
  question:'Как поступите в этой ситуации?',
  actions:[
    {id:'accelerate',label:'Ускориться',text:'Набрать скорость и быстрее пересечь перекрёсток.',a:3.4},
    {id:'hold',label:'Сохранить скорость',text:'Сохранить скорость, рассчитывая на свой приоритет.',a:0},
    {id:'slow',label:'Снизить скорость',text:'Замедлиться, оценить обзор и приготовиться к остановке.',a:-4.25},
    {id:'shift',label:'Сместиться вправо',text:'Взять правее в своей полосе для обзора, сохраняя скорость.',a:0,risk:2,note:'Обзор улучшился, но запас времени по-прежнему зависел от скорости.'}
  ] as const,
  cameras:{rider:'Мотоциклист',plan:'Сверху',driver:'Водитель авто'},
  outcomes:{
    contact:'Столкновение',close:'Опасное сближение',stopped:'Остановка до перекрёстка',clear:'Перекрёсток пройден'
  },
  details:{
    contact:'Вы набрали скорость. Когда машина появилась, торможения уже не хватило. Габариты пересеклись.',
    close:'После позднего резкого торможения вы остановились на пересечении дорог. Машина прошла совсем близко.',
    clear:'Вы замедлились и остановились перед переходом. Когда машина освободила полосу, вы продолжили поездку на зелёный.',
    stopped:'Вы остановились перед перекрёстком.'
  },
  explanation:'Микроавтобус слева закрывал встречную машину. Её водитель тоже мог не видеть вас. При повороте налево автомобиль выехал на вашу полосу.',
  strategy:'Даже на зелёный оцените, что видно за микроавтобусом. Если обзор ограничен, заранее снизьте скорость и будьте готовы остановиться.'
}
const {rider,truck,car}=lesson
// World metres. The rider travels towards -Z, the opposite car turns from +Z to +X.
// Time zero is the freeze frame. The straight and circular sections share a tangent.
export function oncoming(t:number):Pose{
  const start=car.exitZ-car.radius
  const s=car.zAtDecision+t*car.speed-start
  const angle=Math.max(0,Math.min(Math.PI/2,s/car.radius))
  return {angle,x:car.x+car.radius*(1-Math.cos(angle))+Math.max(0,s-angle*car.radius),
    z:start+Math.min(0,s)+car.radius*Math.sin(angle)}
}
export function local(p:Pose,right:number,forward:number):Point{
  const s=Math.sin(p.angle),c=Math.cos(p.angle)
  return {x:p.x-right*c+forward*s,z:p.z+right*s+forward*c}
}
// Segment against the footprint of the minibus. Both sight heights are
// within its solid sides. Clip to the near and far faces, including side entry.
export function blocked(eye:Point,p:Point){
  if(eye.z<=truck.front||p.z>=truck.rear)return false
  const at=(z:number)=>eye.x+(p.x-eye.x)*(eye.z-z)/(eye.z-p.z)
  const a=at(Math.min(eye.z,truck.rear)),b=at(Math.max(p.z,truck.front))
  return Math.max(a,b)>=truck.left&&Math.min(a,b)<=truck.right
}
export function visible(eye:Point,p:Pose){
  return [-.92,.92].some(x=>[-2.18,2.18].some(z=>!blocked(eye,local(p,x,z))))
}
// Signed separation on the four axes of the two oriented vehicle boxes.
export function clearance(z:number,p:Pose,bikeX=rider.x){
  const x=p.x-bikeX,d=p.z-z,c=Math.cos(p.angle),s=Math.sin(p.angle)
  return Math.max(Math.abs(x)-.46-.92*c-2.18*s,Math.abs(d)-1.12-.92*s-2.18*c,
    Math.abs(x*c-d*s)-.92-.46*c-1.12*s,Math.abs(x*s+d*c)-2.18-.46*s-1.12*c)
}

function intersection(id:Action){
  const action=lesson.actions.find(a=>a.id===id)!
  let speed=rider.speed,z=rider.decisionZ+rider.approach*speed,seen=Infinity,stop=Infinity
  let cleared=false,lamp=false,turn=false
  const frames:Frame[]=[],events:Event[]=[{time:-rider.approach,label:'Обзор ограничен'}]
  for(let i=-Math.round(rider.approach*hz);i<=hz*lesson.limit;i++){
    const t=i/hz,p=oncoming(t),shift=id==='shift'?.72:0,x=rider.x+shift*smooth(t/1.45),eye={x,z}
    const hidden=!visible(eye,p)
    if(!isFinite(seen)&&!hidden){
      seen=t;events.push({time:t,label:'Первый просвет'})
    }
    if(!lamp&&!blocked(eye,local(p,-.617,2.16))){
      lamp=true;events.push({time:t,label:'Появление фары'})
    }
    if(!turn&&p.angle>0){
      turn=true;events.push({time:t,label:'Автомобиль поворачивает'})
    }
    if(!cleared&&p.x-2.18>rider.x+.46&&p.angle===Math.PI/2){
      cleared=true;events.push({time:t,label:'Полоса свободна'})
    }
    const gap=clearance(z,p,x)
    if(speed===0)stop=Math.min(t,stop)
    const proceed=cleared&&stop<Infinity&&t>stop+.52&&t<lesson.greenUntil
    const a=i<0?0:proceed?speed<rider.speed?3:0:action.a>=0&&t>=seen+lesson.reaction?-lesson.brake:action.a
    frames.push({t,x,z,speed,p,braking:i>0&&a<0,hard:i>0&&a< -5,angle:0,door:0,hidden,gap})
    if(gap<=0||speed===0&&z<9.5||z< -23)break
    ;({z,speed}=integrate(z,speed,a))
  }
  const last=frames.at(-1)!
  const result=last.gap<=0?'contact':frames.some(f=>f.gap<2)||last.z<9.5&&last.speed===0?'close':last.z< -23?'clear':'stopped'
  return {frames,events,result} as const
}
export function simulate(id:Action){return record(lesson,id)}
