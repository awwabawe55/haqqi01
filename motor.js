import {add,btn,box,row,metrics,form,fmt,id,rp} from './inti.js'

const categories=[
 'Servis berkala','Oli mesin','Oli gardan','Ban','Aki','Kampas rem',
 'Rem','Lampu','Busi','Rantai','Filter udara','Catat kilometer','Lainnya'
]
const PAGE=30
const km=n=>Number(n||0).toLocaleString('id-ID')+' km'
const collection=(F,db,uid,key)=>F.collection(db,'users',uid,key)
const docRef=(F,db,uid,key,id)=>F.doc(collection(F,db,uid,key),id)
const unpack=s=>s.docs.map(d=>({...d.data(),id:d.id,_doc:d}))
function monthsBetween(a,b){
 const x=new Date(a+'T12:00:00'),y=new Date(b+'T12:00:00')
 return Math.max(0,(y.getFullYear()-x.getFullYear())*12+y.getMonth()-x.getMonth()-(y.getDate()<x.getDate()?1:0))
}
function sorted(rows){return [...rows].sort((a,b)=>b.date.localeCompare(a.date)||(b.created||0)-(a.created||0))}
export function render(ctx){
 const {F,db,user,el,msg,active}=ctx
 const root=el('list'),today=ctx.date()
 let config,vehicleId='utama',logs=[],oil=[],cursor=null,more=true,busy=false
 const path=collection(F,db,user.uid,'motor')
 const logPath=collection(F,db,user.uid,'motorLog')
 const ref=(key,id)=>docRef(F,db,user.uid,key,id)
 const write=(key,id,value)=>F.setDoc(ref(key,id),value,{merge:true})
 const remove=(key,id)=>F.deleteDoc(ref(key,id))
 const status=text=>{if(active())msg(text)}
 function draw(){
  if(!active())return
  root.replaceChildren()
  msg('')
  const heading=box(root,'Perawatan Motor')
  add(heading,'p',config?.name||'Motor pribadi')
  metrics(heading,[
   ['KM sekarang',logs[0]?km(logs[0].km):'Belum dicatat'],
   ['Riwayat',String(logs.length)+(more?'+':'')+' catatan']
  ])
  const current=logs.reduce((n,x)=>Math.max(n,Number(x.km)||0),0)
  const oilLast=sorted(oil)[0]
  const oilBox=box(root,'Oli mesin')
  if(oilLast){
   const delta=Math.max(0,current-Number(oilLast.km||0))
   const month=monthsBetween(oilLast.date,today)
   metrics(oilBox,[
    ['Terakhir diganti',fmt(oilLast.date)],
    ['KM saat ganti',km(oilLast.km)],
    ['KM sekarang',km(current)],
    ['Selisih sejak ganti',km(delta)],
    ['Waktu berlalu',month+' bulan']
   ])
  }else add(oilBox,'p',more?'Catatan oli mungkin berada di riwayat sebelumnya. Muat riwayat lama untuk memeriksanya.':'Belum ada catatan penggantian oli mesin.')
  btn(oilBox,'＋ Catat ganti oli',()=>record({kind:'Oli mesin',km:current}),'primary')
  const actions=row(root)
  btn(actions,'＋ Catat perawatan',()=>record({kind:'Servis berkala',km:current}),'primary')
  btn(actions,'Atur nama motor',()=>settings())
  const history=box(root,'Riwayat perawatan')
  add(history,'p','Ban, aki, rem, lampu, oli gardan, servis, dan komponen lainnya.')
  const filter=add(history,'select')
  filter.setAttribute('aria-label','Filter kategori')
  ;['Semua kategori',...categories,'Catat kilometer'].forEach(v=>add(filter,'option',v).value=v)
  const list=add(history,'div')
  function paintList(){
   list.replaceChildren()
   const shown=sorted(logs).filter(x=>filter.value==='Semua kategori'||x.kind===filter.value)
   if(!shown.length)add(list,'p','Belum ada catatan.')
   for(const x of shown){
    const card=box(list)
    const line=row(card)
    add(line,'b',x.kind||'Catatan')
    add(line,'small',fmt(x.date)+' · '+km(x.km))
    if(x.part)add(card,'p','Komponen: '+x.part)
    if(x.cost)add(card,'p','Biaya: '+rp(x.cost))
    if(x.note)add(card,'p',x.note)
    const controls=row(card)
    btn(controls,'Edit',()=>record(x))
    btn(controls,'Hapus',()=>{
     if(!confirm('Hapus catatan ini?'))return
     busy=true
     remove('motorLog',x.id).then(()=>{
      logs=logs.filter(v=>v.id!==x.id);oil=oil.filter(v=>v.id!==x.id);draw()
     }).catch(e=>alert('Gagal menghapus. '+e.message)).finally(()=>busy=false)
    },'danger')
   }
  }
  filter.onchange=paintList
  paintList()
  if(more)btn(history,'Muat riwayat berikutnya',loadMore)
 }
 function settings(){
  form('Informasi motor',[
   ['name','Nama motor (opsional)','text',config?.name||'Motor pribadi']
  ],v=>{
   const p=write('motor',vehicleId,{...config,...v,updatedAt:Date.now()})
   p.then(()=>{config={...config,...v};draw()})
   return p
  })
 }
 function record(old={}){
  const initial=old.kind==='Kilometer saja'?'Catat kilometer':old.kind||'Servis berkala'
  form(old.id?'Edit catatan perawatan':'Catatan perawatan',[
   ['kind','Kategori',categories.includes(initial)?categories:['Lainnya',...categories],initial],
   ['date','Tanggal','date',old.date||today,'2000-01-01',today],
   ['km','Kilometer (KM)','number',old.km??'',0,99999999],
   ['part','Nama komponen (opsional)','text',old.part||''],
   ['cost','Biaya (opsional)','number',old.cost??0,0,999999999],
   ['note','Catatan (opsional)','textarea',old.note||'']
  ],v=>{
   if(!Number.isFinite(v.km)||v.km<0)throw Error('Masukkan kilometer yang benar.')
   const item={...v,vehicle:vehicleId,created:old.created||Date.now()}
   const key=old.id||id()
   const p=write('motorLog',key,item)
   p.then(()=>{
    const next={...item,id:key}
    logs=sorted([next,...logs.filter(x=>x.id!==key)])
    oil=logs.filter(x=>x.kind==='Oli mesin')
    draw()
   })
   return p
  })
 }
 async function loadMore(){
  if(busy||!cursor||!more)return
  busy=true;status('Memuat riwayat…')
  try{
   const snap=await F.getDocs(F.query(logPath,F.orderBy('date','desc'),F.startAfter(cursor),F.limit(PAGE)))
   if(!active())return
   const rows=unpack(snap).filter(x=>!x.vehicle||x.vehicle===vehicleId)
   logs=sorted([...logs,...rows.filter(x=>!logs.some(y=>y.id===x.id))])
   oil=logs.filter(x=>x.kind==='Oli mesin')
   cursor=snap.docs.at(-1)||cursor
   more=snap.docs.length===PAGE
   draw()
  }catch(e){status('Gagal memuat riwayat · '+e.message)}
  finally{busy=false}
 }
 async function load(){
  status('Memuat data motor…')
  try{
   const [motorSnap,logSnap]=await Promise.all([
    F.getDocs(F.query(path,F.limit(1))),
    F.getDocs(F.query(logPath,F.orderBy('date','desc'),F.limit(PAGE)))
   ])
   if(!active())return
   const motor=motorSnap.docs[0]
   vehicleId=motor?.id||'utama';config=motor?.data()||{name:'Motor pribadi'}
   cursor=logSnap.docs.at(-1)||null
   more=logSnap.docs.length===PAGE
   logs=sorted(unpack(logSnap).filter(x=>!x.vehicle||x.vehicle===vehicleId))
   oil=logs.filter(x=>x.kind==='Oli mesin')
   draw()
  }catch(e){status('Gagal membaca data motor · '+e.message);root.replaceChildren();btn(root,'Coba lagi',load)}
 }
 load()
 return ()=>{ /* Pembacaan satu kali; tidak ada realtime listener yang perlu dilepas. */ }
}
