import {periods} from './planner.js'
// HAQQI Tasbih 3.1 — existing documents: users/{uid}/tasbih/{id}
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
 const root=el('list'),collection=F.collection(db,'users',user.uid,'tasbih')
 let d=date(),month=d.slice(0,7),year=d.slice(0,4),selected='',drawer='',loaded=false,error=''
 const rec={date:d,mode:'Bulanan'}
 const pref='haqqi.tasbih.'+user.uid
 try{selected=localStorage.getItem(pref)||''}catch{}
 function choose(id){selected=id;try{localStorage.setItem(pref,id)}catch{}drawer='';view='day';paint()}
 let docs=[],focus='',view='day',dialog,closed=false
 const history=new Map(),pending=new Map()
 const valid=()=>!closed&&active()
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
  const bar=element(form,'div','','hqbar')
  button(bar,'Batal',()=>dialog.close()).type='button'
  const save=element(bar,'button','Simpan')
  form.onsubmit=async e=>{
   e.preventDefault()
   const t=number(target.value.trim()||'0')
   if(!name.value.trim()||t===null)return alert('Periksa nama dan angka target.')
   const obj={nama:name.value.trim(),sub:sub.value.trim(),target:t}
   if(F.hybrid&&!navigator.onLine){
    const ref=doc?.ref||F.doc(collection)
    const write=doc?F.updateDoc(ref,obj):F.setDoc(ref,{...obj,order:Date.now()})
    write.catch(fail)
    if(!doc)selected=ref.id
    dialog.close();return
   }
   save.disabled=true
   try{if(doc)await F.updateDoc(doc.ref,obj);else {const added=await F.addDoc(collection,{...obj,order:Date.now()});if(valid())choose(added.id)};dialog.close()}
   catch{fail();save.disabled=false}
  }
  dialog.onclose=()=>dialog.remove();dialog.showModal()
 }
 el('add').onclick=()=>edit()
 function setValue(doc,key,value,expected){
  if(navigator.onLine===false)return alert('Mengubah angka secara manual memerlukan internet. Tombol tambah tetap bisa digunakan.')
  if(!valid()||value===null||value===expected)return
  const k=doc.id+'/'+key
  if(pending.has(k))return alert('Tunggu hitungan tersimpan dahulu.')
  pending.set(k,true)
  F.runTransaction(db,async tx=>{
   const s=await tx.get(doc.ref)
   if((s.data()[key]||0)!==expected)throw Error('changed')
   tx.update(doc.ref,{[key]:value,changedAt:Date.now()})
  }).then(()=>history.set(k,[value,expected])).catch(fail).finally(()=>pending.delete(k))
 }
 function report(span){
  const annual=view==='year',prefix=annual?year:rec.monthly?month:span.length===1?span[0]:span[0]+'_'+span[6]
  const wrap=element(root,'div','','hqscroll'),table=element(wrap,'table','','hqt')
  const head=element(table,'tr')
  for(const label of [annual?'Bulan':'Tgl',...docs.map(x=>x.data().nama)])element(head,'th',label)
  const rows=[[annual?'Bulan':'Tanggal',...docs.map(x=>x.data().nama)]]
  const limit=annual?12:span.length
  for(let i=1;i<=limit;i++){
   const key=annual?prefix+'-'+pad(i):span[i-1]
   const tr=element(table,'tr');element(tr,'td',annual||rec.monthly?pad(i):key.slice(5).split('-').reverse().join('/'))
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
  const total=['Total',...docs.map(x=>{const v=x.data();return annual?period(v,prefix):span.reduce((n,key)=>n+(v[key]||0),0)})];rows.push(total)
  const end=element(table,'tr');total.forEach(v=>element(end,'td',v))
  const saveExcel=button(root,'Unduh Excel (.xlsx) · '+prefix,async()=>{
   saveExcel.disabled=true
   try{
    const {download}=await import('./ekspor.js?v=4')
    download({Tasbih:rows},'Tasbih-'+prefix)
   }catch(err){alert('Ekspor gagal. '+err.message)}
   finally{saveExcel.disabled=false}
  })
 }
 const styles=css+`
 body{overflow:hidden}
 #list{position:fixed;inset:0;z-index:50;background:#f5f8f5;color:#143c33;overflow:auto;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);font-family:Arial,sans-serif}
 .tc{height:100%;min-height:300px;max-width:680px;margin:auto;display:flex;flex-direction:column;padding:8px 15px 14px}
 #list .tc button,#list .sheet button{border:0;background:transparent;padding:0;color:#08735a;min-width:40px;min-height:44px;font-size:24px;border-radius:12px}
 .tbar{display:flex;align-items:center;gap:2px}
 .tname{flex:1;font-size:19px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-left:6px}
 #list .tc .digit{flex:1;font-weight:bold;color:#063e32;line-height:1;letter-spacing:-.035em}
 #list .tc .delta{width:100%;background:#08735a;color:white;border-radius:100px;font-size:42px;font-weight:bold;height:12dvh;margin:4px 0}
 #list .tc .minus{height:7dvh;font-size:28px}
 #list .tc button{opacity:1;transform:none;transition:none;animation:none;font-variant-numeric:tabular-nums;-webkit-tap-highlight-color:transparent}
 .tc small{text-align:center;color:#4e4e57;font-size:13px;margin:9px 0 2px;font-style:italic}
 .shade{position:fixed;inset:0;background:#0009;z-index:4}
 .sheet{position:absolute;inset:0 auto 0 0;width:min(66%,340px);overflow:auto;background:#f5f8f5;border-radius:0 24px 24px 0;padding:18px 12px}
 .sheet.right{inset:0 0 0 auto;border-radius:24px 0 0 24px}
 #list .sheet button{display:flex;width:100%;align-items:center;justify-content:space-between;font-size:16px;padding:12px 6px;gap:8px;overflow-wrap:anywhere;text-align:left;color:#21222b;min-height:54px}
 #list .sheet button:hover{background:#e2f6ed}
 .sheet b{color:#535c71;font-weight:400}
 .sheet button:first-child{font-weight:700}
 .hqscroll{margin:12px}
 `
 function roll(){
  if(!valid())return
  const today=date()
  if(today!==d){d=today;day.max=day.value=d;drawer='';view='day';dialog?.close();paint()}
 }
 function hit(){
  if(!valid())return
  roll()
  const doc=docs.find(x=>x.id===selected)
  if(!doc)return
  const k=doc.id+'/'+d,n=doc.data()[d]||0
  if(pending.has(k))return alert('Tunggu perubahan sebelumnya tersimpan.')
  history.set(k,[n+1,n])
  F.updateDoc(doc.ref,{[d]:F.increment(1),changedAt:Date.now()}).catch(fail)
 }
 let refresh
 const fmt=new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeStyle:'medium',timeZone:'Asia/Jakarta'})
 function paint(){
  refresh=null
  if(!valid())return
  for(const child of [...root.children])if(child!==dialog||!dialog?.open)child.remove()
  element(root,'style',styles)
  if(error||!loaded||!docs.length){
   const box=element(root,'article')
   element(box,'h2','Tasbih Digital')
   element(box,'p',error||(!loaded?'Memuat hitungan…':'Tambahkan dzikir pertama Anda.'))
   if(loaded&&!error)button(box,'＋ Tambah dzikir',()=>edit())
   return
  }
  if(view!=='day'){
   const bar=element(root,'div','','hqbar')
   button(bar,'← Penghitung',()=>choose(selected))
   const span=periods(root,rec,{date},paint,['Harian','Mingguan','Bulanan','Tahunan'],'Bulanan',date())
   view=rec.mode==='Tahunan'?'year':'month'
   month=rec.date.slice(0,7);year=month.slice(0,4)
   report(span);return
  }
  let doc=docs.find(x=>x.id===selected)||docs[0],v=doc.data(),n=v[d]||0,key=d
  selected=doc.id
  const box=element(root,'div','','tc')
  const top=element(box,'div','','tbar')
  function icon(text,title,fn){const b=button(top,text,fn);b.title=title;b.setAttribute('aria-label',title)}
  icon('☰','Daftar dzikir',()=>{drawer='left';paint()})
  element(top,'div',v.nama,'tname')
  const reset=()=>{if(confirm('Reset hitungan '+v.nama+' tanggal '+key+'?'))setValue(doc,key,0,n)}
  icon('↻','Reset hari ini',reset)
  icon('✎','Ubah dzikir',()=>edit(doc))
  icon('⋮','Pilihan',()=>{drawer='right';paint()})
  if(v.sub||v.target)element(box,'small',[v.sub,v.target?'Target '+v.target:''].filter(Boolean).join(' · '))
  const digit=button(box,n,hit,'digit')
  const resize=()=>digit.style.fontSize='min('+Math.min(36,145/String(n).length)+'vw,34dvh,230px)'
  resize()
  button(box,'+',hit,'delta')
  button(box,'−',()=>{roll();if(key===d&&n)setValue(doc,key,n-1,n)},'delta minus')
  const label=element(box,'small')
  const stamp=t=>'Terakhir diubah '+(t?fmt.format(t)+' WIB':'—')
  label.textContent=stamp(v.changedAt)
  if(!drawer)refresh=()=>{
   const next=docs.find(x=>x.id===selected)
   if(!next||key!==d||error||view!=='day'||drawer)return false
   const data=next.data(),value=data[d]||0
   if(data.nama!==v.nama||data.target!==v.target||data.sub!==v.sub)return false
   const old=n
   if(data.changedAt!==v.changedAt){
    const text=stamp(data.changedAt)
    if(text!==label.textContent)label.textContent=text
   }
   doc=next;v=data;n=value
   if(old!==n){
    digit.textContent=n
    if(String(old).length!==String(n).length)resize()
   }
   return true
  }
  if(!drawer)return
  const shade=element(root,'div','','shade')
  shade.onclick=e=>{if(e.target===shade){drawer='';paint()}}
  const side=element(shade,'div','','sheet '+drawer)
  if(drawer==='left'){
   button(side,'＋ Tambah dzikir',()=>{drawer='';paint();edit()})
   for(const x of docs)element(button(side,x.data().nama,()=>choose(x.id)),'b',x.data()[d]||0)
  }else{
   button(side,'Edit angka',()=>{drawer='';paint();setValue(doc,key,queryNumber(v.nama+' · '+key,n),n)})
   button(side,'Urungkan',()=>{drawer='';paint();const h=history.get(doc.id+'/'+key);if(h&&h[0]===n)setValue(doc,key,h[1],n);else alert('Belum ada perubahan yang bisa diurungkan.')})
   button(side,'Rekap',()=>{drawer='';rec.date=d;rec.mode='Bulanan';view='month';paint()})
   const i=docs.indexOf(doc)
   if(i>0)button(side,'Naik satu urutan',()=>{const items=[...docs];items.splice(i,1);items.splice(i-1,0,doc);const b=F.writeBatch(db);items.forEach((x,j)=>b.update(x.ref,{order:j}));drawer='';b.commit().catch(fail)})
   button(side,'Hapus dzikir',()=>{if(confirm('Hapus '+v.nama+' dan seluruh riwayatnya?')){drawer='';F.deleteDoc(doc.ref).catch(fail)}})
  }
 }
 function escape(e){if(e.key==='Escape'&&drawer){drawer='';paint()}}
 document.addEventListener('keydown',escape)
 let timer
 function schedule(){
  clearTimeout(timer)
  roll()
  if(valid())timer=setTimeout(schedule,86400000-(Date.now()+7*3600000)%86400000+5)
 }
 schedule()
 const events=['visibilitychange','pageshow','focus']
 for(const event of events)window.addEventListener(event,schedule,true)
 paint()
 const unsub=F.onSnapshot(collection,s=>{
  loaded=true
  docs=[...s.docs].sort((a,b)=>(a.data().order||0)-(b.data().order||0)||a.id.localeCompare(b.id))
  if(!valid())return
  roll();if(!refresh?.())paint()
 },()=>{error='Gagal membaca data. Periksa koneksi dan izin Firestore.';paint()})
 return ()=>{closed=true;clearTimeout(timer);unsub();document.removeEventListener('keydown',escape);for(const event of events)window.removeEventListener(event,schedule,true);dialog?.remove();el('add').onclick=null}
}
