// Executed inside the disposable instrumented page by Playwright.
export async function sample({pos,inside,count}){
  const b=window.bench,{renderer,ride}=b
  const gl=renderer.getContext(),ext=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const frames=[],gpu=[],pending=[]
  const wait=()=>new Promise(requestAnimationFrame)
  b.reset(pos,inside)
  await wait()
  let previous=await wait()
  for(let i=0;i<count;i++){
    const q=ext?gl.createQuery():null
    if(q)gl.beginQuery(ext.TIME_ELAPSED_EXT,q)
    b.step()
    if(q){gl.endQuery(ext.TIME_ELAPSED_EXT);pending.push(q)}
    const {calls,triangles}=renderer.info.render
    const a=b.stamp
    if(a.length!==6)throw Error('Missing measurements')
    const now=await wait()
    frames.push([now-previous,a[5]-a[0],a[1]-a[0],a[2]-a[1],a[3]-a[2],a[5]-a[4],calls,triangles])
    previous=now
    if(q){
      if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
        for(const item of pending)gl.deleteQuery(item)
        pending.length=0
      }
      while(pending.length&&gl.getQueryParameter(pending[0],gl.QUERY_RESULT_AVAILABLE)){
        const item=pending.shift()
        gpu.push(gl.getQueryParameter(item,gl.QUERY_RESULT)/1e6)
        gl.deleteQuery(item)
      }
    }
  }
  for(const item of pending)gl.deleteQuery(item)
  return {frames,gpu,s:ride.s,lean:ride.bike.lean,penalty:ride.penalty,heap:performance.memory?.usedJSHeapSize}
}
