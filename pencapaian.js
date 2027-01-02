import {points,threshold,stages,tierKeys,ratioXP,targetXP} from './xp.js'
import {clearSummary,readSummary,saveSummary} from './cepat.js'
import {project,advance} from './optimasi.js'
import {arrange} from './menu.js'
import {mount,add,btn,row,box,form,fmt,metrics,id} from './inti.js'
import {items,due} from './daftar.js'
import {defaults} from './ibadah.js'
import {calculate} from './ngaji.js'

const titles=['Pemula','Perintis','Pembelajar','Konsisten','Disiplin','Tangguh','Tekun','Andal','Inspiratif','Istiqomah']
const baseLabels={tasbih:'Tasbih Digital',ngaji:'Ngaji Harian',ibadah:'Ceklist Ibadah',kegiatan:'Kegiatan Harian',checklist:'Ceklist Harian',jurnal:'Jurnal',note:'Ide',target:'Target',bonus:'Bonus konsistensi'}
const signed=n=>(n>0?'+':'')+n
function sourceLabels(defaults,saved){
 const menu=defaults||Object.entries(baseLabels).map(([key,title])=>({key,title}))
 const labels={}
 for(const item of arrange(menu,saved)){
  const key=item.key==='ide'?'note':item.key
  if(Object.hasOwn(baseLabels,key))labels[key]=item.title
 }
 return {...labels,...Object.fromEntries(Object.entries(baseLabels).filter(([k])=>!labels[k]))}
}
const milestones=[3,7,14,30,100]
const keys=['preferensi','tasbih','ngaji','ibadah','ibadahItem','checklist','checklistItem','kegiatan','jurnal','target','notes']
const stamp=d=>Date.parse(d+'T00:00Z')/86400000
const costs={note:0,tasbih:5,ngaji:10,ibadah:10,kegiatan:10,checklist:5,jurnal:2,target:20,bonus:0}
const costFor=(p,k)=>p.xpCosts?.[k]??(k==='jurnal'?p.xpMiss??2:costs[k])
// Data snapshot tidak berubah. Pakai ulang hasil per menu saat menu lain berubah.
const sourceCache=new WeakMap()
function perMenu(rows,compute){
 if(!versions.has(rows))return compute()
 if(!sourceCache.has(rows))sourceCache.set(rows,compute())
 return sourceCache.get(rows)
}
export function score(data,today,p={}){
 const rates={...points,...p.xpRates},off=new Set(p.xpOff||[])
 const days=new Map(),totals=Object.fromEntries(Object.keys(baseLabels).map(k=>[k,0]))
 function award(d,k,n){
  if(!n||off.has(k)||d>today||!/^\d{4}-\d\d-\d\d$/.test(d))return
  const a=days.get(d)||{date:d,xp:0,parts:{}}
  a.parts[k]=n;days.set(d,a)
 }
 const activity={tasbih:new Set(),ngaji:new Set(),ibadah:new Set(),checklist:new Set(),kegiatan:new Set()}
 function ratio(d,k,n,total,extra=0){
  if(n>0)activity[k].add(d)
  const base=ratioXP(k,n,total,p,rates)
  award(d,k,base+extra)
 }
 const tas=perMenu(data.tasbih,()=>{
  const tas=new Map()
  for(const x of data.tasbih)if(+x.target>0)for(const d of Object.keys(x)){
   if(+x[d]>0&&/^\d{4}-\d{2}-\d{2}$/.test(d)){
    const old=tas.get(d)
    if(!old||x[d]/x.target>old[0]/old[1])tas.set(d,[+x[d],+x.target])
   }
  }
  return tas
 })
 for(const [d,pair] of tas)ratio(d,'tasbih',...pair)
 for(const x of perMenu(data.ngaji,()=>calculate(data.ngaji).map(({id,pages,khatam})=>({id,pages,khatam}))))ratio(x.id,'ngaji',x.pages,p.target||20,x.khatam*rates.khatam)
 for(const x of data.jurnal)if(x.note?.trim()||x.answers?.some(q=>String(q.answer??'').trim()))award(x.id,'jurnal',rates.jurnal)
 // One creation award per date, one completion per current document.
 const ideaDays=new Map()
 if(!off.has('note'))for(const x of data.notes||[]){
  const d=x.ideaDate
  if(!d||d>today||!x.ideaStage)continue
  const entry=ideaDays.get(d)||{created:false,done:0}
  entry.created=true
  ideaDays.set(d,entry)
  if(x.ideaStage==='Selesai'){
   const end=x.ideaDoneDate||d
   if(end>today)continue
   const finish=ideaDays.get(end)||{created:false,done:0}
   finish.done++
   ideaDays.set(end,finish)
  }
 }
 let logged=0,doneIdeas=0
 for(const [d,a] of ideaDays){
  logged+=Number(a.created);doneIdeas+=a.done
  award(d,'note',(a.created?rates.note:0)+a.done*rates.noteDone)
 }
 for(const [d,a] of ideaDays)if(days.get(d)?.parts.note)days.get(d).idea=a
 const tasks=perMenu(data.kegiatan,()=>{
  const tasks=new Map()
  for(const x of data.kegiatan){
   const a=tasks.get(x.date)||[0,0]
   a[1]++;if(x.status==='Selesai')a[0]++
   tasks.set(x.date,a)
  }
  return tasks
 })
 for(const [d,a] of tasks)ratio(d,'kegiatan',...a)
 for(const k of ['ibadah','checklist']){
  if(!off.has(k))for(const [d,n,total] of completion(data,k))ratio(d,k,n,total)
 }
 let history=[...days.values()].sort((a,b)=>a.date.localeCompare(b.date))
 let streak=0,best=0,last=-Infinity
 for(const a of history){
  a.active=true
  const day=stamp(a.date)
  streak=day===last+1?streak+1:1
  last=day;best=Math.max(best,streak)
  if(!off.has('bonus')&&milestones.includes(streak)&&rates['b'+streak])a.parts.bonus=rates['b'+streak]
  for(const [key,n] of Object.entries(a.parts)){a.xp+=n;totals[key]+=n}
 }
 if(stamp(today)-last>1)streak=0
 const targets=data.target.filter(x=>x.goal>0&&x.done>=x.goal).length
 if(!off.has('target')){
  totals.target=targetXP(data.target,p,rates)
 }
 const cuts={},adjust={}
 // Only positive daily activity builds streaks. Deductions never borrow from other menus.
 for(const k of Object.keys(baseLabels)){
  cuts[k]=adjust[k]=0
  if(off.has(k))continue
  const cost=costFor(p,k)
  if(cost>0&&totals[k]>0){
   if(k==='target'){
    const late=data.target.filter(x=>x.due&&x.due<today&&x.done<x.goal).length
    cuts[k]=Math.min(totals[k],late*cost)
   }else{
    const scheduled=k==='ibadah'||k==='checklist'?items(data,k,k==='ibadah'?defaults:[]):null
    let balance=0,previous
    function gap(until){
     for(let t=previous+1;balance>0&&t<until;t++){
      const date=new Date(t*86400000).toISOString().slice(0,10)
      if(k==='bonus'&&(days.get(date)?.active||!days.get(new Date((t-1)*86400000).toISOString().slice(0,10))?.active))continue
      if(k==='kegiatan'&&!tasks.has(date))continue
      if(scheduled&&!scheduled.some(v=>due(v,date)))continue
      if(k==='note'&&ideaDays.has(date))continue
      if(activity[k]?.has(date))continue
      const entry=days.get(date)||{date,xp:0,parts:{}}
      const cut=Math.min(balance,cost)
      balance-=cut;cuts[k]+=cut
      entry.parts['cut_'+k]=-cut
      entry.xp-=cut
      days.set(date,entry)
     }
    }
    for(const a of history)if(a.parts[k]){
     const day=stamp(a.date)
     gap(day)
     previous=day
     balance+=a.parts[k]
    }
    gap(stamp(today))
   }
  }
  adjust[k]=Math.max(-totals[k]+cuts[k],p.xpAdjust?.[k]||0)
 }
 if(days.size!==history.length)history=[...days.values()].sort((a,b)=>a.date.localeCompare(b.date))
 const xp=Object.keys(totals).reduce((sum,k)=>sum+totals[k]-cuts[k]+adjust[k],0)
 return {xp,streak,best,targets,logged,doneIdeas,cuts,adjust,totals,history:history.reverse(),rates,off}
}

