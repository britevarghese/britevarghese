#!/usr/bin/env python3
"""Speaks every line of the Kerala story and its streets, each character in a voice of their own, and packs them for the game.

  node lines.mjs > lines.json
  python speak.py cast                 a line or two in each voice: how high, how fast, how well a speech recogniser gets it, and who sounds most like them
  python speak.py speak [--only a,b] [--part 0/4]   -> clips/ (goes on where it left off; four at once: 0/4 .. 3/4; --redo 0.28: those got more wrong than that, again)
  python speak.py pack [--some: what there is so far] -> public/assets/voice/*.mp3 (each voice's clips end to end), index.json

The voices: Mozhi-TTS v4 (https://huggingface.co/nuhmanpk/mozhi-tts-v1, by Nuhman PK, CC BY-SA 4.0), a Malayalam voice model; its nine voices, and
blends of two of them. sounds.py tells it what to say, the words joined as people join them. Every clip is listened to by a separate Malayalam
speech recogniser (gvs/wav2vec2-large-xlsr-malayalam) and spoken another way if it can't make it out. Needs onnxruntime, transformers, torch,
scipy and ffmpeg; VOICE_DIR: where the voice (m/model.onnx, m/voices.npz, m/config.json), lines.json and the clips are."""
import json, os, re, subprocess, sys, time, unicodedata, zlib, numpy as np
from scipy.signal import butter, sosfiltfilt
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); from sounds import ipa, join
DIR = os.environ.get('VOICE_DIR', os.path.join(HERE, 'work')); TO = os.path.join(HERE, '../../public/assets/voice'); SR = 24000
# who: (voice, another it's blended with, how much of that one, how fast, how big a throat: under 1 deeper, over 1 lighter)
CAST = dict(leena=('Thara', None, 0, 1.06, 1.0), babu=('Arjun', None, 0, 1.06, 1.0), anitha=('Veena', None, 0, 1.06, 1.0), firoz=('Vishnu', None, 0, 1.06, 1.0),
            sajan=('Sooraj', None, 0, 1.12, 1.03), rajan=('Kannan', None, 0, 0.98, 0.95), shibu=('Manu', 'Sooraj', 0.35, 1.12, 1.05), nandini=('Nila', 'Thara', 0.35, 1.06, 0.94), mathew=('Kannan', 'Arjun', 0.5, 1.08, 1.0), biju=('Arjun', 'Manu', 0.45, 1.06, 0.96), unni=('Manu', 'Kannan', 0.4, 1.06, 1.02),
            you=('Manu', 'Arjun', 0.45, 1.06, 1.0), guard=('Kannan', 'Manu', 0.3, 1.02, 0.88), manager=('Kannan', 'Vishnu', 0.4, 1.1, 1.03), customer=('Kili', 'Veena', 0.5, 1.1, 1.0), m1=('Sooraj', 'Kannan', 0.35, 1.1, 1.0), m2=('Arjun', 'Vishnu', 0.4, 1.02, 0.94), f1=('Kili', None, 0, 1.08, 1.0), f2=('Veena', 'Thara', 0.5, 1.02, 0.96),
            # on the air: the hosts, the news, two for the adverts; the police: the control room and the loudspeaker
            nisha=('Kili', 'Thara', 0.4, 1.1, 1.02), maash=('Arjun', 'Kannan', 0.4, 0.96, 0.94), kaduku=('Sooraj', 'Arjun', 0.3, 1.14, 1.07), mazha=('Nila', 'Kili', 0.5, 0.97, 1.0), vartha=('Thara', 'Nila', 0.5, 1.06, 1.0), ad1=('Arjun', 'Manu', 0.3, 1.08, 1.02), ad2=('Kili', 'Nila', 0.35, 1.1, 1.03), control=('Nila', 'Veena', 0.5, 1.08, 1.0), officer=('Vishnu', 'Arjun', 0.45, 1.08, 0.92))
