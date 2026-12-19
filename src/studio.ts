import * as T from 'three'
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
import {canvasMap} from './graphics.ts'
import type {Model} from './models.ts'

export function showroom(renderer:T.WebGLRenderer,refresh:()=>void){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.05,60)
  const room=new RoomEnvironment(),generator=new T.PMREMGenerator(renderer)
  const lightBox=generator.fromScene(room,.04)
  generator.dispose();room.dispose()
  scene.environment=lightBox.texture
  scene.environmentIntensity=.54
  const softbox=(x:number,y:number,z:number,power:number,tint:number)=>{
    const l=new T.DirectionalLight(tint,power)
    l.position.set(x,y,z);scene.add(l)
    return l
  }
  const key=softbox(-3,6,3,2.28,0xfff3e5)
  key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  Object.assign(key.shadow.camera,{left:-2,right:2,top:2,bottom:-2,near:.2,far:16})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias=.003;key.shadow.bias=-.0002;key.shadow.radius=4
  softbox(3,3,-4,2.93,0xd1e4ff)
  softbox(2,1.3,4,.83,0xe3edff)
  const wall=canvasMap(1024,512,c=>{
    const radial=c.createRadialGradient(690,304,0,690,304,490)
    radial.addColorStop(0,'#a9b5c3');radial.addColorStop(.52,'#626d7a');radial.addColorStop(1,'#202732')
    c.fillStyle=radial;c.fillRect(0,0,1024,512)
  })
  scene.background=wall
  const floor=new T.Mesh(new T.PlaneGeometry(22,16),new T.MeshStandardMaterial({color:0x555d68,metalness:.15,roughness:.62,
    transparent:true,alphaMap:canvasMap(32,256,c=>{
      const g=c.createLinearGradient(0,0,0,256)
      g.addColorStop(0,'#000');g.addColorStop(.32,'#000');g.addColorStop(.5,'#fff')
      c.fillStyle=g;c.fillRect(0,0,32,256)
    })}))
  floor.material.alphaMap!.colorSpace=T.NoColorSpace
  floor.material.alphaMap!.wrapT=T.ClampToEdgeWrapping
  floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;floor.renderOrder=-2;scene.add(floor)
  let rotation=2.16,pilot=false,drag:number|undefined
  const menu=document.getElementById('menu')!,toggle=document.getElementById('toggle-rider')!
  toggle.onclick=()=>{
    pilot=!pilot;toggle.setAttribute('aria-pressed',String(pilot))
    toggle.textContent=pilot?'Скрыть пилота':'Показать пилота';refresh()
  }
  document.getElementById('rotate-left')!.onclick=()=>{rotation-=Math.PI/8;refresh()}
  document.getElementById('rotate-right')!.onclick=()=>{rotation+=Math.PI/8;refresh()}
  menu.addEventListener('pointerdown',e=>{
    if(!menu.classList.contains('studio')||e.target!==menu||e.button!==0)return
    e.preventDefault()
    menu.setPointerCapture(e.pointerId);drag=e.clientX
  })
  menu.addEventListener('pointermove',e=>{
    if(drag===undefined||!menu.hasPointerCapture(e.pointerId))return
    rotation+=(e.clientX-drag)*.009;drag=e.clientX;refresh()
  })
  menu.addEventListener('lostpointercapture',()=>{drag=undefined})
  return {get pilot(){return pilot},render(root:T.Group,model:Model){
    const ratio=innerWidth/innerHeight,portrait=ratio<=1
    const centre=pilot?.985:model==='Adventure'?.78:.675
    const range=portrait?Math.max(pilot?12.8:11.5,5.4/ratio):Math.max(pilot?5.36:4.48,8.52/ratio,innerHeight<=610?5.15:0)
    camera.position.set(0,centre+.19*range,range)
    camera.lookAt(0,centre,0)
    camera.setViewOffset(innerWidth,innerHeight,portrait?0:-innerWidth*.18,portrait?innerHeight*.255:innerHeight*.055,innerWidth,innerHeight)
    root.position.set(0,0,0);root.rotation.set(0,rotation,0)
    scene.add(root)
    renderer.render(scene,camera)
    scene.remove(root)
  }}
}