// Snapshot Firestore bersifat tetap. Lepaskan hasil konversi saat snapshot dibuang.
const versions=new WeakMap(), sessions=new WeakMap()
let serial=0
function xpRows(s,k){
 const rows=project(s,doc=>{
  const id=doc.id,x=doc.data()
  if(k==='jurnal')return {id,note:x.note?.trim()||x.answers?.some(q=>String(q.answer??'').trim())?'1':''}
  if(k==='kegiatan')return {id,date:x.date,status:x.status}
  if(k==='ngaji')return id==='awal'?{id,hal:x.hal,monthly:x.monthly,yearly:x.yearly}:{id,hal:x.hal}
  if(k==='notes')return {id,ideaStage:x.ideaStage,ideaDate:x.ideaDate,ideaDoneDate:x.ideaDoneDate}
  if(k==='target')return {id,due:x.due,goal:x.goal,done:x.done}
  return {...x,id}
 })
 if(!versions.has(rows))versions.set(rows,++serial)
 return rows
}
function cachedScore(session,data,today,p){
 const key=JSON.stringify([today,p.target,p.xpStages,p.xpMiss,p.xpCosts,p.xpThresholds,p.xpAdjust,p.xpRates,p.xpOff,...keys.slice(1).map(k=>versions.get(data[k])||0)])
 const cached=sessions.get(session)
 if(cached?.key===key)return cached.value
 const value=score(data,today,p)
 sessions.set(session,{key,value})
 return value
}
const counts=new WeakMap(), dailyCounts=new WeakMap()
function completion(data,k){
 const marks=data[k],schedules=data[k+'Item']
 const prior=counts.get(marks)
 if(versions.has(marks)&&prior?.schedules===schedules)return prior.rows
 const list=items(data,k,k==='ibadah'?defaults:[])
 const rows=marks.map(x=>{
  const cached=dailyCounts.get(x)
  if(versions.has(marks)&&cached?.schedules===schedules)return cached.row
  let done=0,total=0
  for(const v of list){
   if(x[v.id]===true){done++;total++}
   else if(due(v,x.id))total++
  }
  const row=[x.id,done,total]
  if(versions.has(marks))dailyCounts.set(x,{schedules,row})
  return row
 })
 if(versions.has(marks))counts.set(marks,{schedules,rows})
 return rows
}

