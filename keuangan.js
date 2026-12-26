import {mount,add,btn,box,row,metrics,pick,form,csv,id,rp,sum} from './inti.js'
export const wallets=['Tunai','Non Tunai']
export function ledger(data){
 const entries=[...data.keuangan]
 for(const x of data.hutang){
  const direction=x.kind==='Hutang'?1:-1
  if(x.wallet!=='Sudah tercatat')entries.push({...x,category:x.name,sign:direction,linked:true})
  for(const p of Object.values(x.pays||{}))entries.push({...p,kind:'Cicilan '+x.kind,category:x.name,sign:-direction,linked:true})
 }
 return entries.sort((a,b)=>b.date.localeCompare(a.date))
}
export function balance(data,through){
 const result=wallets.map((_,i)=>data.preferensi.find(x=>x.id==='utama')?.['saldo'+i]||0)
 for(const x of ledger(data).filter(x=>x.date<=through)){
  const i=wallets.indexOf(x.wallet)
  result[i]+=(x.sign??(x.kind==='Pemasukan'?1:-1))*x.amount
  if(x.kind==='Transfer')result[1-i]+=x.amount
 }
 return result
}
export const accountFields=[['saldo0','Saldo awal tunai','number',0,0],['saldo1','Saldo awal non tunai','number',0,0]]
export function render(ctx){return mount(ctx,['keuangan','hutang','preferensi'],({root,data,state,redraw,save,del})=>{
 const m=state.month,entries=ledger(data).filter(x=>x.date.startsWith(m))
 const [cash,bank]=balance(data,m+'-31'),pref=data.preferensi.find(x=>x.id==='utama')||{}
 const top=row(root);pick(top,'month',m,v=>{state.month=v;redraw()})
 btn(top,'Saldo awal',()=>form('Saldo sebelum transaksi pertama',accountFields.map(a=>[...a.slice(0,3),pref[a[0]]||0,0]),v=>save('preferensi','utama',v,true)))
 function edit(x={}){
  form('Transaksi',[
   ['date','Tanggal','date',x.date||(ctx.date().startsWith(m)?ctx.date():m+'-01'),null,ctx.date()],
   ['kind','Jenis',['Pemasukan','Pengeluaran','Transfer'],x.kind||'Pengeluaran'],
   ['wallet','Dompet · untuk transfer pilih sumber',wallets,x.wallet||'Tunai'],
   ['amount','Nominal rupiah','number',x.amount||'',1],['category','?Kategori','text',x.category||''],['note','?Keterangan','text',x.note||'']
  ],v=>{state.month=v.date.slice(0,7);return save('keuangan',x.id||id(),v)})
 }
 btn(top,'＋ Transaksi',()=>edit(),'primary')
 metrics(root,[['Saldo akhir bulan',rp(cash+bank)],['Tunai',rp(cash)],['Non Tunai',rp(bank)]])
 const total=k=>sum(entries.filter(x=>x.kind===k),x=>x.amount)
 const b=box(root,'Arus rutin · '+m)
 add(b,'p','Masuk '+rp(total('Pemasukan'))+' · Keluar '+rp(total('Pengeluaran')))
 add(b,'small','Transfer masuk ke dompet lainnya. Transaksi pinjaman dikelola melalui Catatan Hutang.')
 for(const x of entries){
  const card=box(root,(x.category||x.kind)+' · '+rp(x.amount))
  add(card,'small',x.date+' · '+x.kind+' · '+x.wallet+(x.kind==='Transfer'?' → '+wallets.find(w=>w!==x.wallet):''))
  if(x.note)add(card,'p',x.note)
  if(!x.linked){const a=row(card);btn(a,'Edit',()=>edit(x));del(a,'keuangan',x.id)}
 }
 csv(root,'Keuangan-'+m,[['Tanggal','Jenis','Dompet','Nominal','Kategori','Catatan'],...entries.map(x=>[x.date,x.kind,x.wallet,x.amount,x.category,x.note])])
})}
