import {add,btn,row,box,form,id} from './inti.js'
import {books,mainPref,settings} from './buku.js'

export const cross='Transfer antar buku'
const address=(book,wallet)=>JSON.stringify([book,wallet])
export function endpoints(p,wallets){
 return books(p).flatMap(b=>wallets({preferensi:[{...settings(p,b.key),id:'utama'}]}).map(w=>({
  book:b.key,wallet:w.key,key:address(b.key,w.key),name:b.name+' · '+w.name,hidden:!!(w.hidden||b.hidden)
 })))
}
export function rules(p,points){
 const first=k=>points.find(x=>x.book===k&&!x.hidden)?.wallet||'Tunai'
 const original={
  modal:{name:'Setoran modal',book:'pribadi',wallet:first('pribadi'),toBook:'usaha',toWallet:first('usaha')},
  tarik:{name:'Penarikan pemilik',book:'usaha',wallet:first('usaha'),toBook:'pribadi',toWallet:first('pribadi')}
 }
 return Object.entries({...original,...p.aturanBuku}).map(([key,v])=>({...v,key}))
}
export function fields(v,points){
 const a=points.find(x=>x.key===v.from),b=points.find(x=>x.key===v.dest)
 if(!a||!b||a.hidden||b.hidden)throw Error('Pilih buku dan dompet aktif.')
 if(a.book===b.book)throw Error('Pilih dua buku berbeda. Untuk satu buku, gunakan Transfer antar dompet.')
 if(!v.name.trim()||v.name.length>60)throw Error('Isi nama maksimal 60 karakter.')
 return {name:v.name.trim(),book:a.book,wallet:a.wallet,toBook:b.book,toWallet:b.wallet}
}
export function transfers({ctx,raw,book,state,wallets,write,safe,go}){
 const p=mainPref(raw),points=endpoints(p,wallets),active=points.filter(x=>!x.hidden)
 const list=rules(p,points)
 const source=r=>address(r.book,r.wallet),dest=r=>address(r.toBook,r.toWallet)
 const find=k=>points.find(x=>x.key===k)
 const valid=r=>[source(r),dest(r)].every(k=>active.some(x=>x.key===k))
 const defaults={book,wallet:active.find(x=>x.book===book)?.wallet}
 const other=active.find(x=>x.book!==book)
 defaults.toBook=other?.book;defaults.toWallet=other?.wallet
 function saveRule(key,v){return write('preferensi','utama',{aturanBuku:{[key]:v}},true)}
 function editor(isRule=false,x={}){
  if(!other)return alert('Aktifkan minimal dua buku di Kelola buku.')
  const old=x.book?x:defaults
  const options=list.filter(r=>!r.hidden&&valid(r)&&(r.book===book||r.toBook===book))
  const inputs=[
   ['name',isRule?'Nama aturan':'Nama transfer','text',x.name||''],
   ['from','Asal · buku dan dompet',active,source(old)],
   ['dest','Tujuan · buku dan dompet',active,dest(old)]
  ]
  if(!isRule){
   inputs.unshift(['preset','Aturan',[{key:'manual',name:'Isi manual'},...options],'manual'])
   inputs.push(['date','Tanggal','date',x.date||ctx.date(),null,ctx.date()],
    ['time','?Jam WIB','time',x.time??new Date().toLocaleTimeString('en-GB',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit'})],
    ['amount','Nominal rupiah','number',x.amount||'',1])
  }
  inputs.push(['note','?Keterangan','text',x.note||''])
  if(!isRule)inputs.push(['memo','?Catatan','textarea',x.memo||''])
  form(isRule?'Aturan transfer':cross,inputs,v=>{
   const info={...fields(v,points),note:v.note}
   if(isRule){
    if(list.some(r=>r.key!==x.key&&r.name.toLowerCase()===info.name.toLowerCase()))throw Error('Nama sudah ada. Periksa juga arsip.')
    return saveRule(x.key||id(),{...info,hidden:false})
   }
   if(info.book!==book&&info.toBook!==book)throw Error('Salah satu sisi harus menggunakan buku yang sedang dibuka.')
   state.anchor=v.date;state.tab=1;state.q=state.w=state.c=state.flow=''
   return write('keuangan',x.id||id(),{...info,kind:cross,date:v.date,time:v.time,amount:v.amount,memo:v.memo})
  },i=>{
   i.name.maxLength=60;i.name.placeholder='Misalnya Modal pulsa'
   if(isRule)return
   const choices=options
   i.preset.onchange=()=>{
    const rule=choices.find(r=>r.key===i.preset.value)||old
    i.name.value=rule.name||'';i.from.value=source(rule);i.dest.value=dest(rule);i.note.value=rule.note||''
   }
  })
 }
 function manage(root){
  const b=box(root,'Aturan transfer antar buku')
  add(b,'p','Aturan mengisi formulir saat dipilih. Uang hanya dicatat setelah kamu menekan Simpan. Perubahan aturan tidak mengubah riwayat.')
  btn(b,'＋ Tambah aturan',()=>editor(true),'primary')
  btn(b,state.ruleArchive?'Tutup arsip':'Lihat arsip',()=>{state.ruleArchive=!state.ruleArchive;go(5)})
  for(const r of list.filter(r=>!r.hidden||state.ruleArchive)){
   const line=row(b)
   const info=add(line,'div');info.style.flex='1 1 180px'
   add(info,'b',r.name+(r.hidden?' (arsip)':''))
   add(info,'p',find(source(r))?.name+' → '+find(dest(r))?.name)
   if(!valid(r))add(info,'small','Pilih buku dan dompet aktif melalui Edit.')
   if(r.note)add(info,'small',r.note)
   if(!r.hidden)btn(line,'Edit',()=>editor(true,r))
   btn(line,r.hidden?'Pulihkan':'Hapus',()=>{
    if(r.hidden||confirm('Arsipkan aturan ini? Transaksi tetap tersimpan.'))safe(()=>saveRule(r.key,{...r,hidden:!r.hidden}))
   })
  }
 }
 return {manage,edit:x=>editor(false,x)}
}
