import {add,btn,box,row,form,id,rp,sum,pick,fmt} from './inti.js'
const groups=['Pemasukan','Pengeluaran']
const defaults=[['Gaji','Honor','Bisnis','Hadiah','Bonus','Donasi','Lainnya'],['Makanan','Transportasi','Belanja','Keluarga','Pendidikan','Kesehatan','Sedekah','Tagihan','Lainnya']]
export const code=(kind,name)=>kind+'|'+name.trim().toLowerCase()
export function categories(data){
 const map=new Map()
 function put(kind,name){
  const key=code(kind,name)
  if(!map.has(key))map.set(key,{key,name,kind})
 }
 groups.forEach((g,i)=>defaults[i].forEach(n=>put(g,n)))
 for(const x of data.keuangan)if(!x.cat&&x.category&&groups.includes(x.kind))put(x.kind,x.category)
 const custom=data.preferensi.find(x=>x.id==='utama')?.kategori||{}
 for(const item of Object.values(custom))map.set(item.key,item)
 return [...map.values()]
}
export function manager(root,items,state,redraw,save,safe){
 const r=row(root)
 state.group??=groups[1]
 for(const g of groups)btn(r,g,()=>{state.group=g;redraw()},g===state.group?'primary':'')
 const b=box(root,'Kategori '+state.group.toLowerCase())
 function store(x){
  const k=x.slot||id()
  return save('preferensi','utama',{kategori:{[k]:{...x,slot:k}}},true)
 }
 function edit(x){
  const kind=state.group
  form(x?'Edit kategori':'Tambah kategori',[['name','Nama kategori','text',x?.name||'']],({name})=>{
   if(name.length>40)throw Error('Maksimal 40 karakter.')
   if(items.some(a=>a.kind===kind&&a.key!==x?.key&&code(kind,a.name)===code(kind,name)))throw Error('Nama sudah ada. Periksa juga arsip.')
   return store({...x,kind,key:x?.key||id(),name})
  })
 }
 btn(b,'＋ Tambah kategori',()=>edit(),'primary')
 btn(b,state.showHidden?'Tutup arsip':'Lihat arsip',()=>{state.showHidden=!state.showHidden;redraw()})
 for(const x of items.filter(x=>x.kind===state.group&&(!x.hidden||state.showHidden))){
  const line=row(b)
  add(line,'span',x.name+(x.hidden?' (arsip)':'')).style.flex='1 1 100px'
  btn(line,'Edit',()=>edit(x))
  btn(line,x.hidden?'Pulihkan':'Hapus',()=>{
   if(x.hidden||confirm('Arsipkan kategori ini? Transaksi lama tetap tersimpan.'))safe(()=>store({...x,hidden:!x.hidden}))
  },x.hidden?'':'danger')
 }
}
export function period(date,unit,step=0){
 const d=new Date(date+'T00:00:00Z')
 const iso=()=>d.toISOString().slice(0,10)
 function move(n){
  if(unit===3)d.setUTCFullYear(d.getUTCFullYear()+n)
  else if(unit===2)d.setUTCMonth(d.getUTCMonth()+n)
  else d.setUTCDate(d.getUTCDate()+n*(unit===1?7:1))
 }
 if(unit===3)d.setUTCMonth(0,1)
 if(unit===2)d.setUTCDate(1)
 if(unit===1)d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7)
 move(step)
 const start=iso()
 move(1);d.setUTCDate(d.getUTCDate()-1)
 return [start,iso()]
}
export function report(rows){
 const out=[['Jenis','Kategori','Nominal','Persentase (%)']]
 for(const kind of groups){
  const counts=new Map()
  for(const x of rows)if(x.kind===kind){
   const k=x.category||'Tanpa kategori'
   counts.set(k,(counts.get(k)||0)+x.amount)
  }
  const total=sum([...counts.values()],x=>x)
  for(const [k,n] of [...counts].sort((a,b)=>b[1]-a[1]))out.push([kind,k,n,Math.round(n/total*10000)/100])
 }
 return out
}
export function view({root,state,redraw,ws,all,items,amounts,edit,del,start,go,financeRows,debtTotals}){
 const active=items.filter(x=>!x.hidden&&(!state.flow||x.kind===state.flow))
 if(state.c&&state.c!=='none'&&!active.some(x=>x.key===state.c))state.c=''
 if(state.c==='none'&&state.flow&&!groups.includes(state.flow))state.c=''
 const r=row(root)
 r.classList.add('periods')
 ;['Harian','Mingguan','Bulanan','Tahunan'].forEach((t,i)=>btn(r,t,()=>{state.unit=i;redraw()},i===state.unit?'primary':''))
 const [from,to]=period(state.anchor,state.unit)
 const nav=row(root)
 const shift=n=>{const next=period(state.anchor,state.unit,n)[0];if(next>='1900-01-01'&&next<='9998-12-31'){state.anchor=next;redraw()}}
 btn(nav,'‹',()=>shift(-1)).setAttribute('aria-label','Periode sebelumnya')
 const type=['date','date','month','number'][state.unit]
 const p=pick(nav,type,state.anchor.slice(0,[10,10,7,4][state.unit]),v=>{state.anchor=v+(['','','-01','-01-01'][state.unit]);redraw()})
 if(type==='number'){p.min=1900;p.max=9998;p.style.width='92px'}
 btn(nav,'›',()=>shift(1)).setAttribute('aria-label','Periode berikutnya')
 btn(nav,'Hari ini',()=>{state.anchor=state.date;redraw()})
 const f=add(root,'details','','hbox')
 f.open=!!state.filters
 f.ontoggle=()=>{state.filters=f.open}
 add(f,'summary',state.q||state.w||state.c||state.flow?'Filter aktif · Ubah pencarian':'Cari & filter')
 const inputs=row(f)
 const q=add(inputs,'input');q.type='search';q.placeholder='Cari transaksi';q.value=state.q||''
 function select(key,title,options){
  const s=add(inputs,'select')
  s.setAttribute('aria-label',title)
  add(s,'option',title).value=''
  options.forEach(x=>add(s,'option',x.name).value=x.key)
  if(key==='c'){
   const sort=new Intl.Collator('id',{sensitivity:'base',numeric:true})
   for(const kind of groups){
    const list=active.filter(x=>x.kind===kind).sort((a,b)=>sort.compare(a.name,b.name))
    if(!list.length)continue
    const group=add(s,'optgroup')
    group.label=kind
    for(const x of list)add(group,'option',x.name).value=x.key
   }
  }
  s.value=state[key]||''
  s.onchange=()=>{state[key]=s.value;state.filters=true;redraw()}
 }
 select('flow','Semua jenis',[...groups,'Transfer','Transfer antar buku','Hutang','Piutang','Cicilan Hutang','Cicilan Piutang'].map(key=>({name:key,key})))
 select('w','Semua dompet',ws)
 if(!state.flow||groups.includes(state.flow))select('c','Semua kategori',[{key:'none',name:'Tanpa kategori'}])
 btn(inputs,'Reset',()=>{state.q=state.c=state.w=state.flow='';redraw()})
 const body=add(root,'div','','finBody')
 const periodRows=all.filter(x=>x.date>=from&&x.date<=to)
 q.oninput=()=>{state.q=q.value;state.filters=true;draw()}
 function draw(){
  body.replaceChildren()
  const needle=(state.q||'').toLowerCase().trim()
  const rows=periodRows.filter(x=>(!state.flow||x.kind===state.flow)&&(!state.w||x.wallet===state.w||x.to===state.w)&&(!state.c||x.cat===state.c||(state.c==='none'&&!x.cat&&groups.includes(x.kind)))&&(!needle||[x.title,x.category,x.note,x.memo,x.source,x.destination,x.amount].join(' ').toLowerCase().includes(needle)))
  const totals=groups.map(g=>sum(rows.filter(x=>x.kind===g),x=>x.amount))
  const b=box(body)
  add(b,'small',from===to?fmt(from):fmt(from)+' – '+fmt(to))
  const i=ws.findIndex(x=>x.key===state.w)
  add(b,'h3','Saldo akhir '+(i<0?'semua dompet':ws[i].name)+' · '+rp(i<0?sum(amounts,n=>n):amounts[i]))
  const info=row(b)
  add(info,'b','↑ Masuk '+rp(totals[0]),'plus')
  add(info,'b','↓ Keluar '+rp(totals[1]),'minusMoney')
  add(b,'small','Arus rutin sesuai filter, di luar transfer dan pinjaman. Saldo mencakup semua transaksi dompet.')
  const extra=add(b,'details')
  add(extra,'summary','Saldo dompet, hutang & piutang')
  ws.forEach((w,i)=>{if(!w.hidden||amounts[i])add(extra,'p',w.name+' · '+rp(amounts[i]))})
  add(extra,'p','Sisa hutang saat ini '+rp(debtTotals[0])+' · Piutang '+rp(debtTotals[1]))
  const between=rows.filter(x=>x.original)
  if(between.length)add(b,'p','Transfer antar buku · Masuk '+rp(sum(between.filter(x=>x.sign===1),x=>x.amount))+' · Keluar '+rp(sum(between.filter(x=>x.sign===-1),x=>x.amount)))
  const summary=report(rows)
  btn(row(b),'Unduh Excel',async()=>{
   try{
    const {download}=await import('./ekspor.js?v=4')
    download({Buku:[['Buku','Mulai','Sampai'],[state.bookName,from,to]],Transaksi:financeRows(rows),Kategori:summary},'Keuangan-'+state.bookName.replace(/[^a-zA-Z0-9 -]/g,'_')+'-'+from+'_'+to)
   }catch(e){alert('Unduhan gagal. '+e.message)}
  })
  if(!rows.length)add(body,'p','Tidak ada transaksi yang cocok.')
  if(state.tab===0){
   for(const kind of groups){
    const card=box(body,kind+' per kategori')
    const list=summary.slice(1).filter(x=>x[0]===kind)
    if(!list.length)add(card,'small','Belum ada data.')
    for(const [,name,n,pct] of list){
     add(card,'p',name+' · '+rp(n)+' · '+pct.toLocaleString('id-ID')+'%')
     const bar=add(card,'progress');bar.max=100;bar.value=pct;bar.setAttribute('aria-label',name)
    }
   }
   return
  }
  let day,group,offset=0
  function more(){
   const end=Math.min(rows.length,offset+50)
   for(const x of rows.slice(offset,end)){
   if(day!==x.date){day=x.date;group=box(body,fmt(day))}
   const detail=add(group,'details','','finItem'),line=add(detail,'summary')
   const left=add(line,'span')
   add(left,'b',x.category||x.title)
   add(left,'small',[x.time,x.title,x.source+(x.destination?' → '+x.destination:'')].filter(Boolean).join(' · '))
   if(x.note)add(left,'small',x.note)
   const sign=x.kind==='Transfer'?0:x.sign??(x.kind==='Pemasukan'?1:-1)
   add(line,'b',(sign>0?'+':sign<0?'−':'')+rp(x.amount),sign>0?'plus':sign<0?'minusMoney':'')
   if(x.memo)add(detail,'p',x.memo).style.whiteSpace='pre-wrap'
   const a=row(detail)
   if(x.linked)btn(a,'Lihat pinjaman',()=>{state.kind=x.loan.kind;state.done=Object.values(x.loan.pays||{}).reduce((n,v)=>n+v.amount,0)>=x.loan.amount;go(2)})
   else{btn(a,'Edit',()=>edit(x));del(a,'keuangan',x.id,x.original?'Hapus transfer dari kedua buku dan hitung ulang saldo?':undefined)}
   }
   offset=end
   if(offset<rows.length){
    const next=btn(body,'Lihat '+Math.min(50,rows.length-offset)+' transaksi lagi',()=>{next.remove();more()})
   }
  }
  more()
 }
 draw()
 if(state.tab===1)btn(root,'+',start,'primary finPlus').setAttribute('aria-label','Tambah transaksi')
}
