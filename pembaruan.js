const version=document.querySelector('meta[name="haqqi-version"]').content
const banner=document.getElementById('updateHaqqi')
let checked=0,job,latest='',message=''
function status(text){
 message=text
 const label=document.getElementById('updateStatus')
 if(label)label.textContent=text
}
function newer(v){
 const old=version.split('.').map(Number),next=v.split('.').map(Number)
 for(let i=0;i<Math.max(old.length,next.length);i++){
  const diff=(next[i]||0)-(old[i]||0)
  if(diff)return diff>0
 }
 return false
}
function check(){
 if(job)return job
 checked=Date.now()
 status('Memeriksa versi…')
 const ctrl=new AbortController()
 const timer=setTimeout(()=>ctrl.abort(),10000)
 job=fetch('./index.html?check='+checked,{cache:'no-store',signal:ctrl.signal})
 .then(async response=>{
  if(!response.ok)throw Error()
  const v=(await response.text()).match(/<meta name="haqqi-version" content="(\d+(?:\.\d+)+)">/)?.[1]
  if(!v)throw Error()
  latest=v
  banner.hidden=!newer(v)
  banner.textContent='Perbarui ke HAQQI '+v
  status(newer(v)?'Versi '+v+' tersedia. Tekan Muat ulang aplikasi.':v===version?'Versi sudah terbaru.':'Pembaruan masih diproses.')
  return true
 }).catch(()=>{status('Gagal memeriksa versi. Periksa koneksi lalu coba lagi.');return false})
 .finally(()=>{clearTimeout(timer);job=null})
 return job
}
let busy=false
async function refresh(){
 if(busy)return
 busy=true
 try{
  if(!await check()||(!newer(latest)&&latest!==version))return
  if(banner.hidden&&document.getElementById('home').hidden===false)return
  if(document.getElementById('home').hidden&&!document.getElementById('updateStatus'))return
  if(window.haqqiPending?.()||document.querySelector('dialog[open]')||document.getElementById('sync').textContent){
   alert('Selesaikan pengisian dan tunggu sinkronisasi selesai.');return
  }
  if(!confirm('Sudah selesai menyimpan perubahan? HAQQI akan mengambil ulang file aplikasi.'))return
  const url=new URL(location.href)
  url.searchParams.set('v',latest)
  url.searchParams.set('fresh',Date.now())
  location.replace(url)
 }finally{busy=false}
}
banner.onclick=refresh
export function updatePanel(box){
 const p=document.createElement('p')
 p.textContent='Versi terpasang · '+version
 const label=document.createElement('p')
 label.id='updateStatus';label.setAttribute('role','status');label.textContent=message
 box.append(p,label)
 for(const [text,fn] of [['Cek pembaruan',check],['Muat ulang aplikasi',refresh]]){
  const b=document.createElement('button')
  b.textContent=text;b.onclick=fn;b.style.margin='4px';box.append(b)
 }
 const tip=document.createElement('p')
 tip.textContent='Muat ulang mengambil file HAQQI tanpa memakai cache lama. Data dan akun tetap tersimpan.'
 box.append(tip)
}
function automatic(){
 if(navigator.onLine&&!document.hidden&&Date.now()-checked>=3600000)check()
}
document.addEventListener('visibilitychange',automatic)
window.addEventListener('pageshow',automatic)
window.addEventListener('online',automatic)
setInterval(automatic,3600000)
automatic()
