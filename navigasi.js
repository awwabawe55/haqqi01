export function navigasi(names,icons,go,back){
 const style=document.createElement('style')
 style.textContent=`
 :root{--navH:calc(48px + env(safe-area-inset-bottom,0px));--navBg:white;--navFg:#14614e;--navSoft:#e5f5ee;--navLine:#dae8e1}
 :root[data-theme=gelap]{--navBg:#142720;--navFg:#c0f5df;--navSoft:#22483b;--navLine:#35584c}
 body{padding-bottom:var(--navH)}
 html{scroll-padding-bottom:var(--navH)}
 body #list{bottom:var(--navH);max-height:none}
 #hqBar{position:fixed;inset:auto 0 0;z-index:90;height:var(--navH);background:transparent;border:0;display:flex;justify-content:center;padding-bottom:env(safe-area-inset-bottom,0px)}
 #hqBar button,#hqMenus button{color:var(--navFg);background:transparent;border:none;display:grid;place-items:center;touch-action:manipulation;transform:none}
 #hqBar button{width:min(32%,140px);padding:0}
 #hqBar button svg{width:18px;height:18px;stroke-width:2.2;stroke:var(--navFg)}
 #hqBar button:enabled:hover svg{stroke-width:2.8}
 #hqBar button:disabled{opacity:.35;cursor:default}
 #hqMenus button:hover,#hqMenus [aria-current=page]{background:var(--navSoft)}
 #hqMenus{position:fixed;inset:auto 0 0;margin:0 auto;padding:16px 12px calc(16px + env(safe-area-inset-bottom,0px));border:0;border-radius:22px 22px 0 0;width:min(100%,560px);max-width:100%;max-height:85dvh;overflow:auto;background:var(--navBg);color:var(--navFg)}
 #hqMenus::backdrop{background:#081f1966}
 #hqMenus header{margin:0 6px 10px}
 #hqMenus div{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
 #hqMenus div button{font:500 12px/1.3 system-ui;align-content:center;gap:7px;padding:9px 2px;min-height:78px;overflow-wrap:anywhere}
 #hqMenus header button{font-size:24px;padding:0;width:42px;height:42px}
 `
 document.head.append(style)
 const bar=document.createElement('nav'),panel=document.createElement('dialog')
 bar.id='hqBar';bar.setAttribute('aria-label','Navigasi utama')
 panel.id='hqMenus';panel.setAttribute('aria-label','Semua menu')
 panel.innerHTML='<header><strong>Semua menu</strong><button aria-label="Tutup">×</button></header><div></div>'
 document.body.append(bar,panel)
 panel.querySelector('button').onclick=()=>panel.close()
 panel.onclick=e=>{if(e.target===panel)panel.close()}
 function icon(parent,label,path,click,text=false){
  const b=document.createElement('button')
  b.title=label;b.setAttribute('aria-label',label)
  b.innerHTML='<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="'+path+'"/></svg>'
  if(text)b.append(label)
  b.onclick=click;parent.append(b);return b
 }
 const prev=icon(bar,'Kembali','M15 4l-8 8 8 8',back)
 const home=icon(bar,'Beranda','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',()=>go(-1))
 const grid=icon(bar,'Semua menu','M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z',()=>panel.showModal())
 grid.setAttribute('aria-haspopup','dialog')
 const items=names.map((name,i)=>icon(panel.querySelector('div'),name,icons[i],()=>{panel.close();go(i)},true))
 return (i,hasPrevious)=>{
  if(panel.open)panel.close()
  prev.disabled=i<0&&!hasPrevious
  home.disabled=i<0
  items.forEach((item,k)=>item.setAttribute('aria-current',k===i?'page':'false'))
 }
}
