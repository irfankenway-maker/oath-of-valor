"""Records every line from lines.mjs with the free Kokoro speech model and packs them into public/voice/.
Needs: pip install kokoro-onnx, the kokoro-v1.0.int8.onnx and voices-v1.0.bin files from its GitHub releases, and ffmpeg.
Usage: node tools/lines.mjs | python tools/voices.py MODEL_DIR [--all]"""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from kokoro_onnx import Kokoro
d = sys.argv[1]; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/voice'); os.makedirs(out, exist_ok=True)
k = Kokoro(f'{d}/kokoro-v1.0.int8.onnx', f'{d}/voices-v1.0.bin')
CAST = {'a': ('bm_george', 1.05, 'en-gb'), '0': ('am_michael', 1.22, 'en-us'), '1': ('bm_lewis', 1.2, 'en-gb'), '2': ('af_sarah', 1.22, 'en-us')}
RADIO = 'highpass=f=380,lowpass=f=3300,acompressor=threshold=-24dB:ratio=6:makeup=8,asoftclip=type=tanh,loudnorm=I=-17:TP=-2'
ANN = 'highpass=f=110,acompressor=threshold=-20dB:ratio=4:makeup=5,aecho=0.8:0.6:38:0.16,loudnorm=I=-16:TP=-1.5'
def rec(l):
    v, s, lang = CAST[l['v']]; a, sr = k.create(l['t'].replace('UAV', 'U A V'), voice=v, speed=s, lang=lang)
    p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', ANN if l['v'] == 'a' else RADIO, '-ar', '48000', '-c:a', 'libopus', '-b:a', '28k' if l['v'] == 'a' else '22k', '-f', 'ogg', '-'], input=a.astype('<f4').tobytes(), stdout=subprocess.PIPE, check=True)
    return p.stdout
lines = json.load(sys.stdin); index = {}; pack = bytearray(); old, data = {}, b''
if '--all' not in sys.argv and os.path.exists(f'{out}/index.json'): old, data = json.load(open(f'{out}/index.json')), open(f'{out}/pack.bin', 'rb').read() # lines recorded before are kept; --all records everything again
def get(l): at = old.get(f"{l['v']}|{l['t']}"); return data[at[0]:at[0] + at[1]] if at else rec(l)
with ThreadPoolExecutor(3) as ex:
    for l, b in zip(lines, ex.map(get, lines)): index[f"{l['v']}|{l['t']}"] = [len(pack), len(b)]; pack += b
open(f'{out}/pack.bin', 'wb').write(pack); json.dump(index, open(f'{out}/index.json', 'w'), separators=(',', ':'))
print(len(lines), 'lines', len(pack) // 1024, 'KB')
