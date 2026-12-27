import {mount,add,row,box,btn,form,id,pick,fmt,excel} from './inti.js'
const initial=[
 'Perasaan hari ini',
 'Hal yang disyukuri',
 'Pencapaian hari ini',
 'Kesalahan dan kekurangan',
 'Pelajaran yang didapat',
 'Hal yang perlu diperbaiki besok',
 'Doa dan harapan'
].map((name,i)=>({id:'q'+i,name,created:i}))
export function render(ctx){
 return mount(ctx,['jurnal','jurnalItem'],({root,data,state,save,redraw,del,safe})=>{
  const changes=data.jurnalItem.filter(x=>x.id.startsWith('refleksi-'))
  const questions=initial.map(x=>({...x,id:'refleksi-'+x.id})).filter(x=>!changes.some(y=>x.id===y.id)).concat(changes).filter(x=>!x.hidden).sort((a,b)=>a.created-b.created)
  const d=state.date,entry=data.jurnal.find(x=>x.id===d)
  const go=v=>{state.date=v;redraw()}
  const top=row(root)
  pick(top,'date',d,go,ctx.date())
  btn(top,'Hari ini',()=>go(ctx.date()))
  btn(top,entry?'Edit jurnal':'＋ Isi jurnal',()=>{
   const prompts=entry?.answers??questions
   const fields=prompts.map((q,i)=>['q'+i,'?'+(i+1)+'. '+q.name,'textarea',q.answer||''])
   form('Jurnal · '+fmt(d),[...fields,['note','?Catatan pribadi (opsional)','textarea',entry?.note]],v=>{
    const answers=prompts.map(({name},i)=>({name,answer:v['q'+i]}))
    return save('jurnal',d,{answers,note:v.note})
   },inputs=>prompts.forEach((_,i)=>{
    const a=inputs['q'+i]
    a.placeholder='Tulis di sini (opsional)'
    a.style.cssText='min-height:44px;height:52px;resize:vertical'
   }))
  },'primary')
  const b=box(root,fmt(d))
  if(!entry)add(b,'p','Semua kolom boleh dikosongkan. Kamu juga bisa menulis catatan saja.')
  else{
   add(b,'style',`
    #list .jrPair{display:grid;grid-template-columns:auto minmax(0,1fr);gap:4px 9px;padding:10px 0;border-top:1px solid var(--navLine);font-size:14px;line-height:1.5;overflow-wrap:anywhere}
    #list .jrNumber{grid-row:1/3;align-self:start;text-align:center;min-width:22px;line-height:22px;border-radius:12px;font-size:12px;background:var(--navSoft);color:var(--navFg);font-weight:700}
    #list .jrText{white-space:pre-wrap;overflow-wrap:anywhere}
    #list .jrNote{margin:4px 0 12px;padding:10px 12px;background:var(--navSoft);color:var(--navFg);border-radius:10px;font-size:14px;line-height:1.55}
   `)
   entry.answers.forEach((q,i)=>{
    const pair=add(b,'div','','jrPair')
    add(pair,'span',String(i+1),'jrNumber')
    add(pair,'strong',q.name)
    add(pair,'div',q.answer||'Belum diisi','jrText')
   })
   const note=add(b,'div','','jrNote')
   add(note,'strong','Catatan pribadi')
   add(note,'div',entry.note||'Belum ada catatan.','jrText')
   del(b,'jurnal',d,'Hapus jurnal '+fmt(d)+'?')
  }
  function edit(q={}){
   form(q.id?'Edit kolom':'Tambah kolom',[
    ['name','Nama kolom','text',q.name],
   ],v=>save('jurnalItem',q.id||'refleksi-'+id(),{...v,created:q.created??Date.now()}))
  }
  const panel=add(root,'details','','hbox')
  add(panel,'summary','Kelola isi jurnal')
  panel.open=!!state.manage
  panel.ontoggle=()=>{if(panel.isConnected)state.manage=panel.open}
  add(panel,'p','Perubahan berlaku untuk jurnal baru. Jurnal lama tetap menyimpan susunan aslinya.')
  btn(panel,'＋ Tambah kolom',()=>edit())
  for(const q of questions){
   const r=row(panel)
   add(r,'span',q.name).style.flex='1 1 170px'
   btn(r,'Edit',()=>edit(q))
   btn(r,'Hapus',()=>{if(confirm('Hapus kolom ini dari jurnal baru?'))safe(()=>save('jurnalItem',q.id,{hidden:true},true))},'danger')
  }
  const year=d.slice(0,4),history=data.jurnal.filter(x=>x.id.startsWith(year)).sort((a,b)=>b.id.localeCompare(a.id))
  const h=box(root,'Riwayat '+d.slice(0,7)+' · '+history.filter(x=>x.id.startsWith(d.slice(0,7))).length+' hari')
  const bar=row(h)
  for(const x of history.filter(x=>x.id.startsWith(d.slice(0,7))))btn(bar,fmt(x.id),()=>go(x.id),x.id===d?'primary':'')
  if(history.length)excel(h,'Jurnal-'+year,[['Tanggal','Kolom','Isi','Catatan'],...history.flatMap(x=>(x.answers.length?x.answers:[{}]).map((q,i)=>[x.id,q.name||'',q.answer||'',i?'':x.note]))])
 })
}
