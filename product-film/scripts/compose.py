# product-film compositor: cuts screenshot takes from record.js into a film, frame by frame, and pipes them to ffmpeg.
# usage: python3 compose.py film.json out.mp4        render the film (silent h264, CRF 14 master)
#        python3 compose.py film.json out.png 4.2    render one frame at 4.2 s, to check framing
# also writes out.mp4.json: the shots with their start times ('at').
import json,sys,subprocess,math,os
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from scipy.ndimage import uniform_filter1d

def hexrgb(h):h=h.lstrip('#');return tuple(int(h[i:i+2],16) for i in (0,2,4))
def cl(x):return max(0.,min(1.,x))
def sio(t):t=cl(t);return .5-.5*math.cos(math.pi*t)
def bez(x1,y1,x2,y2):
  # css cubic-bezier, solved for y at x
  def f(x):
    x=cl(x);lo,hi=0.,1.
    for _ in range(30):
      m=(lo+hi)/2;bx=3*(1-m)**2*m*x1+3*(1-m)*m*m*x2+m**3
      lo,hi=(m,hi) if bx<x else (lo,m)
    m=(lo+hi)/2;return 3*(1-m)**2*m*y1+3*(1-m)*m*m*y2+m**3
  return f
EASE=bez(.2,.8,.2,1)   # fast out, soft settle: match it to the product's own easing if it has one

