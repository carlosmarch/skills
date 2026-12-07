// the take behind the Welle hero film (/playground/welle), as one continuous recording.
// serve the app first: in a clone of carlosmarch/welle-world-radio, `python3 -m http.server 8123`
const URL='http://localhost:8123/';
// the map's own d3 zoom, eased: wheel steps don't take under the slowed clock in this app
const ANCHOR="const sel=d3.select(cv).call(zoom).on('dblclick.zoom',null);";
module.exports={
  name:'welle',url:URL,viewport:{width:1280,height:720},colorScheme:'dark',
  storage:{'welle.toured':'true','welle.deckSeen':'true','welle.theme':'"dark"','welle.mode':'"map"',
    'welle.view':{x:523.03,y:234.83,k:1.3375}},           // a globe over Africa
  hold:[{match:/radio-browser\.info\/json\/stations\/(search|topclick)/,ms:2600}], // keep the loader up
  patch:[{match:u=>u.href===URL,replace:[[ANCHOR,ANCHOR+"window.__zoomBy=f=>sel.transition().duration(1100).ease(d3.easeCubicInOut).call(zoom.scaleBy,f);"]]}],
  watchText:['#name'],
  async run(h){
    const p=h.page;
    await p.waitForFunction(()=>!document.body.classList.contains('booting')&&!document.body.classList.contains('entering')&&document.getElementById('name').textContent.length>1,null,{timeout:120000*h.K});
    h.mark('ready');await h.wait(1200);
    h.mark('play');await p.click('#qplay');await h.wait(1500);
    // spin the globe: a slow steady drag west across the map
    const m=await h.rect('#map','map'),cx=m[0]+m[2]/2,cy=m[1]+m[3]/2;
    h.mark('spin');await h.drag(cx+300,cy+10,cx-300,cy-10,4600,{post:0});await h.wait(1400);
    await h.rect('#band','band');                        // where the scale sits in this layout
    // tags: switch view, zoom the graph so labels show, tap two tags
    h.mark('tags');await p.keyboard.press('v');await h.wait(1700);
    h.mark('zoom');await h.wheel(640,260,-120,6,110);await h.wait(2200);
    const PREF=['Jazz','Electronic','Reggae','Classical','Rock','Ambient','Country','Dance','Folk','House','Lounge','Pop'],done=[];
    const pick=()=>p.evaluate(([P,D])=>{const c=[];for(const n of document.querySelectorAll('#graph .node')){const t=n.textContent;if(!P.includes(t)||D.includes(t))continue;
      const r=(n.querySelector('.dot')||n).getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;if(x>260&&x<1020&&y>110&&y<430)c.push([P.indexOf(t),t,x,y])}
      c.sort((a,b)=>a[0]-b[0]);return c[0]||null},[PREF,done]);
    for(const k of ['tag1','tag2']){const c=await pick();if(!c)continue;done.push(c[1]);h.rects[k]=[c[2],c[3],c[1]];h.mark(k);await p.mouse.click(c[2],c[3]);await h.wait(2100)}
    h.mark('map');await p.keyboard.press('v');await h.wait(1600);
    // filter to african music
    h.mark('sheet');await p.click('#pull');await h.wait(1100);await h.rect('.sheet','sheet');
    h.mark('type');await h.type('afr');await h.wait(900);
    const row=await p.evaluate(()=>{const r=[...document.querySelectorAll('#results .row')].find(r=>r.textContent.startsWith('AfricaGenre'));const b=r.getBoundingClientRect();return [b.x,b.y,b.width,b.height]});h.rects.row=row;
    h.mark('tick');await p.mouse.click(row[0]+row[2]-30,row[1]+row[3]/2);await h.wait(1300);await h.rect('.dock','dock');
    h.mark('tune');await p.click('#go');await h.wait(2600);
    h.mark('zoom2');await p.evaluate(()=>window.__zoomBy(1.8));await h.wait(2600);
    const b=await h.rect('#band','band2');h.mark('slide');await h.drag(b[0]+b[2]*.64,b[1]+b[3]/2,b[0]+b[2]*.40,b[1]+b[3]/2,1400);await h.wait(2400);
    await h.rect('#saveBtn','save');await h.rect('#qplay','play2');
    h.mark('like');await p.click('#saveBtn');await h.wait(2800);
  }
};
