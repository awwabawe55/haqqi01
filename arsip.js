import {add,btn,row} from './inti.js'
import {workbook} from './ekspor.js'
import {taskHeaders,taskRow} from './planner.js'

const sources={
 tasbih:['tasbih'],ngaji:['ngaji'],ibadah:['ibadah','ibadahItem'],checklist:['checklist','checklistItem'],
 kegiatan:['kegiatan'],keuangan:['keuangan','hutang'],ide:['notes'],motor:['motorLog','motor'],
 target:['target'],jurnal:['jurnal'],agenda:['agenda'],kalender:['agenda','kegiatan'],
 pencapaian:['xpManual','tasbih','ngaji','ibadah','ibadahItem','checklist','checklistItem','kegiatan','jurnal','notes','target']
}
sources.semua=[...new Set(Object.values(sources).flat())]
const warnings={
 semua:'Satu file Excel untuk semua menu. Kalender menggunakan lembar Agenda dan Kegiatan. Untuk reset, pilih satu menu.',
 tasbih:'Hanya hitungan harian yang dihapus. Nama dan target dzikir tetap.',
 ngaji:'Posisi awal tetap. Jumlah halaman dan khatam pada catatan berikutnya bisa berubah.',
 ibadah:'Centang dihapus. Kategori dan jadwal tetap.',checklist:'Centang dihapus. Kategori dan jadwal tetap.',
 kegiatan:'Kegiatan termasuk yang belum selesai ikut dihapus dari Kalender.',
 keuangan:'Semua buku termasuk transfer antar buku. Saldo berubah karena transaksi dan pinjaman lunas dihapus. Saldo awal, dompet dan pinjaman belum lunas tetap.',
 ide:'Ide dan catatan termasuk yang disematkan ikut dihapus. Folder tetap. Tahun mengikuti tanggal ide atau pembaruan terakhir.',
 motor:'Riwayat servis dan kilometer dihapus. Pengingat bisa berubah. Profil motor tetap.',
 target:'Progres kembali ke 0. Target tetap ada. Tahun mengikuti tenggat. Target tanpa tenggat hanya masuk Semua tahun.',
 jurnal:'Jawaban dan catatan pribadi dihapus. Daftar pertanyaan tetap.',
 agenda:'Tahun mengikuti tanggal mulai. Menghapus agenda berulang juga menghapus pengulangan berikutnya di Kalender.',
 kalender:'Kalender memakai Agenda dan Kegiatan. Reset di menu sumber masing-masing.',
 pencapaian:'Hanya bonus dan potongan manual bertanggal yang dihapus. XP otomatis mengikuti aktivitas dan aturan XP tetap.'
}
const dateKey=/^\d{4}-\d\d-\d\d$/
const byDate=(a,b)=>String(a.date||a.id).localeCompare(String(b.date||b.id))
const recorded=x=>x.ideaDate||(x.updated?new Date(Number(x.updated)+25200000).toISOString().slice(0,10):'')
const match=(date,y)=>!y||String(date||'').startsWith(y+'-')
const pref=d=>d.preferensi.find(x=>x.id==='utama')||{}
const pairs=x=>Object.entries(x.entries||{}).filter(([,v])=>v?.date)
export function selectData(d,menu,y){
 const data={preferensi:d.preferensi},plan=[]
 const push=(k,x,patch=null)=>plan.push({k,id:x.id,before:x,patch})
 for(const k of sources[menu]){
  const primary=k===sources[menu][0]||menu==='keuangan'&&k==='hutang'
  data[k]=d[k].filter(x=>{
   if(!primary&&menu!=='kalender')return true
   if(k==='tasbih'){
    const dates=Object.keys(x).filter(t=>dateKey.test(t)&&match(t,y))
    if(dates.length)push(k,x,{remove:dates})
    return true
   }
   if(k==='xpManual'){
    const ids=pairs(x).filter(([,v])=>match(v.date,y)).map(([id])=>id)
    if(ids.length)push(k,x,ids.length===Object.keys(x.entries).length?null:{entries:ids})
    return !!ids.length
   }
   if(k==='ngaji'&&x.id==='awal')return true
   const date=k==='notes'?recorded(x):k==='target'?x.due:x.date||x.id
   if(!match(date,y))return false
   if(menu==='kalender')return true
   if(k==='target'){if(x.done)push(k,x,{done:0})}
   else if(k==='hutang'){
    const pays=Object.values(x.pays||{})
    if(pays.reduce((s,p)=>s+p.amount,0)===x.amount&&pays.every(p=>match(p.date,y)))push(k,x)
   }else push(k,x)
   return true
  }).sort(byDate)
 }
 return {data,plan}
}
const agendaRows=list=>[['Agenda','Mulai','Jam','Kategori','Pengulangan','Catatan'],...list.map(x=>[x.name,x.date,x.time,x.category,x.repeat,x.note])]
export async function sheets(menu,all,y,today){
 if(menu==='semua'){
  const out={}
  for(const k of Object.keys(sources)){
   if(k==='kalender'||k==='semua')continue
   const report=await sheets(k,all,y,today)
   for(const [name,rows] of Object.entries(report.out)){
    const label=k==='ibadah'||k==='checklist'?(k==='ibadah'?'Ibadah ':'Ceklist ')+name:name
    out[label]=rows
   }
  }
  return {out,plan:[]}
 }
 const {data:d,plan}=selectData(all,menu,y),p=pref(d),out={}
 const inYear=t=>match(t,y)
 if(d.agenda)out.Agenda=agendaRows(d.agenda)
 if(['kegiatan','kalender'].includes(menu))out.Kegiatan=[taskHeaders,...d.kegiatan.map(taskRow)]
 if(menu==='tasbih'){
  out.Dzikir=[['Tanggal','Dzikir','Subjudul','Target','Hitungan'],...d.tasbih.flatMap(x=>Object.keys(x).filter(t=>dateKey.test(t)&&inYear(t)).map(t=>[t,x.nama,x.sub,x.target,x[t]])).sort((a,b)=>a[0].localeCompare(b[0]))]
 }
 if(menu==='ngaji'){
  const {calculate}=await import('./ngaji.js')
  const calc=new Map(calculate(all.ngaji).map(x=>[x.id,x]))
  out.Ngaji=[['Tanggal','Surah','Ayat','Halaman','Juz','Halaman dibaca','Jumlah juz','Khatam'],...d.ngaji.map(x=>{
   const v=calc.get(x.id)||{}
   return [x.id,x.surah,x.ayat,x.hal,v.juz||x.juz,v.pages,v.juzDiff,v.khatam]
  })]
 }
 if(menu==='ibadah'||menu==='checklist'){
  const {defaults}=await import('./ibadah.js'),{due}=await import('./daftar.js')
  const items=new Map((menu==='ibadah'?defaults:[]).concat(d[menu+'Item']).map(x=>[x.id,x]))
  const cats=new Map(Object.values(p[menu==='ibadah'?'kategoriIbadah':'kategoriCeklist']||{}).map(c=>[c.code,c.name||'Tanpa kategori']))
  const category=x=>cats.get(x.categoryId||'lama:'+(x.group||'').trim().toLowerCase())||x.group||'Tanpa kategori'
  out.Jadwal=[['Nama','Kategori','Jadwal','Mulai','Akhir','Terhapus'],...Array.from(items.values(),x=>[x.name,category(x),x.repeat,x.start,x.end,x.deleted?'Ya':'Tidak'])]
  out.Centang=[['Tanggal','Kategori','Nama','Status']]
  for(const r of d[menu])for(const key of new Set([...items.keys(),...Object.keys(r).filter(k=>typeof r[k]==='boolean')])){
   const x=items.get(key)
   if(r[key]===undefined&&(!x||x.deleted||!due(x,r.id)))continue
   out.Centang.push([r.id,x?category(x):'',x?.name||key,r[key]?'Selesai':'Belum'])
  }
 }
 if(menu==='jurnal')out.Jurnal=[['Tanggal','Isian','Jawaban'],...d.jurnal.flatMap(x=>[...(x.answers||[]).map(a=>[x.id,a.name,a.answer]),[x.id,'Catatan pribadi',x.note]])]
 if(menu==='ide')out.Ide=[['Tanggal','Jenis','Folder','Judul','Isi','Status','Prioritas','Kategori','Langkah selanjutnya','Selesai','Disematkan'],...d.notes.map(x=>[recorded(x),x.kind==='note'?'Catatan':'Ide',p.noteFolders?.[x.folder],x.title,x.body,x.ideaStage,x.ideaRank,x.ideaCategory,x.ideaNext,x.ideaDoneDate,x.pinned?'Ya':'Tidak'])]
 if(menu==='motor')out.Motor=[['Tanggal','Motor','Jenis','Odometer (km)','Catatan'],...d.motorLog.map(x=>[x.date,d.motor.find(m=>m.id===x.vehicle)?.name||x.vehicle,x.kind,x.km,x.note])]
 if(menu==='target')out.Target=[['Target','Tenggat','Jumlah','Satuan','Capaian','Langkah selanjutnya'],...d.target.map(x=>[x.name,x.due,x.goal,x.unit,x.done,x.next])]
 if(menu==='keuangan'){
  const {financeRows,ledger}=await import('./keuangan.js'),{scope,books}=await import('./buku.js')
  out.Transaksi=[['Buku',...financeRows([])[0]]]
  for(const b of books(p))for(const r of financeRows(ledger(scope(all,b.key))).slice(1))if(inYear(r[0]))out.Transaksi.push([b.name,...r])
  out.Pinjaman=[['Buku','Tanggal','Jenis','Nama','Nominal','Jatuh tempo','Dibayar','Catatan'],...d.hutang.map(x=>[books(p).find(b=>b.key===(x.book||'pribadi'))?.name,x.date,x.kind,x.name,x.amount,x.due,Object.values(x.pays||{}).reduce((s,a)=>s+a.amount,0),x.note])]
 }
 if(menu==='pencapaian'){
  const {ledger,score,withManual}=await import('./pencapaian.js')
  const labels={tasbih:'Dzikir',ngaji:'Ngaji',ibadah:'Ibadah',kegiatan:'Kegiatan',checklist:'Ceklist',target:'Target',jurnal:'Jurnal',note:'Ide',bonus:'Bonus konsistensi'}
  for(const item of p.menuUtama||[])labels[item.key==='ide'?'note':item.key]=item.title
  const entries=ledger(all.xpManual),v=withManual(score(all,today,p),entries,today,p)
  out.Ringkasan=[['Seluruh periode','Nilai'],['XP sampai '+today,v.xp],['Rekor hari',v.best],['Catatan',p.xpNote]]
  out.Aktivitas=[['Tanggal','XP aktivitas','Rincian'],...v.history.filter(x=>inYear(x.date)).map(x=>[x.date,x.xp,Object.entries(x.parts).map(([k,n])=>(labels[k.replace(/^cut_/,'')]||k)+' '+n).join(', ')])]
  out.Manual=[['Tanggal','Menu','XP','Alasan'],...entries.filter(x=>inYear(x.date)).map(x=>[x.date,labels[x.menu]||x.menu,x.amount,x.reason])]
 }
 return {out,plan}
}

