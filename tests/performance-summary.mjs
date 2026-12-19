import {readFileSync} from 'node:fs'
const sum=a=>a.reduce((s,n)=>s+n,0),mean=a=>sum(a)/a.length
const fixed=n=>+n.toFixed(2)
function quantile(a,p){return [...a].sort((a,b)=>a-b)[Math.ceil(a.length*p)-1]}
const labels=process.argv.slice(2)
const nature=labels.every(arg=>arg.startsWith('nature-'))
const paired=labels.every(arg=>arg.startsWith('nature-pair-'))
for(const id of (paired?['alpine','forest','lake']:nature?['alpine']:['alpine','autumn','north'])){
  let reference
  for(const name of process.argv.slice(2)){
    const row=JSON.parse(readFileSync('.temp/performance-'+name+'/'+id+'.json','utf8'))
    const runs=row.runs.slice(1).filter(run=>run.frames.length===180)
    if(!reference)reference=runs[0]
    for(const run of runs){
      for(const field of ['s','lean','penalty'])if(reference[field]!==run[field])throw Error('Different end state '+field)
    }
    const frames=runs.flatMap(r=>r.frames),gpu=runs.flatMap(r=>r.gpu),dt=frames.map(f=>f[0])
    const average=i=>fixed(mean(frames.map(f=>f[i])))
    console.log(id,name,JSON.stringify({fps:fixed(1000/mean(dt)),mean:fixed(mean(dt)),p:[.5,.95,.99].map(p=>fixed(quantile(dt,p))),over:[33.4,50].map(n=>dt.filter(t=>t>n).length),cpu:average(1),gpu:gpu.length?fixed(quantile(gpu,.5)):null,calls:average(6),tris:average(7),ms:runs.map(r=>fixed(mean(r.frames.map(f=>f[0])))),heap:fixed(mean(runs.map(r=>r.heap))/1048576),max:fixed(Math.max(...dt)),v:row.profile.memory}))
  }
}
