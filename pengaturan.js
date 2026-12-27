import {updatePanel} from './pembaruan.js'
import {mount,add,btn,box,form} from './inti.js'
import {accountFields} from './keuangan.js'
export function render(ctx){return mount(ctx,['preferensi'],({root,data,save})=>{
 const p=data.preferensi.find(x=>x.id==='utama')||{}
 const b=box(root,'Akun Google')
 add(b,'p',ctx.user.email);add(b,'small','Waktu Indonesia Barat · Hari berganti pukul 00.00 WIB')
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
