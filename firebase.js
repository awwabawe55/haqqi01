import {connectHybrid} from './offline.js'
const ownerHash='0c02fc0260ad803f9c8c7b9057ed7a6db06df1d5c727e35c72e4296dc21e0353'
async function allowed(uid){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(uid))
 return Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('')===ownerHash
}

export async function connect({msg,login,ready}){
 let auth,A,F,db,hybrid,notice='',version=0
 login.onclick=async()=>{
  if(hybrid?.blocked())return msg('Perlu internet dan sinkronisasi selesai sebelum masuk atau keluar.')
  if(!auth)return msg('Firebase belum tersambung. Coba lagi sebentar.')
  try{
   notice=''
   if(auth.currentUser)await A.signOut(auth)
   else{
    const provider=new A.GoogleAuthProvider()
    provider.setCustomParameters({prompt:'select_account'})
    await A.signInWithPopup(auth,provider)
   }
  }catch(e){msg('Gagal masuk atau keluar · '+e.code)}
 }

try{
let sdk=n=>import('https://www.gstatic.com/firebasejs/11.10.0/firebase-'+n+'.js')
let core
;[core,A,F]=await Promise.all([sdk('app'),sdk('auth'),sdk('firestore')])
let app=core.initializeApp({apiKey:'AIzaSyCrrZjtiq8GogMfMUFNgdFpY506qwYkb0o',authDomain:'haqqi01.firebaseapp.com',projectId:'haqqi01',appId:'1:658031153779:web:c1cde6d5bc956db641d006'})
hybrid=connectHybrid(F,app);db=hybrid.db;F=hybrid.F;auth=A.getAuth(app)
A.onAuthStateChanged(auth,async u=>{
 const token=++version
 login.textContent='Masuk dengan Google'
 if(!u){
  login.disabled=false
  hybrid.account(false);ready(null,F,db)
  if(notice)msg(notice)
  return
 }
 login.disabled=true
 let ok=false
 try{ok=await allowed(u.uid)}
 catch{notice='Verifikasi gagal. Buka HAQQI melalui HTTPS.'}
 if(token!==version)return
 login.disabled=false
 if(ok){
  notice=''
  login.textContent='Keluar'
  hybrid.account(true);ready(u,F,db)
  return
 }
 notice=notice||'Akses ditolak. HAQQI hanya untuk akun pemilik.'
 ready(null,F,db)
 msg(notice)
 try{await A.signOut(auth)}
 catch{
  if(token===version){
   login.textContent='Keluar'
   msg('Akses ditolak. Gagal keluar otomatis. Tekan Keluar.')
  }
 }
})
}catch{msg('Firebase belum tersambung. Periksa koneksi internet.')}
}
