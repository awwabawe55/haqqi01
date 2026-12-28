import {periods} from './planner.js'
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
    #list .jrPair,#list .jrNote{display:grid;grid-template-columns:minmax(0,1fr);gap:3px;padding:10px 0;border-top:1px solid var(--navLine);overflow-wrap:anywhere}
    #list .jrLabel,.hdialog .jrLabel{font:400 13px/1.45 system-ui;color:var(--navFg);background:transparent;padding:0}
    #list .jrText{font-size:16px;line-height:1.5;white-space:pre-wrap;overflow-wrap:anywhere}
    #list .jrNote,.hdialog label.jrPersonal{margin:12px 0;padding:3px 0 3px 12px;border-top:0;border-left:3px solid #399475;background:transparent}
    #list .jrNote .jrLabel,.hdialog .jrPersonal .jrLabel{display:flex;align-items:center;gap:6px;font-size:14px;font-weight:600}
    #list .jrNote .jrLabel::before,.hdialog .jrPersonal .jrLabel::before{content:"";width:16px;height:16px;flex:none;background:currentColor;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='none' stroke='black' stroke-width='2' stroke-linejoin='round' d='M4 16L17 3L21 7L8 20L3 21ZM14 6L18 10M12 21H22'/%3E%3C/svg%3E") center/contain no-repeat}
   `)
  const span=periods(root,state,ctx,redraw,['Harian','Bulanan'],'Harian',ctx.date())
  const d=state.date,entry=data.jurnal.find(x=>x.id===d)
  const go=v=>{state.date=v;redraw()}
  const top=row(root)
  if(state.monthly){
   const entries=data.jurnal.filter(x=>span.includes(x.id)).sort((a,b)=>b.id.localeCompare(a.id))
   const panel=box(root,'Jurnal · '+entries.length+' hari')
   if(!entries.length)add(panel,'p','Belum ada jurnal bulan ini.')
   for(const x of entries){
    const r=row(panel)
    btn(r,fmt(x.id),()=>{state.mode='Harian';go(x.id)})
    add(r,'span',(x.note||x.answers.find(a=>a.answer)?.answer||'').slice(0,100)).style.overflowWrap='anywhere'
   }
   add(panel,'small','Pilih tanggal untuk membuka jurnal harian.')
   pick(panel,'date','',v=>{state.mode='Harian';go(v)},span.at(-1)<ctx.date()?span.at(-1):ctx.date()).min=span[0]
   return
  }
  btn(top,entry?'Edit jurnal':'＋ Isi jurnal',()=>{
   const prompts=entry?.answers??questions
   const fields=prompts.map((q,i)=>['q'+i,'?'+q.name,'textarea',q.answer||''])
   form('Jurnal · '+fmt(d),[...fields,['note','?Catatan pribadi (opsional)','textarea',entry?.note]],v=>{
    const answers=prompts.map(({name},i)=>({name,answer:v['q'+i]}))
    return save('jurnal',d,{answers,note:v.note})
   },inputs=>[...prompts,{name:'Catatan pribadi (opsional)'}].forEach((q,i)=>{
    const a=i===prompts.length?inputs.note:inputs['q'+i]
    const label=a.parentElement
    if(a===inputs.note)label.classList.add('jrPersonal')
    const caption=document.createElement('span')
    caption.textContent=q.name
    caption.className='jrLabel'
    label.replaceChildren(caption,a)
    a.placeholder='Tulis di sini (opsional)'
    a.style.cssText='font-size:16px;min-height:44px;resize:vertical;height:'+(a===inputs.note?'100px':'52px')
   }))
  },'primary')
  const b=box(root,fmt(d))
  if(!entry)add(b,'p','Semua kolom boleh dikosongkan. Kamu juga bisa menulis catatan saja.')
  else{
   entry.answers.forEach(q=>{
    if(!q.answer?.trim())return
    const pair=add(b,'div','','jrPair')
    add(pair,'span',q.name,'jrLabel')
    add(pair,'div',q.answer,'jrText')
   })
   if(entry.note?.trim()){
    const note=add(b,'div','','jrNote')
   add(note,'span','Catatan pribadi','jrLabel')
   add(note,'div',entry.note,'jrText')
   }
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
