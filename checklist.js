import {mount,add,btn,box,row,metrics,form,id,fmt} from './inti.js'
import {items,due,days} from './daftar.js'
import {calendar,dates,months,download} from './planner.js'

export function matrix(all,marks,m){
 const ds=dates(m)
 return all.map(x=>{
  const cells=ds.map(d=>marks.get(d)?.[x.id]===true?1:due(x,d)?0:null)
  return {x,cells,done:cells.filter(v=>v===1).length,left:cells.filter(v=>v===0).length}
 }).filter(r=>r.done+r.left)
}
export function sheet(all,marks,m){
 const ds=dates(m)
 return [['Aktivitas','Kelompok',...ds,'Selesai','Belum'],...matrix(all,marks,m).map(r=>[r.x.name,r.x.group,...r.cells.map(v=>v??''),r.done,r.left])]
}
export function render(ctx){return mount(ctx,['checklist','checklistItem'],({root,data,state,redraw,save,safe})=>{
 const d=state.date,m=d.slice(0,7),y=m.slice(0,4),today=ctx.date()
 const top=calendar(root,state,ctx,redraw,true)
 const all=items(data,'checklist',[]),marks=new Map(data.checklist.map(x=>[x.id,x]))
 const ds=dates(m),rows=matrix(all,marks,m)
 function edit(x={},template=''){
  form(x.id?'Edit kegiatan':'Tambah kegiatan',[
   ['name','Aktivitas','text',x.name||template],['group','Kelompok','text',x.group||(template?'Konten':'Pribadi')],
   ['repeat','Jadwal',['Harian','Sekali','Senin dan Kamis',...days],x.repeat||'Harian'],
   ['start','Tanggal mulai','date',x.start||(state.monthly?ds[0]:d)],
   ['order','Urutan','number',x.order??all.length+1,0]
  ],v=>save('checklistItem',x.id||id(),{...v,end:x.end||''}))
 }
 btn(top,'＋ Kegiatan',()=>edit(),'primary')
 const active=state.monthly?rows:rows.filter(r=>r.cells[+d.slice(-2)-1]!==null)
 const done=active.reduce((n,r)=>n+(state.monthly?r.done:r.cells[+d.slice(-2)-1]),0)
 const left=state.monthly?rows.reduce((n,r)=>n+r.left,0):active.length-done
 metrics(root,[['Selesai',done],['Belum',left],['Progres',done+left?Math.round(done*100/(done+left))+'%':'—']])
 function mark(parent,x,date,checked){
  const c=add(parent,'input')
  c.type='checkbox';c.checked=checked
  c.setAttribute('aria-label',x.name+' · '+fmt(date))
  c.onchange=()=>{
   const value=c.checked
   state.scroll=wrap?.scrollLeft||0
   safe(()=>save('checklist',date,{[x.id]:value},true))
  }
 }
 let wrap
 if(!active.length)add(root,'p','Tidak ada jadwal pada periode ini. Pilih ＋ Kegiatan atau gunakan contoh di bawah.')
 if(state.monthly&&rows.length){
  add(root,'p','Geser tabel untuk melihat tanggal lain. Kolom Belum mencakup semua jadwal bulan ini, termasuk hari mendatang.')
  add(root,'style',`
  #list .checkMonth{background:white;border-radius:12px;margin:10px 0;max-height:58dvh}
  #list .checkMonth table{border-collapse:separate;border-spacing:0}
  #list .checkMonth :is(th,td){padding:4px;text-align:center;font-size:13px;min-width:42px}
  #list .checkMonth tr>:first-child{position:sticky;left:0;z-index:2;background:#eff9f3;text-align:left;white-space:normal;min-width:115px;max-width:165px;overflow-wrap:anywhere}
  #list .checkMonth tr:first-child th{z-index:3}
  #list .checkMonth tr:first-child th:first-child{z-index:4}
  #list .checkMonth button{border:0;background:transparent;padding:4px;min-height:34px;font-size:13px;text-align:left;white-space:normal;overflow-wrap:anywhere}
  #list .checkMonth .now{background:#c9efdb}
  #list .checkMonth label{display:grid;place-items:center;min-height:36px;cursor:pointer}
  #list .checkMonth input{width:19px;height:19px;accent-color:#087353}
  `)
  wrap=add(root,'div','','hscroll checkMonth')
  const t=add(wrap,'table'),head=add(t,'tr')
  add(head,'th','Aktivitas')
  for(const date of ds){
   const cell=add(head,'th','',date===today?'now':'')
   add(cell,'small',days[new Date(date+'T12:00Z').getUTCDay()].slice(0,3))
   add(cell,'div',+date.slice(-2))
  }
  add(head,'th','Selesai');add(head,'th','Belum')
  for(const {x,cells,done,left} of rows){
   const tr=add(t,'tr')
   btn(add(tr,'td'),x.name,()=>edit(x))
   cells.forEach((v,i)=>{
    const td=add(tr,'td','',ds[i]===today?'now':'')
    if(v===null)td.textContent='–'
    else mark(add(td,'label'),x,ds[i],v===1)
   })
   add(tr,'td',done);add(tr,'td',left)
  }
  wrap.scrollLeft=state.scroll??(today.startsWith(m)?Math.max(0,(+today.slice(-2)-3)*42):0)
  wrap.onscroll=()=>{if(wrap.isConnected)state.scroll=wrap.scrollLeft}
 }else if(!state.monthly){
  for(const group of new Set(active.map(r=>r.x.group))){
   const b=box(root,group)
   for(const {x} of active.filter(r=>r.x.group===group)){
    const r=row(b),l=add(r,'label')
    mark(l,x,d,!!marks.get(d)?.[x.id]);add(l,'span',x.name)
    btn(r,'Edit',()=>edit(x))
   }
  }
 }
 const templates=['Posting Sosmed','Desain Konten'].filter(name=>!all.some(x=>x.name.toLowerCase()===name.toLowerCase()))
 if(templates.length){
  const r=row(root);add(r,'small','Contoh')
  for(const name of templates)btn(r,'＋ '+name,()=>edit({},name))
 }
 const admin=add(root,'details','','hbox')
 add(admin,'summary','Kelola jadwal')
 for(const x of all){
  const r=row(admin);add(r,'span',x.name+' · '+x.repeat+(x.end?' · Nonaktif':''))
  btn(r,'Edit',()=>edit(x))
  const stop=state.monthly&&today.startsWith(m)?today:d
  btn(r,x.end?'Aktifkan':'Hentikan',()=>{if(confirm(x.end?'Aktifkan kembali jadwal ini?':'Hentikan mulai '+fmt(stop)+'? Centang lama tetap tersimpan.'))safe(()=>save('checklistItem',x.id,{end:x.end?'':stop},true))})
 }
 const out=row(root)
 btn(out,'Excel '+m,()=>download({Ceklist:sheet(all,marks,m)},'Ceklist-'+m))
 btn(out,'Excel '+y,()=>download(Object.fromEntries(months.map((name,i)=>[name,sheet(all,marks,y+'-'+String(i+1).padStart(2,'0'))])),'Ceklist-'+y))
})}
