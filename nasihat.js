export function nasihat(el,user,F,db){
 const box=el('pesan'),text=el('isiPesan'),edit=el('ubahPesan'),dlg=el('pesanForm')
 const field=el('teksPesan'),status=el('statusPesan'),ok=el('okPesan'),cancel=el('batalPesan')
 box.hidden=true
 if(!user)return
 const col=F.collection(db,'users',user.uid,'preferensi')
 let value='',active=true,busy=false
 function lock(v){busy=v;ok.disabled=cancel.disabled=field.disabled=v}
 lock(false)
 const stop=F.onSnapshot(col,s=>{
  if(!active)return
  value=s.docs.find(x=>x.id==='utama')?.data().nasihat||''
  text.textContent=value||'Tulis nasihat atau kata-kata semangat untuk dirimu.'
  edit.textContent=value?'Edit':'Tulis'
  box.hidden=false;edit.disabled=false
 },()=>{if(active){text.textContent='Nasihat belum bisa dimuat.';box.hidden=false;edit.disabled=true}})
 edit.onclick=()=>{field.value=value;status.textContent='';dlg.showModal()}
 cancel.onclick=()=>dlg.close()
 dlg.oncancel=e=>{if(busy)e.preventDefault()}
 el('simpanPesan').onsubmit=async e=>{
  e.preventDefault()
  if(busy||!active)return
  lock(true);status.textContent='Menyimpan…'
  try{
   await F.setDoc(F.doc(col,'utama'),{nasihat:field.value.trim()},{merge:true})
   if(active)dlg.close()
  }catch{if(active)status.textContent='Gagal menyimpan. Periksa koneksi dan coba lagi.'}
  finally{if(active)lock(false)}
 }
 return ()=>{active=false;stop();dlg.close();box.hidden=true;text.textContent=field.value='';edit.onclick=el('simpanPesan').onsubmit=null}
}
