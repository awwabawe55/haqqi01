import {transfers,endpoints,cross} from './aturan.js'
import {scope,bookPicker,settings,wrap} from './buku.js'
import {categories,code,manager,period,view} from './kategori.js'
import {debts,remaining} from './hutang.js'
import {mount,add,btn,box,row,metrics,form,id,rp,sum} from './inti.js'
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
 const labels=new Map(categories(data).map(c=>[c.key,c.name]))
 const entries=data.keuangan.map(x=>({...x,cat:x.cat||(x.category?code(x.kind,x.category):''),category:labels.get(x.cat||code(x.kind,x.category||''))||x.category,type:x.type||x.kind,to:x.kind==='Transfer'?(x.to||(x.wallet===base[0]?base[1]:base[0])):''}))
 for(const x of data.hutang){
  const direction=x.kind==='Hutang'?1:-1
  if(x.wallet!=='Sudah tercatat')entries.push({...x,category:x.name,sign:direction,loan:x,linked:true})
  for(const p of Object.values(x.pays||{}))entries.push({...p,kind:'Cicilan '+x.kind,category:x.name,sign:-direction,loan:x,linked:true})
 }
 const points=data.bookPrefs?endpoints(data.bookPrefs,wallets):[]
 const point=(book,wallet)=>points.find(p=>p.book===book&&p.wallet===wallet)?.name||wallet
 return entries.map(x=>x.original?{...x,title:x.sign>0?'Transfer masuk':'Transfer keluar',category:x.name,
  source:point(x.book,x.original.wallet),destination:point(x.toBook,x.toWallet)}:({...x,title:x.linked?x.kind:label(ks,x.type),source:label(ws,x.wallet),destination:label(ws,x.to)||''})).sort((a,b)=>b.date.localeCompare(a.date)||(b.time||'').localeCompare(a.time||''))
}
export function balance(data,through,entries=ledger(data)){
 const ws=wallets(data),p=pref(data),values=new Map(ws.map(w=>[w.key,p[w.field]||0]))
 for(const x of entries)if(x.date<=through){
  values.set(x.wallet,values.get(x.wallet)+(x.sign??(x.kind==='Pemasukan'?1:-1))*x.amount)
  if(x.kind==='Transfer')values.set(x.to,values.get(x.to)+x.amount)
 }
 return [...values.values()]
}
export const financeRows=entries=>[['Tanggal','Jenis','Sifat','Dompet','Tujuan','Nominal','Kategori','Keterangan','Catatan','Jam WIB'],...entries.map(x=>[x.date,x.title,x.kind,x.source,x.destination,x.amount,x.category||'',x.note||'',x.memo||'',x.time||''])]
export function render(ctx){return mount({...ctx,skipSource:(k,s)=>k==='keuangan'&&(s.tab??(ctx.openDebt?2:1))===2,windowKey:s=>{
  if(s.fullBalance||s.tab===3||s.tab===4)return ''
  return period(s.anchor||s.date,s.unit??2).join('|')
 }},['keuangan','hutang','preferensi'],({root,data,state,redraw,save,del,ref,safe})=>{
 const {key:book}=bookPicker(ctx,root,data,state,redraw,ref)
 const raw=data
 // Satu buku per tampilan. Snapshot baru mengganti referensi array.
 let cache=state.financeCache
 if(!cache||cache.book!==book||cache.rows!==raw.keuangan||cache.debt!==raw.hutang||cache.prefs!==raw.preferensi){
  const scoped=scope(raw,book)
  cache=state.financeCache={book,rows:raw.keuangan,debt:raw.hutang,prefs:raw.preferensi,
   scoped,items:categories(scoped),all:ledger(scoped)}
 }
 data=cache.scoped
 const write=save
 save=(k,key,v,merge)=>write(k,key,k==='preferensi'?wrap(book,v):{...v,book},merge)
 state.tab??=ctx.openDebt?2:1
 state.unit??=2;state.anchor??=state.date
 const ws=wallets(data),ks=choices(pref(data),'jenis'),items=cache.items
 const all=cache.all,through=period(state.anchor,state.unit)[1]
 const needBalance=!ctx.F.query||state.fullBalance||state.tab===3||state.tab===4
 if(needBalance&&cache.through!==through){
  cache.amounts=balance(data,through,all)
  cache.through=through
 }
 const amounts=needBalance?cache.amounts.slice():null
 const loans=debts(ctx,{root,data,state,redraw,ref,ws,available,label})
 const transfer=transfers({ctx,raw,book,state,wallets,write,safe,go})
 const tabs=add(root,'div','','finTabs')
 function go(i){state.tab=i;redraw()}
 ;[1,3,2,0].forEach(i=>{
  const title=['Laporan','Transaksi','Hutang','Dompet'][i]
  const b=btn(tabs,title,()=>go(i),state.tab===i?'primary':'')
  b.setAttribute('aria-pressed',String(state.tab===i))
 })
 function start(){
  const dlg=add(document.body,'dialog','','hdialog')
  add(dlg,'h2','Tambah transaksi · '+state.bookName)
  const actions=add(dlg,'div','','finActions')
  function action(title,fn){btn(actions,title,()=>{dlg.remove();fn()})}
  for(const flow of flows){
   const type=available(ks).find(k=>k.flow===flow)
   if(type)action(flow==='Transfer'?'Transfer antar dompet':flow,()=>edit({type:type.key},flow))
  }
  action(cross,()=>transfer.edit())
  action('Menerima hutang',()=>loans.edit({},'Hutang'))
  action('Memberikan pinjaman',()=>loans.edit({},'Piutang'))
  action('Membayar hutang',()=>loans.choose('Hutang'))
  action('Menerima pembayaran piutang',()=>loans.choose('Piutang'))
  btn(dlg,'Batal',()=>dlg.close())
  dlg.onclose=()=>dlg.remove();dlg.showModal()
 }
 const top=row(root)
 if(state.tab!==2)btn(top,'Kategori',()=>go(4),state.tab===4?'primary':'')
 if(state.tab!==2)btn(top,'Aturan transfer',()=>go(5),state.tab===5?'primary':'')
 if(state.tab===5){transfer.manage(root);return}
 if(state.tab===4){manager(root,items,state,redraw,save,safe);return}
 if(state.tab!==3)btn(top,'＋ Tambah transaksi',start,'primary')
 if(state.tab===2){
  add(root,'p','Sisa hutang '+rp(sum(data.hutang.filter(x=>x.kind==='Hutang'),remaining))+' · Piutang '+rp(sum(data.hutang.filter(x=>x.kind==='Piutang'),remaining)))
  loans.list();return
 }
 if(state.tab===3)btn(top,'Saldo awal',()=>form('Saldo sebelum transaksi pertama',accountFields(data),v=>save('preferensi','utama',v,true)))
 function manage(type,items){
  const wallet=type==='dompet',title=wallet?'Dompet':'Jenis transaksi',b=box(root,title)
  function change(item,v){
   const key=item?.key||id(),doc=ref('preferensi','utama')
   return ctx.F.runTransaction(ctx.db,async tx=>{
    const p=settings((await tx.get(doc)).data()||{},book),list=choices(p,type),old=list.find(x=>x.key===key)
    if(item&&(!old||old.name!==item.name||!!old.hidden!==!!item.hidden))throw Error('Pilihan berubah. Buka ulang formulir.')
    const name=v.name??old.name
    if(name.length>40||name.toLowerCase()==='sudah tercatat')throw Error('Gunakan nama lain, maksimal 40 karakter.')
    if(list.some(x=>x.key!==key&&x.name.toLowerCase()===name.toLowerCase()))throw Error('Nama sudah dipakai. Periksa juga arsip.')
    if(v.hidden&&list.filter(x=>!x.hidden).length===1)throw Error('Sisakan satu pilihan aktif.')
    const patch={[type]:{[key]:{name,hidden:v.hidden??false,...(wallet?{}:{flow:v.flow||old.flow})}}}
    if(wallet&&!item)patch['saldo_'+key]=v.initial
    tx.set(doc,wrap(book,patch),{merge:true})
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
  const current=balance(data,ctx.date(),all)
  metrics(root,ws.flatMap((w,i)=>w.hidden&&!current[i]?[]:[[w.name+(w.hidden?' (arsip)':''),rp(current[i])]]))

  btn(root,state.archive?'Sembunyikan arsip':'Lihat arsip',()=>{state.archive=!state.archive;redraw()})
  manage('dompet',ws);manage('jenis',ks)
  add(root,'p','Edit untuk mengganti nama. Untuk mengganti sifat, buat jenis baru agar perhitungan lama tetap sama.')
  return
 }
 function edit(x={},flow){
  if(x.original)return transfer.edit(x.original)
  const types=available(ks,x.type).filter(k=>!flow||k.flow===flow),sources=available(ws,x.wallet),targets=available(ws,x.to)
  const source=x.wallet||sources[0].key
  form((flow||'Edit transaksi')+' · '+state.bookName,[
   ['date','Tanggal','date',x.date||ctx.date(),null,ctx.date()],
   ['time','?Jam WIB','time',x.time||(x.id?'':new Date().toLocaleTimeString('en-GB',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit'}))],
   ['type','Jenis',types,x.type||(types.find(k=>k.flow==='Pengeluaran')||types[0]).key],
   ['wallet','Dompet asal',sources,source],
   ['to','?Dompet tujuan',targets,x.to||targets.find(w=>w.key!==source)?.key||''],
   ['amount','Nominal rupiah','number',x.amount||'',1],['cat','?Kategori','text',''],
   ['note','?Keterangan','text',x.note||''],['memo','?Catatan','textarea',x.memo||'']
  ],v=>{
   v.kind=types.find(k=>k.key===v.type).flow
   if(v.kind!=='Transfer')delete v.to
   else if(!v.to||v.wallet===v.to)throw Error('Pilih dua dompet berbeda. Tambah dompet bila perlu.')
   let fresh
   if(v.kind==='Transfer'){delete v.cat;v.category=x.kind==='Transfer'?x.category||'':''}
   else{
    const name=v.cat.trim()
    const match=items.find(c=>c.kind===v.kind&&code(c.kind,c.name)===code(v.kind,name))
    if(match?.hidden&&match.key!==x.cat)throw Error('Kategori ini diarsipkan. Pulihkan di Kategori atau gunakan nama lain.')
    if(name&&!match){
     if(name.length>40)throw Error('Nama kategori maksimal 40 karakter.')
     const key=id()
     fresh={name,key,slot:key,kind:v.kind,hidden:false}
    }
    v.cat=match?.key||fresh?.key||''
    v.category=match?.name||name
   }
   state.anchor=v.date;state.flow=state.c=state.q=state.w='';state.tab=1;state.month=v.date.slice(0,7)
   const key=x.id||id()
   if(!fresh)return save('keuangan',key,v)
   const batch=ctx.F.writeBatch(ctx.db)
   batch.set(ref('preferensi','utama'),wrap(book,{kategori:{[fresh.slot]:fresh}}),{merge:true})
   batch.set(ref('keuangan',key),{...v,book})
   return batch.commit()
  },({type,wallet,to,cat,memo})=>{
   const options=add(cat.parentElement,'datalist')
   options.id='kategori-'+id()
   cat.setAttribute('list',options.id)
   cat.placeholder='Pilih atau ketik kategori baru'
   cat.autocomplete='off'
   memo.placeholder='Catatan tambahan (opsional)'
   let previous
   const drafts=new Map()
   function sync(){
    const kind=types.find(k=>k.key===type.value)?.flow,transfer=kind==='Transfer'
    if(kind!==previous){
     cat.parentElement.hidden=transfer
     if(previous)drafts.set(previous,cat.value)
     options.replaceChildren()
     for(const c of items)if(c.kind===kind&&!c.hidden)add(options,'option').value=c.name
     cat.value=drafts.get(kind)??(kind===x.kind?x.category||'':'')
     previous=kind
    }
    wallet.parentElement.firstChild.textContent=transfer?'Dompet asal':'Dompet'
    to.parentElement.hidden=!transfer
    for(const option of to.options)option.disabled=option.value===wallet.value
    if(!to.value||to.value===wallet.value)to.value=targets.find(w=>w.key!==wallet.value)?.key||''
   }
   type.onchange=wallet.onchange=sync;sync()
  })
 }
 const debtTotals=['Hutang','Piutang'].map(k=>sum(data.hutang.filter(x=>x.kind===k),remaining))
 view({root,state,redraw,ws,all,items,amounts,edit,del,start,go,financeRows,debtTotals})
})}
