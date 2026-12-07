// device-frames renderer: puts screenshots into vector device frames and writes a PNG (transparent by default),
// then measures what it rendered: each screen's bounds and ratio, and the alpha outside the hardware.
//
// usage: node frame.cjs --device <id> [--image a.png ...] --out out.png [options]
//   --image <file>      one per device, drawn left to right; none = a plain grey screen (#d8d8dc)
//   --landscape         rotate hardware and screen together; content stays upright (phones, tablets)
//   --fit cover|contain cover crops to fill the screen (reported); contain letterboxes on --screen-bg
//   --scale <n>         output pixels per point (default 2), or --width <px> for the whole image
//   --bg <css|transparent>  default transparent
//   --pad <pt> --gap <pt>   space around and between devices (default 40 / 60)
//   --finish dark|silver|light   case colour (default per device)
//   --strap <css>       watch strap colour (watches only)
//   --shadow            soft shadow under the hardware
//   --screen <WxH>      browser viewport in points (default 1440x900); --url-label <text> for its address field
//   --layers            also write <out>-frame.png (hardware with a transparent screen hole) and <out>-mask.png
//                       (white screen on transparent) plus <out>.json geometry, for video compositing
// module: require('./frame.cjs').render({device, images:[...], out, ...same options in camelCase})
'use strict';
const fs=require('fs'),path=require('path');
const {device}=require('./devices.cjs');

const FIN={
  dark:  {case:['#4a4a4f','#1f1f22'],rim:'#6a6a70',glass:'#0a0a0b',button:'#2c2c30',hinge:'#2a2a2d'},
  silver:{case:['#e6e7e9','#b8babe'],rim:'#f5f6f7',glass:'#0b0b0c',button:'#c9cbce',hinge:'#9a9ca0',base:['#dcdde0','#a9abaf'],lip:'#eeeff1',recess:'#c3c5c8',stand:['#d4d5d8','#b0b2b6']},
  light: {case:['#f3f2ef','#d6d4cf'],rim:'#ffffff',glass:'#0b0b0c',button:'#dcdad5',hinge:'#b9b7b2'},
  browser:{case:['#ececee','#ececee'],rim:'#d4d4d8',glass:'#ececee',dot:'#c8c8cc',field:'#ffffff',text:'#71717a'},
};
FIN.dark={...FIN.silver,...FIN.dark,base:['#4a4a4f','#26262a'],lip:'#5a5a60',recess:'#38383c',stand:['#45454a','#2a2a2e']};
FIN.light={...FIN.silver,...FIN.light};FIN.browser={...FIN.silver,...FIN.browser};

const mime=f=>/\.jpe?g$/i.test(f)?'image/jpeg':/\.webp$/i.test(f)?'image/webp':'image/png';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