function parts(s){
 const a=[]
 while(s.length>30000){
  const n=/[\ud800-\udbff]/.test(s[29999])?29999:30000
  a.push(s.slice(0,n));s=s.slice(n)
 }
 a.push(s);return a
}
export function makeExcel(out){
 const result={}
 for(const [name,list] of Object.entries(out)){
  if(list.length>1048576)throw Error('Terlalu banyak baris. Pilih satu tahun.')
  result[name]=list.map(r=>r.flatMap(v=>typeof v==='string'?parts(v).slice(0,1):[v]))
  for(const [i,r] of list.entries())for(const [j,v] of r.entries())if(typeof v==='string'&&v.length>30000){
   result.TeksPanjang??=[['Lembar','Baris','Kolom','Bagian','Teks lengkap']]
   parts(v).forEach((t,n)=>result.TeksPanjang.push([name,i+1,j+1,n+1,t]))
  }
 }
 return workbook(result)
}
function download(blob,name){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(blob);a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function available(ctx){
 if(!ctx.active()||!navigator.onLine||window.haqqiPending?.())throw Error('Perlu internet. Tunggu semua perubahan tersinkron.')
}
async function read(ctx,menu,y){
 const {F,db,user}=ctx
 available(ctx)
 await F.waitForPendingWrites(db)
 const all={}
 await Promise.all(['preferensi',...sources[menu]].map(async k=>{
  let q=F.collection(db,'users',user.uid,k)
  if(y&&menu!=='pencapaian'&&menu!=='semua'){
   const field=['ibadah','checklist','jurnal'].includes(k)?F.documentId():['kegiatan','keuangan','motorLog','agenda'].includes(k)?'date':k==='target'?'due':null
   if(field)q=F.query(q,F.where(field,'>=',y+'-01-01'),F.where(field,'<=',y+'-12-31'))
  }
  const s=await F.getDocsFromServer(q)
  if(s.metadata?.hasPendingWrites||s.metadata?.fromCache)throw Error('Tunggu sinkronisasi selesai.')
  all[k]=s.docs.map(x=>({...x.data(),id:x.id}))
 }))
 available(ctx)
 return all
}
function equal(a,b){
 if(Object.is(a,b))return true
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
 return Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]))
}
export async function reset(ctx,plan,progress){
 const {F,db,user}=ctx
 let count=0
 while(count<plan.length){
  available(ctx)
  let size=0
  const batch=[]
  for(const item of plan.slice(count,count+50)){
   const bytes=new TextEncoder().encode(JSON.stringify(item.before)).length
   if(batch.length&&size+bytes>2000000)break
   size+=bytes;batch.push(item)
  }
  await F.runTransaction(db,async t=>{
   const refs=batch.map(x=>F.doc(F.collection(db,'users',user.uid,x.k),x.id))
   const snapshots=await Promise.all(refs.map(ref=>t.get(ref)))
   if(!ctx.active())throw Error('Halaman sudah berganti.')
   for(const [i,x] of batch.entries()){
    const s=snapshots[i]
    if(!s.exists()||!equal({...s.data(),id:s.id},x.before))throw Error('Data berubah sejak diunduh. Buat arsip baru.')
   }
   for(const [i,x] of batch.entries()){
    const ref=refs[i],v=x.patch
    if(!v)t.delete(ref)
    else if(v.remove)t.update(ref,Object.fromEntries(v.remove.map(k=>[k,F.deleteField()])))
    else if(v.entries){
     const entries={...x.before.entries}
     for(const id of v.entries)delete entries[id]
     t.update(ref,{entries})
    }else t.update(ref,v)
   }
  })
  count+=batch.length;progress(count)
 }
}
export function openArchive(ctx,key,menus){
 const dlg=add(document.body,'dialog','','hdialog')
 dlg.id='archiveDialog'
 dlg.style.cssText='max-height:88dvh;overflow:auto;width:min(92vw,540px);box-sizing:border-box'
 let busy=false
 dlg.oncancel=e=>{if(busy)e.preventDefault()}
 dlg.onclose=()=>dlg.remove()
 const header=row(dlg)
 add(header,'h2','Arsip Excel & reset').style.flex=1
 const close=btn(header,'Tutup',()=>dlg.close())
 const picker=add(add(dlg,'label','Menu'),'select')
 for(const m of menus)if(sources[m.key])add(picker,'option',m.title).value=m.key
 add(picker,'option','Semua menu · Excel').value='semua'
 picker.value=sources[key]?key:'semua'
 const filter=add(add(dlg,'label','Periode'),'select')
 add(filter,'option','Semua tahun').value=''
 add(filter,'option','Satu tahun').value='year'
 const year=add(dlg,'input');year.type='number';year.min=1900;year.max=9999;year.value=ctx.date().slice(0,4);year.setAttribute('aria-label','Tahun')
 const info=add(dlg,'p'),status=add(dlg,'p')
 status.setAttribute('role','status')
 const action=btn(dlg,'Siapkan arsip',prepare,'primary')
 const body=add(dlg,'div')
 function clear(){
  body.replaceChildren();status.textContent='';year.hidden=!filter.value
  year.style.display=year.hidden?'none':'block'
  info.textContent=warnings[picker.value]+' Arsip diambil dari Firebase saat online. Sebagian rekap memerlukan pembacaan seluruh riwayat.'
 }
 picker.onchange=filter.onchange=year.oninput=clear
 function lock(v){
  busy=v
  for(const e of [picker,filter,year,action,close])e.disabled=v
 }
 async function prepare(){
  clear()
  const menu=picker.value,y=filter.value?year.value:'',today=ctx.date(),title=picker.selectedOptions[0].textContent
  if(filter.value&&(!/^\d{4}$/.test(y)||+y<1900)){status.textContent='Masukkan tahun 1900–9999.';return}
  lock(true);status.textContent='Mengambil data terbaru…'
  try{
   const all=await read(ctx,menu,y)
   const {out,plan}=await sheets(menu,all,y,today)
   if(!dlg.open)return
   const name='HAQQI-'+menu+'-'+(y||'semua')+'-'+today
   const file=makeExcel(out)
   status.textContent=title+' · '+(y||'Semua tahun')+' · '+Object.values(out).reduce((n,r)=>n+r.length-1,0)+' baris Excel'
   const actions=row(body)
   btn(actions,'Unduh Excel (.xlsx)',()=>download(file,name+'.xlsx'),'primary')
   if(!plan.length){
    if(!['kalender','semua'].includes(menu))add(body,'p','Tidak ada riwayat yang bisa direset untuk periode ini.')
    return
   }
   const panel=add(body,'details')
   panel.style.marginTop='16px'
   add(panel,'summary','Reset data · '+plan.length+' dokumen','danger')
   add(panel,'p',warnings[menu]+' XP dan rekap terkait dapat berubah. Reset tidak bisa diurungkan.')
   add(panel,'p','Pastikan perangkat lain sudah tersinkron. Unduh cadangan lalu pilih kembali file JSON yang sama untuk verifikasi. Simpan secara pribadi. Pemulihan otomatis belum tersedia.')
   const json=JSON.stringify({format:'HAQQI-1',uid:ctx.user.uid,menu,year:y,documents:plan.map(x=>({collection:x.k,data:x.before}))})
   btn(panel,'Unduh cadangan JSON',()=>download(new Blob([json],{type:'application/json'}),name+'.json'))
   const input=add(add(panel,'label','Pilih cadangan JSON'),'input')
   input.type='file';input.accept='.json'
   const confirmText=add(add(panel,'label','Ketik RESET untuk melanjutkan'),'input')
   const msg=add(panel,'p')
   const submit=btn(panel,'Reset data terpilih',async()=>{
    if(busy||confirmText.value!=='RESET')return
    let count=0
    lock(true);submit.disabled=true
    try{
     const f=input.files[0]
     if(!f||await f.text()!==json)throw Error('Pilih file JSON yang cocok dengan arsip ini.')
     available(ctx)
     if(!confirm('Reset '+title+' · '+(y||'Semua tahun')+' · '+plan.length+' dokumen? '+warnings[menu]+' Tindakan permanen.'))return
     panel.inert=true;status.textContent='Memeriksa dan memproses data…'
     await reset(ctx,plan,n=>{count=n;status.textContent='Diproses '+n+' dari '+plan.length})
     body.replaceChildren()
     status.textContent='Reset selesai. '+count+' dokumen diproses. Muat ulang sebelum melanjutkan.'
     btn(body,'Muat ulang',()=>{if(!window.haqqiPending?.())location.reload()},'primary')
    }catch(e){
     msg.textContent=(count?count+' dokumen sudah diproses. ':'')+e.message
     if(panel.inert){submit.remove();status.textContent='Reset berhenti. Periksa data dan siapkan arsip baru.'}
    }finally{panel.inert=false;lock(false);submit.disabled=false}
   },'danger')
   const check=()=>{submit.disabled=confirmText.value!=='RESET'||!input.files.length}
   confirmText.oninput=input.onchange=check;check()
  }catch(e){status.textContent='Arsip gagal. '+e.message}
  finally{lock(false)}
 }
 clear();dlg.showModal()
}
