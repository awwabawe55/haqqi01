// Riwayat per sesi, tanpa koleksi baru. Simpan hanya dokumen yang disentuh.
const enabled=new Set(['ngaji','kegiatan','keuangan','ide','jurnal','agenda','target','motor'])
const plain=x=>x!==null&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype
function merge(a,b){
 if(!plain(b)||!Object.keys(b).length)return b
 return Object.fromEntries([...Object.entries(a||{}),...Object.entries(b).map(([k,v])=>[k,merge(a?.[k],v)])])
}
function same(a,b){
 if(Object.is(a,b))return true
 if(a?.isEqual)return a.isEqual(b)
 if(!(plain(a)&&plain(b)||Array.isArray(a)&&Array.isArray(b)))return false
 const keys=Object.keys(a)
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]))
}
export function historySession(){
 const histories=new Map()
 return (ctx,key)=>{
  if(!enabled.has(key))return
  const {F,db,el}=ctx
  if(!histories.has(key))histories.set(key,{undo:[],redo:[],waiting:0})
  const h=histories.get(key),sources=new Set()
  let editor
  const tools=document.createElement('div')
  tools.id='hqHistory'
  function icon(title,redo){
   const b=document.createElement('button')
   b.type='button';b.title=title;b.setAttribute('aria-label',title)
   b.innerHTML='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path '+(redo?'transform="translate(24 0) scale(-1 1)"':'')+' d="M7 4 2 9l5 5M3 9h12a5 5 0 0 1 0 10H8"/></svg>'
   b.onclick=()=>apply(redo)
   tools.append(b)
   return b
  }
  const undo=icon('Urungkan (Undo)',false),redo=icon('Ulangi (Redo)',true)
  el('panel').prepend(tools)
  function allowed(stack){
   const action=stack.at(-1),path=editor?.path()
   return action&&!h.busy&&!h.waiting&&!editor?.blocked()&&(!path||action.some(c=>c.ref.path===path))
  }
  function paint(){
   undo.disabled=!allowed(h.undo);redo.disabled=!allowed(h.redo)
  }
  h.paint=paint;paint()
  ctx.historyUI={connect(api){editor=api;paint()},paint}
  function previous(ref){
   for(const s of sources){
    if(s.path!==ref.parent.path||!s.snapshot)continue
    const doc=s.snapshot.docs.find(d=>d.id===ref.id)
    if(doc)return doc.data()
   }
   return null
  }
  function change(type,ref,data,options,before=previous(ref)){
   const after=type==='delete'?null:type==='update'?{...before,...data}:options?.merge?merge(before,data):data
   return {ref,before,after}
  }
  async function track(run,changes){
   if(h.busy)throw Error('Tunggu proses urungkan selesai.')
   h.waiting++;h.paint?.()
   try{
    const result=await run()
    const action=changes.filter(c=>!same(c.before,c.after))
    if(action.length){
     h.redo.length=0
     h.undo.push(action)
     if(h.undo.length>10)h.undo.shift()
    }
    return result
   }finally{h.waiting--;h.paint?.()}
  }
  function adapter(raw,changes){
   const reads=new Map(),wrapper={}
   wrapper.get=async ref=>{
    const snap=await raw.get(ref)
    reads.set(ref.path,snap.data()??null)
    return snap
   }
   for(const op of ['set','delete','update'])wrapper[op]=(...args)=>{
    const [ref,v,opts]=args
    changes.push(change(op,ref,v,opts,reads.get(ref.path)))
    raw[op](...args)
    return wrapper
   }
   return wrapper
  }
  const api={...F,
   onSnapshot(q,next,...rest){
    const source={path:q.path||rest[1]?.split('@')[0]}
    sources.add(source)
    const stop=F.onSnapshot(q,s=>{source.snapshot=s;next(s)},...rest)
    return release=>{sources.delete(source);stop(release)}
   },
   runTransaction(db,fn,...args){
    const changes=[]
    return track(()=>F.runTransaction(db,t=>{
     changes.length=0
     return fn(adapter(t,changes))
    },...args),changes)
   },
   writeBatch(db){
    const changes=[],raw=F.writeBatch(db),batch=adapter(raw,changes)
    batch.commit=()=>track(()=>raw.commit(),changes)
    return batch
   }
  }
  for(const op of ['set','update','delete'])api[op+'Doc']=(...args)=>{
   const [ref,v,opts]=args
   return track(()=>F[op+'Doc'](...args),[change(op,ref,v,opts)])
  }
  ctx.F=api
  async function apply(forward){
   const stack=forward?h.redo:h.undo,to=forward?h.undo:h.redo
   if(!ctx.active()||!allowed(stack)||document.querySelector('dialog[open]'))return
   const action=stack.at(-1),from=forward?'before':'after',dest=forward?'after':'before'
   const item=action.at(-1),v=item[dest]||item[from]
   if(key==='keuangan'||action.some(c=>c[dest]===null)){
    const name=[v.name||v.title||v.category,v.date,v.amount&&'Rp'+v.amount.toLocaleString('id-ID')].filter(Boolean).join(' · ')
    if(!confirm((forward?'Ulangi':'Urungkan')+' perubahan '+(name||'terakhir')+'?'+(action.some(c=>c[dest]===null)?' Data ini akan dihapus.':'')))return
   }
   h.busy=true;paint();editor?.lock(true)
   try{
    await F.runTransaction(db,async t=>{
     const docs=await Promise.all(action.map(c=>t.get(c.ref)))
     if(!docs.every((d,i)=>same(d.data()??null,action[i][from])))throw Error('Data telah berubah. Perubahan terbaru tetap dipertahankan.')
     action.forEach(c=>c[dest]===null?t.delete(c.ref):t.set(c.ref,c[dest]))
    })
    to.push(stack.pop())
    if(ctx.active())editor?.restore(item[dest])
   }catch(e){alert('Tidak dapat memproses riwayat. '+e.message)}
   finally{h.busy=false;editor?.lock(false);h.paint?.()}
  }
  return ()=>{tools.remove();if(h.paint===paint)h.paint=null}
 }
}
