import {form,id} from './inti.js'
// HAQQI · Note
export function render({el,msg,user,db,F}){
 const root=el('list'), notes=F.collection(db,'users',user.uid,'notes')
 function make(parent,tag,text='',cls=''){
  const node=document.createElement(tag)
  node.textContent=text;node.className=cls;parent.append(node);return node
 }
 function button(parent,label,fn,cls){
  const b=make(parent,'button',label,cls);b.onclick=fn;return b
 }
 make(root,'style',`
 .ntBar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
 .ntBar input{flex:1;max-width:none;min-width:130px;cursor:text;font-size:16px}
 #list .ntPrimary{background:#08654c;color:white;font-weight:600;border:0}
 .ntGrid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,265px),1fr))}
 #list .ntCard{display:flex;flex-direction:column;gap:10px;margin:0;border:1px solid #dbe7df;min-width:0}
 #list .ntPinned{background:#edfaf1;border-color:#acdac3}
 #list .ntRead{text-align:left;background:none;border:0;padding:0;flex:1;overflow-wrap:anywhere}
 .ntRead b,.ntRead span{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
 .ntRead span{white-space:pre-wrap;-webkit-line-clamp:4;line-height:1.55;color:#46645c;margin-top:5px}
 #list .ntCard .ntBar{justify-content:space-between}
 #list .ntCard .ntBar button{font-size:13px;padding:9px}
 .ntEdit input,.ntEdit textarea{display:block;cursor:text;width:100%;max-width:100%;font:inherit;color:#143c33;border:none;padding:12px 4px;background:white}
 .ntEdit input{font-size:20px;font-weight:600;border-bottom:1px solid #dbe7df;border-radius:0}
 .ntEdit textarea{line-height:1.65;min-height:30vh;resize:vertical}
 .ntEdit .ntDanger{color:#a13933;margin-left:auto}
 .ntEdit p{min-height:20px}
 #list .ntNav{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px}
 #list .ntNav button{padding:9px 3px;font-size:clamp(12px,3vw,14px);min-height:43px}
 #list .ntFolders{margin:9px 0 13px;gap:6px}
 #list .ntFolders button{font-size:13px;padding:9px 11px;overflow-wrap:anywhere}
 #list .ntEdit select{max-width:100%;padding:9px;border:1px solid #bddace;border-radius:10px;color:inherit;background:white;font-size:16px}
 .ntBadge{font-size:12px;color:#07664d;font-weight:600;overflow-wrap:anywhere}
 
 `)
 const overview=make(root,'div')
 const nav=make(overview,'div','','ntNav')
 const folders=make(overview,'div','','ntBar ntFolders')
 const bar=make(overview,'div','','ntBar')
 const search=make(bar,'input');search.type='search';search.placeholder='Cari judul atau isi…'
 button(bar,'＋ Catatan',()=>open(),'ntPrimary')
 const summary=make(overview,'p'),grid=make(overview,'div','','ntGrid')
 const editor=make(root,'article','','ntEdit');editor.hidden=true
 const folder=make(editor,'select')
 folder.setAttribute('aria-label','Folder catatan')
 const title=make(editor,'input'),body=make(editor,'textarea')
 title.placeholder='Judul (opsional)';body.placeholder='Tulis catatan…'
 title.maxLength=160;body.maxLength=30000
 for(const e of [search,title,body]){e.dir='auto';e.setAttribute('aria-label',e.placeholder)}
 const status=make(editor,'p');status.setAttribute('role','status')
 const actions=make(editor,'div','','ntBar')
 let rows=[],current=null,timer,closed=false,loading=true,busy=false
 const prefs=F.collection(db,'users',user.uid,'preferensi')
 const pref=F.doc(prefs,'utama')
 let selected='all',names=new Map(),ready=false
 const allBtn=button(nav,'Semua Catatan',()=>choose('all'))
 const pinBtn=button(nav,'Disematkan',()=>choose('pinned'))
 const create=button(nav,'＋ Buat Folder Baru',()=>editFolder())
 create.disabled=true
 function choose(k){
  selected=k;search.value='';paintFolders();draw()
 }
 function editFolder(key){
  form(key?'Ubah nama folder':'Buat Folder Baru',[['name','Nama folder','text',names.get(key)||'']],async({name})=>{
   if(name.length>40)throw Error('Nama maksimal 40 karakter.')
   const target=key||id()
   await F.runTransaction(db,async tx=>{
    const saved=(await tx.get(pref)).data()?.noteFolders||{}
    if(key&&!saved[key])throw Error('Folder sudah dihapus.')
    if(Object.entries(saved).some(([k,n])=>k!==target&&n&&n.toLowerCase()===name.toLowerCase()))throw Error('Nama folder sudah dipakai.')
    tx.set(pref,{noteFolders:{[target]:name}},{merge:true})
   })
   if(!closed)choose(target)
  })
 }
 function paintFolders(){
  allBtn.className=selected==='all'?'ntPrimary':''
  pinBtn.className=selected==='pinned'?'ntPrimary':''
  folders.replaceChildren()
  for(const [key,name] of names)button(folders,name,()=>choose(key),key===selected?'ntPrimary':'')
  if(names.has(selected)){
   const key=selected
   button(folders,'Ubah nama',()=>editFolder(key))
   button(folders,'Hapus folder',async()=>{
    if(!confirm('Hapus folder “'+names.get(key)+'”? Catatannya tetap ada di Semua Catatan.'))return
    try{await F.setDoc(pref,{noteFolders:{[key]:null}},{merge:true})}
    catch{if(!closed)msg('Gagal menghapus folder.')}
   })
  }
  folder.disabled=!ready
 }
 function options(key){
  folder.replaceChildren()
  make(folder,'option','Tanpa folder').value=''
  for(const [k,name] of names)make(folder,'option',name).value=k
  folder.value=names.has(key)?key:''
 }
 const format=new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'})
 function draw(){
  const q=search.value.trim().toLowerCase()
  const matches=rows.filter(r=>(selected==='all'||(selected==='pinned'?r.pinned:r.folder===selected))&&(r.title+' '+r.body).toLowerCase().includes(q))
  grid.replaceChildren()
  summary.textContent=loading?'Memuat…':!rows.length?'Belum ada catatan. Ketuk ＋ Catatan untuk mulai menulis.':!matches.length?'Catatan tidak ditemukan.':matches.length+' catatan · '+matches.filter(x=>x.pinned).length+' disematkan'
  for(const r of matches){
   const card=make(grid,'article','','ntCard'+(r.pinned?' ntPinned':''))
   if(names.has(r.folder))make(card,'div',names.get(r.folder),'ntBadge')
   const read=button(card,'',()=>open(r),'ntRead')
   make(read,'b',r.title||r.body.split('\n')[0]||'Tanpa judul').dir='auto'
   make(read,'span',r.title?r.body:r.body.split('\n').slice(1).join('\n')).dir='auto'
   const footer=make(card,'div','','ntBar')
   make(footer,'small',format.format(r.updated)+' WIB')
   button(footer,r.pinned?'Lepas sematan':'Sematkan',()=>{
    F.updateDoc(r.ref,{pinned:!r.pinned}).catch(()=>{if(!closed)msg('Gagal mengubah sematan.')})
   })
  }
 }
 function open(r){
  current={ref:r?.ref||F.doc(notes),exists:!!r,dirty:false,pending:0}
  el('back').textContent='← Daftar';overview.hidden=true;editor.hidden=false;remove.hidden=!r
  current.folder=r?r.folder:selected
  options(current.folder)
  title.value=r?.title||'';body.value=r?.body||''
  status.textContent='Tersimpan otomatis saat Anda menulis.'
  search.value='';body.focus()
 }
 function flush(){
  clearTimeout(timer)
  const c=current
  if(!c?.dirty)return
  if(!title.value.trim()&&!body.value.trim()){
   status.textContent=c.exists?'Isi catatan atau pilih Hapus.':'Catatan kosong tidak disimpan.'
   if(!c.exists)c.dirty=false
   return
  }
  const data={title:title.value.trim(),body:body.value,updated:Date.now()}
  if(ready)data.folder=folder.value
  c.dirty=false;c.pending++;status.textContent='Menyimpan…'
  const creating=!c.exists
  const write=c.exists?F.updateDoc(c.ref,data):F.setDoc(c.ref,{...data,pinned:selected==='pinned'})
  c.exists=true;remove.hidden=false
  write.then(()=>{
   if(current===c&&!c.dirty&&c.pending===1)status.textContent='Tersimpan'
  }).catch(()=>{
   if(current===c){if(creating)c.exists=false;c.dirty=true;status.textContent='Gagal menyimpan. Salin teks Anda sebelum keluar.'}
  }).finally(()=>{c.pending--;if(!closed&&current===c&&c.finish&&!c.pending&&!c.dirty&&!busy)close()})
 }
 function changed(){
  current.finish=false;current.dirty=true;status.textContent='Menunggu penyimpanan…'
  clearTimeout(timer);timer=setTimeout(flush,650)
 }
 folder.onchange=()=>{current.folder=folder.value;changed()}
 title.oninput=body.oninput=changed
 search.oninput=draw
 function close(){
  clearTimeout(timer);el('back').textContent='';current=null;editor.hidden=true;overview.hidden=false;draw()
 }
 button(actions,'Selesai',()=>{
  flush()
  if(current.pending){current.finish=true;status.textContent='Menunggu sinkronisasi…';return}
  if(!current.dirty)close()
 },'ntPrimary')
 const remove=button(actions,'Hapus',async()=>{
  if(busy||!confirm('Hapus catatan ini?'))return
  clearTimeout(timer);busy=true;title.disabled=body.disabled=folder.disabled=true
  for(const b of actions.children)b.disabled=true
  try{await F.deleteDoc(current.ref);close()}catch{status.textContent='Gagal menghapus catatan.'}
  finally{busy=false;folder.disabled=!ready;title.disabled=body.disabled=false;for(const b of actions.children)b.disabled=false}
 },'ntDanger')
 const leave=e=>{if(busy)return;flush();if(e.type==='beforeunload'&&(current?.dirty||current?.pending)){e.preventDefault();e.returnValue=''}}
 const guard=e=>{if(!current)return;e.preventDefault();e.stopImmediatePropagation()
  if(busy)return
  flush()
  if(current.pending){current.finish=true;status.textContent='Menunggu sinkronisasi…';return}
  if(!current.dirty||confirm('Tinggalkan perubahan yang belum tersimpan?'))close()
 }
 el('login').addEventListener('click',guard,true)
 el('back').addEventListener('click',guard,true)
 const protect=e=>{
  if(!current)return
  if(!busy)flush()
  if(busy||current.pending||current.dirty){
   e.preventDefault()
   if(current.pending)status.textContent='Tunggu sampai tersimpan, lalu pilih menu lagi.'
  }
 }
 window.addEventListener('haqqi-leave',protect)
 window.addEventListener('beforeunload',leave)
 document.addEventListener('visibilitychange',leave)
 msg('');paintFolders();draw()
 const stopFolders=F.onSnapshot(prefs,s=>{
  if(closed)return
  const saved=s.docs.find(x=>x.id==='utama')?.data().noteFolders||{}
  names=new Map(Object.entries(saved).filter(([,n])=>typeof n==='string'&&n).sort((a,b)=>a[1].localeCompare(b[1],'id')))
  ready=true;create.disabled=false
  if(selected!=='all'&&selected!=='pinned'&&!names.has(selected))selected='all'
  paintFolders()
  options(current?.folder)
  if(!current)draw()
 },()=>{if(!closed)msg('Folder gagal dimuat. Catatan tetap bisa dibuka.')})
 const stop=F.onSnapshot(notes,s=>{
  loading=false
  rows=s.docs.map(doc=>({...doc.data(),ref:doc.ref})).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.updated-a.updated)
  if(!current)draw()
 },()=>msg('Catatan gagal dimuat. Periksa koneksi dan izin Firestore.'))
 return ()=>{if(!busy)flush();closed=true;stopFolders();stop();document.querySelector('.hdialog')?.close();el('back').textContent='';el('login').removeEventListener('click',guard,true);clearTimeout(timer);el('back').removeEventListener('click',guard,true);window.removeEventListener('haqqi-leave',protect);window.removeEventListener('beforeunload',leave);document.removeEventListener('visibilitychange',leave)}
}