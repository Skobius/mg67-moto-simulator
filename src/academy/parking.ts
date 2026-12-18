import {hz,smooth,integrate,type Action,type Event,type Frame,type Lesson} from './engine.ts'

export const parked={x:5.22,z:0,pivotX:4.29,pivotZ:-1.17,length:1.39,max:1.21}
export const doorAngle=(t:number)=>parked.max*smooth((t-1.25)/.87)
// SAT of the actual hinged door and the motorcycle footprint, in road coordinates.
export function doorGap(x:number,z:number,angle:number){
  const c=Math.cos(angle),s=Math.sin(angle),l=parked.length/2
  const dx=x-(parked.pivotX-l*s),dz=z-(parked.pivotZ+l*c)
  return Math.max(Math.abs(dx)-.46-l*s-.065*c,Math.abs(dz)-1.12-l*c-.065*s,
    Math.abs(dx*c+dz*s)-.065-.46*c-1.12*s,Math.abs(-dx*s+dz*c)-l-.46*s-1.12*c)
}
export const parking:Lesson={
  id:'002',title:'Припаркованные автомобили',full:'Открывающаяся дверь',
  description:'Оцените пространство на улице с парковкой и встречным движением.',
  question:'Как поступите на этом участке дороги?',
  rider:{x:3.44,speed:10,decisionZ:23,approach:4},
  actions:[
    {id:'accelerate',label:'Ехать у машин',text:'Ехать с прежней скоростью вдоль стоящих машин.',a:0},
    {id:'hold',label:'Только сместиться',text:'Сместиться левее в своей полосе, сохранив скорость.',a:0},
    {id:'slow',label:'Создать интервал',text:'Замедлиться и выбрать интервал в пределах полосы.',a:-2.45},
    {id:'horn',label:'Подать сигнал',text:'Подать звуковой сигнал и ехать тем же курсом и темпом.',a:0,risk:3,note:'Сигнал не создал бокового интервала. В городе его применение ограничено предупреждением ДТП.'}
  ],
  cameras:{rider:'Мотоциклист',plan:'Сверху',driver:'У автомобиля'},
  outcomes:{contact:'Контакт с дверью',close:'Малый интервал',clear:'Участок пройден',stopped:'Остановка'},
  details:{
    contact:'Открытая дверь оказалась на пути мотоцикла. До неё оставалось слишком мало места для реакции.',
    close:'Смещение помогло разминуться с дверью, но зазор был мал. Слева в этот момент шла встречная машина.',
    clear:'Вы снизили скорость и сместились в пределах своей полосы. Встречная машина успела проехать, а между рулём и дверью осталось место.',
    stopped:'Вы остановились перед машиной.'
  },
  explanation:'За стеклом можно было заметить движение водителя. Край двери при открытии описывает дугу и выходит за габариты стоящей машины.',
  strategy:'Оставьте место для двери и время для реакции. Проверьте пространство с обеих сторон. Автоматический уход на встречную полосу создаёт другую опасность.',
  build:drive
}
function drive(id:Action):ReturnType<Lesson['build']>{
  const {rider,actions}=parking,action=actions.find(a=>a.id===id)!
  const events:Event[]=[{time:-4,label:'Вдоль парковки'}],frames:Frame[]=[]
  let z=rider.decisionZ+rider.approach*rider.speed,speed=rider.speed
  let opened=false,passed=false,moved=false,met=false
  for(let i=-rider.approach*hz;i<=hz*9;i++){
    const t=i/hz,door=doorAngle(t),p={x:-1.51,z:-27+t*12,angle:0}
    const shift=id==='accelerate'||id==='horn'?0:id==='hold'?1.31:1.98
    const x=rider.x-shift*(smooth(t/(action.a<0?2.45:1.84))-smooth((-z-5)/16))
    const angle=Math.atan((x-(frames.at(-1)?.x??x))*hz/speed)
    const doorDistance=doorGap(x,z,door)
    const other=Math.max(x-p.x-1.38,Math.abs(z-p.z)-3.3)
    const gap=Math.min(doorDistance,other)
    const a=i<=0?0:z< -3?(speed<rider.speed?2.05:0):speed>5.6?action.a:0
    if(!opened&&door>0){events.push({time:t,label:'Дверь открывается'});opened=true}
    if(!moved&&x<rider.x-.02){events.push({time:t,label:'Смещение в полосе'});moved=true}
    if(!met&&p.z>=z){events.push({time:t,label:'Встречный автомобиль рядом'});met=true}
    if(!passed&&z+1.12<parked.pivotZ){events.push({time:t,label:'Дверь позади'});passed=true}
    if(id==='horn'&&i===36)events.push({time:t,label:'Звуковой сигнал'})
    frames.push({t,horn:id==='horn'&&i>=36&&i<79,x,z,speed,p,braking:a<0,angle,door,hidden:!opened,gap})
    if(gap<=0||z< -20)break
    ;({z,speed}=integrate(z,speed,a))
  }
  const min=Math.min(...frames.map(f=>f.gap))
  return {frames,events,result:min<=0?'contact':min<.82?'close':'clear'}
}
