export async function connect({el,msg,login,ready}){let auth,A,user,F,db;login.onclick=async()=>{if(!auth)return msg('Firebase belum tersambung. Buka dari GitHub Pages dengan koneksi internet.');try{if(user)await A.signOut(auth);else await A.signInWithPopup(auth,new A.GoogleAuthProvider())}catch(e){msg('Login gagal · '+e.code)}}
try{
let sdk=n=>import('https://www.gstatic.com/firebasejs/11.10.0/firebase-'+n+'.js')
let core
;[core,A,F]=await Promise.all([sdk('app'),sdk('auth'),sdk('firestore')])
let app=core.initializeApp({apiKey:'AIzaSyCrrZjtiq8GogMfMUFNgdFpY506qwYkb0o',authDomain:'haqqi01.firebaseapp.com',projectId:'haqqi01',appId:'1:658031153779:web:c1cde6d5bc956db641d006'})
db=F.getFirestore(app);auth=A.getAuth(app)
A.onAuthStateChanged(auth,u=>{user=u;login.textContent=u?'Keluar':'Masuk dengan Google';ready(u,F,db)})
}catch{msg('Firebase belum tersambung. Periksa koneksi internet.')}
}
