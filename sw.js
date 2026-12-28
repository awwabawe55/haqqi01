// Hanya aset statis HAQQI dengan nomor versi. HTML dan Firebase tetap online.
const base=self.registration.scope
const prefix='haqqi-assets:'+base
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||!req.url.startsWith(base))return
 const path=req.url.slice(base.length)
 if(req.mode==='navigate'&&/^(index\.html)?(\?|$)/.test(path)){
  event.respondWith(fetch(req,{cache:'no-cache'}).catch(()=>new Response(
   '<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>HAQQI</title><body style="font:16px system-ui;color:#064c3b;padding:8%"><h2>HAQQI</h2><p>Periksa koneksi internet untuk membuka HAQQI.</p><a href="">Coba lagi</a></body></html>',
   {status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})))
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
 const res=await fetch(req)
 const type=res.headers.get('content-type')||''
 if(cache&&res.status===200&&!res.redirected&&(ext==='css'?/text\/css/i:/javascript/i).test(type)){
  try{await cache.put(key,res.clone())}catch{}
 }
 return res
}
