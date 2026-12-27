import {add,btn,box,row,metrics,form,csv,id,rp,sum} from './inti.js'

export const paid=x=>sum(Object.values(x.pays||{}),p=>p.amount)
export const remaining=x=>x.amount-paid(x)
export function debts(ctx,{root,data,state,redraw,ref,ws,available,label}){
 const book=state.book,bookName=state.bookName
 const {db,F,date}=ctx,first=available(ws)[0].key
 state.kind??='Hutang'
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
 function edit(x={},kind=x.kind||state.kind,opening=x.wallet==='Sudah tercatat'){
  form(opening?kind+' awal · tidak mengubah saldo':kind==='Hutang'?'Menerima hutang':'Memberikan pinjaman',[
   ['name','Nama','text',x.name||''],['date','Tanggal pinjaman','date',x.date||date(),null,date()],
   ['amount','Nominal rupiah','number',x.amount||'',1],...(opening?[]:[['wallet',kind==='Hutang'?'Masuk ke dompet':'Keluar dari dompet',available(ws,x.wallet),x.wallet||first]]),
   ['due','?Jatuh tempo','date',x.due||''],['note','?Catatan','text',x.note||'']
  ],v=>{
   if(v.due&&v.due<v.date)throw Error('Periksa tanggal jatuh tempo.')
   if(opening)v.wallet='Sudah tercatat'
   if(!x.id){state.tab=2;state.kind=kind;state.done=false}
   return x.id?update(x,old=>({...old,...v})):F.setDoc(ref('hutang',id()),{...v,book,kind,pays:{}})
  })
 }
 function list(){
 const top=row(root)
 for(const k of ['Hutang','Piutang'])btn(top,k,()=>{state.kind=k;state.done=false;redraw()},state.kind===k?'primary':'')
 btn(top,'＋ '+state.kind+' awal',()=>edit({},state.kind,true))
 add(root,'p','Gunakan '+state.kind.toLowerCase()+' awal untuk sisa pinjaman lama yang sudah masuk dalam saldo awal dompet.')

 metrics(root,[['Total',rp(sum(rows,x=>x.amount))],['Dibayar',rp(sum(rows,paid))],['Sisa',rp(sum(rows,remaining))]])
 const filters=row(root)
 for(const done of [false,true])btn(filters,done?'Lunas':'Belum lunas',()=>{state.done=done;redraw()},!!state.done===done?'primary':'')
 for(const x of rows.filter(x=>(remaining(x)===0)===!!state.done)){
  const b=box(root,x.name+' · '+rp(remaining(x)))
  add(b,'small',x.date+' · ' + (x.wallet==='Sudah tercatat'?'Saldo awal':label(ws,x.wallet))+' · Awal '+rp(x.amount)+' · Dibayar '+rp(paid(x)))
  if(x.due)add(b,'p','Jatuh tempo '+x.due+(remaining(x)&&x.due<date()?' · Terlambat':''),x.due<=date()&&remaining(x)?'danger':'')
  if(x.note)add(b,'p',x.note)
  const a=row(b)
  if(remaining(x))btn(a,x.kind==='Hutang'?'Bayar hutang':'Terima pembayaran',()=>pay(x,id()),'primary')
  btn(a,'Edit',()=>edit(x))
  const erase=(key)=>{if(confirm('Hapus '+(key?'cicilan':'pinjaman beserta cicilan')+' dan hitung ulang saldo?'))update(x,old=>{if(!key)return null;delete old.pays[key];return old}).catch(e=>alert(e.message))}
  btn(a,'Hapus',()=>erase(),'danger')
  for(const [key,p] of Object.entries(x.pays||{})){
   const r=row(b);add(r,'small',p.date+' · ' +label(ws,p.wallet)+' · '+rp(p.amount))
   btn(r,'Edit',()=>pay(x,key,p));btn(r,'Hapus',()=>erase(key))
  }
 }
 csv(root,state.kind+'-'+bookName.slice(0,18).replace(/[^a-zA-Z0-9 -]/g,'_'),[['Nama','Tanggal','Jatuh tempo','Awal','Dibayar','Sisa'],...rows.map(x=>[x.name,x.date,x.due,x.amount,paid(x),remaining(x)])])
 }
 function pay(x,key,p={}){
  form((x.kind==='Hutang'?'Bayar hutang · ':'Terima piutang · ')+x.name,[
   ['date','Tanggal','date',p.date||date(),x.date,date()],['amount','Nominal rupiah','number',p.amount||remaining(x),1],['wallet','Dompet',available(ws,p.wallet),p.wallet||first]
  ],v=>update(x,old=>({...old,pays:{...old.pays,[key]:v}})))
 }

 function choose(kind){
  const open=data.hutang.filter(x=>x.kind===kind&&remaining(x)>0)
  if(!open.length)return alert('Belum ada '+kind.toLowerCase()+' yang perlu dilunasi.')
  const dlg=add(document.body,'dialog','','hdialog')
  add(dlg,'h2',kind==='Hutang'?'Pilih hutang':'Pilih piutang')
  for(const x of open)btn(row(dlg),x.name+' · '+x.date+' · Sisa '+rp(remaining(x)),()=>{dlg.remove();pay(x,id())})
  btn(dlg,'Batal',()=>dlg.close())
  dlg.onclose=()=>dlg.remove();dlg.showModal()
 }
 return {list,edit,choose}
}