class Film:
  def __init__(s,path):
    s.dir=os.path.dirname(os.path.abspath(path));d=json.load(open(path));s.d=d
    st=d.get('style',{});s.BG=hexrgb(st.get('bg','#161616'));s.INK=hexrgb(st.get('ink','#ecebe6'));s.MUTE=hexrgb(st.get('mute','#8d8b85'));s.ACC=hexrgb(st.get('accent','#ef5a1f'))
    rel=lambda p:p if os.path.isabs(p) else os.path.join(s.dir,p)
    s.F=rel(st['font']);s.FB=rel(st.get('fontBold',st['font']));s.logo=rel(st['logo']) if st.get('logo') else None;s.wordmark=st.get('wordmark');s.logoH=st.get('logoHeight',86)
    s.OW,s.OH=d.get('size',[1920,1080]);s.FPS=d.get('fps',30);s.RAW=rel(d.get('takes','raw'));s.shots=d['shots'];s.takes={};s.fonts={};s.masks={}
    T=0
    for sh in s.shots:sh['at']=T;T+=sh['dur']
    s.T=T
  # ---------- takes ----------
  def take(s,n):
    if n not in s.takes:
      d=json.load(open(f'{s.RAW}/{n}.json'));t=type('Take',(),{})();t.marks=dict(d['marks']);t.px=d['dsf'];t.vw,t.vh=d['viewport']['width'],d['viewport']['height']
      t.fr=[(f[0]/1000,f[1]) for f in d['frames']];t.ts=np.array([f[0] for f in t.fr]);t.c=(None,None);s.takes[n]=t
    return s.takes[n]
  def at(s,t,sec):
    i=max(0,int(np.searchsorted(t.ts,sec,'right'))-1);f=t.fr[i][1]
    if t.c[0]!=f:t.c=(f,Image.open(f).convert('RGB'))
    return t.c[1]
  def t0(s,sh):tk=s.take(sh['take']);return tk,tk.marks[sh['m']]/1000+sh.get('o',0)
  # ---------- drawing helpers ----------
  def blank(s):return Image.new('RGB',(s.OW,s.OH),s.BG)
  def font(s,p,z):
    if (p,z) not in s.fonts:s.fonts[(p,z)]=ImageFont.truetype(p,z)
    return s.fonts[(p,z)]
  def text(s,txt,fn,size,col):
    f=s.font(fn,size);l,t,r,b=f.getbbox(txt);pad=30;im=Image.new('RGBA',(int(r-l+pad*2),int(size*1.5+pad*2)),col+(0,))
    ImageDraw.Draw(im).text((pad-l,pad),txt,font=f,fill=col+(255,));return im
  def place(s,im,sp,x,y,a,blur=0):
    if a<=0:return
    if blur>.3:sp=sp.filter(ImageFilter.GaussianBlur(blur))
    if a<1:sp=sp.copy();sp.putalpha(sp.getchannel('A').point(lambda v:int(v*a)))
    im.paste(sp,(int(x),int(y)),sp)
  def inout(s,t,dur,i=.4,o=.35):
    # text fades and sharpens in while drifting up, then keeps drifting up as it goes
    a=EASE(t/i)*(1-sio((t-(dur-o))/o));dy=22*(1-EASE(t/i))-10*sio((t-(dur-o))/o);bl=8*(1-EASE(t/i))+6*sio((t-(dur-o))/o);return a,dy,bl
  def mask(s,shape,w,h,fe):
    # soft-edged window, so an isolated element never ends on a hard line
    k=(shape,w,h,fe)
    if k not in s.masks:
      yy,xx=np.mgrid[0:h,0:w].astype(np.float32)
      if shape=='circle':d=np.hypot(xx-w/2,yy-h/2)-min(w,h)/2
      else:
        r=min(w,h)*.18;qx=np.abs(xx-w/2)-(w/2-r);qy=np.abs(yy-h/2)-(h/2-r);d=np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r
      s.masks[k]=Image.fromarray((np.clip(-d/max(fe,1),0,1)**1.5*255).astype(np.uint8))
    return s.masks[k]
  def grab(s,tk,sec,r,scale):
    x,y,w,h=r;P=tk.px;W,H=max(1,int(w*scale)),max(1,int(h*scale))
    return s.at(tk,sec).resize((W,H),Image.LANCZOS,box=(x*P,y*P,(x+w)*P,(y+h)*P))
  # ---------- shot kinds ----------
  def crop(s,sh,t):
    # the whole ui, or a fixed 16:9 window of it: never a moving camera
    tk,t0=s.t0(sh);x,y,w=sh.get('r',[0,0,tk.vw]);h=w*s.OH/s.OW;x=max(0,min(x,tk.vw-w));y=max(0,min(y,tk.vh-h))
    return s.grab(tk,t0+t,[x,y,w,h],s.OW/w)
  def iso(s,sh,t):
    # one whole element lifted out of the ui onto the background, larger, with a soft edge
    tk,t0=s.t0(sh);src=s.grab(tk,t0+t,sh['r'],sh['s']);W,H=src.size;x,y=sh['r'][:2];sc=sh['s']
    if sh.get('erase'): # hide a neighbour that would otherwise be half in the window
      src=src.copy();d=ImageDraw.Draw(src)
      for ex,ey,ew,eh in sh['erase']:d.ellipse([(ex-x)*sc,(ey-y)*sc,(ex-x+ew)*sc,(ey-y+eh)*sc],fill=s.BG)
    if sh.get('gain') or sh.get('glow'):
      # lift faint greys (a loader drawn quietly on purpose) and let the accent glow a little
      a=np.asarray(src).astype(np.float32);bg=np.array(s.BG,np.float32);sat=a.max(2)-a.min(2)
      if sh.get('gain'):a=bg+(a-bg)*np.where(sat<30,sh['gain'],1.)[...,None]
      if sh.get('glow'):
        acc=np.array(s.ACC,np.float32);o=(np.abs(a-acc).sum(2)<90).astype(np.float32)
        gl=np.asarray(Image.fromarray((o*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(sh['glow']))).astype(np.float32)/255
        a=a+gl[...,None]*acc*sh.get('glowa',1.6)
      src=Image.fromarray(a.clip(0,255).astype(np.uint8))
    m=s.mask(sh.get('shape','rrect'),W,H,sh.get('fe',50))
    if sh.get('reveal'): # opens out from the centre
      k=EASE(t/sh['reveal']);xx=np.abs(np.arange(W)-W/2);r=np.clip((W/2*k+1-xx)/(W*.12),0,1)[None,:].repeat(H,0)
      m=Image.fromarray((np.asarray(m).astype(np.float32)*r).astype(np.uint8))
    im=s.blank();cx,cy=sh.get('c',(s.OW/2,s.OH/2));im.paste(src,(int(cx-W/2),int(cy-H/2)),m)
    for ly in sh.get('layers',[]):
      # a second element from the same moment, fading in where the product keeps it
      a=EASE((t-ly['at'])/ly.get('len',.5))
      if a<=0:continue
      li=s.grab(tk,t0+t,ly['r'],ly['s'])
      if a<1:li=li.filter(ImageFilter.GaussianBlur((1-a)*8))
      lm=s.mask('rrect',li.width,li.height,ly.get('fe',40)).point(lambda v:int(v*a))
      im.paste(li,(int(ly['c'][0]-li.width/2),int(ly['c'][1]-li.height/2+(1-a)*18)),lm)
    if sh.get('title'):
      ti=sh['title']
      if '_title' not in sh:sh['_title']=s.text(ti['text'],s.FB,ti.get('size',46),s.INK)
      a,dy,bl=s.inout(t-ti['at'],ti['dur']);sp=sh['_title'];s.place(im,sp,(s.OW-sp.width)/2,ti['y']+dy,a,bl)
    return im
  def caption(s,sh,t):
    im=s.blank()
    if '_sp' not in sh:sh['_sp']=s.text(sh['text'],s.F,sh.get('size',44),s.INK)
    sp=sh['_sp'];a,dy,bl=s.inout(t-.25,sh['dur']-.25);s.place(im,sp,(s.OW-sp.width)/2,(s.OH-sp.height)/2+dy,a,bl);return im
  def logo(s,sh,t):
    im=s.blank()
    if '_parts' not in sh:
      parts=[]
      if s.logo:lg=Image.open(s.logo).convert('RGBA');lg=lg.resize((int(lg.width*s.logoH/lg.height),s.logoH),Image.LANCZOS);parts.append(lg)
      if s.wordmark:parts.append(s.text(s.wordmark,s.FB,sh.get('size',62),s.INK))
      sh['_parts']=parts
    parts=sh['_parts'];gap=18;tw=sum(p.width for p in parts)+gap*(len(parts)-1)-(60 if s.wordmark else 0);x=(s.OW-tw)/2
    a,dy,bl=s.inout(t-.15,sh['dur']-.15,.7,.7);dy*=.4
    for i,p in enumerate(parts):
      isText=s.wordmark and i==len(parts)-1;s.place(im,p,x-(30 if isText else 0),s.OH/2-p.height/2+dy-(4 if isText else 0),a,bl);x+=p.width+gap
    return im
  # ---------- overlays ----------
  def names(s,im,sh,t):
    # names (stations, songs, places) the take passes, each fading in where it is and drifting off
    life=sh.get('life',1.25);z=sh.get('nsize',34)
    for i,(nt,txt,x,y) in enumerate(sh['names']):
      tt=t-nt
      if tt<0 or tt>life:continue
      k='_n%d'%i
      if k not in sh:
        sp=s.text(txt,s.F,z,s.INK);dot=Image.new('RGBA',(sp.width+26,sp.height),s.INK+(0,));dot.paste(sp,(26,0));cy=30+z*.62
        ImageDraw.Draw(dot).ellipse([24,cy-6,36,cy+6],fill=s.MUTE+(255,));sh[k]=dot
      a=EASE(tt/.35)*(1-sio((tt-(life-.4))/.4));dy=16*(1-EASE(tt/.35))-12*sio((tt-(life-.4))/.4);bl=7*(1-EASE(tt/.35))+5*sio((tt-(life-.4))/.4)
      s.place(im,sh[k],x*s.OW/1280-sh[k].width/2,y*s.OH/720+dy,a*.92,bl)
  def shot(s,sh,t):
    im=getattr(s,sh['kind'])(sh,t)
    if 'names' in sh:im=im.copy();s.names(im,sh,t)
    return im
  # ---------- the cut ----------
  def frame(s,T):
    i=max(j for j,x in enumerate(s.shots) if x['at']<=T or j==0);sh=s.shots[i];t=T-sh['at']
    im=s.shot(sh,t);tr=sh.get('tr','cut');tl=sh.get('tl',.36)
    if i>0 and t<tl and tr!='cut':
      pv=s.shots[i-1];pi=s.shot(pv,T-pv['at']);k=t/tl
      if tr=='push':
        # the next shot pushes the last one out, eased, with a little motion blur
        dx,dy=sh.get('dir',(1,0));e=EASE(k);v=EASE(min(1,k+1/s.FPS/tl))-e
        ox,oy=int(round(dx*s.OW*e)),int(round(dy*s.OH*e));c=s.blank();c.paste(pi,(-ox,-oy));c.paste(im,(dx*s.OW-ox,dy*s.OH-oy))
        sp=int(v*(s.OW if dx else s.OH)*.6)
        if sp>2:c=Image.fromarray(uniform_filter1d(np.asarray(c).astype(np.float32),sp,axis=1 if dx else 0,mode='nearest').astype(np.uint8))
        im=c
      elif tr=='fade': # a blur dissolve
        a=EASE(k);b=(1-a)*12;x=im.filter(ImageFilter.GaussianBlur(b)) if b>.5 else im;im=Image.blend(pi,x,a)
    fi,fo=sh.get('in',0),sh.get('out',0)
    if fi and t<fi:im=Image.blend(s.blank(),im,EASE(t/fi))
    if fo and t>sh['dur']-fo:im=Image.blend(im,s.blank(),sio((t-(sh['dur']-fo))/fo))
    return im

def main(spec,out,only=None):
  F=Film(spec)
  if only is not None:F.frame(float(only)).save(out);return
  p=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s',f'{F.OW}x{F.OH}','-r',str(F.FPS),'-i','-',
    '-c:v','libx264','-preset','slow','-crf','14','-pix_fmt','yuv420p','-movflags','+faststart',out],stdin=subprocess.PIPE)
  for i in range(round(F.T*F.FPS)):p.stdin.write(F.frame(i/F.FPS).tobytes())
  p.stdin.close();p.wait()
  json.dump({'shots':[{k:v for k,v in x.items() if not k.startswith('_')} for x in F.shots],'total':F.T},open(out+'.json','w'),indent=1);print('film',round(F.T,2),'s')
if __name__=='__main__':main(sys.argv[1],sys.argv[2],sys.argv[3] if len(sys.argv)>3 else None)
