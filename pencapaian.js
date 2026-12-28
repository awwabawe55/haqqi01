import {arrange} from './menu.js'
import {mount,add,btn,row,box,form,fmt,metrics} from './inti.js'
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
const points={note:5,noteDone:15,tasbihHalf:5,ngajiHalf:10,target1:10,target2:15,target3:20,tasbih:10,ngaji:20,khatam:100,ibadah:15,ibadahFull:30,kegiatan:10,kegiatanFull:20,checklist:5,checklistFull:10,jurnal:5,target:50,b3:20,b7:50,b14:100,b30:250,b100:1000}
const keys=['preferensi','tasbih','ngaji','ibadah','ibadahItem','checklist','checklistItem','kegiatan','jurnal','target','notes']
const stamp=d=>Date.parse(d+'T00:00Z')/86400000
const costs={note:0,tasbih:5,ngaji:10,ibadah:10,kegiatan:10,checklist:5,jurnal:2,target:20,bonus:0}
const costFor=(p,k)=>p.xpCosts?.[k]??(k==='jurnal'?p.xpMiss??2:costs[k])
const threshold=(p,k)=>p.xpThresholds?.[k]??50
const stages=p=>p.xpStages||[25,50,75]
const tierKeys=k=>['tasbih','ngaji'].includes(k)?[k+'Half',k]:[k,k+'Full']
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
  const [mid,full]=tierKeys(k)
  const base=!total||n<=0?0:n>=total?rates[full]:n*100>=total*threshold(p,k)?rates[mid]:0
  award(d,k,base+extra)
 }
 const tas=new Map()
 for(const x of data.tasbih)if(+x.target>0)for(const d of Object.keys(x)){
  if(+x[d]>0&&/^\d{4}-\d{2}-\d{2}$/.test(d)){
   const old=tas.get(d)
   if(!old||x[d]/x.target>old[0]/old[1])tas.set(d,[+x[d],+x.target])
  }
 }
 for(const [d,pair] of tas)ratio(d,'tasbih',...pair)
 for(const x of calculate(data.ngaji))ratio(x.id,'ngaji',x.pages,p.target||20,x.khatam*rates.khatam)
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
 const tasks=new Map()
 for(const x of data.kegiatan){
  const a=tasks.get(x.date)||[0,0]
  a[1]++;if(x.status==='Selesai')a[0]++
  tasks.set(x.date,a)
 }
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
  totals.target=targets*rates.target
  for(const x of data.target)if(x.goal>0)stages(p).forEach((percent,i)=>{
   if(x.done*100>=percent*x.goal)totals.target+=rates['target'+(i+1)]
  })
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
const snapshots=new WeakMap(), versions=new WeakMap(), sessions=new WeakMap()
let serial=0
function xpRows(s,k){
 if(snapshots.has(s))return snapshots.get(s)
 const rows=s.docs.map(doc=>{
  const id=doc.id,x=doc.data()
  if(k==='jurnal')return {id,note:x.note?.trim()||x.answers?.some(q=>String(q.answer??'').trim())?'1':''}
  if(k==='kegiatan')return {id,date:x.date,status:x.status}
  if(k==='ngaji')return {id,hal:x.hal}
  if(k==='notes')return {id,ideaStage:x.ideaStage,ideaDate:x.ideaDate,ideaDoneDate:x.ideaDoneDate}
  if(k==='target')return {id,due:x.due,goal:x.goal,done:x.done}
  return {...x,id}
 })
 snapshots.set(s,rows)
 versions.set(rows,++serial)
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
const counts=new WeakMap()
function completion(data,k){
 const marks=data[k],schedules=data[k+'Item']
 const prior=counts.get(marks)
 if(versions.has(marks)&&prior?.schedules===schedules)return prior.rows
 const list=items(data,k,k==='ibadah'?defaults:[])
 const rows=marks.map(x=>{
  let done=0,total=0
  for(const v of list){
   if(x[v.id]===true){done++;total++}
   else if(due(v,x.id))total++
  }
  return [x.id,done,total]
 })
 if(versions.has(marks))counts.set(marks,{schedules,rows})
 return rows
}

export function render(ctx){
 return mount({...ctx,fullHistory:true,xpRows},keys,({root,data,save,state,redraw})=>{
  const p=data.preferensi.find(x=>x.id==='utama')||{},today=ctx.date()
  const {xp,streak,best,targets,logged,doneIdeas,cuts,adjust,totals,history,rates,off}=cachedScore(ctx.F,data,today,p)
  const labels=sourceLabels(ctx.menuDefaults,p.menuUtama)
  const level=Math.floor(xp/500)+1,remaining=500-xp%500
  const top=row(root)
  btn(top,'Catatan',()=>form('Catatan pencapaian',[['note','?Refleksi dan rencana pribadi','textarea',p.xpNote||'']],v=>save('preferensi','utama',{xpNote:v.note},true)),'primary')
  const settings=add(root,'details','','hbox')
  add(settings,'summary','Atur XP')
  settings.open=!!state.editXP
  settings.ontoggle=()=>{if(settings.isConnected)state.editXP=settings.open}
  add(settings,'small','Pilih menu. Perubahan berlaku juga untuk riwayat. Isi 0 untuk mematikan potongan. Saldo tiap menu minimal 0 XP. Ketuk nama menu untuk mengedit.')
  add(settings,'p','Di bawah ambang, progres di atas nol mendapat 0 XP tanpa potongan. Untuk '+labels.tasbih+', persentase tertinggi yang dipakai. Bonus tahap '+labels.target+' dijumlahkan satu kali per tahap.')
  const rules={
   tasbih:['Minimal satu target dzikir tercapai per hari','Tidak ada hitungan pada dzikir bertarget'],
   ngaji:['Target halaman harian tercapai','Tidak membaca satu halaman pun'],
   note:['Ide','Hari tanpa ide baru atau ide selesai (0 untuk mematikan)'],
   jurnal:['Minimal satu isian atau catatan pribadi','Hari kosong'],
   kegiatan:['Ambang tercapai','Tidak ada tugas yang selesai pada hari bertugas'],
   checklist:['Ambang tercapai','Tidak ada centang pada hari terjadwal'],
   ibadah:['Ambang tercapai','Tidak ada centang pada hari terjadwal'],
   target:['Setiap target tercapai','Per target lewat tenggat yang belum selesai'],
   bonus:['','Sekali saat streak terputus']
  }
  for(const [k,label] of Object.entries(labels)){
   const line=row(settings)
   const edit=btn(line,label,()=>{
    const fields=[['use','Status',['Aktif','Nonaktif'],off.has(k)?'Nonaktif':'Aktif']]
    const ids=[]
    function plus(key,title){
     ids.push(key)
     fields.push([key,'Tambah XP · '+title,'number',rates[key],0,100000])
    }
    if(k==='bonus')for(const n of milestones)plus('b'+n,n+' hari berturut-turut')
    else if(k==='note'){
     plus('note','Mencatat ide berstatus apa pun, sekali per hari')
     plus('noteDone','Setiap ide berstatus Selesai')
    }
    else if(k==='target'){
     stages(p).forEach((n,i)=>{
      fields.push(['stage'+i,'Tahap '+(i+1)+' (%)','number',n,1,99])
      plus('target'+(i+1),'Bonus tahap '+(i+1))
     })
     plus(k,'Bonus 100% di luar tiga tahap sebelumnya')
    }else if(k==='jurnal')plus(k,rules[k][0])
    else{
     const [mid,full]=tierKeys(k)
     fields.push(['min','Ambang poin sebagian (%)','number',threshold(p,k),1,99])
     plus(mid,'Mencapai ambang hingga kurang dari 100%')
     plus(full,k==='ngaji'?'Target harian '+(p.target||20)+' halaman':k==='tasbih'?'Minimal satu target dzikir tercapai':'Selesai 100%')
     if(k==='ngaji')plus('khatam','Bonus tiap khatam')
    }
    fields.push(['cut','Kurangi XP · '+rules[k][1],'number',costFor(p,k),0,100000],
     ['adjust','Koreksi total XP (+ atau −). Nilai ini menggantikan koreksi lama.','text',String(p.xpAdjust?.[k]||0)])
    form('Atur XP · '+label,fields,v=>{
     const [mid,full]=tierKeys(k)
     if(k==='target'&&!(v.stage0<v.stage1&&v.stage1<v.stage2))throw Error('Persentase tahap harus berurutan dari kecil ke besar.')
     if(v.min!==undefined&&v[full]<v[mid])throw Error('XP untuk 100% harus minimal sama dengan XP ambang.')
     const correction=v.adjust.replace('−','-')
     if(!/^[+-]?\d{1,7}$/.test(correction))throw Error('Masukkan bilangan bulat, misalnya 10, -5 atau 0.')
     const disabled=new Set(off)
     if(v.use==='Aktif')disabled.delete(k);else disabled.add(k)
     const values={xpOff:[...disabled],xpRates:Object.fromEntries(ids.map(key=>[key,v[key]])),xpCosts:{[k]:v.cut},xpAdjust:{[k]:Number(correction)}}
     if(k==='target')values.xpStages=[v.stage0,v.stage1,v.stage2]
     if(v.min!==undefined)values.xpThresholds={[k]:v.min}
     if(k==='jurnal')values.xpMiss=v.cut
     return save('preferensi','utama',values,true)
    })
   })
   edit.style.cssText='flex:1;min-width:0;text-align:left;overflow-wrap:anywhere'
   const [mid,full]=tierKeys(k)
   const hint=k==='note'?'Catat +'+rates.note+' / hari · Selesai +'+rates.noteDone+' / ide':k==='target'?stages(p).concat(100).map((n,i)=>n+'% +'+rates[i===3?k:'target'+(i+1)]).join(' · '):k==='jurnal'?'Terisi +'+rates[k]:k==='bonus'?'Bonus streak':threshold(p,k)+'% +'+rates[mid]+' · 100% +'+rates[full]
   add(line,'small',off.has(k)?'Nonaktif':hint+' · Potongan '+costFor(p,k)+' XP').style.flex='1 1 150px'
  }
  const hero=box(root,'Level '+level+' · '+titles[Math.min(level-1,9)])
  add(hero,'strong',xp.toLocaleString('id-ID')+' XP')
  const bar=add(hero,'progress');bar.max=500;bar.value=xp%500
  bar.style.cssText='display:block;width:100%;height:12px;accent-color:#248064;margin:8px 0'
  bar.setAttribute('aria-label','Progres level')
  add(hero,'small',remaining+' XP lagi menuju level '+(level+1))
  metrics(root,[['XP hari ini',history[0]?.date===today?history[0].xp:0],['Streak',streak+' hari'],['Rekor',best+' hari']])
  if(p.xpNote){
   const note=box(root,'Catatan')
   add(note,'div',p.xpNote).style.cssText='white-space:pre-wrap;overflow-wrap:anywhere'
  }
  const badges=box(root,'Lencana konsistensi'),line=row(badges)
  for(const n of milestones){
   const earned=best>=n
   const b=add(line,'span',(earned?'✓ ':'')+n+' hari')
   b.style.cssText='border:1px solid #859d9366;border-radius:18px;padding:6px 10px;font-size:13px;'+(earned?'background:#19654d;color:white':'')
   b.title=earned?'Diraih':'Belum diraih'
  }
  add(badges,'p','Streak bertambah setiap hari kamu memperoleh XP dari aktivitas harian. Hari ini masih bisa diisi. Bonus diberikan saat mencapai tiap tonggak dalam satu rangkaian.')
  const detail=box(root,'Sumber XP')
  for(const [k,label] of Object.entries(labels)){
   const r=row(detail)
   add(r,'span',label+(k==='target'&&!off.has(k)?' · '+targets+' tercapai':'')).style.flex='1'
   add(r,'strong',off.has(k)?'Nonaktif':(totals[k]-cuts[k]+adjust[k]).toLocaleString('id-ID')+' XP')
   if(k==='note'&&!off.has(k)){
    add(detail,'small',logged+' hari mencatat · '+doneIdeas+' ide selesai')
   }
   if(cuts[k]||adjust[k])add(detail,'small','Diperoleh '+totals[k]+' · Potongan −'+cuts[k]+' · Koreksi '+signed(adjust[k]))
  }
  add(detail,'p','Potongan harian dimulai setelah XP pertama di tiap menu dan hanya berlaku untuk hari yang sudah lewat. Koreksi manual mengubah saldo tanpa mengubah streak.')
  add(detail,'small','Bonus tiap tahap target dihitung sekali berdasarkan progres terkini. XP mengikuti data dan aturan saat ini. Poin ibadah hanya untuk memantau kebiasaan.')
  const log=box(root,'Riwayat harian')
  if(!history.length)add(log,'p','Belum ada XP harian.')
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
