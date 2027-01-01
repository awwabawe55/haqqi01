import {clearSummary} from './cepat.js'
// Data akun dikelola Firestore. Cache Storage hanya berisi berkas publik.
const consent='haqqi-hybrid-v1'
let connected=false,enabled=false, user=false, pending=0, preparing, ready=false, failure='', checking=false
function paint(){
 const label=document.getElementById('hybrid')
 if(!label)return
 const online=navigator.onLine&&(!user||connected)
 const info=[online?'Online':navigator.onLine?'Menunggu Firebase':'Offline']
 if(!user)info.push('Masuk saat online')
 else if(!enabled)info.push('Mode online saja')
 else {
  if(!online)info.push('Hanya data yang pernah dimuat. Rekap bisa belum lengkap.')
  if(!ready)info.push(failure||'Menyiapkan akses offline…')
 }
 if(pending||checking)info.push(online?'Menunggu konfirmasi Firebase…':'Belum terkirim ke Firebase')
 label.textContent=info.join(' · ')
 const status=document.getElementById('offlineStatus')
 if(status)status.textContent=enabled?(ready?'File siap. Buka menu dan periode yang kamu perlukan saat online untuk menyimpan datanya di perangkat ini.':failure||'Sedang menyiapkan file…'):'Aktifkan hanya di perangkat pribadi. Salinan data tetap ada di perangkat setelah keluar.'
}
function initialize(F,app){
 try{
  if(localStorage.getItem(consent)==='1'&&window.indexedDB&&window.caches&&navigator.serviceWorker){
   const db=F.initializeFirestore(app,{localCache:F.persistentLocalCache({tabManager:F.persistentMultipleTabManager()})})
   enabled=true
   return db
  }
 }catch(e){console.warn('Penyimpanan lokal tidak tersedia',e)}
 return F.getFirestore(app)
}
async function prepare(){
 const scope=new URL('./',location.href).href
 const version=document.querySelector('meta[name="haqqi-version"]').content
 const prefix='haqqi-assets:'+scope
 const cache=await caches.open(prefix+version)
 const home=scope+'index.html'
 if(!await cache.match(home)){
  if(!navigator.onLine)throw Error()
  const imports=JSON.parse(document.querySelector('script[type="importmap"]').textContent).imports
  const urls=new Set(Object.values(imports).map(path=>path.split('&fresh=')[0]))
  for(const name of ['style','responsif'])urls.add('./'+name+'.css?v='+version)
  for(const name of ['app','auth','firestore'])urls.add('https://www.gstatic.com/firebasejs/11.10.0/firebase-'+name+'.js')
  const files=[...urls]
  async function worker(){
   while(files.length){
    const path=files.shift()
    if(await cache.match(path))continue
    const res=await fetch(path)
    const type=res.headers.get('content-type')||''
    if(!res.ok||res.redirected||!(path.includes('.css?')?/text\/css/:/javascript/).test(type))throw Error()
    await cache.put(path,res)
   }
  }
  await Promise.all([worker(),worker(),worker()])
  const res=await fetch(home,{cache:'no-store'})
  if(!res.ok||!(await res.clone().text()).includes('name="haqqi-version" content="'+version+'"'))throw Error()
  await cache.put(home,res)
 }
 // Saat mengganti versi, ready bisa menunjuk ke worker lama.
 // Pertahankan cache sebelumnya sampai worker baru menguasai halaman.
 const sw=navigator.serviceWorker
 const script=new URL('sw.js?v='+version,scope).href
 const worker=await new Promise((resolve,reject)=>{
  const finish=active=>{
   clearTimeout(timer)
   sw.removeEventListener('controllerchange',check)
   if(active)resolve(active)
   else reject(Error())
  }
  const check=()=>{if(sw.controller?.scriptURL===script)finish(sw.controller)}
  const timer=setTimeout(()=>finish(null),15000)
  sw.addEventListener('controllerchange',check)
  check()
 })
 await new Promise((resolve,reject)=>{
  const channel=new MessageChannel()
  const timer=setTimeout(()=>{channel.port1.close();reject(Error())},5000)
  channel.port1.onmessage=()=>{clearTimeout(timer);channel.port1.close();resolve()}
  worker.postMessage('hybridReady',[channel.port2])
 })
 for(const name of await caches.keys()){
  const old=name.slice(prefix.length)
  if(name.startsWith(prefix)&&/^\d+\.\d+\.\d+$/.test(old)&&old.localeCompare(version,'en',{numeric:true})<0)await caches.delete(name)
 }
}
function refresh(){
 if(enabled&&user&&!ready&&!preparing){
  failure=''
  preparing=prepare().then(()=>{ready=true},()=>{failure='File offline belum siap. Muat ulang saat online.'}).finally(()=>{preparing=null;paint()})
 }
 paint()
}
function track(p){
 clearSummary()
 pending++;paint()
 const finish=()=>{pending--;paint()}
 p.then(finish,finish)
 return p
}
export function connectHybrid(sdk,app){
 const db=initialize(sdk,app)
 const F={...sdk}
 // Tumpangi langganan preferensi yang sudah ada, tanpa query tambahan.
 F.onSnapshot=(q,next,error)=>{
  if(!q.path?.endsWith('/preferensi'))return sdk.onSnapshot(q,next,error)
  let seen=false
  return sdk.onSnapshot(q,{includeMetadataChanges:true},snap=>{
   connected=!snap.metadata.fromCache
   paint()
   if(!seen||snap.docChanges().length)next(snap)
   seen=true
  },error)
 }
 for(const key of ['updateDoc','setDoc','deleteDoc','addDoc'])F[key]=(...args)=>track(sdk[key](...args))
 F.writeBatch=(...args)=>{
  const batch=sdk.writeBatch(...args),commit=batch.commit.bind(batch)
  batch.commit=()=>track(commit())
  return batch
 }
 F.runTransaction=(...args)=>navigator.onLine?track(sdk.runTransaction(...args)):Promise.reject(Error('Tindakan ini memerlukan internet.'))
 F.hybrid=enabled
 if(enabled)F.listenXP=(query,options,next,error)=>sdk.onSnapshot(query,options,next,error)
 window.haqqiPending=()=>!!(pending||checking)
 window.addEventListener('online',refresh)
 window.addEventListener('offline',paint)
 let token=0
 function account(active){
  if(!active)clearSummary()
  const current=++token
  connected=false;user=active;checking=enabled&&active
  if(checking)sdk.waitForPendingWrites(db).then(()=>{if(token===current){checking=false;paint()}},()=>{if(token===current)paint()})
  refresh()
 }
 return {db,F,account,blocked:()=>pending||checking||!navigator.onLine}
}
export function offlinePanel(parent){
 const info=document.createElement('p')
 info.id='offlineStatus';parent.append(info)
 if(!enabled){
  const button=document.createElement('button')
  button.textContent='Aktifkan offline'
  button.onclick=async()=>{
   if(!navigator.onLine||pending||checking)return alert('Tunggu internet dan sinkronisasi selesai.')
   if(!navigator.serviceWorker||!window.caches||!window.indexedDB)return alert('Penyimpanan offline tidak tersedia di browser ini.')
   if(!confirm('Perangkat pribadi? Data termasuk jurnal dan keuangan yang dibuka akan tersimpan di sini, termasuk setelah keluar. HAQQI akan dimuat ulang.'))return
   try{localStorage.setItem(consent,'1');location.reload()}catch{alert('Izinkan penyimpanan situs dahulu.')}
  }
  parent.append(button)
 }
 paint()
}
