// device-frames geometry: every frame as vector shapes in logical points, built from the tables in SKILL.md.
// Handhelds are measured in millimetres and scaled by k = screen points / active display width in mm;
// laptops, displays and the browser are visual approximations given directly in points.
//
// usage: node devices.cjs                 list device ids
//        node devices.cjs <id> [--json]   print one device's geometry (paths are SVG path data in points)
//
// geometry: {id,label,kind,points:[w,h],dsf,rotatable,approx,
//   case:{w,h,path}, glass:{path}, screen:{x,y,w,h,path}, cutouts:[{path,camera?:{cx,cy,r}}],
//   buttons:[{x,y,w,h,r}], under:[{path,fill}], over:[{path,fill}], bounds:{x,y,w,h}, finish}
'use strict';

// ---- corner profiles: [x,y] from the corner's top-left extreme, ordered from the top edge to the side
const mirror=pts=>{const out=pts.slice(),last=pts[pts.length-1];
  for(let i=pts.length-2;i>=0;i--)out.push([pts[i][1],pts[i][0]]);
  if(Math.abs(last[0]-last[1])>1e-9)throw new Error('mirror needs a point on x=y');return out};
const P={
  iphone17:[[19.23,0],[14.53,0.02],[9.87,0.48],[5.56,2.26],[2.26,5.56],[0.48,9.87],[0.02,14.53],[0,19.23]],
  air:mirror([[19.36,0],[13.85,0.04],[8.43,0.91],[3.78,3.78]]),
  pro:mirror([[19.43,0],[13.9,0.04],[8.46,0.92],[3.8,3.8]]),
  duo:[[17.3,0],[12.44,0.06],[7.68,1],[3.62,3.63],[1,7.68],[0.02,12.44],[0,17.31]],
  duoHinge:[[3.03,0],[2.52,0.02],[2.06,0.23],[1.82,0.67],[1.8,1.19],[0.92,1.36],[0.26,1.96],[0.01,2.82],[0,3.72]],
  ipadCase:mirror([[15.9,0],[14.28,0.02],[13.27,0.1],[11.77,0.3],[10.48,0.6],[9.16,1],[7.68,1.6],[6.38,2.4],[5.01,3.4],[4.85,4.85]]),
  ipadDisplay:mirror([[5.6,0],[5.04,0.02],[4.5,0.1],[3.64,0.3],[2.87,0.6],[2.11,1],[1.49,1.49]]),
};
const R=p=>p[0][0];                                       // tangent distance along the top edge
const scaleP=(p,f)=>p.map(([x,y])=>[x*f,y*f]);
const toR=(p,r)=>scaleP(p,r/R(p));                        // same shape, new tangent distance
const circle=r=>{if(r<=0)return null;const o=[];for(let i=0;i<=8;i++){const t=i/8*Math.PI/2;o.push([r-r*Math.sin(t),r-r*Math.cos(t)])}return o};
const smooth=r=>r>0?toR(P.iphone17,r):null;              // continuous ("squircle") corner of tangent r

// ---- path builder: Catmull-Rom through each corner's points, straight edges between corners
const f2=n=>+n.toFixed(3);
function corner(pts,tf){ // pts in top-left-corner space, mapped through tf; returns cubic segments
  // unit tangents from neighbours (along the edge at the ends), handles of a third of each chord: no overshoot
  const q=pts.map(tf),n=q.length,sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],len=v=>Math.hypot(v[0],v[1])||1,unit=v=>{const l=len(v);return[v[0]/l,v[1]/l]};
  const T=q.map((p,i)=>unit(i===0?sub(q[1],q[0]):i===n-1?sub(q[n-1],q[n-2]):sub(q[i+1],q[i-1])));
  // ends run along the straight edge: snap their tangent to the nearer axis
  for(const i of[0,n-1])T[i]=Math.abs(T[i][0])>Math.abs(T[i][1])?[Math.sign(T[i][0]),0]:[0,Math.sign(T[i][1])];
  let d='';for(let i=0;i<n-1;i++){const a=q[i],b=q[i+1],l=len(sub(b,a))/3;
    d+=` C${f2(a[0]+T[i][0]*l)},${f2(a[1]+T[i][1]*l)} ${f2(b[0]-T[i+1][0]*l)},${f2(b[1]-T[i+1][1]*l)} ${f2(b[0])},${f2(b[1])}`}
  return {start:q[0],end:q[n-1],d}}
