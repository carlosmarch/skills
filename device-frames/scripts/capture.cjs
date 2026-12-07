// device-frames capture: screenshots the project at each device's logical viewport and pixel density,
// then (with --frame) puts every shot into its device frame.
//
// usage: node capture.cjs <shots.cjs> <outdir> [--frame] [--only name,name] [--allow-errors]
// writes <outdir>/<name>.png (raw screen, device pixels) and, with --frame, <outdir>/<name>.framed.png
//
// shots.cjs (see examples/shots.example.cjs):
//   module.exports = {
//     url: 'http://localhost:5173',        // base URL; each shot's `path` is resolved against it
//     colorScheme: 'light',                // or 'dark'
//     storage: {key: value},               // localStorage before load: skip tours and cookie banners
//     waitFor: '#app',                     // selector that means "ready" (optional)
//     delay: 600,                          // ms to let entrance animations settle
//     hide: ['.cookie-banner'],            // selectors hidden in every shot
//     frame: {bg: 'transparent', shadow: false, scale: 2},   // defaults for --frame
//     shots: [{name, device, path, landscape, run: async page => {...}, frame: {...}}],
//   }
'use strict';
const fs=require('fs'),path=require('path');
const {device}=require('./devices.cjs');
const {render}=require('./frame.cjs');

const argv=process.argv.slice(2),flag=k=>argv.includes(k),opt=k=>{const i=argv.indexOf(k);return i<0?null:argv[i+1]};
if(argv.length<2){console.error('usage: node capture.cjs <shots.cjs> <outdir> [--frame] [--only a,b] [--allow-errors]');process.exit(2)}
const CFG=require(path.resolve(argv[0])),OUT=path.resolve(argv[1]),ONLY=opt('--only')?.split(',');
const UA={phone:'iPhone 15 Pro',tablet:'iPad Pro 11'};

(async()=>{
  const {chromium,devices}=require('playwright');
  const b=await chromium.launch();fs.mkdirSync(OUT,{recursive:true});
  const results=[];let failed=false;
  for(const s of CFG.shots){
    if(ONLY&&!ONLY.includes(s.name))continue;
    const g=device(s.device,s.frame||{}),land=!!s.landscape&&g.rotatable;
    const [w,h]=land?[g.points[1],g.points[0]]:g.points,dsf=s.dsf||g.dsf;
    const touch=g.kind==='phone'||g.kind==='tablet'||g.kind==='watch',pre=devices[UA[g.kind]];
    const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:dsf,isMobile:touch,hasTouch:touch,
      ...(pre&&{userAgent:pre.userAgent}),colorScheme:s.colorScheme||CFG.colorScheme||'light',reducedMotion:s.reducedMotion||CFG.reducedMotion||'no-preference'});
    await ctx.addInitScript(st=>{for(const [k,v] of Object.entries(st||{}))try{localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v))}catch(e){}},{...(CFG.storage||{}),...(s.storage||{})});
    const page=await ctx.newPage(),errors=[];
    page.on('pageerror',e=>errors.push('page error: '+e.message));
    page.on('response',r=>{if(r.status()>=400&&['document','image','font','stylesheet','script'].includes(r.request().resourceType()))errors.push(`${r.status()} ${r.url()}`)});
    page.on('requestfailed',r=>{if(['document','image','font','stylesheet','script'].includes(r.resourceType()))errors.push(`failed ${r.url()} (${r.failure()?.errorText})`)});
    const url=new URL(s.path||'',s.url||CFG.url).toString();
    try{
      const res=await page.goto(url,{waitUntil:'networkidle',timeout:s.timeout||45000});
      if(!res||res.status()>=400)errors.push(`page ${url} returned ${res?res.status():'nothing'}`);
      const wf=s.waitFor||CFG.waitFor;if(wf)await page.waitForSelector(wf,{state:'visible',timeout:20000});
      const hide=[...(CFG.hide||[]),...(s.hide||[])];if(hide.length)await page.addStyleTag({content:hide.join(',')+'{visibility:hidden!important}'});
      if(s.run)await s.run(page);
      // everything loaded: fonts, images in view, no pending network
      await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(i=>!i.complete).map(i=>new Promise(r=>{i.onload=i.onerror=r})))});
      await page.waitForLoadState('networkidle').catch(()=>{});
      await page.waitForTimeout(s.delay??CFG.delay??600);
      const broken=await page.evaluate(()=>[...document.images].filter(i=>i.complete&&i.naturalWidth===0&&i.getBoundingClientRect().width>0).map(i=>i.currentSrc||i.src));
      for(const u of broken)errors.push('broken image '+u);
      // blank = nothing visible painted: no text, media, or element with its own background or border
      const blank=await page.evaluate(()=>{if((document.body?.innerText||'').trim())return false;
        for(const el of document.body?document.body.querySelectorAll('*'):[]){const r=el.getBoundingClientRect();if(r.width<2||r.height<2)continue;
          if(/^(IMG|SVG|CANVAS|VIDEO|IFRAME)$/i.test(el.tagName))return false;const c=getComputedStyle(el);if(c.visibility==='hidden'||+c.opacity===0)continue;
          if(!/rgba\(.*,\s*0\)|transparent/.test(c.backgroundColor)||c.backgroundImage!=='none'||parseFloat(c.borderTopWidth)>0)return false}
        return true});
      if(blank)errors.push('page looks empty');
    }catch(e){errors.push(e.message.split('\n')[0])}
    const file=path.join(OUT,`${s.name}.png`);
    await page.screenshot({path:file,type:'png'});await ctx.close();
    const r={name:s.name,device:g.id,url,viewport:[w,h],dsf,png:file,errors};
    if(errors.length){console.error(`[${s.name}] ${errors.length} problem(s):\n  `+errors.join('\n  '));if(!flag('--allow-errors'))failed=true}
    if(flag('--frame')&&!(errors.length&&!flag('--allow-errors'))){
      const fo={...(CFG.frame||{}),...(s.frame||{})};
      r.framed=await render({...fo,device:s.device,images:[file],landscape:land,out:path.join(OUT,`${s.name}.framed.png`)})}
    results.push(r);console.log(`[${s.name}] ${g.label} ${w}×${h} @${dsf}x → ${path.relative(process.cwd(),file)}${r.framed?' + framed':''}`);
  }
  await b.close();
  fs.writeFileSync(path.join(OUT,'capture.json'),JSON.stringify(results,null,2));
  if(failed){console.error('some shots had problems; fix them or rerun with --allow-errors');process.exit(1)}
})().catch(e=>{console.error(e);process.exit(1)});