# a mood is what it does to the one voice of each sex that was taught it, done to the others too: how much of it
FELT = dict(angry=('angry', 0.75), afraid=('fearful', 0.8), sad=('sad', 0.75), happy=('happy', 0.65)); WOMEN = ('Thara', 'Nila', 'Veena', 'Kili')
_V = None; _LOW = butter(4, 62, 'highpass', fs=SR, output='sos')
def style(who, n, mood, end):
    P = _V[1]; a, b, k, _, _ = CAST[who]; at = lambda q: P[q][n - 1].reshape(1, 256); x = at(a) * (1 - k) + (at(b) * k if b else 0); of = 'Thara' if a in WOMEN else 'Arjun'
    if end == '?': x = x + (at(a + '-question') - at(a))
    elif end == '!' and not mood: x = x + (at(of + '-exclaim') - at(of)) * 0.8
    if mood in FELT: m, w = FELT[mood]; x = x + (at(f'{of}-{m}') - at(of)) * w
    return x.astype(np.float32)
def tight(x, most=0.17, left=0.11):
    """no long stops where there's no comma: a silence of more than `most` seconds is cut to `left`"""
    e = np.convolve(np.abs(x), np.ones(240) / 240, 'same'); q = np.concatenate([[False], e < e.max() * 0.06, [False]]); d = np.flatnonzero(q[1:] != q[:-1]).reshape(-1, 2); f = 120; up = np.linspace(0, 1, f)
    for a, b in d[::-1]:   # (from the back: what's before it stays where it is)
        if a == 0 or b == len(x) or b - a <= most * SR: continue
        k = int(left * SR / 2); l, r = x[:a + k + f].copy(), x[b - k:].copy(); l[-f:] = l[-f:] * (1 - up) + r[:f] * up; x = np.concatenate([l, r[f:]])
    return x
def voice(text, who, mood=None, how=2, slow=1.0):
    global _V
    if _V is None:
        import onnxruntime as ort; o = ort.SessionOptions(); o.intra_op_num_threads = o.inter_op_num_threads = int(os.environ.get('THREADS', 1))
        _V = ort.InferenceSession(f'{DIR}/m/model.onnx', o, providers=['CPUExecutionProvider']), np.load(f'{DIR}/m/voices.npz', allow_pickle=False), json.load(open(f'{DIR}/m/config.json'))['vocab']
    _, _, _, speed, throat = CAST[who]; X = []
    for q in re.split(r'(?<=[.?!…])\s+', text.strip()):
        s = join(ipa(q), how); ids = [_V[2][c] for c in s if c in _V[2]][:500]
        if not any(c.isalpha() for c in s): continue
        x = _V[0].run(['waveform'], {'input_ids': np.array([[0, *ids, 0]], np.int64), 'style': style(who, len(ids), mood, s[-1]), 'speed': np.array([speed * slow / throat], np.float32)})[0].reshape(-1)
        # (played slower or faster by the size of the throat: deeper or lighter, the timing made up for above)
        if abs(throat - 1) > 1e-3: n = int(len(x) / throat); x = np.interp(np.arange(n) * throat, np.arange(len(x)), x).astype(np.float32)
        # what's below any voice off (Kannan and Nila rumble at 20 to 30 Hz round the words, half a second of it, and it passed for speech), then the quiet ends
        x = sosfiltfilt(_LOW, x).astype(np.float32); e = np.convolve(np.abs(x), np.ones(240) / 240, 'same'); on = np.where(e > e.max() * 0.03)[0]; x = x[max(0, on[0] - 480):on[-1] + 960].copy() if len(on) else x
        x = x if re.search(r'[,;:…–—-]|\.\.', q.strip()[:-1]) else tight(x); X += [x, np.zeros(int(SR * 0.17), np.float32)]
    if not X: return np.zeros(int(SR * 0.3), np.float32)
    x = np.concatenate(X[:-1])
    # as loud as the others
    k = np.abs(x) > np.abs(x).max() * 0.05; x = x * (0.11 / (np.sqrt(np.mean(x[k] ** 2)) + 1e-9)); p = np.abs(x).max(); x = x if p < 0.95 else np.tanh(x * 1.05) * 0.95 / np.tanh(p * 1.05); f = 96; x[:f] *= np.linspace(0, 1, f); x[-f * 4:] *= np.linspace(1, 0, f * 4); return x.astype(np.float32)
