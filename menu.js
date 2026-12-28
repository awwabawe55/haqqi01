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
 function listen(user,F,db){
  apply(null)
  if(!user)return
  return F.onSnapshot(F.collection(db,'users',user.uid,'preferensi'),snap=>{
   apply(snap.docs.find(x=>x.id==='utama')?.data().menuUtama)
  },()=>apply(null))
 }
 return {defaults,listen}
}
