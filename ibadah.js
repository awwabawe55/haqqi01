import {renderList} from './checklist.js'
const times=['Subuh','Dzuhur','Ashar','Maghrib','Isya']
export const defaults=times.flatMap((name,i)=>[
 name+' berjamaah','Sholat rawatib','Dzikir setelah sholat','Doaku',
 ...(i===0?['Dzikir pagi']:i===2?['Dzikir sore']:[]),'Ngaji','Murojaah','Istighfar + sholawat',
 ...(i===0?['Dhuha']:i===4?['Tahajud','Witir']:[])
].map((label,j)=>({id:'i'+i+'_'+j,name:label,group:name+' – '+times[(i+1)%5],order:i*10+j,repeat:'Harian',start:'2000-01-01'})))
export const render=ctx=>renderList(ctx,'ibadah',defaults)