# the ways it's tried, one after another, till the recogniser makes it out: as people talk; a little slower; the words less run together, and less
WAYS = [(2, 1.0), (2, 0.94), (1, 0.97), (1, 0.9), (0, 0.95)]
def line(P, who, mood=None, way=(2, 1.0)):
    """a line, phrase by phrase: the sound, and when each phrase ends"""
    out, ends, n = [], [], 0
    for i, q in enumerate(P):
        x = np.zeros(int(SR * 0.9), np.float32) if q['act'] or not re.search(r'[\u0d00-\u0d7f]', q['t']) else voice(q['t'], who, mood, *way); g = np.zeros(int(SR * (0.42 if q['rest'] else 0.17)) if i < len(P) - 1 else 0, np.float32); out += [x, g]; n += len(x) + len(g); ends.append(round(n / SR, 2))
    return np.concatenate(out), ends
_A = None
def heard(x):
    global _A
    import torch; from scipy.signal import resample_poly
    if _A is None: from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor; N = 'gvs/wav2vec2-large-xlsr-malayalam'; _A = Wav2Vec2Processor.from_pretrained(N), torch.ao.quantization.quantize_dynamic(Wav2Vec2ForCTC.from_pretrained(N).eval(), {torch.nn.Linear}, dtype=torch.qint8)   # (as good, in half the time)
    y = resample_poly(x, 2, 3).astype(np.float32); i = _A[0](y / (np.abs(y).max() + 1e-6), sampling_rate=16000, return_tensors='pt')
    with torch.no_grad(): return _A[0].batch_decode(_A[1](i.input_values).logits.argmax(-1))[0]
CH = {'ൻ': 'ന', 'ർ': 'ര', 'ൽ': 'ല', 'ൾ': 'ള', 'ൺ': 'ണ', 'ൿ': 'ക'}
def plain(s): return re.sub(r'[^\u0d02-\u0d4c\u0d57]', '', ''.join(CH.get(c, c) for c in unicodedata.normalize('NFC', s)))
def off(a, b):
    """how much of it was got wrong: letters changed, missing or added, of those there are"""
    a, b = plain(a), plain(b); d = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        p, d[0] = d[0], i
        for j, y in enumerate(b, 1): p, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, p + (x != y))
    return d[-1] / max(1, len(a))
def pitch(x):
    h, w, F, m = int(SR * 0.03), int(SR * 0.04), [], np.abs(x).max()
    for a in range(0, len(x) - w, h):
        q = x[a:a + w]
        if np.sqrt((q ** 2).mean()) < m * 0.08: continue
        q = q - q.mean(); c = np.fft.irfft(np.abs(np.fft.rfft(q, 2048)) ** 2)[:w]; lo, hi = SR // 420, SR // 65; k = lo + int(np.argmax(c[lo:hi]))
        if c[k] > 0.45 * c[0]: F.append(SR / k)
    return np.array(F or [1.0])
