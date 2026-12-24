#!/usr/bin/env python3
"""Speaks every line of the Kerala story and its streets, each character in a voice of their own, and packs them for the game.

  node lines.mjs > lines.json
  python speak.py cast                 a line or two in each voice: how high, how fast, how well a speech recogniser gets it
  python speak.py speak [--only a,b] [--part 0/3]   -> clips/ (goes on where it left off; three at once: 0/3, 1/3, 2/3; --redo 0.28: those got more wrong than that, again)
  python speak.py pack [--some: what there is so far] -> public/assets/voice/*.mp3 (each voice's clips end to end), index.json

The voices: Piper (https://github.com/OHF-Voice/piper1-gpl), its Malayalam voice 'google' (38 speakers), learnt from Google's
crowdsourced Malayalam recordings (https://openslr.org/63/, CC BY-SA 4.0). Every clip is listened to by a separate Malayalam
speech recogniser (gvs/wav2vec2-large-xlsr-malayalam) and spoken again if it can't make it out. Needs piper-tts, transformers,
torch, scipy and ffmpeg; VOICE_DIR: where the voice (google.onnx, google.onnx.json), lines.json and the clips are."""
import json, os, re, subprocess, sys, time, unicodedata, zlib, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); DIR = os.environ.get('VOICE_DIR', os.path.join(HERE, 'work')); TO = os.path.join(HERE, '../../public/assets/voice'); SR = 22050
# who: (speaker, how fast, how big a throat: under 1 deeper, over 1 lighter; how lively)
CAST = dict(leena=(13, 1.16, 0.99, 0.35), babu=(28, 0.92, 0.97, 0.45), firoz=(27, 0.92, 1.0, 0.45), sajan=(34, 1.0, 1.04, 0.6), anitha=(3, 1.06, 1.03, 0.6), rajan=(37, 0.86, 0.92, 0.4), shibu=(33, 1.2, 1.02, 0.7), nandini=(17, 0.95, 1.03, 0.35), mathew=(31, 1.1, 0.96, 0.45), biju=(21, 1.04, 1.0, 0.55), unni=(30, 0.84, 0.98, 0.35),
            you=(25, 0.95, 0.98, 0.4), guard=(22, 0.95, 0.94, 0.5), manager=(29, 0.95, 1.0, 0.5), customer=(10, 1.1, 1.0, 0.6), m1=(23, 0.92, 1.0, 0.45), m2=(22, 0.96, 0.95, 0.5), f1=(15, 1.04, 1.0, 0.55), f2=(2, 1.02, 0.95, 0.5),
            # on the air: the hosts, the news, two for the adverts; the police: the control room and the loudspeaker
            nisha=(12, 1.0, 1.03, 0.45), maash=(24, 0.84, 0.95, 0.45), kaduku=(26, 1.0, 1.04, 0.7), mazha=(9, 0.84, 1.02, 0.3), vartha=(4, 1.1, 1.0, 0.35), ad1=(32, 0.9, 0.98, 0.6), ad2=(8, 1.06, 1.0, 0.7), control=(5, 1.12, 1.0, 0.35), officer=(35, 0.98, 0.98, 0.6))
_V = None
def voice(text, who):
    global _V
    from piper_tts import PiperVoice, SynthesisConfig
    if _V is None:
        import onnxruntime as ort; o = ort.SessionOptions(); o.intra_op_num_threads = o.inter_op_num_threads = 1; f = f'{DIR}/m/google.onnx'
        _V = PiperVoice.load(f, f + '.json'); _V.session = ort.InferenceSession(f, o, providers=['CPUExecutionProvider'])
    spk, speed, throat, life = CAST[who]; x = np.concatenate([c.audio_float_array for c in _V.synthesize(text, SynthesisConfig(speaker_id=spk, length_scale=throat / speed, noise_scale=life, noise_w_scale=0.2 + life * 0.35, normalize_audio=False))])
    # (played slower or faster by the size of the throat: deeper or lighter, the timing made up for above)
    if abs(throat - 1) > 1e-3: n = int(len(x) / throat); x = np.interp(np.arange(n) * throat, np.arange(len(x)), x).astype(np.float32)
    # quiet ends off, and as loud as the others
    e = np.convolve(np.abs(x), np.ones(220) / 220, 'same'); on = np.where(e > e.max() * 0.03)[0]; x = x[max(0, on[0] - 330):on[-1] + 900] if len(on) else x
    k = np.abs(x) > np.abs(x).max() * 0.05; x = x * (0.11 / (np.sqrt(np.mean(x[k] ** 2)) + 1e-9)); p = np.abs(x).max(); x = x if p < 0.95 else np.tanh(x * 1.05) * 0.95 / np.tanh(p * 1.05); f = 90; x[:f] *= np.linspace(0, 1, f); x[-f * 4:] *= np.linspace(1, 0, f * 4); return x.astype(np.float32)
