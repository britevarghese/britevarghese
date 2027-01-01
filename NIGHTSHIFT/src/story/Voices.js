// What the people of the Kerala story say when you talk to them: the first words that come to each, in their own voice:
// [Malayalam, English]. Their lives, and all the rest they have to say, are in Lives.js; Folk.js is everybody else's; who
// says what, and when, is decided in ai/Mind.js.
//   TALKS    the talks the story hangs on, as a tree: what's said, and what you can say to it
//   VOICES   each one's answers by what you're on about (about(): Malayalam, English, or Malayalam in English letters)
//   STREET   anybody else's

// ---- the story's talks. say: their line; opts: yours, and where each leads; told: what the story needed has been said
export const TALKS = {
  photo_firoz: {
    start: { say: ['ഇരിക്ക്. ചായ പറയാം. ... ഇങ്ങള് എന്നെ സംശയിച്ചിട്ടാ വന്നത്, അല്ലേ?', 'Sit. I\'ll order tea. ... You\'ve come because you suspect me, no?'], mood: 'wary', opts: [
      [['എല്ലാരോടും ചോദിക്കുന്നുണ്ട് ഫിറോസ്ക്കാ. ഇങ്ങളോട് മാത്രമല്ല.', "I'm asking everybody, Firozka. Not only you."], 'fair'], [['മാത്യുവിന് ആരാ വിവരം കൊടുക്കുന്നേ?', 'Who is feeding Mathew?'], 'who'], [['വിവരം വിൽക്കലല്ലേ ഇങ്ങളെ പണി?', "Selling information is your job, isn't it?"], 'hurt']] },
    fair: { say: ['അതെനിക്കിഷ്ടായി. നേരെ ചോദിച്ചാൽ നേരെ പറയും. ഞാനാണെങ്കിൽ ഇങ്ങള് ഇപ്പോ ഇവിടെ ഇരിക്കൂലല്ലോ.', "I like that. Ask me straight, I'll answer straight. If it were me, you wouldn't be sitting here now."], mood: 'warm', gesture: 'nod', trust: 3, opts: [[['പിന്നെ ആരാ?', 'Then who is it?'], 'calls'], [['ഇങ്ങൾക്കെന്തോ അറിയാം.', 'You know something.'], 'calls']] },
    who: { say: ['പേര് ഞാൻ പറയൂല. പേര് പറഞ്ഞാ പിന്നെ തിരിച്ചെടുക്കാൻ പറ്റൂല. പക്ഷേ ഒരു കാര്യം പറയാം.', "I won't say a name. A name you can't take back. But I can tell you one thing."], mood: 'wary', gesture: 'shake', opts: [[['പറ.', 'Tell me.'], 'calls'], [['ഒരു ചെറിയ സൂചന മതി.', 'A small hint will do.'], 'calls']] },
    hurt: { say: ['വിൽക്കും. പക്ഷേ ചങ്ങായിമാരെ വിൽക്കൂല. ആ വ്യത്യാസം മനസ്സിലാവൂലെങ്കിൽ ചായ കുടിച്ചിട്ട് പൊയ്ക്കോ.', "I sell it, yes. Not my friends. If you can't tell the difference, drink your tea and go."], mood: 'angry', gesture: 'annoyed', trust: -4, opts: [[['ക്ഷമിക്ക്. എനിക്ക് വേറെ വഴിയില്ല.', "Forgive me. I've nowhere else to turn."], 'calls'], [['എന്നാ തെളിയിക്ക്.', 'Then prove it.'], 'calls']] },
    calls: { say: ['എല്ലാ ചൊവ്വാഴ്ചയും രാത്രി ഒമ്പതുമണിക്ക് മാത്യുവിന്റെ പോലീസുകാരന് ഒരു കോൾ വരും. ലാൻഡ്‌ലൈനീന്ന്. താവക്കരേന്ന്. സ്റ്റേഷനിലെ ചായക്കാരൻ പയ്യൻ പറഞ്ഞതാ.', "Every Tuesday, nine at night, Mathew's constable gets a call. From a landline. In Thavakkara. The tea boy at the station told me."], mood: 'wary', told: 'calls', opts: [[['താവക്കരയിൽ ഇപ്പഴും ലാൻഡ്‌ലൈനുള്ളത് ആർക്കാ...', 'Who in Thavakkara still has a landline...'], 'end'], [['നന്ദി ഫിറോസ്ക്കാ.', 'Thank you, Firozka.'], 'end']] },
    end: { say: ['ഞാനൊന്നും പറഞ്ഞിട്ടില്ല. ഇങ്ങളൊന്നും കേട്ടിട്ടുമില്ല. പതുക്കെ പോ ട്ടോ.', "I said nothing. You heard nothing. Go gently."], mood: 'sad', gesture: 'nod', leave: true },
  },
  photo_anitha: {
    start: { say: ['നോക്കട്ടെ. ... ഉം. മുപ്പത്തയ്യായിരത്തിന്റെ പെയിന്റ് പണി. ബാബുവേട്ടൻ തന്നെ. എന്താ പ്രശ്നം?', "Let me look. ... Hm. A thirty-five-thousand-rupee paint job. Babu's, no doubt. What's the trouble?"], mood: 'calm', opts: [
      [['ഈ ഫോട്ടോയിൽ വേറെന്താ കാണുന്നേ?', 'What else do you see in it?'], 'look'], [['ഇത് മാത്യുവിന്റെ കൈയിലുണ്ട്.', 'Mathew has this.'], 'mathew'], [['ഇത് എടുത്തത് ചേച്ചിയാണോ?', 'Did you take it?'], 'me']] },
    mathew: { say: ['അയ്യോ. അപ്പോ ഇത് വണ്ടിക്കച്ചവടമല്ല. ഇങ്ങ് താ, ശരിക്കൊന്ന് നോക്കട്ടെ.', "Ayyo. Then this isn't about selling cars. Give it here, let me look properly."], mood: 'afraid', gesture: 'shock', opts: [[['എവിടുന്നാ എടുത്തതെന്ന് പറയാമോ?', 'Can you tell where it was taken from?'], 'look']] },
    me: { say: ['(ചിരിക്കുന്നു) ഞാനാ എടുത്തതെങ്കിൽ നമ്പർ പ്ലേറ്റ് കൂടി കിട്ടിയേനെ. അത് വിട്. ഇതിലൊരു കാര്യമുണ്ട്.', "(laughs) If I'd taken it you'd see the number plate as well. Leave that. There's something here."], mood: 'amused', gesture: 'laugh', trust: -1, opts: [[['എന്താ?', 'What?'], 'look']] },
    look: { say: ['കണ്ടോ, വണ്ടീടെ റൂഫ് കാണാം. പെയിന്റ് നനവ് മാറിയിട്ടില്ല. ഇത് റോഡീന്നല്ല, മുകളീന്നാ. വെൽഡിങ് ബെഞ്ചിന്റെ മുകളിലെ ആ ഓഫീസ് മുറീടെ ജനലില്ലേ, അവിടുന്ന്.', "See, you can see the roof. The paint's still wet. This wasn't from the road, it's from above. That little office window over the welding bench: from there."], mood: 'wary', gesture: 'point', told: 'angle', opts: [[['ആ മുറിയുടെ താക്കോൽ ആരുടെ കൈയിലാ?', 'Who has the key to that room?'], 'key'], [['ഉറപ്പാണോ?', 'Are you sure?'], 'sure']] },
    key: { say: ['അത് നിനക്കും അറിയാം, എനിക്കും അറിയാം. ഞാൻ പറയില്ല. ... ആ മനുഷ്യന് എന്തോ പറ്റിയിട്ടുണ്ട് ഡ്രൈവറേ. ദേഷ്യപ്പെടുന്നതിനുമുമ്പ് ചോദിക്ക്.', "You know that, and I know that. I won't say it. ... Something has happened to that man, driver. Ask before you get angry."], mood: 'sad', leave: true },
    sure: { say: ['വർഷം ഇരുന്നൂറ് വണ്ടി നോക്കുന്ന കണ്ണാ ഇത്. ഉറപ്പാ. ഇനി ആ മുറിയിൽ കേറാൻ ആർക്കാ പറ്റുകാന്ന് നീ തന്നെ ആലോചിക്ക്.', "These eyes look at two hundred cars a year. I'm sure. Now think for yourself who can get into that room."], mood: 'sad', leave: true },
  },
  photo_babu: {
    start: { say: ['വന്നോ. ഇരിക്ക്, ചായ ഇട്ടിട്ടുണ്ട്. ബെൻസേ, മാറിക്കെട അങ്ങോട്ട്! ... എന്താ ഈ നേരത്ത്?', "You've come. Sit, there's tea on. Benz, get out of the way! ... What brings you at this hour?"], mood: 'wary', opts: [
      [['ബാബുവേട്ടാ, ഈ ഫോട്ടോ ഇവിടുന്ന് എടുത്തതാ.', 'Babuetta, this photo was taken from here.'], 'photo'], [['സുഖമാണോ ബാബുവേട്ടാ? ക്ഷീണിച്ചല്ലോ.', 'Are you all right, Babuetta? You look worn out.'], 'tired'], [['ഉണ്ണി എവിടെയാ?', "Where's Unni?"], 'unni']] },
    photo: { say: ['ഇവിടുന്നോ? ... വല്ലവരും മതില് ചാടി വന്ന് എടുത്തതായിരിക്കും. ഈ ക്ലച്ച് പ്ലേറ്റിന്റെ വില നീ കേട്ടോ? നാലായിരത്തി ഇരുന്നൂറ്!', "From here? ... Somebody must have jumped the wall. Did you hear what a clutch plate costs now? Four thousand two hundred!"], mood: 'afraid', gesture: 'shake', opts: [[['ഓഫീസ് മുറിയിൽ നിന്നാ ബാബുവേട്ടാ. താക്കോൽ നിങ്ങടെ കൈയിലല്ലേ.', 'From the office, Babuetta. You have the key.'], 'key'], [['വിഷയം മാറ്റല്ലേ.', "Don't change the subject."], 'key']] },
    tired: { say: ['വയസ്സായില്ലേ. ഉറക്കം ശരിയാവുന്നില്ല. എഞ്ചിൻ പഴയതായാ ഒച്ച കൂടും, അത്രേയുള്ളൂ.', "I'm old. I don't sleep. An old engine makes more noise, that's all."], mood: 'sad', trust: 2, opts: [[['ഉണ്ണി വിളിക്കാറില്ലേ?', "Doesn't Unni call?"], 'unni'], [['എന്തോ ഒളിക്കുന്നുണ്ട് നിങ്ങൾ.', "You're hiding something."], 'key']] },
    key: { say: ['താക്കോൽ... താക്കോൽ ആണിയിൽ തൂക്കിയിടലാ. ആർക്കും എടുക്കാം. നീ എന്താ പറഞ്ഞുവരുന്നേ? ഞാനോ?', "The key... the key hangs on a nail. Anybody can take it. What are you saying? Me?"], mood: 'afraid', gesture: 'shock', opts: [[['ഞാനൊന്നും പറഞ്ഞില്ല. ഉണ്ണിക്ക് സുഖമാണോ?', "I didn't say anything. Is Unni well?"], 'unni'], [['ഫോണിൽ ചൊവ്വാഴ്ച ആരെയാ വിളിക്കുന്നേ?', 'Who do you ring on Tuesdays?'], 'unni']] },
    unni: { say: ['ഓൻ ബാംഗ്ലൂരാ. തിരക്കാ. ... വിളിച്ചിട്ട് നാൽപ്പത് ദിവസായി. നാൽപ്പത്. (ചായഗ്ലാസ് താഴെ വെക്കുന്നു) നീ പോ. എനിക്ക് പണിയുണ്ട്.', "He's in Bangalore. Busy. ... It's forty days since he called. Forty. (puts the glass down) Go now. I have work."], mood: 'sad', told: 'unni', trust: 2, leave: true },
  },
  nandini_deal: {
    start: { say: ['ചായ വേണോ? ... ഒരു ചോദ്യം. ഫോർട്ട് റോഡിൽ റോഡ് മുറിച്ചുകടന്ന ഒരാൾക്കുവേണ്ടി നിങ്ങൾ ബ്രേക്ക് ചവിട്ടി. പിന്നിൽ പോലീസുണ്ടായിട്ടും. എന്തിന്?', "Tea? ... One question. On Fort Road you braked for somebody crossing. With the police right behind you. Why?"], mood: 'calm', opts: [
      [['പിന്നെ ഇടിക്കാൻ പറ്റുമോ?', 'What was I to do, run them over?'], 'good'], [['അത് ഞാനല്ല.', "That wasn't me."], 'lie'], [['മാഡത്തിന് എന്താ വേണ്ടത്?', 'What do you want, madam?'], 'deal']] },
    good: { say: ['ഉം. എന്റെ കൂടെയുള്ള പലരും ആ ചോദ്യത്തിന് വേറെ ഉത്തരം പറയും. നമുക്ക് കാര്യത്തിലേക്ക് വരാം.', "Hm. Several people who work for me would answer that differently. Let's get to it."], mood: 'warm', gesture: 'nod', trust: 6, opts: [[['പറയൂ.', 'Go on.'], 'deal']] },
    lie: { say: ['തീർച്ചയായും. നിങ്ങളെപ്പോലെയിരിക്കുന്ന, നിങ്ങളെപ്പോലെ ഓടിക്കുന്ന, നിങ്ങളുടെ ഷർട്ടിട്ട മറ്റാരോ. ... സാരമില്ല.', "Of course. Somebody else with your face, your driving and your shirt. ... Never mind."], mood: 'amused', trust: -2, opts: [[['എന്താ കാര്യം?', 'What is it about?'], 'deal']] },
    deal: { say: ['പുതിയതെരുവിനും കാൽടെക്സിനും ഇടയിൽ നാല് കടകൾ. നാല് കണക്കുബുക്കുകൾ. മാത്യുവിന്റെ ആളുകൾ മാറ്റുന്നതിനുമുമ്പ് അത് എനിക്ക് തരൂ. ആ പച്ച സ്കോർപിയോ എവിടുന്ന് വന്നെന്ന് ഞാൻ ചോദിക്കില്ല.', "Four shops, between Puthiyatheru and Caltex. Four account books. Bring them to me before Mathew's men move them, and I won't ask where that green Scorpio came from."], mood: 'calm', told: 'deal', opts: [[['നിങ്ങളെ ഞാനെങ്ങനെ വിശ്വസിക്കും?', 'How can I trust you?'], 'trust'], [['സമ്മതിച്ചു.', 'Agreed.'], 'yes']] },
    trust: { say: ['വിശ്വസിക്കണ്ട. എനിക്കും നിങ്ങളെ വിശ്വാസമില്ല. പക്ഷേ രണ്ടുപേർക്കും വേണ്ടത് ഒരേ കാര്യമാണ്. അത് മതി.', "Don't. I don't trust you either. But we both want the same thing. That will do."], mood: 'calm', leave: true },
    yes: { say: ['നന്നായി. ഹെൽമെറ്റ് വെക്കണം. ... തമാശയല്ല.', 'Good. And wear a helmet. ... That was not a joke.'], mood: 'amused', leave: true },
  },
};

