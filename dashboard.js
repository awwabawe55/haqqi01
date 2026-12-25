
const el=id=>document.getElementById(id),msg=s=>el('msg').textContent=s,day=el('day'),login=el('login')
const date=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Jakarta'})
let version=0;let now=date(),user,auth,A,F,db,stop,mode=-1
day.value=day.max=now
function clock(){el('today').textContent=new Date().toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Jakarta'})
if(now!==date()){if(day.value===now)day.value=date();day.max=now=date();show(mode)}}
clock();setInterval(clock,1000);document.addEventListener('visibilitychange',clock)
const names=['Tasbih Digital','Catatan Ngaji','Checklist Ibadah','Catatan Keuangan','Catatan Hutang','Kegiatan Harian','Checklist Kegiatan']
const icons=['M12 5a8 8 0 1 0 .1 0 M12 5V1 M9 1h6 M12 9v4l3 2','M12 6Q6 3 2 5v14q5-2 10 1 5-3 10-1V5q-4-2-10 1v14','M8 4H4v17h16V4h-4 M8 2h8v5H8z M8 13l3 3 5-6','M21 8H3V5l15-3v6 M3 8v13h18V8 M21 12h-6v5h6','M4 7h16l-4-4 M20 17H4l4 4','M3 5h18v16H3z M3 10h18 M8 2v5 M16 2v5 M7 15h5','M2 6l2 2 4-5 M11 6h10 M2 16l2 2 4-5 M11 16h10']
function btn(parent,text,fn){let b=document.createElement('button');b.textContent=text;b.onclick=fn;parent.append(b);return b}
names.forEach((n,i)=>btn(el('grid'),n,()=>show(i)).insertAdjacentHTML('afterbegin','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+icons[i]+'"/></svg>'))
function show(i){
const token=++version;stop?.();mode=i;el('panel').hidden=i<0;el('home').hidden=i>=0;el('list').replaceChildren();el('title').textContent=names[i]||'';day.hidden=i!==0;el('add').hidden=true
if(i!==0||!user)return msg(i>0?'Menu ini belum tersedia di versi awal.':user?'Masuk sebagai '+user.email:'Masuk untuk menggunakan Tasbih Digital.')
import('./tasbih.js').then(({render,setup})=>{
 if(token!==version)return
 const ctx={el,msg,day,user,db,F,date,now,active:()=>token===version}
 setup(ctx);el('add').hidden=false;stop=render(ctx)
}).catch(()=>msg('Periksa file tasbih.js.'))
}
day.onchange=()=>{if(!day.value||day.value>date())day.value=date();show(0)}
el('back').onclick=()=>show(-1)
login.onclick=()=>msg('Firebase sedang dimuat. Coba lagi sebentar.')
import('./firebase.js').then(m=>m.connect({el,msg,login,ready:(u,fire,store)=>{user=u;F=fire;db=store;show(mode)}})).catch(()=>msg('Periksa file firebase.js.'))
