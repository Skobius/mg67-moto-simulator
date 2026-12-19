import {selected} from './routes.ts'
import type { Ride } from './ride.ts'
import {brakeAdvice,transmission} from './ride.ts'
import {bestTime} from './models.ts'
import {distance,sectors,sectorAt,frame,length} from './route.ts'
import {names} from './ru.ts'
import './style.css'

export function clock(seconds:number){
  const n=Math.floor(seconds*1000)
  return [Math.floor(n/60000),Math.floor(n/1000)%60].map(t=>String(t).padStart(2,'0')).join(':')+'.'+String(n%1000).padStart(3,'0')
}
function gauge(){
  let marks=''
  for(let i=0;i<=60;i++){
    const a=-113+i*3.75
    marks+='<path d="M140 18v'+(i%5===0?13:5)+'" stroke-width="'+(i%5===0?2:1)+'" stroke="'+(i>47?'#ff3031':'white')+'" transform="rotate('+a+' 140 140)"/>'
  }
  return '<svg viewBox="0 0 280 245">'+marks+'</svg>'
}

export function hud(ride:Ride,reset:()=>void,home:()=>void){
  const root=document.createElement('main')
  root.innerHTML=`
    <div id="brand">
      <svg viewBox="0 0 220 39" aria-label="MG67" role="img">
        <g transform="translate(11 2) skewX(-17)" fill="currentColor">
          <path fill="#f32229" d="M0 34 14 0h14L14 34zm19 0L33 0h14L33 34z"/>
          <path d="M51 34V0h13l9 18L83 0h13v34H86V14l-9 16h-8l-8-16v20zm85-34v8h-25l-2 2v14l2 2h15v-5h-10v-7h20v15l-5 5h-26l-6-6V6l6-6z"/>
          <path fill="#f32229" fill-rule="evenodd" d="M175 0v8h-24l-2 2v4h22l5 5v10l-5 5h-26l-6-6V6l6-6zm-26 21v5h17v-5zM179 0h31v8l-17 26h-12l18-26h-20z"/>
        </g>
      </svg><div>MOTO SIMULATOR</div>
    </div>
    <div id="timing"><span id="stage"></span>
      <svg viewBox="0 0 28 28" class="flag"><path d="M5 26V2m1 1h18v15H6" fill="none" stroke="white" stroke-width="2"/><path fill="white" d="M6 3h6v5H6zm12 0h6v5h-6zm-6 5h6v5h-6zm-6 5h6v5H6zm12 0h6v5h-6z"/></svg>
      <span class="time"><svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><circle cx="12" cy="14" r="8.5"/><path d="M9 2h6m-3 0v3m6 2 2-2m-8 4v5l3 2"/></svg><span id="timer">00:00.000</span></span>
      <i id="progress"></i>
    </div>
    <div id="sector"></div><div id="incident"></div>
    <div id="nav"><canvas width="480" height="480" id="map"></canvas><span>С</span></div>
    <div id="dash">${gauge()}
      <svg viewBox="0 0 280 245" class="ring"><path d="M21 191A130 130 0 1 1 259 191" pathLength="100" stroke="#fff3"/><path id="revs" d="M21 191A130 130 0 1 1 259 191" pathLength="100" stroke="white"/><path d="M21 191A130 130 0 1 1 259 191" pathLength="100" stroke="#eb222d" stroke-dasharray="0 80 20"/></svg>
      <div id="speedline"><span id="speed">0</span><em>км/ч</em></div>
      <div id="under"><i></i><strong id="gear">1</strong></div>
    </div>
    <section id="hint"><kbd>W</kbd> Газ <b></b> <kbd>A</kbd><kbd>D</kbd> Руль <b></b> <kbd>S</kbd> Тормоз <b></b> <kbd>G</kbd> Меню</section>
    <div id="caution" hidden>Обочина</div><div id="muted" hidden>Звук выключен</div>
    <section id="modal" hidden><article>
      <div class="label">MG67 &nbsp; / &nbsp; ${selected.title}</div>
      <h1></h1>
      <div id="results"><strong id="final"></strong><p id="stats"></p></div>
      <button></button><button id="home">Меню · G</button>
    </article></section>`
  document.body.append(root)
  const el=(id:string)=>document.getElementById(id)!
  const ctx=(el('map') as HTMLCanvasElement).getContext('2d')!
  const north=root.querySelector<HTMLElement>('#nav span')!
  function drawMap(){
    const f=frame(ride.s)
    ctx.clearRect(0,0,480,480)
    ctx.save()
    ctx.translate(240,265)
    ctx.rotate(-f.a)
    north.style.transform='rotate('+(-f.a)+'rad)'
    ctx.lineJoin='round'
    ctx.lineCap='round'
    ctx.beginPath()
    for(let i=-185;i<=240;i+=3){
      const p=frame(Math.min(length,ride.s+i))
      ctx.lineTo((p.x-f.x)*1.55,(p.z-f.z)*1.55)
    }
    ctx.lineWidth=28;ctx.strokeStyle='#0007';ctx.stroke()
    ctx.lineWidth=16;ctx.strokeStyle='#f9f4e9';ctx.stroke()
    if(ride.s>length-155){
      const p=frame(length)
      ctx.fillStyle='#ff3034';ctx.fillRect((p.x-f.x)*1.55-18,(p.z-f.z)*1.55-5,36,10)
    }
    ctx.restore()
    ctx.save();ctx.translate(240+ride.offset*1.55,265);ctx.rotate(ride.heading)
    ctx.fillStyle='#ff252c';ctx.strokeStyle='#311819';ctx.lineWidth=3
    ctx.beginPath();ctx.moveTo(0,-33);ctx.lineTo(22,21);ctx.lineTo(0,11);ctx.lineTo(-22,21);ctx.closePath()
    ctx.stroke();ctx.fill();ctx.restore()
  }
  const button=root.querySelector('button')!
  button.onclick=()=>{if(ride.phase==='paused')ride.pause();else reset();button.blur()}
  el('home').onclick=home
  function write(id:string,value:string){
    const node=el(id)
    if(node.textContent!==value)node.textContent=value
  }
  let last=''
  let best=Infinity,lastMap=-1
  return (muted:boolean,force=false)=>{
    const b=ride.bike,done=ride.phase==='finished'
    if(el('muted').hidden===muted)el('muted').hidden=!muted
    if(!force&&last===ride.phase&&last!=='riding')return
    const {gear,rpm}=transmission(b.speed,b.spec.top)
    write('speed',String(Math.round(b.speed*3.6)))
    write('gear',String(gear))
    el('revs').style.strokeDasharray=(rpm/100)+' 100'
    const index=sectorAt(ride.s),timed=ride.mode==='Time Attack'
    write('stage','Участок '+(index+1)+'/'+sectors.length)
    write('sector',sectors[index][1]+'   /   '+distance(length-ride.s)+' до финиша')
    write('timer',timed?clock(ride.total):'Свободная поездка')
    const shield=ride.protection>0
    const incident=el('incident')
    incident.hidden=ride.phase!=='riding'||(!shield&&!ride.penalty)
    incident.textContent=(shield?(ride.lastImpact==='car'?'Столкновение':ride.lastImpact==='brush'?'Касание':'Край дороги')+' · Защита '+ride.protection.toFixed(1)+' с  ':'')+
      (ride.penalty?'+'+ride.penalty+' с':'')
    root.style.boxShadow=ride.impact>0?'inset 0 0 10vw rgba(235,36,21,'+ride.impact*2+')':''
    el('progress').style.transform='scaleX('+ride.s/length+')'
    el('hint').hidden=ride.phase!=='ready'
    const caution=el('caution')
    const advice=ride.phase==='riding'&&!ride.rough?brakeAdvice(ride.course,ride.s,b.speed):null
    caution.hidden=ride.phase!=='riding'||(!ride.rough&&!advice)
    if(!caution.hidden){
      const message=ride.edgeSide
        ? (ride.offset>0?'A  ·  Вернись влево':'D  ·  Вернись вправо')
        : advice?'Тормоз  ·  '+(advice.direction==='left'?'налево':'направо')+'  ·  '+advice.kmh+' км/ч':'Обочина'
      if(caution.textContent!==message)caution.textContent=message
    }
    el('modal').hidden=!done&&ride.phase!=='paused'
    if(!el('modal').hidden){
      root.querySelector('h1')!.textContent=done?'Финиш':'Пауза'
      el('results').hidden=!done
      if(done&&timed)best=bestTime(ride.model,ride.total)
      el('final').textContent=timed?clock(ride.total):distance(length)
      el('stats').textContent=names[ride.model]+'   /   '+Math.round(ride.maxSpeed*3.6)+' км/ч макс.   /   '+ride.roughTime.toFixed(1)+' с на обочине'+
        (timed?'\n'+distance(length)+'   /   +'+ride.penalty+' с штрафа'+(Number.isFinite(best)?'   /   Рекорд '+clock(best):''):'')
      button.textContent=done?'Ещё заезд  ·  R':'Продолжить  ·  Esc'
      button.focus({preventScroll:true})
    }
    if(force||last!==ride.phase||Math.abs(ride.elapsed-lastMap)>=1/30){
      drawMap()
      lastMap=ride.elapsed
    }
    last=ride.phase
  }
}
