import * as T from 'three'
export type XYZ=[number,number,number]
export function random(seed:number) {
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
const rng=random(123)
const values=Float32Array.from({length:65536},rng)
export function noise(x:number,y:number){
  const u=Math.floor(x),v=Math.floor(y)
  let a=x-u,b=y-v
  a*=a*(3-2*a);b*=b*(3-2*b)
  const i=u&255,j=(u+1)&255,k=(v&255)*256,l=((v+1)&255)*256
  return (values[k+i]*(1-a)+values[k+j]*a)*(1-b)+(values[l+i]*(1-a)+values[l+j]*a)*b
}
export function canvasMap(w:number,h:number,paint:(c:CanvasRenderingContext2D)=>void){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  paint(canvas.getContext('2d')!)
  const map=new T.CanvasTexture(canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=8
  map.colorSpace=T.SRGBColorSpace
  return map
}
export function grain(kind:'stone'|'turf'|'road'){
  const rnd=random(124),n=1024
  return canvasMap(n,n,c=>{
    const im=c.createImageData(n,n)
    for(let i=0;i<n*n;i++){
      const x=i%n,y=i>>10,u=x/n,v=y/n
      const f=noise(u*256,v*256),g=noise(u*64,v*64),h=noise(u*32,v*32)
      const grit=(rnd()+rnd()-1),large=noise(u*8,v*8)
      let val
      if(kind==='road'){
        const track=Math.cos(u*Math.PI*8)
        const wear=noise(u*64,v*4)*7+noise(u*128,v*8)*5
        val=91+grit*78+(g-.5)*14+(f-.5)*34+(large-.5)*16+track*7+wear
        val+=Math.min(1,Math.abs(u-.5)**8*380)*14
        if(rnd()<.035) val+=rnd()*62
      }else if(kind==='stone'){
        val=62+large*62+g*56+f*52+h*25+grit*63
        val*=.63+.59*noise(u*8+g*.9,v*34+f*.42)
        val+=29*(noise(u*16,v*96+large*5+g)-.5)
        if(Math.abs(noise(u*7+f*.14,v*13+large)-.45)<.014)val*=.64
      }else val=125+f*72+g*33+large*24+grit*65
      im.data.set([val,val*.977,val*.95,255],i*4)
    }
    c.putImageData(im,0,0)
    if(kind==='road'){
      for(let j=0;j<21;j++){
        c.beginPath()
        let x=rnd()*n,y=rnd()*n
        c.moveTo(x,y)
        const a=rnd()*6.28
        for(let i=0;i<30;i++){
          x+=Math.cos(a)*4+rnd()*9-4.5;y+=Math.sin(a)*4+rnd()*10-5
          c.lineTo(x,y)
        }
        c.strokeStyle='rgba(25,19,18,.38)';c.lineWidth=.5+rnd()*1.7;c.stroke()
      }
    }
  })
}
export class Surface {
  pos:number[]=[];uv:number[]=[];idx:number[]=[];colors:number[]=[]
  vertex(p:XYZ,u:number,v:number,color?:T.Color){
    this.pos.push(...p);this.uv.push(u,v)
    if(color)this.colors.push(color.r,color.g,color.b)
  }
  grid(columns:number){
    for(let a=0;a<this.pos.length/3-columns;a++){
      if(a%columns===columns-1)continue
      this.idx.push(a,a+1,a+columns,a+1,a+columns+1,a+columns)
    }
    const geo=new T.BufferGeometry()
    geo.setIndex(this.idx)
    geo.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    if(this.colors.length)geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    geo.computeVertexNormals()
    return geo
  }
}
