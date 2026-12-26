// Berbagi langganan hanya di sesi akun yang sama.
export function session(sdk){
 const cache=new Map()
 function drop(entry){
  clearTimeout(entry.timer)
  entry.stop()
  entry.listeners.clear()
  cache.delete(entry.path)
 }
 function onSnapshot(collection,next,error){
  const path=collection.path
  let entry=cache.get(path)
  if(!entry){
   entry={path,listeners:new Set()}
   cache.set(path,entry)
   entry.stop=sdk.onSnapshot(collection,s=>{
    entry.last=s
    for(const l of entry.listeners)l.next(s)
   },err=>{
    const listeners=[...entry.listeners]
    drop(entry)
    for(const l of listeners)l.error(err)
   })
  }
  clearTimeout(entry.timer)
  const l={next,error}
  entry.listeners.add(l)
  if(entry.last)next(entry.last)
  return ()=>{
   if(entry.listeners.delete(l)&&!entry.listeners.size)
    entry.timer=setTimeout(()=>drop(entry),30000)
  }
 }
 return {api:{...sdk,onSnapshot},clear(){for(const e of cache.values())drop(e)}}
}