// c = {tl,tr,br,bl}: profiles (or null for a square corner). Clockwise from the top edge.
function shape(x,y,w,h,c){
  const seg=[];
  const add=(p,tf)=>{if(!p){const pt=tf([0,0]);seg.push({start:pt,end:pt,d:''});return}
    seg.push(corner(p,tf))};
  const rev=p=>p&&p.slice().reverse();
  add(c.tr&&c.tr,([a,b])=>[x+w-a,y+b]);                 // top edge → right side
  add(rev(c.br),([a,b])=>[x+w-a,y+h-b]);                 // right side → bottom edge
  add(c.bl&&c.bl,([a,b])=>[x+a,y+h-b]);                  // bottom edge → left side
  add(rev(c.tl),([a,b])=>[x+a,y+b]);                     // left side → top edge
  let d=`M${f2(seg[3].end[0])},${f2(seg[3].end[1])}`;
  for(const s of seg)d+=` L${f2(s.start[0])},${f2(s.start[1])}${s.d}`;
  return d+' Z'}
const all=p=>({tl:p,tr:p,br:p,bl:p});
const rect=(x,y,w,h,r)=>shape(x,y,w,h,all(circle(r)));
const pill=(x,y,w,h)=>rect(x,y,w,h,Math.min(w,h)/2);
const disc=(cx,cy,r)=>`M${f2(cx-r)},${f2(cy)} a${f2(r)},${f2(r)} 0 1,0 ${f2(2*r)},0 a${f2(r)},${f2(r)} 0 1,0 ${f2(-2*r)},0 Z`;

// ---- handhelds, measured in mm
function handheld(o){
  const k=o.pts[0]/o.active[0],K=v=>v*k;
  const [cw,ch]=o.case,[aw,ah]=o.active;
  const ax=o.activeAt?o.activeAt[0]:(cw-aw)/2,ay=o.activeAt?o.activeAt[1]:(ch-ah)/2;
  const cc=o.corners;                                      // {tl,tr,br,bl} in mm
  const g=o.glass||{x:o.glassInset,y:o.glassInset,w:cw-2*o.glassInset,h:ch-2*o.glassInset};
  const glassC=o.glassCorners||mapC(cc,p=>p&&toR(p,Math.max(0.5,R(p)-Math.min(g.x,g.y))));
  // logical screen centred in the measured active area
  const sw=o.pts[0],sh=o.pts[1],sx=K(ax)+(K(aw)-sw)/2,sy=K(ay)+(K(ah)-sh)/2;
  const scrC=o.screenCorners||mapC(cc,p=>p&&toR(p,Math.max(0.8,R(p)-Math.max(ax,cw-ax-aw))));
  const mm=c=>mapC(c,p=>p&&scaleP(p,k));
  const geo={id:o.id,label:o.label,kind:o.kind,points:o.pts,dsf:o.dsf,rotatable:o.rotatable!==false,approx:o.approx||[],
    case:{w:K(cw),h:K(ch),path:shape(0,0,K(cw),K(ch),mm(cc))},
    glass:{path:shape(K(g.x),K(g.y),K(g.w),K(g.h),mm(glassC))},
    screen:{x:sx,y:sy,w:sw,h:sh,path:shape(sx,sy,sw,sh,mm(scrC))},
    cutouts:[],buttons:[],under:[],over:[],finish:o.finish||'dark',k};
  for(const c of o.cutouts||[]){
    if(c.type==='island')geo.cutouts.push({path:pill(K(c.cx-c.w/2),K(c.cy-c.h/2),K(c.w),K(c.h)),camera:{cx:K(c.cx+c.w/2-c.h/2),cy:K(c.cy),r:K(c.h*0.22)}});
    if(c.type==='hole')geo.cutouts.push({path:disc(K(c.cx),K(c.cy),K(c.d/2)),camera:{cx:K(c.cx),cy:K(c.cy),r:K(c.d*0.22)}});
    if(c.type==='bezel')geo.over.push({path:disc(K(c.cx),K(c.cy),K(c.d/2)),fill:'#1a1d22',lens:true});
  }
  const pr=o.protrusion||0.45,hid=1;
  for(const b of o.buttons||[]){const L=b.len,c=b.at,p=b.prot||pr,r=b.r||Math.min(0.5,p);
    if(b.side==='left')geo.buttons.push({x:K(-p),y:K(c-L/2),w:K(p+hid),h:K(L),r:K(r)});
    if(b.side==='right')geo.buttons.push({x:K(cw-hid),y:K(c-L/2),w:K(p+hid),h:K(L),r:K(r)});
    if(b.side==='top')geo.buttons.push({x:K(c-L/2),y:K(-p),w:K(L),h:K(p+hid),r:K(r)})}
  if(o.extra)o.extra(geo,K,o);
  return bounds(geo)}
