// shared timeline helpers for the welle clips: everything is a function of time (seek), nothing runs on its own
const $ = id => document.getElementById(id);
const ease = t => t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
const easeOut = t => 1-Math.pow(1-t,3);
const backOut = t => { const c=1.7; return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2); };
const lerp = (a,b,t) => a+(b-a)*t;
const seg = (ms,s,d) => Math.min(1,Math.max(0,(ms-s)/d));
const win = (ms,s,e,f=150) => seg(ms,s,f)*(1-seg(ms,e,f));
const stage = $('stage');
function fit(){ const s=Math.min(innerWidth/1600, innerHeight/900); stage.style.transform=`translate(${(innerWidth-1600*s)/2}px,${(innerHeight-900*s)/2}px) scale(${s})`; return s; }
let S = fit();
function centerOf(el, dx=0, dy=0){ const r=el.getBoundingClientRect(), st=stage.getBoundingClientRect();
  return { x:(r.left-st.left)/S + r.width/S*0.5 + dx, y:(r.top-st.top)/S + r.height/S*0.5 + dy }; }
// cursor keyframes {t,x,y,drag}: eased, with a slight arc, except while dragging (the hand follows the scale exactly)
function cursorAt(path, ms){
  for(let i=0;i<path.length-1;i++){ const a=path[i], b=path[i+1];
    if(ms<=b.t){ const k=ease(seg(ms,a.t,b.t-a.t)); const d=Math.hypot(b.x-a.x,b.y-a.y);
      const arc = b.drag ? 0 : Math.sin(k*Math.PI)*-Math.min(40,d*0.08);
      return {x:lerp(a.x,b.x,k), y:lerp(a.y,b.y,k)+arc}; } }
  return path.at(-1);
}
// clicks [{t, hold}]: a press scales the cursor down; a long hold keeps it down with a slow ripple
function drawCursor(c, ms, clicks){
  let press=0, rip=null;
  for(const k of clicks){ const h=k.hold||0;
    press=Math.max(press, h ? seg(ms,k.t,90)*(1-seg(ms,k.t+h,90)) : Math.sin(seg(ms,k.t,140)*Math.PI));
    const d=h||450; if(ms>=k.t && ms<k.t+d+200) rip=seg(ms,k.t,d+200); }
  $('cursor').style.transform=`translate(${c.x-3}px,${c.y-3}px) scale(${1-0.12*press})`;
  if(rip!==null){ $('ripple').style.opacity=0.9*(1-rip); $('ripple').style.transform=`translate(${c.x}px,${c.y}px) scale(${0.3+1.0*easeOut(rip)})`; }
  else $('ripple').style.opacity=0;
}
// the tuning scale: one bar per station west to east, fading toward the ends; o = how far the scale has slid (px)
const PAT=[1,.62,.86,.5,.95,.7,.56,.9,.66,.8,.58,.84,.72,.92];
function makeScale(el,{pitch=30,h=62,needle=108,from=-18,to=26}){
  const W=el.clientWidth, cx=W/2, bars=[];
  for(let k=from;k<=to;k++){ const i=document.createElement('i'); el.appendChild(i); bars.push({k,i,p:PAT[((k%14)+14)%14]}); }
  const nd=document.createElement('b'); el.appendChild(nd);
  return { pitch, draw(o, hold=0){
    for(const b of bars){ const x=cx+b.k*pitch-o, d=Math.abs(x-cx)/cx;
      const fade=d<.55?1:Math.max(0,1-(d-.55)/.45);
      b.i.style.left=x+'px'; b.i.style.height=(h*b.p)+'px';
      b.i.style.transform=`scaleY(${1+.55*hold})`; b.i.style.opacity=(fade*(.38+.57*b.p)).toFixed(3); }
    nd.style.height=needle+'px'; nd.style.transform=`scaleY(${1+.18*hold})`;
  }, tuned:o=>Math.round(o/pitch), needleTop:()=>needle };
}
function play(){ if(location.search.includes('render')) return;
  addEventListener('resize',()=>{S=fit();});
  const t0=performance.now(); const loop=()=>{ seek((performance.now()-t0)%DURATION); requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
const CURSOR='<div id="ripple"></div><svg id="cursor" viewBox="0 0 30 40"><path d="M3 3 L3 31 L10 24.5 L14.5 35 L19 33 L14.6 22.8 L24 22.8 Z" fill="#fff" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/></svg>';
const STATIONS=[ // west to east from Lyon: the same stations as the stills
  ['Jazz Radio','Auvergne-Rhône-Alpes · France · MP3 128 kbps'],['Radio Scoop','Lyon · France · Pop'],['RCF Lyon','Lyon · France · Talk'],
  ['Option Musique','Geneva · Switzerland · Chanson'],['Couleur 3','Lausanne · Switzerland · Indie'],['Rouge FM','Lausanne · Switzerland · Pop'],
  ['Radio Swiss Jazz','Basel · Switzerland · Jazz']];
