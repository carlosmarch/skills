# contact sheets, for looking before cutting and after rendering.
# python3 sheet.py take raw/main.json out.png [mark:offset ...]   frames of a take, labelled, e.g. ready:0.3 spin:2.5
#   with no points it samples every mark at +0.3 s
# python3 sheet.py film out.mp4 out.png [fps=2]                     a grid of a rendered film
# python3 sheet.py text raw/main.json [selector]                   the watched text changes, with app times
import json,sys,subprocess
from PIL import Image,ImageDraw
import numpy as np
mode=sys.argv[1]
if mode=='take':
  d=json.load(open(sys.argv[2]));M=dict(d['marks']);ts=np.array([f[0] for f in d['frames']])
  pts=[(p.split(':')[0],float(p.split(':')[1])) for p in sys.argv[4:]] or [(k,.3) for k,_ in d['marks']]
  cols=3;W,H=640,360;o=Image.new('RGB',(W*cols,H*((len(pts)+cols-1)//cols)))
  for i,(m,dt) in enumerate(pts):
    t=M[m]+dt*1000;j=max(0,int(np.searchsorted(ts,t,'right'))-1);im=Image.open(d['frames'][j][1]).convert('RGB').resize((W,H))
    ImageDraw.Draw(im).text((8,8),f'{m}{dt:+.2f}  {t/1000:.2f}s',fill=(255,90,30));o.paste(im,((i%cols)*W,(i//cols)*H))
  o.save(sys.argv[3]);print({k:round(v/1000,2) for k,v in M.items()});print(d.get('rects',{}))
elif mode=='film':
  fps=sys.argv[4] if len(sys.argv)>4 else '2'
  subprocess.run(['ffmpeg','-v','error','-y','-i',sys.argv[2],'-vf',f'fps={fps},scale=384:-1,tile=6x12','-frames:v','1',sys.argv[3]],check=True)
elif mode=='text':
  d=json.load(open(sys.argv[2]));sel=sys.argv[3] if len(sys.argv)>3 else None
  for k,t,v in d['log']:
    if k.startswith('text:') and (not sel or k=='text:'+sel):
      h=len(v)//2;v=v[:h] if len(v)%2==0 and v[:h]==v[h:] else v # a visible copy plus a screen-reader copy
      print(f'{t/1000:7.2f}  {v}')
    elif k=='src':print(f'{t/1000:7.2f}  [media] {v}')
