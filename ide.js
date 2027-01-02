import {form,id} from './inti.js'
// Dua daftar ringkas tetap aktif agar sematan dan simpan offline langsung terlihat.
// Tambahkan paling banyak satu kueri berdasarkan filter yang dipilih.
function noteFeed(F,notes,receive,onError){
 let partial=!!F.limit&&!F.hasCollection?.(notes),closed=false
 const parts=new Map(),stops=[]
 let stopFilter,filterKey=''
 const pages=[]
 let tail,waiting=false
 function setPage(index,docs){
  const last=docs.at(-1)
  const boundary=docs.length===40?JSON.stringify([last.id,last.get?.('updated')??last.data().updated]):null
  if(pages[index].boundary!==boundary){
   // Saat urutan berubah, buang halaman turunan agar tidak ada celah antarhalaman.
   for(const page of pages.splice(index+1)){
    parts.delete(page.key)
    page.stop?.(true)
   }
   pages[index].boundary=boundary
  }
  if(index===pages.length-1){tail=boundary?last:null;waiting=false}
  parts.set(pages[index].key,docs)
 }
 function older(){
  if(!partial||closed||waiting||!tail||!F.startAfter)return
  const cursor=tail,index=pages.length
  const key='older:'+pages[index-1].boundary
  const page={key}
  pages.push(page)
  waiting=true
  page.stop=F.onSnapshot(F.query(notes,F.orderBy('updated','desc'),F.startAfter(cursor),F.limit(40)),s=>{
   if(closed||!partial||pages[index]!==page)return
   setPage(index,s.docs)
   publish()
  },err=>{
   if(pages[index]!==page)return
   for(const child of pages.splice(index)){parts.delete(child.key);child.stop?.(true)}
   waiting=false;tail=null;publish();onError(err)
  },notes.path+'@!'+key)
 }
 function publish(){
  if(!parts.has('latest')||!parts.has('pins'))return
  const docs=new Map()
  for(const list of parts.values())for(const doc of list)docs.set(doc.id,doc)
  receive({docs:[...docs.values()]})
 }
 function listen(key,...args){
  return F.onSnapshot(F.query(notes,...args),snap=>{
   if(closed||!partial||key!=='latest'&&key!=='pins'&&filterKey!==key)return
   if(key==='latest')setPage(0,snap.docs)
   else parts.set(key,snap.docs)
   publish()
  },onError,notes.path+'@!'+key)
 }
 function filter(field,value){
  if(!partial||closed)return
  const key=field?'eq:'+JSON.stringify([field,value]):''
  if(key===filterKey)return
  stopFilter?.(true)
  stopFilter=null
  parts.delete(filterKey)
  filterKey=key
  if(field)stopFilter=listen(key,F.where(field,'==',value))
  else publish()
 }
 function clear(){
  stopFilter?.(true)
  stopFilter=null
  for(const stop of stops.splice(0))stop()
  for(const page of pages.splice(0))page.stop?.(true)
  parts.clear()
 }
 function all(){
  if(closed)return
  partial=false
  clear()
  stops.push(F.onSnapshot(notes,receive,onError))
 }
 function start(){
  if(!partial)return all()
  pages.push({key:'latest'})
  stops.push(listen('latest',F.orderBy('updated','desc'),F.limit(40)))
  stops.push(listen('pins',F.where('pinned','==',true)))
 }
 return {start,filter,all,older,get canPage(){return !!(partial&&tail&&!waiting&&F.startAfter)},get partial(){return partial},stop(){closed=true;clear()}}
}

