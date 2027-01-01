import {covering,advance} from './optimasi.js'
// Cache RAM per akun. Satu listener untuk setiap koleksi dan rentang.
export function session(sdk){
 const cache=new Map()
 function drop(entry){
  if(cache.get(entry.key)!==entry)return
  cache.delete(entry.key)
  clearTimeout(entry.timer)
  entry.stop?.()
  entry.listeners.clear()
 }
 function onSnapshot(collection,next,error,scope,keep=false){
  const key=scope||collection.path
  if(!key)return sdk.onSnapshot(collection,next,error)
  let entry=cache.get(key)
  if(scope&&!entry){
   const match=covering(cache,scope)
   if(match){
    entry=match.source
    const receive=next
    next=s=>{const part=match.select(s);if(part)receive(part)}
   }
  }
  const listener={next,error}
  if(!entry){
   entry={key,listeners:new Set([listener])}
   cache.set(key,entry)
   entry.stop=sdk.onSnapshot(collection,s=>{
    if(entry.listeners.size)advance(entry.last,s)
    entry.last=s
    for(const l of entry.listeners)l.next(s)
   },err=>{
    const listeners=[...entry.listeners]
    drop(entry)
    for(const l of listeners)l.error?.(err)
   })
  }else{
   clearTimeout(entry.timer)
   entry.listeners.add(listener)
   if(entry.last)next(entry.last)
  }
  if(keep)entry.long=true
  return (release=false)=>{
   if(!entry.listeners.delete(listener))return
   if(keep&&release)entry.long=false
   if(entry.listeners.size)return
   if(keep&&release){drop(entry);return}
   entry.idle=Date.now()
   entry.timer=setTimeout(()=>drop(entry),entry.long?900000:/\/(keuangan|hutang)$/.test(key)?300000:90000)
   const unused=[...cache.values()].filter(x=>!x.listeners.size&&!x.long).sort((a,b)=>a.idle-b.idle)
   while(unused.length>10)drop(unused.shift())
  }
 }
 // Hanya langganan koleksi utuh, tidak termasuk hasil kueri terbatas.
 const hasCollection=col=>!!col.path&&cache.has(col.path)
 return {api:{...sdk,onSnapshot,sharedRanges:true,hasCollection},clear(){for(const e of cache.values())drop(e)}}
}
