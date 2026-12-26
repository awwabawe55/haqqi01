export function add(p,tag,text='',cls=''){
 const e=document.createElement(tag);e.className=cls;e.textContent=text;p.append(e);return e
}
export function btn(p,label,fn,cls=''){
 const b=add(p,'button',label,cls);b.type='button';b.onclick=fn;return b
}
export const row=p=>add(p,'div','','hrow')
export function box(p,title){
 const b=add(p,'div','','hbox');if(title)add(b,'h3',title);return b
}
export function metrics(p,items){
 const block=add(p,'div','','metrics')
 for(const [name,val] of items){const b=add(block,'div');add(b,'small',name);add(b,'b',val)}
}
export function table(p,heads,rows){
 const t=add(add(p,'div','','hscroll'),'table')
 const h=add(t,'tr');heads.forEach(v=>add(h,'th',v))
 for(const r of rows){const tr=add(t,'tr');r.forEach(v=>add(tr,'td',v))}
}
export function form(title,fields,submit){
 const dlg=add(document.body,'dialog','','hdialog'),f=add(dlg,'form'),inputs={}
 add(f,'h2',title)
 for(const [key,name,type='text',val='',min,max] of fields){
  const lab=add(f,'label',name.replace(/^\?/,'')),choices=Array.isArray(type)
  const i=inputs[key]=add(lab,choices?'select':type==='textarea'?'textarea':'input')
  if(choices)type.forEach(v=>add(i,'option',v).value=v)
  else if(type!=='textarea')i.type=type
  i.value=val;i.required=!name.startsWith('?')
  if(min!=null)i.min=min
  if(max!=null)i.max=max
  if(type==='number'){i.inputMode='numeric';i.step=1;if(max==null)i.max=999999999999}
  if(type==='text'||type==='textarea')i.maxLength=type==='text'?150:5000
 }
 const error=add(f,'p','','danger'),actions=row(f)
 btn(actions,'Batal',()=>dlg.close())
 const save=add(actions,'button','Simpan','primary');save.type='submit'
 f.onsubmit=async e=>{
  e.preventDefault();const obj={}
  for(const [k,v] of Object.entries(inputs)){
   if(v.required&&!v.value.trim()){error.textContent='Lengkapi isian wajib.';return}
   obj[k]=v.type==='number'?Number(v.value):v.value.trim()
  }
  save.disabled=true;error.textContent='Menyimpan…'
  try{await submit(obj);dlg.close()}catch(err){error.textContent=err.message;save.disabled=false}
 }
 dlg.onclose=()=>dlg.remove();dlg.showModal()
}
export const id=()=>crypto.randomUUID()
export const rp=n=>'Rp'+n.toLocaleString('id-ID')
export const sum=(a,fn)=>a.reduce((s,x)=>s+fn(x),0)
export const fmt=d=>new Date(d+'T12:00Z').toLocaleDateString('id-ID',{weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Jakarta'})
export function csv(p,file,rows){
 btn(p,'Unduh CSV',()=>{
  const text=rows.map(r=>r.map(v=>'"'+String(v??'').replace(/^\s*[=+@-]/,m=>typeof v==='number'?m:"'"+m).replaceAll('"','""')+'"').join(',')).join('\r\n')
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+text],{type:'text/csv;charset=utf-8'}));a.download='HAQQI-'+file+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 })
}
export function pick(p,type,value,fn,max){
 const i=add(p,'input');i.type=type;i.value=value;i.setAttribute('aria-label','Pilih periode')
 if(max)i.max=max
 i.onchange=()=>{if(i.value&&i.validity.valid)fn(i.value);else i.value=value}
 return i
}
export function mount(ctx,keys,draw){
 const {F,db,user,el,msg,date,active}=ctx
 const data={},root=el('list'),state={date:date(),month:date().slice(0,7),year:date().slice(0,4)}
 const col=k=>F.collection(db,'users',user.uid,k)
 const ref=(k,key)=>F.doc(col(k),key)
 const save=(k,key,v,merge=false)=>F.setDoc(ref(k,key),v,{merge})
 const remove=(k,key)=>F.deleteDoc(ref(k,key))
 const safe=fn=>Promise.resolve().then(fn).catch(e=>alert('Gagal menyimpan. '+e.message))
 const del=(p,k,key,label='Hapus data ini?')=>btn(p,'Hapus',()=>{if(confirm(label))safe(()=>remove(k,key))},'danger')
 function redraw(){
  if(!active()||keys.some(k=>!data[k]))return
  root.replaceChildren()
  draw({root,data,state,redraw,save,remove,del,safe,ref,ctx})
 }
 msg('Memuat data…')
 const stops=keys.map(k=>F.onSnapshot(col(k),s=>{
  if(!active())return
  data[k]=s.docs.map(d=>({...d.data(),id:d.id}))
  if(keys.every(k=>data[k])){msg('');redraw()}
 },e=>{if(active())msg('Gagal membaca '+k+' · '+e.message)}))
 const reset=()=>{state.date=date();state.month=state.date.slice(0,7);state.year=state.date.slice(0,4);redraw()}
 window.addEventListener('haqqiday',reset)
 return ()=>{stops.forEach(fn=>fn());window.removeEventListener('haqqiday',reset);document.querySelector('.hdialog')?.close()}
}
