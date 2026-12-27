import {bookPicker,scope} from './buku.js'
import {mount,add,btn,box,row,metrics,table,sum,rp,pick} from './inti.js'
import {calculate} from './ngaji.js'
import {balance,ledger, wallets,financeRows} from './keuangan.js'
import {remaining} from './hutang.js'
import {defaults} from './ibadah.js'
import {items,due} from './daftar.js'
const keys=['tasbih','ngaji','ibadah','ibadahItem','checklist','checklistItem','keuangan','hutang','kegiatan','preferensi']
export function summarize(data,year,today){
 const monthKeys=Array.from({length:12},(_,i)=>year+'-'+String(i+1).padStart(2,'0'))
 const dates=[]
 for(let t=Date.UTC(+year,0,1);new Date(t).getUTCFullYear()===+year;t+=86400000)dates.push(new Date(t).toISOString().slice(0,10))
 const ng=calculate(data.ngaji).filter(x=>x.id.startsWith(year)),tx=ledger(data).filter(x=>x.date.startsWith(year)),events=data.kegiatan.filter(x=>x.date.startsWith(year))
 const marks={},tasks={}
 for(const k of ['ibadah','checklist']){
  marks[k]=new Map(data[k].map(x=>[x.id,x]))
  tasks[k]=items(data,k,k==='ibadah'?defaults:[])
 }
 const counts=(k,d)=>Object.entries(marks[k].get(d)||{}).filter(([key,value])=>value===true).length
 const daily=dates.map(d=>[d,sum(data.tasbih,x=>x[d]||0),counts('ibadah',d),counts('checklist',d)])
 const headers=['Bulan','Dzikir','Halaman','Khatam','Ibadah dicentang','Kegiatan dicentang','Durasi (menit)','Masuk','Keluar']
 const monthly=monthKeys.map(m=>{
  const ds=daily.filter(x=>x[0].startsWith(m)),n=ng.filter(x=>x.id.startsWith(m)),cash=tx.filter(x=>x.date.startsWith(m))
  return [m,sum(ds,x=>x[1]),sum(n,x=>x.pages),sum(n,x=>x.khatam),sum(ds,x=>x[2]),sum(ds,x=>x[3]),sum(events.filter(x=>x.date.startsWith(m)),x=>x.minutes),...['Pemasukan','Pengeluaran'].map(k=>sum(cash.filter(x=>x.kind===k),x=>x.amount))]
 })
 const totals=['Total',...headers.slice(1).map((_,i)=>sum(monthly,x=>x[i+1]))]
 function sheets(){
  const journal=ledger(data)
  const out={'Rekap':[headers,...monthly,totals],
  'Tasbih':[['Tanggal',...data.tasbih.map(x=>x.nama)],...dates.map(d=>[d,...data.tasbih.map(x=>x[d]||0)])],
  'Ngaji':[['Tanggal','Surah','Ayat','Juz','Halaman','Jumlah halaman','Selisih juz','Khatam'],...ng.map(x=>[x.id,x.surah,x.ayat,x.juz,x.hal,x.pages,x.juzDiff,x.khatam])],
  'Keuangan':financeRows(tx),
  'Saldo':[['Periode',...wallets(data).map(w=>w.name)],['Sebelum Januari',...balance(data,year+'-00',journal)],...monthKeys.map(m=>[m,...balance(data,m+'-31',journal)])],
  'Pinjaman':[['Tanggal','Jenis','Nama','Nominal','Jatuh tempo','Sisa akhir periode','Keterangan'],...data.hutang.filter(x=>x.date.slice(0,4)<=year).map(x=>[x.date,x.kind,x.name,x.amount,x.due,x.amount-sum(Object.values(x.pays).filter(p=>p.date.slice(0,4)<=year),p=>p.amount),x.note])],
  'Kegiatan':[['Tanggal','Kegiatan','Kategori','Mulai','Selesai','Menit','Catatan'],...events.map(x=>[x.date,x.name,x.category,x.start,x.end,x.minutes,x.note])]}
  for(const k of ['ibadah','checklist'])out[k]=[['Tanggal',...tasks[k].map(x=>x.group+' · '+x.name)],...dates.map(d=>[d,...tasks[k].map(x=>marks[k].get(d)?.[x.id]?1:d<=today&&due(x,d)?0:'')])]
  return out
 }
 return {headers,monthly,totals,sheets}
}
export function render(ctx){return mount(ctx,keys,({root,data,state,redraw})=>{
 const book=bookPicker(ctx,root,data,state,redraw)
 data=scope(data,book.key)
 const year=state.year,top=row(root)
 const input=pick(top,'number',year,y=>{state.year=y;redraw()},ctx.date().slice(0,4));input.min=2000
 const {headers,monthly,totals,sheets}=summarize(data,year,ctx.date())
 btn(top,'Unduh Excel '+year,async()=>{
  try{const {download}=await import('./ekspor.js?v=4');download({...sheets(),Buku:[['Buku keuangan'],[book.name]]},year+'-'+book.name.replace(/[^a-zA-Z0-9 -]/g,'_'))}catch(e){alert('Ekspor gagal. '+e.message)}
 },'primary')
 metrics(root,[['Dzikir',totals[1]],['Halaman',totals[2]],['Khatam',totals[3]],['Menit kegiatan',totals[6]]])
 const b=box(root,'Rekap bulanan')
 add(b,'small','Geser tabel untuk melihat seluruh kolom. Angka checklist menunjukkan jumlah centang.')
 table(b,headers,[...monthly,totals])
 const a=box(root,'Keuangan rutin · '+year);add(a,'p','Pemasukan '+rp(totals[7])+' · Pengeluaran '+rp(totals[8]))
 const c=box(root,'Sisa pinjaman saat ini')
 for(const k of ['Hutang','Piutang'])add(c,'p',k+' · '+rp(sum(data.hutang.filter(x=>x.kind===k),remaining)))
})}
