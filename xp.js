export const points={note:5,noteDone:15,tasbihHalf:5,ngajiHalf:10,target1:10,target2:15,target3:20,tasbih:10,ngaji:20,khatam:100,ibadah:15,ibadahFull:30,kegiatan:10,kegiatanFull:20,checklist:5,checklistFull:10,jurnal:5,target:50,b3:20,b7:50,b14:100,b30:250,b100:1000}
export const threshold=(p,k)=>p.xpThresholds?.[k]??50
export const stages=p=>p.xpStages||[25,50,75]
export const tierKeys=k=>['tasbih','ngaji'].includes(k)?[k+'Half',k]:[k,k+'Full']
export function ratioXP(k,n,total,p,rates){
 const [mid,full]=tierKeys(k)
 return !total||n<=0?0:n>=total?rates[full]:n*100>=total*threshold(p,k)?rates[mid]:0
}
export function targetXP(rows,p,rates){
 let sum=0
 for(const x of rows)if(x.goal>0){
  if(x.done>=x.goal)sum+=rates.target
  stages(p).forEach((percent,i)=>{if(x.done*100>=percent*x.goal)sum+=rates['target'+(i+1)]})
 }
 return sum
}
// Nilai aktivitas saja. Bonus lintas menu dan potongan ada di Pencapaian.
export function earned(k,data,d,p){
 const r={...points,...p.xpRates}
 const ratio=(n,total)=>ratioXP(k,n,total,p,r)
 switch(k){
  case 'target':return targetXP(data,p,r)
  case 'tasbih':{
   let n=0,total=0
   for(const doc of data){
    const x=doc.data()
    if(+x.target>0&&+x[d]>0&&(!total||x[d]/x.target>n/total)){n=+x[d];total=+x.target}
   }
   return ratio(n,total)
  }
  case 'ngaji':return data?ratio(data.pages,p.target||20)+data.khatam*r.khatam:0
  case 'jurnal':{
   const x=data.find(x=>x.id===d)
   return x?.note?.trim()||x?.answers?.some(q=>String(q.answer??'').trim())?r.jurnal:0
  }
  case 'kegiatan':{
   let n=0,total=0
   for(const x of data)if(x.date===d){total++;if(x.status==='Selesai')n++}
   return ratio(n,total)
  }
  case 'ibadah':case 'checklist':return ratio(data.filter(x=>x.done).length,data.length)
  case 'note':{
   let logged=false,done=0
   for(const x of data)if(x.ideaDate&&x.ideaDate<=d&&x.ideaStage){
    if(x.ideaDate===d)logged=true
    if(x.ideaStage==='Selesai'&&(x.ideaDoneDate||x.ideaDate)===d)done++
   }
   return (logged?r.note:0)+done*r.noteDone
  }
 }
}
export function display(key,{node,data,d,partial},p,today){
 const k=key==='ide'?'note':key
 d=d||today
 const label=k==='target'?'XP semua target':d===today?'XP hari ini':'XP '+d.split('-').reverse().join('/')
 node.classList.add('menuXP')
 node.style.cssText='display:block;font-weight:600;font-size:13px;margin:3px 0 7px'
 node.textContent=p.xpOff?.includes(k)?'XP nonaktif':k!=='target'&&d>today?'XP dihitung saat tanggal ini tiba':label+' · '+earned(k,data,d,p).toLocaleString('id-ID')+' XP'+(partial?' · dari ide yang dimuat':'')
}
