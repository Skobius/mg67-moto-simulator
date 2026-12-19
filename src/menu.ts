import {selected,routes,routeIndex,winter} from './routes.ts'
import {models,bestTime,type Mode,type Model} from './models.ts'
import {distance,length,sectors} from './route.ts'
import {clock} from './hud.ts'
import type {AudioEngine} from './audio.ts'
import {preferences,presets,savePreferences,type Settings,type Preset} from './handling.ts'
import {quality,saveQuality,percentages,renderScale,saveRenderScale,type Quality} from './quality.ts'
import {names} from './ru.ts'
import './menu.css'

type Selection=Settings & {model:Model,mode:Mode}
export function mainMenu(audio:AudioEngine,begin:(s:Selection)=>void,redraw:()=>void,graphics:(value:Quality,scale:number)=>void,lighting:(day:boolean)=>void){
  const selection:Selection={model:'Adventure',mode:'Time Attack',...preferences()}
  const classes=Object.keys(models) as Model[]
  const descriptions={
    Adventure:'Устойчив на длинных дугах. Подходит для знакомства с трассой.',
    Sport:'Низкая посадка, быстрый разгон и точное руление.',
    Enduro:'Лёгкая рама, быстрый наклон и хорошее сцепление на гравии.'
  }
  const menu=document.createElement('section')
  menu.id='menu'
  menu.innerHTML=`
    <header><button id="wordmark" aria-label="Главное меню"></button>
      <div id="graphics"><label>Графика
        <select id="quality">
          <option value="Low">Низкое качество</option>
          <option value="Medium">Среднее качество</option>
          <option value="High">Высокое качество</option>
        </select>
      </label>
      <label title="Меньший масштаб снижает нагрузку на видеокарту. Меняется только разрешение 3D-сцены.">Масштаб 3D
        <select id="render-scale">${percentages.map(p=>'<option value="'+p+'">'+p+'%</option>').join('')}</select>
      </label></div>
      <button id="light" aria-label="Дневное освещение"></button>
      <button id="sound" aria-label="Звук"></button></header>
    <div id="lobby" class="panel">
      <button id="routes" class="eyebrow" aria-haspopup="dialog"><i></i>Маршрут 0${routeIndex+1} · ${distance(length)} · Сменить ›</button>
      <h1>${selected.title.replace(' ',' <br>')}<span>.</span></h1>
      <div class="tabs" role="group" aria-label="Режим заезда">
        <button data-mode="Time Attack">Заезд на время</button><button data-mode="Free Ride">Свободная поездка</button>
      </div>
      <p id="mode-note"></p>
      <button id="garage"><span>Гараж</span><strong></strong><b>›</b></button>
      <button id="compare">Сравнить природу <strong></strong><b>⇄</b></button>
      <button id="start" class="launch">Начать заезд <span>→</span></button>
    </div>
    <div id="showroom" class="panel" hidden>
      <div class="eyebrow"><i></i>Гараж &nbsp; / &nbsp; <span id="slot"></span></div>
      <h2></h2><p id="description"></p>
      <div id="specs"></div>
      <div class="tabs" role="group" aria-label="Класс мотоцикла">
        ${classes.map(name=>'<button data-bike="'+name+'">'+names[name]+'</button>').join('')}
      </div>
      <button class="launch" id="select">Выбрать мотоцикл <span>✓</span></button>
    </div>
    <div id="turntable" hidden>
      <button type="button" id="rotate-left" aria-label="Повернуть влево">←</button>
      <button type="button" id="toggle-rider" aria-pressed="false">Показать пилота</button>
      <button type="button" id="rotate-right" aria-label="Повернуть вправо">→</button>
    </div>
    <footer><span><kbd>W</kbd> Газ　<kbd>A</kbd> <kbd>D</kbd> Руль　<kbd>S</kbd> Тормоз　<kbd>C</kbd> Камера　<kbd>F</kbd> Фото</span>
      <div id="handling">
        <div>
          <label>Управление <select id="preset" aria-describedby="preset-note">
            <option value="Arcade">Простое</option>
            <option value="Balanced">Сбалансированное</option>
            <option value="Expert">Продвинутое</option>
          </select></label>
          <span id="preset-note" aria-live="polite"></span>
        </div>
        <div>
          <label>Чувствительность A/D <input id="sensitivity" type="range" min="70" max="130" step="5" aria-describedby="response-note">
            <output for="sensitivity" id="percent"></output>
          </label>
          <span id="response-note">Чем выше %, тем быстрее наклон.</span>
        </div>
        <button id="reset-handling">Вернуть простое · 100%</button>
      </div></footer>`
  const dialog=document.createElement('dialog')
  dialog.id='route-picker'
  dialog.innerHTML=`<form method="dialog"><button aria-label="Закрыть">×</button></form>
    <h2>Выберите маршрут</h2><div>${routes.map((r,i)=>`<button data-route="${r.id}" aria-pressed="${selected.id===r.id}">
      <img data-src="${import.meta.env.BASE_URL}cards/${r.id}.jpg" alt="">
      <small>0${i+1}　 /　 ${distance(r.length)}　 /　 ${sectors.length} участков</small>
      <strong>${r.title}</strong><span>${r.description}</span></button>`).join('')}</div>
    <p>Управление на снегу остаётся аркадным. Рекорды сохраняются отдельно для каждой трассы и модели.</p>`
  document.body.append(menu,dialog)
  menu.querySelector<HTMLButtonElement>('#routes')!.onclick=()=>{
    for(const img of dialog.querySelectorAll<HTMLImageElement>('img'))if(!img.src)img.src=img.dataset.src!
    dialog.showModal()
  }
  function navigate(route?:string){
    const url=new URL(location.href)
    if(route)url.searchParams.set('route',route)
    else url.searchParams.set('compare','1')
    url.hash='ride'
    url.searchParams.set('bike',selection.model)
    url.searchParams.set('mode',selection.mode==='Free Ride'?'free':'time')
    audio.silence()
    location.assign(url)
  }
  for(const b of dialog.querySelectorAll<HTMLButtonElement>('[data-route]'))b.onclick=()=>{
    if(b.dataset.route===selected.id){dialog.close();return}
    navigate(b.dataset.route)
  }
  const params=new URLSearchParams(location.search)
  const chosen=classes.find(k=>k===params.get('bike'))
  if(chosen)selection.model=chosen
  if(params.get('mode')==='free')selection.mode='Free Ride'
  const find=(id:string)=>menu.querySelector<HTMLElement>('#'+id)!
  find('compare').querySelector('strong')!.textContent=params.get('nature')==='classic'?'Классика':'Новая'
  find('compare').onclick=()=>navigate()
  find('wordmark').innerHTML='<span>'+document.getElementById('brand')!.innerHTML+'</span><span class="return-home">← Главное меню</span>'
  const modes=menu.querySelectorAll<HTMLButtonElement>('[data-mode]')
  const bikes=menu.querySelectorAll<HTMLButtonElement>('[data-bike]')
  function refresh(){
    const id=selection.model,spec=models[id]
    for(const b of modes)b.setAttribute('aria-pressed',String(b.dataset.mode===selection.mode))
    for(const b of bikes)b.setAttribute('aria-pressed',String(b.dataset.bike===id))
    find('sound').textContent=audio.muted?'Звук выкл.':'Звук вкл.'
    find('sound').setAttribute('aria-pressed',String(!audio.muted))
    find('garage').querySelector('strong')!.textContent=names[id]
    const best=bestTime(id)
    find('mode-note').textContent=selection.mode==='Free Ride'?'Исследуйте перевал без таймера и штрафов.':
      Number.isFinite(best)?names[id]+' · Личный рекорд  ·  '+clock(best):'Доберитесь до финиша быстрее. Избегайте машин и обочины.'
    find('slot').textContent='0'+(classes.indexOf(id)+1)+' / '+String(classes.length).padStart(2,'0')
    menu.querySelector('h2')!.textContent=names[id]
    find('description').textContent=descriptions[id]
    find('specs').innerHTML=[
      ['Макс. скорость',spec.top/250,spec.top+' км/ч'],['Разгон',spec.power/11,''],
      ['Манёвренность',spec.roll/16,''],['Сцепление на гравии',spec.dirt/10,'']
    ].map(([label,v,val])=>'<div>'+label+'<strong>'+val+'</strong><div><i style="width:'+Number(v)*100+'%"></i></div></div>').join('')
    redraw()
  }
  function garage(open:boolean){
    find('lobby').hidden=open
    find('showroom').hidden=!open
    find('turntable').hidden=!open
    menu.classList.toggle('studio',open)
    refresh()
    if(open)bikes[classes.indexOf(selection.model)].focus()
    else find('garage').focus()
  }
  find('garage').onclick=()=>garage(true)
  find('select').onclick=()=>garage(false)
  let daytime=false
  try{daytime=(localStorage.getItem('mg67.light')??(winter?'day':'sunset'))==='day'}catch{ /* Session only */ }
  function applyLight(){
    find('light').textContent=daytime?'☀  День':'◒  Закат'
    find('light').setAttribute('aria-pressed',String(daytime))
    lighting(daytime)
  }
  find('light').onclick=()=>{
    daytime=!daytime
    try{localStorage.setItem('mg67.light',daytime?'day':'sunset')}catch{ /* Session only */ }
    applyLight()
  }
  applyLight()
  const level=find('quality') as HTMLSelectElement
  const scale=find('render-scale') as HTMLSelectElement
  scale.value=String(renderScale())
  scale.onchange=()=>{
    saveRenderScale(Number(scale.value))
    graphics(level.value as Quality,Number(scale.value))
  }
  level.value=quality()
  level.onchange=()=>{
    const choice=level.value as Quality
    saveQuality(choice)
    graphics(choice,Number(scale.value))
  }
  const preset=find('preset') as HTMLSelectElement
  const sensitivity=find('sensitivity') as HTMLInputElement
  const notes={
    Arcade:'Мотоцикл сам входит в плавные повороты. На крутых подруливай A/D.',
    Balanced:'Рули сам. Отпустишь A/D — мотоцикл поможет выровнять курс.',
    Expert:'Без помощи. Сбавляй скорость и выравнивай курс сам.'
  }
  function showHandling(){
    preset.value=selection.preset
    sensitivity.value=String(Math.round(100*selection.sensitivity))
    find('percent').textContent=sensitivity.value+'%'
    find('preset-note').textContent=notes[selection.preset]
  }
  showHandling()
  preset.onchange=()=>{
    if(!Object.hasOwn(presets,preset.value))return
    selection.preset=preset.value as Preset
    showHandling()
    savePreferences(selection)
  }
  sensitivity.oninput=()=>{
    selection.sensitivity=Number(sensitivity.value)/100
    showHandling()
    savePreferences(selection)
  }
  find('reset-handling').onclick=()=>{
    selection.preset='Arcade'
    selection.sensitivity=1
    showHandling()
    savePreferences(selection)
  }
  find('sound').onclick=()=>{audio.muted=!audio.muted;refresh()}
  for(const button of modes)button.onclick=()=>{selection.mode=button.dataset.mode as Mode;refresh()}
  for(const button of bikes)button.onclick=()=>{selection.model=button.dataset.bike as Model;refresh()}
  find('start').onclick=()=>{
    menu.hidden=true
    document.body.classList.add('playing')
    begin(selection)
  }
  window.addEventListener('keydown',e=>{
    if(!menu.hidden&&e.code==='Escape'&&find('lobby').hidden)garage(false)
  })
  refresh()
  return {selection,get active(){return !menu.hidden},get garage(){return !find('showroom').hidden},
    open(){
      document.body.classList.remove('playing')
      menu.hidden=false;refresh()
      find('start').focus()
    }}
}
