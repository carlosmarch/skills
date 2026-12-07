// ui-demo lifter: opens the running product, walks a few steps and saves what a demo needs from it:
// the design tokens (CSS custom properties on :root), the fonts in use, and assets (icons, logos,
// avatars, and charts or maps too intricate to rebuild). Everything lands in one folder the demo links to.
//
// usage: node lift.cjs <lift.json> <outdir>
// lift.json: {
//   url, viewport?: {width,height}, colorScheme?: "dark"|"light", storage?: {key: value},
//   steps: [ {goto|hash|click|press|scroll|eval, wait?}, … , {lift: {name, selector, as?, all?, pad?, dsf?}} ]
// }
//   as: "src"  an <img>'s source as a file (data: URIs decoded, SVGs kept as SVG)        (default for <img>)
//       "svg"  an inline <svg> with its computed fills and strokes baked in              (default for <svg>)
//       "png"  an element screenshot on a transparent background, at dsf (default 3)    (anything else)
//   all: true  every match, saved as name-0, name-1…; all: "data-tip" names each file from that attribute (on it or its nearest ancestor)
// writes <outdir>/tokens.json ({vars, fonts, fontLinks, background}) and <outdir>/<name>.<ext>
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const [cfgPath,outArg]=process.argv.slice(2);
if(!cfgPath||!outArg){console.error('usage: node lift.cjs <lift.json> <outdir>');process.exit(1)}
const CFG=JSON.parse(fs.readFileSync(cfgPath,'utf8')),OUT=path.resolve(outArg);fs.mkdirSync(OUT,{recursive:true});
const VP=CFG.viewport||{width:1440,height:900};
const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');

(async()=>{
  const b=await chromium.launch();
  const ctx=await b.newContext({viewport:VP,colorScheme:CFG.colorScheme||'light'});
  if(CFG.storage)await ctx.addInitScript(s=>{for(const [k,v] of Object.entries(s))try{localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v))}catch(e){}},CFG.storage);
  const p=await ctx.newPage();p.on('pageerror',e=>console.log('pageerror',e.message));
  const cdp=await ctx.newCDPSession(p);
  await p.goto(CFG.url,{waitUntil:'networkidle'});await p.waitForTimeout(800);
  const saved=[];

  // tokens: every custom property declared on :root/html (resolved for the current theme), fonts, background
  const tokens=await p.evaluate(()=>{const vars={};const cs=getComputedStyle(document.documentElement);
    for(const sh of document.styleSheets){let rules;try{rules=sh.cssRules}catch(e){continue}
      for(const r of rules)if(r.style&&/^(:root|html)/.test(r.selectorText||''))for(const n of r.style)if(n.startsWith('--'))vars[n]=cs.getPropertyValue(n).trim()}
    const fonts=[...new Set([...document.querySelectorAll('body *')].slice(0,800).map(e=>getComputedStyle(e).fontFamily))];
    const fontLinks=[...document.querySelectorAll('link[href*="font"]')].map(l=>l.href);
    return {vars,fonts,fontLinks,background:getComputedStyle(document.body).backgroundColor}});
  fs.writeFileSync(`${OUT}/tokens.json`,JSON.stringify(tokens,null,2));saved.push('tokens.json');

  const lift=async({name,selector,as,all,pad=0,dsf=3})=>{
    const els=await p.$$(selector);if(!els.length){console.log('!! nothing matches',selector);return}
    const list=all?els:[els[0]];
    for(let i=0;i<list.length;i++){const el=list[i];
      let nm=name;if(all){const label=typeof all==='string'?await el.evaluate((e,a)=>{const h=e.closest(`[${a}]`);return h&&h.getAttribute(a)},all):null;nm=`${name}-${label?slug(label):i}`}
      const tag=await el.evaluate(e=>e.tagName.toLowerCase());const mode=as||(tag==='img'?'src':tag==='svg'?'svg':'png');
      if(mode==='src'){
        const src=await el.evaluate(e=>e.currentSrc||e.src||e.href||(e.querySelector('img')||{}).src);let buf,ext;
        if(src.startsWith('data:')){const m=src.match(/^data:([^;,]+)((?:;[^;,]+)*),(.*)$/s);const mime=m[1],b64=m[2].includes('base64');
          buf=b64?Buffer.from(m[3],'base64'):Buffer.from(decodeURIComponent(m[3]));ext=mime.includes('svg')?'svg':mime.split('/')[1]}
        else{const r=await p.request.get(src);buf=await r.body();ext=(r.headers()['content-type']||'').includes('svg')?'svg':(path.extname(new URL(src).pathname).slice(1)||'png')}
        fs.writeFileSync(`${OUT}/${nm}.${ext}`,buf);saved.push(`${nm}.${ext}`)}
      else if(mode==='svg'){
        const svg=await el.evaluate(root=>{const c=root.cloneNode(true),src=[root,...root.querySelectorAll('*')],dst=[c,...c.querySelectorAll('*')];
          src.forEach((s,i)=>{const cs=getComputedStyle(s);for(const k of ['fill','stroke','stroke-width','opacity','fill-opacity','stroke-opacity','color'])dst[i].style.setProperty(k,cs.getPropertyValue(k))});
          c.setAttribute('xmlns','http://www.w3.org/2000/svg');const r=root.getBoundingClientRect();
          if(!c.getAttribute('viewBox'))c.setAttribute('viewBox',`0 0 ${r.width} ${r.height}`);return c.outerHTML});
        fs.writeFileSync(`${OUT}/${nm}.svg`,svg);saved.push(`${nm}.svg`)}
      else{
        await cdp.send('Emulation.setDeviceMetricsOverride',{width:VP.width,height:VP.height,deviceScaleFactor:dsf,mobile:false});
        await p.evaluate(()=>{for(const e of [document.documentElement,document.body])e.style.setProperty('background','transparent','important')});
        await el.scrollIntoViewIfNeeded();await p.waitForTimeout(400);const bb=await el.boundingBox();
        await p.screenshot({path:`${OUT}/${nm}.png`,omitBackground:true,clip:{x:bb.x-pad,y:bb.y-pad,width:bb.width+2*pad,height:bb.height+2*pad}});
        await p.evaluate(()=>{for(const e of [document.documentElement,document.body])e.style.removeProperty('background')});
        await cdp.send('Emulation.clearDeviceMetricsOverride');saved.push(`${nm}.png`)}}};

  for(const s of CFG.steps||[]){
    if(s.goto)await p.goto(s.goto,{waitUntil:'networkidle'});
    if(s.hash)await p.evaluate(h=>{location.hash=h},s.hash);
    if(s.click)await p.getByText(s.click).first().click();
    if(s.press)await p.keyboard.press(s.press);
    if(s.scroll)await p.locator(s.scroll).first().scrollIntoViewIfNeeded();
    if(s.eval)await p.evaluate(s.eval);
    if(s.lift)await lift(s.lift);
    await p.waitForTimeout(s.wait??(s.lift?0:900));
  }
  console.log(`lifted into ${OUT}:\n  `+saved.join('\n  '));
  await b.close();
})();
