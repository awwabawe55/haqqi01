import {mount,add,btn,box,row,metrics,form,id,fmt} from './inti.js'

export function render(ctx){
 return mount(ctx,['target'],({root,data,state,redraw,save,del,ref,safe})=>{
  const complete=x=>x.done>=x.goal
  const status=x=>complete(x)?'Tercapai':x.due&&x.due<state.date?'Lewat tenggat':'Berjalan'
  const list=data.target.slice().sort((a,b)=>complete(a)-complete(b)||(a.due||'z').localeCompare(b.due||'z')||a.name.localeCompare(b.name))
  const n=list.filter(complete).length
  metrics(root,[['Semua',list.length],['Belum selesai',list.length-n],['Tercapai',n]])
  function edit(x={}){
   form(x.id?'Edit target':'Tambah target',[
    ['name','Apa yang ingin kamu lakukan?','text',x.name],
    ['goal','Jumlah target (isi 1 untuk sekali selesai)','number',x.goal??1,1],
    ['unit','Satuan','text',x.unit||'kali'],
    ['done','Sudah tercapai','number',x.done??0,0],
    ['due','?Tenggat (opsional)','date',x.due],
    ['next','?Langkah berikutnya (opsional)','text',x.next]
   ],v=>{
    if(v.done>v.goal)throw Error('Capaian melebihi target. Sesuaikan jumlah target dulu.')
    return save('target',x.id||id(),v)
   })
  }
  const tools=row(root)
  btn(tools,'+ Tambah target',()=>edit(),'primary')
  if(!list.length){
   add(box(root,'Mulai dari satu target'),'p','Misalnya, membaca 12 buku tahun ini. Isi jumlah 12 dan satuan buku.')
   return
  }
  btn(tools,'Unduh semua (.xlsx)',async()=>{
   try{
    const {download}=await import('./ekspor.js?v=4')
    download({Target:[['Target','Jumlah','Satuan','Capaian','Tenggat','Status','Langkah berikutnya'],...list.map(x=>[x.name,x.goal,x.unit,x.done,x.due,status(x),x.next])]},'Target')
   }catch(e){alert('Unduhan gagal. '+e.message)}
  })
  const filters=row(root)
  state.filter??=0
  ;['Semua','Belum selesai','Tercapai'].forEach((label,i)=>btn(filters,label,()=>{state.filter=i;redraw()},state.filter===i?'primary':''))
  const visible=list.filter(x=>!state.filter||complete(x)===(state.filter===2))
  if(!visible.length)add(root,'p','Tidak ada target dalam pilihan ini.')
  for(const x of visible){
   const card=box(root,x.name)
   card.style.overflowWrap='anywhere'
   add(card,'small',status(x)+(x.due?' · Tenggat '+fmt(x.due):''),status(x)==='Lewat tenggat'?'danger':'')
   add(card,'p',x.done+' dari '+x.goal+' '+x.unit+' · '+Math.floor(100*x.done/x.goal)+'%')
   const bar=add(card,'progress')
   bar.max=x.goal;bar.value=x.done;bar.setAttribute('aria-label',x.name)
   bar.style.cssText='display:block;width:100%;accent-color:#216851;margin:8px 0 14px'
   if(x.next&&!complete(x))add(card,'p','Berikutnya · '+x.next)
   const controls=row(card)
   function change(step){
    return safe(()=>ctx.F.runTransaction(ctx.db,async t=>{
     const doc=ref('target',x.id)
     const current=(await t.get(doc)).data()
     if(!current)throw Error('Target sudah dihapus.')
     t.update(doc,{done:Math.min(current.goal,Math.max(0,current.done+step))})
    }))
   }
   if(x.done)btn(controls,x.goal===1?'Buka kembali':'−1',()=>change(-1))
   if(!complete(x))btn(controls,x.goal===1?'Tandai selesai':'+1',()=>change(1),'primary')
   btn(controls,'Edit',()=>edit(x))
   del(controls,'target',x.id,'Hapus target “'+x.name+'”?')
  }
 })
}
