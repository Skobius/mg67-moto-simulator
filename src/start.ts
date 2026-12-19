function failure(reason:string){
  const loader=document.getElementById('loading')!
  loader.querySelector('progress')!.hidden=true
  document.getElementById('status')!.textContent=reason
  const retry=document.getElementById('reload')!
  retry.hidden=false
  retry.onclick=()=>location.reload()
}
const canvas=document.createElement('canvas')
if(!canvas.getContext('webgl2',{antialias:true,powerPreference:'high-performance'})){
  failure('Для MG67 нужен WebGL 2. Проверьте аппаратное ускорение в настройках браузера или попробуйте другой браузер.')
}else{
  import('./main.ts').then(m=>m.game(canvas,failure)).catch(error=>{
    failure('Не удалось загрузить сцену MG67. Проверьте соединение и доступность файлов.')
    console.error(error)
  })
}
