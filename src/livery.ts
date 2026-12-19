import * as T from 'three'
import {canvasMap} from './graphics.ts'
import {workshop} from './workshop.ts'

// Side projection in the source GLB coordinate system. The original file stays
// untouched, including the authored UVs on all normal-mapped parts.
export function rallyPaint(mesh:T.Mesh,paint:T.MeshStandardMaterial){
  const g=mesh.geometry,p=g.getAttribute('position')
  const uv=new T.BufferAttribute(new Float32Array(p.count*2),2)
  for(let i=0;i<p.count;i++)uv.setXY(i,(1.06-p.getZ(i))/1.25,(p.getY(i)-.7)/.54)
  g.setAttribute('uv',uv)
  paint.color.set(0xffffff)
  paint.map=canvasMap(1024,512,c=>{
    c.fillStyle='#dededb';c.fillRect(0,0,1024,512)
    function ribbon(color:string,points:number[][]){
      c.fillStyle=color;c.beginPath()
      for(const [x,y] of points)c.lineTo(x,y)
      c.closePath();c.fill()
    }
    ribbon('#252932',[[0,84],[200,97],[431,200],[742,257],[953,136],[1024,132],[1024,610],[0,610]])
    ribbon('#b82026',[[0,41],[198,60],[451,179],[755,228],[947,137],[751,251],[420,195],[177,84],[0,65]])
    ribbon('#f33929',[[385,200],[699,271],[459,325],[259,272],[416,259]])
    ribbon('#ddddda',[[280,345],[570,318],[480,365],[182,401]])
    ribbon('#c6191f',[[237,398],[512,369],[327,421],[152,422]])
  })
}

export function luggage(root:T.Group){
  const w=workshop(root)
  const black=new T.MeshStandardMaterial({color:0x1e2228,roughness:.48,metalness:.27})
  const lock=new T.MeshStandardMaterial({color:0xb5b7bc,metalness:.83,roughness:.31})
  const foil=new T.MeshStandardMaterial({color:0xa20e09,roughness:.3,emissive:0x540300})
  const label=new T.MeshStandardMaterial({map:canvasMap(512,144,c=>{
    c.fillStyle='#191b20';c.fillRect(0,0,512,144)
    c.translate(30,0);c.transform(1,0,-.21,1,0,0)
    c.font='900 107px Arial';c.fillStyle='#f8f8fc';c.fillText('MG',15,113)
    c.fillStyle='#ff3928';c.fillText('67',200,113)
    c.fillStyle='#fff';c.font='bold 54px Arial';c.fillText('ADV',342,80)
    c.fillRect(343,98,118,11)
  }),roughness:.48})
  w.part(new T.PlaneGeometry(.151,.042),label,[0,1.083,1.123])
  for(const k of [-1,1]){
    w.box([k*.455,.695,.8],[.015,.061,.195],black,.003)
    w.part(new T.PlaneGeometry(.187,.052),label,[k*.464,.695,.8],[0,k*Math.PI/2,0])
    w.box([k*.361,.504,1.012],[.139,.021,.009],foil,.004)
    w.box([k*.147,1.051,1.123],[.071,.019,.008],foil,.003)
    for(const edge of [-1,1]){
      const x=k*.364+edge*.074
      w.box([x,.647,1.011],[.011,.233,.011],lock,.004)
      w.box([x,.51,1.007],[.055,.084,.026],black,.006)
      w.box([x,.808,1.008],[.054,.063,.029],black,.007)
      w.rod([x,.537,1.021],[x,.537,1.025],.006,lock,.006,8)
      w.rod([x,.793,1.022],[x,.793,1.026],.005,lock,.005,8)
      w.box([k*.454,.65,.8+edge*.167],[.024,.226,.018],black,.005)
    }
    w.box([k*.37,.789,1.012],[.205,.013,.008],black,.003)
    w.box([k*.363,.783,1.019],[.046,.077,.017],black,.004)
    w.box([k*.363,.787,1.031],[.033,.042,.01],lock,.002)
    w.box([k*.113,1.156,1.122],[.052,.085,.014],black,.004)
    w.box([k*.113,1.151,1.132],[.035,.04,.011],lock,.003)
  }
  w.finish()
}