function mapC(c,f){return{tl:f(c.tl),tr:f(c.tr),br:f(c.br),bl:f(c.bl)}}
function bounds(g){let x0=0,y0=0,x1=g.case.w,y1=g.case.h;
  for(const b of g.buttons){x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);x1=Math.max(x1,b.x+b.w);y1=Math.max(y1,b.y+b.h)}
  for(const e of[...(g.under||[]),...(g.over||[])])if(e.box){x0=Math.min(x0,e.box[0]);y0=Math.min(y0,e.box[1]);x1=Math.max(x1,e.box[0]+e.box[2]);y1=Math.max(y1,e.box[1]+e.box[3])}
  g.bounds={x:x0,y:y0,w:x1-x0,h:y1-y0};return g}

const phoneButtons=(left,right,rightLen)=>[...left.map((at,i)=>({side:'left',at,len:[6.9,11.2,11.2][i]})),{side:'right',at:right,len:rightLen}];
const D={};
const def=o=>{D[o.id]=o};

def({id:'iphone-17',label:'iPhone 17',kind:'phone',pts:[402,874],dsf:3,case:[71.45,149.61],active:[66.57,144.79],glassInset:0.9,
  corners:all(P.iphone17),cutouts:[{type:'island',cx:35.725,cy:7.79,w:20.74,h:6.07}],buttons:phoneButtons([34.08,48.23,62.43],55.32,17.7)});
def({id:'iphone-air',label:'iPhone Air',kind:'phone',pts:[420,912],dsf:3,case:[74.70,156.18],active:[69.55,151.03],glassInset:0.9,
  corners:all(P.air),cutouts:[{type:'island',cx:37.35,cy:8.0,w:20.76,h:6.07}],buttons:phoneButtons([34.08,48.23,62.43],55.33,17.8)});
def({id:'iphone-18-pro',label:'iPhone 18 Pro',kind:'phone',pts:[402,874],dsf:3,case:[71.85,150.01],active:[66.57,144.73],glassInset:0.9,
  corners:all(P.pro),cutouts:[{type:'island',cx:35.925,cy:7.99,w:15.66,h:6.07}],buttons:phoneButtons([34.28,48.43,62.63],55.53,17.7)});
def({id:'iphone-18-pro-max',label:'iPhone 18 Pro Max',kind:'phone',pts:[440,956],dsf:3,case:[77.98,163.43],active:[72.86,158.31],glassInset:0.9,
  corners:all(P.pro),cutouts:[{type:'island',cx:38.99,cy:7.91,w:15.68,h:6.07}],buttons:phoneButtons([34.28,48.43,62.63],55.53,17.7)});
