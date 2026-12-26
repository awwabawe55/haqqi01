// Minimal OOXML, inline text, ZIP stored entries.
const encode=s=>new TextEncoder().encode(s)
function zip(files){
 const chunks=[],directory=[]
 let pos=0,length=0
 const u16=n=>[n&255,n>>>8&255],u32=n=>[...u16(n),...u16(n>>>16)]
 for(const [path,str] of Object.entries(files)){
  const name=encode(path),b=encode(str)
  let crc=-1
  for(const x of b){crc^=x;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)}
  const meta=[...u16(20),0,0,0,0,0,0,33,0,...u32(~crc),...u32(b.length),...u32(b.length),...u16(name.length),0,0]
  const header=new Uint8Array([80,75,3,4,...meta,...name])
  const dir=new Uint8Array([80,75,1,2,20,0,...meta,...Array(10).fill(0),...u32(pos),...name])
  chunks.push(header,b);directory.push(dir);pos+=header.length+b.length;length+=dir.length
 }
 const n=directory.length
 return new Blob([...chunks,...directory,new Uint8Array([80,75,5,6,0,0,0,0,...u16(n),...u16(n),...u32(length),...u32(pos),0,0])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}
const esc=s=>String(s??'').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function workbook(sheets){
 const base='http://schemas.openxmlformats.org/',ns=base+'spreadsheetml/2006/main',rel=base+'officeDocument/2006/relationships'
 const pack=base+'package/2006/',type='application/vnd.openxmlformats-officedocument.spreadsheetml.'
 const links=s=>'<Relationships xmlns="'+pack+'relationships">'+s+'</Relationships>'
 const tag=(i,k,t)=>'<Relationship Id="rId'+i+'" Type="'+rel+'/'+k+'" Target="'+t+'"/>'
 const f={'_rels/.rels':links(tag(1,'officeDocument','xl/workbook.xml'))}
 let names='',targets='',types='',i=0
 for(const [label,rows] of Object.entries(sheets)){
  const path='worksheets/sheet'+(++i)+'.xml'
  names+='<sheet name="'+label+'" sheetId="'+i+'" r:id="rId'+i+'"/>'
  targets+=tag(i,'worksheet',path)
  types+='<Override PartName="/xl/'+path+'" ContentType="'+type+'worksheet+xml"/>'
  const body=rows.map(r=>'<row>'+r.map(v=>typeof v==='number'?'<c><v>'+v+'</v></c>':'<c t="inlineStr"><is><t xml:space="preserve">'+esc(v)+'</t></is></c>').join('')+'</row>').join('')
  f['xl/'+path]='<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" state="frozen" topLeftCell="A2" activePane="bottomLeft"/></sheetView></sheetViews><sheetFormatPr defaultColWidth="21" defaultRowHeight="17"/><sheetData>'+body+'</sheetData></worksheet>'
 }
 f['xl/workbook.xml']='<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+names+'</sheets></workbook>'
 f['xl/_rels/workbook.xml.rels']=links(targets)
 f['[Content_Types].xml']='<Types xmlns="'+pack+'content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+type+'sheet.main+xml"/>'+types+'</Types>'
 return zip(f)
}
export function download(sheets,year){
 const a=document.createElement('a');a.href=URL.createObjectURL(workbook(sheets));a.download='HAQQI-'+year+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
