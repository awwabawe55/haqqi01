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
   add(root,'style',`
    #list .jrPair{display:grid;grid-template-columns:minmax(0,1fr);gap:4px 9px;padding:10px 0;border-top:1px solid var(--navLine);font-size:14px;line-height:1.5;overflow-wrap:anywhere}
    #list .jrLabel,.hdialog .jrLabel{display:inline-block;justify-self:start;align-self:flex-start;width:fit-content;max-width:100%;box-sizing:border-box;overflow-wrap:anywhere;font-weight:400;color:var(--navFg);background:rgba(46,165,108,.13);padding:3px 8px;border-radius:6px}
    #list .jrText{white-space:pre-wrap;overflow-wrap:anywhere}
    #list .jrNote{margin:4px 0 12px;padding:10px 12px;background:var(--navSoft);color:var(--navFg);border-radius:10px;font-size:14px;line-height:1.55}
   `)
  const d=state.date,entry=data.jurnal.find(x=>x.id===d)
  const go=v=>{state.date=v;redraw()}
  const top=row(root)
  pick(top,'date',d,go,ctx.date())
  btn(top,'Hari ini',()=>go(ctx.date()))
  btn(top,entry?'Edit jurnal':'＋ Isi jurnal',()=>{
   const prompts=entry?.answers??questions
   const fields=prompts.map((q,i)=>['q'+i,'?'+q.name,'textarea',q.answer||''])
   form('Jurnal · '+fmt(d),[...fields,['note','?Catatan pribadi (opsional)','textarea',entry?.note]],v=>{
    const answers=prompts.map(({name},i)=>({name,answer:v['q'+i]}))
    return save('jurnal',d,{answers,note:v.note})
   },inputs=>prompts.forEach((_,i)=>{
    const a=inputs['q'+i]
    const label=a.parentElement
    const caption=document.createElement('span')
    caption.textContent=prompts[i].name
    caption.className='jrLabel'
    label.replaceChildren(caption,a)
    a.placeholder='Tulis di sini (opsional)'
    a.style.cssText='min-height:44px;height:52px;resize:vertical'
   }))
  },'primary')
  const b=box(root,fmt(d))
  if(!entry)add(b,'p','Semua kolom boleh dikosongkan. Kamu juga bisa menulis catatan saja.')
  else{
   entry.answers.forEach(q=>{
    const pair=add(b,'div','','jrPair')
    add(pair,'span',q.name,'jrLabel')
    add(pair,'div',q.answer||'Belum diisi','jrText')
   })
   const note=add(b,'div','','jrNote')
   add(note,'span','Catatan pribadi').style.fontWeight='400'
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
