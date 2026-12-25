// HAQQI Tasbih 2.0 — existing documents: users/{uid}/tasbih/{id}
const colors=['#08654c','#2759a2','#934a20','#754492']
const pad=n=>String(n).padStart(2,'0')
function element(parent,tag,text='',cls=''){
 const e=document.createElement(tag);e.textContent=text;e.className=cls;parent.append(e);return e
}
function button(parent,label,fn,cls=''){
 const b=element(parent,'button',label,cls);b.onclick=fn;return b
}
function number(s){return /^\d{1,12}$/.test(s)?Number(s):null}
function queryNumber(label,n){
 const x=prompt(label,n);if(x===null)return null
 const v=number(x.trim());if(v===null)alert('Masukkan 0 sampai 12 digit angka.');return v
}
function period(data,prefix){
 return Object.entries(data).reduce((sum,[k,v])=>sum+(/^\d{4}-\d\d-\d\d$/.test(k)&&k.startsWith(prefix)&&typeof v==='number'?v:0),0)
}
const css=`
#list button{touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none}
.hqbar{display:flex;gap:6px;flex-wrap:wrap;justify-content:center;margin:10px 0}
.hqbar button,.hqt button{font-size:14px;padding:10px}
#list .hqcard{text-align:center;border:1px solid #dce9e3;border-top:4px solid var(--ink);padding:14px;color:var(--ink)}
.hqcard h3{margin:3px 0;font-size:21px}
.hqcard .count{font-size:clamp(26px,9vw,48px);font-weight:700;color:inherit;border:0;width:100%;padding:14px 0;overflow-wrap:anywhere}
.hqcounter{display:grid;grid-template-columns:46px minmax(0,1fr) 46px;align-items:center}
.hqcounter button:not(.count){border-radius:50%;padding:0;height:46px;font-size:24px}
.hqcard progress{display:block;margin:8px auto;width:85%;height:8px;accent-color:var(--ink)}
#list .focus{position:fixed;inset:0;z-index:100;background:white;border-radius:0;margin:0;display:flex;flex-direction:column;overflow:auto;padding:6vh 16px;touch-action:manipulation;user-select:none}
.focus .hqcounter{flex:1}.focus .count{height:100%;font-size:clamp(36px,14vw,100px)}
.focus .count:hover{background:transparent}body:has(.hqcard.focus){overflow:hidden}
.hqscroll{overflow:auto;max-height:60vh;background:white;border-radius:16px}
.hqt{border-collapse:separate;border-spacing:0;width:100%;text-align:center;font-size:14px}
.hqt td,.hqt th{padding:8px;border-bottom:1px solid #e2eee9;min-width:66px;overflow-wrap:anywhere}
.hqt th,.hqt td:first-child{background:#e4f4ed;position:sticky;top:0}
.hqt td:first-child,.hqt th:first-child{left:0}.hqt th{z-index:2}.hqt th:first-child{z-index:3}
.hqt button{border:0;color:#07684d;text-decoration:underline}
.hqedit{width:min(92vw,390px);border:0;border-radius:18px;color:#143c33;padding:22px}
.hqedit::backdrop{background:#082c2580}.hqedit input,.hqedit select{width:100%;display:block;margin:5px 0 12px;padding:10px;border:1px solid #d5e2dc;border-radius:10px;font:inherit}
`
export function setup({el}){el('add').onclick=null}
export function render({el,msg,day,user,db,F,date,now,active}){
 const d=day.value,root=el('list'),collection=F.collection(db,'users',user.uid,'tasbih')
 const month=d.slice(0,7),year=d.slice(0,4)
 let docs=[],focus='',view='day',dialog,closed=false
 const history=new Map(),pending=new Map()
 const valid=()=>!closed&&active()&&day.value===d
 const fail=()=>{if(valid())alert('Perubahan belum tersimpan. Periksa internet atau muat ulang data terbaru.')}
 function edit(doc){
  const v=doc?.data()||{}
  dialog=element(root,'dialog','','hqedit')
  const form=element(dialog,'form')
  element(form,'h3',doc?'Atur dzikir':'Tambah dzikir')
  function field(title,val){
   const i=element(element(form,'label',title),'input');i.value=val;return i
  }
  const name=field('Nama dzikir',v.nama||'');name.required=true;name.maxLength=80
  const sub=field('Subjudul (opsional)',v.sub||'');sub.maxLength=160
  const target=field('Target harian (opsional)',v.target||'');target.inputMode='numeric'
  const color=element(element(form,'label','Warna'),'select')
  ;['Hijau','Biru','Oranye','Ungu'].forEach((x,i)=>element(color,'option',x).value=i)
  color.value=v.color||0
  const bar=element(form,'div','','hqbar')
  button(bar,'Batal',()=>dialog.close()).type='button'
  const save=element(bar,'button','Simpan')
  form.onsubmit=async e=>{
   e.preventDefault()
   const t=number(target.value.trim()||'0')
   if(!name.value.trim()||t===null)return alert('Periksa nama dan angka target.')
   const obj={nama:name.value.trim(),sub:sub.value.trim(),target:t,color:+color.value}
   save.disabled=true
   try{if(doc)await F.updateDoc(doc.ref,obj);else await F.addDoc(collection,{...obj,order:Date.now()});dialog.close()}
   catch{fail();save.disabled=false}
  }
  dialog.onclose=()=>dialog.remove();dialog.showModal()
 }
 el('add').onclick=()=>edit()
 function setValue(doc,key,value,expected){
  if(!valid()||value===null||value===expected)return
  const k=doc.id+'/'+key
  if(pending.has(k))return alert('Tunggu hitungan tersimpan dahulu.')
  pending.set(k,true)
  F.runTransaction(db,async tx=>{
   const s=await tx.get(doc.ref)
   if((s.data()[key]||0)!==expected)throw Error('changed')
   tx.update(doc.ref,{[key]:value})
  }).then(()=>history.set(k,[value,expected])).catch(fail).finally(()=>pending.delete(k))
 }
 function change(id,delta){
  if(!valid()||date()!==now)return
  const doc=docs.find(x=>x.id===id);if(!doc)return
  const n=doc.data()[d]||0,k=id+'/'+d
  if(delta<0){if(n>0)setValue(doc,d,n-1,n);return}
  if(pending.has(k))return
  history.set(k,[n+1,n])
  F.updateDoc(doc.ref,{[d]:F.increment(1)}).catch(fail)
 }
 function toggle(id){focus=focus?'':id;paint()}
 function keydown(e){if(e.key==='Escape'&&focus)toggle('')}
 document.addEventListener('keydown',keydown)
 function card(doc,i){
  const v=doc.data(),n=v[d]||0,id=doc.id
  const a=element(root,'article','','hqcard'+(focus?' focus':''))
  a.style.setProperty('--ink',colors[v.color]||colors[0])
  element(a,'h3',v.nama)
  if(v.sub)element(a,'small',v.sub)
  if(focus)element(a,'div',d)
  const row=element(a,'div','','hqcounter')
  button(row,'−',()=>change(id,-1))
  button(row,n,()=>change(id,1),'count')
  button(row,'+',()=>change(id,1))
  if(v.target){
   const p=element(a,'progress');p.max=v.target;p.value=n
   element(a,'small',(n>=v.target?'Tercapai · ':'')+n+' / '+v.target)
  }
  const bar=element(a,'div','','hqbar')
  button(bar,'Urungkan',()=>{
   const h=history.get(id+'/'+d)
   if(!h||h[0]!==n)return alert('Tidak ada perubahan terakhir yang bisa diurungkan.')
   setValue(doc,d,h[1],n)
  })
  button(bar,focus?'Tutup':'Layar penuh',()=>toggle(id))
  if(focus){a.onclick=e=>{if(!e.target.closest('button'))change(id,1)};return}
  button(bar,'Edit angka',()=>setValue(doc,d,queryNumber(v.nama+' · '+d,n),n))
  const details=element(a,'details')
  element(details,'summary','Pengaturan')
  const tools=element(details,'div','','hqbar')
  button(tools,'Ubah',()=>edit(doc))
  if(i)button(tools,'Naik ↑',()=>{
   const copy=[...docs];copy.splice(i,1);copy.splice(i-1,0,doc)
   const batch=F.writeBatch(db);copy.forEach((item,j)=>batch.update(item.ref,{order:j}));batch.commit().catch(fail)
  })
  button(tools,'Reset',()=>{if(confirm('Nolkan '+v.nama+' pada '+d+'?'))setValue(doc,d,0,n)})
  button(tools,'Hapus',()=>{if(confirm('Hapus '+v.nama+' beserta SELURUH riwayatnya secara permanen?'))F.deleteDoc(doc.ref).catch(fail)})
 }
 function report(){
  const annual=view==='year',prefix=annual?year:month
  const wrap=element(root,'div','','hqscroll'),table=element(wrap,'table','','hqt')
  const head=element(table,'tr')
  for(const label of [annual?'Bulan':'Tgl',...docs.map(x=>x.data().nama)])element(head,'th',label)
  const rows=[[annual?'Bulan':'Tanggal',...docs.map(x=>x.data().nama)]]
  const limit=annual?12:new Date(+year,+month.slice(5),0).getDate()
  for(let i=1;i<=limit;i++){
   const key=prefix+'-'+pad(i)
   const tr=element(table,'tr');element(tr,'td',pad(i))
   const cells=[key]
   for(const doc of docs){
    const v=doc.data(),n=annual?period(v,key):v[key]||0
    cells.push(n)
    const td=element(tr,'td')
    if(annual||key>date())td.textContent=key>date().slice(0,key.length)?'–':n
    else button(td,n,()=>setValue(doc,key,queryNumber(v.nama+' · '+key,n),n))
   }
   rows.push(cells)
  }
  const total=['Total',...docs.map(x=>period(x.data(),prefix))];rows.push(total)
  const end=element(table,'tr');total.forEach(v=>element(end,'td',v))
  button(root,'Unduh CSV · '+prefix,()=>{
   const csv=rows.map(r=>r.map(x=>'"'+String(x).replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n')
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));a.download='HAQQI-Tasbih-'+prefix+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  })
 }
 function paint(){
  if(!valid())return
  const scroll=root.querySelector('.hqscroll')
  const open=dialog?.open?dialog:null
  for(const child of [...root.children])if(child!==open)child.remove()
  element(root,'style',css)
  if(!docs.some(x=>x.id===focus))focus=''
  if(focus){card(docs.find(x=>x.id===focus));return}
  const bar=element(root,'div','','hqbar')
  for(const [key,label] of [['day','Harian'],['month','Bulanan'],['year','Tahunan']]){
   const b=button(bar,label,()=>{view=key;paint()})
   if(view===key)b.style.cssText='background:#08654c;color:white'
  }
  msg(!docs.length?'Tambahkan dzikir pertama Anda.':view==='day'?(d===date()?'Ketuk angka untuk menambah · Hari baru mulai pukul 00.00 WIB.':'Mengedit rekap tanggal '+d):view==='month'?'Rekap '+month+' · Ketuk angka untuk mengedit.':'Rekap tahun '+year)
  if(view==='day')docs.forEach(card)
  else if(docs.length){report();const next=root.querySelector('.hqscroll');if(scroll){next.scrollTop=scroll.scrollTop;next.scrollLeft=scroll.scrollLeft}}
 }
 msg('Memuat rekap…')
 const unsub=F.onSnapshot(collection,s=>{
  docs=[...s.docs].sort((a,b)=>(a.data().order||0)-(b.data().order||0)||a.id.localeCompare(b.id))
  paint()
 },()=>{if(valid())msg('Gagal membaca data Tasbih. Periksa izin Firestore.')})
 return ()=>{closed=true;unsub();document.removeEventListener('keydown',keydown);dialog?.remove();el('add').onclick=null}
}
