"""Malayalam text -> the sounds the voice is told to make, with the words run together as people run them together.

The letter rules follow those of Mozhi-TTS (mozhi_tts/ml_g2p.py, MIT, Nuhman PK), whose voice was taught with them. The joining is ours: told of a
space after every written word the voice stopped at every one, and that's what made it a machine. Nobody says ഞാൻ | ഇവിടെ, they say ഞാനിവിടെ;
നീ എവിടെ is നീയെവിടെ, അത് എന്താ is അതെന്താ."""
import re, unicodedata
C = dict(zip('കഖഗഘങചഛജഝഞടഠഡഢണതഥദധനപഫബഭമയരറലളഴവശഷസഹ', "k kʰ ɡ ɡɦ ŋ ʧ ʧʰ ʤ ʤɦ ɲ ʈ ʈʰ ɖ ɖɦ ɳ t̪ t̪ʰ d̪ d̪ɦ n p f b bɦ m j ɾ r l ɭ ɻ ʋ ɕ ʂ s h".split()))
V = dict(zip('അആഇഈഉഊഋഎഏഐഒഓഔ', "a aː i iː u uː rɨ e eː ai o oː au".split()))
S = {'ാ': 'aː', 'ി': 'i', 'ീ': 'iː', 'ു': 'u', 'ൂ': 'uː', 'ൃ': 'rɨ', 'െ': 'e', 'േ': 'eː', 'ൈ': 'ai', 'ൊ': 'o', 'ോ': 'oː', 'ൌ': 'au', 'ൗ': 'au'}
H = {'ൺ': 'ɳ', 'ൻ': 'n', 'ർ': 'r', 'ൽ': 'l', 'ൾ': 'ɭ', 'ൿ': 'k'}
VIRAMA, JOINERS = '\u0d4d', ('\u200c', '\u200d')

def ipa(t):
    t = re.sub('ൻ' + VIRAMA + '?റ', 'ന' + VIRAMA + 'റ', unicodedata.normalize('NFC', t)); t = re.sub('നന്ദി(?!നി)', 'നന്നി', t)   # (as it's said; not Nandini)
    o, i, n = [], 0, len(t)
    while i < n:
        c = t[i]
        if c in C:
            if c in 'റന' and t[i + 1:i + 3] == VIRAMA + 'റ': o.append('tt' if c == 'റ' else 'nd'); i += 3
            else: o.append(C[c]); i += 1
            x = t[i] if i < n else ''
            if x and x in S: o.append(S[x]); i += 1
            elif x == VIRAMA:
                i += 1; a = t[i] if i < n else ''
                if a in JOINERS: i += 1
                elif not (a and (a in C or a in H)): o.append('ə')
            else: o.append('a')
        else: o.append(V.get(c) or S.get(c) or H.get(c) or ('m' if c == 'ം' else 'h' if c == 'ഃ' else c if c in ' ,.?!;:…' else '' if c == VIRAMA or c in JOINERS or c in '\'"“”‘’' else ' ')); i += 1
    return unicodedata.normalize('NFD', re.sub(r'\s+', ' ', ''.join(o)).strip())

def join(s, how=2, breath=34):
    """how 2: as people talk; one takes breath every so many sounds and at a comma. 1: only where a word begins with a vowel. 0: a gap after each word"""
    if not how: return s
    out, since = [], 0
    for w in s.split(' '):
        if not out: out, since = [w], len(w); continue
        p = out[-1]
        if p[-1] in ',.?!;:…' or not w[0].isalpha(): out.append(' ' + w); since = len(w); continue
        if w[0] in 'aeiou':
            if p[-1] == 'ə': out[-1] = p[:-1]; g = ''
            elif p[-1] in 'uo' or p.endswith(('uː', 'oː')): g = 'ʋ'
            elif p[-1] in 'iea' or p.endswith(('iː', 'eː', 'aː')): g = 'j'
            else: g = ''
            out.append(g + w); since += len(w)
        elif how == 2 and since + len(w) < breath: out.append(w); since += len(w)
        else: out.append(' ' + w); since = len(w)
    return ''.join(out)

if __name__ == '__main__':
    import sys
    for t in sys.argv[1:] or ['ഞാൻ ഇവിടെ ബസ് സ്റ്റോപ്പിൽ നിൽക്കുവാ.', 'നീ എവിടെയാ ഇപ്പൊ?', 'അത് എന്താ? എന്റെ കാറ്റ് പോയി.']: print(t, '|', ipa(t), '|', join(ipa(t)))
