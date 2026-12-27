import {mount,add,row,box,btn,form,id,pick,fmt,excel} from './inti.js'
const initial=['Apakah aku melakukan kebaikan hari ini?','Apakah aku menyelesaikan pekerjaan penting?','Apakah aku belajar sesuatu hari ini?'].map((name,i)=>({id:'q'+i,name,choices:'Ya, Tidak',created:i}))
export function render(ctx){
 return mount(ctx,['jurnal','jurnalItem'],({root,data,state,save,redraw,del,safe})=>{
  const changes=data.jurnalItem.filter(x=>x.id.startsWith('jurnal-'))
  const questions=initial.map(x=>({...x,id:'jurnal-'+x.id})).filter(x=>!changes.some(y=>x.id===y.id)).concat(changes).filter(x=>!x.hidden).sort((a,b)=>a.created-b.created)
  const d=state.date,entry=data.jurnal.find(x=>x.id===d)
  const go=v=>{state.date=v;redraw()}
  const top=row(root)
  pick(top,'date',d,go,ctx.date())
  btn(top,'Hari ini',()=>go(ctx.date()))
  btn(top,entry?'Edit jurnal':'＋ Isi jurnal',()=>{
   const prompts=entry?.answers??questions
   const fields=prompts.map((q,i)=>{
    const options=q.choices?.split(',').map(v=>v.trim()).filter(Boolean)
    return ['q'+i,'?'+q.name,options?.length?[{key:'',name:'Lewati'},...options]:'text',q.answer||'']
   })
   form('Jurnal · '+fmt(d),[...fields,['note','?Catatan pribadi (opsional)','textarea',entry?.note]],v=>{
    const answers=prompts.map(({name,choices},i)=>({name,choices:choices||'',answer:v['q'+i]}))
    return save('jurnal',d,{answers,note:v.note})
   })
  },'primary')
  const b=box(root,fmt(d))
  if(!entry)add(b,'p','Semua jawaban boleh dikosongkan. Kamu juga bisa menulis catatan saja.')
  else{
   for(const q of entry.answers){
    add(b,'small',q.name)
    add(b,'p',q.answer||'—')
   }
   if(entry.note)add(b,'p',entry.note).style.whiteSpace='pre-wrap'
   del(b,'jurnal',d,'Hapus jurnal '+fmt(d)+'?')
  }
  function edit(q={}){
   form(q.id?'Edit pertanyaan':'Tambah pertanyaan',[
    ['name','Pertanyaan','text',q.name],
    ['choices','?Pilihan dipisah koma. Kosongkan untuk jawaban bebas.','text',q.choices??'Ya, Tidak']
   ],v=>save('jurnalItem',q.id||'jurnal-'+id(),{...v,created:q.created??Date.now()}))
  }
  const panel=add(root,'details','','hbox')
  add(panel,'summary','Kelola pertanyaan')
  panel.open=!!state.manage
  panel.ontoggle=()=>{if(panel.isConnected)state.manage=panel.open}
  add(panel,'p','Perubahan berlaku untuk jurnal baru. Jurnal lama tetap menyimpan pertanyaan aslinya.')
  btn(panel,'＋ Pertanyaan',()=>edit())
  for(const q of questions){
   const r=row(panel)
   add(r,'span',q.name).style.flex='1 1 170px'
   btn(r,'Edit',()=>edit(q))
   btn(r,'Hapus',()=>{if(confirm('Hapus pertanyaan ini dari jurnal baru?'))safe(()=>save('jurnalItem',q.id,{hidden:true},true))},'danger')
  }
  const year=d.slice(0,4),history=data.jurnal.filter(x=>x.id.startsWith(year)).sort((a,b)=>b.id.localeCompare(a.id))
  const h=box(root,'Riwayat '+d.slice(0,7)+' · '+history.filter(x=>x.id.startsWith(d.slice(0,7))).length+' hari')
  const bar=row(h)
  for(const x of history.filter(x=>x.id.startsWith(d.slice(0,7))))btn(bar,fmt(x.id),()=>go(x.id),x.id===d?'primary':'')
  if(history.length)excel(h,'Jurnal-'+year,[['Tanggal','Pertanyaan','Jawaban','Catatan'],...history.flatMap(x=>(x.answers.length?x.answers:[{}]).map((q,i)=>[x.id,q.name||'',q.answer||'',i?'':x.note]))])
 })
}
