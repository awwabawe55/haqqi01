export function render({el,msg,day,user,db,F,date,now,active}){
msg('Memuat rekap…')
const uid=user.uid,d=day.value
return F.onSnapshot(F.collection(db,'users',uid,'tasbih'),snap=>{
if(!active()||day.value!==d)return
msg(snap.empty?'Tambahkan dzikir pertama Anda.':'Ketuk angka untuk menambah. Pilih tanggal untuk mengedit rekap.')
el('list').replaceChildren()
snap.forEach(doc=>{
let a=document.createElement('article'),r=document.createElement('div'),v=doc.data(),n=v[d]||0
a.textContent=v.nama;r.className='row';a.append(r);el('list').append(a)
function edit(delta){
if(d===now&&date()!==now){msg("Hari sudah berganti. Pilih tanggal kembali.");return}
let x=delta===0?prompt('Jumlah pada '+d,n):null
if(delta===0&&x===null)return
if(delta===0&&!/^\d{1,12}$/.test(x))return msg('Masukkan angka bulat positif atau nol.')
F.runTransaction(db,async t=>{let s=await t.get(doc.ref);t.update(doc.ref,{[d]:delta?Math.max(0,(s.data()[d]||0)+delta):Number(x)})}).catch(()=>msg('Gagal menyimpan. Periksa koneksi dan izin Firestore.'))
}
btn(r,'−',()=>edit(-1));btn(r,n,()=>edit(1)).className='num';btn(r,'+',()=>edit(1))
btn(a,'Edit angka',()=>edit(0));btn(a,'Layar penuh',()=>document.fullscreenElement?document.exitFullscreen():a.requestFullscreen?.())
})
},()=>msg('Tidak bisa membaca rekap. Periksa aturan Firestore.'))
}

export function setup({el,user,F,db,msg}){el('add').onclick=async()=>{let nama=prompt('Nama dzikir')?.trim();if(nama&&user)try{await F.addDoc(F.collection(db,'users',user.uid,'tasbih'),{nama})}catch{msg('Gagal menyimpan dzikir.')}}
}