function explain(inputs,k,p){
 const [mid,full]=tierKeys(k)
 const host=inputs.cut.parentElement
 const sample=add(host,'small')
 host.after?.(sample)
 sample.style.cssText='display:block;white-space:pre-line;line-height:1.55;padding:10px;margin-top:8px;border-left:3px solid #439c79;background:#489e7710;font-size:13px'
 const value=key=>Number(inputs[key].value)
 function update(){
  const lines=[]
  if(inputs.min){
   const pct=value('min')
   if(!Number.isInteger(pct)||pct<1||pct>99){sample.textContent='Pilih persentase dari 1 sampai 99.';return}
   inputs[mid].parentElement.firstChild.nodeValue='XP jika mencapai '+pct+'% tetapi belum 100%'
   const [n,unit]=k==='tasbih'?[100,'kali dzikir']:k==='ngaji'?[p.target||20,'halaman']:k==='kegiatan'?[10,'tugas']:[10,'centang']
   const low=Math.ceil(n*pct/100)
   const range=(a,b)=>a===b?String(a):a+'–'+b
   lines.push('Contoh untuk target '+n+' '+unit)
   if(low>1)lines.push(range(1,low-1)+' '+unit+' → 0 XP')
   if(low<n)lines.push(range(low,n-1)+' '+unit+' → '+signed(value(mid))+' XP')
   lines.push(n+' '+unit+(k==='ngaji'||k==='tasbih'?' atau lebih':'')+' → '+signed(value(full))+' XP')
   if(k==='tasbih')lines.push('Jika ada beberapa dzikir, hanya persentase tertinggi yang dihitung.')
   if(k==='ngaji')lines.push('Tidak perlu khatam untuk mendapat XP harian. Khatam memberi tambahan '+value('khatam')+' XP.')
   if(['ibadah','checklist','kegiatan'].includes(k))lines.push('Hari tanpa jadwal atau tugas bebas potongan.')
  }else if(k==='target'){
   let total=0
   lines.push('Total XP untuk satu target')
   for(let i=0;i<4;i++){
    total+=value(i===3?'target':'target'+(i+1))
    lines.push((i===3?100:value('stage'+i))+'% selesai → '+total+' XP')
   }
   lines.push('Setiap tahap dihitung sekali.')
  }else if(k==='jurnal')lines.push('Satu kolom atau semua kolom terisi → '+signed(value(k))+' XP per hari. Catatan pribadi saja juga cukup.')
  else if(k==='note')lines.push('Mencatat dua ide dan menyelesaikan satu ide pada hari yang sama → '+signed(value(k)+value('noteDone'))+' XP.')
  else if(k==='bonus')lines.push('Jika mendapat XP selama 7 hari berturut-turut, total bonus hari ke-3 dan ke-7 adalah '+(value('b3')+value('b7'))+' XP.')
  const cut=value('cut')
  lines.push(!cut?'Tidak ada potongan otomatis.':k==='target'?'Potongan '+cut+' XP per target yang terlambat dan belum selesai.':k==='bonus'?'Bonus berkurang hingga '+cut+' XP sekali saat rangkaian hari terputus.':'Hari kosong → potongan hingga '+cut+' XP setelah hari berganti.')
  sample.textContent=inputs.use.value==='Nonaktif'?'Perolehan dan potongan XP dari menu ini tidak dihitung.':lines.join('\n')
 }
 for(const input of Object.values(inputs))input.oninput=input.onchange=update
 update()
}

