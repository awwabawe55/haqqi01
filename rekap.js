import {add,table,btn} from './inti.js'
import {months,download} from './planner.js'

export function annual(root,state,year,title,columns,read){
 const panel=add(root,'details','','hbox')
 add(panel,'summary','Rekap tahunan · '+year)
 let built=false
 function show(){
  if(built)return
  const rows=months.map((name,i)=>[name,...read(year+'-'+String(i+1).padStart(2,'0'))])
  const total=['Total',...columns.map((_,i)=>rows.reduce((n,r)=>n+r[i+1],0))]
  const heads=['Bulan',...columns]
  table(panel,heads,[...rows,total])
  btn(panel,'Unduh rekap Excel',()=>download({Rekap:[heads,...rows,total]},'Rekap-'+title+'-'+year))
  built=true
 }
 panel.ontoggle=()=>{
  if(panel.isConnected===false)return
  if(state.onYear&&!!state.yearOpen!==panel.open){state.yearOpen=panel.open;state.onYear();return}
  state.yearOpen=panel.open
  if(panel.open)show()
 }
 if(state.yearOpen){panel.open=true;show()}
 return panel
}
