// Offline conversion of USGS NED via Mapzen Terrarium (see ASSETS.md).
// Inputs: 16 unmodified PNG tiles named x-y.png. No network during baking.
import {execFileSync} from 'node:child_process'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
const dir=process.argv[2]
if(!dir)throw Error('Provide the folder with the 16 source elevation tiles')
const terrain=new Uint16Array(1024*1024)
for(let i=0;i<4;i++)for(let j=0;j<4;j++){
  const tile=execFileSync('ffmpeg',['-v','error','-i',join(dir,(669+i)+'-'+(1412+j)+'.png'),'-pix_fmt','rgb24','-f','rawvideo','-'])
  for(let k=0;k<65536;k++)terrain[i*256+k%256+1024*(j*256+(k>>8))]=tile.readUInt16BE(k*3)-32768
}
const w=2048,h=160
const raw=Buffer.alloc(w*h*2*3)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const ss=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
function noise(x,y){
  const a=Math.floor(x),b=Math.floor(y),u=ss(x-a),v=ss(y-b)
  const h=(i,j)=>{
    let m=Math.imul(i,127713)+Math.imul(j,8713387)
    m=Math.imul(m^m>>>15,0x21f0aaad)
    return ((m^m>>>16)>>>0)/4294967296
  }
  return (h(a,b)*(1-u)+h(a+1,b)*u)*(1-v)+(h(a,b+1)*(1-u)+h(a+1,b+1)*u)*v
}
for(const near of [0,1]){
  const grid=new Float32Array(w*h)
  const get=(x,y)=>grid[(x+w)%w+w*clamp(y,0,h-1)]
  for(let i=0;i<w;i++){
    const a=2*Math.PI*i/w
    // Put the low pass below the afternoon sun, blend the back seam.
    const u=(i+(near?151:402)+Math.round(147*Math.sin(a)))%w,x=u%1024
    for(let j=0;j<h;j++){
      const row=(u<1024?near?362:910:near?805:610)-j
      const t=ss((x-960)/64)
      const sample=(x,z)=>terrain[clamp(x,0,1023)+1024*z]
      const z=sample(x,row)*(1-t)+sample(0,(u<1024?near?805:610:near?362:910)-j)*t
      const pass=Math.exp(-((2*Math.sin((a-.398)/2))**2)/.048)
      const axis=1000+Math.cos(a)*317,jitter=1000+Math.sin(a)*317
      const fold=noise(axis/13,jitter/13+j/52)
      const spine=ss((j+23*fold-7)/82)*(1-ss((j-121)/38))
      const height=near?(z-985)*.267+89*Math.sin(8*a)+38*Math.cos(13*a):
        (z-1250)*.988+103*Math.sin(9*a)+62*Math.cos(14*a)
      const k=(i<1920?i:i-w)+38*fold+j*.32
      let cut=0
      for(let f=1;f<=16;f*=2){
        const n=noise(k*f/17,j*f/31)
        cut+=(.47-Math.abs(2*n-1))/f
      }
      const seam=ss(Math.abs(i-1920)/48)
      const relief=Math.max(near?61:341,height)+(fold-.5)*(near?91:204)+seam*cut*(near?58:165)
      grid[i+j*w]=relief*(1-pass*.48)*spine-(near?250:380)*(1-spine)
    }
  }
  // Reduce isolated narrow spires without flattening the cirques.
  for(let j=0;j<h;j++){
    const smoothed=new Float32Array(w)
    for(let i=0;i<w;i++)smoothed[i]=.46*get(i,j)+.12*(get(i-2,j)+get(i+2,j))+
      .09*(get(i-4,j)+get(i+4,j))+.06*(get(i-8,j)+get(i+8,j))
    grid.set(smoothed,j*w)
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const p=(j+h*near)*w+i
    const scale=near?1.9:1
    raw[p*3]=clamp(Math.round((get(i,j)+720)/12),0,255)
    raw[p*3+1]=clamp(Math.round(128+(get(i-1,j)-get(i+1,j))*scale*1.35),0,255)
    raw[p*3+2]=clamp(Math.round(128+(get(i,j-1)-get(i,j+1))*scale*1.35),0,255)
  }
}
mkdirSync('public/nature',{recursive:true})
execFileSync('ffmpeg',['-v','error','-y','-f','rawvideo','-pixel_format','rgb24','-video_size',w+'x'+(h*2),'-i','-','-frames:v','1','public/nature/relief.png'],{input:raw})
