// ui-demo renderer: every element with data-shot="<name>" in a demo page becomes <outdir>/<name>.png,
// at its own CSS size times dsf. Shots marked data-transparent render without their background
// (floating cards for a page whose own background shows through). A contact sheet of all shots is
// written as <outdir>/sheet.png so the set can be judged side by side.
//
// usage: node render.cjs <demo.html> <outdir> [--dsf 2] [--only name,name] [--no-sheet]
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const argv=process.argv.slice(2),opt=k=>{const i=argv.indexOf(k);return i<0?null:argv[i+1]};
const [src,outArg]=argv;if(!src||!outArg){console.error('usage: node render.cjs <demo.html> <outdir> [--dsf 2] [--only a,b] [--no-sheet]');process.exit(1)}
const OUT=path.resolve(outArg),DSF=+(opt('--dsf')||2),ONLY=(opt('--only')||'').split(',').filter(Boolean);
fs.mkdirSync(OUT,{recursive:true});

(async()=>{
  const b=await chromium.launch();
  const p=await b.newPage({viewport:{width:1800,height:1200},deviceScaleFactor:DSF});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('requestfailed',r=>errors.push('failed '+r.url()));
  await p.goto('file://'+path.resolve(src),{waitUntil:'networkidle'});
  await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
  // a layout check: a shot's text that overflows its box, or a [data-keep] element cut by the shot edge
  const issues=await p.evaluate(()=>{const out=[];for(const s of document.querySelectorAll('[data-shot]')){const r=s.getBoundingClientRect();
    for(const k of s.querySelectorAll('[data-keep]')){const q=k.getBoundingClientRect();
      if(q.left<r.left-0.5||q.top<r.top-0.5||q.right>r.right+0.5||q.bottom>r.bottom+0.5)out.push(`${s.dataset.shot}: [data-keep] "${(k.dataset.keep||k.className||k.tagName).toString().slice(0,40)}" is cut by the frame`)}
    for(const t of s.querySelectorAll('*')){if(t.children.length||!t.textContent.trim())continue;
      if(t.scrollWidth>t.clientWidth+1&&getComputedStyle(t).overflow!=='visible')out.push(`${s.dataset.shot}: text truncated "${t.textContent.trim().slice(0,40)}"`)}}
    return out});
  const shots=await p.$$eval('[data-shot]',e=>e.map(x=>({name:x.dataset.shot,transparent:x.hasAttribute('data-transparent')})));
  const done=[];
  for(const s of shots){if(ONLY.length&&!ONLY.includes(s.name))continue;
    const el=await p.$(`[data-shot="${s.name}"]`);await el.scrollIntoViewIfNeeded();
    if(s.transparent)await p.evaluate(n=>{document.querySelector(`[data-shot="${n}"]`).style.background='transparent';document.body.style.background='transparent'},s.name);
    const file=`${OUT}/${s.name}.png`;await el.screenshot({path:file,omitBackground:s.transparent,animations:'disabled'});
    const bb=await el.boundingBox();done.push({...s,file,w:Math.round(bb.width*DSF),h:Math.round(bb.height*DSF)});
    if(s.transparent)await p.evaluate(n=>{document.querySelector(`[data-shot="${n}"]`).style.background='';document.body.style.background=''},s.name)}
  for(const d of done)console.log(`${path.basename(d.file)}  ${d.w}×${d.h}${d.transparent?'  transparent':''}`);
  if(!argv.includes('--no-sheet')&&done.length>1){
    const imgs=done.map(d=>`<figure><img src="${path.basename(d.file)}"><figcaption>${d.name} · ${d.w}×${d.h}</figcaption></figure>`).join('');
    const sp=await b.newPage({viewport:{width:1600,height:900},deviceScaleFactor:1});
    fs.writeFileSync(`${OUT}/.sheet.html`,`<style>body{margin:0;padding:32px;background:#e9e9ee;font:13px system-ui;display:grid;grid-template-columns:1fr 1fr;gap:24px}
      figure{margin:0}img{width:100%;display:block;border-radius:6px;background:repeating-conic-gradient(#ddd 0 25%,#f6f6f6 0 50%) 0 0/16px 16px}
      figcaption{margin-top:6px;color:#555}</style>${imgs}`);
    await sp.goto('file://'+OUT+'/.sheet.html',{waitUntil:'load'});
    await sp.screenshot({path:`${OUT}/sheet.png`,fullPage:true});fs.rmSync(`${OUT}/.sheet.html`);console.log('sheet.png')}
  for(const i of issues)console.log('!! '+i);
  for(const e of errors)console.log('!! '+e);
  await b.close();
})();