// One bucket per creation month. Keep its key stable even if an entry is rescheduled.
const manualCache=new WeakMap()
export function ledger(docs){
 if(manualCache.has(docs))return manualCache.get(docs)
 const entries=[]
 for(const doc of docs)for(const [key,x] of Object.entries(doc.entries||{})){
  if(x&&Object.hasOwn(baseLabels,x.menu)&&Number.isSafeInteger(x.amount)&&x.date)
   entries.push({...x,key,bucket:doc.id})
 }
 entries.sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created)
 manualCache.set(docs,entries)
 return entries
}
export function withManual(base,entries,today,p){
 const adjust={...base.adjust},net={}
 for(const x of entries){
  if(x.date>today||base.off.has(x.menu))continue
  net[x.menu]=(net[x.menu]||0)+x.amount
 }
 let xp=base.xp
 for(const [k,n] of Object.entries(net)){
  adjust[k]=Math.max(base.cuts[k]-base.totals[k],(p.xpAdjust?.[k]||0)+n)
  xp+=adjust[k]-base.adjust[k]
 }
 return {...base,adjust,xp}
}
function manualPanel(root,top,entries,today,labels,off,p,state,redraw,save,safe,F){
 const choices=Object.entries(labels).map(([key,name])=>({key,name}))
 function edit(x){
  const key=x?.key||id()
  const menu=x?.menu||choices.find(c=>!off.has(c.key))?.key||choices[0].key
  form(x?'Edit bonus atau potongan':'Tambah bonus atau potongan',[
   ['date','Tanggal berlaku','date',x?.date||today,'1900-01-01','9999-12-31'],
   ['menu','Menu',choices,menu],
   ['kind','Jenis',['Bonus','Potongan'],x?.amount<0?'Potongan':'Bonus'],
   ['amount','Jumlah XP (isi angka positif)','number',Math.abs(x?.amount||5),1,9999999],
   ['reason','?Alasan (opsional)','text',x?.reason||'']
  ],v=>{
   if(off.has(v.menu))throw Error('Aktifkan dulu menu ini di Atur XP.')
   const entry={menu:v.menu,date:v.date,amount:v.amount*(v.kind==='Bonus'?1:-1),reason:v.reason,created:x?.created||Date.now()}
   state.manualMonth=v.date.slice(0,7);state.manualOpen=true;state.manualPage=0
   return save('xpManual',x?.bucket||state.manualMonth,{entries:{[key]:entry}},true)
  },inputs=>{
   add(inputs.reason.parentElement,'small','Setiap entri dijumlahkan. Tanggal mendatang baru dihitung saat tanggalnya tiba.')
  })
 }
 btn(top,'＋ Bonus / potongan',()=>edit())
 const panel=add(root,'details','','hbox')
 add(panel,'summary','Riwayat bonus dan potongan manual')
 panel.open=!!state.manualOpen
 panel.ontoggle=()=>{if(panel.isConnected)state.manualOpen=panel.open}
 const month=state.manualMonth||today.slice(0,7)
 const line=row(panel)
 const picker=add(line,'input');picker.type='month';picker.value=month
 picker.setAttribute('aria-label','Bulan bonus dan potongan')
 picker.onchange=()=>{if(picker.value){state.manualMonth=picker.value;state.manualPage=0;state.manualOpen=true;redraw()}}
 const list=entries.filter(x=>x.date.startsWith(month+'-'))
 const active=list.filter(x=>x.date<=today&&!off.has(x.menu))
 const total=active.reduce((n,x)=>n+x.amount,0)
 add(panel,'p',list.length?'Total manual yang berlaku pada bulan pilihan · '+signed(total)+' XP':'Belum ada entri untuk bulan ini.')
 const start=Math.min(state.manualPage||0,Math.max(0,Math.floor((list.length-1)/10)*10))
 for(const x of list.slice(start,start+10)){
  const r=row(panel)
  const text=add(r,'div');text.style.cssText='flex:1 1 155px;overflow-wrap:anywhere'
  add(text,'strong',labels[x.menu]+' · '+signed(x.amount)+' XP')
  add(text,'div',fmt(x.date)+(off.has(x.menu)?' · Nonaktif':x.date>today?' · Terjadwal':''))
  if(x.reason)add(text,'small',x.reason)
  btn(r,'Edit',()=>edit(x))
  btn(r,'Hapus',()=>{
   if(confirm('Hapus '+signed(x.amount)+' XP untuk '+labels[x.menu]+' pada '+fmt(x.date)+'?'))
    safe(()=>save('xpManual',x.bucket,{entries:{[x.key]:F.deleteField()}},true))
  },'danger')
 }
 const nav=row(panel)
 function go(n){state.manualOpen=true;state.manualPage=n;redraw()}
 if(start)btn(nav,'Lebih baru',()=>go(start-10))
 if(start+10<list.length)btn(nav,'Lebih lama',()=>go(start+10))
 for(const [k,n] of Object.entries(p.xpAdjust||{}))if(n&&labels[k]){
  const r=row(panel)
  add(r,'span','Penyesuaian lama tanpa tanggal · '+labels[k]+' '+signed(n)+' XP'+(off.has(k)?' (nonaktif)':''))
  btn(r,'Hapus',()=>{if(confirm('Hapus penyesuaian lama ini?'))safe(()=>save('preferensi','utama',{xpAdjust:{[k]:0}},true))},'danger')
 }
 add(panel,'small','Poin berlaku lintas bulan. Jika total suatu menu kurang dari 0, yang ditampilkan 0. Sisa potongan tetap masuk perhitungan berikutnya. Poin manual tidak mengubah hitungan hari berturut-turut.')
}

