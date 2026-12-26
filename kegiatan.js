import {mount,add,btn,box,row,metrics,pick,fmt,form,csv,id,sum} from './inti.js'
export function minutes(start,end){
 const toMin=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
 return (toMin(end)-toMin(start)+1440)%1440
}
const duration=n=>Math.floor(n/60)+' jam '+n%60+' menit'
export function render(ctx){return mount(ctx,['kegiatan'],({root,data,state,redraw,save,del})=>{
 const d=state.date,top=row(root),rows=data.kegiatan.filter(x=>x.date===d).sort((a,b)=>a.start.localeCompare(b.start))
 pick(top,'date',d,v=>{state.date=v;redraw()})
 function edit(x={}){
  form('Catatan kegiatan',[
   ['date','Tanggal','date',x.date||d],['name','Kegiatan','text',x.name||''],['category','Kategori','text',x.category||'Pribadi'],
   ['start','Mulai','time',x.start||''],['end','Selesai · jam lebih awal berarti besok','time',x.end||''],['note','?Catatan','textarea',x.note||'']
  ],v=>{v.minutes=minutes(v.start,v.end);if(!v.minutes)throw Error('Jam mulai dan selesai harus berbeda.');state.date=v.date;return save('kegiatan',x.id||id(),v)})
 }
 btn(top,'＋ Kegiatan',()=>edit(),'primary')
 metrics(root,[[fmt(d),rows.length+' kegiatan'],['Durasi tercatat',duration(sum(rows,x=>x.minutes))]])
 for(const x of rows){
  const b=box(root,x.name);add(b,'small',x.category+' · '+x.start+' – '+x.end+' · '+duration(x.minutes));add(b,'p',x.note)
  const a=row(b);btn(a,'Edit',()=>edit(x));del(a,'kegiatan',x.id)
 }
 const m=d.slice(0,7)
 csv(root,'Kegiatan-'+m,[['Tanggal','Nama','Kategori','Mulai','Selesai','Menit','Catatan'],...data.kegiatan.filter(x=>x.date.startsWith(m)).map(x=>[x.date,x.name,x.category,x.start,x.end,x.minutes,x.note])])
})}
