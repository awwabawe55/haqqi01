import {mount,add,btn,box,row,metrics,pick,fmt,form,csv,id} from './inti.js'
export const days=['Ahad','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu']
export function due(x,d){
 const weekday=new Date(d+'T12:00Z').getUTCDay()
 return (!x.start||d>=x.start)&&(!x.end||d<x.end)&&(x.repeat==='Harian'||x.repeat==='Sekali'&&d===x.start||x.repeat===days[weekday]||x.repeat==='Senin dan Kamis'&&[1,4].includes(weekday))
}
export function items(data,k,defaults){
 const custom=data[k+'Item']
 return [...defaults.filter(x=>!custom.some(v=>v.id===x.id)),...custom].filter(x=>!x.deleted).sort((a,b)=>a.order-b.order)
}
export function list(ctx,k,defaults){
 return mount(ctx,[k,k+'Item'],({root,data,state,redraw,save,remove,safe})=>{
  const d=state.date,all=items(data,k,defaults),visible=all.filter(x=>due(x,d)),marks=data[k].find(r=>r.id===d)||{}
  const done=visible.filter(x=>marks[x.id]).length
  const top=row(root);pick(top,'date',d,v=>{state.date=v;redraw()})
  btn(top,'Hari ini',()=>{state.date=ctx.date();redraw()})
  function edit(x){
   form(x?'Ubah item':'Tambah item',[
    ['name','Nama','text',x?.name||''],['group','Kelompok','text',x?.group||(k==='ibadah'?'Amalan lain':'Pribadi')],
    ['repeat','Jadwal',['Harian','Sekali','Senin dan Kamis',...days],x?.repeat||(k==='ibadah'?'Harian':'Sekali')],
    ['start','Mulai','date',x?.start||d],['order','Urutan','number',x?.order??all.length+1,0],
   ],v=>save(k+'Item',x?.id||id(),v))
  }
  btn(top,'＋ Tambah',()=>edit(),'primary')
  metrics(root,[[fmt(d),done+' / '+visible.length],['Selesai',visible.length?Math.round(100*done/visible.length)+'%':'—']])
  if(!visible.length)add(root,'p','Belum ada kegiatan terjadwal pada tanggal ini.')
  state.expanded??=new Set()
  for(const group of new Set(visible.map(x=>x.group))){
   const set=visible.filter(x=>x.group===group),details=add(root,'details','','hbox')
   details.open=!state.expanded.has(group)
   details.ontoggle=()=>{if(details.isConnected)details.open?state.expanded.delete(group):state.expanded.add(group)}
   add(details,'summary',group+' · '+set.filter(x=>marks[x.id]).length+'/'+set.length)
   for(const x of set){
    const r=row(details),label=add(r,'label'),i=add(label,'input')
    i.type='checkbox';i.checked=!!marks[x.id]
    i.onchange=()=>safe(()=>save(k,d,{[x.id]:i.checked},true))
    add(label,'span',x.name)
    btn(r,'Edit',()=>edit(x))
   }
  }
  const admin=add(root,'details','','hbox');add(admin,'summary','Kelola jadwal')
  for(const x of all){
   const r=row(admin);add(r,'span',x.name+' · '+x.repeat+(x.end?' · nonaktif sejak '+x.end:''))
   if(!x.end)btn(r,'Edit',()=>edit(x))
   btn(r,x.end?'Aktifkan':'Hentikan',()=>{if(confirm(x.end?'Aktifkan kembali jadwal?':'Hentikan mulai '+d+'? Riwayat lama tetap tersimpan.'))safe(()=>save(k+'Item',x.id,{...x,start:x.start||'2000-01-01',end:x.end?'':d}))})
  }
  const m=d.slice(0,7),n=new Date(+m.slice(0,4),+m.slice(5),0).getDate()
  const dates=Array.from({length:n},(_,i)=>m+'-'+String(i+1).padStart(2,'0'))
  const byDate=new Map(data[k].map(x=>[x.id,x]))
  const recap=add(root,'details','','hbox')
  add(recap,'summary','Rekap bulanan · '+m)
  for(const x of all){
   const total=dates.filter(v=>byDate.get(v)?.[x.id]).length
   if(total||dates.some(v=>due(x,v)))add(recap,'p',x.group+' · '+x.name+' — '+total+' kali')
  }
  csv(root,k+'-'+m,[['Kelompok','Nama',...dates,'Selesai'],...all.map(x=>{
   const values=dates.map(v=>byDate.get(v)?.[x.id]?1:due(x,v)&&v<=ctx.date()?0:'')
   return [x.group,x.name,...values,values.filter(Boolean).length]
  })])
 })
}