def lines(): return json.load(open(f'{DIR}/lines.json'))
if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'cast'; arg = lambda n, d=None: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
    if cmd == 'cast':
        L = lines(); only = arg('--only'); W = only.split(',') if only else list(CAST); E = {}; at, of = map(int, arg('--part', '0/1').split('/')); os.makedirs(f'{DIR}/cast', exist_ok=True)
        for w in W[at::of]:
            M = [l for l in L if l['v'] == w and 25 < sum(len(q['t']) for q in l['p']) < 90 and not l.get('m')][:int(arg('--n', 3))] or [l for l in L if l['v'] == w][:3]; c, n, t, X = [], 0, 0, []
            for l in M: x, _ = line(l['p'], w); c.append(off(' '.join(q['t'] for q in l['p']), heard(x))); n += len(plain(l['t'])); t += len(x) / SR; X.append(x)
            x = np.concatenate(X); f = pitch(x); h = np.abs(np.fft.rfft(x[:len(x) // 1024 * 1024].reshape(-1, 1024) * np.hanning(1024))); g = np.log(np.stack([h[:, i] .mean(1) for i in np.array_split(np.arange(4, 340), 40)]) + 1e-3); np.save(f'{DIR}/cast/{w}.npy', np.concatenate([g.mean(1), g.std(1), [np.log2(np.median(f)) * 8]]))
            print(f"{w:9} {CAST[w][0]:7}{(CAST[w][1] or ''):7} {np.median(f):4.0f} Hz (from {np.percentile(f, 10):.0f} to {np.percentile(f, 90):.0f})  {n / t:4.1f} letters/s  {np.mean(c) * 100:4.1f}% off", flush=True)
    elif cmd == 'speak':
        import torch; torch.set_num_threads(int(os.environ.get('THREADS', 1))); only = arg('--only'); a, b = map(int, arg('--part', '0/1').split('/')); L = [l for l in lines() if not only or l['v'] in only.split(',')][a::b]; redo = float(arg('--redo', 9)); t0 = time.time(); n = 0
        for l in L:
            d = f"{DIR}/clips/{l['v']}"; os.makedirs(d, exist_ok=True); f = f"{d}/{l['k']}"; T = ' '.join(q['t'] for q in l['p']).strip()
            old = json.load(open(f + '.json')) if os.path.exists(f + '.json') else None; old = old if old and old['p'] == l['p'] and old.get('m') == l.get('m') else None
            if old and old['off'] <= redo: continue
            best = None
            for k, way in enumerate(WAYS):
                x, ends = line(l['p'], l['v'], l.get('m') if k < 3 else None, way); short = len(plain(T)) <= 5; c = off(T, heard(x)) if not short else 0
                if best is None or c < best[0] - 0.04 * (k > 0): best = (c, x, ends)   # (another way only if it's clearly better)
                if c < (0.2 if k == 0 else 0.24): break
            c, x, ends = best
            if old and c >= old['off']: continue   # (no better)
            assert len(ends) == len(l['p']); r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '40k', '-write_xing', '0', '-id3v2_version', '0', f + '.mp3'], input=x.tobytes()); assert r.returncode == 0
            json.dump(dict(p=l['p'], t=l['t'], m=l.get('m'), off=round(c, 3), ends=ends), open(f + '.json', 'w'), ensure_ascii=False); n += 1
            if n % 100 == 0: print(l['v'], n, f'{time.time() - t0:.0f} s', flush=True)
        print('done', n, f'{time.time() - t0:.0f} s', flush=True)
    elif cmd == 'pack':
        os.makedirs(TO, exist_ok=True); I, all_, off_ = {}, 0, []
        for w in CAST:
            buf, X = bytearray(), {}
            for l in lines():
                if l['v'] != w: continue
                f = f"{DIR}/clips/{w}/{l['k']}"
                if '--some' in sys.argv and not (os.path.exists(f + '.json') and json.load(open(f + '.json'))['p'] == l['p']): continue
                j = json.load(open(f + '.json')); b = open(f + '.mp3', 'rb').read(); X[l['k']] = [len(buf), len(b)] + [round(e * 100) for e in j['ends']]; buf += b; all_ += j['ends'][-1]; off_.append((j['off'], w, j['t']))
            # (named by what's in it: a new recording is a new file, whatever a browser has kept)
            for o in os.listdir(TO):
                if re.fullmatch(w + r'\.[0-9a-f]{8}\.mp3', o): os.remove(os.path.join(TO, o))
            n = f'{w}.{zlib.crc32(buf):08x}.mp3'; open(os.path.join(TO, n), 'wb').write(buf); I[w] = dict(file=n, size=len(buf), lines=X)
        json.dump(I, open(os.path.join(TO, 'index.json'), 'w'), separators=(',', ':')); o = np.array([c for c, _, _ in off_]); print(f"{len(off_)} lines, {all_ / 60:.0f} minutes, {sum(v['size'] for v in I.values()) / 1e6:.1f} MB; letters got wrong by the recogniser: {o.mean() * 100:.1f}% on average, over a quarter in {(o > 0.25).sum()} lines"); print('\n'.join(f'  {c:.2f} {w}: {t}' for c, w, t in sorted(off_, reverse=True)[:12]))
