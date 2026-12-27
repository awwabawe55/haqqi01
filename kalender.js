import {mount,add,btn,row,box,fmt,pick} from './inti.js'
import {months,dates} from './planner.js'
import {next,editor} from './agenda.js'
export function render(ctx){
 return mount(ctx,['agenda','kegiatan'],({root,data,state,redraw,save})=>{
  const d=state.date,m=d.slice(0,7),today=ctx.date(),ds=dates(m)
  const go=v=>{state.date=v;redraw()}
  const shift=n=>{
   const t=new Date(m+'-01T00:00Z')
   t.setUTCMonth(t.getUTCMonth()+n)
   if(t.getUTCFullYear()>=1900&&t.getUTCFullYear()<=9998)go(t.toISOString().slice(0,10))
  }
  const top=row(root)
  btn(top,'‹',()=>shift(-1)).setAttribute('aria-label','Bulan sebelumnya')
  pick(top,'month',m,v=>go(v+'-01'),'9998-12').min='1900-01'
  btn(top,'›',()=>shift(1)).setAttribute('aria-label','Bulan berikutnya')
  btn(top,'Hari ini',()=>go(today))
  const card=box(root,months[+m.slice(5)-1]+' '+m.slice(0,4))
  const grid=add(card,'div')
  grid.style.cssText='display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;text-align:center'
  for(const label of ['Sen','Sel','Rab','Kam','Jum','Sab','Ahd'])add(grid,'small',label)
  const events=new Map(ds.map(day=>[day,[]]))
  for(const x of data.kegiatan)events.get(x.date)?.push({...x,time:x.start})
  for(const x of data.agenda){
   let date=next(x,ds[0])
   while(events.has(date)){
    events.get(date).push({...x,agenda:true})
    if(date===ds.at(-1))break
    date=next(x,ds[ds.indexOf(date)+1])
   }
  }
  for(const [day,items] of events){
   const b=btn(grid,+day.slice(-2),()=>go(day),day===d?'primary':'')
   b.style.cssText='display:grid;place-content:center;gap:3px;width:100%;min-width:0;min-height:44px;padding:3px 0;border-radius:9px'
   if(day===ds[0])b.style.gridColumn=String((new Date(day+'T00:00Z').getUTCDay()+6)%7+1)
   if(day===today)b.style.outline='2px solid #399475'
   const dots=add(b,'span',items.length?'•'.repeat(Math.min(items.length,3)):'')
   dots.style.cssText='font-size:12px;height:6px;line-height:6px;color:inherit'
   b.setAttribute('aria-label',fmt(day)+' · '+items.length+' jadwal')
  }
  const list=events.get(d),detail=box(root,fmt(d))
  btn(detail,'＋ Agenda',()=>editor(save,d),'primary')
  if(!list.length)add(detail,'p','Belum ada agenda atau kegiatan.')
  for(const x of list.sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'))){
   const r=row(detail)
   add(r,'small',[x.time,x.agenda?'Agenda':'Kegiatan',x.category,x.status].filter(Boolean).join(' · '))
   add(r,'strong',x.name)
   if(x.agenda)btn(r,'Edit',()=>editor(save,d,x))
   if(x.note)add(detail,'p',x.note).style.whiteSpace='pre-wrap'
  }
 })
}
