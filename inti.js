export function add(p,tag,text='',cls=''){
 const e=document.createElement(tag);e.className=cls;e.textContent=text;p.append(e);return e
}
export function btn(p,label,fn,cls=''){
 const b=add(p,'button',label,cls);b.type='button';b.onclick=fn;return b
}
export const row=p=>add(p,'div','','hrow')
export function box(p,title){
 const b=add(p,'div','','hbox');if(title)add(b,'h3',title);return b
}
export function metrics(p,items){
 const block=add(p,'div','','metrics')
 for(const [name,val] of items){const b=add(block,'div');add(b,'small',name);add(b,'b',val)}
}
export function table(p,heads,rows){
 const t=add(add(p,'div','','hscroll'),'table')
 const h=add(t,'tr');heads.forEach(v=>add(h,'th',v))
 for(const r of rows){const tr=add(t,'tr');r.forEach(v=>add(tr,'td',v))}
}
const writes=new WeakMap()
let pending=0
function syncing(delta){
 pending+=delta
 const label=document.getElementById('sync')
 if(label)label.textContent=pending&&!document.getElementById('hybrid')?'Menyinkronkan '+pending+' perubahan… Jangan tutup tab.':''
}
export function form(title,fields,submit,setup){
 const dlg=add(document.body,'dialog','','hdialog'),f=add(dlg,'form'),inputs={}
 add(f,'h2',title)
 for(const [key,name,type='text',val='',min,max] of fields){
  const lab=add(f,'label',name.replace(/^\?/,'')),choices=Array.isArray(type)
  const i=inputs[key]=add(lab,choices?'select':type==='textarea'?'textarea':'input')
  if(choices)type.forEach(v=>add(i,'option',v.name??v).value=v.key??v)
  else if(type!=='textarea')i.type=type
  i.value=val;i.required=!name.startsWith('?')
  if(min!=null)i.min=min
  if(max!=null)i.max=max
  if(type==='number'){i.inputMode='numeric';i.step=1;if(max==null)i.max=999999999999}
  if(type==='text'||type==='textarea')i.maxLength=type==='text'?150:5000
 }
 const error=add(f,'p','','danger'),actions=row(f)
 btn(actions,'Batal',()=>dlg.close())
 const save=add(actions,'button','Simpan','primary');save.type='submit'
 f.onsubmit=async e=>{
  e.preventDefault();const obj={}
  for(const [k,v] of Object.entries(inputs)){
   if(v.required&&!v.value.trim()){error.textContent='Lengkapi isian wajib.';return}
   obj[k]=v.type==='number'?Number(v.value):v.value.trim()
  }
  save.disabled=true;error.textContent='Menyimpan…'
  try{const write=submit(obj)
   const valid=writes.get(write)
   if(!valid){await write;dlg.close();return}
   syncing(1)
   dlg.onclose=null
   dlg.close()
   dlg.remove()
   try{await write}
   catch(err){
    if(!valid()||document.querySelector('dialog[open]')){
     alert('Perubahan gagal disimpan. '+err.message);return
    }
    document.body.append(dlg)
    dlg.onclose=()=>dlg.remove()
    dlg.showModal()
    throw err
   }finally{syncing(-1)}
  }catch(err){error.textContent=err.message;save.disabled=false}
 }
 setup?.(inputs);dlg.onclose=()=>dlg.remove();dlg.showModal()
}
export const id=()=>crypto.randomUUID()
let money,dayLabel
export const rp=n=>'Rp'+(typeof n==='number'?(money??=new Intl.NumberFormat('id-ID')).format(n):n.toLocaleString('id-ID'))
export const sum=(a,fn)=>a.reduce((s,x)=>s+fn(x),0)
export const fmt=d=>(dayLabel??=new Intl.DateTimeFormat('id-ID',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Jakarta'})).format(new Date(d+'T12:00Z'))
export function pick(p,type,value,fn,max){
 const i=add(p,'input');i.type=type;i.value=value;i.setAttribute('aria-label','Pilih periode')
 if(max)i.max=max
 i.onchange=()=>{if(i.value&&i.validity.valid)fn(i.value);else i.value=value}
 return i
}
// Baris tampilan terpisah dari proyeksi XP. Snapshot tetap menjadi pemilik cache.
const decoded=new WeakMap()
function unpack(s){
 if(!decoded.has(s))decoded.set(s,s.docs.map(d=>({...d.data(),id:d.id})))
 return decoded.get(s)
}
export function mount(ctx,keys,draw){
 const {F,db,user,el,msg,date,active}=ctx
 const data={},root=el('list'),state={date:date(),month:date().slice(0,7),year:date().slice(0,4)}
 const col=k=>F.collection(db,'users',user.uid,k)
 const ref=(k,key)=>F.doc(col(k),key)
 const save=(k,key,v,merge=false)=>{const write=F.setDoc(ref(k,key),v,{merge});writes.set(write,active);return write}
 const remove=(k,key)=>F.deleteDoc(ref(k,key))
 const safe=fn=>Promise.resolve().then(fn).catch(e=>alert('Gagal menyimpan. '+e.message))
 const del=(p,k,key,label='Hapus data ini?')=>btn(p,'Hapus',()=>{if(confirm(label))safe(()=>remove(k,key))},'danger')
 const subscriptions=new Map()
 const monthly=['kegiatan','ibadah','checklist'].find(k=>keys.includes(k))
 function range(k,prefix){
  const field=k==='kegiatan'||k==='keuangan'?'date':F.documentId()
  if(prefix.includes('|')){
   const [lo,hi]=prefix.split('|')
   return F.query(col(k),F.where(field,'>=',lo),F.where(field,'<=',hi))
  }
  return F.query(col(k),F.where(field,'>=',prefix+(prefix.length===4?'-01-01':'-01')),F.where(field,'<=',prefix+(prefix.length===4?'-12-31':'-'+new Date(Date.UTC(+prefix.slice(0,4),+prefix.slice(5),0)).getUTCDate())))
 }
 function period(k){
  if(ctx.fullHistory||!F.query)return ''
  if(ctx.windowKey&&k===keys[0])return ctx.windowKey(state)
  if(k==='jurnal')return state.date.slice(0,7)
  if(k==='checklist'&&state.mode==='Harian'&&!state.yearOpen)return state.date+'|'+state.date
  if(k==='kegiatan'&&keys[0]===k&&!state.yearOpen&&(!state.mode||state.mode==='Harian'))return state.date+'|'+state.date
  if(k!==monthly)return ''
  if(state.mode==='Mingguan'){
   const ds=week(state.date),y=state.date.slice(0,4)
   if(!state.yearOpen)return ds[0]+'|'+ds[6]
   return [ds[0],y+'-01-01'].sort()[0]+'|'+[ds[6],y+'-12-31'].sort()[1]
  }
  return state.date.slice(0,state.yearOpen?4:7)
 }

 async function yearData(k,y){
  if(!F.query)return data[k]
  const snap=await F.getDocsFromServer(range(k,y))
  return unpack(snap)
 }
 function listen(k){
  const old=subscriptions.get(k)
  if(ctx.skipSource?.(k,state)){
   old?.stop()
   subscriptions.delete(k)
   if(old||!data[k])data[k]=[]
   return
  }
  if(ctx.xpRows&&k!=='preferensi'){
   if(!data.preferensi)return
   const off=data.preferensi.find(p=>p.id==='utama')?.xpOff||[]
   if(off.includes(k==='notes'?'note':k.replace(/Item$/,''))){
    old?.stop(true)
    subscriptions.delete(k)
    data[k]??=[]
    if(old)data[k]=[]
    return
   }
  }
  const split=ctx.splitXP&&F.listenXP&&ctx.splitXP.has(k)
  const prefix=split?date()+'#'+(state.xpRefresh||0):period(k)
  if(old?.prefix===prefix)return
  old?.stop()
  delete data[k]
  const sub={prefix}
  subscriptions.set(k,sub)
  const custom=prefix&&ctx.windowListen&&k===keys[0]
  const query=prefix&&!split&&!custom?range(k,prefix):col(k)
  const callbacks=[s=>{
   if(!active()||subscriptions.get(k)!==sub)return
   data[k]=split?s:ctx.xpRows?ctx.xpRows(s,k):[...unpack(s)]
   if(ctx.xpRows&&k==='preferensi')for(const key of keys)if(key!==k)listen(key)
   if(keys.every(k=>data[k])&&!state.queued){
    state.queued=true
    queueMicrotask(()=>{state.queued=false;if(active())redraw()})
   }
  },e=>{
   if(active()&&subscriptions.get(k)===sub){
    msg('Gagal membaca '+k+' · '+e.message)
    subscriptions.delete(k)
    sub.stop?.(true)
    root.replaceChildren()
    btn(root,'Coba lagi',redraw)
   }
  }]
  if(custom){
   sub.stop=ctx.windowListen(F,query,prefix,...callbacks)
   return
  }
  if(split){
   sub.stop=ctx.xpSubscribe(ctx,k,query,state,...callbacks)
   return
  }
  const subset=ctx.xpQuery?.(F,k,query)
  if(F.sharedRanges){
   if(prefix)callbacks.push(col(k).path+'@'+prefix)
   else if(ctx.xpRows)callbacks.push(subset?.scope,true)
  }
  sub.stop=F.onSnapshot(subset?.query||query,...callbacks)
 }
 function redraw(){
  if(!active())return
  for(const k of keys)listen(k)
  root.replaceChildren()
  if(keys.some(k=>!data[k])){msg('Memuat data…');return}
  msg('')
  if(F.hybrid&&globalThis.navigator?.onLine===false&&['ngaji','keuangan'].includes(keys[0]))
   add(root,'small','Offline · Riwayat di perangkat mungkin belum lengkap. Periksa kembali total saat online.')
  draw({root,data,state,redraw,save,remove,del,safe,ref,ctx,yearData})
 }
 if(monthly&&F.query)state.onYear=redraw
 msg('Memuat data…')
 keys.forEach(listen)
 const reset=()=>{state.date=date();state.month=state.date.slice(0,7);state.year=state.date.slice(0,4);redraw()}
 window.addEventListener('haqqiday',reset)
 return ()=>{subscriptions.forEach(s=>s.stop());subscriptions.clear();window.removeEventListener('haqqiday',reset);document.querySelector('.hdialog')?.close()}
}

export function week(d){
 const t=new Date(d+'T00:00Z')
 const start=t.getTime()-((t.getUTCDay()+6)%7)*86400000
 return Array.from({length:7},(_,i)=>new Date(start+i*86400000).toISOString().slice(0,10))
}
