# Gunshots, explosions and gun handling from real recordings: the Free Firearm Sound Library (CC0, by Ben Jaszczak, Brian Nelson, Kevin Heras and Matthew Nanney),
# github.com/buddingmonkey/FreeFirearmsSFXLibrary. Usage: python tools/shots.py LIBRARY [check.npz]   LIBRARY holds the folders of "Master Tracks". Needs numpy, scipy and ffmpeg.
# Writes src/sounds/index.json and src/sounds/pack.bin. Each sound is balanced the way ears hear a gun outdoors: the crack, the weight behind it, and the echo.
import numpy as np, sys, json, subprocess, os
from scipy.signal import butter, sosfilt
from concurrent.futures import ThreadPoolExecutor
SR = 48000; LIB = sys.argv[1].rstrip('/') + '/'; OUT = os.path.join(os.path.dirname(__file__), '../src/sounds'); bank = {}; memo = {}; R = np.random.default_rng(7)
DIR = {'D': 'AR-15', 'U': 'SKS', 'T': 'Savage 10 .300 Blackout', 'X': 'Walther PPQ', 'A': '1911', 'O': 'Nova', 'W': 'Tikka', 'C': 'AK-47'}
f = lambda x, hz, kind, o=2: sosfilt(butter(o, hz, kind, fs=SR, output='sos'), x, axis=0)
def load(k):
    if k not in memo:
        p = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f'{LIB}{DIR[k[0]]}/{k}.wav', '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], stdout=subprocess.PIPE, check=True); memo[k] = f(np.frombuffer(p.stdout, np.float32).reshape(-1, 2).astype(float), 28, 'high')
    return memo[k]
