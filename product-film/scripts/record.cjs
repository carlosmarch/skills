// product-film recorder: plays one take of a web app and saves high-density screenshots with a timeline.
// the page clock runs K times slower (performance.now, Date.now, rAF, timers and CSS animations), so a
// slow screenshot loop still yields 60–110 frames per second of app time.
//
// usage: node record.cjs <take.cjs> <outdir> [--k 24] [--dsf 3] [--preview]
//   --preview: K=1, DSF=1 and a screenshot every 500 ms, to rehearse the actions quickly
// writes <outdir>/<name>/00000.jpg… and <outdir>/<name>.json:
//   {name,K,dsf,viewport,frames:[[appMs,file]],marks:[[name,appMs]],rects:{},log:[[kind,appMs,value]]}
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const argv=process.argv.slice(2),opt=k=>{const i=argv.indexOf(k);return i<0?null:argv[i+1]};
const TAKE=require(path.resolve(argv[0])),OUT=path.resolve(argv[1]),PREVIEW=argv.includes('--preview');
const K=PREVIEW?1:+(opt('--k')||TAKE.k||24),DSF=PREVIEW?1:+(opt('--dsf')||TAKE.dsf||3);
const VP=TAKE.viewport||{width:1280,height:720};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

// runs in the page before any of its scripts
const INIT=([K,storage,watch,silent])=>{
  for(const [k,v] of Object.entries(storage||{}))try{localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v))}catch(e){}
  window.__log=[];const L=(k,v)=>window.__log.push([k,performance.now(),v]);window.__L=L;
  if(K>1){const pn=performance.now.bind(performance),p0=pn(),dn=Date.now,d0=dn();
    performance.now=()=>p0+(pn()-p0)/K;Date.now=()=>d0+(dn()-d0)/K;
    const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>raf(()=>f(performance.now()));
    const st=window.setTimeout.bind(window),si=window.setInterval.bind(window);
    window.setTimeout=(f,d,...a)=>st(f,(d||0)*K,...a);window.setInterval=(f,d,...a)=>si(f,(d||0)*K,...a)}
  if(silent){ // headless chromium can't play most stream codecs: keep the app's media logic, play silence
    const d=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src');
    Object.defineProperty(HTMLMediaElement.prototype,'src',{get(){return this.__s||d.get.call(this)},set(v){L('src',v);this.__s=v;this.loop=true;d.set.call(this,v?'/__product_film_silence.wav':v)}})}
  // log text changes of chosen elements, e.g. a station or song name, to time captions later
  const hook=()=>{for(const sel of watch||[]){const n=document.querySelector(sel);if(!n||n.__w)continue;n.__w=1;let last='';
    new MutationObserver(()=>{const t=n.textContent;if(t!==last){last=t;L('text:'+sel,t)}}).observe(n,{childList:true,subtree:true,characterData:true})}};
  document.addEventListener('DOMContentLoaded',()=>{hook();setInterval(hook,500)});
};
const silenceWav=()=>{const sr=8000,n=sr*60,b=Buffer.alloc(44+n*2);b.write('RIFF',0);b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);return b};

