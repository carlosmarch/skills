#!/usr/bin/env python3
"""Generate narration: python3 -I tts.py <project-dir> [line-id ...]

Reads <project-dir>/voice/script.json ({"line-id": "text", ...}), writes voice/<id>.wav,
voice/durations.json and voice/engine.json. With line ids, regenerates only those lines.

Engine: Kokoro, a natural voice that runs offline once set up (scripts/setup-tts.sh). Run this with the
Kokoro venv's python (~/.cache/kokoro/venv/bin/python), or any python that can import kokoro_onnx.
If Kokoro can't run, no audio is written and engine.json says "none": lib.cjs then burns in captions.
A robotic voice is worse than captions, so ffmpeg's flite is only used when asked for (ENGINE=flite),
e.g. for a rough timing pass; captions stay on over it.

Env: KOKORO_DIR (default ~/.cache/kokoro), VOICE (kokoro default af_heart, flite default slt),
SPEED (default 1.1), LANG_CODE (kokoro, default en-us).
voice/lexicon.json respells brand names and jargon for the voice only."""
import json, os, subprocess, sys, wave

d = os.path.join(os.path.abspath(sys.argv[1]), 'voice')
lines = json.load(open(os.path.join(d, 'script.json')))
keys = sys.argv[2:] or list(lines)
durf = os.path.join(d, 'durations.json')
dur = json.load(open(durf)) if os.path.exists(durf) else {}
speed = float(os.environ.get('SPEED', '1.1'))
# voice/lexicon.json: {"Welle": "Vella", "SaaS": "sass"} respells words for the voice only; captions keep the script
lexf = os.path.join(d, 'lexicon.json')
lex = json.load(open(lexf)) if os.path.exists(lexf) else {}
import re
def spoken(text):
    for w, say_as in lex.items():
        text = re.sub(r'(?<![\w-])' + re.escape(w) + r'(?![\w-])', say_as, text)
    return text
want = os.environ.get('ENGINE', '')


def kokoro():
    import soundfile as sf
    from kokoro_onnx import Kokoro
    K = os.environ.get('KOKORO_DIR', os.path.expanduser('~/.cache/kokoro'))
    k = Kokoro(os.path.join(K, 'kokoro.onnx'), os.path.join(K, 'voices.bin'))
    def say(key, text):
        s, sr = k.create(text, voice=os.environ.get('VOICE', 'af_heart'), speed=speed, lang=os.environ.get('LANG_CODE', 'en-us'))
        sf.write(os.path.join(d, key + '.wav'), s, sr)
        return len(s) / sr
    return say


def flite():
    if 'flite' not in subprocess.run(['ffmpeg', '-hide_banner', '-filters'], capture_output=True, text=True).stdout:
        raise RuntimeError('ffmpeg has no flite filter')
    voice = os.environ.get('VOICE', 'slt')
    def say(key, text):
        tf = os.path.join(d, key + '.txt'); open(tf, 'w').write(text)
        out = os.path.join(d, key + '.wav')
        esc = tf.replace('\\', '\\\\').replace(':', '\\:').replace("'", "\\'")
        # slightly quicker, warmer and with a short tail so lines don't clip
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', f"flite=textfile='{esc}':voice={voice}",
                        '-af', f'atempo={speed:.2f},highpass=f=90,lowpass=f=7000,apad=pad_dur=0.15', '-ar', '24000', out], check=True)
        os.remove(tf)
        with wave.open(out) as w:
            return w.getnframes() / w.getframerate()
    return say


engine, say = 'none', None
for name, make in (('kokoro', kokoro), ('flite', flite)):
    if (want or 'kokoro') != name:
        continue
    try:
        say, engine = make(), name
        break
    except Exception as e:
        print(f'{name}: not available ({type(e).__name__}: {e})'.splitlines()[0])

if say:
    for key in keys:
        dur[key] = round(say(key, spoken(lines[key])), 3)
        print(f'{key}: {dur[key]}s')
    dur = {key: dur[key] for key in lines if key in dur}  # keep script order, drop removed lines
    json.dump(dur, open(durf, 'w'), indent=1)
    print(f'total {sum(dur.values()):.1f}s with {engine}')
else:
    print('Kokoro is not set up here: no audio, the video will use captions. Set it up with setup-tts.sh and run this again with its python.')
    for key in lines:  # drop audio from an earlier engine so it isn't mixed in
        w = os.path.join(d, key + '.wav')
        if os.path.exists(w): os.remove(w)
json.dump({'engine': engine}, open(os.path.join(d, 'engine.json'), 'w'))
