import {annual} from './rekap.js'
import {mount,add,btn,box,row,metrics,form,id,fmt,week} from './inti.js'
import {items,due,days} from './daftar.js'
import {calendar,dates,months,download} from './planner.js'

export function matrix(all,marks,m){
 const ds=Array.isArray(m)?m:dates(m)
 return all.map(x=>{
  const cells=ds.map(d=>marks.get(d)?.[x.id]===true?1:due(x,d)?0:null)
  return {x,cells,done:cells.filter(v=>v===1).length,left:cells.filter(v=>v===0).length}
 }).filter(r=>r.done+r.left)
}
export function sheet(all,marks,m){
 const ds=Array.isArray(m)?m:dates(m)
 return [['Aktivitas','Kategori',...ds,'Selesai','Belum'],...matrix(all,marks,m).map(r=>[r.x.name,r.x.group,...r.cells.map(v=>v??''),r.done,r.left])]
}
export const render=ctx=>renderList(ctx,'checklist',[])
export function renderList(ctx,k,defaults){return mount(ctx,[k,k+'Item','preferensi'],({root,data,state,redraw,save,safe,yearData})=>{
 const d=state.date,m=d.slice(0,7),y=m.slice(0,4),today=ctx.date()
 const top=calendar(root,state,ctx,redraw,true)
 const worship=k==='ibadah',noun=worship?'Ibadah':'Kegiatan'
 const source=items(data,k,defaults),marks=new Map(data[k].map(x=>[x.id,x]))
 let all=source,choices,originalNames
 {
  const prefKey=worship?'kategoriIbadah':'kategoriCeklist'
  const base=worship?defaults.map(x=>x.group):['Pribadi','Media','Kantin','Kesehatan']
  const none='Tanpa kategori'
  const norm=s=>s.trim().toLowerCase()
  const legacy=s=>'lama:'+norm(s||'')
  const catalog=new Map()
  for(const name of [...base,...data[k+'Item'].map(x=>!x.categoryId||x.categoryId.startsWith('lama:')?x.group?.trim():'').filter(Boolean)]){
   if(!catalog.has(legacy(name))&&norm(name)!==norm(none))catalog.set(legacy(name),name)
  }
  originalNames=new Map(catalog)
  const stored=data.preferensi.find(x=>x.id==='utama')?.[prefKey]||{}
  for(const [key,value] of Object.entries(stored)){
   if(value.name)catalog.set(value.code,value.name)
   else catalog.delete(value.code)
  }
  const change=(code,name)=>{
   const slot=Object.keys(stored).find(key=>stored[key].code===code)||id()
   return save('preferensi','utama',{[prefKey]:{[slot]:{code,name}}},true)
  }
  choices=[...catalog].map(([key,name])=>({key,name}))
  choices.push({key:'none',name:none})
  if(!choices.some(c=>c.key===state.category))state.category=''
  const bar=row(root),select=add(bar,'select')
  select.setAttribute('aria-label','Filter kategori')
  select.style.cssText='max-width:100%;min-width:0;flex:1;width:0'
  for(const c of [{key:'',name:'Semua kategori'},...choices])add(select,'option',c.name).value=c.key
  select.value=state.category
  select.onchange=()=>{state.category=select.value;state.vertical=0;redraw()}
  const panel=add(root,'details','','hbox')
  add(panel,'summary','Kelola kategori')
  panel.open=!!state.manageCategories
  panel.ontoggle=()=>{if(panel.isConnected)state.manageCategories=panel.open}
  function category(code,name=''){
   form(name?'Edit kategori':'Tambah kategori',[['name','Nama kategori','text',name]],v=>{
    if(choices.some(c=>c.key!==code&&norm(c.name)===norm(v.name)))throw Error('Nama kategori sudah digunakan.')
    return change(code,v.name)
   })
  }
  btn(bar,'＋ Kategori',()=>category(id()))
  for(const [code,name] of catalog){
   const r=row(panel)
   add(r,'span',name).style.cssText='flex:1;overflow-wrap:anywhere'
   btn(r,'Edit',()=>category(code,name))
   btn(r,'Hapus',()=>{
    if(confirm('Hapus kategori “'+name+'”? '+noun+' pindah ke Tanpa kategori. Riwayat centang tetap tersimpan.'))safe(()=>change(code,''))
   },'danger')
  }
  const buckets=new Map(choices.map(c=>[c.key,[]]))
  for(const x of source){
   const code=x.categoryId||legacy(x.group)
   const categoryId=catalog.has(code)?code:'none'
   buckets.get(categoryId).push({...x,categoryId,group:catalog.get(categoryId)||none})
  }
  all=[...buckets.values()].flat()
 }
 if(worship&&all.length){
  const ids=data.preferensi.find(p=>p.id==='utama')?.urutanIbadah
  const rank=new Map((Array.isArray(ids)?ids:[]).map((id,i)=>[id,i]))
  const groups=new Map()
  for(const x of all){
   if(!groups.has(x.group))groups.set(x.group,[])
   groups.get(x.group).push(x)
  }
  for(const list of groups.values())list.sort((a,b)=>(rank.get(a.id)??rank.size)-(rank.get(b.id)??rank.size))
  all.splice(0,all.length,...Array.from(groups.values()).flat())
  btn(top,'Atur urutan',()=>arrange(groups,save,choices.find(c=>c.key===state.category)?.name))
 }
 if(state.category)all=all.filter(x=>x.categoryId===state.category)
 const multi=state.monthly||state.weekly,ds=state.weekly?week(d):dates(m),rows=matrix(all,marks,ds)
 function edit(x={}){
  form((x.id?'Edit ':'Tambah ')+noun.toLowerCase(),[
   ['name',noun,'text',x.name||''],['categoryId','Kategori',choices,x.categoryId||state.category||choices[0].key],
   ['repeat','Jadwal',['Harian','Sekali','Senin dan Kamis',...days],x.repeat||'Harian'],
   ['start','Tanggal mulai','date',x.start||(state.monthly?ds[0]:d)],
  ],v=>save(k+'Item',x.id||id(),{order:x.order??Math.max(0,...source.map(a=>a.order||0))+1,...v,...(originalNames?.has(v.categoryId)?{group:originalNames.get(v.categoryId)}:{}),end:x.end||''}))
 }
 btn(top,'＋ '+noun,()=>edit(),'primary')
 const active=multi?rows:rows.filter(r=>r.cells[+d.slice(-2)-1]!==null)
 const done=active.reduce((n,r)=>n+(multi?r.done:r.cells[+d.slice(-2)-1]),0)
 const left=multi?rows.reduce((n,r)=>n+r.left,0):active.length-done
 metrics(root,[['Selesai',done],['Belum',left],['Progres',done+left?Math.round(done*100/(done+left))+'%':'—']])
 add(root,'style','#list label input.hqTick[type=checkbox]{box-sizing:border-box;width:14px!important;height:14px!important;min-width:14px!important;min-height:14px!important;padding:0;margin:0;flex:none;accent-color:#087353}#list label.hqDayTick{display:flex;align-items:center;gap:8px;min-height:36px;cursor:pointer}')
 const labels=new Map(ds.map(day=>[day,fmt(day)]))
 function mark(parent,x,date,checked){
  const c=add(parent,'input','','hqTick')
  c.type='checkbox';c.checked=checked
  c.setAttribute('aria-label',x.name+' · '+labels.get(date))
  c.onchange=()=>{
   const value=c.checked
   state.scroll=wrap?.scrollLeft||0;state.vertical=wrap?.scrollTop||0
   safe(()=>save(k,date,{[x.id]:value},true))
  }
 }
 let wrap
 if(!active.length)add(root,'p','Belum ada jadwal. Pilih ＋ '+noun+'.')
 if(multi&&rows.length){
  add(root,'p','Geser tabel untuk melihat tanggal lain. Kolom Belum mencakup semua jadwal periode ini, termasuk hari mendatang.')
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
  `)
  wrap=add(root,'div','','hscroll checkMonth')
  const t=add(wrap,'table'),head=add(t,'tr')
  add(head,'th',noun)
  for(const date of ds){
   const cell=add(head,'th','',date===today?'now':'')
   add(cell,'small',days[new Date(date+'T12:00Z').getUTCDay()].slice(0,3))
   add(cell,'div',+date.slice(-2))
  }
  add(head,'th','Selesai');add(head,'th','Belum')
  const sets=new Map()
  for(const entry of rows){
   const group=entry.x.group
   if(!sets.has(group))sets.set(group,[])
   sets.get(group).push(entry)
  }
  for(const [group,entries] of sets){
   if(worship||!state.category){
    const section=add(t,'tr'),first=add(section,'td')
    first.style.cssText='vertical-align:middle;background:#08634f;color:white;padding:0'
    const plus=btn(first,'',()=>edit({categoryId:entries[0].x.categoryId}))
    plus.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:4px;width:100%;box-sizing:border-box;min-height:32px;padding:0 7px;margin:0;color:white;font-weight:700;border-radius:0'
    const title=add(plus,'span',group)
    title.style.cssText='min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12px'
    add(plus,'span','+').style.cssText='flex:none;font:18px/1 sans-serif'
    plus.title='Tambah '+noun.toLowerCase()+' · '+group
    plus.setAttribute('aria-label',plus.title)
    const filler=add(section,'td');filler.colSpan=ds.length+2;filler.style.background='#dff1e8'
   }
   for(const {x,cells,done,left} of entries){
   const tr=add(t,'tr')
   const cell=add(tr,'td')
   btn(cell,x.name,()=>edit(x))
   cells.forEach((v,i)=>{
    const td=add(tr,'td','',ds[i]===today?'now':'')
    if(v===null)td.textContent='–'
    else mark(add(td,'label'),x,ds[i],v===1)
   })
   add(tr,'td',done);add(tr,'td',left)
  }
  }
  wrap.scrollTop=state.vertical||0
  wrap.scrollLeft=state.scroll??(!state.weekly&&today.startsWith(m)?Math.max(0,(+today.slice(-2)-3)*42):0)
  wrap.onscroll=()=>{if(wrap.isConnected){state.scroll=wrap.scrollLeft;state.vertical=wrap.scrollTop}}
 }else if(!multi){
  for(const group of new Set(active.map(r=>r.x.group))){
   const b=box(root,group)
   if(worship)btn(b,'＋ Ibadah',()=>edit({categoryId:active.find(r=>r.x.group===group).x.categoryId}))
   for(const {x} of active.filter(r=>r.x.group===group)){
    const r=row(b),l=add(r,'label','','hqDayTick')
    mark(l,x,d,!!marks.get(d)?.[x.id]);add(l,'span',x.name)
    btn(r,'Edit',()=>edit(x))

   }
  }
 }
 function drop(x){
  if(confirm('Hapus “'+x.name+'” ('+x.group+') dari daftar dan rekap? Bisa dipulihkan di Kelola jadwal → Terhapus.')){
   const {id:key,...fields}=source.find(a=>a.id===x.id)
   safe(()=>save(k+'Item',key,{...fields,deleted:true},true))
  }
 }
 const admin=add(root,'details','','hbox')
 add(admin,'summary','Kelola jadwal')
 for(const x of all){
  const r=row(admin);add(r,'span',x.group+' · '+x.name+' · '+x.repeat+(x.end?' · Nonaktif':''))
  btn(r,'Edit',()=>edit(x))
  const stop=state.monthly&&today.startsWith(m)?today:d
  btn(r,'Hapus',()=>drop(x),'danger')
  btn(r,x.end?'Aktifkan':'Hentikan',()=>{if(confirm(x.end?'Aktifkan kembali jadwal ini?':'Hentikan mulai '+fmt(stop)+'? Centang lama tetap tersimpan.'))safe(()=>save(k+'Item',x.id,{...source.find(a=>a.id===x.id),end:x.end?'':stop},true))})
 }
 admin.open=!!state.admin
 admin.ontoggle=()=>{if(admin.isConnected)state.admin=admin.open}
 {
  const removed=data[k+'Item'].filter(x=>x.deleted)
  if(removed.length){
   const trash=add(admin,'details');add(trash,'summary','Terhapus · '+removed.length)
   for(const x of removed){
    const r=row(trash);add(r,'span',((choices.find(c=>c.key===(x.categoryId||'lama:'+(x.group||'').trim().toLowerCase()))?.name||'Tanpa kategori')+' · ')+x.name)
    btn(r,'Pulihkan',()=>safe(()=>save(k+'Item',x.id,{deleted:false},true)))
   }
  }
 }
 annual(root,state,y,worship?'Ibadah':'Checklist',['Jadwal','Selesai','Belum'],prefix=>{
  const list=matrix(all,marks,prefix)
  const done=list.reduce((n,x)=>n+x.done,0),left=list.reduce((n,x)=>n+x.left,0)
  return [done+left,done,left]
 })
 const out=row(root)
 const tag=state.weekly?ds[0]+'_'+ds[6]:m
 btn(out,'Excel '+tag,()=>download({Ceklist:sheet(all,marks,ds)},'Ceklist-'+noun+'-'+tag))
 const annualButton=btn(out,'Excel '+y,async()=>{
  annualButton.disabled=true
  try{
   const full=await yearData(k,y)
   if(!ctx.active())return
   const yearMarks=new Map(full.map(x=>[x.id,x]))
   await download(Object.fromEntries(months.map((name,i)=>[name,sheet(all,yearMarks,y+'-'+String(i+1).padStart(2,'0'))])),'Ceklist-'+noun+'-'+y)
  }catch(e){alert('Gagal memuat data tahunan. Periksa koneksi dan coba lagi.')}
  finally{annualButton.disabled=false}
 })
})}

function arrange(groups,save,selected){
 const draft=new Map([...groups].map(([g,list])=>[g,list.slice()]))
 const dlg=add(document.body,'dialog','','hdialog')
 dlg.onclose=()=>dlg.remove()
 add(dlg,'h2','Atur urutan ibadah')
 const picker=add(dlg,'select')
 picker.setAttribute('aria-label','Kategori')
 picker.style.width='100%'
 for(const group of draft.keys())add(picker,'option',group).value=group
 picker.value=draft.has(selected)?selected:draft.keys().next().value
 const list=add(dlg,'div')
 list.style.cssText='max-height:48dvh;overflow:auto;margin:10px 0'
 function paint(){
  list.replaceChildren()
  const items=draft.get(picker.value)
  items.forEach((x,i)=>{
   const line=add(list,'div')
   line.style.cssText='display:grid;grid-template-columns:1fr 42px 42px;gap:5px;align-items:center;padding:3px 0'
   add(line,'span',x.name+(x.end?' · Nonaktif':'')).style.overflowWrap='anywhere'
   for(const step of [-1,1]){
    const j=i+step
    const b=btn(line,step<0?'↑':'↓',()=>{
     if(!items[j])return
     items[i]=items[j];items[j]=x
     paint()
     const moved=list.children[j]
     moved.scrollIntoView({block:'nearest'})
     const buttons=moved.querySelectorAll('button')
     const next=buttons[step<0?0:1]
     ;(next.disabled?buttons[step<0?1:0]:next).focus({preventScroll:true})
    })
    b.disabled=!items[j]
    b.setAttribute('aria-label',(step<0?'Naikkan ':'Turunkan ')+x.name)
    b.style.cssText='padding:0;font-size:19px;min-height:40px;opacity:'+(b.disabled?'.25':'1')
   }
  })
 }
 picker.onchange=()=>{paint();list.scrollTop=0}
 paint()
 const error=add(dlg,'small','','danger'),actions=row(dlg)
 btn(actions,'Batal',()=>dlg.close())
 const submit=btn(actions,'Simpan',async()=>{
  submit.disabled=true
  try{
   const urutanIbadah=Array.from(draft.values()).flat().map(x=>x.id)
   await save('preferensi','utama',{urutanIbadah},true)
   dlg.close()
  }catch(e){error.textContent=e.message;submit.disabled=false}
 },'primary')
 dlg.showModal()
}
