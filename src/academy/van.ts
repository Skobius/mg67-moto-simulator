import * as T from 'three'
import {workshop} from '../workshop.ts'
import type {XYZ} from '../graphics.ts'
import {lesson} from './scenario.ts'
import {flashing} from './transport.ts'

const finish=(color:number,metalness=.1,roughness=.53)=>new T.MeshStandardMaterial({color,metalness,roughness})
const lamp=(color:number)=>new T.MeshBasicMaterial({color,toneMapped:false})

// High-roof shuttle, +Z rear. The structural belt at the sight line uses
// the dimensions in the lesson, including the front edge of the van.
export function minibus(){
  const root=new T.Group(),t=lesson.truck
  const side=(t.right-t.left)*.5,end=(t.rear-t.front)*.5
  const {part,rod,box,finish:merge}=workshop(root)
  const paint=finish(0xdadeda,.27,.25),chrome=finish(0xc9d2d7,.68,.23),trim=finish(0x282e33,.16,.41)
  const rubber=finish(0x131519,0,.81),shade=finish(0x112331,.54,.11)
  const clear=new T.MeshStandardMaterial({color:0x7291a5,metalness:.31,roughness:.13,
    side:T.DoubleSide,transparent:true,opacity:.43,depthWrite:false})
  const red=finish(0x89131b,.38,.28),turn=lamp(0xffac14),stop=lamp(0xff2e20),white=lamp(0xfff5dc)
  const skin=finish(0xbf8971)
  function bar(p:XYZ,size:XYZ,m:T.Material,rot?:XYZ){
    part(new T.BoxGeometry(...size),m,p,rot)
  }
  // Profile in the vehicle's longitudinal section. The cabin narrows
  // towards the rain gutter and the lower sill stops at the wheel wells.
  function shell(points:number[][],width:number,m:T.Material,x=0,bevel=.015){
    const outline=new T.Shape(points.map(([z,y])=>new T.Vector2(-z,y)))
    const shape=new T.ExtrudeGeometry(outline,{depth:width-2*bevel,bevelEnabled:bevel>0,
      bevelSize:bevel,bevelThickness:bevel,bevelSegments:1})
    shape.rotateY(Math.PI/2).translate(x-width/2+bevel,0,0)
    const p=shape.getAttribute('position')
    for(let i=0;i<p.count;i++)p.setX(i,p.getX(i)*(1-.071*Math.max(0,p.getY(i)-1.69)))
    shape.computeVertexNormals()
    part(shape,m,[0,0,0])
  }
  const axles=[-2.04,1.91]
  const lower=[[-end,.43]]
  for(const z of axles)for(let i=0;i<=12;i++){
    const a=i*Math.PI/12
    lower.push([z-.478*Math.cos(a),.426+.48*Math.sin(a)])
  }
  lower.push([end,.426],[end,1.49],[-2.626,1.49],[-2.906,1.682],[-end,1.65])
  shell(lower,2*side,paint,0,0)
  bar([0,.447,0],[1.59,.281,5.75],rubber)
  shell([[-1.28,1.48],[3.052,1.48],[3.052,2.38],[2.98,2.55],[-1.28,2.55]],2.11,paint)
  shell([[-2.028,2.347],[3.029,2.347],[3.017,2.53],[2.928,2.666],[-1.637,2.666],[-1.871,2.57]],2.079,paint,0,.042)
  for(let i=-3;i<=3;i++)box([i*.212,2.706,.635],[.118,.034,4.33],paint,.016)
  // Passenger compartment and the visible driver behind the windscreen.
  bar([0,1.925,-1.301],[1.952,.873,.039],trim)
  bar([0,1.994,-2.48],[1.978,1.124,.036],clear,[-.908,0,0])
  bar([0,1.484,-2.471],[2.016,.136,.368],trim)
  bar([0,2.315,-2.076],[1.932,.072,.062],rubber)
  for(const k of [-1,1]){
    box([k*.538,1.696,-1.429],[.493,.732,.191],rubber,.068)
    box([k*.538,2.063,-1.433],[.34,.213,.13],rubber,.054)
    rod([k*.939,1.654,-2.926],[k*.898,2.347,-2.046],.067,paint)
    rod([k*.779,1.685,-2.949],[k*.151,1.751,-2.86],.014,rubber,.014,6)
    shell([[-2.626,1.49],[-1.274,1.49],[-1.274,2.322],[-1.996,2.322],[-2.864,1.68]],.022,clear,k*1.022,0)
    shell([[-2.857,1.642],[-1.941,2.356],[-2.107,2.356],[-2.972,1.651]],.166,paint,k*.966,0)
    shell([[-1.358,1.451],[-1.23,1.451],[-1.23,2.38],[-1.358,2.38]],.124,rubber,k*.997,0)
    for(let j=0;j<3;j++){
      const z=-1.24+j*1.408
      const pane=(d:number)=>[[z+d,1.495+d],[z+1.414-d,1.495+d],[z+1.414-d,2.329-d],[z+d,2.329-d]]
      shell(pane(0),.025,rubber,k*1.057,0)
      shell(pane(.038),.019,shade,k*1.071,.009)
    }
    shell([[-1.2,2.38],[2.98,2.38],[2.98,2.405],[-1.2,2.405]],.026,chrome,k*1.063,0)
    bar([k*1.064,1.438,.107],[.017,.026,5.706],rubber)
    for(const z of [-1.298,.162,1.565])bar([k*1.061,.958,z],[.009,1.012,.013],trim)
    for(const z of [-1.524,-1.082]){
      box([k*1.061,1.304,z],[.034,.082,.241],trim,.013)
      bar([k*1.087,1.305,z],[.033,.039,.181],chrome)
    }
    bar([k*1.067,1.162,2.14],[.034,.049,1.75],trim)
    for(const [z,len] of [[-.063,2.95],[-2.805,.526],[2.729,.631]]){
      bar([k*1.062,.69,z],[.037,.18,len],trim)
      bar([k*1.079,.778,z],[.015,.021,len],chrome)
    }
    bar([k*1.051,.382,-.029],[.117,.076,2.861],trim)
    // Door mirror with a narrow repeater and separate silver lens.
    rod([k*1.023,1.537,-2.513],[k*1.25,1.638,-2.584],.047,trim,.038,8)
    box([k*1.266,1.791,-2.57],[.222,.397,.179],trim,.058)
    box([k*1.266,1.793,-2.482],[.188,.336,.02],chrome,.009)
    bar([k*1.373,1.719,-2.581],[.016,.046,.128],k<0?turn:chrome)
  }
  const head=(r:number,h:number,m:T.Material)=>part(new T.SphereGeometry(r,12,8),m,[-.521,h,-1.771])
  box([-.52,1.658,-1.674],[.449,.47,.288],shade,.097)
  head(.13,2.013,skin);head(.131,2.073,trim)
  part(new T.TorusGeometry(.181,.018,5,20),rubber,[-.52,1.622,-2.102],[-.42,0,0])
  for(const k of [-1,1]){
    rod([-.521+k*.182,1.784,-1.748],[-.521+k*.197,1.528,-1.908],.061,shade,.055,8)
    rod([-.521+k*.197,1.528,-1.908],[-.521+k*.163,1.675,-2.12],.049,skin,.038,8)
  }
  // Recessed stamped wheels, centred on the physical contact patches.
  for(const k of [-1,1])for(const z of axles){
    const tyre=[[.237,-.113],[.348,-.116],[.406,-.087],[.406,.087],[.367,.117],[.244,.117]]
    const tread=new T.LatheGeometry(tyre.map(([r,y])=>new T.Vector2(r,y)),28)
    part(tread,rubber,[k*.941,.406,z],[0,0,-k*Math.PI/2])
    rod([k*.837,.406,z],[k*1.063,.406,z],.251,chrome,.249,24)
    rod([k*1.062,.406,z],[k*1.082,.406,z],.092,trim,.079,12)
    for(let i=0;i<9;i++){
      const a=i*Math.PI*2/9
      bar([k*1.064,.406+.177*Math.cos(a),z+.177*Math.sin(a)],[.006,.052,.065],trim,[a,0,0])
    }
  }
  // Split rear doors, recessed windows, wipers, hinges and tail lights.
  for(const k of [-1,1]){
    const rearX=k*.443
    box([rearX,1.869,3.073],[.847,.911,.037],rubber,.018)
    box([rearX,1.87,3.094],[.774,.833,.022],shade,.01)
    bar([rearX,1.565,3.117],[.643,.022,.021],trim,[0,0,k*.148])
    rod([k*.644,1.441,3.13],[k*.39,1.554,3.135],.015,trim,.018,6)
    for(const y of [.743,2.106])bar([k*.915,y,3.086],[.106,.078,.069],chrome)
    bar([k*.867,1.055,3.103],[.016,.75,.014],trim)
    box([k*.954,1.215,3.068],[.17,.838,.072],red,.035)
    box([k*.954,1.462,3.106],[.138,.284,.031],stop,.014)
    for(let j=0;j<3;j++)bar([k*.954,1.368+.078*j,3.123],[.145,.009,.006],red)
    bar([k*.954,1.176,3.112],[.156,.194,.027],k<0?turn:chrome)
    bar([k*.954,1.012,3.112],[.14,.079,.025],chrome)
    bar([k*.792,.548,3.128],[.253,.069,.021],red)
    box([k*.729,1.063,-3.072],[.507,.229,.093],trim,.044)
    bar([k*.72,1.083,-3.121],[.423,.114,.028],white)
    bar([k*.922,1.048,-3.135],[.086,.164,.024],k<0?turn:chrome)
    box([0,.563,k*3.041],[2.093,.326,.152],trim,.058)
    const plateX=k>0?-.419:0,plateY=k>0?.892:.649
    bar([plateX,plateY,k*3.115],[.574,.178,.023],trim)
    bar([plateX,plateY,k*3.131],[.52,.118,.008],white)
    for(let i=-3;i<=3;i++)bar([plateX+i*.06,plateY,k*3.137],[.032,.068,.006],trim)
  }
  bar([0,1.52,3.102],[.016,1.944,.017],trim)
  bar([0,2.414,3.078],[1.73,.014,.025],trim)
  box([0,1.23,3.103],[.606,.156,.064],trim,.031)
  bar([.144,1.239,3.135],[.216,.026,.018],chrome)
  bar([0,2.509,3.067],[.54,.063,.045],stop)
  bar([0,.992,-3.081],[1.01,.421,.064],trim)
  for(let i=0;i<4;i++)bar([0,.91+i*.079,-3.121],[.924,.021,.022],chrome)
  merge()
  root.position.set((t.left+t.right)*.5,0,(t.front+t.rear)*.5)
  return {root,blink(time:number,braking=true){
    turn.color.set(flashing(time)?0xffac14:0x81330c)
    stop.color.set(braking?0xff2e20:0x8e1110)
  }}
}
