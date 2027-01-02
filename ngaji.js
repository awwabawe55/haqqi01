import {periods,dates,months} from './planner.js'
import {mount,add,btn,box,row,metrics,pick,fmt,form,table,sum,week} from './inti.js'
// Halaman pertama tiap juz, diikuti batas akhir eksklusif.
const starts=[1,...Array.from({length:29},(_,i)=>(i+1)*20+2),605]
// Halaman 0 berarti belum mulai. Sesudah 604, juz 30 berlanjut ke juz 1.
export const position=h=>h===0?0:Math.max(1,starts.findIndex(n=>n>h))
// Hanya data lama yang belum memiliki juz memakai perkiraan dari halaman.
function savedJuz(hal,juz){
 if(hal===0)return 0
 return Number.isInteger(juz)&&juz>=1&&juz<=30?juz:position(hal)
}
// Patokan otomatis dihitung dari bacaan terakhir tanpa membuat entri harian atau XP.
function opening(base,last,month){
 const year=month.slice(0,4)
 if(last.id.slice(0,7)===month)return last
 const override=base.monthly?.[month]
 const hal=override??(last.id.slice(0,4)!==year?base.yearly?.[year]:null)
 if(!Number.isInteger(hal)||hal<0||hal>604)return last
 return {id:'awal',...(override!=null?{month}:{year}),hal,juz:savedJuz(hal,override!=null?base.monthlyJuz?.[month]:base.yearlyJuz?.[year])}
}
function previous(base,all,day){
 return opening(base,all.filter(x=>x.id<day).at(-1)||base,day.slice(0,7))
}
export function calculate(rows){
 const base=rows.find(x=>x.id==='awal')
 if(!base)return []
 let last=base
 return rows.filter(x=>x.id!=='awal').sort((a,b)=>a.id.localeCompare(b.id)).map(x=>{
  const start=opening(base,last,x.id.slice(0,7)),wrap=x.hal<start.hal
  last={...x,juz:savedJuz(x.hal,x.juz)}
  return {...last,start,pages:x.hal-start.hal+(wrap?604:0),
   juzDiff:Math.max(0,last.juz-savedJuz(start.hal,start.juz)+(wrap?30:0)),
   khatam:Number(start.hal!==604&&(wrap||x.hal===604))}
 })
}
export function totals(list){
 return [list.length,sum(list,x=>x.pages),sum(list,x=>x.juzDiff),sum(list,x=>x.khatam)]
}
// Sertakan batas bacaan di luar periode untuk selisih dan validasi edit.
export function readingKey(s){
 if(s.fullReadings)return ''
 const p=s.recap||{date:s.date,mode:s.ngMode||'Bulanan'}
 const ds=p.mode==='Mingguan'?week(p.date):p.mode==='Harian'?[p.date]:dates(p.date.slice(0,7))
 const y=p.date.slice(0,4)
 const lo=s.readYear?[ds[0],y+'-01-01'].sort()[0]:ds[0]
 const hi=s.readYear?[ds.at(-1),y+'-12-31'].sort()[1]:ds.at(-1)
 return [lo,hi,...(s.date<lo||s.date>hi?[s.date,s.date]:[])].join('|')
}
// Cari mundur dengan rentang tanggal berurutan naik. ID tanggal memakai YYYY-MM-DD.
// Periksa satu hari dahulu. Perlebar hanya bila kosong, berhenti di catatan pertama.
function earlier(day,n){
 const date=new Date(day+'T00:00:00Z')
 date.setUTCDate(date.getUTCDate()-n)
 return date.toISOString().slice(0,10)
}
export function readingWindow(F,c,key,next,error){
 if(F.hasCollection?.(c))return F.onSnapshot(c,next,error)
 const id=F.documentId(),w=(op,v)=>F.where(id,op,v)
 const parts=key.split('|'),ranges=[],active=new Map()
 let closed=false,running=false,again=false
 function watch(scope,...args){
  let entry=active.get(scope)
  if(!entry){
   entry={}
   active.set(scope,entry)
   entry.stop=F.onSnapshot(F.query(c,...args),s=>{
    if(closed||active.get(scope)!==entry)return
    entry.docs=s.docs
    update()
   },error,c.path+'@'+scope)
  }
  return entry.docs
 }
 function update(){
  if(running){again=true;return}
  running=true
  do{
   again=false
   collect()
  }while(again&&!closed)
  running=false
 }
 function collect(){
  const first=active.get('!read:first')?.docs
  const base=active.get('!read:base')?.docs
  if(!first||!base)return
  const docs=new Map()
  const include=list=>{for(const doc of list)docs.set(doc.id,doc)}
  include(base);include(first)
  let ready=true
  for(const r of ranges){
   const inside=active.get(r.a+'|'+r.b)?.docs
   const after=active.get('!read:after:'+r.b)?.docs
   if(!inside||!after)ready=false
   else{include(inside);include(after)}
   if(F.limitToLast){
    const scope='!read:before:last:'+r.a
    r.scopes=[scope]
    const prior=watch(scope,w('<',r.a),F.orderBy(id),F.limitToLast(1))
    if(!prior)ready=false
    else include(prior)
    continue
   }
   let end=r.a,depth=0
   do{
    const start=earlier(end,[1,7,31,90][depth]||366)
    const scope='!read:before:'+end+':'+start
    r.scopes[depth++]=scope
    const prior=watch(scope,w('>=',start),w('<',end),F.orderBy(id))
    if(!prior){ready=false;break}
    if(prior.length){include([prior.at(-1)]);break}
    end=start
   }while(first[0]?.id<end)
   // Setelah pengisian tanggal yang lebih dekat, lepas rentang lama.
   r.scopes.length=depth
  }
  const keep=new Set(ranges.flatMap(r=>r.scopes))
  for(const [scope,entry] of active){
   if(scope.startsWith('!read:before:')&&!keep.has(scope)){
    active.delete(scope)
    entry.stop?.()
   }
  }
  if(ready&&!again)next({docs:[...docs.values()]})
 }
 running=true
 for(let i=0;i<parts.length;i+=2){
  const a=parts[i],b=parts[i+1]
  ranges.push({a,b,scopes:[]})
  watch(a+'|'+b,w('>=',a),w('<=',b))
  watch('!read:after:'+b,w('>',b),w('<','awal'),F.orderBy(id),F.limit(1))
 }
 watch('!read:base',w('==','awal'))
 watch('!read:first',F.orderBy(id),F.limit(1))
 running=false
 update()
 return ()=>{closed=true;for(const entry of active.values())entry.stop();active.clear()}
}
export function render(ctx){const back=ctx.el('back')
 const stop=mount(ctx.F.limit?{...ctx,windowKey:readingKey,windowListen:readingWindow}:ctx,['ngaji','preferensi'],({root,data,state,redraw,save,del,remove,safe})=>{
 if(state.readings?.source!==data.ngaji){
  state.readings={source:data.ngaji,base:data.ngaji.find(x=>x.id==='awal'),all:calculate(data.ngaji)}
 }
 const {base,all}=state.readings
 const d=state.date,cur=all.find(x=>x.id===d),prev=base&&previous(base,all,d)
 ctx.xp?.(add(root,'small'),cur,d)
 const target=data.preferensi.find(x=>x.id==='utama')?.target||20
 const editTarget=()=>form('Atur target ngaji',[
  ['target','Target halaman per hari','number',target,1,604]
 ],v=>save('preferensi','utama',v,true))
 // Simpan hanya koreksi manual. Nilai 0 berbeda dari kolom kosong (otomatis).
 function editOpening(month=''){
  const monthly=!!month,initial=month||d.slice(0,4)
  const firstYear=base?.date?.slice(0,4),today=ctx.date()
  const fields=[['year','Tahun','text',initial.slice(0,4)]]
  if(monthly)fields.push(['month','Bulan',months.map((name,i)=>({key:String(i+1).padStart(2,'0'),name})),month.slice(5)])
  fields.push(['hal','?Halaman terakhir yang sudah dibaca (0–604)','number','',0,604],['juz','?Juz (0–30)','number','',0,30])
  const key=v=>v.year+(monthly?'-'+v.month:'')
  const rootYear=k=>!monthly&&(!base||k===firstYear)
  const group=monthly?'monthly':'yearly'
  const stored=k=>rootYear(k)?base?.hal:base?.[group]?.[k]
  const juzKey=group+'Juz'
  const storedJuz=k=>stored(k)==null?null:savedJuz(stored(k),rootYear(k)?base?.juz:base?.[juzKey]?.[k])
  const valid=k=>/^\d{4}$/.test(k.slice(0,4))&&+k.slice(0,4)>=1900&&+k.slice(0,4)<=9998&&
   (monthly?/^\d{4}-(0[1-9]|1[0-2])$/.test(k):k.length===4)
  const earlierStart=k=>base&&(monthly?k<base.date.slice(0,7):k<firstYear)
  let inputs
  form(monthly?'Posisi awal bulan':'Posisi awal tahun',fields,v=>{
   const k=key(v)
   if(!valid(k))throw Error('Ketik tahun dengan 4 angka antara 1900 dan 9998.')
   if(!base&&k>today.slice(0,4))throw Error('Pilih tahun mulai hingga tahun ini dahulu.')
   const hal=inputs.hal.value===''?null:v.hal
   if(rootYear(k)&&hal===null)throw Error('Isi halaman awal. Gunakan 0 jika belum mulai.')
   const juz=inputs.juz.value===''?null:v.juz
   if((hal===null)!==(juz===null))throw Error('Isi halaman dan juz bersama, atau kosongkan keduanya.')
   if((hal===0)!==(juz===0))throw Error('Gunakan juz 0 hanya untuk halaman 0.')
   if((stored(k)??null)===hal&&storedJuz(k)===juz)return
   const first=all.find(x=>x.id.startsWith(k+'-'))
   if(first&&hal>first.hal&&hal<604&&(monthly||base.monthly?.[first.id.slice(0,7)]==null)&&
    !confirm('Halaman awal melebihi bacaan pertama. Hitung sebagai melewati khatam?'))throw Error('Periksa halaman awal.')
   const patch=rootYear(k)?{date:base?.date||k+'-01-01',hal,juz}:{[group]:{[k]:hal},[juzKey]:{[k]:juz}}
   if(earlierStart(k)&&hal!==null){
    const date=k+(monthly?'-01':'-01-01')
    if(!confirm('Majukan tanggal mulai ke '+fmt(date)+'? Patokan tahun '+firstYear+' tetap disimpan.'))throw Error('Tanggal mulai belum diubah.')
    patch.date=date
    if(k.slice(0,4)<firstYear){
     patch.yearly={[firstYear]:base.hal}
     patch.hal=monthly?0:hal
     patch.yearlyJuz={[firstYear]:savedJuz(base.hal,base.juz)}
     patch.juz=monthly?0:juz
    }
   }
   return save('ngaji','awal',patch,true)
  },v=>{
   inputs=v
   v.year.inputMode='numeric'
   v.year.maxLength=4
   v.year.pattern='[0-9]{4}'
   v.year.placeholder='Contoh 2028'
   const hint=add(v.juz.parentElement,'small')
   const refresh=()=>{
    const k=key({year:v.year.value,month:v.month?.value})
    v.hal.required=rootYear(k)
    v.hal.value=String(stored(k)??(rootYear(k)?0:''))
    v.hal.placeholder=rootYear(k)?'0':'Otomatis'
    v.juz.required=rootYear(k)
    v.juz.value=String(storedJuz(k)??(rootYear(k)?0:''))
    v.juz.placeholder='Ketik nomor juz'
    hint.textContent=!valid(k)?'Ketik tahun 4 angka (1900–9998).':
     rootYear(k)?'Isi 0 jika belum mulai membaca.':
     monthly?'Kosongkan halaman dan juz untuk mengikuti bacaan terakhir atau patokan tahun.':
     'Berlaku untuk bacaan pertama tahun ini. Kosongkan halaman dan juz untuk melanjutkan bacaan sebelumnya. Pengaturan bulan diutamakan.'
   }
   v.year.oninput=refresh
   if(v.month)v.month.onchange=refresh
   refresh()
  })
 }
 const editBase=()=>editOpening()
 if(!base){add(root,'p','Isi posisi terakhir sebelum pencatatan pertama. Patokan ini cukup diisi sekali.');const actions=row(root);btn(actions,'Atur posisi awal',editBase,'primary');btn(actions,'Atur target ngaji',editTarget);return}
 const top=row(root)
 const today=ctx.date(),tomorrow=earlier(today,-1)
 function selectDay(value){
  state.date=value;state.recap=null;state.lastNg=value;redraw()
 }
 pick(top,'date',d,selectDay,tomorrow).min=base.date
 btn(top,'Hari ini',()=>selectDay(today))
 btn(top,'Besok',()=>selectDay(tomorrow))
 btn(top,'Posisi awal',editBase)
 btn(top,'Atur target ngaji',editTarget)
 if(d<base.date){add(root,'p','Pencatatan dimulai '+fmt(base.date));return}
 if(d===tomorrow)add(root,'small','Besok · '+fmt(d)+' · XP dihitung mulai besok.')
 metrics(root,[['Jumlah halaman',cur?.pages||0],['Jumlah juz',cur?.juzDiff||0],['Target '+target+' halaman',Math.round((cur?.pages||0)*100/target)+'%']])
 const b=box(root,'Posisi bacaan')
 const prior=prev===base?[]:[prev]
 table(b,['Posisi',...prior.map(x=>x.month?'Awal bulan':x.year?'Awal tahun':fmt(x.id)),fmt(d)],
  ['ayat','surah','juz','hal'].map((k,i)=>[['Ayat','Surah','Juz','Halaman'][i],...prior.map(x=>x[k]??'—'),cur?.[k]??'—']))
 add(b,'p','Jumlah juz dihitung dari selisih nomor juz. Dari juz 30 ke juz 1 dihitung 1. Khatam tercatat saat halaman 604 selesai dibaca.')
 const a=row(b)
 function storeDay(d,cur,v){
 const prev=cur?.start||previous(base,all,d)
  v.ayat=v.ayat||''
  if(!Number.isInteger(v.juz)||v.juz<1||v.juz>30)throw Error('Isi juz 1 sampai 30.')
  if(v.hal!==cur?.hal&&v.hal<prev.hal&&prev.hal<604&&!confirm('Halaman lebih kecil dari sebelumnya. Hitung sebagai melewati khatam?'))throw Error('Silakan periksa halaman.')
  const next=all.find(x=>x.id>d)
  if(next&&v.hal!==cur?.hal&&v.hal>next.hal&&v.hal<604&&!confirm('Posisi ini melewati catatan berikutnya. Catatan berikutnya akan dihitung sebagai siklus baru. Lanjutkan?'))throw Error('Periksa kembali posisi.')
  return save('ngaji',d,v)
 }
 function edit(d,cur){
 form(fmt(d),[
 ['ayat','?Ayat (opsional)','number',cur?.ayat||'',1,286],['surah','?Surah · nama atau nomor (opsional)','text',cur?.surah||''],
 ['hal','Halaman terakhir selesai dibaca','number',cur?.hal||'',1,604],['juz','Juz (1–30)','number',cur?.juz||'',1,30]
 ],v=>{
  return storeDay(d,cur,v)
 })
 }
 btn(a,cur?'Perbarui bacaan':'＋ Catat bacaan',()=>edit(d,cur),'primary')
 if(cur)del(a,'ngaji',d,'Hapus posisi ini dan hitung ulang selisih?')
 const summary=box(root,'Rekap')
 const period=state.recap??={date:d,mode:state.ngMode||'Bulanan'}
 const span=periods(summary,period,ctx,()=>{state.ngMode=period.mode;redraw()},undefined,'Bulanan',tomorrow)
 const month=period.date.slice(0,7),year=month.slice(0,4)
 if(period.mode==='Bulanan'&&month>=(base.date||'').slice(0,7)){
  const openingDay=month+'-01',point=previous(base,all,openingDay)
  const name=months[+month.slice(5)-1]+' '+year
  const source=point.month?'manual':point.year?'awal tahun '+point.year:point===base?'posisi awal':'dari '+fmt(point.id)
  const line=row(summary)
  add(line,'small','Awal '+name+' · Halaman '+point.hal+' · Juz '+savedJuz(point.hal,point.juz)+' · '+source)
  btn(line,'Edit awal bulan',()=>editOpening(month))
  if(point.month)btn(line,'Kembali otomatis',()=>{
   if(confirm('Hapus patokan manual bulan '+name+'?'))safe(()=>save('ngaji','awal',{monthly:{[month]:null},monthlyJuz:{[month]:null}},true))
  })
 }
 const list=all.filter(x=>x.id>=span[0]&&x.id<=span.at(-1))
 const [count,pages,juz,khatam]=totals(list)
 add(summary,'h3',pages+' halaman · '+juz+' juz · '+khatam+' khatam')
 const full=state.fullReadings||!ctx.F.limit
 add(summary,'small',count+' hari tercatat'+(full?' · '+sum(all,x=>x.khatam)+' khatam seluruhnya':''))
 if(!full)btn(summary,'Hitung total khatam',()=>{state.fullReadings=true;redraw()})
 add(summary,'p','Ketuk Ayat, Surah, Posisi juz, atau Halaman untuk mengisi atau mengedit. Ketuk tanggal untuk menghapus bacaan hari itu.')
 add(root,'style',`#list .ngRec{max-height:49dvh;overflow:auto;margin:8px 0}
 #list .ngRec :is(td,th){padding:5px 7px;font-size:13px}
 #list .ngRec th{z-index:2}
 #list .ngRec button{padding:5px 7px;min-height:32px;font-size:12px;margin-right:4px;border-radius:9px}
 #list .ngRec .ngDay{background:var(--navSoft)}
 #list .ngRec td:nth-child(n+2){text-align:center}
 #list .ngRec .ngField{width:68px;min-width:0;max-width:none;background:transparent;color:inherit;border:0;border-radius:5px;padding:0 2px;min-height:0;height:26px;margin:0;box-sizing:border-box;vertical-align:middle;text-align:center;font-size:14px;cursor:text;appearance:textfield}
 #list .ngRec .ngField[type=number]::-webkit-inner-spin-button,
 #list .ngRec .ngField[type=number]::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
 #list .ngRec .ngField[type=text]{width:108px}
 #list .ngRec .ngField:focus{outline:1px solid #459978;background:var(--navSoft);font-size:16px}
 #list .ngRec .ngDate{background:transparent;border:0;color:var(--navFg);text-decoration:underline dotted;text-underline-offset:3px;min-height:26px;margin:0;padding:0}
 #list .ngRec .ngTools{position:sticky;left:0;display:flex;width:fit-content;gap:4px;align-items:center}
 #list .ngRec .ngTools[hidden]{display:none}
 #list .ngRec td{padding:1px 5px;height:26px;vertical-align:middle}
 #list .ngRec .ngFoot{background:var(--navSoft)}`)
 const h=['Tanggal','Ayat','Surah','Posisi juz','Halaman','Jumlah halaman','Jumlah juz','Khatam']
 const lookup=new Map(list.map(x=>[x.id,x]))
 const wrap=add(summary,'div','','hscroll ngRec'),t=add(wrap,'table'),head=add(t,'tr')
 h.forEach(v=>add(head,'th',v))
 let focus
 for(const day of span){
  const x=lookup.get(day),tr=add(t,'tr','',day===today?'ngDay':'')
  const label=fmt(day)+(day===tomorrow?' · Besok':'')
  const dateCell=add(tr,'td')
  const cells=x?[x.ayat||'-',x.surah||'-',x.juz,x.hal,x.pages,x.juzDiff,x.khatam]:Array(7).fill('-')
  const fields={},draft=state.drafts??=new Map()
  const allowed=day>=base.date&&day<=tomorrow
  if(x){
   const erase=btn(dateCell,label,()=>{
    if(confirm('Hapus seluruh bacaan '+label+' dan hitung ulang selisih?')){
     draft.delete(day)
     safe(()=>remove('ngaji',day))
    }
   },'ngDate')
   erase.title='Hapus bacaan '+label
   erase.setAttribute('aria-label',erase.title)
  }else dateCell.textContent=label
  const keys=['ayat','surah','juz','hal']
  const read=()=>({ayat:fields.ayat.value,surah:fields.surah.value,juz:fields.juz.value,hal:fields.hal.value})
  let tools,foot,commit,cancel
  const cols=cells.map((v,i)=>{
   const td=add(tr,'td'),k=keys[i]
   if(!allowed||!k){td.textContent=v;return td}
   const input=fields[k]=add(td,'input','','ngField')
   input.type=k==='surah'?'text':'number'
   input.placeholder='-'
   input.setAttribute('aria-label',h[i+1]+' '+label)
   if(k==='surah')input.maxLength=150
   else{input.inputMode='numeric';input.min=1;input.max=k==='hal'?604:k==='juz'?30:286;input.required=k==='hal'||k==='juz'}
   input.value=draft.get(day)?.[k]??x?.[k]??''
   input.oninput=()=>{
    draft.set(day,read())
    tools.hidden=foot.hidden=false
    for(const j of [4,5,6])cols[j].textContent='-'
   }
   input.onkeydown=e=>{if(e.key==='Enter'&&!tools.hidden)commit.click();if(e.key==='Escape')cancel.click()}
   return td
  })
  if(allowed){
   foot=add(t,'tr','','ngFoot')
   const holder=add(foot,'td')
   holder.colSpan=h.length
   tools=add(holder,'div','','ngTools')
   tools.hidden=foot.hidden=!draft.has(day)
   commit=btn(tools,'Simpan',async()=>{
    const v=read()
    for(const field of Object.values(fields))if(!field.reportValidity())return
    state.lastNg=day;commit.disabled=true
    try{
     const write=storeDay(day,x,{hal:+v.hal,juz:+v.juz,ayat:+v.ayat,surah:v.surah.trim()})
     draft.delete(day)
     await write
    }catch(err){draft.set(day,v);redraw();alert(err.message)}
    finally{commit.disabled=false}
   },'primary')
   cancel=btn(tools,'Batal',()=>{draft.delete(day);redraw()})
   add(tools,'small',day)
   if(draft.has(day))fields.hal.oninput()
  }
  if(day===(span.includes(state.lastNg)?state.lastNg:period.date)||(!focus&&x))focus=tr
 }
 if(focus)wrap.scrollTop=Math.max(0,focus.offsetTop-head.offsetTop-wrap.clientHeight/2)
 if(!full&&!state.readYear){
  btn(root,'Rekap tahunan · '+year,()=>{state.readYear=true;redraw()})
  return
 }
 const annual=add(root,'details','','hbox')
 annual.open=!!state.readYear
 add(annual,'summary','Rekap tahunan · '+year)
 const heads=['Bulan','Hari tercatat','Halaman','Jumlah juz','Khatam']
 const yearly=all.filter(x=>x.id.startsWith(year+'-'))
 const rows=months.map((name,i)=>[name,...totals(yearly.filter(x=>+x.id.slice(5,7)===i+1))])
 rows.push(['Total',...totals(yearly)])
 table(annual,heads,rows)
})
 back.hidden=true
 return ()=>{back.hidden=false;stop()}
}