def line(P, who):
    """a line, phrase by phrase: the sound, and when each phrase ends"""
    out, ends, n = [], [], 0
    for i, q in enumerate(P):
        x = np.zeros(int(SR * 0.9), np.float32) if q['act'] or not re.search(r'[\u0d00-\u0d7f]', q['t']) else voice(q['t'], who); g = np.zeros(int(SR * (0.42 if q['rest'] else 0.13)) if i < len(P) - 1 else 0, np.float32); out += [x, g]; n += len(x) + len(g); ends.append(round(n / SR, 2))
    return np.concatenate(out), ends
_A = None
def heard(x):
    global _A
    import torch; from scipy.signal import resample_poly
    if _A is None: from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor; N = 'gvs/wav2vec2-large-xlsr-malayalam'; _A = Wav2Vec2Processor.from_pretrained(N), torch.ao.quantization.quantize_dynamic(Wav2Vec2ForCTC.from_pretrained(N).eval(), {torch.nn.Linear}, dtype=torch.qint8)   # (as good, in half the time)
    y = resample_poly(x, 320, 441).astype(np.float32); i = _A[0](y / (np.abs(y).max() + 1e-6), sampling_rate=16000, return_tensors='pt')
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
def lines(): return json.load(open(f'{DIR}/lines.json'))
if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'cast'; arg = lambda n, d=None: sys.argv[sys.argv.index(n) + 1] if n in sys.argv else d
    if cmd == 'cast':
        import pyworld as pw; L = lines(); only = arg('--only')
        for w in only.split(',') if only else CAST:
            M = [l for l in L if l['v'] == w and 25 < sum(len(q['t']) for q in l['p']) < 90][:int(arg('--n', 5))] or [l for l in L if l['v'] == w][:3]; c, f, n, t = [], [], 0, 0
            for l in M: x, _ = line(l['p'], w); c.append(off(' '.join(q['t'] for q in l['p']), heard(x))); g, _ = pw.dio(x.astype(np.float64), SR); f += list(g[g > 0]); n += sum(len(q['t']) for q in l['p']); t += len(x) / SR
            print(f"{w:9} speaker {CAST[w][0]:2}  {np.median(f):4.0f} Hz ({np.percentile(f, 90) / np.percentile(f, 10):.2f})  {n / t:4.1f} letters/s  {np.mean(c) * 100:4.1f}% off", flush=True)
    elif cmd == 'speak':
        import torch; torch.set_num_threads(1); only = arg('--only'); a, b = map(int, arg('--part', '0/1').split('/')); L = [l for l in lines() if not only or l['v'] in only.split(',')][a::b]; redo = float(arg('--redo', 9)); t0 = time.time(); n = 0
        for l in L:
            d = f"{DIR}/clips/{l['v']}"; os.makedirs(d, exist_ok=True); f = f"{d}/{l['k']}"; T = ' '.join(q['t'] for q in l['p']).strip()
            old = json.load(open(f + '.json')) if os.path.exists(f + '.json') else None; old = old if old and old['p'] == l['p'] else None
            if old and old['off'] <= redo: continue
            best = None
            for k in range(8 if old else 4):
                x, ends = line(l['p'], l['v']); c = off(T, heard(x)) if len(plain(T)) > 5 else 0
                if best is None or c < best[0]: best = (c, x, ends)
                if c < 0.16 or (k > 0 and c < 0.24): break
            c, x, ends = best
            if old and c >= old['off']: continue   # (no better)
            assert len(ends) == len(l['p']); r = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '32k', '-write_xing', '0', '-id3v2_version', '0', f + '.mp3'], input=x.tobytes()); assert r.returncode == 0
            json.dump(dict(p=l['p'], t=l['t'], off=round(c, 3), ends=ends), open(f + '.json', 'w'), ensure_ascii=False); n += 1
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
