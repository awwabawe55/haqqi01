// HTML mengutamakan jaringan. Cache publik tidak menyimpan permintaan data Firebase.
const base=self.registration.scope
const prefix='haqqi-assets:'+base
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()))
self.addEventListener('message',e=>{if(e.data==='hybridReady')e.ports[0]?.postMessage(true);if(e.data==='activateHybrid')e.waitUntil(self.skipWaiting())})
async function cached(key){
 try{
  const names=(await caches.keys()).filter(n=>n.startsWith(prefix)&&/^\d+\.\d+\.\d+$/.test(n.slice(prefix.length)))
  names.sort((a,b)=>b.localeCompare(a,'en',{numeric:true}))
  for(const name of names){
   const hit=await caches.match(key,{cacheName:name})
   if(hit)return hit
  }
 }catch{}
}
async function navigation(req){
 try{
  const res=await fetch(req,{cache:'no-cache'})
  if(res.status<500)return res
  return await cached(base+'index.html')||res
 }catch{
  return await cached(base+'index.html')||new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><h2>HAQQI</h2><p>Akses offline belum siap. Hubungkan internet dan buka Pengaturan.</p><a href="">Coba lagi</a>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})
 }
}
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET')return
 if(/^https:\/\/www\.gstatic\.com\/firebasejs\/11\.10\.0\/firebase-(app|auth|firestore)\.js$/.test(req.url)){
  event.respondWith(cached(req.url).then(hit=>hit||fetch(req)))
  return
 }
 if(!req.url.startsWith(base))return
 const path=req.url.slice(base.length)
 if(req.mode==='navigate'&&/^(index\.html)?([?#]|$)/.test(path)){
  event.respondWith(navigation(req))
  return
 }
 const m=/^[a-z0-9_-]+\.(js|css)\?v=(\d+\.\d+\.\d+)(&fresh=\d{13})?$/.exec(path)
 if(!m||req.cache==='no-store'||req.headers.has('range'))return
 event.respondWith(asset(req,m))
})
async function asset(req,[,ext,version,fresh]){
 const key=req.url.split('&fresh=')[0]
 let cache
 try{
  cache=await caches.open(prefix+version)
  if(!fresh&&req.cache!=='reload'){
   const hit=await cache.match(key)
   if(hit)return hit
  }
 }catch{}
 let res
 try{res=await fetch(req)}catch(err){
  const copy=await cache?.match(key)
  if(copy)return copy
  throw err
 }
 const type=res.headers.get('content-type')||''
 if(cache&&res.status===200&&!res.redirected&&(ext==='css'?/text\/css/i:/javascript/i).test(type)){
  try{await cache.put(key,res.clone())}catch{}
 }
 return res
}
