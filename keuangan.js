import {debts,remaining} from './hutang.js'
import {mount,add,btn,box,row,metrics,pick,form,csv,id,rp,sum} from './inti.js'
const base=['Tunai','Non Tunai'],flows=['Pemasukan','Pengeluaran','Transfer']
const pref=data=>data.preferensi.find(x=>x.id==='utama')||{}
function choices(p,type){
 const initial=type==='dompet'?base:flows
 const extra=p[type]||{}
 return [...initial,...Object.keys(extra).filter(k=>!initial.includes(k))].map((key,i)=>({
  key,name:key,flow:key,field:i<2?'saldo'+i:'saldo_'+key,...extra[key]
 }))
}
export const wallets=data=>choices(pref(data),'dompet')
export const available=(items,...keys)=>items.filter(x=>!x.hidden||keys.includes(x.key))
export const label=(items,key)=>items.find(x=>x.key===key)?.name||key
export const accountFields=data=>wallets(data).filter(x=>!x.hidden||pref(data)[x.field]).map(x=>[x.field,'Saldo awal · '+x.name,'number',pref(data)[x.field]||0,0])
export function ledger(data){
 const ws=wallets(data),ks=choices(pref(data),'jenis')
 const entries=data.keuangan.map(x=>({...x,type:x.type||x.kind,to:x.kind==='Transfer'?(x.to||(x.wallet===base[0]?base[1]:base[0])):''}))
 for(const x of data.hutang){
  const direction=x.kind==='Hutang'?1:-1
  if(x.wallet!=='Sudah tercatat')entries.push({...x,category:x.name,sign:direction,loan:x,linked:true})
  for(const p of Object.values(x.pays||{}))entries.push({...p,kind:'Cicilan '+x.kind,category:x.name,sign:-direction,loan:x,linked:true})
 }
 return entries.map(x=>({...x,title:x.linked?x.kind:label(ks,x.type),source:label(ws,x.wallet),destination:label(ws,x.to)||''})).sort((a,b)=>b.date.localeCompare(a.date))
}
export function balance(data,through,entries=ledger(data)){
 const ws=wallets(data),p=pref(data),values=new Map(ws.map(w=>[w.key,p[w.field]||0]))
 for(const x of entries)if(x.date<=through){
  values.set(x.wallet,values.get(x.wallet)+(x.sign??(x.kind==='Pemasukan'?1:-1))*x.amount)
  if(x.kind==='Transfer')values.set(x.to,values.get(x.to)+x.amount)
 }
 return [...values.values()]
}
export const financeRows=entries=>[['Tanggal','Jenis','Sifat','Dompet','Tujuan','Nominal','Kategori','Catatan'],...entries.map(x=>[x.date,x.title,x.kind,x.source,x.destination,x.amount,x.category||'',x.note||''])]
export function render(ctx){return mount(ctx,['keuangan','hutang','preferensi'],({root,data,state,redraw,save,del,ref,safe})=>{
 const m=state.month,all=ledger(data),entries=all.filter(x=>x.date.startsWith(m))
 const ws=wallets(data),ks=choices(pref(data),'jenis'),amounts=balance(data,m+'-31',all)
 state.tab??=ctx.openDebt?2:0
 const loans=debts(ctx,{root,data,state,redraw,ref,ws,available,label})
 const tabs=add(root,'div','','finTabs')
 function go(i){state.tab=i;redraw()}
 ;['Ringkasan','Transaksi','Hutang & Piutang','Dompet'].forEach((title,i)=>{
  const b=btn(tabs,title,()=>go(i),state.tab===i?'primary':'')
  b.setAttribute('aria-pressed',String(state.tab===i))
 })
 function start(){
  const dlg=add(document.body,'dialog','','hdialog')
  add(dlg,'h2','Tambah transaksi')
  const actions=add(dlg,'div','','finActions')
  function action(title,fn){btn(actions,title,()=>{dlg.remove();fn()})}
  for(const flow of flows){
   const type=available(ks).find(k=>k.flow===flow)
   if(type)action(flow,()=>edit({type:type.key},flow))
  }
  action('Menerima hutang',()=>loans.edit({},'Hutang'))
  action('Memberikan pinjaman',()=>loans.edit({},'Piutang'))
  action('Membayar hutang',()=>loans.choose('Hutang'))
  action('Menerima pembayaran piutang',()=>loans.choose('Piutang'))
  btn(dlg,'Batal',()=>dlg.close())
  dlg.onclose=()=>dlg.remove();dlg.showModal()
 }
 const top=row(root)
 if(state.tab<2)pick(top,'month',m,v=>{state.month=v;redraw()})
 if(state.tab!==3)btn(top,'＋ Tambah transaksi',start,'primary')
 if(state.tab===2){loans.list();return}
 if(state.tab===3)btn(top,'Saldo awal',()=>form('Saldo sebelum transaksi pertama',accountFields(data),v=>save('preferensi','utama',v,true)))
 function manage(type,items){
  const wallet=type==='dompet',title=wallet?'Dompet':'Jenis transaksi',b=box(root,title)
  function change(item,v){
   const key=item?.key||id(),doc=ref('preferensi','utama')
   return ctx.F.runTransaction(ctx.db,async tx=>{
    const p=(await tx.get(doc)).data()||{},list=choices(p,type),old=list.find(x=>x.key===key)
    if(item&&(!old||old.name!==item.name||!!old.hidden!==!!item.hidden))throw Error('Pilihan berubah. Buka ulang formulir.')
    const name=v.name??old.name
    if(name.length>40||name.toLowerCase()==='sudah tercatat')throw Error('Gunakan nama lain, maksimal 40 karakter.')
    if(list.some(x=>x.key!==key&&x.name.toLowerCase()===name.toLowerCase()))throw Error('Nama sudah dipakai. Periksa juga arsip.')
    if(v.hidden&&list.filter(x=>!x.hidden).length===1)throw Error('Sisakan satu pilihan aktif.')
    const patch={[type]:{[key]:{name,hidden:v.hidden??false,...(wallet?{}:{flow:v.flow||old.flow})}}}
    if(wallet&&!item)patch['saldo_'+key]=v.initial
    tx.set(doc,patch,{merge:true})
   })
  }
  function editor(x){
   const fields=[['name','Nama','text',x?.name||'']]
   if(!x)fields.push(wallet?['initial','Saldo awal','number',0,0]:['flow','Sifat transaksi',flows,'Pengeluaran'])
   form((x?'Edit ':'Tambah ')+title.toLowerCase(),fields,v=>change(x,v))
  }
  btn(b,'＋ Tambah '+type,()=>editor(),'primary')
  for(const x of items.filter(x=>!x.hidden||state.archive)){
   const r=row(b)
   add(r,'span',x.name+(wallet?'':' · '+x.flow)+(x.hidden?' (arsip)':'')).style.flex='1 1 130px'
   btn(r,'Edit',()=>editor(x))
   btn(r,x.hidden?'Pulihkan':'Hapus',()=>{
    if(x.hidden||confirm('Hapus “'+x.name+'” dari pilihan aktif? Riwayat dan saldo tetap tersimpan di arsip.'))safe(()=>change(x,{hidden:!x.hidden}))
   },x.hidden?'':'danger')
  }
 }
 if(state.tab===3){
  btn(root,state.archive?'Sembunyikan arsip':'Lihat arsip',()=>{state.archive=!state.archive;redraw()})
  manage('dompet',ws);manage('jenis',ks)
  add(root,'p','Edit untuk mengganti nama. Untuk mengganti sifat, buat jenis baru agar perhitungan lama tetap sama.')
  return
 }
 function edit(x={},flow){
  const types=available(ks,x.type).filter(k=>!flow||k.flow===flow),sources=available(ws,x.wallet),targets=available(ws,x.to)
  const source=x.wallet||sources[0].key
  form(flow||'Edit transaksi',[
   ['date','Tanggal','date',x.date||(ctx.date().startsWith(m)?ctx.date():m+'-01'),null,ctx.date()],
   ['type','Jenis',types,x.type||(types.find(k=>k.flow==='Pengeluaran')||types[0]).key],
   ['wallet','Dompet asal',sources,source],
   ['to','?Dompet tujuan',targets,x.to||targets.find(w=>w.key!==source)?.key||''],
   ['amount','Nominal rupiah','number',x.amount||'',1],['category','?Kategori','text',x.category||''],['note','?Keterangan','text',x.note||'']
  ],v=>{
   v.kind=types.find(k=>k.key===v.type).flow
   if(v.kind!=='Transfer')delete v.to
   else if(!v.to||v.wallet===v.to)throw Error('Pilih dua dompet berbeda. Tambah dompet bila perlu.')
   state.tab=1;state.month=v.date.slice(0,7);return save('keuangan',x.id||id(),v)
  },({type,wallet,to})=>{
   function sync(){
    const transfer=types.find(k=>k.key===type.value)?.flow==='Transfer'
    wallet.parentElement.firstChild.textContent=transfer?'Dompet asal':'Dompet'
    to.parentElement.hidden=!transfer
    for(const option of to.options)option.disabled=option.value===wallet.value
    if(!to.value||to.value===wallet.value)to.value=targets.find(w=>w.key!==wallet.value)?.key||''
   }
   type.onchange=wallet.onchange=sync;sync()
  })
 }
 if(state.tab===0){
  const due=kind=>sum(data.hutang.filter(x=>x.kind===kind),remaining)
  metrics(root,[['Saldo akhir bulan',rp(sum(amounts,n=>n))],['Sisa hutang saat ini',rp(due('Hutang'))],['Sisa piutang saat ini',rp(due('Piutang'))]])
  add(root,'h3','Saldo dompet · '+m)
  metrics(root,ws.flatMap((w,i)=>w.hidden&&!amounts[i]?[]:[[w.name+(w.hidden?' (arsip)':''),rp(amounts[i])]]))
 }
 const total=k=>sum(entries.filter(x=>x.kind===k),x=>x.amount)
 const b=box(root,'Arus rutin · '+m)
 add(b,'p','Masuk '+rp(total('Pemasukan'))+' · Keluar '+rp(total('Pengeluaran')))
 add(b,'small','Transfer antar-dompet tidak mengubah saldo total.')
 if(state.tab===0){btn(b,'Lihat transaksi',()=>go(1));return}
 if(!entries.length)add(root,'p','Belum ada transaksi bulan ini.')
 for(const x of entries){
  const card=box(root,(x.category||x.title)+' · '+rp(x.amount))
  add(card,'small',x.date+' · '+x.title+' · '+x.source+(x.destination?' → '+x.destination:''))
  if(x.note)add(card,'p',x.note)
  if(x.linked)btn(row(card),'Lihat pinjaman',()=>{state.kind=x.loan.kind;state.done=remaining(x.loan)===0;go(2)})
  if(!x.linked){const a=row(card);btn(a,'Edit',()=>edit(x));del(a,'keuangan',x.id)}
 }
 csv(root,'Keuangan-'+m,financeRows(entries))
})}