// one device as SVG, in its own point space; mode: 'full' | 'frame' (screen is a hole) | 'mask' (screen only)
function deviceSVG(g,i,o,img,mode){
  const F=FIN[o.finish||g.finish]||FIN.dark,id=`d${i}`,s=g.screen,out=[];
  const fill=f=>f==='hinge'?F.hinge:f==='base'?`url(#${id}base)`:f==='stand'?`url(#${id}stand)`:f==='lip'?F.lip:f==='recess'?F.recess:f==='dot'?F.dot:f==='field'?F.field:f;
  const land=o.landscape&&g.rotatable;
  // screen content: upright even when the device is rotated
  const content=()=>{if(mode==='mask')return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="#fff"/>`;
    const [w,h]=land?[s.h,s.w]:[s.w,s.h],cx=s.x+s.w/2,cy=s.y+s.h/2,x=cx-w/2,y=cy-h/2;
    const bg=`<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" fill="${img?o.screenBg||'#000':'#d8d8dc'}"/>`;
    if(!img)return bg;
    const par=o.fit==='contain'?'xMidYMid meet':'xMidYMid slice';
    return bg+`<g transform="${land?`rotate(90 ${cx} ${cy})`:''}"><image href="${img.href}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="${par}"/></g>`};
  out.push(`<defs><clipPath id="${id}clip"><path d="${s.path}"/></clipPath>
    <linearGradient id="${id}case" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${F.case[0]}"/><stop offset="1" stop-color="${F.case[1]}"/></linearGradient>
    <linearGradient id="${id}base" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${F.base[0]}"/><stop offset="1" stop-color="${F.base[1]}"/></linearGradient>
    <linearGradient id="${id}stand" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${F.stand[1]}"/><stop offset=".5" stop-color="${F.stand[0]}"/><stop offset="1" stop-color="${F.stand[1]}"/></linearGradient>
    <radialGradient id="${id}lens" cx=".35" cy=".35" r=".7"><stop offset="0" stop-color="#3b4452"/><stop offset=".6" stop-color="#11151b"/><stop offset="1" stop-color="#050608"/></radialGradient>
    <filter id="${id}shadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="${g.case.h*0.02}" stdDeviation="${g.case.h*0.025}" flood-color="#000" flood-opacity=".22"/></filter></defs>`);
  if(mode==='mask'){out.push(`<g clip-path="url(#${id}clip)">${content()}</g>`);return wrap(g,o,out.join(''))}
  const hw=[];
  for(const u of g.under||[])hw.push(`<path d="${u.path}" fill="${fill(u.fill)}"/>`);
  for(const b of g.buttons)hw.push(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${b.r}" fill="${F.button}"/>`);
  hw.push(`<path d="${g.case.path}" fill="url(#${id}case)"/>`);
  if(g.kind!=='browser')hw.push(`<path d="${g.case.path}" fill="none" stroke="${F.rim}" stroke-opacity=".55" stroke-width="${Math.max(0.6,g.case.w*0.0015)}"/>`);
  hw.push(`<path d="${g.glass.path}" fill="${F.glass}"/>`);
  const scr=mode==='frame'?'':`<g clip-path="url(#${id}clip)">${content()}</g>`;
  const top=[];
  for(const c of g.cutouts){top.push(`<path d="${c.path}" fill="#000"/>`);
    if(c.camera&&!o.noCamera)top.push(`<circle cx="${c.camera.cx}" cy="${c.camera.cy}" r="${c.camera.r}" fill="url(#${id}lens)" opacity=".85"/>`)}
  for(const v of g.over||[])top.push(`<path d="${v.path}" fill="${v.lens?`url(#${id}lens)`:fill(v.fill)}"/>`);
  if(g.kind==='browser'&&g.label2)top.push(`<text x="${g.case.w/2}" y="${g.bar/2+5}" text-anchor="middle" font-family="-apple-system,Inter,Segoe UI,sans-serif" font-size="14" fill="${F.text}">${esc(g.label2)}</text>`);
  // 'frame' mode: everything under the screen is masked out, so a video composited below shows through the hole
  const hole=mode==='frame'?`<mask id="${id}hole" maskUnits="userSpaceOnUse" x="-1e5" y="-1e5" width="2e5" height="2e5"><rect x="-1e5" y="-1e5" width="2e5" height="2e5" fill="#fff"/><path d="${s.path}" fill="#000"/></mask>`:'';
  out.push(`${hole}<g ${hole?`mask="url(#${id}hole)"`:''}><g ${o.shadow&&mode==='full'?`filter="url(#${id}shadow)"`:''}>${hw.join('')}</g>${scr}</g>${top.join('')}`);
  return wrap(g,o,out.join(''))}
// place a device at the origin of its (possibly rotated) bounds
function wrap(g,o,inner){const b=g.bounds;
  if(o.landscape&&g.rotatable)return {w:b.h,h:b.w,svg:`<g transform="translate(${-b.y} ${b.x+b.w}) rotate(-90)">${inner}</g>`};
  return {w:b.w,h:b.h,svg:`<g transform="translate(${-b.x} ${-b.y})">${inner}</g>`}}
function screenBox(g,o){const s=g.screen,b=g.bounds; // screen rect in the placed device's coordinates
  if(o.landscape&&g.rotatable)return {x:s.y-b.y,y:b.x+b.w-(s.x+s.w),w:s.h,h:s.w};
  return {x:s.x-b.x,y:s.y-b.y,w:s.w,h:s.h}}

function compose(o,mode,imgs){
  const g=o.geo,n=Math.max(1,imgs.length),pad=o.pad??40,gap=o.gap??60;
  const parts=[],boxes=[];let x=pad,H=0;
  for(let i=0;i<n;i++){const d=deviceSVG(g,i,o,imgs[i],mode);parts.push(d);H=Math.max(H,d.h)}
  for(const [i,d] of parts.entries()){const y=pad+(H-d.h)/2,sb=screenBox(g,o);
    boxes.push({x:x+sb.x,y:y+sb.y,w:sb.w,h:sb.h});d.at=[x,y];x+=d.w+(i<n-1?gap:0)}
  const W=x+pad,TH=H+2*pad;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${TH}" width="${W}" height="${TH}">`+
    parts.map(d=>`<g transform="translate(${d.at[0]} ${d.at[1]})">${d.svg}</g>`).join('')+'</svg>';
  return {svg,W,H:TH,boxes}}

async function render(opt){
  const o={finish:null,fit:'cover',scale:2,bg:'transparent',...opt};
  o.geo=device(o.device,{strap:o.strap,screen:o.screen,urlLabel:o.urlLabel});
  if(o.landscape&&!o.geo.rotatable)console.warn(`note: ${o.device} has a fixed orientation; --landscape ignored`);
  const images=(o.images||[]).map(f=>({file:f,href:`data:${mime(f)};base64,${fs.readFileSync(f).toString('base64')}`}));
  const {chromium}=require('playwright');const b=await chromium.launch();
  try{
    const page=await b.newPage();
    // natural sizes, to report cropping
    for(const im of images){const sz=await page.evaluate(async h=>{const i=new Image();i.src=h;await i.decode();return[i.naturalWidth,i.naturalHeight]},im.href);im.size=sz}
    const full=compose(o,'full',images);
    const scale=o.width?o.width/full.W:o.scale,PW=Math.round(full.W*scale),PH=Math.round(full.H*scale);
    const shot=async c=>{await page.setViewportSize({width:PW,height:PH});
      await page.setContent(`<!doctype html><html><body style="margin:0;background:${c.bg}">${c.svg.replace('<svg ',`<svg style="display:block;width:${PW}px;height:${PH}px" `)}</body></html>`);
      await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.querySelectorAll('image')].map(i=>{const x=new Image();x.src=i.getAttribute('href');return x.decode()}))});
      return page.screenshot({omitBackground:c.bg==='transparent',type:'png'})};
    const outPng=path.resolve(o.out);fs.mkdirSync(path.dirname(outPng),{recursive:true});
    const png=await shot({svg:full.svg,bg:o.bg});fs.writeFileSync(outPng,png);
    const mask=await shot({svg:compose(o,'mask',images).svg,bg:'transparent'});
    const base=outPng.replace(/\.png$/i,'');
    if(o.layers){fs.writeFileSync(base+'-mask.png',mask);fs.writeFileSync(base+'-frame.png',await shot({svg:compose(o,'frame',images).svg,bg:o.bg}))}

    // ---- measure: screen bounds from the mask, alpha outside the hardware, content in the screen
    const m=await page.evaluate(async([a,mk,boxes,scale,transparent])=>{
      const load=async u=>{const i=new Image();i.src='data:image/png;base64,'+u;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const x=c.getContext('2d');x.drawImage(i,0,0);return x.getImageData(0,0,c.width,c.height)};
      const A=await load(a),M=await load(mk),W=M.width,H=M.height;
      const res=boxes.map(bx=>{const x0=Math.max(0,Math.floor((bx.x-4)*scale)),x1=Math.min(W,Math.ceil((bx.x+bx.w+4)*scale)),y0=Math.max(0,Math.floor((bx.y-4)*scale)),y1=Math.min(H,Math.ceil((bx.y+bx.h+4)*scale));
        let l=1e9,t=1e9,r=-1,btm=-1;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)if(M.data[(y*W+x)*4+3]>127){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);btm=Math.max(btm,y)}
        // continuity: every column across the middle row of the screen is screen (no gap, no seam)
        const my=Math.round((t+btm)/2);let gaps=0;for(let x=l+2;x<=r-2;x++)if(M.data[(my*W+x)*4+3]<128)gaps++;
        // content: spread of luminance inside the screen in the real render
        let mn=255,mx=0;for(let y=t+4;y<btm-4;y+=3)for(let x=l+4;x<r-4;x+=3){const k=(y*W+x)*4;const v=(A.data[k]+A.data[k+1]+A.data[k+2])/3;mn=Math.min(mn,v);mx=Math.max(mx,v)}
        return {px:[l,t,r-l+1,btm-t+1],gaps,contrast:mx-mn}});
      let outside=null;if(transparent){outside=0;const pts=[[0,0],[W-1,0],[0,H-1],[W-1,H-1],[Math.floor(W/2),0],[Math.floor(W/2),H-1]];for(const [x,y] of pts)outside=Math.max(outside,A.data[(y*W+x)*4+3])}
      return {res,outside,size:[A.width,A.height]}},[png.toString('base64'),mask.toString('base64'),full.boxes,scale,o.bg==='transparent']);

    const g=o.geo,land=o.landscape&&g.rotatable,want=land?g.screen.h/g.screen.w:g.screen.w/g.screen.h;
    const report={out:outPng,device:g.id,label:g.label,size:m.size,scale:+scale.toFixed(4),landscape:!!land,bg:o.bg,fit:o.fit,approximations:g.approx,
      transparentOutside:o.bg==='transparent'?m.outside===0:null,screens:[]};
    m.res.forEach((r,i)=>{const ratio=r.px[2]/r.px[3],im=images[i];
      const s={screenPx:r.px,ratio:+ratio.toFixed(4),expected:+want.toFixed(4),ratioOk:Math.abs(ratio/want-1)<0.01,continuous:r.gaps===0,image:im?path.basename(im.file):null,blank:r.contrast<3};
      if(im){const ia=im.size[0]/im.size[1];s.imageSize=im.size;
        if(Math.abs(ia/want-1)>0.005){const keep=o.fit==='contain'?null:(ia>want?want/ia:ia/want);
          s.crop=o.fit==='contain'?`letterboxed (image ${ia.toFixed(3)} vs screen ${want.toFixed(3)})`:`cropped ${((1-keep)*100).toFixed(1)}% of the image ${ia>want?'width':'height'}`}}
      report.screens.push(s)});
    if(o.layers){report.layers={frame:base+'-frame.png',mask:base+'-mask.png'};report.screenRectsPx=m.res.map(r=>r.px);fs.writeFileSync(base+'.json',JSON.stringify(report,null,2))}
    return report}
  finally{await b.close()}}
