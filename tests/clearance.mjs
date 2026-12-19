// Runs in the inspection server only, before frustum culling or LOD.
// Project transformed vertices to the closest 1 m road segment. A grid
// eliminates remote rocks and reduces the number of distance checks.
export function clearance(THREE,frame,edge,length,groups,types){
  const cells=new Map(),a=new THREE.Vector3(),matrix=new THREE.Matrix4()
  const cell=(x,z)=>Math.floor(x/12)+Math.floor(z/12)*10000
  for(let i=0;i<length;i++){
    const p=frame(i),q=frame(i+1)
    for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++){
      const id=cell(p.x,p.z)+x+z*10000
      if(!cells.has(id))cells.set(id,[])
      cells.get(id).push({i,p,dx:q.x-p.x,dz:q.z-p.z})
    }
  }
  const minima={},counts={},hits=[]
  for(const {g} of groups)g.traverse(mesh=>{
    if(!mesh.isInstancedMesh)return
    const name=Object.keys(types).find(key=>types[key].some(([geo,mat])=>geo===mesh.geometry&&mat===mesh.material))
    if(!name)return
    const geo=mesh.geometry,attr=geo.attributes.position
    if(!geo.boundingSphere)geo.computeBoundingSphere()
    const sphere=new THREE.Sphere()
    counts[name]=(counts[name]||0)+mesh.count
    for(let j=0;j<mesh.count;j++){
      mesh.getMatrixAt(j,matrix)
      sphere.copy(geo.boundingSphere).applyMatrix4(matrix)
      const {x,y,z}=sphere.center,r=sphere.radius
      if(r<6&&!cells.get(cell(x,z))?.some(({p})=>Math.abs(p.y-y)<r+6&&Math.hypot(p.x-x,p.z-z)<r+7))continue
      for(let k=0;k<attr.count;k++){
        a.fromBufferAttribute(attr,k).applyMatrix4(matrix)
        const rows=cells.get(cell(a.x,a.z))
        if(!rows)continue
        for(const {i,p,dx,dz} of rows){
          if(Math.abs(a.z-p.z)>7||a.y>p.y+4.5||a.y<p.y-.4)continue
          const t=Math.max(0,Math.min(1,(a.x-p.x)*dx+(a.z-p.z)*dz))
          const d=(a.x-p.x-t*dx)**2+(a.z-p.z-t*dz)**2
          if(d<(minima[name]?.d??49))minima[name]={d,i}
          if(d<edge*edge&&hits.length<5)hits.push({name,i,d})
        }
      }
    }
  })
  for(const m of Object.values(minima))m.d=Math.sqrt(m.d)
  return {counts,minima,hits}
}
