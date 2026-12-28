import {dates,months} from './planner.js'
import {mount,add,btn,box,row,metrics,pick,fmt,form,table,csv,sum} from './inti.js'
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
export function render(ctx){const back=ctx.el('back')
 const stop=mount(ctx,['ngaji','preferensi'],({root,data,state,redraw,save,del})=>{
 const base=data.ngaji.find(x=>x.id==='awal'),all=calculate(data.ngaji)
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
 function edit(d,cur){
 const prev=cur?.start||all.filter(x=>x.id<d).at(-1)||base
 form(fmt(d),[
 ['ayat','Ayat','number',cur?.ayat||'',1,286],['surah','Surah · nama atau nomor','text',cur?.surah||''],
 ['hal','Halaman terakhir selesai dibaca','number',cur?.hal||'',1,604],['juz','Juz (otomatis)','number',cur?.juz||'',1,30]
 ],v=>{
  v.juz=position(v.hal)
  if(v.hal<prev.hal&&prev.hal<604&&!confirm('Halaman lebih kecil dari sebelumnya. Hitung sebagai melewati khatam?'))throw Error('Silakan periksa halaman.')
  const next=all.find(x=>x.id>d)
  if(next&&v.hal>next.hal&&v.hal<604&&!confirm('Posisi ini melewati catatan berikutnya. Catatan berikutnya akan dihitung sebagai siklus baru. Lanjutkan?'))throw Error('Periksa kembali posisi.')
  return save('ngaji',d,v)
 },linkJuz)
 }
 btn(a,cur?'Perbarui bacaan':'＋ Catat bacaan',()=>edit(d,cur),'primary')
 if(cur)del(a,'ngaji',d,'Hapus posisi ini dan hitung ulang selisih?')
 const month=state.recap||d.slice(0,7),list=all.filter(x=>x.id.startsWith(month))
 const year=month.slice(0,4)
 const summary=box(root,'Rekap '+months[+month.slice(5)-1]+' '+year)
 pick(summary,'month',month,v=>{state.recap=v;redraw()},ctx.date().slice(0,7)).min=base.date.slice(0,7)
 const [count,pages,juz,khatam]=totals(list)
 add(summary,'h3',pages+' halaman · '+display(juz)+' juz · '+khatam+' khatam')
 add(summary,'small',count+' hari tercatat · '+sum(all,x=>x.khatam)+' khatam seluruhnya')
 add(summary,'p','Jumlah juz dihitung dari porsi halaman yang dibaca di setiap juz. Tanda - berarti tidak ada catatan.')
 add(root,'style',`#list .ngRec{max-height:49dvh;overflow:auto;margin:8px 0}
 #list .ngRec :is(td,th){padding:5px 7px;font-size:13px}
 #list .ngRec th{z-index:2}
 #list .ngRec button{padding:5px 7px;min-height:32px;font-size:12px;margin-right:4px;border-radius:9px}
 #list .ngRec .ngDay{background:var(--navSoft)}
 #list .ngRec td:nth-child(n+3){text-align:center}`)
 const h=['Tanggal','Ayat','Surah','Posisi juz','Halaman','Jumlah halaman','Jumlah juz','Khatam']
 const values=[],lookup=new Map(list.map(x=>[x.id,x]))
 const wrap=add(summary,'div','','hscroll ngRec'),t=add(wrap,'table'),head=add(t,'tr')
 ;['Tanggal','Aksi',...h.slice(1)].forEach(v=>add(head,'th',v))
 const today=ctx.date()
 let focus
 for(const day of dates(month)){
  const x=lookup.get(day),tr=add(t,'tr','',day===today?'ngDay':'')
  const label=fmt(day)
  add(tr,'td',label)
  const actions=add(tr,'td')
  if(x){
   btn(actions,'Edit',()=>edit(day,x)).setAttribute('aria-label','Edit '+label)
   del(actions,'ngaji',day,'Hapus bacaan '+label+'? Selisih catatan berikutnya akan dihitung ulang.')
  }else if(day>=base.date&&day<=today)btn(actions,'＋ Isi',()=>edit(day)).setAttribute('aria-label','Isi '+label)
  else actions.textContent='-'
  const cells=x?[x.ayat,x.surah,x.juz,x.hal,x.pages,round(x.juzDiff),x.khatam]:Array(7).fill('-')
  cells.forEach((v,i)=>add(tr,'td',x&&i===5?display(v):v))
  values.push([day,...cells])
  if(day===d||(!focus&&x))focus=tr
 }
 if(focus)wrap.scrollTop=Math.max(0,focus.offsetTop-head.offsetTop-wrap.clientHeight/2)
 const totalRow=['Total','','','','',pages,juz,khatam]
 csv(summary,'Ngaji-'+month,[h,...values,totalRow])
 const annual=add(root,'details','','hbox')
 add(annual,'summary','Rekap tahunan · '+year)
 const heads=['Bulan','Hari tercatat','Halaman','Jumlah juz','Khatam']
 const yearly=all.filter(x=>x.id.startsWith(year+'-'))
 const rows=months.map((name,i)=>[name,...totals(yearly.filter(x=>+x.id.slice(5,7)===i+1))])
 rows.push(['Total',...totals(yearly)])
 table(annual,heads,rows.map(r=>r.map((v,i)=>i===3?display(v):v)))
 csv(annual,'Rekap-Ngaji-'+year,[heads,...rows])
})
 back.hidden=true
 return ()=>{back.hidden=false;stop()}
}