module.exports={render,compose};

if(require.main===module){
  const a=process.argv.slice(2),o={images:[]};
  for(let i=0;i<a.length;i++){const k=a[i],v=()=>a[++i];
    if(k==='--device')o.device=v();else if(k==='--image')o.images.push(v());else if(k==='--out')o.out=v();
    else if(k==='--landscape')o.landscape=true;else if(k==='--fit')o.fit=v();else if(k==='--scale')o.scale=+v();else if(k==='--width')o.width=+v();
    else if(k==='--bg')o.bg=v();else if(k==='--pad')o.pad=+v();else if(k==='--gap')o.gap=+v();else if(k==='--finish')o.finish=v();
    else if(k==='--strap')o.strap=v();else if(k==='--shadow')o.shadow=true;else if(k==='--layers')o.layers=true;else if(k==='--no-camera')o.noCamera=true;
    else if(k==='--screen')o.screen=v().split('x').map(Number);else if(k==='--url-label')o.urlLabel=v();else if(k==='--screen-bg')o.screenBg=v();
    else{console.error('unknown option '+k);process.exit(2)}}
  if(!o.device||!o.out){console.error('usage: node frame.cjs --device <id> [--image a.png ...] --out out.png  (node devices.cjs lists ids)');process.exit(2)}
  render(o).then(r=>{console.log(JSON.stringify(r,null,2));const bad=r.screens.some(s=>!s.ratioOk||!s.continuous)||r.transparentOutside===false;if(bad){console.error('check failed: see report');process.exit(1)}})
    .catch(e=>{console.error(e.message||e);process.exit(1)})}
