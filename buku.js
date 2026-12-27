import {add,btn,row,box,form,id} from './inti.js'
export const mainPref=data=>data.preferensi.find(x=>x.id==='utama')||{}
export function books(p){
 const list={pribadi:{name:'Pribadi'},usaha:{name:'Usaha'},...p.bukuKeuangan}
 return Object.entries(list).map(([key,x])=>({key,name:x.name,hidden:!!x.hidden}))
}
export const settings=(p,key)=>key==='pribadi'?p:(p.setelanBuku?.[key]||{})
export const wrap=(key,v)=>key==='pribadi'?v:{setelanBuku:{[key]:v}}
export function scope(data,key){
 const match=x=>(x.book||'pribadi')===key
 const keuangan=[]
 for(const x of data.keuangan){
  if(x.kind!=='Transfer antar buku'){if(match(x))keuangan.push(x);continue}
  if(x.book!==key&&x.toBook!==key)continue
  const incoming=x.toBook===key
  keuangan.push({...x,original:x,sign:incoming?1:-1,wallet:incoming?x.toWallet:x.wallet})
 }
 return {...data,bookPrefs:mainPref(data),keuangan,hutang:data.hutang.filter(match),
  preferensi:[{...settings(mainPref(data),key),id:'utama'}]}
}
export function bookPicker(ctx,root,data,state,redraw,ref){
 const list=books(mainPref(data)),active=list.filter(x=>!x.hidden)
 const storage='haqqi-book-'+ctx.user.uid
 let initial
 try{initial=localStorage.getItem(storage)}catch{}
 const current=active.find(x=>x.key===(state.book||initial))||active[0]
 function select(key){
  state.book=key
  state.q=state.c=state.w=state.flow=''
  state.filters=state.archive=state.showHidden=false
  try{localStorage.setItem(storage,key)}catch{}
 }
 if(state.book!==current.key)select(current.key)
 state.bookName=current.name
 const top=row(root),picker=add(top,'select')
 picker.style.cssText='flex:1;min-width:130px;max-width:100%;font:600 15px system-ui;padding:10px;border-radius:12px;color:#075441;background:#e6f6ee;border:1px solid #b9dfcd'
 picker.setAttribute('aria-label','Buku keuangan')
 for(const x of active)add(picker,'option','Buku · '+x.name).value=x.key
 picker.value=current.key
 picker.onchange=()=>{select(picker.value);redraw()}
 if(!ref)return current
 btn(top,'Kelola buku',()=>{state.manageBooks=!state.manageBooks;redraw()})
 if(state.manageBooks){
  const b=box(root,'Buku keuangan')
  function change(x,patch){
   const key=x?.key||id(),doc=ref('preferensi','utama')
   return ctx.F.runTransaction(ctx.db,async t=>{
    const now=books((await t.get(doc)).data()||{}),old=now.find(a=>a.key===key)
    if(x&&(!old||old.name!==x.name||old.hidden!==x.hidden))throw Error('Buku berubah. Coba lagi.')
    const name=patch.name??old.name
    if(!name.trim()||name.length>35)throw Error('Gunakan 1 sampai 35 karakter.')
    if(now.some(a=>a.key!==key&&a.name.toLowerCase()===name.toLowerCase()))throw Error('Nama sudah ada. Periksa juga buku yang diarsipkan.')
    if(patch.hidden&&now.filter(a=>!a.hidden).length<=1)throw Error('Sisakan satu buku aktif.')
    t.set(doc,{bukuKeuangan:{[key]:{name,hidden:patch.hidden??old?.hidden??false}}},{merge:true})
   }).then(()=>{if(!x&&ctx.active()){select(key);state.manageBooks=false;redraw()}})
  }
  const edit=x=>form(x?'Ubah nama buku':'Tambah buku',[['name','Nama buku','text',x?.name||'']],v=>change(x,v))
  btn(b,'＋ Tambah buku',()=>edit(),'primary')
  for(const x of list){
   const r=row(b)
   add(r,'b',x.name+(x.hidden?' (arsip)':'')).style.flex='1 1 100px'
   btn(r,'Edit',()=>edit(x))
   btn(r,x.hidden?'Pulihkan':'Hapus',()=>{
    if(!x.hidden&&!confirm('Hapus “'+x.name+'” dari daftar aktif? Data tetap di arsip dan bisa dipulihkan.'))return
    change(x,{hidden:!x.hidden}).catch(e=>alert(e.message))
   },x.hidden?'':'danger')
  }
 }
 return current
}
