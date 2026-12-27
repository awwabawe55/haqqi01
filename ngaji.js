import {annual} from './rekap.js'
import {mount,add,btn,box,row,metrics,pick,fmt,form,table,csv,sum} from './inti.js'
export function calculate(rows){
 let last=rows.find(x=>x.id==='awal')
 if(!last)return []
 return rows.filter(x=>x.id!=='awal').sort((a,b)=>a.id.localeCompare(b.id)).map(x=>{
  const start=last;last=x
  const wrap=x.hal<start.hal
  return {...x,start,pages:(x.hal-start.hal+604)%604,juzDiff:(x.juz-start.juz+30)%30,
   khatam:Number(x.hal===604&&start.hal!==604||wrap&&start.hal!==604)}
 })
}
export function render(ctx){const back=ctx.el('back')
 const stop=mount(ctx,['ngaji','preferensi'],({root,data,state,redraw,save,del})=>{
 const base=data.ngaji.find(x=>x.id==='awal'),all=calculate(data.ngaji)
 const d=state.date,cur=all.find(x=>x.id===d),prev=all.filter(x=>x.id<d).at(-1)||base
 const target=data.preferensi.find(x=>x.id==='utama')?.target||20
 const editTarget=()=>form('Atur target ngaji',[
  ['target','Target halaman per hari','number',target,1,604]
 ],v=>save('preferensi','utama',v,true))
 const editBase=()=>form('Posisi awal',[
 ['date','Tanggal mulai','date',base?.date||d,null,all[0]?.id||ctx.date()],
 ['juz','Juz awal','number',base?.juz||1,1,30],['hal','Halaman terakhir · 0 jika belum mulai','number',base?.hal??0,0,604]
 ],v=>save('ngaji','awal',v))
 if(!base){add(root,'p','Isi posisi terakhir sebelum pencatatan pertama. Patokan ini cukup diisi sekali.');const actions=row(root);btn(actions,'Atur posisi awal',editBase,'primary');btn(actions,'Atur target ngaji',editTarget);return}
 const top=row(root)
 pick(top,'date',d,v=>{state.date=v;state.recap=null;redraw()},ctx.date()).min=base.date
 btn(top,'Hari ini',()=>{state.date=ctx.date();state.recap=null;redraw()})
 btn(top,'Posisi awal',editBase)
 btn(top,'Atur target ngaji',editTarget)
 if(d<base.date){add(root,'p','Pencatatan dimulai '+fmt(base.date));return}
 metrics(root,[['Jumlah halaman',cur?.pages||0],['Selisih juz',cur?.juzDiff||0],['Target '+target+' halaman',Math.round((cur?.pages||0)*100/target)+'%']])
 const b=box(root,'Posisi bacaan')
 const previous=prev===base?[]:[prev]
 table(b,['Posisi',...previous.map(x=>fmt(x.id)),fmt(d)],
  ['ayat','surah','juz','hal'].map((k,i)=>[['Ayat','Surah','Juz','Halaman'][i],...previous.map(x=>x[k]??'—'),cur?.[k]??'—']))
 add(b,'p','Perbarui posisi terakhir setiap selesai membaca. Selisih dihitung dari hari tercatat sebelumnya. Setelah halaman 604, lanjutkan dari halaman 1.')
 const a=row(b)
 function edit(d,cur){
 const prev=cur?.start||all.filter(x=>x.id<d).at(-1)||base
 form(fmt(d),[
 ['ayat','Ayat','number',cur?.ayat||'',1,286],['surah','Surah · nama atau nomor','text',cur?.surah||''],
 ['juz','Juz','number',cur?.juz||'',1,30],['hal','Halaman','number',cur?.hal||'',1,604]
 ],v=>{
  if(v.hal===604&&v.juz!==30)throw Error('Halaman 604 berada di juz 30.')
  if(v.hal<prev.hal&&prev.hal<604&&!confirm('Halaman lebih kecil dari sebelumnya. Hitung sebagai melewati khatam?'))throw Error('Silakan periksa halaman.')
  const next=all.find(x=>x.id>d)
  if(next&&v.hal>next.hal&&v.hal<604&&!confirm('Posisi ini melewati catatan berikutnya. Catatan berikutnya akan dihitung sebagai siklus baru. Lanjutkan?'))throw Error('Periksa kembali posisi.')
  return save('ngaji',d,v)
 })
 }
 btn(a,cur?'Perbarui bacaan':'＋ Catat bacaan',()=>edit(d,cur),'primary')
 if(cur)del(a,'ngaji',d,'Hapus posisi ini dan hitung ulang selisih?')
 const month=state.recap||d.slice(0,7),list=all.filter(x=>x.id.startsWith(month))
 const summary=box(root,'Rekap '+month)
 pick(summary,'month',month,v=>{state.recap=v;redraw()},ctx.date().slice(0,7)).min=base.date.slice(0,7)
 add(summary,'p',sum(list,x=>x.pages)+' halaman · '+sum(list,x=>x.khatam)+' khatam bulan ini · '+sum(all,x=>x.khatam)+' khatam seluruhnya')
 const h=['Tanggal','Ayat','Surah','Juz','Halaman','Jumlah halaman','Selisih juz','Khatam'],values=list.map(x=>[x.id,x.ayat,x.surah,x.juz,x.hal,x.pages,x.juzDiff,x.khatam])
 if(list.length){
  const t=add(add(summary,'div','','hscroll'),'table')
  const header=add(t,'tr')
  ;['Aksi',...h].forEach(label=>add(header,'th',label))
  list.forEach((x,i)=>{
   const tr=add(t,'tr')
   btn(add(tr,'td'),'Edit',()=>edit(x.id,x)).setAttribute('aria-label','Edit bacaan '+fmt(x.id))
   values[i].forEach(value=>add(tr,'td',value))
  })
 }else add(summary,'p','Belum ada catatan bulan ini.')
 annual(root,state,month.slice(0,4),'Ngaji',['Hari tercatat','Halaman','Khatam'],prefix=>{
  const selected=all.filter(x=>x.id.startsWith(prefix))
  return [selected.length,sum(selected,x=>x.pages),sum(selected,x=>x.khatam)]
 })
 csv(summary,'Ngaji-'+month,[h,...values])
})
 back.hidden=true
 return ()=>{back.hidden=false;stop()}
}
