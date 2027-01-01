import {periods,dates,months} from './planner.js'
import {mount,add,btn,box,row,metrics,pick,fmt,form,table,sum,week} from './inti.js'
// Halaman pertama tiap juz, diikuti batas akhir eksklusif.
const starts=[1,22,42,62,82,102,121,142,162,182,201,222,242,262,282,302,322,342,362,382,402,422,442,462,482,502,522,542,562,582,605]
export const position=h=>Math.max(1,starts.findIndex(n=>n>h))
function progress(h){
 const i=position(h)-1
 return i+(h-starts[i]+1)/(starts[i+1]-starts[i])
}
const round=n=>Math.round(n*1000)/1000
const display=n=>round(n).toLocaleString('id-ID',{maximumFractionDigits:3})
function linkJuz({hal,juz}){
 const sync=()=>{juz.value=hal.value!==''&&hal.validity.valid?position(+hal.value):''}
 juz.readOnly=true
 hal.oninput=sync
 sync()
}
export function calculate(rows){
 let last=rows.find(x=>x.id==='awal')
 if(!last)return []
 return rows.filter(x=>x.id!=='awal').sort((a,b)=>a.id.localeCompare(b.id)).map(x=>{
  const start=last,wrap=x.hal<start.hal
  last={...x,juz:position(x.hal)}
  return {...last,start,pages:x.hal-start.hal+(wrap?604:0),
   juzDiff:progress(x.hal)-progress(start.hal)+(wrap?30:0),
   khatam:Number(start.hal!==604&&(wrap||x.hal===604))}
 })
}
export function totals(list){
 return [list.length,sum(list,x=>x.pages),round(sum(list,x=>x.juzDiff)),sum(list,x=>x.khatam)]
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
export function readingWindow(F,c,key,next,error){
 if(F.hasCollection?.(c))return F.onSnapshot(c,next,error)
 const id=F.documentId(),w=(op,v)=>F.where(id,op,v)
 // Kunci mengikuti rentang masing-masing, bukan gabungan dua periode.
 const parts=key.split('|'),queries=[['!read:base',w('==','awal')],['!read:first',F.orderBy(id),F.limit(1)]]
 for(let i=0;i<parts.length;i+=2){
  const a=parts[i],b=parts[i+1]
  queries.push([a+'|'+b,w('>=',a),w('<=',b)],
   ['!read:before:'+a,w('<',a),F.orderBy(id,'desc'),F.limit(1)],
   ['!read:after:'+b,w('>',b),w('<','awal'),F.orderBy(id),F.limit(1)])
 }
 const snaps=new Map()
 const stops=queries.map(([scope,...args],i)=>F.onSnapshot(F.query(c,...args),s=>{
  snaps.set(i,s)
  if(snaps.size!==queries.length)return
  const docs=new Map()
  for(const snap of snaps.values())for(const d of snap.docs)docs.set(d.id,d)
  next({docs:[...docs.values()]})
 },error,c.path+'@'+scope))
 return ()=>stops.forEach(stop=>stop())
}
export function render(ctx){const back=ctx.el('back')
 const stop=mount(ctx.F.limit?{...ctx,windowKey:readingKey,windowListen:readingWindow}:ctx,['ngaji','preferensi'],({root,data,state,redraw,save,del,remove,safe})=>{
 if(state.readings?.source!==data.ngaji){
  state.readings={source:data.ngaji,base:data.ngaji.find(x=>x.id==='awal'),all:calculate(data.ngaji)}
 }
 const {base,all}=state.readings
 const d=state.date,cur=all.find(x=>x.id===d),prev=all.filter(x=>x.id<d).at(-1)||base
 const target=data.preferensi.find(x=>x.id==='utama')?.target||20
 const editTarget=()=>form('Atur target ngaji',[
  ['target','Target halaman per hari','number',target,1,604]
 ],v=>save('preferensi','utama',v,true))
 const editBase=()=>form('Posisi awal',[
 ['date','Tanggal mulai','date',base?.date||d,null,all[0]?.id||ctx.date()],
 ['hal','Halaman terakhir selesai dibaca · 0 jika belum mulai','number',base?.hal??0,0,604],['juz','Juz awal (otomatis)','number',1,1,30]
 ],v=>save('ngaji','awal',{...v,juz:position(v.hal)}),linkJuz)
 if(!base){add(root,'p','Isi posisi terakhir sebelum pencatatan pertama. Patokan ini cukup diisi sekali.');const actions=row(root);btn(actions,'Atur posisi awal',editBase,'primary');btn(actions,'Atur target ngaji',editTarget);return}
 const top=row(root)
 pick(top,'date',d,v=>{state.date=v;state.recap=null;redraw()},ctx.date()).min=base.date
 btn(top,'Hari ini',()=>{state.date=ctx.date();state.recap=null;redraw()})
 btn(top,'Posisi awal',editBase)
 btn(top,'Atur target ngaji',editTarget)
 if(d<base.date){add(root,'p','Pencatatan dimulai '+fmt(base.date));return}
 metrics(root,[['Jumlah halaman',cur?.pages||0],['Jumlah juz',display(cur?.juzDiff||0)],['Target '+target+' halaman',Math.round((cur?.pages||0)*100/target)+'%']])
 const b=box(root,'Posisi bacaan')
 const previous=prev===base?[]:[prev]
 table(b,['Posisi',...previous.map(x=>fmt(x.id)),fmt(d)],
  ['ayat','surah','juz','hal'].map((k,i)=>[['Ayat','Surah','Juz','Halaman'][i],...previous.map(x=>x[k]??'—'),cur?.[k]??'—']))
 add(b,'p','Perbarui posisi terakhir setiap selesai membaca. Selisih dihitung dari hari tercatat sebelumnya. Setelah halaman 604, lanjutkan dari halaman 1.')
 const a=row(b)
 function storeDay(d,cur,v){
 const prev=cur?.start||all.filter(x=>x.id<d).at(-1)||base
  v.ayat=v.ayat||''
  v.juz=position(v.hal)
  if(v.hal!==cur?.hal&&v.hal<prev.hal&&prev.hal<604&&!confirm('Halaman lebih kecil dari sebelumnya. Hitung sebagai melewati khatam?'))throw Error('Silakan periksa halaman.')
  const next=all.find(x=>x.id>d)
  if(next&&v.hal!==cur?.hal&&v.hal>next.hal&&v.hal<604&&!confirm('Posisi ini melewati catatan berikutnya. Catatan berikutnya akan dihitung sebagai siklus baru. Lanjutkan?'))throw Error('Periksa kembali posisi.')
  return save('ngaji',d,v)
 }
 function edit(d,cur){
 form(fmt(d),[
 ['ayat','?Ayat (opsional)','number',cur?.ayat||'',1,286],['surah','?Surah · nama atau nomor (opsional)','text',cur?.surah||''],
 ['hal','Halaman terakhir selesai dibaca','number',cur?.hal||'',1,604],['juz','Juz (otomatis)','number',cur?.juz||'',1,30]
 ],v=>{
  return storeDay(d,cur,v)
 },linkJuz)
 }
 btn(a,cur?'Perbarui bacaan':'＋ Catat bacaan',()=>edit(d,cur),'primary')
 if(cur)del(a,'ngaji',d,'Hapus posisi ini dan hitung ulang selisih?')
 const summary=box(root,'Rekap')
 const period=state.recap??={date:d,mode:state.ngMode||'Bulanan'}
 const span=periods(summary,period,ctx,()=>{state.ngMode=period.mode;redraw()},undefined,'Bulanan',ctx.date())
 const month=period.date.slice(0,7),year=month.slice(0,4)
 const list=all.filter(x=>x.id>=span[0]&&x.id<=span.at(-1))
 const [count,pages,juz,khatam]=totals(list)
 add(summary,'h3',pages+' halaman · '+display(juz)+' juz · '+khatam+' khatam')
 const full=state.fullReadings||!ctx.F.limit
 add(summary,'small',count+' hari tercatat'+(full?' · '+sum(all,x=>x.khatam)+' khatam seluruhnya':''))
 if(!full)btn(summary,'Hitung total khatam',()=>{state.fullReadings=true;redraw()})
 add(summary,'p','Ketuk Ayat, Surah, atau Halaman untuk mengisi atau mengedit. Ketuk tanggal untuk menghapus bacaan hari itu.')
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
 const today=ctx.date()
 let focus
 for(const day of span){
  const x=lookup.get(day),tr=add(t,'tr','',day===today?'ngDay':'')
  const label=fmt(day)
  const dateCell=add(tr,'td')
  const cells=x?[x.ayat||'-',x.surah||'-',x.juz,x.hal,x.pages,round(x.juzDiff),x.khatam]:Array(7).fill('-')
  const fields={},draft=state.drafts??=new Map()
  const allowed=day>=base.date&&day<=today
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
  const keys=['ayat','surah',null,'hal']
  const read=()=>({ayat:fields.ayat.value,surah:fields.surah.value,hal:fields.hal.value})
  let tools,foot,commit,cancel
  const cols=cells.map((v,i)=>{
   const td=add(tr,'td'),k=keys[i]
   if(!allowed||!k){td.textContent=x&&i===5?display(v):v;return td}
   const input=fields[k]=add(td,'input','','ngField')
   input.type=k==='surah'?'text':'number'
   input.placeholder='-'
   input.setAttribute('aria-label',h[i+1]+' '+label)
   if(k==='surah')input.maxLength=150
   else{input.inputMode='numeric';input.min=1;input.max=k==='hal'?604:286;input.required=k==='hal'}
   input.value=draft.get(day)?.[k]??x?.[k]??''
   input.oninput=()=>{
    draft.set(day,read())
    tools.hidden=foot.hidden=false
    cols[2].textContent=fields.hal.validity.valid?position(+fields.hal.value):'-'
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
     const write=storeDay(day,x,{hal:+v.hal,ayat:+v.ayat,surah:v.surah.trim()})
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
 table(annual,heads,rows.map(r=>r.map((v,i)=>i===3?display(v):v)))
})
 back.hidden=true
 return ()=>{back.hidden=false;stop()}
}
