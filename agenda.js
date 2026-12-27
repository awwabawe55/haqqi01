import {mount,add,btn,row,box,form,id,fmt,excel} from './inti.js'
const repeats=['Sekali','Mingguan','Bulanan','Tahunan']
const day=d=>Date.parse(d+'T00:00Z')/86400000
export const distance=(d,from)=>day(d)-day(from)
const pad=n=>String(n).padStart(2,'0')
export function next(x,from){
 if(x.date>=from)return x.date
 if(x.repeat==='Sekali'||!x.repeat)return null
 if(x.repeat==='Mingguan')return new Date((day(x.date)+7*Math.ceil(distance(from,x.date)/7))*86400000).toISOString().slice(0,10)
 const annual=x.repeat==='Tahunan'
 let y=+from.slice(0,4),m=+(annual?x.date:from).slice(5,7)
 for(let i=0;i<2;i++){
  const last=new Date(Date.UTC(y,m,0)).getUTCDate()
  const date=y+'-'+pad(m)+'-'+pad(Math.min(last,+x.date.slice(-2)))
  if(date>=from)return date
  if(annual)y++
  else if(++m===13){y++;m=1}
 }
}
export function editor(save,date,x={}){
 form(x.id?'Edit agenda':'Tambah agenda',[
  ['name','Nama agenda','text',x.name],['date','Tanggal mulai','date',x.date||date,'1900-01-01','9998-12-31'],
  ['time','?Jam (opsional)','time',x.time],['category','?Kategori','text',x.category],
  ['repeat','Ulangi',repeats,x.repeat||'Sekali'],
  ['remind','Ingatkan di Agenda (hari sebelumnya)','number',x.remind??1,0,365],
  ['note','?Catatan persiapan','textarea',x.note]
 ],v=>save('agenda',x.id||id(),v))
}
export function render(ctx){
 return mount(ctx,['agenda'],({root,data,state,redraw,save,del})=>{
  const today=ctx.date(),top=row(root)
  btn(top,'＋ Agenda',()=>editor(save,today),'primary')
  const groups=[[],[]]
  for(const x of data.agenda){
   const date=next(x,today)
   groups[date?0:1].push({...x,show:date||x.date})
  }
  groups.forEach((g,i)=>btn(top,['Mendatang','Lewat'][i]+' · '+g.length,()=>{state.past=i;redraw()},(state.past||0)===i?'primary':''))
  const list=groups[state.past||0].sort((a,b)=>(a.show+a.time).localeCompare(b.show+b.time)*(state.past?-1:1))
  if(!list.length)add(root,'p','Belum ada agenda di sini.')
  for(const x of list){
   const n=distance(x.show,today),b=box(root,''),r=row(b)
   const badge=add(r,'strong',n<0?-n+' hari lalu':n===0?'Hari ini':n===1?'Besok':n+' hari lagi')
   badge.style.cssText='background:var(--navSoft);color:var(--navFg);padding:6px 10px;border-radius:10px'
   if(n>=0&&n<=x.remind)add(r,'small','Pengingat · '+(n?'Siapkan agenda':'Agenda hari ini'))
   add(b,'h3',x.name)
   add(b,'small',[fmt(x.show),x.time,x.category,x.repeat].filter(Boolean).join(' · '))
   if(x.note)add(b,'p',x.note).style.whiteSpace='pre-wrap'
   const actions=row(b)
   btn(actions,'Edit',()=>editor(save,today,x))
   del(actions,'agenda',x.id,x.repeat==='Sekali'?'Hapus agenda ini?':'Hapus seluruh rangkaian agenda ini?')
  }
  if(data.agenda.length)excel(root,'Agenda',[['Agenda','Mulai','Jam','Kategori','Ulangi','Berikutnya','Catatan'],...data.agenda.map(x=>[x.name,x.date,x.time,x.category,x.repeat,next(x,today)||'',x.note])])
 })
}
