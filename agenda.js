import {periods} from './planner.js'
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
  const span=periods(root,state,ctx,redraw,['Semua','Mingguan','Bulanan'])
  const today=ctx.date(),top=row(root)
  btn(top,'＋ Agenda',()=>editor(save,span&&!span.includes(today)?state.date:today),'primary')
  const groups=[[],[]]
  for(const x of data.agenda){
   if(span){
    let show=next(x,span[0])
    while(show&&show<=span.at(-1)){
     groups[0].push({...x,show})
     if(show===span.at(-1))break
     show=next(x,span[span.indexOf(show)+1])
    }
    continue
   }
   const date=next(x,today)
   groups[date?0:1].push({...x,show:date||x.date})
  }
  if(span)state.past=0
  else groups.forEach((g,i)=>btn(top,['Mendatang','Lewat'][i]+' · '+g.length,()=>{state.past=i;redraw()},(state.past||0)===i?'primary':''))
  const list=groups[state.past||0].sort((a,b)=>(a.show+a.time).localeCompare(b.show+b.time)*(state.past?-1:1))
  if(!list.length)add(root,'p','Belum ada agenda di sini.')
  add(root,'style',`
  #list .agCompact{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:4px 10px;margin:6px 0;padding:10px 12px;border-radius:12px}
  #list .agInfo{min-width:0;overflow-wrap:anywhere}
  #list .agTitle,#list .agTools{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
  #list .agCompact h3,#list .agCompact p,#list .agCompact small{margin:0;padding:0;line-height:1.35}
  #list .agCompact small,#list .agCompact p{display:block;margin-top:3px}
  #list .agCompact h3{font-size:16px;min-width:0}
  #list .agCompact strong{font-size:13px}
  #list .agTools button{min-height:36px;padding:5px 10px;margin:0}
  @media(max-width:540px){#list .agCompact{grid-template-columns:1fr}#list .agTools{justify-content:flex-end}}
  `)
  for(const x of list){
   const n=distance(x.show,today),card=add(root,'article','','hbox agCompact'),b=add(card,'div','','agInfo'),r=add(b,'div','','agTitle')
   const badge=add(r,'strong',n<0?-n+' hari lalu':n===0?'Hari ini':n===1?'Besok':n+' hari lagi')
   badge.style.cssText='background:var(--navSoft);color:var(--navFg);padding:3px 7px;border-radius:10px'
   add(r,'h3',x.name)
   if(n>=0&&n<=x.remind)add(r,'small','Pengingat · '+(n?'Siapkan agenda':'Agenda hari ini'))

   add(b,'small',[fmt(x.show),x.time,x.category,x.repeat].filter(Boolean).join(' · '))
   if(x.note)add(b,'p',x.note).style.whiteSpace='pre-wrap'
   const actions=add(card,'div','','agTools')
   btn(actions,'Edit',()=>editor(save,today,x))
   del(actions,'agenda',x.id,x.repeat==='Sekali'?'Hapus agenda ini?':'Hapus seluruh rangkaian agenda ini?')
  }
  if(span&&list.length)excel(root,"Agenda-"+span[0],[["Agenda","Tanggal","Jam","Kategori","Ulangi","Catatan"],...list.map(x=>[x.name,x.show,x.time,x.category,x.repeat,x.note])])
  else if(!span&&data.agenda.length)excel(root,'Agenda',[['Agenda','Mulai','Jam','Kategori','Ulangi','Berikutnya','Catatan'],...data.agenda.map(x=>[x.name,x.date,x.time,x.category,x.repeat,next(x,today)||'',x.note])])
 })
}