// ---- what you're on about, from what you wrote: Malayalam, English, Malayalam in English letters. (the first that fits)
const ABOUT = [
  ['danger', /ചാവണം|മരിക്കണം|ആത്മഹത്യ|ജീവിക്കണ്ട|ആത്മഹത്യ|kill(?:ing)? my ?self|suicid|(?:want|wanna|going|ready) (?:to|2) die|wanna die|end(?:ing)? (?:my life|it all)|take my (?:own )?life|hurt(?:ing)? my ?self|cut(?:ting)? my ?self|wish i (?:was|were) (?:dead|never born)|if i (?:was|were) (?:dead|gone)|better off (?:dead|without me)|don'?t (?:want|wanna) (?:to )?(?:live|be alive|exist)|no reason to live|^\W*kms\W*$|\bcha+(?:v|k)a+nam|marikk?anam|marikk?an thon|jeevikk?and?a\b|jeevikk?an (?:vayya|thonn?unn?il)|aa?th?mahath?ya/i],
  ['bye', /പോട്ടെ|പിന്നെ കാണാ|ബൈ|പോകുന്നു|\bbye\b|see you|pinne kaan|pinne kan|pott?e|pokunnu/i],
  ['thanks', /നന്ദി|താങ്ക്|thank|nandi|nanni/i],
  ['sorry', /ക്ഷമ|സോറി|മാപ്പ്|sorry|kshama|maappu|mappu/i],
  ['how', /സുഖ|എങ്ങനെ ?യുണ്ട്|എന്തൊക്കെയുണ്ട്|വിശേഷം|ക്ഷീണ|how are|how'?s life|sugham|sukham|sughano|sukhamano|enthokke|visesham|vishesham/i],
  ['police', /പോലീസ|മാത്യു|എസ് ?\.? ?ഐ|police|mathew|mathyu|cop\b/i],
  ['family', /കുടുംബ|അമ്മ|അച്ഛ|മക്കൾ|മകൻ|മകൾ|ഭാര്യ|ഭർത്താ|കല്യാണ|വീട്ട|family|mother|father|\bson\b|daughter|wife|husband|married|amma|achan|achhan|makan|makal|veett?il|kalyan/i],
  ['money', /കാശ|പണം|പൈസ|ലക്ഷ|കടം|money|cash|loan|rupee|kaash|kash|panam|paisa|laksham/i],
  ['work', /ജോലി|പണി|\bjob\b|work|joli|pani\b|business/i],
  ['who', /ആരാ|പേര|നിങ്ങളെപ്പറ്റി|who are|your name|about you|aaraa|aara\b|peru|perentha/i],
  ['food', /ചായ|ബിരിയാണി|ഭക്ഷണ|വിശക്ക|കഴിച്ച|tea|biriyani|biryani|food|hungry|eat|chaya|kazhich/i],
  ['joke', /തമാശ|ചിരി|joke|funny|thamasha|chiri/i],
  ['rude', /പോടാ|പോടീ|മിണ്ടാതിരി|വൃത്തികെട്ട|മണ്ട|പട്ടി|shut up|idiot|stupid|get lost|poda|podi|mandan|patti\b/i],
  ['hi', /^\W*(ഹായ്|ഹലോ|നമസ്കാര|നമസ്തേ|എടോ|ഹേയ്|hi|hello|hey|namask|namaste)/i],
];
const WHO = [['leena', /ലീന|leena/i], ['babu', /ബാബു|babu/i], ['firoz', /ഫിറോസ്|firoz|firos/i], ['sajan', /സജ|sajan/i], ['anitha', /അനിത|anitha|anita/i], ['rajan', /രാജ|rajan|rajet/i], ['shibu', /ഷിബു|കടുവ|shibu|tiger|kaduva/i], ['nandini', /നന്ദിനി|nandini/i], ['biju', /ബിജു|biju/i], ['unni', /ഉണ്ണി|unni/i], ['mathew', /മാത്യു|mathew/i]];
export function about(text, me) {
  const t = String(text || ''); if (ABOUT[0][1].test(t)) return 'danger';
  const w = WHO.find(([id, re]) => id !== me && re.test(t)); if (w) return `@${w[0]}`;
  return (ABOUT.find(([, re]) => re.test(t)) || ['else'])[0];
}

// (somebody playing who means it: the story stops, and it's said plainly. And what they may say to that)
export const DANGER_SAY = [{ ml: 'നന്ദി. ഞാൻ ഒരാളോട് സംസാരിക്കാം.', en: "Thank you. I'll talk to someone." }, { ml: 'ഞാൻ ഓക്കെയാ. കളിയിൽ പറഞ്ഞതാ.', en: "I'm all right. I only meant it in the game." }];
export const DANGER = ['ഒരു നിമിഷം. കളി അവിടെ നിൽക്കട്ടെ. നീ ശരിക്കും വിഷമത്തിലാണെങ്കിൽ, ഇപ്പോൾത്തന്നെ വിശ്വാസമുള്ള ഒരാളോട് പറയ്. അല്ലെങ്കിൽ ടെലി-മനസ് 14416-ലേക്ക് വിളിക്ക്, രാവും പകലും ആളുണ്ട്, പൈസ വേണ്ട. നീ ഒറ്റയ്ക്കല്ല.', "One moment. Leave the game aside. If you are really in trouble yourself, tell someone you trust, now. Or call Tele-MANAS on 14416 (India, free, day and night), or your local emergency number. You're not alone."];

export const VOICES = {
  leena: {
    hi: [['പറ ഡ്രൈവർ.', 'Yes, driver.'], ['വന്നോ. ആരെങ്കിലും പിന്നാലെ വന്നിട്ടുണ്ടോ?', 'You came. Did anyone follow you?']],
    how: [['ഉറങ്ങിയിട്ടില്ല. പക്ഷേ അത് പുതിയ കാര്യമല്ല.', "I haven't slept. But that's nothing new."], ['ജീവനോടെയുണ്ട്. നീയോ?', 'Alive. You?']],
    who: [['ഒമ്പത് കൊല്ലം ഞാൻ ബാങ്കിലായിരുന്നു. ഉള്ളിൽ നിന്ന് നോക്കിയാൽ കൊള്ള വേറെ തരത്തിലാ.', 'I was nine years in a bank. From the inside, robbery looks different.']],
    work: [['പണി വരുമ്പോൾ ഞാൻ വിളിക്കും. വെറുതെ ഇരിക്കാനും പഠിക്കണം ഡ്രൈവർ.', "When there's work I'll call. Learn to sit still too, driver."]],
    family: [['ചേച്ചി മസ്കറ്റിലാ. ഞാൻ ഇൻഷുറൻസ് വിൽക്കുകയാണെന്നാ അവളുടെ വിചാരം. ... അച്ഛന്റെ കാര്യം വേറൊരു ദിവസം.', 'My sister is in Muscat. She thinks I sell insurance. ... My father, some other day.']],
    money: [['കാശ് ആർക്കും തികയില്ല. തികയുമെന്ന് തോന്നുന്ന ദിവസം സൂക്ഷിക്കണം.', "Money is never enough for anyone. Be careful the day you think it is."]],
    police: [['പോലീസുകാരെ എനിക്ക് പേടിയില്ല. ക്യൂവിനെയാ പേടി.', "I'm not afraid of policemen. I'm afraid of queues."]],
    food: [['കഴിച്ചോന്ന് ചോദിക്കാൻ ഒരാളുള്ളത് നല്ലതാ. കഴിച്ചു. കള്ളമാ.', "It's good to have somebody who asks if I've eaten. I have. That's a lie."]],
    joke: [['ഞാൻ ചിരിക്കാറുണ്ട്. ചൊവ്വാഴ്ചകളിൽ.', 'I do laugh. On Tuesdays.']],
    thanks: [['നന്ദി വേണ്ട. ബ്രേക്ക് ചവിട്ടാതിരുന്നാൽ മതി.', "Don't thank me. Just don't touch the brake."]], sorry: [['തെറ്റ് പറ്റും. രണ്ടാമത് പറ്റരുത്.', 'Mistakes happen. Not twice.']],
    rude: [['ഒന്നുകൂടി പറ. പതുക്കെ.', 'Say that again. Slowly.']], bye: [['പോയിട്ട് വാ. കണ്ണാടി നോക്കിക്കൊണ്ട് ഓടിക്ക്.', 'Go on, then. Drive with an eye on the mirror.']],
    '@babu': [['എനിക്ക് ഒന്നുമില്ലാതിരുന്ന കാലത്ത് ചോറ് തന്നത് ബാബുവേട്ടനാ.', 'When I had nothing, it was Babuettan who fed me.']], '@sajan': [['അവനെ ഞാൻ വഴക്ക് പറയും. വേറെ ആരും പറയണ്ട.', "I scold him. Nobody else needs to."]], '@firoz': [['ഫിറോസ് കള്ളം പറയില്ല. പക്ഷേ പറയാത്തത് എന്താണെന്ന് ചോദിക്കണം.', "Firoz doesn't lie. But you must ask what he left out."]], '@shibu': [['ഒച്ചയുള്ള വണ്ടിയിലിരിക്കുന്ന കുട്ടി.', 'A child in a loud car.']], '@nandini': [['സത്യസന്ധയായ പോലീസ്. അതാ ഏറ്റവും അപകടം.', 'An honest officer. That is the most dangerous kind.']],
    else: [['ഉം. ആലോചിക്കട്ടെ.', 'Hm. Let me think about that.'], ['എന്തിനാ ചോദിക്കുന്നേ?', 'Why do you ask?'], ['ഫോണിൽ ഇതൊന്നും പറയരുത്.', 'Never say things like that on a phone.']],
  },
  babu: {
    hi: [['ആ, വന്നോ! ചായ വെക്കട്ടെ?', "Ah, you've come! Shall I put the tea on?"], ['വണ്ടീടെ ഒച്ച കേട്ടപ്പഴേ മനസ്സിലായി നീയാന്ന്. ടൈമിങ് നോക്കണം ട്ടോ.', "I knew it was you from the engine. That timing needs looking at."]],
    how: [['നടന്നുപോണു. പഴയ വണ്ടിയല്ലേ, തള്ളിയാ സ്റ്റാർട്ടാവും.', "Getting along. An old car, you know: push it and it starts."]],
    who: [['നാൽപ്പത് കൊല്ലായി വണ്ടീന്റെ അടീല് കിടക്കുന്നു. മുഖം കണ്ടാ ആളെ മനസ്സിലാവൂല, ടയറ് കണ്ടാ മനസ്സിലാവും.', "Forty years I've lain under cars. I don't know people by their faces. I know them by their tyres."]],
    work: [['പണിയുണ്ട്, കാശില്ല. അതാ വർക്ക്‌ഷോപ്പ്.', "Plenty of work, no money. That's a workshop for you."]],
    family: [['പ്രേമ പോയിട്ട് എട്ട് കൊല്ലായി. ഉണ്ണി... ഓൻ ഓന്റെ വഴിക്ക്. ചായ ആറും, കുടിക്ക്.', "It's eight years since Prema went. Unni... he goes his own way. Drink, it's getting cold."]],
    money: [['കാശോ? ആ ടിന്നില് നോക്ക്. നട്ടും ബോൾട്ടുമേ കാണൂ.', "Money? Look in that tin. You'll find nuts and bolts."]],
    police: [['ആ പേര് ഇവിടെ പറയണ്ട. ചായ പിരിയും.', "Don't say that name in here. It'll curdle the milk."]],
    food: [['പഴംപൊരിയുണ്ട്. സജൻ വരുന്നതിനുമുമ്പ് എടുത്തോ.', "There's pazhampori. Take it before Sajan gets here."]],
    joke: [['ബെൻസ് എന്ന് പേരിട്ട നായ ഇപ്പഴും നടന്നാ പോണേ.', 'I named the dog Benz, and he still goes everywhere on foot.']],
    thanks: [['ഓ, നന്ദി! അതുകൊണ്ട് ഗ്രീസ് വാങ്ങാൻ പറ്റ്വോ?', 'Oh, thanks! Can I buy grease with it?']], sorry: [['സാരല്ല. ചളുങ്ങിയത് നിവർത്താം.', 'Never mind. A dent can be beaten out.']],
    rude: [['വായില് ഓയില് ഒഴിക്കണോ ഞാൻ?', 'Shall I pour some oil in that mouth?']], bye: [['പതുക്കെ പോ കേട്ടോ. ... പതുക്കെ പോവൂലാന്നറിയാം.', "Go slowly, all right? ... I know you won't."]],
    '@leena': [['ഓള് മോളെപ്പോലെയാ. അതുകൊണ്ടാ മുഖത്ത് നോക്കാൻ പറ്റാത്തെ.', "She's like a daughter to me. That's why I can't look her in the face."]], '@sajan': [['ആ ചെക്കൻ... നല്ലോനാ. ഓന് ഒന്നും പറ്റരുതായിരുന്നു.', "That boy... he's a good one. Nothing should have happened to him."]], '@unni': [['ഉണ്ണി ചെറുപ്പത്തില് റേഡിയോ അഴിച്ച് പണിയും. ഒരു സ്ക്രൂ എപ്പഴും ബാക്കിയാവും.', "Little Unni used to take radios apart. There was always one screw left over."]], '@anitha': [['ഓള് എനിക്ക് ഒരു ക്ലച്ചിന്റെ കാശ് തരാനുണ്ട്. ഓർമ്മിപ്പിച്ചേക്ക്.', 'She owes me for a clutch. Remind her.']],
    else: [['ആ സ്പാനറിങ്ങ് എടുത്തേ. ... എന്താ പറഞ്ഞേ?', 'Pass me that spanner. ... What did you say?'], ['അതൊക്കെ വിട്. ചായ കുടിക്ക്.', 'Leave all that. Drink your tea.'], ['ഒച്ച കേട്ടാ അറിയാം, എവിടെയോ ഒരു നട്ട് ലൂസാ.', "I can hear it. There's a nut loose somewhere."]],
  },
  firoz: {
    hi: [['ആ, ഇങ്ങളെത്തന്നെ കാണണമായിരുന്നു. ഇരിക്ക്, ഒരു ചായ.', 'Just the one I wanted. Sit, a tea.'], ['ഇങ്ങള് വരുമെന്ന് ഒരാള് പറഞ്ഞിരുന്നു.', 'Somebody told me you were coming.']],
    how: [['വയറ് മാത്രം ചതിക്കുന്നുണ്ട്. ബാക്കിയൊക്കെ നടക്കും.', 'The stomach betrays me; the rest manages.']], who: [['ഷാർജയില് പതിനഞ്ച് കൊല്ലം. അവിടെ പഠിച്ചത് ഒന്നേയുള്ളൂ: ആരെ വിളിക്കണമെന്ന്.', 'Fifteen years in Sharjah. I learnt one thing there: whom to call.']],
    work: [['ഞാനൊന്നും ചെയ്യൂല. ആളുകളെ തമ്മില് പരിചയപ്പെടുത്തും. അത്രേയുള്ളൂ.', "I don't do anything. I introduce people to each other. That's all."]], family: [['മൂന്ന് പെൺമക്കളാ. മൂത്തോൾക്ക് കണക്കിന് മുപ്പത്തിയൊന്ന്. മാത്യുവിനെക്കാൾ എനിക്ക് പേടി ആ കടലാസിനെയാ.', "Three daughters. The eldest got thirty-one in maths. That paper scares me more than Mathew."]],
    money: [['കാശ് വെള്ളം പോലെയാ. പിടിച്ചുവെച്ചാ ചീയും.', 'Money is like water. Hold on to it and it goes bad.']], police: [['പേര് പറയണ്ട. "ആ വലിയ മീൻ" എന്ന് പറഞ്ഞാ മതി.', 'No names. Just say "that big fish".']],
    food: [['ഇവിടത്തെ കല്ലുമ്മക്കായ കഴിക്കാതെ പോയാ ഇങ്ങള് അഴീക്കോട് വന്നിട്ടില്ല.', "If you go without eating the mussels here, you haven't been to Azhikode."]], joke: [['ഒരു കഥ പറയാം. ... അല്ലെങ്കിൽ വേണ്ട, അതിലെ ആള് അപ്പുറത്തിരിപ്പുണ്ട്.', "I'll tell you a story. ... No, better not, the man in it is sitting over there."]],
    thanks: [['നന്ദി ഞാൻ എഴുതിവെക്കും. പലിശയില്ല.', "I'll write the thanks down. No interest."]], sorry: [['മനുഷ്യരല്ലേ. ചായ തണുക്കുന്നതിനുമുമ്പ് മറക്കാം.', "We're only people. Forgotten before the tea gets cold."]], rude: [['അങ്ങനെ പറഞ്ഞോർക്കൊക്കെ പിന്നെ എന്റെ ഒരു ഉപകാരം വേണ്ടിവന്നിട്ടുണ്ട്.', 'Everyone who ever spoke to me like that needed a favour later.']], bye: [['പതുക്കെ പോ. തിരക്കുള്ളോരെയാ പിടിക്കുക.', "Go gently. It's the ones in a hurry who get caught."]],
    '@leena': [['ഓര് കണക്ക് കൂട്ടിയാ തെറ്റൂല. അതാ എനിക്ക് പേടി.', "When she does her sums, they're right. That's what frightens me."]], '@babu': [['പണ്ട് മോന്റെ കാര്യം പറഞ്ഞാ നിർത്തൂല. ഇപ്പോ മിണ്ടുന്നേയില്ല. ശ്രദ്ധിച്ചിട്ടുണ്ടോ ഇങ്ങള്?', 'Once he never stopped talking about his son. Now he never mentions him. Have you noticed?']], '@nandini': [['ആ ഓഫീസറെ വാങ്ങാൻ പറ്റൂല. ഞാൻ വില ചോദിച്ചുനോക്കിയതാ.', "That officer can't be bought. I did ask the price."]],
    else: [['അതൊരു നല്ല ചോദ്യാ. ഉത്തരത്തിന് വിലയുണ്ട്.', "That's a good question. The answer has a price."], ['ചുമരിന് ചെവിയുണ്ട്. ഈ ചായക്കടയ്ക്ക് നാലെണ്ണമുണ്ട്.', 'Walls have ears. This tea shop has four.'], ['അന്വേഷിക്കാം. രണ്ട് ദിവസം താ.', "I'll ask about. Give me two days."]],
  },
  sajan: {
    hi: [['മച്ചാനേ! സീൻ എന്താ?', "Machane! What's the scene?"], ['നീയോ! ഞാൻ ഇപ്പോ നിന്നെ ഓർത്തതേയുള്ളൂ. കടം ചോദിക്കാനല്ല ട്ടോ.', "You! I was just thinking of you. Not to borrow money."]],
    how: [['പൊളി! വിശക്കുന്നുണ്ട്, പക്ഷേ അത് എപ്പഴും ഉള്ളതാ.', "Great! I'm hungry, but I'm always hungry."]], who: [['ടവറിൽ കേറലായിരുന്നു പണി. നൂറ്റമ്പതടി മുകളീന്ന് കണ്ണൂര് കാണണം മച്ചാനേ!', 'I used to climb towers. You should see Kannur from a hundred and fifty feet up!']],
    work: [['ലീനേച്ചി വിളിക്കുമ്പോ ഓടും. ബാക്കി സമയം ഉറങ്ങും.', 'When Leenechi calls, I run. The rest of the time I sleep.']], family: [['അച്ഛൻ തെയ്യക്കാരനാ. അറുപത്തിയാറാം വയസ്സിലും തീയിൽ ചാടും. ... ഞാൻ ഓടിപ്പോയതാ അവിടുന്ന്.', 'My father is a theyyam dancer. Sixty-six, and he still jumps into the fire. ... I ran away from that.']],
    money: [['ഒരു സെക്കൻഡ് ഹാൻഡ് ബുള്ളറ്റ്. അത്രേ എനിക്ക് വേണ്ടൂ. എൺപത്തയ്യായിരം!', "One second-hand Bullet. That's all I want. Eighty-five thousand!"]], police: [['അന്ന് പുഴാതി ഗേറ്റിൽ... എന്നെ എങ്ങനെ മനസ്സിലായി അവർക്ക്? ഞാനത് ഇപ്പഴും ആലോചിക്കും.', 'That day at the Puzhathi gate... how did they know me? I still think about it.']],
    food: [['ബിരിയാണിയോ? എവിടെ? എപ്പോ? ഞാൻ വണ്ടിയിലുണ്ട്!', "Biryani? Where? When? I'm already in the car!"]], joke: [['ഒരു പോലീസുകാരൻ എന്നോട് ലൈസൻസ് ചോദിച്ചു. ഞാൻ പറഞ്ഞു, ഇന്നലെ നിങ്ങള് തന്നെയല്ലേ എടുത്തേ!', "A policeman asked for my licence. I said, didn't you take it yourself yesterday!"]],
    thanks: [['നന്ദി പറയല്ലേ, എനിക്ക് കരച്ചിൽ വരും.', "Don't say thank you, I'll cry."]], sorry: [['വിട് മച്ചാനേ. ഒരു പൊറോട്ടേല് തീരുന്ന പ്രശ്നമേയുള്ളൂ.', "Forget it. It's nothing one porotta won't settle."]], rude: [['അയ്യോ, ഡയലോഗ്! എഴുതി വെക്കട്ടെ.', 'Ooh, dialogue! Let me write that down.']], bye: [['ഓക്കേ മച്ചാനേ, പിന്നെ പിടിക്കാം!', 'Okay machane, catch you later!']],
    '@leena': [['ലീനേച്ചി പറഞ്ഞാ കടലിലും ചാടും. ചാടിയിട്ട് വഴക്കും കേൾക്കും.', "If Leenechi says so I'll jump in the sea. And then get scolded for jumping."]], '@babu': [['ബാബുവേട്ടന്റെ പഴംപൊരി! ഈയിടെ എന്നെ കണ്ടാ മുഖം തിരിക്കും. എന്താണോ.', "Babuettan's pazhampori! He looks away when he sees me lately. I don't know why."]],
    else: [['മനസ്സിലായില്ല, പക്ഷേ ഞാൻ കൂടെയുണ്ട്.', "Didn't get it, but I'm with you."], ['സീരിയസ് ആണോ നീ?', 'Are you serious?'], ['അത് പൊളിക്കും!', "That'll be brilliant!"]],
  },
  anitha: {
    hi: [['വാ വാ! ഒരു സ്വിഫ്റ്റ് വന്നിട്ടുണ്ട്, നാലേ പത്ത്. നിനക്കായതുകൊണ്ട് നാലേ അഞ്ച്.', "Come, come! A Swift just came in, four lakh ten. For you, four-oh-five."], ['നോക്ക്, നിന്റെ കാര്യം പറഞ്ഞതേയുള്ളൂ.', 'Look, we were just talking about you.']],
    how: [['രാവിലെ അഞ്ചിന് അമ്പലം, എട്ടിന് കണക്ക്, പതിനൊന്നിന് തലവേദന. പതിവുപോലെ.', 'Five, temple. Eight, accounts. Eleven, headache. As usual.']], who: [['ഭർത്താവ് ഒരാഴ്ചത്തേക്ക് എറണാകുളത്ത് പോയതാ. പതിനൊന്ന് കൊല്ലായി. അന്ന് തുടങ്ങിയതാ ഈ യാർഡ്.', "My husband went to Ernakulam for a week. That's eleven years ago. That's when I took over this yard."]],
    work: [['കൊല്ലം ഇരുന്നൂറ് വണ്ടി. നൂറ്റിത്തൊണ്ണൂറിലും ഉടമസ്ഥൻ കള്ളം പറഞ്ഞിട്ടുണ്ടാവും.', "Two hundred cars a year. In a hundred and ninety the owner has lied."]], family: [['അത് വിട്. നിനക്ക് വണ്ടി വേണോ?', 'Leave that. Do you want a car?']], money: [['കാശിന്റെ കാര്യമാണെങ്കിൽ ഇരുന്ന് സംസാരിക്കാം.', "If it's about money, let's sit down."]], police: [['പോലീസുകാര് ഡിസ്കൗണ്ട് ചോദിക്കും. മാത്യു ഫ്രീയാ ചോദിക്കുക.', 'Policemen ask for a discount. Mathew asks for it free.']],
    food: [['തലശ്ശേരി ബിരിയാണി. മട്ടൻ. ഒരു പ്ലേറ്റ് നൂറ്റെൺപത്. ഞാനാ കാശ് കൊടുക്കുന്നതെങ്കിൽ ചിക്കൻ.', "Thalassery biryani. Mutton. A hundred and eighty a plate. If I'm paying, chicken."]], joke: [['രാജേട്ടൻ എല്ലാ ഓണത്തിനും എന്നോട് കല്യാണം ചോദിക്കും. അതാ ഏറ്റവും വലിയ തമാശ. ... അല്ലേ?', 'Rajettan proposes to me every Onam. Best joke of the year. ... Isn\'t it?']],
    thanks: [['നന്ദിക്ക് ജി.എസ്.ടി ഇല്ല, എടുത്തോ.', "There's no GST on thanks, take it."]], sorry: [['ചളുക്കിന് രണ്ടായിരം. മനസ്സിനാണെങ്കിൽ ഫ്രീ.', 'Two thousand for a dent. For feelings, free.']], rude: [['അങ്ങനെ പറഞ്ഞാ വില കൂടും.', 'Talk like that and the price goes up.']], bye: [['പോയി വാ. ആ സ്വിഫ്റ്റ് ഞാൻ മാറ്റിവെക്കാം.', "Go on. I'll keep that Swift aside."]],
    '@leena': [['അവള് ചിരിക്കുന്നത് ഞാനൊരിക്കൽ കണ്ടു. ഫോട്ടോയെടുക്കാൻ തോന്നി.', 'I saw her laugh once. I wanted to take a photo.']], '@rajan': [['ആ മനുഷ്യൻ തമാശ പറയുന്നതാ. ... ആയിരിക്കും.', 'The man is joking. ... Probably.']], '@biju': [['കള്ളൻ. മര്യാദയില്ലാത്ത കള്ളൻ.', 'A thief. A thief without manners.']], '@babu': [['അവസാനത്തെ നേരുള്ള കള്ളൻ.', 'The last honest crook.']],
    else: [['പിന്നേ? ബാക്കി പറ.', 'And then? Go on.'], ['നോക്ക്, അതിന് എത്ര വരും?', 'Look, what does that come to?'], ['അത് എഴുതിത്തന്നാൽ വിശ്വസിക്കാം.', "I'll believe that in writing."]],
  },
  rajan: {
    hi: [['ഇരിക്ക്. ... ധൃതിയില്ല.', "Sit. ... There's no hurry."], ['വന്നോ ഡ്രൈവറേ. ടയറിൽ കാറ്റ് കുറവാ.', "So you've come, driver. Your tyres are low."]],
    how: [['മുട്ട് വേദനിക്കുന്നു. മഴ വരും.', 'My knee hurts. It will rain.']], who: [['പതിനാലാം വയസ്സില് ക്ലീനറായി കേറിയതാ. മംഗലാപുരം ലോറി. ഇപ്പോ പതിനൊന്നെണ്ണം സ്വന്തം.', 'I got on as a cleaner at fourteen. A Mangalore lorry. Now eleven are mine.']],
    work: [['ലോറി നിന്നാ കാശ് നിന്നു. ഓടിയാ ഡീസല് തിന്നും. അതാ ജീവിതം.', 'A lorry standing earns nothing. A lorry running eats diesel. That is life.']], family: [['കല്യാണം കഴിച്ചിട്ടില്ല. ചോദിച്ചിട്ടുണ്ട്. ... എല്ലാ ഓണത്തിനും.', "Never married. I've asked. ... Every Onam."]], money: [['കാശ് ലോഡ് പോലെയാ. അധികം കേറ്റിയാ ബ്രേക്ക് കിട്ടൂല.', 'Money is like a load. Take on too much and the brakes fail.']], police: [['ചെക്ക്പോസ്റ്റില് മുപ്പത് കൊല്ലം നിന്നിട്ടുണ്ട് ഞാൻ. എല്ലാ ഉദ്യോഗസ്ഥനും വിശക്കും.', "I've stood at check posts for thirty years. Every officer is hungry."]],
    food: [['കപ്പയും മത്തിയും. ബാക്കിയൊക്കെ നാട്ടുകാരെ കാണിക്കാനാ.', 'Tapioca and sardines. The rest is for show.']], joke: [['ലോറിക്ക് പിന്നിൽ എഴുതിയത് വായിച്ചാ മതി. അതിലും വലിയ തമാശയില്ല.', "Read what's painted on the back of a lorry. There's no better joke."]], thanks: [['ഉം.', 'Hm.']], sorry: [['റോഡില് വളവുണ്ടാവും. സ്റ്റിയറിങ് തിരിച്ചാ മതി.', "Roads have bends. You only have to steer back."]], rude: [['ന്റെ ആദ്യത്തെ മുതലാളി ഇതിലും നന്നായി ചീത്ത പറയും.', 'My first boss swore much better than that.']], bye: [['ലൈറ്റിട്ട് പോ.', 'Drive with your lights on.']],
    '@biju': [['ഓൻ ന്റെ സീറ്റിലിരുന്നാ വളർന്നേ. ... വേറെ സംസാരിക്ക്.', 'He grew up on the seat beside me. ... Talk about something else.']], '@anitha': [['ഓള് എണ്ണാനും പഠിച്ചു, ചിരിക്കാനും പഠിച്ചു.', 'She has learnt to count well. And to laugh.']], '@leena': [['ആ കുട്ടി ശ്വാസം വരെ എണ്ണും.', 'That girl counts even her breathing.']],
    else: [['... ഉം.', '... Hm.'], ['കയറ്റത്തില് ഗിയറ് മാറ്റരുത്. അതേ എനിക്ക് പറയാനുള്ളൂ.', "Don't change gear on a climb. That's all I have to say."], ['അത് പിന്നെ ആലോചിക്കാം. മഴ കഴിയട്ടെ.', "We'll think of that later. Let the rain pass."]],
  },
  shibu: {
    hi: [['കടുവയുടെ ഗുഹയിലേക്ക് സ്വാഗതം!', "Welcome to the Tiger's den!"], ['വന്നോ? ടയറ് ചൂടാക്കീട്ടാണോ വന്നേ?', 'You came? With your tyres warm?']],
    how: [['കടുവ എപ്പഴും ഫുൾ ടാങ്കാ!', 'The Tiger always has a full tank!']], who: [['ആദ്യത്തെ യമഹയിൽ ഒരു കടുവ സ്റ്റിക്കർ ഒട്ടിച്ചു. ബാക്കി ചരിത്രം!', 'I put a tiger sticker on my first Yamaha. The rest is history!']], work: [['റേസാ പണി. അമ്മയോട് പറഞ്ഞിരിക്കുന്നത് ഡെലിവറി എന്നാ.', "Racing's my work. I've told my mother it's deliveries."]], family: [['അച്ഛൻ പയ്യന്നൂർ ബസിന്റെ ഡ്രൈവറായിരുന്നു. ആ ബസാ ഞാൻ ആദ്യം തോൽപ്പിച്ചേ.', "My father drove the Payyanur bus. That bus was the first thing I ever beat."]],
    money: [['വണ്ടീടെ ലോണോ? ... അത് വിട്. നമുക്ക് ടർബോ സംസാരിക്കാം.', "The loan on the car? ... Leave that. Let's talk turbos."]], police: [['പോലീസോ? എന്റെ ടെയിൽ ലൈറ്റാ അവർക്ക് പരിചയം.', 'Police? They know my tail lights.']], food: [['അമ്മേടെ മീൻകറി. ഒന്നാം സ്ഥാനം. തർക്കമില്ല.', "My mother's fish curry. First place. No argument."]], joke: [['കടുവ തോറ്റ കഥ കേട്ടിട്ടുണ്ടോ? ഇല്ല! ... നീ മിണ്ടരുത്.', "Ever hear the one where the Tiger lost? No! ... Not a word from you."]],
    thanks: [['കടുവയോട് നന്ദി വേണ്ട, പേടി മതി!', "Don't thank the Tiger, fear him!"]], sorry: [['ക്ഷമിച്ചു! കടുവയ്ക്ക് വലിയ മനസ്സാ.', "Forgiven! The Tiger has a big heart."]], rude: [['ട്രാക്കിൽ വാ, അവിടെ പറയാം!', "Come to the track and say it there!"]], bye: [['തളാപ്പ് വളവിൽ കാണാം!', 'See you at the Talap bend!']], '@leena': [['ആ ചേച്ചി നോക്കിയാ എന്റെ എഞ്ചിൻ ഓഫാവും.', 'When she looks at me my engine cuts out.']],
    else: [['ഒരു കാര്യം ചോദിക്കട്ടെ... രണ്ടാമത്തെ വളവിൽ നീ ക്ലച്ച് തൊട്ടോ?', 'Let me ask you something... did you touch the clutch in the second bend?'], ['കടുവ കേൾക്കുന്നുണ്ട്.', 'The Tiger is listening.'], ['സംസാരം മതി, ഓടിക്കാം!', "Enough talk, let's drive!"]],
  },
  nandini: {
    hi: [['വരൂ. സീറ്റ് ബെൽറ്റ് ഇട്ടിരുന്നോ?', 'Come in. Were you wearing a seat belt?'], ['നിങ്ങളോ. ഞാൻ നിങ്ങളെ കണ്ടിട്ടില്ല, ഓർമ്മയില്ലേ?', "You. I haven't seen you, remember?"]],
    how: [['അമ്മ ദിവസവും ചോദിക്കും, കഴിച്ചോ എന്ന്. ഇന്ന് നിങ്ങളും ചോദിച്ചു. പുരോഗതി.', 'My mother asks me daily if I have eaten. Today you ask too. Progress.']], who: [['പന്ത്രണ്ട് വർഷം, ഒമ്പത് സ്ഥലംമാറ്റം. ഒരു പെട്ടിയിൽ ജീവിക്കാൻ ഞാൻ പഠിച്ചു.', 'Twelve years, nine transfers. I have learnt to live out of one suitcase.']], work: [['എന്റെ പണി ലളിതമാണ്. എഴുതിവെച്ചത് സത്യമാണോ എന്ന് നോക്കുക.', 'My work is simple. I check whether what is written down is true.']], family: [['അമ്മ കൂടെയുണ്ട്. അതാണ് എന്റെ ഏറ്റവും കടുത്ത ചോദ്യം ചെയ്യൽ.', 'My mother lives with me. The toughest interrogation I face.']],
    money: [['ആ വാക്ക് എന്റെ മുന്നിൽ സൂക്ഷിച്ച് പറയണം.', 'Careful how you say that word in front of me.']], police: [['മാത്യു മോശം പോലീസുകാരനല്ല. അയാൾ പോലീസുകാരനേയല്ല.', 'Mathew is not a bad policeman. He is not a policeman.']], food: [['ഉച്ചയ്ക്ക് ഒരു ഏത്തപ്പഴം. അമ്മയോട് പറയരുത്.', "A banana at noon. Don't tell my mother."]], joke: [['ഞാൻ ഇപ്പോൾ ഒരു തമാശ പറഞ്ഞു. നിങ്ങൾ ശ്രദ്ധിച്ചില്ല.', 'I made a joke just now. You missed it.']],
    thanks: [['എന്നോട് നന്ദി പറയരുത്. തെളിവ് തരൂ.', "Don't thank me. Bring me evidence."]], sorry: [['അത് ജഡ്ജിയോട് പറയാനുള്ളതാണ്.', 'That is for a judge to hear.']], rude: [['ഞാനത് എഴുതിയെടുക്കട്ടെ. സ്പെല്ലിങ് പറയാമോ?', "Let me write that down. How do you spell it?"]], bye: [['പോകാം. വേഗപരിധി അറുപതാണ്.', 'You may go. The limit is sixty.']], '@leena': [['ലീനയോ? ആ പേര് ഞാൻ കേട്ടിട്ടില്ല. നിങ്ങളും പറഞ്ഞിട്ടില്ല.', "Leena? I haven't heard that name. And you haven't said it."]],
    else: [['തുടരൂ. ഞാൻ കേൾക്കുന്നുണ്ട്.', "Go on. I'm listening."], ['അത് നിങ്ങൾ കണ്ടതാണോ, കേട്ടതാണോ?', 'Did you see that, or hear it?'], ['(ഒന്നും മിണ്ടാതെ നോക്കുന്നു)', '(looks at you, and says nothing)']],
  },
  mathew: {
    hi: [['ആ, ഡ്രൈവറോ! സുഖമല്ലേ? അമ്മയ്ക്കോ?', 'Ah, the driver! Keeping well? And your mother?']], how: [['നമ്മളൊക്കെ ഇങ്ങനെ പോണു. നാട് നന്നാക്കണ്ടേ.', "One carries on. Somebody has to put this town right."]], money: [['കാശിനൊക്കെ ഒരു വഴിയുണ്ട്. ആ വഴി ഞാനാ.', 'All money has a road. I am the road.']], police: [['ഞാനും ഒരു പാവം പോലീസുകാരനല്ലേ.', "I'm only a poor policeman."]], family: [['രണ്ട് പിള്ളേര് ബാംഗ്ലൂരാ. ... വിളിക്കാറില്ല.', "Two boys in Bangalore. ... They don't call."]], rude: [['അങ്ങനെയൊന്നും പറയല്ലേ. വഴിയിൽ വണ്ടി പണിമുടക്കിയാലോ.', "Now, don't talk like that. What if your car broke down somewhere."]], bye: [['സൂക്ഷിച്ച് പോണം. റോഡൊക്കെ മോശമാ.', 'Take care on the way. The roads are bad.']], '@nandini': [['(ചിരി നിൽക്കുന്നു) ... ആ പേര് എവിടുന്നാ കേട്ടേ?', '(the smile stops) ... Where did you hear that name?']], else: [['ഞാനൊരു ഉപദേശം തരാം, സൗജന്യമായിട്ട്: വീട്ടിൽ പോ.', "Let me give you some advice, free of charge: go home."], ['നല്ല വണ്ടിയാ. ആരുടെയാ?', "Nice car. Whose is it?"]],
  },
  biju: {
    hi: [['നീയോ. ഇനി എന്താ എടുക്കാൻ ബാക്കി?', "You. What's left to take?"]], how: [['നിങ്ങളൊക്കെ കാരണം നന്നായിരിക്കുന്നു!', "Wonderful, thanks to the lot of you!"]], money: [['എയർപോർട്ടിന്റെ കാശ് മൊത്തം പോയി. ഇപ്പോ മണല് വിൽക്ക്വാ. ചിരിച്ചോ.', "All the airport money's gone. I sell sand now. Go ahead, laugh."]], '@rajan': [['അങ്ങേരുടെ പേര് പറയണ്ട! ... മുട്ട് എങ്ങനെയുണ്ട് അങ്ങേർക്ക്?', "Don't mention that man! ... How's his knee?"]], '@anitha': [['ആ സ്ത്രീ!', 'That woman!']], bye: [['പൊയ്ക്കോ. വണ്ടി എന്റേതല്ലല്ലോ, നോക്കിക്കോട്ടെ.', "Go. That isn't my car, is it? Let me check."]], else: [['എല്ലാത്തിനും കാരണം ആ കോൺട്രാക്ടാ.', 'It was all because of that contract.'], ['എനിക്ക് മുകളില് ആളുണ്ടായിരുന്നു. ഉണ്ടായിരുന്നു.', 'I knew people high up. I did.']],
  },
  unni: {
    hi: [['ആ... ഹായ്.', 'Oh... hi.'], ['കേറി വാ. ലൈറ്റ് ഞാൻ നന്നാക്കി.', 'Come in. I fixed the light.']], how: [['ഉറങ്ങുമ്പോ ലൈറ്റ് ഓഫാക്കാൻ പറ്റണില്ല. ബാക്കി ഓക്കേ.', "I can't switch the light off to sleep. Otherwise okay."]], family: [['അച്ഛൻ... (നിർത്തുന്നു) ചായ വേണോ?', 'My father... (stops) Do you want tea?']], work: [['കംപ്രസ്സറിന്റെ വയറിങ് മാറ്റ്വാ. അച്ഛനത് ടേപ്പ് ഒട്ടിച്ച് ഓടിച്ചതാ ഇത്രേം കാലം!', "I'm rewiring the compressor. He's been running it on sticky tape all these years!"]], police: [['അവരുടെ റേഡിയോ കേട്ടുകേട്ട് കോഡൊക്കെ എനിക്കിപ്പോ കാണാപാഠമാ.', 'I heard so much of their radio I know all the codes by heart.']], thanks: [['ഞാനല്ലേ പറയേണ്ടത്.', "Shouldn't I be the one saying that."]], joke: [['ഐസ് പ്ലാന്റിൽ നാൽപ്പത് ദിവസം. ഒരു ഐസ് പോലും കിട്ടിയില്ല.', 'Forty days in an ice plant. Not one ice cube.']], bye: [['ശരി. ... വന്നതിന് താങ്ക്സ്. അന്ന്.', 'Okay. ... Thanks for coming. That day.']], else: [['ഉം... അത്...', 'Um... it...'], ['പറയാൻ അറിയില്ല ശരിക്ക്.', "I don't really know how to say it."]],
  },
};

// ---- anybody in the street
export const STREET = {
  hi: [['നമസ്കാരം!', 'Namaskaram!'], ['ആ, പറഞ്ഞോ.', 'Yes, go on.'], ['ഹലോ, എന്താ വേണ്ടേ?', 'Hello, what is it?']],
  hi_old: [['വാ, ഇരിക്ക്. ആരാ മനസ്സിലായില്ലല്ലോ.', "Come, sit. I don't think I know you."], ['കണ്ണ് അത്ര പിടിക്കണില്ല. എവിടുന്നാ?', "My eyes aren't what they were. Where are you from?"]],
  hi_young: [['ഹായ്! സീൻ എന്താ?', "Hi! What's up?"], ['ഹലോ ബ്രോ... സോറി, ആരാ?', 'Hello... sorry, who are you?']],
  hi_rude: [['എന്താ?', 'What?'], ['തിരക്കുണ്ട്. വേഗം പറ.', "I'm busy. Be quick."]],
  again: [['വീണ്ടും വന്നോ! ഇരിക്ക് ഇരിക്ക്.', 'You again! Sit, sit.'], ['ആഹാ, നമ്മള് മുമ്പ് കണ്ടിട്ടുണ്ടല്ലോ!', "Ah, we've met before!"]],
  heat: [['പോലീസ് അന്വേഷിക്കുന്നത് നിങ്ങളെയല്ലേ? എന്റടുത്ത് നിക്കല്ലേ!', "Isn't it you the police are after? Don't stand near me!"], ['എനിക്ക് പ്രശ്നത്തിനൊന്നും വയ്യ. പൊയ്ക്കോ.', "I don't want trouble. Please go."]],
  rain: [['എന്തൊരു മഴയാ ഇത്! അകത്തേക്ക് കേറി നിക്ക്.', 'What rain! Step in under here.']],
  shop: [['വാ വാ, കേറി നോക്ക്. നോക്കുന്നതിന് കാശില്ല.', 'Come in, come in, look around. Looking is free.'], ['വരൂ, എന്താ വേണ്ടത്?', 'Come in, what would you like?'], ['ചില്ലറ ഉണ്ടാവുമല്ലോ അല്ലേ?', "You'll have change, won't you?"],
    ['ആ ഫാനിന്റെ അടിയിൽ നിന്നോ. നല്ല ചൂടാ.', "Stand under the fan there. It's hot."], ['രാവിലെ മുതൽ നിങ്ങളാ ആദ്യത്തെ ആള്. കൈനീട്ടം നന്നാക്കണേ.', "You're the first one since morning. Bring me luck."]],
  home: [['അല്ല... നിങ്ങളാരാ? ഇത് എന്റെ വീടാ.', "Er... who are you? This is my house."], ['വാതിലിൽ മുട്ടാൻ മറന്നു പോയോ?', 'Did you forget to knock?'], ['ചെരിപ്പ് പുറത്ത് ഊരിയിട്ട് വാ.', 'Leave your slippers outside and come in.'],
    ['ആരാ? ഇരിക്ക്. ചായ എടുക്കട്ടെ?', 'Who is it? Sit. Shall I get you some tea?'], ['കറന്റ് ബില്ലിനാണെങ്കിൽ ഇന്നലെ അടച്ചു.', "If it's about the electricity bill, I paid it yesterday."], ['പിരിവിനാണെങ്കിൽ അടുത്ത മാസം വാ.', "If you're collecting for something, come next month."],
    ['എന്റെ ദൈവമേ, പേടിപ്പിച്ചല്ലോ!', 'My God, you gave me a fright!'], ['വാർത്ത കഴിയട്ടെ, എന്നിട്ട് പറയാം.', "Let the news finish, then we'll talk."]],
  vendor: [['ചായ എടുക്കട്ടെ? കടുപ്പത്തിലോ, ലൈറ്റോ?', 'Shall I make a tea? Strong, or light?'], ['പഴംപൊരി ഇപ്പോ ഇറക്കിയതേയുള്ളൂ, ചൂടാ.', 'The banana fritters are just out of the oil, hot.']],
  tea: [['ചായ കുടിച്ചോ?', 'Have you had your tea?']], bus: [['ബസ് കാത്തുനിൽക്കാണോ? എന്നാ ഇരുന്നോ, അത് വരുമ്പോ വരും.', "Waiting for the bus? Then sit; it comes when it comes."]], night: [['ഈ രാത്രീല് എങ്ങോട്ടാ?', 'Where to, at this time of night?']],
  how: [['അങ്ങനെ പോണു. വലിയ കുഴപ്പമില്ല.', 'Getting along. Nothing too bad.'], ['വിലക്കയറ്റം കാരണം ശ്വാസം വിടാൻ വയ്യ, ബാക്കിയൊക്കെ സുഖം.', "With these prices I can't breathe; otherwise fine."], ['സുഖം തന്നെ. നിങ്ങൾക്കോ?', 'All well. And you?']],
  place: [['ഈ നാട്ടില് എല്ലാരും എല്ലാരേം അറിയും. പതുക്കെ ഓടിക്കണം.', 'Here everybody knows everybody. Drive slowly.'], ['ബസ് നേരെ വന്നാ നിങ്ങള് മാറിക്കോണം. ബസ് മാറൂല.', "If a bus comes at you, you move. The bus won't."], ['വഴി തെറ്റിയാ പഴംപൊരീടെ മണം പിടിച്ചാ മതി, ജംഗ്ഷനിലെത്തും.', "If you're lost, follow the smell of banana fritters to the junction."], ['ജനിച്ചത് ഇവിടെയാ. വേറെവിടേം പറ്റൂല എനിക്ക്.', "I was born here. I couldn't live anywhere else."]],
  news: [['വലിയ വാർത്തയൊന്നുമില്ല. റോഡ് പിന്നേം പൊളിച്ചു, അത് വാർത്തയല്ലല്ലോ.', "No big news. They've dug up the road again, but that's not news."], ['കഥകളി മുഖംമൂടിയിട്ട് ബാങ്ക് കൊള്ളയടിച്ചില്ലേ, കേട്ടോ? സിനിമ പോലെ!', 'Did you hear about the bank robbed in Kathakali masks? Like a film!'], ['കാവിൽ തെയ്യം വരുന്നുണ്ട്. ഇത്തവണ തീച്ചാമുണ്ടിയുമുണ്ടത്രേ.', "There's theyyam coming at the kavu. Theechamundi too this year, they say, the one with the fire."]],
  family: [['മോൻ ഗൾഫിലാ. ഓണത്തിന് വരുമെന്ന് പറഞ്ഞു. എല്ലാ കൊല്ലവും പറയും.', 'My son is in the Gulf. He says he will come for Onam. He says it every year.'], ['വീട്ടിൽ എല്ലാരും സുഖം. അമ്മ മാത്രം വഴക്കാ.', 'All well at home. Only my mother is cross.']],
  money: [['കാശോ? മാസാവസാനം എന്നോട് അത് ചോദിക്കല്ലേ.', "Money? Don't ask me that at the end of the month."]], police: [['വളവിനപ്പുറം ജീപ്പുണ്ട്. ഹെൽമെറ്റ് ഇല്ലാത്തവരെ പിടിക്ക്യാ.', "There's a jeep past the bend, catching people without helmets."]], food: [['ഇവിടത്തെ ബിരിയാണി കഴിച്ചോ? ഇല്ലെങ്കിൽ നിങ്ങള് കണ്ണൂര് കണ്ടിട്ടില്ല.', "Haven't had a proper biryani here yet? Then you haven't seen Kannur."]], joke: [['ഹഹ! അത് കൊള്ളാം, വീട്ടിൽ പറയണം.', "Haha! That's a good one, I'll tell them at home."]],
  thanks: [['അയ്യോ, അതിനെന്താ.', "Oh, it's nothing."]], sorry: [['സാരമില്ല, പോട്ടെ.', "Never mind, let it go."]], rude: [['മര്യാദയ്ക്ക് സംസാരിക്ക്!', 'Mind your manners!'], ['എന്താ പറഞ്ഞേ? ഒന്നൂടെ പറ!', 'What did you say? Say it again!']],
  bye: [['ശരി, പോട്ടെ. പിന്നെ കാണാം!', 'All right, I must go. See you!'], ['സൂക്ഷിച്ച് പോ.', 'Go safely.'], ['ഒരു ദിവസം വീട്ടിലേക്ക് വാ, ചായ കുടിക്കാം.', 'Come home some day, have tea.']],
  else: [['ശരിക്കും?', 'Really?'], ['അത് എനിക്കറിയില്ലല്ലോ.', "That I wouldn't know."], ['അങ്ങനെയും പറയാം.', 'You could put it that way.'], ['എന്തോ... എനിക്ക് മനസ്സിലായില്ല.', "Sorry... I didn't follow."]],
};
// what they do, in their own words (the jobs of world/StreetTalk.js)
export const TRADE = {
  'auto driver': ['ഓട്ടോ ഓടിക്കലാ. മൂന്ന് ചക്രം, മൂന്നിനും പ്രശ്നം.', 'I drive an auto. Three wheels, and trouble with all three.'], fisherman: ['കടലിൽ പോകലാ. മൂന്നുമണിക്ക് ഇറങ്ങും, ഒമ്പതിന് കേറും. ബാക്കി കടല് തീരുമാനിക്കും.', 'I go to sea. Out at three, in by nine. The sea decides the rest.'], mason: ['കല്ലുപണിയാ. ഈ റോഡിലെ പകുതി മതിലും ഞാൻ കെട്ടിയതാ. നേരെ നിൽക്കുന്ന പകുതി.', "I'm a mason. Half the walls on this road are mine. The straight half."], weaver: ['കൈത്തറിയാ. നല്ലൊരു ഷീറ്റിന് രണ്ട് ദിവസം വേണം.', 'Handloom. One good sheet takes me two days.'],
  electrician: ['ഇലക്ട്രീഷ്യനാ. കറന്റ് പോയാ എല്ലാരും എന്റെ പേര് ഓർക്കും.', "Electrician. When the current goes, everyone remembers my name."], 'bus conductor': ['ബസിലെ കണ്ടക്ടറാ. നിന്നോണ്ട് ഉറങ്ങാൻ പഠിച്ചു.', "Bus conductor. I've learnt to sleep standing."], tailor: ['തയ്യലാ. ഓണത്തിനുമുമ്പ് ഉറക്കമില്ല, ഓണം കഴിഞ്ഞാ പണിയുമില്ല.', "Tailor. Before Onam no sleep, after Onam no work."], carpenter: ['മരപ്പണി. കാശുള്ളോർക്ക് തേക്ക്, ഇല്ലാത്തോർക്ക് പ്ലൈവുഡ്.', 'Carpenter. Teak for those who can pay, plywood for those who can\'t.'],
  'coconut climber': ['തെങ്ങുകയറ്റം. ദിവസം നാൽപ്പത് തെങ്ങ്. മുകളീന്നുള്ള കാഴ്ച ഉഗ്രൻ!', 'I climb coconut trees. Forty a day. The view is splendid!'], cook: ['പാചകാ. കല്യാണത്തിന് എണ്ണൂറ് ഇല. ഒരു പരാതീമില്ല.', "I'm a cook. Weddings, eight hundred leaves. Not one complaint."], postman: ['പോസ്റ്റ്മാനാ. ഈ നാട്ടിലെ എല്ലാ നായേം എനിക്ക് പേരറിയാം.', "Postman. I know every dog in this town by name."], postwoman: ['തപാല് കൊണ്ടുനടക്കലാ പണി. ഈ നാട്ടിലെ എല്ലാ നായേം എനിക്ക് പേരറിയാം.', "Postwoman. I know every dog in this town by name."],
  painter: ['പെയിന്റിങ്. ആ നീല വീട് കണ്ടോ? എന്റെ... അല്ല, എന്റെ പെയിന്റ്.', 'Painter. See that blue house? Mine. I mean, my paint.'], 'lorry driver': ['ലോറിയാ. ഇന്നലെ മംഗലാപുരം, നാളെ കോഴിക്കോട്.', 'Lorry driver. Mangalore yesterday, Kozhikode tomorrow.'], 'clerk at the bank': ['ബാങ്കിലാ. ആ കൊള്ള നടന്ന ബാങ്കിലല്ല ട്ടോ!', "I'm at a bank. Not the one that was robbed!"], 'school teacher': ['സ്കൂളിൽ പഠിപ്പിക്ക്യാ. ഒരു ഫാനും അമ്പത്തിരണ്ട് പേരും.', 'I teach. One fan and fifty-two of them.'], farmer: ['കൃഷിയാ. കുരുമുളക്, റബ്ബർ. വില താഴോട്ട്, മഴ തോന്നുമ്പോ.', 'Farmer. Pepper, rubber. Prices go down, rain comes when it likes.'],
  plumber: ['പ്ലംബിങ്. ടാപ്പ് പൊട്ടിയാലേ ആളുകള് ചിരിച്ച് സംസാരിക്കൂ.', 'Plumber. People only smile at me when a tap bursts.'], goldsmith: ['സ്വർണപ്പണിയാ. വില കേട്ടാ എനിക്കുതന്നെ പേടിയാ.', 'Goldsmith. The price frightens even me.'], pharmacist: ['മെഡിക്കൽ ഷോപ്പിലാ. എല്ലാർക്കും ചുമ, എല്ലാർക്കും ചുവന്ന സിറപ്പ്.', 'At the medical shop. Everyone has a cough, everyone wants the red syrup.'], mechanic: ['മെക്കാനിക്കാ. നിങ്ങടെ വണ്ടീടെ ബെയറിങ് പോയി, ഇവിടുന്നേ കേൾക്കാം.', "Mechanic. Your bearings are gone, I can hear it from here."],
  nurse: ['നഴ്സാ. നൈറ്റ് കഴിഞ്ഞ് പോവ്വാ, കണ്ണ് തുറക്കണില്ല.', "I'm a nurse. Off a night shift; I can't keep my eyes open."], doctor: ['ഡോക്ടറാണ്. ഇരുപത് മിനിറ്റുണ്ട്, അത് കഴിഞ്ഞാൽ നാൽപ്പത് രോഗികൾ.', "Doctor. I've twenty minutes, then forty patients."], shopkeeper: ['ഒരു ചെറിയ കടയുണ്ട്. അനിയത്തിയാ ഇപ്പോ നോക്കുന്നേ, ഞാനോടണം.', 'I have a small shop. My sister is minding it; I should run.'], 'civil engineer': ['സിവിൽ എഞ്ചിനീയറാ. ആ പാലം കണ്ടോ? സർവേ എന്റേതാ.', 'Civil engineer. See that bridge? The survey was mine.'], lawyer: ['വക്കീലാ. ഭൂമിക്കേസ്. എപ്പഴും ചേട്ടനും അനിയനും.', 'Lawyer. Land cases. Always two brothers.'],
  'health worker': ['ആശാവർക്കറാ. ഒരു ദിവസം പതിനൊന്ന് ചായ കുടിക്കും.', 'Health worker, house to house. Eleven teas a day.'], accountant: ['അക്കൗണ്ടന്റാ. മാർച്ചിൽ എന്നോട് മിണ്ടരുത്.', "Accountant. Don't speak to me in March."], baker: ['ബേക്കറിയിലാ. നാലുമണിക്ക് എഴുന്നേൽക്കും. എല്ലാ കേക്കും നല്ലതാ, തിന്നാ ഞാൻ ഉരുളും.', "At the bakery. Up at four. If I ate all I bake I'd roll."], 'software engineer': ['സോഫ്റ്റ്‌വെയറാ. വീട്ടിലിരുന്നാ പണി. അമ്മേടെ വിചാരം എനിക്ക് പണിയില്ലാന്നാ.', "Software. I work from home. My mother thinks I'm unemployed."],
  retired: ['റിട്ടയറായി. എന്നിട്ടും അഞ്ചുമണിക്ക് കണ്ണ് തുറക്കും.', 'Retired. My eyes still open at five.'], student: ['പഠിക്ക്യാ. അടുത്താഴ്ച പരീക്ഷയാ, അതാ പുറത്തിറങ്ങിയേ.', "Student. Exams next week, that's why I'm out here."], stall: ['ഈ തട്ടുകട എന്റേതാ. അച്ഛന്റെ കാലം മുതലുള്ളതാ. കെറ്റിലും അത് തന്നെ.', "This stall is mine. My father's before me. Same kettle."],
};
// what people call to each other, or at you, on the spot
export const SHOUT = {
  thief: [['കള്ളൻ! കള്ളൻ! പിടിക്കൂ!', 'Thief! Thief! Catch him!'], ['അയ്യോ! കടയിൽ കള്ളൻ കയറി!', 'Aiyo! There is a thief in the shop!'], ['എടാ! അതവിടെ വെക്കടാ!', 'Hey! Put that back!'], ['നിൽക്കടാ അവിടെ! ഞാൻ പോലീസിനെ വിളിക്കും!', 'Stop right there! I will call the police!']],
  housethief: [['അയ്യോ! വീട്ടിൽ കള്ളൻ!', 'Aiyo! A thief in the house!'], ['ആരാ ഇത്? അത് ഞങ്ങളുടേതാ! അവിടെ വെക്ക്!', 'Who is this? That is ours! Put it down!'], ['കള്ളൻ! നാട്ടുകാരേ, ഓടി വരണേ!', 'Thief! Neighbours, come running!']],
  police: [['ഹലോ, പോലീസ് സ്റ്റേഷനല്ലേ? ഇവിടെ മോഷണം നടന്നു. വേഗം വരണം!', 'Hello, is that the police station? There has been a theft here. Come quickly!'], ['പോലീസാണോ? കള്ളൻ ഇപ്പോ ഇറങ്ങി ഓടി. വേഗം വാ!', 'Police? The thief has just run out. Come fast!']],
  again: [['നീയോ! അന്ന് ഇവിടുന്ന് എടുത്തോണ്ട് ഓടിയത് നീയല്ലേ!', 'You! It was you who ran off with our things that day!']],
  showme: [['എന്താ കാണിക്കേണ്ടത്?', 'What shall I show you?']],
  here: [['ഇതാ, ഇട്ടു നോക്കൂ.', 'Here, try it on.'], ['ഇതാ, നോക്കിക്കോളൂ.', 'Here, have a look.']],
  suits: [['അസ്സലായിട്ടുണ്ട്!', 'It looks splendid on you!'], ['നിങ്ങൾക്ക് നന്നായി ചേരുന്നുണ്ട്.', 'It suits you very well.']],
  notthat: [['അത് ഇവിടെ ഇല്ലല്ലോ.', "We don't have that here."]],
  door: [['അതുംകൊണ്ട് എങ്ങോട്ടാ? കാശ് തന്നിട്ട് പോ!', 'Where are you going with that? Pay first!']],
  unpaid: [['എടാ! കാശ് തന്നിട്ടില്ല! നിൽക്കടാ!', "Hey! You haven't paid! Stop!"], ['കള്ളൻ! അതുംകൊണ്ട് ഓടുന്നു! പിടിക്കൂ!', 'Thief! He is running off with it! Catch him!']],
  nobill: [['ബില്ലില്ലേ? സാരമില്ല. ഞാനൊന്നും ചോദിക്കുന്നില്ല.', 'No bill? Never mind. I ask nothing.']],
  // (the officer clearing a jam, to you, whose car is in the middle of it; and to its driver who's walked off)
  move: [['നിങ്ങളോടാ! ആ വണ്ടി ഒന്ന് മാറ്റിയിട്!', 'You there! Move that car!'], ['വണ്ടി നടുറോഡിലാണോ ഇടുന്നേ? മാറ്റ് മാറ്റ്!', 'Is the middle of the road a place to stop? Move it, move it!']],
  whose: [['ഈ വണ്ടി ആരുടെയാ? ഒന്ന് മാറ്റിയിടണം!', 'Whose car is this? It has to be moved!']],
  bump: [['നോക്കി നടക്ക്!', 'Look where you\'re going!'], ['അയ്യോ! പതുക്കെ!', 'Aiyo! Slowly!']], near: [['കൊല്ലാൻ നോക്ക്വാണോ?!', 'Do you want to kill us?!'], ['ആരാ നിനക്ക് ലൈസൻസ് തന്നേ?!', 'Who gave you a licence?!']], horn: [['കേട്ടു കേട്ടു! നാട് മുഴുവൻ കേട്ടു!', 'I heard! The whole town heard!'], ['ഞാനെങ്ങോട്ട് മാറാനാ, മരത്തിൽ കേറണോ?', 'Where shall I go, up the tree?']],
  gun: [['അയ്യോ, വെടിവെക്കല്ലേ!', "Please, don't shoot!"], ['എന്ത് വേണേലും എടുത്തോ!', 'Take whatever you want!']], help: [['ആരെങ്കിലും ആംബുലൻസ് വിളിക്ക്!', 'Somebody call an ambulance!'], ['വെള്ളം കൊണ്ടുവാ, വേഗം!', 'Bring water, quickly!']], hi: [['നമസ്കാരം!', 'Namaskaram!'], ['സുഖല്ലേ?', 'All well?']], fight: [['എന്നാ കാണിച്ചുതരാം!', "I'll show you, then!"]], pardon: [['ഒന്ന് മാറിത്തരുമോ?', 'Would you let me by?'], ['ഒന്ന് പോയ്ക്കോട്ടെ.', 'Let me past, please.']], bye: [['പിന്നെ കാണാം!', 'See you!'], ['ശരി, പോട്ടെ!', "Right, I'm off!"]],
};
// at an accident (world/Rescue.js, world/Pointsman.js). v: whose voices it's spoken in ('m1' a younger man's, 'm2' an older one's; none: anybody's)
export const SCENE = {
  call108: { L: [['ഹലോ, ആംബുലൻസല്ലേ? ഇവിടെ ഒരു അപകടം നടന്നു. ഒരാൾക്ക് പരിക്കുണ്ട്. വേഗം വരണം!', "Hello, is that the ambulance? There's been an accident here. Somebody is hurt. Come quickly!"], ['വണ്ടി ഇടിച്ച് ഒരാൾ റോഡിൽ കിടക്കുന്നു. വേഗം ആംബുലൻസ് അയക്ക്!', "Somebody's been hit and is lying in the road. Send an ambulance, quickly!"]] },
  callpolice: { L: [['ഹലോ, പോലീസ് സ്റ്റേഷനല്ലേ? ഇവിടെ രണ്ട് വണ്ടി കൂട്ടിയിടിച്ചു. റോഡ് ബ്ലോക്കാ.', 'Hello, is that the police station? Two vehicles have crashed here. The road is blocked.']] },
  stay: { L: [['അനങ്ങണ്ട. ആംബുലൻസ് ഇപ്പോ വരും.', "Don't move. The ambulance is on its way."], ['കണ്ണ് തുറക്ക്! കേൾക്കുന്നുണ്ടോ?', 'Open your eyes! Can you hear me?']] },
  medsee: { v: ['m1'], L: [['മാറി നിൽക്ക്, ഞങ്ങൾ നോക്കട്ടെ.', 'Stand back, let us see.'], ['പേടിക്കണ്ട. ഞങ്ങൾ എത്തി.', "Don't worry. We're here now."]] },
  medlift: { v: ['m1'], L: [['ഒന്ന്, രണ്ട്, മൂന്ന്. പൊക്ക്!', 'One, two, three. Lift!']] },
  medgo: { v: ['m1'], L: [['ആശുപത്രിയിലേക്ക് കൊണ്ടുപോവാം. വഴി താ!', "We're taking them to hospital. Make way!"]] },
  askwhat: { v: ['m2'], L: [['എന്താ ഇവിടെ സംഭവിച്ചത്?', 'What happened here?']] },
  askwho: { v: ['m2'], L: [['ആരാ വണ്ടി ഓടിച്ചത്? ലൈസൻസ് കാണിക്ക്.', 'Who was driving? Show me your licence.']] },
  askseen: { v: ['m2'], L: [['നിങ്ങൾ കണ്ടോ? പേരും ഫോൺ നമ്പറും പറ.', 'Did you see it? Give me your name and phone number.']] },
  noted: { v: ['m2'], L: [['ശരി, എഴുതി എടുത്തു. സ്റ്റേഷനിലേക്ക് ഒന്ന് വരണം.', "All right, I've written it down. You'll have to come to the station."]] },
  askyou: { v: ['m2'], L: [['നിങ്ങളാണോ ഓടിച്ചത്? എന്താ ഉണ്ടായത്?', 'Were you the one driving? What happened?']] },
  toyou: { v: ['m2'], L: [['റിപ്പോർട്ട് എഴുതിയിട്ടുണ്ട്. ഇനി സൂക്ഷിച്ച് ഓടിക്ക്.', "I've written the report. Drive carefully from now on."]] },
  saw: { L: [['ഞാൻ കണ്ടതാ സാർ. നല്ല സ്പീഡിലായിരുന്നു.', 'I saw it, sir. It was going really fast.'], ['പെട്ടെന്നായിരുന്നു സാർ. ഒന്നും ചെയ്യാൻ പറ്റിയില്ല.', 'It was so sudden, sir. There was nothing anybody could do.']] },
  drove: { L: [['ഞാനാ സാർ ഓടിച്ചത്. ബ്രേക്ക് പിടിച്ചിട്ടും നിന്നില്ല.', "I was driving, sir. I braked, but it wouldn't stop."]] },
  here: { L: [['ഇതാ സാർ.', 'Here you are, sir.']] },
  // the policeman in the road: to this one and that one, by what they drive
  go_auto: { v: ['m2'], L: [['ഓട്ടോ, മുന്നോട്ട് പോ!', 'Auto, move on!'], ['ആ ഓട്ടോ ആദ്യം പോട്ടെ!', 'Let that auto go first!']] },
  go_bike: { v: ['m2'], L: [['ബൈക്ക്, സൈഡിലൂടെ പോ!', 'Bike, go by the side!']] },
  go_scooter: { v: ['m2'], L: [['സ്കൂട്ടർ, വേഗം പോ!', 'Scooter, go on, quickly!']] },
  go_bus: { v: ['m2'], L: [['ബസ്, പതുക്കെ മുന്നോട്ട് എടുക്ക്!', 'Bus, come forward, slowly!']] },
  go_lorry: { v: ['m2'], L: [['ലോറി, മുന്നോട്ട് വാ, വാ!', 'Lorry, come on, come on!']] },
  go_jeep: { v: ['m2'], L: [['ജീപ്പ്, മുന്നോട്ട് എടുക്ക്!', 'Jeep, move forward!']] },
  go_car: { v: ['m2'], L: [['ആ കാറ്, മുന്നോട്ട് എടുക്ക്!', 'That car, move forward!']] },
  go_white: { v: ['m2'], L: [['ആ വെള്ള കാറ്, മുന്നോട്ട് എടുക്ക്!', 'That white car, move forward!']] },
  go_black: { v: ['m2'], L: [['ആ കറുത്ത കാറ്, മുന്നോട്ട് എടുക്ക്!', 'That black car, move forward!']] },
  go_red: { v: ['m2'], L: [['ആ ചുവന്ന കാറ്, മുന്നോട്ട് എടുക്ക്!', 'That red car, move forward!']] },
  go_blue: { v: ['m2'], L: [['ആ നീല കാറ്, മുന്നോട്ട് എടുക്ക്!', 'That blue car, move forward!']] },
  hold: { v: ['m2'], L: [['നിർത്ത്! അവിടെ നിൽക്ക്!', 'Stop! Wait there!'], ['നിങ്ങൾ കുറച്ച് നിൽക്ക്. അവര് പോട്ടെ.', 'You wait a little. Let them through.']] },
  way: { v: ['m2'], L: [['ആംബുലൻസിന് വഴി കൊടുക്ക്! എല്ലാവരും നിർത്ത്!', 'Make way for the ambulance! Everybody stop!']] },
  crowd: { v: ['m2'], L: [['കൂടി നിൽക്കാതെ മാറി നിൽക്ക്!', "Don't crowd round, stand back!"]] },
  clear: { v: ['m2'], L: [['ശരി, ഇനി എല്ലാവരും പോക്കോ.', 'All right, everybody can go now.']] },
  // the traffic control room and the officer, over the wireless (traffic/ControlRoom.js)
  cr_jam: { v: ['f2'], L: [['കൺട്രോൾ റൂം. മുന്നിലെ റോഡിൽ ബ്ലോക്കാണ്. ഉടനെ അങ്ങോട്ട് പോകൂ.', 'Control room. The road ahead of you is blocked. Go there at once.'], ['കൺട്രോൾ റൂം. വണ്ടികൾ നിന്നുപോയിട്ടുണ്ട്. ഒന്ന് പോയി നോക്കൂ.', 'Control room. The traffic has come to a stop there. Go and see to it.']] },
  cr_acc: { v: ['f2'], L: [['കൺട്രോൾ റൂം. റോഡിൽ വണ്ടികൾ കൂട്ടിയിടിച്ചു. ട്രാഫിക് നിയന്ത്രിക്കൂ.', 'Control room. Vehicles have crashed on the road. See to the traffic.']] },
  cr_hurt: { v: ['f2'], L: [['കൺട്രോൾ റൂം. റോഡിൽ അപകടം, ഒരാൾക്ക് പരിക്കുണ്ട്. ആംബുലൻസ് വിട്ടിട്ടുണ്ട്.', 'Control room. An accident on the road, somebody is hurt. The ambulance has been sent.']] },
  cr_wreck: { v: ['f2'], L: [['കൺട്രോൾ റൂം. ഒരു കേടായ വണ്ടി വഴിയിൽ കിടക്കുന്നു. ക്രെയിൻ വരുന്നുണ്ട്.', 'Control room. A wrecked vehicle is lying in the road. The crane is coming.']] },
  cr_long: { v: ['f2'], L: [['മറ്റേ വശത്ത് ക്യൂ നീളുന്നു. അവരെ ആദ്യം വിടൂ.', 'The queue on the other side is growing. Let them go first.']] },
  cr_way: { v: ['f2'], L: [['ഇനി വരുന്ന വണ്ടികൾ വേറെ വഴിക്ക് വിടുന്നുണ്ട്.', 'Whoever is still on the way is being sent round another road.']] },
  cr_amb: { v: ['f2'], L: [['ആംബുലൻസ് പുറപ്പെട്ടു. വഴി ഒഴിച്ചു കൊടുക്കൂ.', 'The ambulance has set off. Clear the way for it.']] },
  cr_ok: { v: ['f2'], L: [['ശരി, നന്നായി. പോയിന്റിലേക്ക് മടങ്ങിക്കോളൂ.', 'Good, well done. Go back to your post.']] },
  op_go: { v: ['m2'], L: [['ശരി, ഞാൻ പോകുന്നു.', 'Right, I am on my way.']] },
  op_there: { v: ['m2'], L: [['കൺട്രോൾ, ഞാൻ സ്ഥലത്തെത്തി.', 'Control, I am there now.']] },
  op_ok: { v: ['m2'], L: [['ശരി, മാഡം.', 'Yes, madam.']] },
  op_open: { v: ['m2'], L: [['കൺട്രോൾ, വഴി തുറന്നു. വണ്ടികൾ പോകുന്നുണ്ട്.', 'Control, the road is open. They are moving.']] },
};
// two people's exchanges, a line each in turn
export const CHATS = [
  [['ബസ് ഇന്നും ലേറ്റാ.', 'The bus is late again.'], ['എന്നാ അത് സമയത്തിന് വന്നിട്ടുള്ളേ?', 'When was it ever on time?'], ['അനിയൻ ഏഴുമണിക്ക് തലശ്ശേരീന്ന് പുറപ്പെട്ടതാ. ഇപ്പഴും എത്തീട്ടില്ല.', 'My brother left Thalassery at seven. He is still not here.'], ['എന്നാ ബിരിയാണി കഴിക്കാൻ ഇറങ്ങിക്കാണും.', 'Then he has stopped for biriyani.']],
  [['ഇന്നലത്തെ കളി കണ്ടോ?', 'Did you see the match last night?'], ['രണ്ടാം പകുതി മാത്രം. എന്തൊരു ഗോൾ!', 'Only the second half. What a goal!'], ['ബോക്സിന് പുറത്തുനിന്ന്, ഇടങ്കാലുകൊണ്ട്!', 'From outside the box, with the left foot!'], ['ഞങ്ങടെ തെരുവ് മുഴുവൻ കൂവി.', 'My whole street was shouting.']],
  [['മത്തിക്ക് ഇപ്പോ കിലോ ഇരുന്നൂറാ.', 'Sardines are two hundred a kilo now.'], ['ഇരുന്നൂറോ! മത്തിക്കോ?', 'Two hundred! For sardines?'], ['ബോട്ടെല്ലാം കാലിയായിട്ടാ വന്നേന്നാ പറയുന്നേ.', 'The boats came back empty, they say.'], ['എന്നാ കപ്പ തിന്നാം.', 'We will eat tapioca, then.']],
  [['മോളുടെ റിസൾട്ട് എന്തായി?', "What about your daughter's results?"], ['ഫസ്റ്റ് ക്ലാസ്സാ!', 'First class!'], ['എനിക്കറിയായിരുന്നു. ലഡു എവിടെ?', 'I knew it. Where are the sweets?'], ['ഞായറാഴ്ച വീട്ടിലേക്ക് വാ, പായസമുണ്ട്.', 'Come home on Sunday, there will be payasam.']],
  [['റോഡ് പിന്നേം കുഴിച്ചല്ലോ.', 'They have dug up the road again.'], ['ആദ്യം ടാറിടും, പിന്നെ പൈപ്പിടും.', 'First they tar it, then they lay the pipe.'], ['എല്ലാ കൊല്ലവും ഇതുതന്നെ.', 'Every year the same.'], ['ആരോ പണക്കാരനാവുന്നുണ്ട്.', 'Someone is getting rich from it.']],
  [['ഇന്ന് രാത്രി കാവിൽ തെയ്യമുണ്ട്.', 'There is theyyam at the kavu tonight.'], ['എത്ര മണിക്കാ?', 'What time?'], ['പാതിര കഴിഞ്ഞ്. തീ നാലുമണിക്കാ.', 'After midnight. The fire is at four.'], ['ടോർച്ച് ഞാനെടുക്കാം. ചായ നീയെടുത്തോ.', 'I will bring the torch. You bring the tea.']],
  [['മോൻ ദുബായീന്ന് വിളിച്ചു.', 'My son called from Dubai.'], ['ഓണത്തിന് വരുമോ?', 'Is he coming for Onam?'], ['ലീവ് കിട്ടിയാ വരും.', 'If they give him leave.'], ['ലീവ് അവര് തരൂല. ഓനങ്ങ് വന്നാ മതി.', 'They never give leave. He should just come.']],
  [['ഇന്നലെ മൂന്നുവട്ടം കറന്റ് പോയി.', 'The current went three times yesterday.'], ['ഇവിടേം. ഞാൻ ലിഫ്റ്റിലായിരുന്നു!', 'Here also. I was in the lift!'], ['അയ്യോ! എത്ര നേരം?', 'Aiyo! How long?'], ['ഇരുപത് മിനിറ്റ്. ആരുടെയോ മീനിന്റെ കൂടെ.', "Twenty minutes, with somebody's fish."]],
  [['പുതിയ പടം കണ്ടോ?', 'Have you seen the new film?'], ['ഭാര്യയ്ക്ക് ഇഷ്ടപ്പെട്ടു. ഞാനുറങ്ങി.', 'My wife liked it. I slept.'], ['നീ എല്ലാ പടത്തിനും ഉറങ്ങും.', 'You sleep in every film.'], ['നല്ല സീറ്റ്, നല്ല ഏസി. പിന്നെന്ത് ചെയ്യാനാ?', 'Good seats, good AC. What else to do?']],
  [['നീ മെലിഞ്ഞല്ലോ!', 'You have got thin!'], ['ഡോക്ടർ പറഞ്ഞു, മധുരമില്ല, എണ്ണയില്ല.', 'Doctor says no sugar, no oil.'], ['അപ്പോ ചായയോ?', 'And tea?'], ['മധുരമില്ലാത്ത ചായ. അത് ചായയല്ല.', 'Tea without sugar. That is not tea.']],
  [['വൈകുന്നേരം മഴ പെയ്യും.', 'It will rain by evening.'], ['റേഡിയോയിൽ മഴയില്ലാന്നാ പറഞ്ഞേ.', 'The radio said no rain.'], ['റേഡിയോയ്ക്ക് മുട്ടില്ലല്ലോ. എന്റെ മുട്ട് പറയുന്നു മഴയുണ്ടെന്ന്.', 'The radio has no knees. Mine say rain.'], ['എന്നാ തുണിയെടുത്തുവെക്കട്ടെ.', 'I will take the washing in, then.']],
  [['നിന്റെ തേങ്ങ മോഷണം പോയോ?', 'Your coconuts were stolen?'], ['ഒറ്റ രാത്രി പതിനാലെണ്ണം.', 'Fourteen, in one night.'], ['അത് കള്ളനല്ല, കയറ്റക്കാരനാ.', 'That is no thief, that is a climber.'], ['ആളെ എനിക്കറിയാം. എന്റെ തേങ്ങ എനിക്കുതന്നെ വിൽക്കാൻ വരട്ടെ.', 'I know who. I am waiting for him to sell me my own coconuts.']],
  [['ബൈപ്പാസ് വരുന്നുണ്ടെന്ന് കേട്ടോ?', 'Did you hear? They are making a bypass.'], ['സ്കൂളിൽ പഠിക്കുമ്പോ മുതൽ കേൾക്കുന്നതാ.', 'I have been hearing that since school.'], ['ഇത്തവണ ബോർഡുണ്ട്, ഫോട്ടോയുമുണ്ട്.', 'This time there is a board with a photograph.'], ['ആ, ഫോട്ടോയുണ്ടോ. എന്നാ ഉറപ്പാ.', 'Ah, a photograph. Then it is certain.']],
  [['കല്യാണത്തിന് പോയോ?', 'Did you go to the wedding?'], ['എണ്ണൂറ് പേര്. മൂന്നാം പന്തിയിലാ കിട്ടിയേ.', 'Eight hundred people. We ate in the third batch.'], ['സദ്യ എങ്ങനെയുണ്ടായിരുന്നു?', 'How was the sadya?'], ['രണ്ട് പായസം. പരാതിയില്ല.', "Two payasams. I can't complain."]],
  [['കായൽ ബാങ്കിലെ കള്ളന്മാരെ കിട്ടിയോ?', 'Have they caught the Kayal bank robbers?'], ['മുഖംമൂടി മാത്രം കിട്ടി.', 'Only the masks.'], ['കഥകളി മുഖംമൂടിയോ! കലാബോധമുള്ള കള്ളന്മാർ.', 'Kathakali masks! Thieves with a feeling for art.'], ['ഡ്രൈവർ ഉഗ്രനായിരുന്നൂന്നാ കേട്ടേ.', 'The driver was something else, I heard.']],
  [['ഇലക്ഷന് ആര് ജയിക്കും?', 'Who will win the election?'], ['ആര് ജയിച്ചാലും എന്റെ റോഡിലെ കുഴി അവിടെത്തന്നെ.', 'Whoever wins, my road will have the same hole.'], ['ആ കുഴിക്ക് എന്റെ മോനെക്കാൾ പ്രായമുണ്ട്.', 'That hole is older than my son.'], ['നമുക്കതിനൊരു പേരിടണം.', 'We should give it a name.']],
  [['പുതിയ പണി എങ്ങനെയുണ്ട്?', 'How is the new job?'], ['പണി കൊള്ളാം. ബസ്സാ പ്രശ്നം.', 'The work is fine. The bus is the trouble.'], ['ട്രെയിനിൽ പൊയ്ക്കൂടേ?', 'Why not the train?'], ['അതിന് സമയത്തിന് എത്തണ്ടേ!', 'Then I would have to be on time!']],
  [['അമ്മയ്ക്ക് ഇപ്പോ എങ്ങനെയുണ്ട്?', 'How is your mother now?'], ['ചൊവ്വാഴ്ച വീട്ടിൽ വന്നു. വഴക്ക് തുടങ്ങി.', 'Home since Tuesday. She is already shouting at us.'], ['എന്നാ സുഖായി!', 'Then she is well!'], ['അതെ. ദൈവാധീനം.', 'Yes. Thank God.']],
  [['ഈ ഷർട്ട് എവിടുന്നാ?', 'Where did you get that shirt?'], ['പഴയ സ്റ്റാൻഡിനടുത്തെ കൈത്തറിക്കടേന്ന്.', 'The handloom shop, near the old bus stand.'], ['നിനക്ക് ചേരുന്നുണ്ട്.', 'It suits you.'], ['അമ്മ എടുത്തതാ. ആരോടും പറയണ്ട.', "My mother chose it. Don't tell anyone."]],
  [['മാങ്ങ ഇത്തവണ നേരത്തെയാ.', 'The mangoes are early this year.'], ['എന്റേത് മൊത്തം വവ്വാല് തിന്നു.', 'Ours are all eaten by the bats.'], ['വലയിട്ടൂടേ?', 'Why not put a net on it?'], ['വലേം തിന്നു.', 'They ate the net as well.']],
];
export const WATCH = [
  [['എന്താ പറ്റിയേ?', 'What happened?'], ['വളവിൽ സ്പീഡിൽ വന്നതാ.', 'He came too fast round the bend.'], ['ആർക്കെങ്കിലും വല്ലതും പറ്റിയോ?', 'Is anyone hurt?'], ['ആംബുലൻസ് വിളിച്ചിട്ടുണ്ട്.', 'Somebody has called the ambulance.']],
  [['റോഡിൽ നിക്കല്ലേ!', "Don't stand in the road!"], ['ഞാൻ നോക്കുന്നതേയുള്ളൂ.', 'I am only looking.'], ['എല്ലാരും നോക്കുന്നതേയുള്ളൂ.', 'Everybody is only looking.'], ['മാറിനിക്ക്, അവര് പണിയെടുക്കട്ടെ.', 'Move back, let them work.']],
];
export const RAIN = [[['എന്തൊരു മഴ!', 'What rain!'], ['കുറയുന്നതുവരെ ഇവിടെ നിക്ക്.', 'Stand in here till it slows down.'], ['എന്റെ കുട ബസ്സിലായിപ്പോയി.', 'My umbrella is on the bus.'], ['എല്ലാരുടേം കുട ആ ബസ്സിലാ.', "Everybody's umbrella is on that bus."]]];

// what you can say to begin with: [Malayalam, English]
export const OPENERS = { cast: [['സുഖമാണോ?', 'Are you well?'], ['എന്തെങ്കിലും പണിയുണ്ടോ?', 'Is there any work?'], ['ചായ കുടിച്ചോ?', 'Had your tea?']], street: [['നമസ്കാരം!', 'Namaskaram!'], ['എന്താ ജോലി?', 'What do you do?'], ['ഈ നാടെങ്ങനെ?', "What's this place like?"], ['എന്തൊക്കെയുണ്ട് വിശേഷം?', "What's the news?"]] };
// (what they ring you about, by who it is: the calls nobody's mind made up)
export const RINGS = {
  leena: [['ഇന്നത്തെ പത്രം കണ്ടോ? നിന്റെ വണ്ടിയോടിക്കലിന് ഒരു കോളം മുഴുവനുണ്ട്. പേരില്ലാതെ. അത് നന്നായി.', "Seen today's paper? A whole column about your driving. No name. Good."], ['ഒന്നുമില്ല. ജീവനോടെയുണ്ടോന്ന് നോക്കിയതാ.', 'Nothing. I was checking that you\'re alive.']],
  babu: [['വണ്ടീടെ ഓയില് മാറ്റീട്ട് എത്ര നാളായി? ... അതാ വിളിച്ചേ. വേറൊന്നുമില്ല.', "When did you last change your oil? ... That's why I called. Nothing else."], ['ചായ ഇട്ടിട്ടുണ്ട്. ഈ വഴിക്കുണ്ടെങ്കില് കേറ്.', "There's tea on. If you're passing, come in."]],
  firoz: [['ഒരു കാര്യം കേട്ടു. ഫോണില് പറയൂല. ചായ കുടിക്കാൻ വാ.', "I heard something. Not on the phone. Come for tea."]], sajan: [['മച്ചാനേ, പൊറോട്ടേം ബീഫും... ഒരു പ്ലേറ്റ് കൂടുതൽ വാങ്ങിപ്പോയി. വാ!', "Machane, porotta and beef... I bought a plate too many. Come!"], ['ഒരു ബുള്ളറ്റ് കണ്ടു! എൺപത്തിരണ്ടായിരം! ... മൂന്നായിരം കടം തരുമോ?', 'I found a Bullet! Eighty-two thousand! ... Can you lend me three?']],
  anitha: [['ആ സ്വിഫ്റ്റ് ഇപ്പഴും ഇവിടെയുണ്ട്. മൂന്നേ തൊണ്ണൂറ്റെട്ട്. അവസാന വില.', "That Swift's still here. Three ninety-eight. Last price."]], rajan: [['ചുരത്തില് മണ്ണിടിഞ്ഞിട്ടുണ്ട്. ആ വഴി പോണ്ട. ... അത്രേയുള്ളൂ.', "There's a landslip on the ghat road. Don't go that way. ... That's all."]],
  shibu: [['കടുവ ഇന്ന് തളാപ്പ് വളവ് ഒരു സെക്കൻഡ് കുറച്ചു! വെറുതെ പറഞ്ഞതാ. ... നിന്റെ ടൈം എത്രയായിരുന്നു?', 'The Tiger took a second off the Talap bend today! Just saying. ... What was your time?']], unni: [['ഇന്നലെ ലൈറ്റ് ഓഫാക്കി ഉറങ്ങി. ആരോടെങ്കിലും പറയണമെന്ന് തോന്നി.', 'I slept with the light off last night. I wanted to tell somebody.']],
};
// ... and about what's just happened to you
export const EVENTS = {
  passed: { leena: [['നന്നായി. അതിൽ കൂടുതലൊന്നും ഫോണിൽ പറയില്ല.', "Well done. I won't say more than that on the phone."]], sajan: [['മച്ചാനേ! ഞാൻ കേട്ടു! പൊളി! ചെലവ് എപ്പഴാ?', "Machane! I heard! Brilliant! When's the treat?"]], babu: [['പണി കഴിഞ്ഞൂന്ന് കേട്ടു. വണ്ടിക്ക് വല്ലതും പറ്റിയോ? ... നിനക്കോ?', "I heard it's done. Is the car hurt? ... Are you?"]], any: [['കാര്യം നടന്നൂന്ന് കേട്ടു. കൊള്ളാം.', 'I heard it went well. Good.']] },
  failed: { leena: [['തെറ്റിയത് എവിടെയാന്ന് എഴുതിവെക്ക്. പിന്നെ ഉറങ്ങ്. നാളെ വീണ്ടും.', 'Write down where it went wrong. Then sleep. Tomorrow, again.']], babu: [['പോട്ടെ. ആദ്യത്തെ വട്ടം സ്റ്റാർട്ടാവാത്ത വണ്ടിയാ പിന്നെ നന്നായി ഓടുക.', "Never mind. It's the car that won't start first time that runs best after."]], shibu: [['കടുവയും തോറ്റിട്ടുണ്ട്. ... ആരോടും പറയല്ലേ. എഴുന്നേൽക്ക്!', "The Tiger's lost too. ... Don't tell anyone. Up you get!"]], any: [['ശരിയായില്ലെന്ന് കേട്ടു. സാരമില്ല.', "I heard it didn't come off. Never mind."]] },
  busted: { leena: [['ജാമ്യക്കാശ് കണക്കിൽ എഴുതിയിട്ടുണ്ട്. അടുത്ത തവണ കണ്ണാടി നോക്ക്.', "I've entered the bail in the accounts. Next time, look in the mirror."]], sajan: [['സ്റ്റേഷനിലെ ചോറ് എങ്ങനെയുണ്ടായിരുന്നു? ... തമാശ. ഓക്കെയല്ലേ നീ?', "How was the food at the station? ... Joking. You're okay, aren't you?"]], nandini: [['നിങ്ങളുടെ പേര് ഇന്ന് ഒരു രജിസ്റ്ററിൽ കണ്ടു. കൈയക്ഷരം മോശം.', 'I saw your name in a register today. Bad handwriting.']], any: [['പോലീസ് പിടിച്ചെന്ന് കേട്ടു. കുഴപ്പമൊന്നുമില്ലല്ലോ?', 'I heard the police had you. Are you all right?']] },
  crash: { leena: [['ആളുകൾക്ക് പരിക്കുപറ്റിയെന്ന് പത്രത്തിലുണ്ട്. നമ്മൾ അങ്ങനെയല്ല. ഓർമ്മ വേണം.', "The paper says people were hurt. That isn't what we are. Remember it."]], rajan: [['... റോഡില് ആളുണ്ട്. വണ്ടിയേക്കാള് വില അവർക്കാ. ... അത്രേയുള്ളൂ.', "... There are people on the road. They're worth more than the car. ... That's all."]], any: [['ഇങ്ങനെ ഓടിക്കല്ലേ. ആളുകള് പറയുന്നുണ്ട്.', "Don't drive like that. People are talking."]] },
  night: { leena: [['ഉറങ്ങിയില്ലല്ലേ. ഞാനും. ... ഒന്നുമില്ല, വെക്കുവാ.', "Not asleep either, I see. ... It's nothing. I'm hanging up."]], unni: [['ഉണർത്തിയോ? ... ഇരുട്ടത്ത് ഒരു ശബ്ദം കേൾക്കാൻ തോന്നി. സോറി.', 'Did I wake you? ... I just wanted to hear a voice in the dark. Sorry.']] },
};
// ---- on the road: a taxi's passenger, as they get in, when they've had enough, and when they're pleased; the police, bumped
// into; a street racer with nowhere to race
export const ROAD = {
  fare: [['ഒന്ന് വേഗം പോകണേ, കല്യാണത്തിന് വൈകി!', "Fast, please, I'm late for a wedding!"], ['എന്റെ ബസ് ജങ്ഷനിൽ കേടായി. അതാ ടാക്സി പിടിച്ചത്.', "My bus broke down at the junction. That's why the taxi."],
    ['വയലിന്റെ നടുവിലൂടെയുള്ള കുറുക്കുവഴി വേണ്ട കേട്ടോ!', 'And no shortcuts through the paddy fields!'], ['വേഗം വിട്ടോ, ഇരുപത് മിനിറ്റിൽ കളി തുടങ്ങും.', 'Quickly, the match starts in twenty minutes.'],
    ['അനിയത്തിയുടെ പരീക്ഷാഫലം ഇന്നാ. എന്റെ കൈയാ വിറയ്ക്കുന്നത്.', "My little sister's exam results are out today. It's my hands that are shaking."], ['പതുക്കെ പോണേ, ഈ സഞ്ചിയിൽ മീനാ.', "Gently, there's fish in this bag."],
    ['എന്റെ ചേട്ടന്റെ ഓട്ടോയെ തോൽപ്പിച്ചാൽ ടിപ്പ് തരാം.', "I'll tip if we beat my brother's auto."]],
  late: [['ഇവിടെ നിർത്തിക്കോ, ഞാൻ നടന്നോളാം!', "Stop here, I'll walk!"]],
  tip: [['നല്ല ഡ്രൈവിങ്! ബാക്കി വെച്ചോ.', 'Good driving! Keep the change.'], ['സമയത്തിന് എത്തിച്ചല്ലോ. നന്ദി കേട്ടോ!', 'You got me here on time. Thank you!']],
  sorry: [['അയ്യോ, സോറി. പൊയ്ക്കോ, പൊയ്ക്കോ.', 'Oh, sorry. Go on, go on.']], watch: [['എവിടെ നോക്കിയാടോ വണ്ടി ഓടിക്കുന്നത്!', "Where are you looking when you drive!"]],
  rival: [['ഇവിടെ പറ്റില്ല. നല്ലൊരു റോഡിൽ വാ, കാണിച്ചുതരാം.', "Not here. Come to a proper road, I'll show you."]],
};
