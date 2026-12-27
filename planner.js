import {add,btn,row,pick,fmt} from './inti.js'
export const months=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember']
export const dates=m=>Array.from({length:new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).getUTCDate()},(_,i)=>m+'-'+String(i+1).padStart(2,'0'))
export function calendar(root,state,ctx,redraw,monthly=false){
 state.monthly??=monthly
 const r=row(root)
 function set(d){state.date=d;state.month=d.slice(0,7);state.scroll=0;redraw()}
 for(const [flag,text] of [[false,'Harian'],[true,'Bulanan']])btn(r,text,()=>{state.monthly=flag;redraw()},flag===state.monthly?'primary':'')
 btn(r,'Hari ini',()=>{state.monthly=false;set(ctx.date())})
 const d=state.date,m=d.slice(0,7),bar=row(root)
 function shift(n){
  const t=new Date(d+'T00:00:00Z')
  if(state.monthly)t.setUTCMonth(t.getUTCMonth()+n,1)
  else t.setUTCDate(t.getUTCDate()+n)
  const day=t.toISOString().slice(0,10)
  if(day>='1900-01-01'&&day<='9999-12-31')set(day)
 }
 btn(bar,'‹',()=>shift(-1)).setAttribute('aria-label','Sebelumnya')
 const i=pick(bar,state.monthly?'month':'date',state.monthly?m:d,v=>set(v.length===7?v+'-01':v))
 i.min=state.monthly?'1900-01':'1900-01-01';i.max=state.monthly?'9999-12':'9999-12-31'
 btn(bar,'›',()=>shift(1)).setAttribute('aria-label','Berikutnya')
 add(root,'h3',state.monthly?months[+m.slice(5)-1]+' '+m.slice(0,4):fmt(d))
 return r
}
export async function download(sheets,name){
 try{const mod=await import('./ekspor.js?v=4');mod.download(sheets,name)}
 catch(e){alert('Unduhan gagal. '+e.message)}
}
export const taskHeaders=['Tanggal Rencana','Kategori','Aktivitas','Catatan','Prioritas','Status','Jam mulai','Jam selesai','Menit']
export const taskRow=x=>[x.date,x.category||'',x.name,x.note||'',x.priority||'',x.status||'Belum selesai',x.start||'',x.end||'',x.start&&x.end?x.minutes:'']
