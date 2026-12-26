import {mount,add,btn,box,row,metrics,form,csv,id,rp,sum} from './inti.js'
import {wallets} from './keuangan.js'
export const paid=x=>sum(Object.values(x.pays||{}),p=>p.amount)
export const remaining=x=>x.amount-paid(x)
export function render(ctx){return mount(ctx,['hutang'],({root,data,state,redraw,ref})=>{
 const {db,F,date}=ctx
 const top=row(root)
 state.kind??='Hutang'
 for(const k of ['Hutang','Piutang'])btn(top,k,()=>{state.kind=k;redraw()},state.kind===k?'primary':'')
 const rows=data.hutang.filter(x=>x.kind===state.kind).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'))
 function update(x,mutate){
  const doc=ref('hutang',x.id)
  return F.runTransaction(db,async t=>{
   const snap=await t.get(doc)
   if(!snap.exists())throw Error('Data sudah dihapus.')
   const v=mutate(snap.data())
   if(!v){t.delete(doc);return}
   if(remaining(v)<0)throw Error('Pembayaran melebihi nominal pinjaman.')
   if(Object.values(v.pays||{}).some(p=>p.date<v.date))throw Error('Tanggal pembayaran mendahului pinjaman.')
   t.set(doc,v)
  })
 }
 function edit(x={}){
  const kind=state.kind
  form(kind,[
   ['name','Nama','text',x.name||''],['date','Tanggal pinjaman','date',x.date||date(),null,date()],
   ['amount','Nominal rupiah','number',x.amount||'',1],['wallet','Dompet · pilih Sudah tercatat jika masuk saldo awal',[...wallets,'Sudah tercatat'],x.wallet||wallets[0]],
   ['due','?Jatuh tempo','date',x.due||''],['note','?Catatan','text',x.note||'']
  ],v=>{
   if(v.due&&v.due<v.date)throw Error('Periksa tanggal jatuh tempo.')
   return x.id?update(x,old=>({...old,...v})):F.setDoc(ref('hutang',id()),{...v,kind,pays:{}})
  })
 }
 btn(top,'＋ Tambah',()=>edit(),'primary')
 metrics(root,[['Total',rp(sum(rows,x=>x.amount))],['Dibayar',rp(sum(rows,paid))],['Sisa',rp(sum(rows,remaining))]])
 const filters=row(root)
 for(const done of [false,true])btn(filters,done?'Lunas':'Belum lunas',()=>{state.done=done;redraw()},!!state.done===done?'primary':'')
 function pay(x,key,p={}){
  form('Pembayaran · '+x.name,[
   ['date','Tanggal','date',p.date||date(),x.date,date()],['amount','Nominal rupiah','number',p.amount||remaining(x),1],['wallet','Dompet',wallets,p.wallet||'Tunai']
  ],v=>update(x,old=>({...old,pays:{...old.pays,[key]:v}})))
 }
 for(const x of rows.filter(x=>(remaining(x)===0)===!!state.done)){
  const b=box(root,x.name+' · '+rp(remaining(x)))
  add(b,'small',x.date+' · '+x.wallet+' · Awal '+rp(x.amount)+' · Dibayar '+rp(paid(x)))
  if(x.due)add(b,'p','Jatuh tempo '+x.due+(remaining(x)&&x.due<date()?' · Terlambat':''),x.due<=date()&&remaining(x)?'danger':'')
  if(x.note)add(b,'p',x.note)
  const a=row(b)
  if(remaining(x))btn(a,'＋ Bayar',()=>pay(x,id()),'primary')
  btn(a,'Edit',()=>edit(x))
  const erase=(key)=>{if(confirm('Hapus '+(key?'cicilan':'pinjaman beserta cicilan')+' dan hitung ulang saldo?'))update(x,old=>{if(!key)return null;delete old.pays[key];return old}).catch(e=>alert(e.message))}
  btn(a,'Hapus',()=>erase(),'danger')
  for(const [key,p] of Object.entries(x.pays||{})){
   const r=row(b);add(r,'small',p.date+' · '+p.wallet+' · '+rp(p.amount))
   btn(r,'Edit',()=>pay(x,key,p));btn(r,'Hapus',()=>erase(key))
  }
 }
 csv(root,state.kind,[['Nama','Tanggal','Jatuh tempo','Awal','Dibayar','Sisa'],...rows.map(x=>[x.name,x.date,x.due,x.amount,paid(x),remaining(x)])])
})}
