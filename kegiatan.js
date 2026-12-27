import {mount,add,btn,box,row,metrics,fmt,form,id,sum} from './inti.js'
import {calendar,months,download,taskHeaders,taskRow} from './planner.js'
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
export function render(ctx){return mount(ctx,['kegiatan'],({root,data,state,redraw,save,del,safe})=>{
 const d=state.date,m=d.slice(0,7),y=m.slice(0,4),today=ctx.date()
 const top=calendar(root,state,ctx,redraw)
 const rows=data.kegiatan.filter(x=>state.monthly?x.date.startsWith(m):x.date===d).sort(order)
 function edit(x={}){
  form(x.id?'Edit aktivitas':'Tambah aktivitas',[
   ['date','Tanggal rencana','date',x.date||(state.monthly&&today.startsWith(m)?today:d)],
   ['category','?Kategori','text',x.category||''],['name','Aktivitas','text',x.name||''],
   ['note','?Catatan','textarea',x.note||''],
   ['priority','Prioritas',['Tinggi','Sedang','Rendah'],x.priority||'Sedang'],
   ['status','Status',['Belum selesai','Dalam proses','Selesai'],x.status||'Belum selesai'],
   ['start','?Jam mulai (opsional)','time',x.start||''],['end','?Jam selesai (opsional, bisa lewat tengah malam)','time',x.end||'']
  ],v=>{
   v.minutes=minutes(v.start,v.end)
   v.created=x.created||Date.now()
   state.date=v.date;state.filter='Semua';state.cat=''
   return save('kegiatan',x.id||id(),v,true)
  },({category})=>{
   const list=add(category.parentElement,'datalist');list.id='saranAktivitas'
   category.setAttribute('list',list.id)
   for(const name of new Set(data.kegiatan.map(t=>t.category).filter(Boolean)))add(list,'option').value=name
  })
 }
 btn(top,'＋ Aktivitas',()=>edit(),'primary')
 const n=rows.filter(finished).length
 metrics(root,[['Jumlah tugas',rows.length],['Selesai',n],['Belum selesai',rows.length-n]])
 const total=sum(rows,x=>x.minutes||0)
 if(total)add(root,'p','Durasi tercatat · '+duration(total))
 const filters=row(root)
 function select(key,title,values){
  const s=add(filters,'select');s.setAttribute('aria-label',title)
  for(const [value,label] of values)add(s,'option',label).value=value
  s.value=state[key]||values[0][0]
  s.onchange=()=>{state[key]=s.value;redraw()}
 }
 const cats=[...new Set(rows.map(x=>x.category).filter(Boolean))].sort()
 if(!cats.includes(state.cat))state.cat=''
 select('filter','Status',['Semua','Belum selesai','Dalam proses','Selesai'].map(v=>[v,v]))
 select('cat','Kategori',[['','Semua kategori'],...cats.map(v=>[v,v])])
 const visible=rows.filter(x=>(!state.cat||x.category===state.cat)&&(!state.filter||state.filter==='Semua'||(state.filter==='Belum selesai'?!finished(x):x.status===state.filter)))
 if(!visible.length)add(root,'p',rows.length?'Tidak ada aktivitas sesuai filter.':'Belum ada aktivitas. Tekan ＋ Aktivitas untuk membuat rencana.')
 let day
 for(const x of visible){
  if(state.monthly&&day!==x.date){day=x.date;btn(row(root),fmt(day),()=>{state.date=x.date;state.monthly=false;redraw()})}
  const b=box(root),r=row(b),lab=add(r,'label'),check=add(lab,'input')
  check.type='checkbox';check.checked=finished(x)
  check.onchange=()=>safe(()=>save('kegiatan',x.id,{status:check.checked?'Selesai':'Belum selesai'},true))
  add(lab,'b',x.name)
  btn(r,'Edit',()=>edit(x));del(r,'kegiatan',x.id)
  const time=x.start&&x.end?x.start+' – '+x.end+(x.end<x.start?' (+1 hari)':'')+' · '+duration(x.minutes||0):x.start?'Mulai '+x.start:x.end?'Selesai '+x.end:''
  add(b,'small',[x.category,x.priority&&'Prioritas '+x.priority,x.status||'Belum selesai',time].filter(Boolean).join(' · '))
  if(x.note)add(b,'p',x.note).style.whiteSpace='pre-wrap'
 }
 const out=row(root)
 btn(out,'Excel '+m,()=>download({Aktivitas:[taskHeaders,...data.kegiatan.filter(x=>x.date.startsWith(m)).sort(order).map(taskRow)]},'Kegiatan-'+m))
 btn(out,'Excel '+y,()=>download(yearSheets(data.kegiatan,y),'Kegiatan-'+y))
})}
