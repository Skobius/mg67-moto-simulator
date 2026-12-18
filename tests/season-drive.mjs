import assert from 'node:assert/strict'
const id=process.argv[2]
globalThis.location={search:'?route='+id}
const {route,length,sectors,frame}=await import('../src/route.ts')
const {selected}=await import('../src/routes.ts')
const {Ride}=await import('../src/ride.ts')
const {models,recordKey}=await import('../src/models.ts')
const {driver}=await import('./driver.mjs')
assert.equal(selected.id,id)
assert.equal(length,{alpine:8400,autumn:6720,north:7488}[id])
assert.equal(sectors.length,6)
for(let i=1;i<=length;i++){
  const p=frame(i-1),q=frame(i)
  assert.ok(Math.abs(Math.hypot(p.x-q.x,p.z-q.z)-1)<1e-6&&p.z>q.z&&Math.abs(q.grade)<.24)
}
for(const model of Object.keys(models)){
  assert.ok(recordKey(model).includes(id+'-'+length))
  for(const mode of ['Time Attack','Free Ride']){
    const ride=new Ride(route,model,mode)
    for(let i=0;i<580*120&&ride.phase!=='finished';){
      const keys=driver(ride.s,ride.offset,ride.bike.speed,ride.heading,ride.bike.lean)
      for(let j=0;j<7&&ride.phase!=='finished';j++,i++)ride.step(keys,1/120)
    }
    console.log(id,model,mode,ride.s,ride.penalty,ride.collisions)
    assert.equal(ride.s,length)
    assert.equal(ride.phase,'finished')
    assert.ok(ride.traffic.cars.length>1)
    if(mode==='Free Ride')assert.equal(ride.penalty,0)
  }
}
console.log('PASS')