def({id:'iphone-duo-closed',label:'iPhone Duo, closed',kind:'phone',pts:[466,678],dsf:3,case:[84.10,117.80],active:[77.17,112.28],activeAt:[4.17,2.76],
  glass:{x:2.79,y:1.38,w:79.93,h:115.04},corners:{tl:P.duoHinge,bl:P.duoHinge,tr:P.duo,br:P.duo},
  glassCorners:{tl:toR(P.duo,2.4),bl:toR(P.duo,2.4),tr:toR(P.duo,15.9),br:toR(P.duo,15.9)},
  screenCorners:{tl:toR(P.duo,14.5),bl:toR(P.duo,14.5),tr:toR(P.duo,14.5),br:toR(P.duo,14.5)},
  cutouts:[{type:'hole',cx:73.39,cy:10.62,d:6.07}],
  buttons:[{side:'top',at:44.35,len:10.88},{side:'top',at:57.73,len:10.88},{side:'right',at:42.87,len:18.68}],
  approx:['glass and screen corner radii are inferred'],
  extra:(g,K)=>{g.over.push({path:rect(K(0.35),K(10),K(0.5),K(97.8),K(0.25)),fill:'hinge'})}});
def({id:'iphone-duo-open',label:'iPhone Duo, fully open',kind:'phone',pts:[951,669],dsf:3,case:[164.60,117.80],active:[157.70,110.90],
  glass:{x:1.33,y:1.38,w:164.6-2.66,h:117.8-2.76},corners:all(P.duo),screenCorners:all(toR(P.duo,14.2)),rotatable:false,
  buttons:[{side:'top',at:44.35+82.3,len:10.88},{side:'top',at:57.73+82.3,len:10.88},{side:'right',at:42.87,len:18.68}],
  approx:['951 × 669 is inferred from the App Store screenshot size, not a verified logical viewport','inner camera hidden (under display)','glass inset assumed'],
  // hinge marks only in the thin enclosure outside the display, top and bottom
  extra:(g,K)=>{for(const y of[0.15,117.8-0.15-0.9])g.over.push({path:rect(K(82.3-1.2),K(y),K(2.4),K(0.9),K(0.3)),fill:'hinge'})}});
def({id:'ipad-pro-11',label:'iPad Pro 11-inch',kind:'tablet',pts:[834,1210],dsf:2,case:[177.51,249.70],active:[160.13,232.32],glassInset:0.7,
  corners:all(P.ipadCase),screenCorners:all(P.ipadDisplay),glassCorners:all(toR(P.ipadCase,15.2)),protrusion:0.4,
  cutouts:[{type:'bezel',cx:177.51-4.3,cy:249.70/2,d:2.6}],
  buttons:[{side:'right',at:19.33,len:10.06},{side:'right',at:31.39,len:10.06},{side:'top',at:177.51-20.01,len:12.06}],
  approx:['camera position and size in the long bezel are approximate']});
def({id:'ipad-pro-13',label:'iPad Pro 13-inch',kind:'tablet',pts:[1032,1376],dsf:2,case:[215.53,281.58],active:[199.14,265.19],glassInset:0.7,
  corners:all(P.ipadCase),screenCorners:all(P.ipadDisplay),glassCorners:all(toR(P.ipadCase,15.2)),protrusion:0.4,
  cutouts:[{type:'bezel',cx:215.53-4.1,cy:281.58/2,d:2.6}],
  buttons:[{side:'right',at:19.33,len:10.06},{side:'right',at:31.39,len:10.06},{side:'top',at:215.53-20.01,len:12.06}],
  approx:['camera position and size in the long bezel are approximate']});
