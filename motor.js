import {annual} from './rekap.js'
import {periods} from './planner.js'
import {mount,add,btn,box,row,metrics,form,fmt,id} from './inti.js'
const kinds=['Servis berkala','Oli mesin','Oli gardan']
const reading='Kilometer saja'
const km=n=>n.toLocaleString('id-ID')+' km'
export function plusMonths(date,n){
 const [y,m,d]=date.split('-').map(Number)
 const last=new Date(Date.UTC(y,m+n,0)).getUTCDate()
 return new Date(Date.UTC(y,m-1+n,Math.min(last,d))).toISOString().slice(0,10)
}
export function status(last,current,distance,months,today){
 if(!last)return {label:'Catat perawatan terakhir'}
 const used=current-last.km,lines=[]
 let due=false
 if(distance){
  const target=last.km+distance,left=target-current
  due=left<=0
  lines.push('Pada '+km(target)+' · '+(left===0?'jatuh tempo':left<0?'terlewat '+km(-left):'sisa '+km(left)))
 }
 if(months){
  const date=plusMonths(last.date,months)
  const days=Math.round((Date.parse(date)-Date.parse(today))/86400000)
  due=due||days<=0
  lines.push(fmt(date)+' · '+(days===0?'hari ini':days<0?'terlewat '+(-days)+' hari':'sisa '+days+' hari'))
 }
 return {used,lines,due,label:!lines.length?'Atur interval':due?'Sudah waktunya':'Belum jatuh tempo'}
}
export function sorted(rows){
 return [...rows].sort((a,b)=>a.date.localeCompare(b.date)||a.km-b.km||a.created-b.created)
}
export function validate(rows){
 const a=sorted(rows)
 if(a.some((x,i)=>i&&x.km<a[i-1].km))throw Error('Angka kilometer tidak sesuai urutan tanggal. Periksa catatan sebelum dan sesudahnya.')
}
export function render(ctx){
 return mount(ctx,['motor','motorLog'],({root,data,state,redraw,save,del})=>{
 const today=ctx.date(),vehicles=data.motor
 const bike=vehicles.find(x=>x.id===state.vehicle)||vehicles[0]
 function settings(x={}){
  const fields=[['name','Nama motor atau pelat','text',x.name||'']]
  kinds.forEach((k,i)=>{
   fields.push(['km'+i,k+' · interval km','number',x['km'+i]||0,0,9999999],
    ['mo'+i,k+' · interval bulan','number',x['mo'+i]||0,0,120])
  })
  form('Interval · isi 0 jika tidak dipakai',fields,v=>{
   if(vehicles.some(y=>y.id!==x.id&&y.name.toLowerCase()===v.name.toLowerCase()))throw Error('Gunakan nama motor yang berbeda.')
   state.vehicle=x.id||id()
   return save('motor',state.vehicle,v)
  })
 }
 const top=row(root)
 if(vehicles.length){
  const picker=add(top,'select')
  picker.style.cssText='padding:10px;border:1px solid #bdd9cb;border-radius:12px;background:white;color:#075542;font:inherit;max-width:100%'
  picker.setAttribute('aria-label','Pilih motor')
  vehicles.forEach(v=>add(picker,'option',v.name).value=v.id)
  picker.value=bike.id
  picker.onchange=()=>{state.vehicle=picker.value;redraw()}
  btn(top,'Atur interval',()=>settings(bike))
 }
 btn(top,'＋ Motor',()=>settings(),'primary')
 add(root,'p','Gunakan interval dari buku panduan motor. Isi 0 untuk batas yang tidak dipakai. Jika keduanya diisi, jadwal mengikuti batas yang tercapai lebih dahulu.')
 if(!bike)return
 const logs=sorted(data.motorLog.filter(x=>x.vehicle===bike.id)),latest=logs.at(-1),previous=logs.at(-2)
 const current=latest?.km??0
 function record(kind,x={}){
  form('Catat kilometer dan perawatan',[
   ['kind','Jenis',[reading,...kinds],x.kind||kind],
   ['date','Tanggal','date',x.date||today,'1900-01-01',today],
   ['km','Angka odometer (km)','number',x.km??(latest?current:''),0,9999999],
   ['note','?Catatan bengkel atau keterangan','textarea',x.note||'']
  ],v=>{
   const log={...v,vehicle:bike.id,created:x.created||Date.now()}
   validate([...logs.filter(l=>l.id!==x.id),log])
   return save('motorLog',x.id||id(),log)
  })
 }
 metrics(root,[['Terakhir dicatat',latest?km(current):'—'],['Sebelumnya',previous?km(previous.km):'—'],['Selisih',previous?km(current-previous.km):'—']])
 const actions=row(root)
 btn(actions,'＋ Catat kilometer',()=>record(reading),'primary')
 if(latest)add(actions,'small','Diperbarui '+fmt(latest.date))
 else add(root,'p','Masukkan angka odometer saat ini, lalu isi tanggal dan kilometer saat terakhir servis atau ganti oli.')
 const reports=[]
 kinds.forEach((kind,i)=>{
  const last=logs.filter(x=>x.kind===kind).at(-1)
  const s=status(last,current,bike['km'+i],bike['mo'+i],today)
  const card=box(root,kind)
  const tag=add(card,'b',s.label)
  tag.style.color=s.due?'#a33118':'#075542'
  if(last){
   add(card,'p','Terakhir '+fmt(last.date)+' · '+km(last.km)+' · Sudah ditempuh '+km(s.used))
   for(const line of s.lines)add(card,'p',line)
  }
  btn(card,last?'＋ Catat perawatan':'Isi riwayat terakhir',()=>record(kind))
  reports.push([kind,last?.date,last?.km,s.used,last&&bike['km'+i]?last.km+bike['km'+i]:'',last&&bike['mo'+i]?plusMonths(last.date,bike['mo'+i]):'',s.label])
 })
 if(!logs.length)return
 const years=[...new Set([today,...logs.map(x=>x.date)].map(x=>x.slice(0,4)))].sort().reverse()
 if(!years.includes(state.motorYear))state.motorYear=years[0]
 const line=row(root)
 add(line,'span','Tahun perawatan')
 const yr=add(line,'select')
 yr.setAttribute('aria-label','Tahun perawatan')
 for(const value of years)add(yr,'option',value).value=value
 yr.value=state.motorYear
 yr.onchange=()=>{state.motorYear=yr.value;state.yearOpen=true;redraw()}
 annual(root,state,state.motorYear,'Motor',kinds,prefix=>kinds.map(kind=>logs.filter(x=>x.kind===kind&&x.date.startsWith(prefix)).length))
 const hist=box(root,'Riwayat · '+bike.name)
 const span=periods(hist,state,ctx,redraw,['Semua','Bulanan'])
 const shown=logs.filter(x=>!span||span.includes(x.date))
 if(!shown.length)add(hist,'p','Belum ada catatan bulan ini.')
 const entries=logs.map((x,i)=>[x.date,x.kind,x.km,i?x.km-logs[i-1].km:'',x.note]).filter(x=>!span||span.includes(x[0]))
 btn(hist,'Unduh Excel (.xlsx)',async()=>{
  try{
   const {download}=await import('./ekspor.js?v=4')
   download({'Jadwal':[['Motor',bike.name],['Tanggal laporan',today],['Odometer terakhir',current],['Jenis','Tanggal terakhir','Km terakhir','Selisih km','Target km','Target tanggal','Status'],...reports],
    'Riwayat':[['Tanggal','Jenis','Odometer (km)','Selisih (km)','Catatan'],...entries]},'Motor-'+bike.name.replace(/[^a-zA-Z0-9-]/g,'_'))
  }catch(e){alert('Ekspor gagal. '+e.message)}
 })
 for(const x of shown.slice().reverse()){
  const r=row(hist);add(r,'span',fmt(x.date)+' · '+x.kind+' · '+km(x.km))
  btn(r,'Edit',()=>record(x.kind,x));del(r,'motorLog',x.id,'Hapus catatan ini dan hitung ulang jadwal?')
  if(x.note)add(hist,'p',x.note)
 }
 })
}
