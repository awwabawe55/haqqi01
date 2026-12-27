import {arrange} from './menu.js'
import {updatePanel} from './pembaruan.js'
import {mount,add,btn,box,form} from './inti.js'
import {accountFields} from './keuangan.js'
export function render(ctx){return mount(ctx,['preferensi'],({root,data,save})=>{
 const p=data.preferensi.find(x=>x.id==='utama')||{}
 const b=box(root,'Akun Google')
 add(b,'p',ctx.user.email);add(b,'small','Waktu Indonesia Barat · Hari berganti pukul 00.00 WIB')
 const menu=box(root,'Menu utama')
 btn(menu,'Atur judul & urutan',()=>editor(ctx.menuDefaults,p.menuUtama,items=>save('preferensi','utama',{menuUtama:items},true)),'primary')
 const pref=box(root,'Preferensi akun')
 add(pref,'p','Target ngaji harian · '+(p.target||20)+' halaman')
 btn(pref,'Atur target dan saldo awal',()=>form('Preferensi akun',[
  ['target','Target halaman per hari','number',p.target||20,1,604],...accountFields(data).map(a=>[...a.slice(0,3),p[a[0]]||0,0])
 ],v=>save('preferensi','utama',v,true)),'primary')
 const screen=box(root,'Tampilan perangkat')
 const local=btn(screen,'',()=>{
  const theme=document.documentElement.dataset.theme==='gelap'?'terang':'gelap'
  document.documentElement.dataset.theme=theme;label()
  try{localStorage.setItem('haqqi-theme',theme)}catch{}
 })
 function label(){local.textContent=document.documentElement.dataset.theme==='gelap'?'Gunakan tema terang':'Gunakan tema gelap'}
 label()
 updatePanel(box(root,'Pembaruan HAQQI'))
})}

function editor(defaults,saved,save){
 let items=arrange(defaults,saved),busy=false
 const dlg=add(document.body,'dialog','','hdialog hqOrder')
 add(dlg,'style',`
 .hqOrder .orderLine{display:grid;grid-template-columns:minmax(0,1fr) 40px 40px;gap:5px;align-items:end;margin-bottom:9px}
 .hqOrder .orderLine label{font-size:12px;margin:0}
 .hqOrder .orderLine input{height:40px;padding:7px}
 .hqOrder .orderLine button{height:40px;padding:0;font-size:19px}
 .hqOrder button:disabled{opacity:.35}
 .hqOrder footer{position:sticky;bottom:0;background:white;padding:7px 0;display:flex;flex-wrap:wrap;gap:6px}
 .hqOrder footer button{font-size:13px;padding:10px}
 .hqOrder footer p{width:100%;margin:0}
 `)
 add(dlg,'h2','Judul & urutan menu')
 add(dlg,'p','Edit judul langsung di kolom. Gunakan ↑ dan ↓ untuk mengubah posisi.')
 const list=add(dlg,'div'),footer=add(dlg,'footer'),error=add(footer,'p','','danger')
 error.setAttribute('role','alert')
 function paint(){
  list.replaceChildren()
  items.forEach((item,i)=>{
   const line=add(list,'div','','orderLine')
   const label=add(line,'label',(i+1)+'. '+defaults.find(x=>x.key===item.key).title)
   const input=add(label,'input')
   input.maxLength=40;input.value=item.title
   input.oninput=()=>{item.title=input.value;error.textContent=''}
   for(const step of [-1,1]){
    const j=i+step
    const b=btn(line,step<0?'↑':'↓',()=>{
     if(busy)return
     ;[items[i],items[j]]=[items[j],items[i]]
     paint()
     const target=list.children[j]
     target.scrollIntoView({block:'nearest'})
     const next=target.querySelector(step<0?'button':'button:last-child')
     ;(next.disabled?target.querySelector('input'):next).focus({preventScroll:true})
    })
    b.disabled=!items[j]
    b.setAttribute('aria-label',(step<0?'Naikkan ':'Turunkan ')+item.title)
   }
  })
 }
 btn(footer,'Atur ulang',()=>{items=arrange(defaults);paint();error.textContent='Tekan Simpan untuk memakai susunan awal.'})
 btn(footer,'Batal',()=>dlg.close())
 btn(footer,'Simpan',async()=>{
  if(busy)return
  const seen=new Set()
  for(const [i,item] of items.entries()){
   const name=item.title.trim().toLowerCase()
   if(!name||seen.has(name)){
    error.textContent=name?'Judul menu harus berbeda.':'Judul tidak boleh kosong.'
    list.children[i].querySelector('input').focus();return
   }
   seen.add(name)
  }
  busy=true;list.inert=footer.inert=true;error.textContent='Menyimpan…'
  try{await save(items.map(({key,title})=>({key,title:title.trim()})));dlg.close()}
  catch{busy=false;list.inert=footer.inert=false;error.textContent='Gagal menyimpan. Coba lagi.'}
 },'primary')
 dlg.oncancel=e=>{if(busy)e.preventDefault()}
 dlg.onclose=()=>dlg.remove()
 paint();dlg.showModal()
}
