import type {Ride} from './ride.ts'
import {frame} from './route.ts'
import {names,controlsRu,reasons} from './ru.ts'
import {step} from './handling.ts'

const deg=(r:number)=>(r*180/Math.PI).toFixed(1)+'°'
export function telemetry(ride:Ride){
  const panel=document.createElement('pre')
  panel.id='telemetry'
  panel.hidden=true
  document.querySelector('main')!.append(panel)
  function draw(){
    if(panel.hidden)return
    const b=ride.bike
    const contact=ride.protection>0?reasons[ride.lastImpact]+' · '+ride.protection.toFixed(1)+' с':'нет'
    panel.textContent=[
      names[ride.model]+'  /  '+controlsRu[ride.preset]+'  '+Math.round(ride.sensitivity*100)+'%',
      'Скорость '+(b.speed*3.6).toFixed(2)+' км/ч   '+b.acceleration.toFixed(2)+' м/с²',
      'Клавиши  '+ride.rawSteer+'   Руль '+b.steering.toFixed(2),
      'Наклон   '+deg(b.lean)+'   Курс '+deg(frame(ride.s).a+ride.heading),
      'Угол     '+deg(ride.heading)+'   Смещение '+ride.offset.toFixed(2)+' м',
      'Покрытие  '+(ride.rough?'гравий':'асфальт')+'   Гравий '+Math.round(100*b.gravel)+'%',
      'Помощь   '+(Math.abs(b.assistForce)<.01?'выкл.':b.assistForce.toFixed(2)+' м/с²'),
      'Потери   '+(ride.impact>0?reasons[ride.lastImpact]:reasons[b.slowing]),
      'Контакт  '+contact+'   Удары '+ride.collisions,
      'Шаг      '+((ride.stepTime||step)*1000).toFixed(3)+' мс    F2 скрыть'
    ].join('\n')
  }
  return {draw,toggle(){panel.hidden=!panel.hidden;draw()}}
}
