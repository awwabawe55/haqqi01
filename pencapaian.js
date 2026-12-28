import {mount,add,btn,row,box,form,fmt,metrics} from './inti.js'
import {items,due} from './daftar.js'
import {defaults} from './ibadah.js'
import {calculate} from './ngaji.js'

const titles=['Pemula','Perintis','Pembelajar','Konsisten','Disiplin','Tangguh','Tekun','Andal','Inspiratif','Istiqomah']
const labels={tasbih:'Tasbih Digital',ngaji:'Ngaji Harian',ibadah:'Ceklist Ibadah',kegiatan:'Kegiatan Harian',checklist:'Ceklist Harian',jurnal:'Jurnal',target:'Target',bonus:'Bonus konsistensi'}
const milestones=[3,7,14,30,100]
const points={tasbih:10,ngaji:20,khatam:100,ibadah:15,ibadahFull:25,kegiatan:10,kegiatanFull:15,checklist:10,checklistFull:15,jurnal:5,target:50,b3:20,b7:50,b14:100,b30:250,b100:1000}
const keys=['preferensi','tasbih','ngaji','ibadah','ibadahItem','checklist','checklistItem','kegiatan','jurnal','target']
const stamp=d=>Date.parse(d+'T00:00Z')/86400000
export function score(data,today,p={}){
 const rates={...points,...p.xpRates},off=new Set(p.xpOff||[])
 const days=new Map(),totals=Object.fromEntries(Object.keys(labels).map(k=>[k,0]))
 function award(d,k,n){
  if(!n||off.has(k)||d>today||!/^\d{4}-\d\d-\d\d$/.test(d))return
  const a=days.get(d)||{date:d,xp:0,parts:{}}
  a.parts[k]=n;days.set(d,a)
 }
 const tas=new Set()
 for(const x of data.tasbih)if(+x.target>0)for(const d of Object.keys(x))if(+x[d]>=+x.target)tas.add(d)
 for(const d of tas)award(d,'tasbih',rates.tasbih)
 for(const x of calculate(data.ngaji))award(x.id,'ngaji',(x.pages>=(p.target||20)?rates.ngaji:0)+x.khatam*rates.khatam)
 for(const x of data.jurnal)if(x.note?.trim()||x.answers?.some(q=>String(q.answer??'').trim()))award(x.id,'jurnal',rates.jurnal)
 function ratio(d,k,n,total){
  if(total&&n*100>=total*(p.xpMin||80))award(d,k,n===total?rates[k+'Full']:rates[k])
 }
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
 const history=[...days.values()].sort((a,b)=>a.date.localeCompare(b.date))
 let streak=0,best=0,last=-Infinity
 for(const a of history){
  const day=stamp(a.date)
  streak=day===last+1?streak+1:1
  last=day;best=Math.max(best,streak)
  if(!off.has('bonus')&&milestones.includes(streak)&&rates['b'+streak])a.parts.bonus=rates['b'+streak]
  for(const [key,n] of Object.entries(a.parts)){a.xp+=n;totals[key]+=n}
 }
 if(stamp(today)-last>1)streak=0
 const targets=data.target.filter(x=>x.goal>0&&x.done>=x.goal).length
 if(!off.has('target'))totals.target=targets*rates.target
 const xp=Object.values(totals).reduce((a,b)=>a+b,0)
 return {xp,streak,best,targets,totals,history:history.reverse(),rates,off}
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
  if(k==='target')return {id,goal:x.goal,done:x.done}
  return {...x,id}
 })
 snapshots.set(s,rows)
 versions.set(rows,++serial)
 return rows
}
function cachedScore(session,data,today,p){
 const key=JSON.stringify([today,p.target,p.xpMin,p.xpRates,p.xpOff,...keys.slice(1).map(k=>versions.get(data[k])||0)])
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
  const {xp,streak,best,targets,totals,history,rates,off}=cachedScore(ctx.F,data,today,p)
  const level=Math.floor(xp/500)+1,remaining=500-xp%500
  const top=row(root)
  btn(top,'Catatan',()=>form('Catatan pencapaian',[['note','?Refleksi dan rencana pribadi','textarea',p.xpNote||'']],v=>save('preferensi','utama',{xpNote:v.note},true)),'primary')
  btn(top,'Atur XP',()=>{
   const fields=[['min','Ambang ceklist dan kegiatan (%)','number',p.xpMin||80,1,99]]
   for(const [k,label] of Object.entries(labels)){
    fields.push(['use'+k,label,['Aktif','Nonaktif'],off.has(k)?'Nonaktif':'Aktif'])
    const field=(key,name)=>fields.push([key,name+' (XP)','number',rates[key],0,100000])
    if(k==='bonus')for(const n of milestones)field('b'+n,n+' hari berturut-turut')
    else if(k+'Full' in rates){field(k,'Mencapai ambang');field(k+'Full','Selesai 100%')}
    else{
     field(k,{tasbih:'Minimal satu target dzikir tercapai per hari',ngaji:'Target halaman harian tercapai',jurnal:'Mengisi jurnal',target:'Per target tercapai'}[k])
     if(k==='ngaji')field('khatam','Setiap khatam')
    }
   }
   form('Atur XP · berlaku juga untuk riwayat',fields,v=>{
    for(const k of ['checklist','ibadah','kegiatan'])if(v[k+'Full']<v[k])throw Error(labels[k]+': XP 100% harus minimal sama dengan XP ambang.')
    return save('preferensi','utama',{xpMin:v.min,xpOff:Object.keys(labels).filter(k=>v['use'+k]==='Nonaktif'),xpRates:Object.fromEntries(Object.keys(points).map(k=>[k,v[k]]))},true)
   })
  })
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
   add(r,'strong',off.has(k)?'Nonaktif':totals[k].toLocaleString('id-ID')+' XP')
  }
  add(detail,'small','Target pribadi dihitung sekali per target tanpa tanggal. XP mengikuti data dan aturan saat ini. Poin ibadah hanya untuk memantau kebiasaan.')
  const log=box(root,'Riwayat harian')
  if(!history.length)add(log,'p','Belum ada XP harian. Mulai dengan mengisi jurnal atau mencapai target ngaji.')
  const start=state.offset=Math.min(state.offset||0,Math.max(0,Math.floor((history.length-1)/10)*10))
  for(const a of history.slice(start,start+10)){
   const line=add(log,'details')
   line.style.padding='7px 0'
   add(line,'summary',fmt(a.date)+' · +'+a.xp+' XP')
   add(line,'small',Object.entries(a.parts).map(([k,n])=>labels[k]+' +'+n).join(' · '))
  }
  const nav=row(log)
  if(start)btn(nav,'Lebih baru',()=>{state.offset-=10;redraw()})
  if(start+10<history.length)btn(nav,'Lebih lama',()=>{state.offset+=10;redraw()})
 })
}