def onsets(k, gap=.5, th=.3):  # where each bang in a recording starts
    m = abs(load(k)).max(1); n = 96; e = m[:len(m) // n * n].reshape(-1, n).max(1); out = []; last = -1e9
    for i in np.where(e > e.max() * th)[0]:
        if (i - last) * n > gap * SR: out.append(i * n + int(np.argmax(m[i * n:i * n + n] > e.max() * th)))
        last = i
    return out
def cut(k, n, d, rate=1, pre=.0012, gap=.5, th=.3):
    x = load(k); L = onsets(k, gap, th); i = L[n % len(L)]; a = max(0, i - int(pre * SR)); y = x[a:a + int(d * rate * SR) + 2].copy(); y /= abs(y).max(0) + 1e-9
    if rate != 1: t = np.arange(int(d * SR)) * rate; y = np.stack([np.interp(t, np.arange(len(y)), y[:, c], right=0) for c in (0, 1)], 1)
    y = y[:int(d * SR)]; return np.pad(y, ((0, int(d * SR) - len(y)), (0, 0)))
def squeeze(x, ratio, top=30, rel=.014):  # a microphone hears a spike and then almost nothing; ears hear the gas, the steel and the hills as well
    m = abs(x).max(1); e = np.zeros(len(m)); g = 0; k = np.exp(-1 / (rel * SR))
    for i in range(len(m)): g = max(m[i], g * k); e[i] = g
    w = int(.0008 * SR); e = np.convolve(np.pad(e, (w, w), 'edge'), np.ones(2 * w + 1) / (2 * w + 1), 'valid'); return x * np.minimum(10 ** (top / 20), np.maximum(e, 1e-6) ** (1 / ratio - 1))[:, None]
T = lambda n: np.arange(n) / SR
def fade(x, a, b): return x * np.clip((b - T(len(x))) / (b - a), 0, 1)[:, None] ** 1.5
def put(y, x, at=0, g=1): i = int(at * SR); n = min(len(x), len(y) - i); y[i:i + n] += x[:n] * g
def low(d, f0, drop, r): t = T(int(d * SR)); y = np.sin(2 * np.pi * (f0 * t + drop * .018 * (1 - np.exp(-t / .018)))) * np.minimum(1, t / .0012) * np.exp(-t / r); return np.stack([y, y], 1)  # the push in the chest that small microphones miss
EDGE = (120, 500, 2000, 5000)  # how much of a shot is deep, warm, hard, bright and hissing
def balance(x, want):
    n = int(.12 * SR); hz = np.fft.rfftfreq(n, 1 / SR); mask = [(hz >= a) & (hz < b) for a, b in zip((0, *EDGE), (*EDGE, 1e9))]
    for _ in range(12):
        F = (abs(np.fft.rfft(x[:n], axis=0)) ** 2).sum(1); have = np.array([F[m].sum() for m in mask]); g = np.clip((np.array(want) / (have / have.sum() + 1e-9)) ** .3, .5, 2); y = 0; rest = x
        for h, k in zip(EDGE, g): part = f(rest, h, 'low'); y = y + part * k; rest = rest - part
        x = y + rest * g[-1]; x = x / abs(x).max()
    return x
def drive(y, loud):  # presses the shot itself until its first 60 ms are this loud, in dB below full, before any echo is added
    y = y / abs(y).max(); g = 1
    while g < 40 and 20 * np.log10(np.sqrt((np.tanh(y * g)[:int(.06 * SR)] ** 2).mean()) / np.tanh(g)) < loud: g *= 1.06
    return np.tanh(y * g) / np.tanh(g)
def save(name, y, br, peak=.86): y = y / abs(y).max(); y[-480:] *= np.linspace(1, 0, 480)[:, None]; bank.setdefault(name, []).append(((y * peak).astype(np.float32), br))
OPEN = (.14, .31, .31, .17, .07)
# near and behind: the microphone by the gun and the one that heard the weight of it. echo: how loud the hills answer, over `d` seconds.
def bang(near, behind, d, *, sub, rate=1, tone=.8, ratio=2.7, echo=.3, want=OPEN, loud=-6):
    y = np.zeros((int(d * SR), 2)); b = squeeze(cut(*behind, d, rate), ratio); put(y, b); put(y, squeeze(cut(*near, d, rate), ratio), 0, tone); put(y, low(.4, *sub[:3]), .0004, sub[3]); y -= .3 * f(y, 7500, 'high', 1); y = fade(drive(balance(y, want), loud), .06, .2)
    t = T(len(y)); tail = f(squeeze(cut(*behind, d, rate), 3.2, 40, .05), (110, 2600), 'band', 1) * (np.clip((t - .02) / .06, 0, 1) * np.exp(-t / (d * .3)) * np.clip((d - t) / (d * .4), 0, 1))[:, None]; return y + tail / (abs(tail).max() + 1e-9) * echo * 1.3
P = lambda a, b, i: (((a, b)[i % 2]), i)
D27, D31, C, CB, W, WN, A, AN, O, ON, X, XN = ('D_27', 'D_29'), ('D_31', 'D_32'), ('C_25', 'C_28'), ('C_39', 'U_15'), ('W_26', 'W_28'), ('W_27', 'W_29'), ('A_35', 'A_36'), ('A_41', 'A_42'), ('O_18', 'O_20'), ('O_19', 'O_21'), ('X_38', 'X_40'), ('X_39', 'X_41')
GUNS = {  # name: near, behind, seconds, pitch, deep push (hertz, drop, length, loudness), echo, loudness, takes
    'rifle': (D31, D27, .75, 1, (56, 90, .03, .5), .26, -6, 4), 'heavy': (C, CB, .8, 1, (50, 95, .033, .6), .3, -5, 3), 'nomad': (C, CB, .8, .9, (46, 95, .036, .7), .3, -4.8, 3), 'battle': (WN, W, .85, 1.12, (48, 100, .036, .65), .34, -4.6, 3), 'lmg': (D31, CB, .75, .94, (50, 90, .032, .6), .28, -5.2, 4),
    'dmr': (WN, D27, 1, 1.04, (50, 95, .034, .6), .42, -4.6, 3), 'lever': (WN, O, 1.1, 1.05, (46, 100, .04, .7), .44, -4, 2), 'sniper': (WN, W, 1.6, .95, (44, 100, .045, .75), .6, -3.8, 3), 'fifty': (WN, W, 2, .72, (36, 100, .06, .95), .75, -3.4, 3),
    'shotgun': (ON, O, 1, 1, (47, 95, .039, .7), .4, -4.2, 3), 'twelve': (ON, O, .85, 1.1, (50, 95, .034, .6), .32, -4.2, 3), 'smg': (XN, X, .5, 1.08, (72, 80, .018, .4), .18, -6.6, 4), 'smg45': (AN, A, .55, 1.04, (60, 85, .024, .5), .2, -6, 4), 'pdw': (XN, X, .45, 1.22, (80, 80, .015, .35), .15, -7, 4), 'auto9': (XN, X, .42, 1.15, (76, 80, .016, .38), .15, -7, 4),
    'pistol': (XN, X, .5, 1, (68, 80, .02, .42), .2, -6.8, 3), 'heavyp': (AN, A, .7, .92, (54, 90, .028, .6), .3, -4.8, 3), 'magnum': (WN, A, .9, .96, (50, 95, .034, .65), .4, -4.3, 3), 'auto': (WN, W, .9, .74, (42, 100, .045, .8), .4, -4, 3)}
for n, (a, b, d, r, sub, echo, loud, k) in GUNS.items():
    for i in range(k): save(n, bang(P(*a, i), P(*b, i), d, sub=sub, rate=r, echo=echo, loud=loud), 88)
# Suppressed: gas and the bolt, no boom.
for i in range(3):
    y = np.zeros((int(.32 * SR), 2)); put(y, squeeze(cut(('X_42', 'X_44')[i % 2], i, .32), 2.6)); put(y, f(squeeze(cut(('X_38', 'X_40')[i % 2], i, .32), 2.6), 2600, 'low'), 0, .5); put(y, low(.2, 78, 60, .013), .0004, .3)
    for k, at, g in (('X_6', .024, .4), ('X_17', .058, .5)): put(y, fade(squeeze(f(cut(k, i, .12, 1, .002, .35), 600, 'high'), 1.7), .06, .12), at, g)
    save('quiet', fade(drive(balance(y - .3 * f(y, 6500, 'high', 1), (.1, .3, .27, .2, .13)), -9), .1, .3), 72, .62)
# Explosions: the biggest shots slowed right down, one after the other, under a deep push and falling dirt.
def blast(d, rates, sub, dirt, i):
    y = np.zeros((int(d * SR), 2)); at = 0
    for j, (k, r, g) in enumerate(rates): put(y, squeeze(cut(k, i + j, d, r), 3.4, 36, .04), at, g); at += .011 + .012 * j
    y = balance(y, (.16, .38, .29, .12, .05)); y = drive(y, -4); t = T(len(y)); y *= np.exp(-t / (d * .24))[:, None]; put(y, low(min(d, 1.4), *sub[:3]), .001, sub[3]); n = f(f(R.normal(size=y.shape), 1500, 'low', 1), 240, 'high', 1); xs = np.arange(0, d + .02, .012); grit = np.interp(t, xs, R.random(len(xs)) ** 5); return y + n * (grit * np.clip((t - .12) / .3, 0, 1) * np.exp(-t / (d * .3)))[:, None] * dirt
for i in range(3): save('boom', blast(2.5, [('O_18', .34, 1), ('W_26', .42, .8), ('O_20', .27, .6)], (34, 90, .16, .5), 1.6, i), 88)
for i in range(3): save('cannon', bang(P(*WN, i), P(*W, i), 2, rate=.5, sub=(34, 110, .08, .8), echo=.9, want=(.16, .38, .3, .12, .04), loud=-4), 88)
# Handling. at: when the loudest knock comes, so that it falls together with the hands.
def hand(k, n, d, at, ratio=1.6, th=.5): x = load(k); L = onsets(k, .4, th); a = L[n % len(L)] - int(at * SR); y = np.pad(x[max(0, a):a + int(d * SR)], ((max(0, -a), 0), (0, 0))); y = squeeze(y / (abs(y).max(0) + 1e-9), ratio, 18); return fade(f(y * np.clip(T(len(y)) / .008, 0, 1)[:, None], 90, 'high'), d * .6, d)
save('magOut', hand('D_5', 0, .3, .03), 56, .5); save('magIn', hand('D_4', 0, .26, .02), 56, .72); save('dry', hand('D_16', 0, .12, .002), 56, .45)
for i in range(3): save('shell', hand('O_3', i, .24, .05), 56, .55)
for i in range(2): y = np.zeros((int(.5 * SR), 2)); put(y, hand('O_4', i, .2, .07)); put(y, hand('O_5', i, .28, .06), .19); save('pump', y, 64, .72)
def enc(a): y, br = a; return subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libopus', '-b:a', f'{br}k', '-f', 'ogg', '-'], input=y.tobytes(), stdout=subprocess.PIPE, check=True).stdout
os.makedirs(OUT, exist_ok=True); idx = {}; pack = bytearray(); L = [(k, a) for k, v in bank.items() for a in v]
with ThreadPoolExecutor(4) as ex:
    for (k, _), b in zip(L, ex.map(enc, [a for _, a in L])): idx.setdefault(k, []).append([len(pack), len(b)]); pack += b
open(f'{OUT}/pack.bin', 'wb').write(pack); json.dump(idx, open(f'{OUT}/index.json', 'w'), separators=(',', ':')); print(len(L), 'sounds', len(pack) // 1024, 'KB')
if len(sys.argv) > 2: np.savez(sys.argv[2], **{f'{k}.{i}': a[0] for k, v in bank.items() for i, a in enumerate(v)})