const watch=(id,label,pts,cs,ac,t,crownOff)=>def({id,label,kind:'watch',pts,dsf:2,case:cs,active:ac,glassInset:1.1,rotatable:false,
  corners:all(smooth(t)),glassCorners:all(smooth(t-1.1)),screenCorners:all(smooth((t-(cs[0]-ac[0])/2)*0.9)),
  buttons:[{side:'right',at:cs[1]/2-crownOff,len:7,prot:2.27,r:1.1},{side:'right',at:cs[1]/2+6.5,len:9,prot:0.5,r:0.4}],
  approx:['case corners use a continuous curve fitted to the tangent distance','display corners and side button are approximate'],
  extra:(g,K,o)=>{if(!o.strap)return;const bw=cs[0]*0.6,x=(cs[0]-bw)/2,len=34;
    g.under.push({path:shape(K(x),K(-len),K(bw),K(len+6),{tl:circle(K(3)),tr:circle(K(3)),br:null,bl:null}),fill:o.strap,box:[K(x),K(-len),K(bw),K(len)]});
    g.under.push({path:shape(K(x),K(cs[1]-6),K(bw),K(len+6),{tl:null,tr:null,br:circle(K(3)),bl:circle(K(3))}),fill:o.strap,box:[K(x),K(cs[1]),K(bw),K(len)]})}});
watch('watch-46','Apple Watch Series 12, 46 mm',[208,248],[40.28,46.38],[32.45,38.69],20.14,8.26);
watch('watch-42','Apple Watch Series 12, 42 mm',[187,223],[36.95,42.57],[29.17,34.79],18.48,8.23);

// ---- laptops, displays and the browser, in points
function laptop(o){
  const [sw,sh]=o.pts,e=o.edge,lw=sw+2*o.side+2*e,lh=sh+o.top+o.bottom+2*e,sx=e+o.side,sy=e+o.top;
  const lid={tl:circle(o.lid),tr:circle(o.lid),br:circle(6),bl:circle(6)};
  const glass={tl:circle(o.lid-e),tr:circle(o.lid-e),br:circle(3),bl:circle(3)};
  const sr=circle(o.screenR),scr=o.screenAll?all(sr):{tl:sr,tr:sr,br:null,bl:null};
  const g={id:o.id,label:o.label,kind:'laptop',points:o.pts,dsf:2,rotatable:false,approx:['front-view bezel, notch and base proportions are visual approximations'],
    case:{w:lw,h:lh,path:shape(0,0,lw,lh,lid)},glass:{path:shape(e,e,lw-2*e,lh-2*e,glass)},
    screen:{x:sx,y:sy,w:sw,h:sh,path:shape(sx,sy,sw,sh,scr)},cutouts:[],buttons:[],under:[],over:[],finish:'silver',k:1};
  const cx=lw/2;
  if(o.notch){const [nw,nh]=o.notch,x=cx-nw/2;
    g.cutouts.push({path:shape(x,sy-1,nw,nh+1,{tl:null,tr:null,br:circle(10),bl:circle(10)}),camera:{cx,cy:sy+nh/2,r:1.75}})}
  if(o.capsule){const [cw2,chh]=o.capsule,y=sy+o.capsuleTop;
    g.cutouts.push({path:pill(cx-cw2/2,y,cw2,chh),camera:{cx,cy:y+chh/2,r:3.2}})}
  if(o.bezelCam)g.over.push({path:disc(cx,e+o.top/2,1.5),fill:'#1a1d22',lens:true});
  // base: a thin slab wider than the lid, with a thumb recess at the centre of its front lip
  const ov=o.base[0],bh=o.base[1],bx=-ov,bwid=lw+2*ov,lip=Math.round(bh*0.28);
  g.over.push({path:shape(bx,lh,bwid,bh,{tl:circle(3),tr:circle(3),br:circle(bh*0.55),bl:circle(bh*0.55)}),fill:'base',box:[bx,lh,bwid,bh]});
  g.over.push({path:shape(bx+2,lh,bwid-4,lip,{tl:circle(2),tr:circle(2),br:null,bl:null}),fill:'lip'});
  const tw=Math.round(lw*0.13);g.over.push({path:shape(cx-tw/2,lh,tw,lip*0.9,{tl:null,tr:null,br:circle(lip*0.8),bl:circle(lip*0.8)}),fill:'recess'});
  D[o.id]={build:()=>bounds(g)};
}
laptop({id:'macbook-pro-14',label:'MacBook Pro 14-inch',pts:[1512,982],side:16,top:16,bottom:22,edge:4,lid:24,screenR:12,notch:[196,32],base:[50,38]});
laptop({id:'macbook-pro-16',label:'MacBook Pro 16-inch, PROLED XDR',pts:[1736,1133],side:14,top:14,bottom:18,edge:4,lid:30,screenR:24,screenAll:true,capsule:[56,27],capsuleTop:14,base:[55,38]});
laptop({id:'macbook-neo-13',label:'MacBook Neo 13-inch',pts:[1204,753],side:30,top:30,bottom:60,edge:5,lid:42,screenR:20,bezelCam:true,base:[105,42]});

