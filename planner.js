import {add,btn,row,pick,fmt,week} from './inti.js'
export const months=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember']
export const dates=m=>Array.from({length:new Date(Date.UTC(+m.slice(0,4),+m.slice(5),0)).getUTCDate()},(_,i)=>m+'-'+String(i+1).padStart(2,'0'))
export function periods(root,state,ctx,redraw,modes=['Harian','Mingguan','Bulanan'],initial=modes[0],max='9998-12-31'){
 state.mode??=initial
 const r=row(root),d=state.date,m=d.slice(0,7)
 function set(day,mode=state.mode){
  if(day<'1900-01-01'||day>max)return
  state.date=day;state.mode=mode;state.scroll=null;state.vertical=0;redraw()
 }
 for(const label of modes)btn(r,label,()=>set(d,label),state.mode===label?'primary':'')
 state.weekly=state.mode==='Mingguan'
 state.monthly=state.mode==='Bulanan'
 if(state.mode==='Semua')return null
 const bar=row(root),monthly=state.monthly
 function shift(n){
  const t=new Date(d+'T00:00Z')
  if(state.mode==='Tahunan')t.setUTCFullYear(t.getUTCFullYear()+n,0,1)
  else if(monthly)t.setUTCMonth(t.getUTCMonth()+n,1)
  else t.setUTCDate(t.getUTCDate()+n*(state.weekly?7:1))
  let day=t.toISOString().slice(0,10)
  if(day>max&&state.weekly&&week(max)[0]===week(day)[0])day=max
  set(day)
 }
 btn(bar,'‹',()=>shift(-1)).setAttribute('aria-label','Sebelumnya')
 if(state.mode==='Tahunan'){
  const input=add(bar,'input')
  input.type='number';input.min=1900;input.max=max.slice(0,4);input.value=d.slice(0,4)
  input.style.width='100px';input.setAttribute('aria-label','Tahun')
  input.onchange=()=>{if(input.validity.valid&&/^\d{4}$/.test(input.value))set(input.value+'-01-01');else input.value=d.slice(0,4)}
 }else{
 const input=pick(bar,monthly?'month':'date',monthly?m:d,v=>set(monthly?v+'-01':v),monthly?max.slice(0,7):max)
 input.min=monthly?'1900-01':'1900-01-01'
 input.style.cssText='min-width:0;max-width:48%;flex:0 1 165px'
 }
 btn(bar,'›',()=>shift(1)).setAttribute('aria-label','Berikutnya')
 btn(bar,'Hari ini',()=>set(ctx.date()))
 const ds=monthly?dates(m):state.weekly?week(d):[d]
 if(state.weekly)add(root,'small',fmt(ds[0])+' – '+fmt(ds[6]))
 return ds
}
export function calendar(root,state,ctx,redraw,monthly=false){
 periods(root,state,ctx,redraw,undefined,monthly?'Bulanan':'Harian')
 const m=state.date.slice(0,7)
 if(!state.weekly)add(root,'h3',state.monthly?months[+m.slice(5)-1]+' '+m.slice(0,4):fmt(state.date))
 return row(root)
}
export async function download(sheets,name){
 try{const mod=await import('./ekspor.js?v=4');mod.download(sheets,name)}
 catch(e){alert('Unduhan gagal. '+e.message)}
}
export const taskHeaders=['Tanggal Rencana','Kategori','Aktivitas','Catatan','Prioritas','Status','Jam mulai','Jam selesai','Menit']
export const taskRow=x=>[x.date,x.category||'',x.name,x.note||'',x.priority||'',x.status||'Belum selesai',x.start||'',x.end||'',x.start&&x.end?x.minutes:'']
