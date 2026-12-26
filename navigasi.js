export function navigasi(names,icons,go,back){
 const style=document.createElement('style')
 style.textContent=`
 :root{--navH:calc(44px + env(safe-area-inset-bottom,0px));--navBg:white;--navFg:#14614e;--navSoft:#e5f5ee;--navLine:#dae8e1}
 :root[data-theme=gelap]{--navBg:#142720;--navFg:#c0f5df;--navSoft:#22483b;--navLine:#35584c}
 body{padding-bottom:var(--navH)}
 html{scroll-padding-bottom:var(--navH)}
 body #list{bottom:var(--navH);max-height:none}
 #hqBar{position:fixed;inset:auto 0 calc(13.5px + env(safe-area-inset-bottom,0px));z-index:90;height:17px;align-items:center;background:transparent;border:0;display:flex;justify-content:center;padding:0}
 #hqBar button,#hqMenus button{color:var(--navFg);background:transparent;border:none;display:grid;place-items:center;touch-action:manipulation;transform:none}
 #hqBar button{width:min(30%,132px);height:44px;padding:0;box-shadow:none;border-radius:0;animation:none;transition:none;-webkit-tap-highlight-color:transparent}
 #hqBar button svg{width:15px;height:15px;padding:0;background:transparent;border-radius:0;display:block;stroke-width:2;stroke:var(--navFg)}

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
 const bar=document.createElement('div'),panel=document.createElement('dialog')
 bar.id='hqBar';bar.setAttribute('role','navigation');bar.setAttribute('aria-label','Navigasi utama')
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
 const grid=icon(bar,'Semua menu','M4 3v18 M12 3v18 M20 3v18',()=>panel.showModal())
 const home=icon(bar,'Beranda','M10 3h4Q21 3 21 10v4Q21 21 14 21h-4Q3 21 3 14v-4Q3 3 10 3Z',()=>go(-1))
 const prev=icon(bar,'Kembali','M16 3l-9 9 9 9',back)
 grid.setAttribute('aria-haspopup','dialog')
 const items=names.map((name,i)=>icon(panel.querySelector('div'),name,icons[i],()=>{panel.close();go(i)},true))
 return (i,hasPrevious)=>{
  if(panel.open)panel.close()
  prev.disabled=i<0&&!hasPrevious
  home.disabled=i<0
  items.forEach((item,k)=>item.setAttribute('aria-current',k===i?'page':'false'))
 }
}