(async()=>{
  const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});
  const name=TAKE.name,dir=`${OUT}/${name}`;fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
  const ctx=await b.newContext({viewport:VP,deviceScaleFactor:DSF,colorScheme:TAKE.colorScheme||'dark',...(TAKE.context||{})});
  await ctx.addInitScript(INIT,[K,TAKE.storage,TAKE.watchText,TAKE.silentMedia!==false]);
  await ctx.route('**/__product_film_silence.wav',r=>r.fulfill({status:200,contentType:'audio/wav',body:silenceWav()}));
  // hold slow requests so a loader stays on screen long enough to film
  for(const h of TAKE.hold||[])await ctx.route(h.match,async r=>{await sleep(h.ms*K);try{await r.continue()}catch(e){}});
  // recording-only edits to the page, e.g. a hook to the app's own zoom (never commit these to the app)
  for(const p of TAKE.patch||[])await ctx.route(p.match,async r=>{const res=await r.fetch();let body=await res.text();
    for(const [a,c] of p.replace){if(!body.includes(a))throw new Error('patch anchor not found: '+a.slice(0,60));body=body.replace(a,c)}
    await r.fulfill({response:res,body})});
  const p=await ctx.newPage();p.on('pageerror',e=>console.log('pageerror',e.message));p.on('console',m=>{if(m.type()==='error')console.log('console',m.text())});
  const frames=[],marks=[],rects={};let cap=true,hold=false,busy=false,n=0,T0=Date.now();
  if(K>1){const cdp=await ctx.newCDPSession(p);await cdp.send('Animation.enable');await cdp.send('Animation.setPlaybackRate',{playbackRate:1/K})}
  const loop=(async()=>{while(cap){if(hold){await sleep(5);continue}busy=true;const t=Date.now();
    try{const buf=await p.screenshot({type:'jpeg',quality:93});const fn=`${dir}/${String(n++).padStart(5,'0')}.jpg`;fs.writeFileSync(fn,buf);frames.push([((t+Date.now())/2-T0)/K,fn])}catch(e){await sleep(50)}
    busy=false;if(PREVIEW)await sleep(500)}})();
  const appNow=()=>(Date.now()-T0)/K;
  const h={page:p,K,dsf:DSF,viewport:VP,sleep,
    wait:ms=>sleep(ms*K),                                     // wait in app time
    mark:k=>{marks.push([k,appNow()]);console.log(name,k,(appNow()/1000).toFixed(2))},
    rect:async(sel,key)=>{const r=await p.evaluate(s=>{const e=document.querySelector(s);if(!e)return null;const b=e.getBoundingClientRect();return [b.x,b.y,b.width,b.height]},sel);if(key)rects[key]=r;return r},
    text:sel=>p.evaluate(s=>{const e=document.querySelector(s);return e?e.textContent:null},sel),
    // a press-drag-release with ease-in-out, in app time; flicks keep their momentum because steps scale with K
    drag:async(x0,y0,x1,y1,ms,{pre=150,post=300}={})=>{await p.mouse.move(x0,y0);await p.mouse.down();await sleep(pre*K);const D=ms*K,t0=Date.now();
      for(;;){const k=Math.min(1,(Date.now()-t0)/D),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;await p.mouse.move(x0+(x1-x0)*e,y0+(y1-y0)*e);if(k>=1)break;await sleep(14*K)}
      await sleep(post*K);await p.mouse.up()},
    // wheel steps with the screenshot loop paused while each is sent. some apps still drop wheel zoom under the
    // slowed clock: if a preview zooms and the real take doesn't, use a patch hook to the app's own zoom instead
    wheel:async(x,y,dy,steps=8,gap=40)=>{await p.mouse.move(x,y);for(let i=0;i<steps;i++){hold=true;while(busy)await sleep(5);await p.mouse.wheel(0,dy);hold=false;await sleep(gap*K)}},
    type:(t,delay=170)=>p.keyboard.type(t,{delay:delay*K}),
    rects};
  T0=Date.now();h.mark('load');await p.goto(TAKE.url);
  await TAKE.run(h);h.mark('end');
  cap=false;await loop;
  const log=await p.evaluate(()=>window.__log);const t0=await p.evaluate(()=>performance.now()-0);
  // page log times are page-clock ms since the page started; shift them onto the take's timeline (load mark = 0)
  const shift=appNow()-t0;
  fs.writeFileSync(`${OUT}/${name}.json`,JSON.stringify({name,K,dsf:DSF,viewport:VP,frames,marks,rects,log:log.map(([k,t,v])=>[k,t+shift,v])}));
  console.log(name,'frames',frames.length,'app s',(appNow()/1000).toFixed(1));await b.close();
})();
