import {bindMenus} from './menu.js'
const historyMenus=new Set(['ngaji','kegiatan','keuangan','ide','jurnal','agenda','target','motor'])
import {nasihat} from './nasihat.js'
import {navigasi} from './navigasi.js'
import {session} from './cepat.js'
let live,stopMenus,offAdvice,attachHistory=null


const el=id=>document.getElementById(id),msg=s=>el('msg').textContent=s,day=el('day'),login=el('login')
const jakarta=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Jakarta'})
const date=()=>jakarta.format(new Date())
let version=0,now=date(),user,F,db,stop,mode=-1
day.value=day.max=now
// Kalender HAQQI, Senin–Ahad dalam WIB.
const calendar=el('today').closest('section')
calendar.className='hqWeek'
calendar.setAttribute('aria-label','Kalender mingguan')
calendar.innerHTML=`<div class="wkHead"><b aria-live="polite"></b><span class="wkClock"><span id="wkTime"></span></span><div>
<button type="button" aria-label="Pekan sebelumnya">‹</button>
<button type="button">Hari ini</button>
<button type="button" aria-label="Pekan berikutnya">›</button>
</div></div><ol></ol>`
const skin=document.createElement('style')
skin.textContent=`
section.hqWeek{display:block;color:#103f34;background:linear-gradient(110deg,#f1fbf6,#e0f4ec);border:1px solid #cee7dc;border-radius:15px;margin:14px 0 10px;padding:8px 14px;box-shadow:0 4px 16px #05493406}
.wkHead,.wkHead div{display:flex;align-items:center;justify-content:space-between;gap:5px}
.wkHead b{font-size:17px;letter-spacing:-.4px}
.wkHead div{flex-shrink:0}
.wkHead button{display:grid;place-items:center;background:#ffffffb8;border:1px solid #cee7dc;border-radius:11px;min-width:32px;height:30px;padding:0 7px;color:#075542;font:22px/1 system-ui;touch-action:manipulation}
.wkHead button:nth-child(2){font:600 12px system-ui}
.wkHead button:hover{background:white}
.hqWeek ol{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));margin:5px 0 0;padding:0;list-style:none}
.hqWeek li{display:grid;justify-items:center;gap:1px;width:96%;max-width:48px;justify-self:center;padding:4px 0;border-radius:11px;font-size:12px;line-height:15px;color:#48695e;font-weight:500}
.hqWeek time{font-size:17px;font-weight:650;line-height:1.2;color:#103f34;font-variant-numeric:tabular-nums}
.hqWeek li[aria-current]{background:#08654c;color:white;box-shadow:0 3px 7px #00543820}
.hqWeek li[aria-current] time{color:white}
.wkClock{white-space:nowrap;display:flex;align-items:center;gap:5px;margin-right:auto;margin-left:7px;border-left:1px solid #b2d6c9;padding-left:12px;font:600 10px system-ui;color:#426b60;white-space:nowrap}
#wkTime{font:700 16px system-ui;font-variant-numeric:tabular-nums;color:#076149}
@media(max-width:540px){.wkHead b{font-size:14px}.wkClock{margin-left:0;padding-left:6px;gap:3px}#wkTime{font-size:14px}.wkHead button{min-width:30px;height:32px}}
@media(max-width:460px){.wkHead{display:grid;grid-template-columns:1fr auto;gap:0}.wkHead div{grid-column:2;grid-row:1/3}.wkClock{border:0;padding:0}#wkTime{font-size:13px}}
@media(max-width:520px){section.hqWeek{padding:7px 6px;border-radius:16px}.wkHead{padding-left:4px}.wkHead div{gap:3px}.wkHead button{min-width:32px;padding:0 5px}.hqWeek li{font-size:12px;border-radius:12px;padding:4px 0}.hqWeek time{font-size:16px}}
`
document.head.append(skin)
const labels=['Sen','Sel','Rab','Kam','Jum','Sab','Ahd']
const months='Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember'.split(' ')
const oneDay=86400000
function weekDates(iso,offset){
 const a=new Date(iso+'T00:00:00Z')
 const start=a.getTime()+(offset*7-(a.getUTCDay()+6)%7)*oneDay
 return labels.map((_,i)=>new Date(start+i*oneDay))
}
function heading(dates){
 const a=dates[0],b=dates[6],x=a.getUTCFullYear(),y=b.getUTCFullYear()
 const m=months[a.getUTCMonth()],n=months[b.getUTCMonth()]
 if(m===n)return m+' '+x
 return m.slice(0,3)+(x!==y?' '+x:'')+' – '+n.slice(0,3)+' '+y
}
let offset=0,timer
function drawWeek(){
 const dates=weekDates(now,offset)
 calendar.querySelector('b').textContent=heading(dates)
 const list=calendar.querySelector('ol')
 list.replaceChildren()
 dates.forEach((dt,i)=>{
  const iso=dt.toISOString().slice(0,10)
  const cell=document.createElement('li'),num=document.createElement('time')
  cell.textContent=labels[i];num.dateTime=iso;num.textContent=dt.getUTCDate()
  cell.title=num.textContent+' '+months[dt.getUTCMonth()]+' '+dt.getUTCFullYear()
  if(iso===now)cell.setAttribute('aria-current','date')
  cell.append(num);list.append(cell)
 })
}
calendar.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
 offset=i===1?0:offset+i-1
 drawWeek()
})
const wib=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',hourCycle:'h12'})
function clock(){
 clearTimeout(timer)
 const current=date()
 if(current!==now){now=day.max=day.value=current;offset=0;drawWeek();window.dispatchEvent(new Event("haqqiday"))}
 el('wkTime').textContent=wib.format(new Date()).replace(/\s+/g,' ')
 if(!document.hidden)timer=setTimeout(clock,60000-Date.now()%60000+30)
}
drawWeek();clock()
document.addEventListener('visibilitychange',clock)
window.addEventListener('pageshow',clock)
// Nama, rute dan ikon selalu memakai urutan dasar yang sama.
const entries=[
 ['tasbih','Tasbih Digital','M12 5a8 8 0 1 0 .1 0 M12 5V1 M9 1h6 M12 9v4l3 2'],
 ['ngaji','Catatan Ngaji','M12 6Q6 3 2 5v14q5-2 10 1 5-3 10-1V5q-4-2-10 1v14'],
 ['ibadah','Checklist Ibadah','M8 4H4v17h16V4h-4 M8 2h8v5H8z M8 13l3 3 5-6'],
 ['keuangan','Keuangan','M21 8H3V5l15-3v6 M3 8v13h18V8 M21 12h-6v5h6'],
 ['kegiatan','Catatan Kegiatan Harian','M3 5h18v16H3z M3 10h18 M8 2v5 M16 2v5 M7 15h5'],
 ['checklist','Checklist Kegiatan','M2 6l2 2 4-5 M11 6h10 M2 16l2 2 4-5 M11 16h10'],
 ['ide','Ide','M14 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-9 M10 14l1-4 8-8 3 3-8 8z M17 4l3 3 M7 17h9'],
 ['motor','Perawatan Motor','M9 16a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M22 16a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0 M5.5 16 10 9h5l-4 7H5.5 M18.5 16 14 5h-3 M10 9H5'],
 ['target','Target','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0 M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0'],
 ['jurnal','Jurnal','M6 3h14v18H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2M8 3v18M11 8h6m-6 4h4'],
 ['agenda','Agenda','M6 3h12M6 21h12M8 3v4l4 5-4 5v4M16 3v4l-4 5 4 5v4'],
 ['kalender','Kalender','M3 5h18v16H3zM3 10h18M8 3v4m8-4v4M7 14h1m3 0h1m3 0h1M7 17h1m3 0h1'],
 ['pencapaian','Pencapaian','M6 3h12v6a6 6 0 0 1-12 0zM6 5H2v2a5 5 0 0 0 5 5M18 5h4v2a5 5 0 0 1-5 5M12 15v5M7 21h10'],
 ['pengaturan','Pengaturan','M3 6h7m4 0h7M3 18h11m4 0h3M3 12h3m4 0h11M10 4h4v4h-4zM6 10h4v4H6zM14 16h4v4h-4z']
]
const pages=entries.map(([key])=>key)
const names=entries.map(([,name])=>name)
const icons=entries.map(([,,path])=>path)
function btn(parent,text,fn){let b=document.createElement('button');b.textContent=text;b.onclick=fn;parent.append(b);return b}
const layout=document.createElement('style')
layout.textContent='#grid{grid-template-columns:repeat(4,minmax(0,1fr))}#grid button:last-child{display:grid;grid-column:auto;justify-content:normal}#grid button{overflow-wrap:anywhere;min-width:0}@media(max-width:840px){#grid{grid-template-columns:repeat(2,minmax(0,1fr))}}'
document.head.append(layout)
names.forEach((n,i)=>btn(el('grid'),n,()=>navigate(i)).insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[i]+'"/></svg>'))
const paintBar=navigasi(names,icons,navigate,()=>{
 if(history.state?.hqPrev)history.back()
 else if(mode>=0)navigate(-1)
})
const menus=bindMenus(pages,names,[el('grid'),document.querySelector('#hqMenus div')],()=>{
 if(mode>=0){
  el('title').textContent=names[mode]
  document.title=names[mode]+' · HAQQI'
 }
})
const homeTitle=document.title
function route(){
 const key=location.hash.slice(1).toLowerCase()
 if(key==='note'){const i=pages.indexOf('ide');history.replaceState(history.state,'',address(i));return i}
 const i=pages.indexOf(key==='hutang'?'keuangan':key==='tasbihdigital'?'tasbih':key)
 if(i<0&&location.hash)history.replaceState(null,'',address(-1))
 return i
}
function address(i){
 const url=new URL(location.href)
 url.hash=pages[i]||''
 return url
}
function navigate(i){
 if(i===mode)return
 if(!window.dispatchEvent(new Event('haqqi-leave',{cancelable:true})))return
 history.pushState({hqPrev:true},'',address(i))
 show(i)
}
function followURL(){
 const i=route()
 if(i===mode)return
 const allow=window.dispatchEvent(new Event('haqqi-leave',{cancelable:true}))
 if(!allow||(document.querySelector('dialog[open]')&&!confirm('Tinggalkan formulir tanpa menyimpan?'))){
  history.pushState({hqPrev:true},'',address(mode))
  return
 }
 show(i)
}
window.addEventListener('hashchange',followURL)
function addArchive(ctx,key){
 const archive=document.createElement('button')
 archive.type='button';archive.id='archiveAction'
 archive.style.cssText='margin:12px 0;font-size:13px'
 archive.textContent='Arsip Excel'
 archive.onclick=async()=>{
  if(!window.dispatchEvent(new Event('haqqi-leave',{cancelable:true})))return
  archive.disabled=true
  try{
   const m=await import('./arsip.js')
   if(ctx.active())m.openArchive({...ctx,F},key,pages.map((key,n)=>({key,title:names[n]})))
  }catch(e){alert('Gagal membuka arsip. '+e.message)}
  finally{archive.disabled=false}
 }
 if(key==='tasbih')ctx.archiveButton=archive
 else el('panel').append(archive)
}
function show(i){
 el('archiveAction')?.remove()
 el('archiveDialog')?.close()
 paintBar(i,history.state?.hqPrev)
 document.title=i<0?homeTitle:names[i]+' · HAQQI'
 window.scrollTo(0,0)
 const token=++version
 stop?.()
 stop=null
 mode=i
 el('panel').hidden=i<0
 el('home').hidden=i>=0
 el('list').replaceChildren()
 el('title').textContent=names[i]||''
 day.hidden=el('add').hidden=true
 if(i<0||!user)return msg(user?'':'Masuk dengan Google untuk mengakses data pribadi.')
 const key=pages[i]
 msg('Memuat '+names[i]+'…')
 Promise.all([import('./'+key+'.js'),historyMenus.has(key)&&!attachHistory?import('./riwayat.js'):null]).then(([m,historyModule])=>{
  if(token!==version)return
  const ctx={menuDefaults:menus.defaults,openDebt:location.hash.toLowerCase()==='#hutang',
   el,msg,day,user,db,F,date,now,active:()=>token===version}
  msg('')
  m.setup?.(ctx)
  addArchive(ctx,key)
  if(historyModule)attachHistory??=historyModule.historySession()
  const detach=attachHistory?.(ctx,key)
  let cleanup
  stop=()=>{detach?.();cleanup?.()}
  if(['tasbih','ngaji','ibadah','checklist','kegiatan','jurnal','target','ide'].includes(key)){
   let input,preferences,display
   const update=()=>{if(input&&preferences&&display&&ctx.active())display(key,input,preferences,date())}
   ctx.xp=(node,data,d,partial)=>{input={node,data,d,partial};update()}
   const pref=F.collection(db,'users',user.uid,'preferensi')
   const unsubscribe=F.hasCollection?.(pref)?F.onSnapshot(pref,s=>{
    preferences=s.docs.find(x=>x.id==='utama')?.data()||{}
    update()
   }):null
   stop=()=>{unsubscribe?.();detach?.();cleanup?.()}
   import('./xp.js').then(m=>{display=m.display;update()}).catch(e=>console.warn('XP tidak tersedia',e))
  }
  cleanup=m.render(ctx)
 }).catch(e=>{
  if(token!==version)return
  stop?.()
  stop=null
  el('archiveAction')?.remove()
  msg('Gagal membuka '+names[i]+'. Periksa koneksi atau muat ulang HAQQI.')
  console.error('HAQQI · '+key,e)
 })
}
function ready(u,fire,store){
 stopMenus?.()
 offAdvice?.()
 live?.clear()
 attachHistory=null
 live=session(fire)
 user=u
 el('accountLabel').textContent=u?'Masuk sebagai '+(u.email||u.displayName||'pengguna'):''
 F=live.api
 db=store
 stopMenus=menus.listen(u,F,db,window.finishStart)
 offAdvice=nasihat(el,u,F,db)
 show(route())
}
el('back').onclick=()=>navigate(-1)
show(route())
login.onclick=()=>msg('Firebase sedang dimuat. Coba lagi sebentar.')
import('./firebase.js').then(m=>m.connect({el,msg:s=>{window.finishStart?.();msg(s)},login,ready}))
 .catch(()=>{window.finishStart?.();msg('Firebase gagal dimuat. Periksa koneksi lalu muat ulang HAQQI.')})
