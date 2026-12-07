// device-frames video: composites a screen recording into a frame made with `frame.cjs --layers`.
// The recording is fitted to the screen rectangle, clipped by the same screen mask, and the hardware is laid on top.
//
// usage: node video.cjs <frame.json> <recording> <out.mp4|.webm|.mov> [--bg <hex>|transparent] [--fit cover|contain] [--crf 18]
//   frame.json comes from `node frame.cjs --device <id> --out frame.png --layers` (one device per frame).
//   --bg: background colour; default the frame's own (transparent frames need --bg or a .webm/.mov output)
//   transparent output: .webm (VP9 with alpha) or .mov (ProRes 4444). MP4/H.264 cannot carry alpha.
// After encoding it probes the file and prints codec, pixel format, size, duration and audio.
'use strict';
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const a=process.argv.slice(2),opt=(k,d)=>{const i=a.indexOf(k);return i<0?d:a[i+1]};
if(a.length<3){console.error('usage: node video.cjs <frame.json> <recording> <out> [--bg hex|transparent] [--fit cover|contain]');process.exit(2)}
const J=JSON.parse(fs.readFileSync(a[0],'utf8')),REC=a[1],OUT=path.resolve(a[2]),ext=path.extname(OUT).toLowerCase();
if(!J.layers){console.error('frame.json has no layers: render the frame with --layers');process.exit(2)}
if((J.screenRectsPx||[]).length!==1){console.error('video needs a frame with exactly one device');process.exit(2)}
const bg=opt('--bg',J.bg||'transparent'),fit=opt('--fit','cover'),crf=opt('--crf','18');
const alpha=bg==='transparent';
if(alpha&&!['.webm','.mov'].includes(ext)){console.error('transparent video needs .webm or .mov (MP4/H.264 has no alpha); or pass --bg <colour>');process.exit(2)}
const [CW,CH]=J.size,[SX,SY,SW,SH]=J.screenRectsPx[0];
const ev=n=>n+(n%2);                                                       // even sizes for 4:2:0 encoders
const probe=f=>JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',f]).toString());
const src=probe(REC),vs=src.streams.find(s=>s.codec_type==='video'),hasAudio=src.streams.some(s=>s.codec_type==='audio');
const ia=vs.width/vs.height,sa=SW/SH;
if(Math.abs(ia/sa-1)>0.005)console.error(fit==='cover'?`note: cropping ${((1-Math.min(ia/sa,sa/ia))*100).toFixed(1)}% of the recording ${ia>sa?'width':'height'} to fill the screen`:`note: letterboxing the recording (${ia.toFixed(3)} vs screen ${sa.toFixed(3)})`);
const fitF=fit==='contain'?`scale=${SW}:${SH}:force_original_aspect_ratio=decrease,pad=${SW}:${SH}:(ow-iw)/2:(oh-ih)/2:color=black`
  :`scale=${SW}:${SH}:force_original_aspect_ratio=increase,crop=${SW}:${SH}`;
const base=alpha?`color=c=black@0:s=${ev(CW)}x${ev(CH)},format=rgba`:`color=c=${bg.replace('#','0x')}:s=${ev(CW)}x${ev(CH)}`;
const graph=[`[0:v]${fitF},setsar=1,format=rgba,pad=${ev(CW)}:${ev(CH)}:${SX}:${SY}:color=black@0[s]`,
  `[1:v]format=rgba,pad=${ev(CW)}:${ev(CH)}:0:0:color=black@0,alphaextract[m]`,`[s][m]alphamerge[sc]`,
  `[2:v]format=rgba,pad=${ev(CW)}:${ev(CH)}:0:0:color=black@0[hw]`,
  `${base}[bg]`,`[bg][sc]overlay=shortest=1:format=auto[t]`,`[t][hw]overlay=shortest=1:format=auto,format=${alpha?(ext==='.mov'?'yuva444p10le':'yuva420p'):'yuv420p'}[v]`].join(';');
const enc=ext==='.mov'?['-c:v','prores_ks','-profile:v','4444','-vendor','apl0']:ext==='.webm'?['-c:v','libvpx-vp9','-crf',crf,'-b:v','0','-row-mt','1']:['-c:v','libx264','-crf',crf,'-preset','slow','-movflags','+faststart'];
const aud=hasAudio?['-map','0:a:0',...(ext==='.webm'?['-c:a','libopus']:ext==='.mov'?['-c:a','pcm_s16le']:['-c:a','aac','-b:a','160k'])]:[];
const fr=vs.avg_frame_rate&&vs.avg_frame_rate!=='0/0'?vs.avg_frame_rate:'30';
execFileSync('ffmpeg',['-y','-v','error','-i',REC,'-framerate',fr,'-loop','1','-i',J.layers.mask,'-framerate',fr,'-loop','1','-i',J.layers.frame,
  '-filter_complex',graph,'-map','[v]',...aud,'-r',fr,...enc,'-shortest',OUT],{stdio:'inherit'});
const p=probe(OUT),v=p.streams.find(s=>s.codec_type==='video');
// VP9 keeps alpha in side data: ffprobe shows yuv420p plus an alpha_mode tag
const alphaOk=!alpha||/yuva|4444/.test(v.pix_fmt+' '+(v.profile||''))||(v.tags&&v.tags.alpha_mode==='1');
console.log(JSON.stringify({out:OUT,codec:v.codec_name,profile:v.profile,pix_fmt:v.pix_fmt,alpha:alpha?alphaOk:false,size:[v.width,v.height],
  duration:+(+p.format.duration).toFixed(2),sourceDuration:+(+src.format.duration).toFixed(2),audio:p.streams.some(s=>s.codec_type==='audio')},null,2));
if(!alphaOk){console.error('expected an alpha channel and found none');process.exit(1)}
