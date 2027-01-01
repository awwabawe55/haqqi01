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
 // Langganan XP terbaru mencakup semua tanggal sejak batas awal.
 let source=cache.get(path),recent
 const marker=path+'#xp:'

 for(const [key,entry] of cache){
  if(key.startsWith(marker)){
   const start=key.slice(marker.length)
   if(/^\d{4}-\d{2}-\d{2}$/.test(start)&&start<=lo&&(!recent||start>recent.start))recent={entry,start}
   continue
  }
  if(!key.startsWith(path+'@')||key.startsWith(path+'@!'))continue
  const [a,b]=bounds(key.slice(i+1))
  if(a<=lo&&b>=hi){source=entry;break}
 }
 if(!source)source=recent?.entry
 if(!source)return
 const tasks=path.endsWith('/kegiatan')||path.endsWith('/keuangan')
 const inRange=date=>date>=lo&&date<=hi
 const day=doc=>tasks?doc.get('date'):doc.id
 let visible
 return {source,select(snapshot){
  // Periksa juga ID lama ketika transaksi dipindahkan keluar dari periode.
  if(visible&&typeof snapshot.docChanges==='function'){
   const changes=snapshot.docChanges()
   if(!changes.some(({doc})=>visible.has(doc.id)||inRange(day(doc))))return null
  }
  const rows=[]
  for(const doc of snapshot.docs){
   const date=day(doc)
   if(inRange(date))rows.push({doc,date})
  }
  if(tasks)rows.sort((a,b)=>a.date.localeCompare(b.date))
  visible=new Set(rows.map(r=>r.doc.id))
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
