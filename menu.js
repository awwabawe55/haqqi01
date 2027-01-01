export function arrange(defaults,saved){
 const map=new Map(defaults.map(x=>[x.key,x]))
 const result=[]
 if(Array.isArray(saved))for(const x of saved){
  const item=map.get(x?.key==='note'&&map.has('ide')?'ide':x?.key)
  if(!item)continue
  const title=typeof x.title==='string'?x.title.trim().slice(0,40):''
  result.push({...item,title:item.key==='ide'&&title==='Note'?item.title:(title||item.title)})
  map.delete(item.key)
 }
 return result.concat([...map.values()].map(x=>({...x})))
}
export function bindMenus(pages,names,containers,onTitle){
 const defaults=pages.map((key,i)=>({key,title:names[i]}))
 const groups=containers.map(parent=>({parent,buttons:[...parent.children]}))
 let last=''
 function apply(saved){
  const items=arrange(defaults,saved),stamp=JSON.stringify(items)
  if(last===stamp)return
  last=stamp
  for(const {key,title} of items){
   const i=pages.indexOf(key)
   names[i]=title
   for(const {parent,buttons} of groups){
    const b=buttons[i]
    b.lastChild.textContent=title
    b.title=title;b.setAttribute('aria-label',title)
    parent.append(b)
   }
  }
  onTitle()
 }
 function listen(user,F,db,show=()=>{}){
  if(!user){clearMenuCache();apply(null);show();return}
  // Hanya baca setelah pemeriksaan pemilik. Nama dirender sebagai teks.
  let cached,active=true,timer
  try{
   const saved=JSON.parse(localStorage.getItem(menuKey()))
   if(saved?.uid===user.uid&&Array.isArray(saved.items))cached=saved.items
   else if(saved)clearMenuCache()
  }catch{}
  function finish(){clearTimeout(timer);show()}
  apply(cached)
  if(cached)finish()
  else timer=setTimeout(finish,2000)
  const stop=F.onSnapshot(F.collection(db,'users',user.uid,'preferensi'),snap=>{
   if(!active)return
   const doc=snap.docs.find(x=>x.id==='utama')
   if(!doc&&snap.metadata?.fromCache)return
   const before=last
   apply(doc?.data().menuUtama)
   if(!cached||last!==before){
    cached=JSON.parse(last)
    try{localStorage.setItem(menuKey(),JSON.stringify({uid:user.uid,items:cached}))}catch{}
   }
   finish()
  },err=>{
   if(!active)return
   if(err?.code==='permission-denied'){clearMenuCache();apply(null)}
   finish()
  })
  return ()=>{active=false;clearTimeout(timer);stop()}
 }
 return {defaults,listen}
}
const menuKey=()=>'haqqi-menu-v1:'+new URL('./',location.href).pathname
export function clearMenuCache(){
 try{localStorage.removeItem(menuKey())}catch{}
}
