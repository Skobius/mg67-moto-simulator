import {selected} from '../routes.ts'
import type {WebGLRenderer} from 'three'
import type {SharedSurfaces} from '../materials.ts'
import {course as lessons} from './course.ts'
import {record,shuffled,type Lesson,type Action,type Camera} from './engine.ts'
import {progress} from './progress.ts'
import type {AudioEngine} from '../audio.ts'
import type {classroom} from './view.ts'
import './academy.css'

type Page='home'|'catalog'|'approach'|'question'|'outcome'|'freeze'|'report'|'replay'|'results'
const icons={
  academy:'<path d="M2 9 12 4 22 9 12 14Z M6 12v5q6 4 12 0v-5M22 9v8"/>',
  road:'<path d="M9 3 3 21M15 3l6 18M12 4v3m0 4v3m0 4v3"/>',
  arrow:'<path d="m9 6 6 6-6 6"/>',
  back:'<path d="M21 12H3m8-8-8 8 8 8"/>',
  play:'<path d="m7 4 12 8-12 8Z" fill="currentColor"/>',
  pause:'<path d="M8 5v14m8-14v14" stroke-width="4"/>',
  retry:'<path d="M4 10a8 8 0 1 1 1 7M4 4v6h6"/>'
}
const icon=(name:keyof typeof icons)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[name]+'</svg>'
const disclaimer='Интерактивная учебная демонстрация. Не заменяет профессиональную мотоподготовку и практические занятия с инструктором.'
const kmh=(n:number)=>Math.round(n*3.6)+' км/ч'
const duration=(t:number)=>t.toFixed(1).replace('.',',')+' с'
const back=(text:string)=>'<button class="back" id="academy-back">'+icon('back')+text+'</button>'
const card=(id:string)=>import.meta.env.BASE_URL+'cards/'+id+'.jpg'
const cues:Record<string,string>={'004':'Колесо на металле','005':'Кабина поворачивает','006':'Промежуток сужается','007':'Начало поворота','008':'Виден край машины','009':'Виден пешеход','010':'Тормозит ближайший автомобиль'}
export function academy(renderer:WebGLRenderer,prepare:(simulator:boolean)=>Promise<SharedSurfaces|undefined>,audio:AudioEngine,refresh:()=>void){
  const menu=document.getElementById('menu')!,canvas=renderer.domElement
  const root=document.createElement('section')
  root.id='academy';root.lang='ru';document.body.append(root)
  const el=(id:string)=>root.querySelector<HTMLElement>('#'+id)!
  let page:Page='home',current=lessons[0],run=record(current,'hold')
  let room:Awaited<ReturnType<typeof classroom>>|undefined,request=0
  function leaveRoom(){
    request++
    if(root.inert){
      root.inert=false
      document.getElementById('loading')!.style.display='none'
    }
    room?.dispose();room=undefined
  }
  let camera:Camera='rider',time=0,hold=0,paused=false,rate=.5,mark:number|undefined
  const history=progress(lessons)
  const mix='<div class="mix"><button id="academy-sound"></button><label>Громкость <input id="volume" type="range" min="0" max="100" step="5"></label></div>'
  function show(next:Page,html:string){
    page=next;root.dataset.page=page;root.dataset.lesson=current.id;root.innerHTML=html;root.scrollTop=0
    if(next!=='home')canvas.dataset.phase='academy'
    if(!['approach','outcome','replay','freeze'].includes(next))audio.silence()
    if(el('volume')){
      const volume=el('volume') as HTMLInputElement,toggle=el('academy-sound')
      function sound(){
        toggle.textContent=audio.muted?'Звук выкл.':'Звук вкл.'
        toggle.setAttribute('aria-pressed',String(!audio.muted))
        volume.value=String(Math.round(audio.volume*100))
        if(audio.muted)audio.silence()
      }
      toggle.onclick=()=>{audio.muted=!audio.muted;if(!audio.volume)audio.volume=.7;audio.start();sound()}
      volume.oninput=()=>{audio.volume=+volume.value/100;audio.muted=!audio.volume;audio.start();sound()}
      sound()
    }
    refresh()
  }
  function draw(){
    const id=current.id
    if(!['approach','question','outcome','freeze','report','replay'].includes(page))return
    if(!room)return
    room.render(run,time,camera)
    canvas.dataset.camera=camera
    root.dataset.time=time.toFixed(3)
    const f=run.at(time)
    root.dataset.speed=String(Math.round(f.speed*3.6))
    if(page==='approach'||page==='outcome'||page==='replay'){
      audio.lesson(f,!document.hidden&&(page!=='replay'||!paused),id)
    }
  }
  function home(){
    leaveRoom()
    root.hidden=false;menu.hidden=true
    canvas.setAttribute('aria-label','MG67 Moto Simulator')
    delete canvas.dataset.camera
    if(document.body.classList.contains('cover'))canvas.dataset.phase='menu'
    show('home',`<div class="directions">
      <div class="academy-brand">${document.getElementById('brand')!.innerHTML}</div>
      <button id="simulator">${icon('road')}<span>Мотосимулятор<small>Горная трасса · Гараж</small></span>${icon('arrow')}</button>
      <button id="training">${icon('academy')}<span>Moto Academy<small>Обучение · Дорожные ситуации</small></span>${icon('arrow')}</button>
      <button id="about" aria-haspopup="dialog">О проекте и управление <small>2.0.0</small></button>
      <dialog class="glass" id="project-info" aria-labelledby="info-title">
        <small>ПОРТФОЛИО · 2.0.0</small><h2 id="info-title">MG67 Moto Simulator</h2>
        <p>Три горных маршрута для свободных поездок и заездов на время. В Moto Academy можно заметить опасность, выбрать действие и сравнить последствия с трёх ракурсов.</p>
        <h3>Как играть</h3>
        <p>Для заезда нужна клавиатура. W — газ, S или пробел — тормоз, A и D — поворот. Можно использовать стрелки. C — камера, P — пауза, R — рестарт, M — звук, G — меню. F — фоторежим, F2 — показатели кадров.</p>
        <p>Если движение прерывается, выберите низкое качество графики. Оно снижает разрешение и дальность прорисовки.</p>
        <p>В Академии нажмите на экранную кнопку или пробел, когда заметите риск. После выбора сравните варианты в повторе.</p>
        <p class="disclaimer">${disclaimer}</p>
        <p>Автор проекта — <strong>Глеб Симдянкин</strong>. Идея, постановка задач и оценка управления. Код, графика и автоматические проверки создавались с OpenAI Codex. ИИ в самой игре не используется.</p>
        <small>TypeScript · Three.js · WebGL 2 · GLB · Web Audio · Vite · Playwright</small>
        <form method="dialog"><a href="https://github.com/Skobius/mg67-moto-simulator" target="_blank" rel="noopener noreferrer">Исходный код на GitHub ↗</a><button class="primary">Закрыть</button></form>
        <small>3D-модели мотоциклов — <a href="https://vinish.dev/free-3d-models/motorcycles" target="_blank" rel="noopener noreferrer">vinish.dev</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>. Адаптированы материалы, свет и анимация.</small>
      </dialog>
    </div>`)
    el('about').onclick=()=>(el('project-info') as HTMLDialogElement).showModal()
    el('training').onclick=catalog
    el('simulator').onclick=async()=>{
      if(!await prepare(true))return
      root.hidden=true;menu.hidden=false;refresh()
      const sound=document.getElementById('sound')!
      sound.textContent=audio.muted?'Звук выкл.':'Звук вкл.'
      sound.setAttribute('aria-pressed',String(!audio.muted))
      canvas.setAttribute('aria-label','MG67 Moto Simulator — '+selected.title)
      document.getElementById('start')!.focus({preventScroll:true})
    }
  }
  document.getElementById('wordmark')!.onclick=home
  function catalog(){
    camera='rider';time=0
    canvas.setAttribute('aria-label','Дорожные ситуации')
    leaveRoom()
    const count=history.count
    show('catalog',`<div class="catalog">
      <div class="actions">${back('Главное меню')}${mix}</div>
      <div class="catalog-title"><div><h1>Moto <em>Academy</em></h1><div class="kicker">Дорожная стратегия мотоциклиста</div></div>
        <div class="progress">Пройдено <strong>${count} из ${lessons.length}</strong><progress value="${count}" max="${lessons.length}"></progress></div></div>
      <div class="actions course-intro"><span>Наблюдайте за дорогой, выбирайте действия и сравнивайте последствия.</span>
        ${count===lessons.length?'<button id="course-results" class="primary">Итоги курса</button>':history.last?'<button id="resume-lesson">Продолжить · '+history.last.slice(1)+'</button>':''}</div>
      <div class="cards">${lessons.map(c=>{
        const complete=!!history.latest(c)
        return `<article><img src="${card(c.id)}" alt="">
          <div><small>Урок ${c.id.slice(1)} <span>${complete?'Пройден':'Не пройден'}</span></small>
          <h2>${c.title}</h2><p>${c.description}</p>
          <button class="primary" data-begin="${c.id}">${icon(complete?'retry':'play')}${complete?'Пройти снова':'Начать'}</button>
          </div></article>`
      }).join('')}</div>
      <div class="actions"><p class="disclaimer">${disclaimer} ${history.persistent?'':'Прогресс доступен только в этой вкладке.'}</p>
        <button id="reset-progress" ${count?'':'disabled'}>Сбросить прогресс</button></div></div>`)
    el('academy-back').onclick=home
    if(el('course-results'))el('course-results').onclick=results
    if(el('resume-lesson'))el('resume-lesson').onclick=()=>begin(history.last)
    el('reset-progress').onclick=()=>{
      if(confirm('Удалить результаты всех уроков на этом устройстве? Рекорды мотосимулятора сохранятся.')){
        history.reset();catalog()
      }
    }
    for(const b of root.querySelectorAll<HTMLButtonElement>('[data-begin]'))b.onclick=()=>begin(b.dataset.begin!)
  }
  async function begin(id:string){
    // Keep the approach clock and observation window stopped during loading.
    const token=++request,loading=document.getElementById('loading')!
    audio.start()
    root.inert=true
    document.getElementById('status')!.textContent='Подготовка урока '+Number(id)+' из '+lessons.length+'…'
    loading.style.display='grid'
    try{
      const [maps,view]=await Promise.all([prepare(false),import('./view.ts')])
      if(token!==request||!maps)return
      const next=await view.classroom(renderer,maps,id)
      if(token!==request){next.dispose();return}
      room=next
    }catch(error){
      if(token!==request)return
      console.error(error)
      catalog()
      const warning=document.createElement('p')
      warning.setAttribute('role','alert')
      warning.textContent='Не удалось загрузить урок. Попробуйте ещё раз.'
      el('academy-back').after(warning)
      return
    }finally{
      if(token===request){
        root.inert=false
        loading.style.display='none'
      }
    }
    current=lessons.find(c=>c.id===id)!
    history.begin(current)
    run=record(current,current.actions[0].id)
    canvas.setAttribute('aria-label',current.title)
    time=-current.rider.approach;mark=undefined
    road('approach');draw()
  }
  function results(){
    leaveRoom()
    show('results',`<div class="glass report finish-course">${back('К урокам')}
      <h2>Курс пройден · ${history.count} из ${lessons.length}</h2>
      <p>Ваши последние решения. Откройте любую тему, чтобы попробовать другой вариант.</p>
      ${lessons.map(c=>{
        const a=history.latest(c)!
        return `<button data-review="${c.id}"><span>${c.id.slice(1)} · ${c.title}</span><span>${a.label}</span><small>${(a.risk??(a.id==='slow'?0:2))?'Стоит повторить':'Повторить'}</small></button>`
      }).join('')}
      <p class="disclaimer">${disclaimer}</p></div>`)
    el('academy-back').onclick=catalog
    for(const b of root.querySelectorAll<HTMLButtonElement>('[data-review]'))b.onclick=()=>begin(b.dataset.review!)
  }
  function notice(){
    if(mark!==undefined||page!=='approach')return
    mark=time
    el('notice').textContent='Отметка сохранена'
    el('notice').setAttribute('disabled','')
  }
  function road(phase:'approach'|'outcome'){
    show(phase,`<div class="strip">${icon('academy')}<div><small>Урок ${current.id.slice(1)}</small>${current.title}</div></div>
      ${back('К урокам')}${mix}
      ${phase==='approach'?'<button id="notice">Заметил опасность <kbd>Пробел</kbd></button>':''}`)
    el('academy-back').onclick=catalog
    if(phase==='approach')el('notice').onclick=notice
  }
  function question(){
    camera='rider';time=0
    show('question',`<div class="glass decision">
      <img src="${card(current.id)}" alt="Вид с мотоцикла в момент паузы">
      <div><h2>${current.question}</h2>
      <div class="answers">${shuffled(current.actions).map((a,i)=>`<button data-choice="${a.id}" aria-pressed="false"><b>${'АБВГ'[i]}</b>${a.text}</button>`).join('')}</div>
      <div class="actions">${back('К урокам')}<button id="continue" class="primary" disabled>Продолжить ${icon('arrow')}</button></div></div>
    </div>`)
    draw()
    el('academy-back').onclick=catalog
    const buttons=root.querySelectorAll<HTMLButtonElement>('[data-choice]')
    const next=el('continue') as HTMLButtonElement
    for(const button of buttons)button.onclick=()=>{
      for(const b of buttons)b.setAttribute('aria-pressed',String(b===button))
      next.disabled=false
      next.onclick=()=>{
        run=record(current,button.dataset.choice as Action)
        audio.start();road('outcome')
      }
    }
  }
  function report(){
    history.complete(run)
    const attempts=history.attempts(run)
    const result=current.outcomes[run.result],detail=current.details[run.result]
    const flow=current.id==='010',rails=current.id==='004'
    const metric=flow?'до торможения от дальнего сигнала':rails?'до рельсов':'до сближения'
    const eventTime=(r:typeof run,label:string)=>r.events.find(e=>e.label===label)!.time
    const interval=(r:typeof run)=>flow?eventTime(r,'Начало торможения')-eventTime(r,'Стоп-сигналы вдали'):
      rails?eventTime(r,cues['004']):r.closest.t-r.seen
    const rows=[...attempts.values()].map(r=>`<div class="row ${r===run?'current':''}"><strong>${r.action.label}</strong><span>${kmh(r.first.speed)} · ${duration(interval(r))}</span><span>${current.outcomes[r.result]} · ${r.grade}</span></div>`).join('')
    const seen=current.id==='008'||current.id==='009'?cues[current.id]:current.id>='004'?'Выбор стратегии':current.id==='001'?'Открылся обзор':current.id==='002'?'Дверь начала открываться':'Стал виден край выбоины'
    const until=interval(run)
    const timing=flow?
      `Дальние стоп-сигналы загорелись на ${duration(eventTime(run,cues['010'])-eventTime(run,'Стоп-сигналы вдали'))} раньше ближних. Вы начали тормозить через ${duration(until)} после дальнего сигнала.`:
      rails?`До первого рельса оставалось ${duration(until)}.`:
      `До максимального сближения оставалось ${duration(until)}.`
    show('report',`<div class="glass report">
      <div class="actions">${back('Дорожные ситуации')}${history.count===lessons.length?'<button id="course-results" class="primary">Итоги курса</button>':''}</div>
      <h2>${current.full}</h2>
      <div class="summary"><div><small>Ваш выбор · ${run.action.label}</small>
        <h3>${result}</h3><p>${detail}</p><p><strong>${run.grade}.</strong> ${run.action.note??''}</p>
        <p>${seen}. В этот момент вы ехали <nobr>${kmh(run.first.speed)}</nobr>. ${timing}</p>
      </div><div><h3>На что обратить внимание</h3><p>${current.explanation}</p><p>${current.strategy}</p></div></div>
      ${attempts.size>1?`<div class="comparison"><div class="row"><span>Решение</span><span>Скорость · время ${metric}</span><span>Итог в модели</span></div>${rows}</div>`:''}
      <p class="disclaimer">Результат относится к этой модели. ${mark===undefined?'':'Ваша отметка за '+duration(-mark)+' до выбора показана в повторе.'}</p>
      <div class="actions"><button id="retry">${icon('retry')} Попробовать другой вариант</button>
      <button id="replay" class="primary">${icon('play')} Повтор и разбор</button></div>
    </div>`)
    el('academy-back').onclick=catalog
    if(el('course-results'))el('course-results').onclick=results
    el('retry').onclick=question
    el('replay').onclick=replay
  }
  // A replay samples a recording. Unlike live physics it need not clamp a slow frame.
  let replayStamp=0
  function advanceReplay(){
    const now=performance.now()
    time=Math.min(run.last.t,time+(now-replayStamp)*.001*rate)
    replayStamp=now
    if(time>=run.last.t)paused=true
  }
  function replay(){
    replayStamp=performance.now()
    camera='plan';time=-1;paused=false;rate=.5;audio.start()
    const start=-current.rider.approach
    const events=[...run.events]
    if(mark!==undefined)events.push({time:mark,label:'Ваша отметка'})
    events.sort((a,b)=>a.time-b.time)
    const reveal=cues[current.id]??(current.id==='001'?'Появление фары':current.id==='002'?'Открытие двери':'Видна выбоина')
    show('replay',`<div class="analysis-bar">${back('К разбору')}<div class="cameras">
      ${Object.entries(current.cameras).map(([id,label])=>`<button data-view="${id}">${label}</button>`).join('')}</div></div>
      <div class="legend"><span>Мотоцикл</span><span>${current.id==='009'?'Пешеход':current.id>='003'?'Транспорт':'Встречный автомобиль'}</span><span>${current.id==='002'?'Зона двери':current.id==='003'?'Выбоина':'Зона внимания'}</span>${['001','002','003','005','008','009'].includes(current.id)?'<span>Обзор закрыт</span>':''}</div>
      <div class="timeline glass"><div class="actions">
      <button id="pause-replay"></button><select id="rate" aria-label="Скорость повтора"><option value="0.25">0,25×</option><option selected value="0.5">0,5×</option><option value="1">1×</option></select>
      <button id="reveal">${reveal}</button><button id="decision">К выбору</button>
      <select id="events" aria-label="События повтора">${events.map(e=>`<option value="${e.time}">${e.label}</option>`).join('')}</select></div>
      <div class="track"><input id="scrub" aria-label="Время повтора" type="range" min="${start}" max="${run.last.t}" step="0.001">
      ${events.map((e,i)=>`<button class="cue" data-index="${i}" title="${e.label}" aria-label="${e.label}" style="left:${100*(e.time-start)/(run.last.t-start)}%"> </button>`).join('')}</div></div>`)
    const scrub=el('scrub') as HTMLInputElement
    const select=el('events') as HTMLSelectElement
    function seek(t:number){time=t;paused=true;sync()}
    el('academy-back').onclick=report
    el('decision').onclick=question
    el('pause-replay').onclick=()=>{
      if(paused){
        if(time>=run.last.t)time=start
        replayStamp=performance.now()
        paused=false
      }else{advanceReplay();paused=true}
      sync()
    }
    el('reveal').onclick=()=>seek(events.find(e=>e.label===reveal)?.time??run.lamp.t)
    for(const b of root.querySelectorAll<HTMLButtonElement>('.cue')){
      const e=events[Number(b.dataset.index)]
      if(e.time===run.seen)b.id='gap'
      if(e.label==='Ваша отметка')b.classList.add('noted')
      b.onclick=()=>seek(e.time)
    }
    select.onchange=()=>seek(+select.value)
    el('rate').onchange=()=>{if(!paused)advanceReplay();rate=+(el('rate') as HTMLSelectElement).value}
    scrub.oninput=()=>seek(+scrub.value)
    for(const b of root.querySelectorAll<HTMLButtonElement>('[data-view]'))b.onclick=()=>{
      camera=b.dataset.view as Camera;sync()
    }
    sync()
  }
  function sync(){
    draw()
    root.dataset.camera=camera
    root.dataset.paused=String(paused)
    for(const b of root.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.getAttribute('data-view')===camera))
    const select=el('events') as HTMLSelectElement
    let i=select.options.length-1
    while(i>0&&+select.options[i].value>time+.0001)i--
    if(select.selectedIndex!==i)select.selectedIndex=i
    const btn=el('pause-replay'),state=paused?time>=run.last.t?'Сначала':'Продолжить':'Пауза'
    if(btn.getAttribute('aria-label')!==state){
      btn.setAttribute('aria-label',state)
      btn.innerHTML=icon(paused?'play':'pause')
    }
    const scrub=el('scrub') as HTMLInputElement
    scrub.value=String(time)
  }
  window.addEventListener('keydown',e=>{
    if(root.hidden)return
    if(e.code==='Space'&&page==='approach'&&!(e.target instanceof HTMLButtonElement)){
      e.preventDefault();notice()
    }
    if(e.code!=='Escape')return
    if(page==='replay')report()
    else if(page==='catalog')home()
    else if(page!=='home')catalog()
  })
  document.addEventListener('visibilitychange',()=>{
    if(!root.hidden&&document.hidden)audio.silence()
    replayStamp=performance.now()
  })
  home()
  return {get active(){return !root.hidden},get launcher(){return page==='home'},
    update(dt:number,dirty:boolean){
      if(document.hidden)return
      if(page==='approach'){
        time=Math.min(0,time+dt*Math.min(1,.17-time*2))
        if(time===0)question()
        else draw()
      }else if(page==='outcome'){
        time=Math.min(run.last.t,time+dt*(time>run.closest.t+.45?1:.64))
        draw()
        if(time>=run.last.t){
          hold=0
          audio.lesson(run.last,false,current.id,run.result==='contact'&&!['003','004','009'].includes(current.id))
          show('freeze',`<div class="result ${run.result}">${current.outcomes[run.result]}</div>`)
        }
      }else if(page==='freeze'){
        if(dirty)draw()
        hold+=dt
        if(hold>=1.55)report()
      }else if(page==='replay'){
        if(!paused){
          advanceReplay()
          sync()
        }else if(dirty)sync()
      }else if(dirty)draw()
    }}
}