// Catatan biasa dan ide tanpa status tidak ikut perhitungan XP.
// Pisahkan kunci kueri agar hasil terbatas tidak dipakai sebagai seluruh catatan.
export function xpQuery(F,k,col){
 if(k!=='notes'||!F.where||F.hasCollection?.(col))return
 return {query:F.query(col,F.where('ideaStage','>','')),scope:col.path+'@!xp-ide'}
}

// Hanya dua bulan kalender terbaru yang perlu langganan jaringan terus-menerus.
// Tanggal pemeriksaan dan jumlah dokumen saja yang masuk localStorage.
const splitXP=new Set(['ibadah','checklist','ngaji','jurnal','kegiatan'])
export function xpSubscribe(ctx,k,col,state,next,error){
 const {F}=ctx,today=ctx.date()
 const cutoff=new Date(Date.UTC(+today.slice(0,4),+today.slice(5,7)-2,1)).toISOString().slice(0,10)
 const field=k==='kegiatan'?'date':F.documentId()
 const past=F.query(col,F.where(field,'<',cutoff))
 const recent=F.query(col,F.where(field,'>=',cutoff))
 const key='haqqi-xp-v1:'+col.path
 const checks=state.xpChecks??=new Map()
 const check={busy:false}
 checks.set(k,check)
 let saved
 try{saved=JSON.parse(localStorage.getItem(key))}catch{}
 // Saat bulan berganti, batas riwayat ikut bergeser.
 const age=Date.parse(today)-Date.parse(saved?.day)
 let expected=saved?.cutoff===cutoff&&age>=0&&age<7*86400000?saved.count:null
 let retries=0,stopped=false,stopOld,stopNew,oldRows,newRows,lastOld,lastNew,revision=0
 let sentOld,sentNew,combined
 function emit(){
  if(stopped||!oldRows||!newRows)return
  // Metadata sinkronisasi bisa berubah tanpa perubahan data XP.
  if(sentOld!==oldRows||sentNew!==newRows){
   combined=oldRows.concat(newRows)
   versions.set(combined,++serial)
   sentOld=oldRows;sentNew=newRows
  }
  next(combined)
 }
 function listenPast(network){
  if(stopped)return
  const token=++revision
  lastOld=null
  stopOld?.()
  check.busy=network
  const options=network?{includeMetadataChanges:true}:{source:'cache'}
  stopOld=F.listenXP(past,options,s=>{
   if(stopped||revision!==token)return
   const synced=network&&!s.metadata.fromCache&&!s.metadata.hasPendingWrites
   if(synced){
    expected=s.size
    try{localStorage.setItem(key,JSON.stringify({day:today,cutoff,count:expected}))}catch{}
    check.busy=false
   }
   if(!network&&s.size!==expected&&navigator.onLine&&!s.metadata.hasPendingWrites){
    retries++
    listenPast(true)
    return
   }
   const initial=!lastOld
   if(initial||s.docChanges().length){
    advance(lastOld,s)
    lastOld=s
    const incoming=xpRows(s,k)
    // Saat beralih ke cache, bandingkan juga isi agar edit dengan jumlah sama tetap terlihat.
    if(initial&&!network&&oldRows&&oldRows.length===incoming.length&&
       incoming.every((r,i)=>JSON.stringify(r)===JSON.stringify(oldRows[i])))return
    oldRows=incoming
    emit()
   }else if(synced)emit()
   if(synced&&revision===token&&retries<1){
    // Pindah ke cache lokal. Snapshot pertama langganan baru berisi semua baris.
    lastOld=null
    listenPast(false)
   }
  },err=>{if(!stopped&&revision===token)error(err)})
 }
 // Pertahankan langganan terbaru selama pemeriksaan manual.
 check.refresh=()=>{
  if(stopped||check.busy)return
  retries=0
  listenPast(true)
 }
 const reconnect=()=>{if(!check.busy&&expected!==lastOld?.size)listenPast(true)}
 window.addEventListener('online',reconnect)
 // Satu permintaan manual untuk tiap sumber, walau hari berganti saat menu terbuka.
 const applied=state.xpApplied??=new Map()
 const force=state.xpRefresh&&applied.get(k)!==state.xpRefresh
 if(force)applied.set(k,state.xpRefresh)
 listenPast(expected==null||!!force)
 stopNew=F.onSnapshot(recent,s=>{
  if(stopped)return
  if(lastNew&&!F.sharedRanges)advance(lastNew,s)
  lastNew=s
  newRows=xpRows(s,k)
  emit()
 },error,col.path+'#xp:'+cutoff,true)
 return release=>{
  stopped=true;stopOld?.();stopNew?.(release)
  window.removeEventListener('online',reconnect)
  if(checks.get(k)===check)checks.delete(k)
 }
}
// Ringkasan kecil untuk 12 bulan aktif terakhir. Target tidak punya tanggal capaian.
const summaries=new WeakMap()
function monthly(history){
 if(summaries.has(history))return summaries.get(history)
 const rows=[]
 for(const a of history){
  const month=a.date.slice(0,7)
  if(rows.at(-1)?.[0]!==month){
   if(rows.length===12)break
   rows.push([month,0,0])
  }
  const r=rows.at(-1)
  for(const n of Object.values(a.parts))r[n<0?2:1]+=n
 }
 summaries.set(history,rows)
 return rows
}
function monthPanel(root,rows){
 if(!rows.length)return
 const panel=add(root,'details','','hbox')
 add(panel,'summary','XP aktivitas per bulan')
 add(panel,'small','12 bulan aktif terakhir, termasuk bonus konsistensi dan potongan harian. Target dan penyesuaian manual dihitung terpisah.')
 for(const [m,gain,loss] of rows){
  const line=row(panel)
  add(line,'span',new Date(m+'-01T12:00Z').toLocaleDateString('id-ID',{month:'long',year:'numeric',timeZone:'Asia/Jakarta'})).style.flex='1'
  add(line,'small',signed(gain)+' / '+signed(loss))
  add(line,'strong',signed(gain+loss)+' XP')
 }
}
function showBadges(root,best){
  const badges=box(root,'Lencana konsistensi'),line=row(badges)
  for(const n of milestones){
   const earned=best>=n
   const b=add(line,'span',(earned?'✓ ':'')+n+' hari')
   b.style.cssText='border:1px solid #859d9366;border-radius:18px;padding:6px 10px;font-size:13px;'+(earned?'background:#19654d;color:white':'')
   b.title=earned?'Diraih':'Belum diraih'
  }
  add(badges,'p','Dapatkan XP dari setidaknya satu aktivitas harian untuk melanjutkan hitungan. Jika satu hari penuh terlewat, hitungan dimulai lagi dari 1. Lencana yang sudah diraih tetap terlihat.')
}
function overview(root,xp,daily,streak,best){
 const level=Math.floor(xp/500)+1,remaining=500-xp%500
  const hero=box(root,'Level '+level+' · '+titles[Math.min(level-1,9)])
  add(hero,'strong',xp.toLocaleString('id-ID')+' XP')
  add(hero,'small',' · Naik satu level setiap 500 XP')
  const bar=add(hero,'progress');bar.max=500;bar.value=xp%500
  bar.style.cssText='display:block;width:100%;height:12px;accent-color:#248064;margin:8px 0'
  bar.setAttribute('aria-label','Progres level')
  add(hero,'small',remaining+' XP lagi menuju level '+(level+1))
  metrics(root,[['XP aktivitas hari ini',daily],['Berturut-turut',streak+' hari'],['Rekor terlama',best+' hari']])
}
export function render(ctx){
 const {F,user,db}=ctx
 const s=readSummary(user.uid,ctx.date())
 if(!s||F.hasCollection?.(F.collection(db,'users',user.uid,'xpManual')))return fullView(ctx)
 const root=ctx.el('list')
 let stop,closed=false
 function open(){
  if(closed||stop||!ctx.active())return
  window.removeEventListener('haqqiday',open)
  clearSummary()
  root.replaceChildren()
  stop=fullView(ctx)
 }
 ctx.msg('')
 root.replaceChildren()
 const top=row(root)
 btn(top,'Perbarui XP & buka detail',open,'primary')
 add(root,'small','Ringkasan terakhir pukul '+new Date(s.time).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'})+'. Buka detail untuk melihat perubahan dari perangkat lain, catatan, bonus dan pengaturan XP.')
 overview(root,s.xp,s.daily,s.streak,s.best)
 monthPanel(root,s.months)
 showBadges(root,s.best)
 const detail=box(root,'Total XP per menu')
 const labels=sourceLabels(ctx.menuDefaults,F.cachedPreferences?.(F.collection(db,'users',user.uid,'preferensi'))?.menuUtama)
 Object.keys(baseLabels).forEach((k,i)=>{
  const line=row(detail)
  add(line,'span',labels[k]).style.flex='1'
  add(line,'strong',s.menus[i]==null?'Nonaktif':s.menus[i].toLocaleString('id-ID')+' XP')
 })
 window.addEventListener('haqqiday',open)
 return ()=>{closed=true;window.removeEventListener('haqqiday',open);stop?.()}
}
function fullView(ctx){
 return mount({...ctx,fullHistory:true,xpRows,xpQuery,splitXP,xpSubscribe},[...keys,'xpManual'],({root,data,save,state,redraw,safe})=>{
  const p=data.preferensi.find(x=>x.id==='utama')||{},today=ctx.date()
  const entries=ledger(data.xpManual)
  const {xp,streak,best,targets,logged,doneIdeas,cuts,adjust,totals,history,rates,off}=withManual(cachedScore(ctx.F,data,today,p),entries,today,p)
  const labels=sourceLabels(ctx.menuDefaults,p.menuUtama)
  const top=row(root)
  btn(top,'Catatan',()=>form('Catatan pencapaian',[['note','?Refleksi dan rencana pribadi','textarea',p.xpNote||'']],v=>save('preferensi','utama',{xpNote:v.note},true)),'primary')
  manualPanel(root,top,entries,today,labels,off,p,state,redraw,save,safe,ctx.F)
  const syncBar=row(root)
  syncBar.style.margin='10px 0'
  if(ctx.F.listenXP&&state.xpChecks?.size){
   const busy=[...state.xpChecks.values()].some(c=>c.busy)
   const refresh=btn(syncBar,'Sinkronkan riwayat',()=>{
    if(!navigator.onLine)return alert('Sambungkan internet terlebih dahulu.')
    if(!confirm('Baca ulang riwayat lama dari Firebase? Ini memakai kuota baca.'))return
    for(const source of state.xpChecks.values())source.refresh()
    redraw()
   })
   refresh.disabled=busy&&navigator.onLine
   add(root,'small',!navigator.onLine?'Offline · XP sementara berdasarkan data di perangkat.':busy?'Memeriksa riwayat lama…':'Riwayat sebelum bulan lalu diperiksa setiap 7 hari atau saat bulan berganti. Setelah mengedit data lama di perangkat lain, tekan Sinkronkan riwayat.')
  }else{
   const refresh=btn(syncBar,'Sinkronkan riwayat',()=>{})
   refresh.disabled=true
   add(root,'small',ctx.F.listenXP?'Tidak ada sumber XP harian yang perlu disinkronkan.':'Riwayat diperbarui otomatis saat online. Untuk sinkronisasi manual, buka Pengaturan → Akses offline → Aktifkan offline.')
  }
  const settings=add(root,'details','','hbox')
  add(settings,'summary','Atur XP')
  settings.open=!!state.editXP
  settings.ontoggle=()=>{if(settings.isConnected)state.editXP=settings.open}
  add(settings,'p','Ketuk nama menu untuk mengatur poin (XP). Saat kamu menyimpan perubahan, poin dari hari sebelumnya juga dihitung ulang.')
  add(settings,'small','Isi potongan dengan 0 jika tidak ingin poin berkurang. Poin setiap menu paling rendah 0 XP.')
  const cutsWhen={
   tasbih:'Potongan jika semua dzikir yang punya target masih 0',
   ngaji:'Potongan jika tidak membaca satu halaman pun',
   note:'Potongan jika tidak mencatat atau menyelesaikan ide',
   jurnal:'Potongan jika jurnal kosong',
   kegiatan:'Potongan jika ada tugas tetapi tidak satu pun selesai',
   checklist:'Potongan jika ada jadwal tetapi tidak ada yang dicentang',
   ibadah:'Potongan jika ada jadwal tetapi tidak ada yang dicentang',
   target:'Potongan per target yang lewat tenggat dan belum selesai',
   bonus:'Potongan sekali jika satu hari terlewat'
  }
  for(const [k,label] of Object.entries(labels)){
   const line=row(settings)
   const edit=btn(line,label,()=>{
    const fields=[['use','Perhitungan XP',['Aktif','Nonaktif'],off.has(k)?'Nonaktif':'Aktif']]
    const ids=[]
    function plus(key,title){
     ids.push(key)
     fields.push([key,title,'number',rates[key],0,100000])
    }
    if(k==='bonus')for(const n of milestones)plus('b'+n,'Bonus XP setelah '+n+' hari berturut-turut')
    else if(k==='note'){
     plus('note','XP jika mencatat ide (sekali sehari)')
     plus('noteDone','XP untuk setiap ide yang selesai')
    }
    else if(k==='target'){
     stages(p).forEach((n,i)=>{
      fields.push(['stage'+i,'Persentase untuk bonus ke-'+(i+1)+' (%)','number',n,1,99])
      plus('target'+(i+1),'Tambahan XP tahap '+(i+1))
     })
     plus(k,'Tambahan XP saat target selesai 100%')
    }else if(k==='jurnal')plus(k,'XP jika mengisi jurnal hari ini')
    else{
     const [mid,full]=tierKeys(k)
     fields.push(['min','Minimal pencapaian untuk mendapat XP (%)','number',threshold(p,k),1,99])
     plus(mid,'XP jika target tercapai sebagian')
     plus(full,'XP jika mencapai 100% dari target')
     if(k==='ngaji')plus('khatam','Bonus XP setiap khatam')
    }
    fields.push(['cut',cutsWhen[k]+' (XP)','number',costFor(p,k),0,100000])
    form('Atur XP · '+label,fields,v=>{
     const [mid,full]=tierKeys(k)
     if(k==='target'&&!(v.stage0<v.stage1&&v.stage1<v.stage2))throw Error('Persentase tahap harus berurutan dari kecil ke besar.')
     if(v.min!==undefined&&v[full]<v[mid])throw Error('Poin untuk target penuh tidak boleh lebih kecil dari poin untuk target sebagian.')
     const disabled=new Set(off)
     if(v.use==='Aktif')disabled.delete(k);else disabled.add(k)
     const values={xpOff:[...disabled],xpRates:Object.fromEntries(ids.map(key=>[key,v[key]])),xpCosts:{[k]:v.cut}}
     if(k==='target')values.xpStages=[v.stage0,v.stage1,v.stage2]
     if(v.min!==undefined)values.xpThresholds={[k]:v.min}
     if(k==='jurnal')values.xpMiss=v.cut
     return save('preferensi','utama',values,true)
    },inputs=>explain(inputs,k,p))
   })
   edit.style.cssText='flex:1;min-width:0;text-align:left;overflow-wrap:anywhere'
   const [mid,full]=tierKeys(k)
   const hint=k==='note'?'Catat +'+rates.note+' / hari · Selesai +'+rates.noteDone+' / ide':k==='target'?stages(p).concat(100).map((n,i)=>n+'% +'+rates[i===3?k:'target'+(i+1)]).join(' · '):k==='jurnal'?'Terisi +'+rates[k]:k==='bonus'?'Bonus hari berturut-turut':'Mulai '+threshold(p,k)+'% → '+rates[mid]+' XP · 100% → '+rates[full]+' XP'
   add(line,'small',off.has(k)?'Nonaktif':hint+(costFor(p,k)?' · Potongan '+costFor(p,k)+' XP':' · Tanpa potongan')).style.flex='1 1 150px'
  }
  const daily=history[0]?.date===today?history[0].xp:0
  const months=monthly(history)
  overview(root,xp,daily,streak,best)
  monthPanel(root,months)
  if(globalThis.navigator?.onLine&&!globalThis.haqqiPending?.()&&!Array.from(state.xpChecks?.values()||[]).some(c=>c.busy)){
   const menus=Object.keys(baseLabels).map(k=>off.has(k)?null:totals[k]-cuts[k]+adjust[k])
   saveSummary(ctx.user.uid,{version:1,day:today,xp,daily,streak,best,menus,months})
  }
  if(p.xpNote){
   const note=box(root,'Catatan')
   add(note,'div',p.xpNote).style.cssText='white-space:pre-wrap;overflow-wrap:anywhere'
  }
  showBadges(root,best)
  const detail=box(root,'Total XP per menu')
  for(const [k,label] of Object.entries(labels)){
   const r=row(detail)
   add(r,'span',label+(k==='target'&&!off.has(k)?' · '+targets+' tercapai':'')).style.flex='1'
   add(r,'strong',off.has(k)?'Nonaktif':(totals[k]-cuts[k]+adjust[k]).toLocaleString('id-ID')+' XP')
   if(k==='note'&&!off.has(k)){
    add(detail,'small',logged+' hari mencatat · '+doneIdeas+' ide selesai')
   }
   if(cuts[k]||adjust[k])add(detail,'small','Diperoleh '+totals[k]+' · Potongan −'+cuts[k]+' · Penyesuaian '+signed(adjust[k]))
  }
  add(detail,'p','Potongan harian baru berlaku setelah kamu pernah mendapat XP di menu itu. Hari ini belum dipotong. Penyesuaian manual mengubah total XP tanpa mengubah hitungan hari berturut-turut.')
  add(detail,'small','Bonus tiap tahap target dihitung sekali berdasarkan progres terkini. XP mengikuti data dan aturan saat ini. Poin ibadah hanya untuk memantau kebiasaan.')
  const log=box(root,'Riwayat XP aktivitas harian')
  if(!history.length)add(log,'p','Belum ada poin dari aktivitas harian.')
  if(history.length)add(log,'small','Ketuk tanggal untuk melihat poin yang kamu dapat dan potongannya.')
  const start=state.offset=Math.min(state.offset||0,Math.max(0,Math.floor((history.length-1)/10)*10))
  for(const a of history.slice(start,start+10)){
   const line=add(log,'details')
   line.style.padding='7px 0'
   add(line,'summary',fmt(a.date)+' · '+signed(a.xp)+' XP')
   if(a.idea)add(line,'p',[a.idea.created?'Mencatat ide +'+rates.note+' XP':'',a.idea.done?a.idea.done+' ide selesai +'+(a.idea.done*rates.noteDone)+' XP':''].filter(Boolean).join(' · '))
   add(line,'small',Object.entries(a.parts).map(([k,n])=>(k.startsWith('cut_')?'Potongan · '+labels[k.slice(4)]:labels[k])+' '+signed(n)).join(' · '))
  }
  const nav=row(log)
  if(start)btn(nav,'Lebih baru',()=>{state.offset-=10;redraw()})
  if(start+10<history.length)btn(nav,'Lebih lama',()=>{state.offset+=10;redraw()})
 })
}
