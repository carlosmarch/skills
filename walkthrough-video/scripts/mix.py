#!/usr/bin/env python3
"""Mix narration into the recording: python3 mix.py <project-dir> [output.mp4]

Places voice/<id>.wav at each beat's logged time, normalises speech loudness,
adds a short fade in/out. Without voice files, it outputs the silent video."""
import json, os, subprocess, sys

d = os.path.abspath(sys.argv[1])
out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(d, 'video.mp4')
meta = json.load(open(os.path.join(d, 'beats.json')))
trim = meta.get('trimMs', 0) / 1000
raw = os.path.join(d, 'raw.mp4')
D = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', raw])) - trim
cmd = ['ffmpeg', '-loglevel', 'error', '-y', '-ss', str(trim), '-i', raw]
fl, n = [], 0
for x in meta['beats']:
    wav = os.path.join(d, 'voice', x['id'] + '.wav')
    if not os.path.exists(wav):
        print('no audio for', x['id']); continue
    ms = max(0, int(x['ms'] - trim * 1000))
    cmd += ['-i', wav]; n += 1
    fl.append(f"[{n}:a]aresample=48000,adelay={ms}|{ms}[a{n}]")
fl.append(f"[0:v]fade=t=in:st=0:d=0.4,fade=t=out:st={max(0, D - 1.2):.2f}:d=1.0[vout]")
maps = ['-map', '[vout]']
if n:
    fl.append(''.join(f'[a{i}]' for i in range(1, n + 1)) + f"amix=inputs={n}:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11,apad[aout]")
    maps += ['-map', '[aout]', '-c:a', 'aac', '-b:a', '160k', '-ac', '2']
cmd += ['-filter_complex', ';'.join(fl)] + maps + ['-t', f'{D:.2f}', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18',
        '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]
subprocess.run(cmd, check=True)
print(f'{out}  {D:.1f}s, {n} narration lines')