D['studio-display']={build:()=>{const [sw,sh]=[2560,1440],bz=57,e=3,W=sw+2*(bz+e),H=sh+2*(bz+e),sx=bz+e,sy=bz+e,sw2=655,st=498;
  const g={id:'studio-display',label:'Studio Display / Studio Display XDR',kind:'display',points:[sw,sh],dsf:1,rotatable:false,
    approx:['bezel width, stand shape and details are approximations of the 62.3 × 36.2 cm enclosure'],
    case:{w:W,h:H,path:rect(0,0,W,H,18)},glass:{path:rect(e,e,W-2*e,H-2*e,15)},screen:{x:sx,y:sy,w:sw,h:sh,path:rect(sx,sy,sw,sh,0)},
    cutouts:[],buttons:[],finish:'silver',k:1,
    under:[{path:rect(W/2-sw2/2,H*0.55,sw2,H*0.45+st-14,4),fill:'stand',box:[W/2-sw2/2,H*0.55,sw2,H*0.45+st]},
           {path:rect(W/2-sw2/2-8,H+st-16,sw2+16,16,6),fill:'base',box:[W/2-sw2/2-8,H+st-16,sw2+16,16]}],
    over:[{path:disc(W/2,e+bz/2,3),fill:'#1a1d22',lens:true}]};
  return bounds(g)}};

D['browser']={build:(o={})=>{const [sw,sh]=o.screen||[1440,900],bar=52,W=sw,H=sh+bar,r=12;
  const g={id:'browser',label:'Browser window',kind:'browser',points:[sw,sh],dsf:2,rotatable:false,approx:['generic window chrome, not a specific browser'],
    case:{w:W,h:H,path:rect(0,0,W,H,r)},glass:{path:rect(0,0,W,H,r)},
    screen:{x:0,y:bar,w:sw,h:sh,path:shape(0,bar,sw,sh,{tl:null,tr:null,br:circle(r),bl:circle(r)})},
    cutouts:[],buttons:[],under:[],finish:'browser',k:1,bar,label2:o.urlLabel||'',
    over:[0,1,2].map(i=>({path:disc(22+i*20,bar/2,6),fill:'dot'})).concat([{path:pill(W/2-Math.min(280,W*0.3),bar/2-15,2*Math.min(280,W*0.3),30),fill:'field'}])};
  return bounds(g)}};

for(const [id,o] of Object.entries(D))if(!o.build){const spec=o;D[id]={build:(x={})=>handheld({...spec,...x})}}

function device(id,opts={}){const d=D[id];if(!d)throw new Error(`unknown device "${id}". Known: ${Object.keys(D).join(', ')}`);return d.build(opts)}
module.exports={device,ids:Object.keys(D),shape,rect,pill,disc};

if(require.main===module){const [id]=process.argv.slice(2);
  if(!id){for(const k of Object.keys(D)){const g=device(k);console.log(`${k.padEnd(20)} ${g.points.join(' × ').padEnd(12)} ${g.label}`)}}
  else console.log(JSON.stringify(device(id),null,2))}