export function render({el,msg,user,db,F,historyUI,xp}){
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
 #list .ntEdit :is(input,textarea):focus{outline:none;border-color:transparent;box-shadow:none;caret-color:#08654c}
 #list .ntEdit input:focus{border-bottom-color:#b3dccc}
 #panel #list :is(.ntBar,.ntNav) button,#panel #list .ntEdit select,#panel:has(.ntEdit) #back{
   min-height:32px;padding:4px 8px;font-size:12px;line-height:1.25;border-radius:9px
 }
 #panel #list .ntNav button{font-size:clamp(11px,3vw,12px);padding:4px 2px}
 #panel #list .ntEdit select{padding:3px 6px;font-size:13px}
 #panel #list .ntEdit .ntBar{margin:4px 0 0}
 #panel #list .ntFolders:empty{margin:6px 0}
 @media(forced-colors:active){#list .ntEdit :is(input,textarea):focus{outline:1px solid Highlight}}
 .ntBadge{font-size:12px;color:#07664d;font-weight:600;overflow-wrap:anywhere}
 
 #list .ntGrid{display:block;columns:2;column-gap:8px;padding-bottom:54px}
 @media(min-width:630px){#list .ntGrid{columns:3;column-gap:12px}}
 @media(min-width:990px){#list .ntGrid{columns:4}}
 #panel #list .ntGrid .ntCard{display:inline-flex;vertical-align:top;break-inside:avoid;width:100%;gap:5px;margin:0 0 8px;padding:11px 10px 4px;border:1px solid #cbdcd4;border-radius:13px;box-shadow:none}
 #list .ntRead{width:100%;color:inherit;min-width:0;min-height:28px;border-radius:0;font-size:13px;line-height:1.32}
 #list .ntRead b{font-size:14px;font-weight:600}
 #list .ntRead span{font-size:12px;line-height:1.32;-webkit-line-clamp:10;overflow-wrap:anywhere;margin:0}
 #list .ntRead b+span{margin-top:6px}
 #panel #list .ntCard .ntBar{margin:0;gap:1px}
 #list .ntCard small{font-size:10px;color:#587367}
 #panel #list .ntCard .ntBar button{display:grid;place-items:center;width:32px;height:32px;padding:0;border:none;background:transparent;font-size:0;color:#497464}
 #list .ntCard .ntBar button:before{content:"";width:16px;height:16px;background:currentColor;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M7 3h10v7l3 5H4l3-5zM12 15v7' fill='none' stroke='black' stroke-width='2' stroke-linejoin='round'/%3E%3C/svg%3E") center/contain no-repeat}
 #panel #list .ntPinned .ntBar button{background:#d7efe2;border-radius:50%;color:#075542}
 #panel #list .ntEdit{background:transparent;box-shadow:none;border:0;padding:4px;margin-top:5px}
 #panel:has(.ntEdit:not([hidden])) #title{display:none}
 #panel #list .ntEdit :is(input,textarea){background:transparent;border:none;box-shadow:none;outline:none;padding:6px 0;line-height:1.35;caret-color:#08654c}
 #panel #list .ntEdit input{font-size:18px;font-weight:500;margin-top:8px}
 #panel #list .ntEdit textarea{font-size:14px;min-height:40dvh;resize:none}
 #panel #list .ntEdit p{font-size:11px;min-height:14px;margin:5px 0}
 #panel #list .ntEdit select{background:transparent;border:none;padding:0;font-size:12px}
 #panel:has(.ntEdit) #back{background:transparent;border:none;padding-left:0}
 #list .ntBadge{font-size:11px}
 @media(min-width:630px){#list .ntRead span{font-size:13px}#panel #list .ntEdit textarea{font-size:15px}}
 @media(forced-colors:active){#panel #list .ntEdit :is(input,textarea):focus{outline:1px solid Highlight}}
 `)
 make(root,'style',`
 #list .ideaFilters[hidden],#list .ideaMeta[hidden]{display:none!important}
 #panel #list .ntEdit:has(.ideaMeta[hidden])>textarea{min-height:48dvh}
 #list .ideaFilters{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
 #list .ideaFilters select{flex:1 1 120px;min-width:0;width:0;padding:6px;font-size:13px}
 #list .ideaMeta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:10px 0}
 #list .ideaMeta label{font-size:12px;min-width:0;display:block}
 #list .ideaMeta label:last-child{grid-column:1/-1}
 #panel #list .ntEdit .ideaMeta :is(select,input,textarea){display:block;box-sizing:border-box;width:100%;min-width:0;min-height:38px;padding:6px 8px;border:1px solid #839b9066;border-radius:9px;font:inherit;font-size:14px;margin:3px 0 0;color:inherit}
 #panel #list .ntEdit .ideaMeta textarea{min-height:60px}
 #panel #list .ntEdit .ideaMeta :focus{border-color:#299473}
 #panel #list .ntEdit>textarea{min-height:20dvh}
 #list .ideaInfo{font-size:11px;line-height:1.4;overflow-wrap:anywhere;color:var(--navFg)}
 #list .ideaNext{font-size:12px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
 @media(min-width:760px){#list .ideaMeta{grid-template-columns:repeat(4,minmax(0,1fr))}}
 `)
 const overview=make(root,'div')
 let plain=false
 const isNote=r=>r.kind==='note'||(!r.kind&&!r.ideaStage&&!r.ideaRank&&!r.ideaNext&&!r.ideaCategory)
 const tabs=make(overview,'div','','ntBar')
 const ideasTab=button(tabs,'Ide',()=>switchTab(false),'ntPrimary')
 const notesTab=button(tabs,'Catatan',()=>switchTab(true))
 function switchTab(value){
  plain=value
  ideasTab.className=plain?'':'ntPrimary'
  notesTab.className=plain?'ntPrimary':''
  allBtn.textContent=plain?'Semua Catatan':'Semua Ide'
  addEntry.textContent=plain?'＋ Catatan':'＋ Ide'
  search.placeholder=plain?'Cari judul atau isi…':'Cari ide atau langkah…'
  filters.hidden=plain
  stageFilter.value=rankFilter.value=catFilter.value=''
  choose('all')
 }
 const nav=make(overview,'div','','ntNav')
 const folders=make(overview,'div','','ntBar ntFolders')
 const bar=make(overview,'div','','ntBar')
 const search=make(bar,'input');search.type='search';search.placeholder='Cari ide atau langkah…'
 const addEntry=button(bar,'＋ Ide',()=>open(),'ntPrimary')
 const stages=['Ide baru','Dipertimbangkan','Dikerjakan','Selesai']
 const priorities=['Tinggi','Sedang','Rendah']
 function list(parent,label,values,empty){
  const s=make(parent,'select')
  s.setAttribute('aria-label',label)
  make(s,'option',empty).value=''
  for(const v of values)make(s,'option',v).value=v
  return s
 }
 const filters=make(overview,'div','','ideaFilters')
 const stageFilter=list(filters,'Filter status',stages,'Semua status')
 const rankFilter=list(filters,'Filter prioritas',priorities,'Semua prioritas')
 const catFilter=list(filters,'Filter kategori',[],'Semua kategori')
 for(const f of [stageFilter,rankFilter,catFilter])f.onchange=draw
 button(filters,'Reset',()=>{stageFilter.value=rankFilter.value=catFilter.value='';choose('all')})
 const xpLabel=make(overview,'small')
 const summary=make(overview,'p')
 const editor=make(root,'article','','ntEdit');editor.hidden=true
 const folder=make(editor,'select')
 folder.setAttribute('aria-label','Folder catatan')
 const title=make(editor,'input'),body=make(editor,'textarea')
 title.placeholder='Judul ide';body.placeholder='Deskripsi ide atau catatan'
 title.maxLength=160;body.maxLength=30000
 for(const e of [search,title,body]){e.dir='auto';e.setAttribute('aria-label',e.placeholder)}
 const meta=make(editor,'div','','ideaMeta')
 function field(label){
  return make(meta,'label',label)
 }
 const stage=list(field('Status'),'Status',stages,'Tanpa status')
 const rank=list(field('Prioritas'),'Prioritas',priorities,'Tanpa prioritas')
 const category=make(field('Kategori'),'input')
 category.placeholder='Ketik atau pilih';category.maxLength=80
 category.setAttribute('list','ideaSuggestions')
 const suggestions=make(editor,'datalist');suggestions.id='ideaSuggestions'
 const created=make(field('Tanggal pencatatan'),'input');created.type='date'
 const next=make(field('Langkah selanjutnya'),'textarea')
 next.placeholder='Apa yang perlu dilakukan?';next.maxLength=2000
 const extras=[stage,rank,category,created,next]
 const localDate=t=>new Date(Number(t)+7*3600000).toISOString().slice(0,10)
 const recorded=r=>r?.ideaDate||localDate(r?.updated||Date.now())
 function fill(r){
  current.doneDate=r?.ideaStage==='Selesai'?(r.ideaDoneDate||recorded(r)):''
  stage.value=r?r.ideaStage||'':'Ide baru'
  rank.value=r?r.ideaRank||'':'Sedang'
  category.value=r?.ideaCategory||''
  created.value=recorded(r)
  next.value=r?.ideaNext||''
 }
 function categories(){
  const saved=catFilter.value
  const names=[...new Set(rows.map(x=>x.ideaCategory).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'id'))
  suggestions.replaceChildren();catFilter.replaceChildren()
  make(catFilter,'option','Semua kategori').value=''
  for(const v of names){
   make(catFilter,'option',v).value=v
   make(suggestions,'option',v).value=v
  }
  catFilter.value=names.includes(saved)?saved:''
 }
 const status=make(editor,'p');status.setAttribute('role','status')
 const actions=make(editor,'div','','ntBar')
 let rows=[],current=null,timer,closed=false,loading=true,busy=false
 const prefs=F.collection(db,'users',user.uid,'preferensi')
 const pref=F.doc(prefs,'utama')
 let selected='all',names=new Map(),ready=false
 const allBtn=button(nav,'Semua Ide',()=>choose('all'))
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
    if(!confirm('Hapus folder “'+names.get(key)+'”? Isi folder tetap ada di tab masing-masing.'))return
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
 const short=new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Jakarta'})
 const format=new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'})
 const feed=noteFeed(F,notes,receive,failed)
 let limit=40,lastFilter
 const loadAll=button(overview,'Muat semua ide dan catatan',expand)
 const older=button(overview,'Muat 40 berikutnya',()=>{older.hidden=true;limit+=40;feed.older()})
 const indexText=new WeakMap()
 function matchesText(r,q){
  if(!indexText.has(r))indexText.set(r,[r.title,r.body,r.ideaNext,r.ideaCategory].join(' ').toLowerCase())
  return indexText.get(r).includes(q)
 }
 const grid=make(overview,'div','','ntGrid')
 const more=button(overview,'Tampilkan lagi',()=>{limit+=40;draw()})
 more.hidden=true
 function expand(){
  if(!feed.partial||closed)return
  loading=true
  loadAll.hidden=true
  summary.textContent='Memuat seluruh riwayat…'
  feed.all()
 }
 function applyFilter(){
  if(selected==='pinned')feed.filter()
  else if(selected!=='all')feed.filter('folder',selected)
  else if(catFilter.value)feed.filter('ideaCategory',catFilter.value)
  else if(stageFilter.value)feed.filter('ideaStage',stageFilter.value)
  else if(rankFilter.value)feed.filter('ideaRank',rankFilter.value)
  else feed.filter()
 }
 function draw(){
  const q=search.value.trim().toLowerCase()
  // Pencarian teks tidak menjalankan kueri baru per ketukan.
  applyFilter()
  const limited=feed.partial&&selected==='all'&&!stageFilter.value&&!rankFilter.value&&!catFilter.value
  older.hidden=!limited||!feed.canPage
  loadAll.hidden=!feed.partial||!!q&&!limited
  loadAll.textContent=q?'Cari di seluruh riwayat':'Muat semua ide dan catatan'
  const matches=rows.filter(r=>isNote(r)===plain&&(selected==='all'||(selected==='pinned'?r.pinned:r.folder===selected))&&
   (!stageFilter.value||r.ideaStage===stageFilter.value)&&(!rankFilter.value||r.ideaRank===rankFilter.value)&&
   (!catFilter.value||r.ideaCategory===catFilter.value)&&(!q||matchesText(r,q)))
  grid.replaceChildren()
  const noun=plain?'catatan':'ide'
  summary.textContent=loading?'Memuat…':!matches.length?(rows.some(r=>isNote(r)===plain)?'Tidak ada '+noun+' yang cocok.':'Belum ada '+noun+'. Ketuk '+addEntry.textContent+' untuk mulai menulis.'):matches.length+' '+noun+' · '+matches.filter(x=>x.pinned).length+' disematkan'
  if(limited&&!loading)summary.textContent=(q?'Hasil pada data yang dimuat':'Data yang dimuat')+' · '+matches.length+' '+noun
  const filter=JSON.stringify([plain,selected,q,stageFilter.value,rankFilter.value,catFilter.value])
  if(lastFilter!==filter){limit=40;lastFilter=filter}
  more.hidden=matches.length<=limit
  for(const r of matches.slice(0,limit)){
   const card=make(grid,'article','','ntCard'+(r.pinned?' ntPinned':''))
   if(names.has(r.folder))make(card,'div',names.get(r.folder),'ntBadge')
   const read=button(card,'',()=>open(r),'ntRead')
   if(r.title)make(read,'b',r.title).dir='auto'
   if(r.body||!r.title)make(read,'span',r.body?.length>600?r.body.slice(0,600)+'…':r.body||'Tanpa judul').dir='auto'
   const info=[r.ideaStage,r.ideaRank&&'Prioritas '+r.ideaRank.toLowerCase(),r.ideaCategory].filter(Boolean)
   if(info.length)make(read,'div',info.join(' · '),'ideaInfo')
   if(r.ideaNext)make(read,'div','→ '+r.ideaNext,'ideaNext')
   const footer=make(card,'div','','ntBar')
   make(footer,'small',short.format(new Date(recorded(r)+"T00:00Z"))).title=format.format(r.updated)+' WIB'
   const pin=button(footer,r.pinned?'Lepas sematan':'Sematkan',()=>{
    F.updateDoc(r.ref,{pinned:!r.pinned}).catch(()=>{if(!closed)msg('Gagal mengubah sematan.')})
   })
   pin.title=pin.textContent
   pin.setAttribute('aria-label',pin.title)
  }
 }
 function open(r){
  current={ref:r?.ref||F.doc(notes),exists:!!r,dirty:false,pending:0}
  el('back').textContent='← Daftar';overview.hidden=true;editor.hidden=false;remove.hidden=!r
  current.folder=r?r.folder:selected
  options(current.folder)
  title.value=r?.title||'';body.value=r?.body||''
  meta.hidden=plain
  title.placeholder=plain?'Judul':'Judul ide'
  body.placeholder=plain?'Catatan':'Deskripsi ide'
  for(const field of [title,body])field.setAttribute('aria-label',field.placeholder)
  fill(plain?null:r)
  current.saved=r?draftKey():null
  status.textContent='Tersimpan otomatis saat Anda menulis.'
  search.value='';body.focus();historyUI?.paint()
 }
 function draftKey(){
  return JSON.stringify([title.value.trim(),body.value,folder.value,...(plain?[]:
   [stage.value,rank.value,category.value.trim(),created.value,next.value.trim()])])
 }
 function flush(){
  clearTimeout(timer)
  const c=current
  if(!c?.dirty)return
  if(!title.value.trim()&&!body.value.trim()&&(plain||!next.value.trim())){
   status.textContent=c.exists?'Isi catatan atau pilih Hapus.':'Catatan kosong tidak disimpan.'
   if(!c.exists)c.dirty=false
   return
  }
  const key=draftKey()
  if(!c.pending&&c.saved===key){
   c.dirty=false
   status.textContent='Tersimpan'
   historyUI?.paint()
   return
  }
  const data={title:title.value.trim(),body:body.value,kind:plain?'note':'idea',updated:Date.now()}
  if(!plain){
   c.doneDate=stage.value==='Selesai'?(c.doneDate||localDate(Date.now())):''
   Object.assign(data,{ideaStage:stage.value,ideaRank:rank.value,ideaCategory:category.value.trim(),ideaDate:created.value||localDate(Date.now()),ideaNext:next.value.trim(),ideaDoneDate:c.doneDate})
  }
  if(ready)data.folder=folder.value
  c.local=false;c.dirty=false;c.pending++;status.textContent='Menyimpan…'
  const creating=!c.exists
  const write=c.exists?F.updateDoc(c.ref,data):F.setDoc(c.ref,{...data,pinned:selected==='pinned'})
  c.exists=true;remove.hidden=false
  write.then(()=>{
   c.saved=key
   if(current===c&&!c.dirty&&c.pending===1)status.textContent='Tersimpan'
  }).catch(()=>{
   if(current!==c)alert('Catatan gagal disinkronkan. Periksa kembali isi catatan.')
   if(current===c){if(creating)c.exists=false;c.dirty=true;status.textContent='Gagal menyimpan. Salin teks Anda sebelum keluar.'}
  }).finally(()=>{c.pending--;historyUI?.paint();if(!closed&&current===c&&c.finish&&!c.pending&&!c.dirty&&!busy)close()})
 }
 function changed(){
  current.finish=false;current.dirty=true;historyUI?.paint();status.textContent='Menunggu penyimpanan…'
  clearTimeout(timer);timer=setTimeout(flush,650)
 }
 folder.onchange=()=>{current.folder=folder.value;changed()}
 title.oninput=body.oninput=category.oninput=next.oninput=changed
 stage.onchange=rank.onchange=created.onchange=changed
 search.oninput=draw
 search.onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing&&search.value.trim()&&!loadAll.hidden){
   e.preventDefault()
   if(!older.hidden)older.onclick()
   else search.blur?.()
  }
 }
 function close(){
  clearTimeout(timer);el('back').textContent='';current=null;historyUI?.paint();editor.hidden=true;overview.hidden=false;draw()
 }
 button(actions,'Selesai',()=>{
  flush()
  if(current.pending&&F.hybrid&&!navigator.onLine&&!current.dirty){current.finish=true;status.textContent='Menunggu salinan lokal…';if(current.local)close();return}
  if(current.pending){current.finish=true;status.textContent='Menunggu sinkronisasi…';return}
  if(!current.dirty)close()
 },'ntPrimary')
 const remove=button(actions,'Hapus',async()=>{
  if(busy||!confirm('Hapus catatan ini?'))return
  clearTimeout(timer);busy=true;extras.forEach(e=>e.disabled=true);title.disabled=body.disabled=folder.disabled=true
  for(const b of actions.children)b.disabled=true
  try{await F.deleteDoc(current.ref);close()}catch{status.textContent='Gagal menghapus catatan.'}
  finally{busy=false;extras.forEach(e=>e.disabled=false);folder.disabled=!ready;title.disabled=body.disabled=false;for(const b of actions.children)b.disabled=false;historyUI?.paint()}
 },'ntDanger')
 historyUI?.connect({
  path:()=>current?.ref.path,
  blocked:()=>busy||current?.dirty||current?.pending,
  lock(value){
   if(!current)return
   busy=value;extras.forEach(e=>e.disabled=value);title.disabled=body.disabled=value;folder.disabled=value||!ready
   for(const b of actions.children)b.disabled=value
  },
  restore(v){
   if(!current)return
   current.exists=!!v;current.folder=v?.folder||''
   title.value=v?.title||'';body.value=v?.body||''
   fill(v);options(current.folder);current.saved=v?draftKey():null;remove.hidden=!v
   status.textContent=v?'Tersimpan':'Pembuatan catatan diurungkan.'
  }
 })
 const leave=e=>{if(busy)return;flush();if(e.type==='beforeunload'&&(current?.dirty||current?.pending)){e.preventDefault();e.returnValue=''}}
 const guard=e=>{if(!current)return;e.preventDefault();e.stopImmediatePropagation()
  if(busy)return
  flush()
  if(current.pending&&F.hybrid&&!navigator.onLine&&!current.dirty){current.finish=true;status.textContent='Menunggu salinan lokal…';if(current.local)close();return}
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
 function receive(s){
  if(closed)return
  loading=false
  rows=s.docs.map(doc=>({...doc.data(),ref:doc.ref})).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.updated-a.updated)
  xp?.(xpLabel,rows,null,feed.partial)
  if(current&&F.hybrid&&!navigator.onLine&&current.pending&&!current.dirty){
   const local=rows.find(r=>r.ref.path===current.ref.path)
   if(local&&local.title===title.value.trim()&&local.body===body.value){
    current.local=true;status.textContent='Di perangkat · menunggu internet'
    if(current.finish)close()
   }
  }
  categories()
  if(!current)draw()
 }
 function failed(){
  if(closed)return
  loading=false
  summary.textContent='Data belum lengkap.'
  msg('Catatan gagal dimuat. Periksa koneksi dan izin Firestore.')
 }
 feed.start()
 return ()=>{if(!busy)flush();closed=true;stopFolders();feed.stop();document.querySelector('.hdialog')?.close();el('back').textContent='';el('login').removeEventListener('click',guard,true);clearTimeout(timer);el('back').removeEventListener('click',guard,true);window.removeEventListener('haqqi-leave',protect);window.removeEventListener('beforeunload',leave);document.removeEventListener('visibilitychange',leave)}
}