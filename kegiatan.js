import {annual} from './rekap.js'
import {mount,add,btn,row,metrics,fmt,form,id,sum,week} from './inti.js'
import {calendar,months,taskHeaders,taskRow} from './planner.js'
export function minutes(start,end){
 if(!start||!end)return 0
 const val=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5))
 return (val(end)-val(start)+1440)%1440
}
const duration=n=>Math.floor(n/60)+' jam '+n%60+' menit'
const finished=x=>x.status==='Selesai'
const order=(a,b)=>a.date.localeCompare(b.date)||(a.start||'99').localeCompare(b.start||'99')||(a.created||0)-(b.created||0)
export function yearSheets(rows,year){
 return Object.fromEntries(months.map((name,i)=>[name,[taskHeaders,...rows.filter(x=>x.date.startsWith(year+'-'+String(i+1).padStart(2,'0'))).sort(order).map(taskRow)]]))
}
export function render(ctx){
 let watched, pending=[],off,failed=false,token=0
 function detach(){
  token++
  off?.(watched!==ctx.date())
  off=null;pending=[];failed=false
 }
 function watch(enabled,redraw){
  const {F,db,user}=ctx
  if(!enabled){if(off)detach();return}
  const day=ctx.date()
  if(off&&day!==watched)detach()
  if(off||!F.query)return
  watched=day
  const generation=++token,col=F.collection(db,'users',user.uid,'kegiatan')
  const status=F.where('status','in',['Belum mulai','Dalam proses','Belum selesai'])
  function update(list,error){
   if(token!==generation||!ctx.active())return
   if(!error&&!failed&&!list.length&&!pending.length)return
   pending=list;failed=error
   queueMicrotask(()=>{if(token===generation&&ctx.active())redraw()})
  }
  function subscribe(simple){
   const query=simple?F.query(col,status):F.query(col,status,F.where('date','<',day))
   return F.onSnapshot(query,s=>update(s.docs.map(doc=>({...doc.data(),id:doc.id})),false),err=>{
    if(token!==generation)return
    if(!simple&&err?.code==='failed-precondition'){
     queueMicrotask(()=>{if(token===generation){off?.();off=subscribe(true)}})
    }else update([],true)
   },col.path+'@!pending:'+ (simple?'all':day))
  }
  off=subscribe(false)
 }
 const stop=mount(ctx,['kegiatan'],({root,data,state,redraw,save,del,safe})=>{
  ctx.xp?.(add(root,'small'),data.kegiatan,state.date)
 const d=state.date,m=d.slice(0,7),y=m.slice(0,4),today=ctx.date()
 const top=calendar(root,state,ctx,redraw)
 const span=state.weekly?week(d):null
 const rows=data.kegiatan.filter(x=>span?span.includes(x.date):state.monthly?x.date.startsWith(m):x.date===d).sort(order)
 const current=d===today&&!state.monthly&&!state.weekly
 watch(current,redraw)
 const earlier=[]
 if(current){
  const candidates=new Map(pending.map(x=>[x.id,x]))
  for(const x of data.kegiatan)candidates.set(x.id,x)
  for(const x of candidates.values())if(x.date&&x.date<today&&!finished(x))earlier.push(x)
  earlier.sort(order)
 }
 function edit(x={}){
  form(x.id?'Edit aktivitas':'Tambah aktivitas',[
   ['date','Tanggal rencana','date',x.date||(state.monthly&&today.startsWith(m)?today:d)],
   ['category','?Kategori','text',x.category||''],['name','Aktivitas','text',x.name||''],
   ['note','?Catatan','textarea',x.note||''],
   ['priority','Prioritas',['Tinggi','Sedang','Rendah'],x.priority||'Sedang'],
   ['status','Status',['Belum mulai','Dalam proses','Belum selesai','Selesai'],x.status||(x.id?'Belum selesai':'Belum mulai')],
   ['start','?Jam mulai (opsional)','time',x.start||''],['end','?Jam selesai (opsional, bisa lewat tengah malam)','time',x.end||'']
  ],v=>{
   v.minutes=minutes(v.start,v.end)
   v.created=x.created||Date.now()
   state.date=current&&x.date<today?today:v.date;state.filter='Semua';state.cat=''
   const write=save('kegiatan',x.id||id(),v,true)
   if(!v.date.startsWith(m)||span&&!span.includes(v.date))redraw()
   return write
  },({category})=>{
   const list=add(category.parentElement,'datalist');list.id='saranAktivitas'
   category.setAttribute('list',list.id)
   for(const name of new Set(data.kegiatan.map(t=>t.category).filter(Boolean)))add(list,'option').value=name
  })
 }
 btn(top,'＋ Aktivitas',()=>edit(),'primary')
 const n=rows.filter(finished).length
 metrics(root,[['Jumlah tugas',rows.length],['Selesai',n],['Belum tuntas',rows.length-n]])
 const total=sum(rows,x=>x.minutes||0)
 if(total)add(root,'p','Durasi tercatat · '+duration(total))
 const filters=row(root)
 function select(key,title,values){
  const s=add(filters,'select');s.setAttribute('aria-label',title)
  for(const [value,label] of values)add(s,'option',label).value=value
  s.value=state[key]||values[0][0]
  s.onchange=()=>{state[key]=s.value;redraw()}
 }
 const key=x=>(x.category||'').trim().toLowerCase()||'-'
 const cats=new Map(earlier.concat(rows).map(x=>[key(x),(x.category||'').trim()||'Tanpa kategori']))
 if(!cats.has(state.cat))state.cat=''
 select('filter','Status',['Semua','Belum mulai','Dalam proses','Belum selesai','Selesai'].map(v=>[v,v]))
 select('cat','Kategori',[['','Semua kategori'],...[...cats].sort((a,b)=>a[1].localeCompare(b[1],'id'))])
 const matches=x=>(!state.cat||key(x)===state.cat)&&(!state.filter||state.filter==='Semua'||(x.status||'Belum selesai')===state.filter)
 const visible=rows.filter(matches),late=earlier.filter(matches)
 if(failed){
  const warning=row(root)
  add(warning,'small','Kegiatan tertunda mungkin belum lengkap.')
  btn(warning,'Coba lagi',()=>{detach();redraw()})
 }
 if(late.length){
  const pendingBlock=add(root,'div','','taskSet')
  add(pendingBlock,'h4','Kegiatan Tertunda · '+late.length)
  for(const x of late)entry(pendingBlock,x,true)
  add(root,'h3','Kegiatan hari ini')
 }
 if(!visible.length)add(root,'p',late.length?'Tidak ada kegiatan hari ini yang sesuai filter.':'Tidak ada aktivitas pada pilihan ini.')
 add(root,'style',`
 #list .taskSet{background:white;border:1px solid #dceae1;border-radius:12px;overflow:hidden;margin:6px 0;overflow-wrap:anywhere}
 #list .taskSet h4{font-size:13px;color:#075441;background:#e7f5ee;margin:0;padding:6px 11px}
 #list .taskEntry{display:flex;align-items:center;gap:6px;padding:6px 10px}
 #list .taskEntry+.taskEntry{border-top:1px solid #edf2ee}
 #list .taskEntry label{flex:1;min-width:0;display:flex;gap:8px;align-items:center;cursor:pointer}
 #list .taskEntry input{width:19px;height:19px;margin:0;accent-color:#087353;flex:none}
 #list .taskEntry b{font-size:14px}
 #list .taskEntry small,#list .taskEntry p{display:block;font-size:12px;margin:2px 0;line-height:1.35}
 #list .taskEntry button{font-size:13px;padding:6px 9px;min-height:35px;border-radius:9px}
 @media(max-width:480px){#list .taskEntry{gap:4px;padding:6px}#list .taskEntry button{padding:6px}}
 `)
 const grouped=new Map()
 for(const x of visible){
  if(!grouped.has(key(x)))grouped.set(key(x),[])
  grouped.get(key(x)).push(x)
 }
 for(const [k,group] of grouped){
  const block=add(root,'div','','taskSet')
  add(block,'h4',cats.get(k)+' · '+group.filter(finished).length+'/'+group.length+' selesai')
  for(const x of group)entry(block,x)
 }
 function entry(block,x,overdue=false){
   const r=add(block,'div','','taskEntry'),lab=add(r,'label'),check=add(lab,'input'),b=add(lab,'span')
   check.type='checkbox';check.checked=finished(x)
   check.onchange=()=>safe(()=>save('kegiatan',x.id,check.checked?{status:'Selesai',previous:x.status||'Belum selesai'}:{status:x.previous||'Belum selesai'},true))
   add(b,'b',x.name)
   btn(r,'Edit',()=>edit(x));del(r,'kegiatan',x.id)
  const time=x.start&&x.end?x.start+' – '+x.end+(x.end<x.start?' (+1 hari)':'')+' · '+duration(x.minutes||0):x.start?'Mulai '+x.start:x.end?'Selesai '+x.end:''
  add(b,'small',[overdue?'Rencana '+fmt(x.date):(state.monthly||state.weekly)&&fmt(x.date),overdue&&cats.get(key(x)),x.priority&&'Prioritas '+x.priority,x.status||'Belum selesai',time].filter(Boolean).join(' · '))
  if(x.note)add(b,'p',x.note).style.whiteSpace='pre-wrap'
 }
 annual(root,state,y,'Kegiatan',['Tugas','Selesai','Belum tuntas','Menit'],prefix=>{
  const selected=data.kegiatan.filter(x=>x.date.startsWith(prefix)),done=selected.filter(finished).length
  return [selected.length,done,selected.length-done,sum(selected,x=>Number(x.minutes)||0)]
 })
})
 return ()=>{detach();stop()}
}
