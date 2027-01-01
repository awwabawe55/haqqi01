// Gunakan langganan aktif yang mencakup seluruh periode yang diminta.
function bounds(period){
 if(period.includes('|'))return period.split('|')
 if(period.length===4)return [period+'-01-01',period+'-12-31']
 const [year,month]=period.split('-').map(Number)
 return [period+'-01',period+'-'+new Date(Date.UTC(year,month,0)).getUTCDate()]
}
export function covering(cache,scope){
 const i=scope.lastIndexOf('@')
 const path=scope.slice(0,i),period=scope.slice(i+1)
 if(i<1||!/^\d{4}(-\d\d)?$|^\d{4}-\d\d-\d\d\|\d{4}-\d\d-\d\d$/.test(period))return
 const [lo,hi]=bounds(period)
 let source=cache.get(path)
 for(const [key,entry] of cache){
  if(!key.startsWith(path+'@')||key.startsWith(path+'@!'))continue
  const [a,b]=bounds(key.slice(i+1))
  if(a<=lo&&b>=hi){source=entry;break}
 }
 if(!source)return
 const tasks=path.endsWith('/kegiatan')||path.endsWith('/keuangan')
 return {source,select(snapshot){
  const rows=[]
  for(const doc of snapshot.docs){
   const date=tasks?doc.get('date'):doc.id
   if(date>=lo&&date<=hi)rows.push({doc,date})
  }
  if(tasks)rows.sort((a,b)=>a.date.localeCompare(b.date))
  return {docs:rows.map(r=>r.doc)}
 }}
}

// Satu hasil XP per snapshot. Jangan menyimpan rantai snapshot lama.
const rows=new WeakMap()
export function advance(prev,next){
 const prior=rows.get(prev)
 if(!prior||typeof next.docChanges!=='function')return
 const changes=next.docChanges()
 if(changes.length>32)return
 const copy=prior.list.slice()
 for(const {doc,oldIndex,newIndex} of changes){
  if(oldIndex>=0)copy.splice(oldIndex,1)
  if(newIndex>=0)copy.splice(newIndex,0,prior.read(doc))
 }
 rows.set(next,{list:copy,read:prior.read})
}
export function project(snapshot,read){
 if(!rows.has(snapshot))rows.set(snapshot,{list:snapshot.docs.map(read),read})
 return rows.get(snapshot).list
}
