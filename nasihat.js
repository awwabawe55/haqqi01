export function nasihat(el,user,F,db){
 const box=el('pesan'),field=el('teksPesan'),status=el('statusPesan')
 box.hidden=true
 field.value=status.textContent=''
 if(!user)return
 const col=F.collection(db,'users',user.uid,'preferensi')
 let active=true,dirty=false,busy=false,timer,sequence=0
 function fit(){
  field.style.height='auto'
  field.style.height=field.scrollHeight+'px'
 }
 const stop=F.onSnapshot(col,s=>{
  if(!active||dirty||busy)return
  field.value=s.docs.find(x=>x.id==='utama')?.data().nasihat||''
  field.disabled=false;box.hidden=false;fit()
 },()=>{if(active){box.hidden=false;field.disabled=true;status.textContent='Nasihat gagal dimuat.'}})
 async function save(){
  clearTimeout(timer)
  if(!active||!dirty)return
  const ticket=++sequence
  const value=field.value
  busy=true;dirty=false;status.textContent='Menyimpan…'
  try{
   await F.setDoc(F.doc(col,'utama'),{nasihat:value.trim()},{merge:true})
   if(!active||ticket!==sequence)return
   busy=false
   if(dirty)return save()
   status.textContent='Tersimpan'
   timer=setTimeout(()=>status.textContent='',1800)
  }catch{
   if(active&&ticket===sequence){busy=false;dirty=true;status.textContent='Belum tersimpan. Ketuk teks lalu ketuk di luar untuk mencoba lagi.'}
  }
 }
 field.oninput=()=>{
  dirty=true;fit();clearTimeout(timer);status.textContent=''
  timer=setTimeout(save,1000)
 }
 field.onblur=save
 const leave=e=>{if(dirty||busy){save();e.preventDefault();e.returnValue=''}}
 const hide=()=>{if(document.hidden)save()}
 window.addEventListener('beforeunload',leave)
 window.addEventListener('resize',fit)
 document.addEventListener('visibilitychange',hide)
 return ()=>{
  active=false;clearTimeout(timer);stop()
  window.removeEventListener('beforeunload',leave)
  window.removeEventListener('resize',fit)
  document.removeEventListener('visibilitychange',hide)
  field.oninput=field.onblur=null;box.hidden=true;field.value=''
 }
}
