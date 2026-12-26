// What's said on the air in Kerala: [Malayalam, English]. Each station has somebody of its own between the songs; the news is
// the same on all of them, and it has heard about you (audio/RadioHost.js decides what's said when). And what the police
// control room says in a chase, and an officer through the loudspeaker of the jeep behind you.

// ---- the hosts, by station (audio/RadioSongs.js)
export const HOSTS = {
  nightshift: { id: 'nisha', name: 'ആർ.ജെ. നിഷ', en: 'RJ Nisha', color: '#ff7ab0' },
  kayal: { id: 'maash', name: 'കുഞ്ഞിക്കണ്ണൻ മാഷ്', en: 'Kunhikannan Maash', color: '#7affc8' },
  kuthu: { id: 'kaduku', name: 'ആർ.ജെ. കടുക്', en: 'RJ Kaduku', color: '#ffc86a' },
  monsoon: { id: 'mazha', name: 'മഴ', en: 'Mazha', color: '#b0ccff' },
};
export const READER = { id: 'vartha', name: 'വാർത്ത', en: 'The news', color: '#ffffff' };

// id: which station it is; am, noon, eve, night: by the hour; rain; tonews: over to the news, back: after it; chat: anything
export const HOST = {
  nisha: {
    id: [['വേട്ട തൊണ്ണൂറ്റൊമ്പത് പോയിന്റ് ഒന്ന്. ഉറങ്ങാത്തവരുടെ റേഡിയോ. ഞാൻ നിഷ.', "Vetta, ninety-nine point one. Radio for those who don't sleep. I'm Nisha."], ['ഇത് നിഷ. ഉറക്കം വന്നാൽ വണ്ടി നിർത്തണം. പാട്ട് ഞാൻ നിർത്തൂല.', "This is Nisha. If you get sleepy, stop the car. I won't stop the music."]],
    am: [['നേരം വെളുത്തു. രാത്രി ഉറങ്ങാത്തവർക്ക് ശുഭരാത്രി, ബാക്കിയുള്ളവർക്ക് സുപ്രഭാതം.', "It's morning. Good night to those who didn't sleep, good morning to the rest."]],
    noon: [['ഉച്ചയായി. ഈ വെയിലത്ത് വണ്ടിയോടിക്കുന്നവർക്ക് ഒരു സല്യൂട്ട്, ഒരു നാരങ്ങാവെള്ളം.', 'Noon. To everyone driving in this sun: a salute, and a lime juice.']],
    eve: [['സന്ധ്യയായി. ഇപ്പോ വീട്ടിലേക്ക് പോകുന്നവരും വീട്ടിൽനിന്ന് ഇറങ്ങുന്നവരും ഉണ്ട്. ഞാൻ രണ്ടാമത്തെ കൂട്ടർക്കൊപ്പമാ.', "Dusk. Some are going home now, and some are leaving home. I'm with the second lot."]],
    night: [['പാതിരാത്രി കഴിഞ്ഞു. ഇപ്പോ റോഡിലുള്ളത് ലോറിക്കാരും കള്ളന്മാരും നമ്മളും.', "Past midnight. On the road now: lorry drivers, thieves, and us."], ['ഈ നേരത്ത് എങ്ങോട്ടാ? ... വേണ്ട, പറയണ്ട. പാട്ട് കേട്ടോ.', "Where are you off to at this hour? ... No, don't tell me. Listen to the song."]],
    rain: [['മഴ പെയ്യുന്നുണ്ട്. വൈപ്പർ താളത്തിനൊപ്പം അടിക്കുന്നുണ്ടോ? എന്നാ പാട്ട് കൂട്ടിക്കോ.', "It's raining. Are your wipers in time with the beat? Then turn it up."]],
    tonews: [['ഒരു നിമിഷം. വാർത്തയുണ്ട്.', 'One moment. There\'s news.']], back: [['കേട്ടല്ലോ. ഞാനൊന്നും പറഞ്ഞിട്ടില്ല. പാട്ടിലേക്ക്.', "You heard it. I said nothing. Back to the music."], ['ഈ നാട്ടിൽ ഉറങ്ങിയാൽ എന്തെല്ലാം നഷ്ടപ്പെടും!', 'The things you miss in this town if you sleep!']],
    chat: [['ഒരാൾ വിളിച്ചു. പേര് പറഞ്ഞില്ല. ചുവന്ന ലൈറ്റിൽ നിർത്തിയപ്പോൾ ജീവിതത്തെപ്പറ്റി ആലോചിച്ചത്രേ. പച്ചയായി. ആലോചന തീർന്നില്ല.', "Someone called. Wouldn't give a name. Stopped at a red light and thought about life. It turned green. The thinking wasn't finished."], ['തളാപ്പിലെ ആ തെരുവുവിളക്ക് ഇന്നും മിന്നുന്നു. മൂന്ന് കൊല്ലമായി. ഇനി അത് നന്നാക്കിയാൽ എനിക്ക് വിഷമമാവും.', "That street light in Talap is still flickering. Three years now. If they fix it, I'll be sad."], ['എന്റെ അമ്മ ഈ പരിപാടി കേൾക്കാറില്ല. അമ്മയ്ക്ക് അറിയണ്ടത് ഒറ്റ കാര്യമാ. കല്യാണം എപ്പോഴാ?', 'My mother never listens to this show. There\'s only one thing she wants to know. When is the wedding?'], ['കണ്ണാടി നോക്കൂ. പിന്നിലുള്ളത് പോലീസാണെങ്കിൽ ഈ പാട്ട് അവർക്ക്.', "Check your mirror. If that's the police behind you, this song is for them."], ['സ്റ്റുഡിയോയിൽ ഞാനും ഒരു പല്ലിയും മാത്രം. പല്ലിക്ക് ഈ പാട്ട് ഇഷ്ടമാ. ചിലയ്ക്കുന്നത് കേട്ടോ?', "Only me and a gecko in the studio. The gecko likes this song. Hear it clicking?"]],
  },
  maash: {
    id: [['കായൽ എഫ് എം, തൊണ്ണൂറ്റിരണ്ട് പോയിന്റ് ഏഴ്. കുഞ്ഞിക്കണ്ണൻ മാഷാണ്. പിൻബെഞ്ചിലുള്ളവർ ശ്രദ്ധിക്കുക.', 'Kayal FM, ninety-two point seven. This is Kunhikannan Maash. Back bench, pay attention.'], ['മുപ്പത്തിമൂന്ന് കൊല്ലം മലയാളം പഠിപ്പിച്ചു. ആരും കേട്ടില്ല. ഇപ്പോ റേഡിയോയിലാ. ഇപ്പോഴും സംശയമുണ്ട്.', "I taught Malayalam for thirty-three years. Nobody listened. Now I'm on the radio. I still have my doubts."]],
    am: [['സുപ്രഭാതം. പല്ല് തേച്ചോ? ... തേച്ചില്ലെങ്കിൽ പാട്ട് കഴിഞ്ഞ് മതി.', "Good morning. Have you brushed your teeth? ... If not, after the song will do."]],
    noon: [['ഊണിന് സമയമായി. ഊണു കഴിഞ്ഞ് വണ്ടിയോടിക്കുമ്പോൾ ഉറങ്ങരുത്. ക്ലാസിലും ഞാനിത് പറയുമായിരുന്നു.', "Time for lunch. Don't fall asleep driving after it. I used to say that in class too."]],
    eve: [['സന്ധ്യാനേരം. വിളക്ക് കത്തിക്കുന്നവർ കത്തിക്കുക. ഹെഡ്‌ലൈറ്റ് ഇടാൻ മറന്നവർ അതും.', 'Dusk. Those who light a lamp, light it. Those who forgot their headlights, those too.']],
    night: [['രാത്രി വൈകി. ഗൃഹപാഠം തീർന്നവർ ഉറങ്ങുക. തീരാത്തവർ ... നിങ്ങൾ തീർക്കില്ല എന്ന് എനിക്കറിയാം.', "It's late. Those who've finished their homework, sleep. Those who haven't ... I know you won't."]],
    rain: [['മഴയത്ത് ഇറങ്ങിയവർ കുടയെടുത്തോ? കുട കൊണ്ടുപോയാൽ തിരിച്ച് കൊണ്ടുവരണം. ഇതൊരു പൊതു അറിയിപ്പാണ്.', 'You who went out in the rain, did you take an umbrella? If you take it out, bring it back. This is a public notice.']],
    tonews: [['നിശ്ശബ്ദത. വാർത്ത കേൾക്കൂ.', 'Silence. Listen to the news.']], back: [['വാർത്ത കേട്ടല്ലോ. നാളെ ചോദ്യമുണ്ടാവും.', 'You heard the news. There will be questions tomorrow.'], ['എന്റെ ക്ലാസിൽ പഠിച്ചവരല്ല ഇതൊന്നും ചെയ്യുന്നത്. ... ആയിരിക്കില്ല. ... ഒരാളെ സംശയമുണ്ട്.', "None of these people were in my class. ... I don't think so. ... There's one I suspect."]],
    chat: [['തെയ്യം കാണാൻ പോകുന്നവർ ഫോൺ കീശയിൽ വെക്കുക. ദൈവത്തിന് ഫ്ലാഷ് ഇഷ്ടമല്ല.', "If you're going to see a theyyam, keep your phone in your pocket. God doesn't like the flash."], ['ഒരു പഴയ വിദ്യാർത്ഥി വിളിച്ചു. ഇപ്പോ ഗൾഫിലാ. അവന് ഇപ്പോഴും ചില്ലക്ഷരം അറിയില്ല. പക്ഷേ ശമ്പളം എന്റെ പെൻഷന്റെ പത്തിരട്ടി.', "An old student called. He's in the Gulf. He still can't spell. But he earns ten times my pension."], ['ഈ പാട്ടിലെ ചെണ്ട വായിച്ചത് എന്റെ അയൽക്കാരനാ. രാവിലെ അഞ്ചുമണിക്കാ പരിശീലനം. ഞാൻ ക്ഷമിച്ചിട്ടില്ല.', "The chenda in this song is my neighbour. He practises at five in the morning. I have not forgiven him."], ['ബസ്സുകാരോട് ഒരു വാക്ക്. ഹോൺ ഒരു സംഗീതോപകരണമല്ല.', 'A word to bus drivers. The horn is not a musical instrument.'], ['കായലിൽ കല്ലെറിഞ്ഞാൽ വട്ടം വട്ടമായി അല വരും. ജീവിതവും അങ്ങനെയാ. പിന്നെ ആരെങ്കിലും ചീത്ത പറയും.', 'Throw a stone in the backwater and the ripples go round and round. Life is like that. And then somebody shouts at you.']],
  },
  kaduku: {
    id: [['കുത്ത് നൂറ്റിനാല്! പൊട്ടിത്തെറിക്കുന്ന കടുകാണ് ഞാൻ! സ്പീക്കർ സൂക്ഷിച്ചോ!', "Kuthu one-oh-four! I'm Kaduku, the mustard seed that pops! Mind your speakers!"], ['ആരാ ഇത്? കടുക്! ഏതാ സ്റ്റേഷൻ? കുത്ത്! എത്ര ഒച്ച? അയൽക്കാര് വിളിക്കുന്നത് വരെ!', "Who's this? Kaduku! Which station? Kuthu! How loud? Till the neighbours call!"]],
    am: [['എണീക്കെടാ മക്കളേ! ദോശ കല്ലിലുണ്ട്, പാട്ട് എയറിലുണ്ട്!', "Get up, my dears! The dosa's on the stone and the song's on the air!"]],
    noon: [['ഉച്ചയ്ക്ക് ബിരിയാണി കഴിച്ചവർ കൈ പൊക്കിക്കോ! ... സ്റ്റിയറിംഗിൽനിന്ന് ഒരു കൈ മതി!', 'Who had biriyani for lunch? Hands up! ... One hand! Leave the other on the wheel!']],
    eve: [['പണി കഴിഞ്ഞോ? ബോസ് പോയോ? എന്നാ തുടങ്ങാം!', "Work's over? Boss gone? Then let's start!"]],
    night: [['രാത്രി പന്ത്രണ്ട് കഴിഞ്ഞു, എന്നിട്ടും ഞാൻ അലറുന്നു! അമ്മ പറഞ്ഞു ഇത് ജോലിയല്ലാന്ന്!', "It's past midnight and I'm still shouting! My mother says this isn't a job!"]],
    rain: [['മഴ! ചൂടുള്ള പഴംപൊരി! കൂടെ കുത്ത്! ഇതിൽ കൂടുതൽ എന്താ വേണ്ടത്!', 'Rain! Hot pazhampori! And kuthu! What more do you want!']],
    tonews: [['ഒരു മിനിറ്റ് ഡാൻസ് നിർത്ത്! വാർത്ത വരുന്നു!', "Stop dancing for one minute! Here's the news!"]], back: [['അയ്യോ, ഇതൊക്കെ നമ്മുടെ നാട്ടിലോ! ഡാൻസ് തുടരട്ടെ!', 'Ayyo, all that in our own town! On with the dance!'], ['വാർത്ത കഴിഞ്ഞു, പേടിക്കണ്ട, കടുക് തിരിച്ചെത്തി!', "News over, don't be scared, Kaduku's back!"]],
    chat: [['ഒരു മത്സരം! ആദ്യം വിളിക്കുന്ന പത്തുപേർക്ക് സമ്മാനം! സമ്മാനം എന്താന്ന് ചോദിക്കരുത്, ഞങ്ങളും ആലോചിക്കുന്നതേയുള്ളൂ!', "A contest! A prize for the first ten callers! Don't ask what it is, we're still thinking about it!"], ['കഴിഞ്ഞ പാട്ടിന് പയ്യാമ്പലത്ത് ഒരാൾ ഡാൻസ് കളിച്ചു, കടലിൽ വീണു! ആൾക്ക് കുഴപ്പമില്ല, മൊബൈലിന് ആദരാഞ്ജലി!', 'Someone at Payyambalam danced to the last song and fell in the sea! They\'re fine. Rest in peace, their phone!'], ['ബസ്സിലിരുന്ന് കേൾക്കുന്നവരേ, കണ്ടക്ടർ നോക്കുന്നുണ്ടെങ്കിൽ അങ്ങേരെയും കൂട്ടിക്കോ!', "Those listening on the bus: if the conductor's staring at you, get him to join in!"], ['എനിക്കൊരു കത്ത് വന്നു! കറണ്ട് ബില്ലാ! സ്നേഹത്തിന് നന്ദി!', "I got a letter! It's the electricity bill! Thank you for the love!"], ['ഈ പാട്ട് നൂറിൽ ഓടിക്കുമ്പോൾ കേൾക്കരുത്! നിയമമാ! ... ആരും കേൾക്കുന്നില്ല അല്ലേ?', "Don't listen to this song at a hundred kilometres an hour! It's the law! ... Nobody's listening, are they?"]],
  },
  mazha: {
    id: [['മൺസൂൺ. എൺപത്തെട്ട് പോയിന്റ് അഞ്ച്. ഇവിടെ എപ്പോഴും മഴയാണ്.', "Monsoon. Eighty-eight point five. It's always raining here."], ['ഇത് മഴ. തിരക്കുള്ളവർ വേറെ സ്റ്റേഷൻ നോക്കിക്കോളൂ. ഞങ്ങൾക്ക് സമയമുണ്ട്.', "This is Mazha. If you're in a hurry, try another station. We have time."]],
    am: [['രാവിലെയാണ്. ചായ തിളയ്ക്കുന്ന ശബ്ദം കേട്ടാൽ മതി. ബാക്കി പിന്നെ.', "It's morning. Just listen to the tea boiling. The rest can wait."]],
    noon: [['ഉച്ച. ഫാൻ കറങ്ങുന്നു. ഒന്നും ചെയ്യണ്ട.', 'Afternoon. The fan is turning. You don\'t have to do anything.']],
    eve: [['വെളിച്ചം പോകുന്നു. ഒരു മിനിറ്റ് അത് നോക്കിയിരിക്കൂ. ... വണ്ടി നിർത്തിയിട്ട്.', 'The light is going. Watch it for a minute. ... After you\'ve stopped the car.']],
    night: [['എല്ലാവരും ഉറങ്ങി. ഉറങ്ങാത്തവർ തനിച്ചല്ല. ഞാനുമുണ്ട്.', "Everyone's asleep. If you're not, you're not alone. I'm here too."]],
    rain: [['ഇന്ന് പുറത്തും മഴയുണ്ട്. ഞങ്ങളുടേത് നിർത്തണോ? ... വേണ്ട, രണ്ടും പെയ്യട്ടെ.', "It's raining outside too today. Shall we stop ours? ... No, let them both fall."]],
    tonews: [['ലോകം ഒന്ന് വിളിക്കുന്നുണ്ട്. കേട്ടിട്ട് വരാം.', "The world is calling. Let's hear it and come back."]], back: [['കഴിഞ്ഞു. ശ്വാസം വിടൂ.', "It's over. Breathe out."], ['ലോകത്തിന് എന്തൊരു തിരക്കാണ്.', 'What a hurry the world is in.']],
    chat: [['ബസ് പോയാൽ അടുത്തത് വരും. വന്നില്ലെങ്കിൽ നടക്കാം.', "If you miss the bus, there'll be another. If there isn't, you can walk."], ['ഒരു ശ്രോതാവ് എഴുതി, അച്ഛനോട് പത്തുകൊല്ലമായി മിണ്ടിയിട്ടില്ല എന്ന്. ഈ പാട്ട് കഴിയുമ്പോൾ ഒന്ന് വിളിക്കാമോ?', "A listener wrote: I haven't spoken to my father for ten years. When this song ends, will you call him?"], ['ഓടിൽ മഴ വീഴുന്ന ശബ്ദം റെക്കോർഡ് ചെയ്യാൻ ഞാൻ ഒരു മാസം കാത്തിരുന്നു. ആ മാസം മഴ പെയ്തില്ല.', "I waited a month to record rain on a tiled roof. That month it didn't rain."], ['നിശ്ശബ്ദതയും ഒരു പാട്ടാണ്. ... ... കേട്ടോ?', 'Silence is a song too. ... ... Did you hear it?']],
  },
};

// ---- the news. of(id): what's told of a mission, by its id, once it's done; did: what else you've been up to; any: the rest
export const NEWS = {
  open: [['കണ്ണൂർ വാർത്തകൾ.', 'The Kannur news.'], ['പ്രധാന വാർത്ത.', 'The main news.']], close: [['വാർത്തകൾ അവസാനിച്ചു.', 'That is the end of the news.']],
  of: {
    kl_prologue: [['പേരാവൂരിലെ കായൽ ബാങ്കിൽ പട്ടാപ്പകൽ കവർച്ച. കഥകളി മുഖംമൂടി ധരിച്ച സംഘം മുപ്പത്തിരണ്ട് ലക്ഷവുമായി കടന്നു. മുഖംമൂടികളുടെ പണി ഒന്നാന്തരമായിരുന്നുവെന്ന് ദൃക്സാക്ഷികൾ.', 'Daylight robbery at the Kayal Bank in Peravoor. A gang in Kathakali masks got away with thirty-two lakhs. Witnesses say the masks were beautifully made.']],
    kl_hill_cameras: [['പേരാവൂരിൽ നാല് കടകളിലെ ക്യാമറകൾ ഒരേ രാത്രി കേടായി. ഇടിമിന്നലാണെന്ന് നാല് കടയുടമകളും. മഴ പെയ്തിരുന്നില്ല.', 'The cameras of four shops in Peravoor failed on the same night. Lightning, say all four owners. It had not rained.']],
    kl_hill_down: [['കാക്കയങ്ങാട്ടെ വാഹനപരിശോധനയിൽ പോലീസുകാർ കൂട്ടത്തോടെ തുമ്മി. ഒരു കുരുമുളക് വണ്ടി നിർത്താതെ പോയതാണ് കാരണം.', 'At a vehicle check in Kakkayangad the officers all began to sneeze. A pepper truck had failed to stop.']],
    kl_white_dzire: [['തൊണ്ടിയിൽ ജംഗ്ഷനിൽനിന്ന് ഒരു വെളുത്ത കാർ കാണാതായി. ഉടമ പരാതി നൽകിയിട്ടില്ല. എന്തുകൊണ്ടെന്ന് പറയുന്നുമില്ല.', "A white car has gone missing from Thondiyil junction. The owner has made no complaint, and won't say why."]],
    kl_pachalam_pickup: [['പുഴാതി റെയിൽവേ ഗേറ്റിൽ പോലീസിനെ വെട്ടിച്ച് ഒരു സംഘം രക്ഷപ്പെട്ടു. ഗേറ്റ് അടഞ്ഞുകിടക്കുകയായിരുന്നു. ആരുടെ മുന്നിൽ എന്നതാണ് അന്വേഷണം.', 'A gang gave the police the slip at the Puzhathi railway gate. The gate was closed. The inquiry is into which side.']],
    kl_spice_route: [['ഹാർബറിലെ ഗോഡൗണിൽനിന്ന് രാത്രി പുറപ്പെടുന്ന വാഹനങ്ങളിൽ മീൻ മാത്രമാണെന്ന് പോലീസ് അറിയിച്ചു. ആരും ചോദിച്ചിരുന്നില്ല.', 'The police have announced that the vehicles leaving the harbour godowns at night carry only fish. Nobody had asked.']],
    kl_tiger: [['തളാപ്പിൽ രാത്രി മത്സരയോട്ടം. കടുവ എന്നറിയപ്പെടുന്നയാൾ തോറ്റതായി നാട്ടുകാർ. താൻ തോറ്റിട്ടില്ലെന്ന് കടുവ.', "Street racing at night in Talap. Residents say a man known as the Tiger lost. The Tiger says he did not."]],
    kl_scorpio: [['ചൊവ്വയ്ക്ക് സമീപം കറുത്ത സ്കോർപിയോ അപകടത്തിൽപ്പെട്ടു. ആർക്കും പരിക്കില്ല. വണ്ടിയിൽ നിറയെ സ്പെയർ പാർട്സ് ആയിരുന്നു.', 'A black Scorpio crashed near Chovva. Nobody was hurt. The car was full of spare parts.']],
    kl_last_ferry: [['സബ് ഇൻസ്പെക്ടർ മാത്യുവിന്റെ വാഹനം നീർക്കടവിൽനിന്ന് മോഷണം പോയി. വാഹനത്തിൽ എന്തുണ്ടായിരുന്നു എന്ന ചോദ്യത്തിന് അദ്ദേഹം മറുപടി പറഞ്ഞില്ല. അദ്ദേഹത്തെ സസ്പെൻഡ് ചെയ്തു.', "Sub-Inspector Mathew's vehicle was stolen from Neerkadavu. Asked what was in it, he did not answer. He has been suspended."]],
    kl_showroom: [['പള്ളിപ്രത്ത് ഒരു ചുവന്ന കാർ ഉടമ അറിയാതെ ബാങ്കിലേക്ക് മടങ്ങി. ബാങ്കും അറിഞ്ഞിട്ടില്ല.', "In Pallipram a red car went back to the bank without its owner knowing. The bank doesn't know either."]],
    kl_infopark: [['വിമാനത്താവള കരാറുകളിൽ ക്രമക്കേടില്ലെന്ന് കരാറുകാരൻ. അന്വേഷണം കരാറുകാരനെ ഏൽപ്പിച്ചു.', 'There is nothing irregular in the airport contracts, says the contractor. The inquiry has been given to the contractor.']],
    kl_sand_run: [['ആറ്റടപ്പയിൽ പോലീസ് കാവലിലിരുന്ന മണൽവണ്ടി കാണാതായി. കാവൽ നിന്ന പോലീസുകാർ സുരക്ഷിതർ.', 'A sand truck under police guard at Attadappa has vanished. The policemen guarding it are safe.']],
    kl_lorry_war: [['താവക്കരയ്ക്ക് സമീപം സിമന്റ് ലോറി മറിഞ്ഞു. റോഡ് പതിവിലും ഉറപ്പുള്ളതായെന്ന് യാത്രക്കാർ.', 'A cement lorry overturned near Thavakkara. Motorists say the road is firmer than usual.']],
    kl_kakkanad_night: [['ചിറക്കൽ മുതൽ പാപ്പിനിശ്ശേരി വരെ വീണ്ടും മത്സരയോട്ടം. കടുവ വീണ്ടും തോറ്റു. ഇത്തവണ കാറ്റിനെയാണ് കുറ്റപ്പെടുത്തിയത്.', 'Racing again, from Chirakkal to Pappinisseri. The Tiger lost again. This time he blamed the wind.']],
    kl_biju: [['വിമാനത്താവള കരാറുകാരൻ ബിജുവിന്റെ വെളുത്ത സ്കോർപിയോ മോഷണം പോയി. വണ്ടിയിൽ പണമുണ്ടായിരുന്നോ എന്ന് ചോദിച്ചപ്പോൾ അദ്ദേഹം കരഞ്ഞു.', "Airport contractor Biju's white Scorpio has been stolen. Asked whether there was money in it, he cried."]],
    kl_photo: [['സസ്പെൻഷൻ കഴിഞ്ഞ് എസ് ഐ മാത്യു തിരിച്ചെത്തി. തെറ്റിദ്ധാരണ മാറിയെന്ന് അധികൃതർ. ആരുടെ തെറ്റിദ്ധാരണ എന്ന് വ്യക്തമാക്കിയിട്ടില്ല.', "SI Mathew is back from suspension. The misunderstanding has been cleared up, say the authorities. Whose misunderstanding, they haven't said."]],
    kl_forty_days: [['കാണാതായ യുവാക്കളെക്കുറിച്ച് പോലീസിൽ രേഖകളില്ല. രേഖകളില്ലാത്തതിനാൽ ആരും കാണാതായിട്ടില്ലെന്ന് പോലീസ്.', 'The police have no record of any missing young men. As there is no record, nobody is missing, say the police.']],
    kl_father: [['കിഴുന്നയിലെ പഴയ ഐസ് പ്ലാന്റിന്റെ വാതിൽ തകർന്ന നിലയിൽ. ഐസ് ഒന്നും നഷ്ടപ്പെട്ടിട്ടില്ല.', 'The door of the old ice plant at Kizhunna was found broken. No ice is missing.']],
    kl_crime_branch: [['ഒരു പോലീസ് ഉദ്യോഗസ്ഥന്റെ കണക്കുപുസ്തകങ്ങൾ ക്രൈംബ്രാഞ്ചിന് ലഭിച്ചതായി സൂചന. ചായയുടെ കണക്കുപോലും അതിലുണ്ടത്രേ.', "The Crime Branch is said to have a police officer's account books. Even the tea is written down, we hear."]],
    kl_tiger_word: [['കണ്ണൂരിലെ മത്സരയോട്ടക്കാരോട് പോലീസ്: നിർത്തണം. കടുവയോട് നാട്ടുകാർ: ബ്രേക്ക് പഠിക്കണം.', 'The police to the street racers of Kannur: stop. Residents to the Tiger: learn to brake.']],
    kl_convoy: [['മണൽ ലോറിയിൽ മനുഷ്യക്കടത്ത് എന്ന് അഭ്യൂഹം. ലോറിയിൽ മണലേ ഉണ്ടായിരുന്നുള്ളൂ എന്ന് ഡ്രൈവർ. മണൽ തുമ്മിയതായി ദൃക്സാക്ഷി.', 'Rumours of a man smuggled in a sand lorry. There was only sand in it, says the driver. A witness heard the sand sneeze.']],
    kl_theyyam: [['എസ് ഐ മാത്യു അറസ്റ്റിൽ. ചിറക്കലിൽ തെയ്യത്തിനിടെ, പുലർച്ചെ നാലുമണിക്ക്, അയ്യായിരം പേരുടെ മുന്നിൽ. സഹായിച്ചത് ആരെന്ന് പറയാൻ ക്രൈംബ്രാഞ്ച് തയ്യാറായില്ല.', 'SI Mathew has been arrested. At Chirakkal, during the theyyam, at four in the morning, before five thousand people. The Crime Branch would not say who had helped.']],
  },
  did: {
    escaped: [['നഗരത്തിൽ പോലീസിനെ വെട്ടിച്ച് ഒരു വാഹനം രക്ഷപ്പെട്ടു. ഡ്രൈവറുടെ വിവരണം പോലീസ് പുറത്തുവിട്ടു. രണ്ട് കണ്ണ്, ഒരു മൂക്ക്.', "A vehicle has got away from the police in town. The police have issued a description of the driver. Two eyes, one nose."], ['പോലീസിനെ ഓടിച്ചു മടുപ്പിച്ച ഡ്രൈവറെ ഇതുവരെ പിടികിട്ടിയിട്ടില്ല. വിവരം ലഭിക്കുന്നവർ അറിയിക്കുക. ആദ്യം ഞങ്ങളെ.', "The driver who wore out the police has still not been caught. If you know anything, tell somebody. Tell us first."]],
    escapedbig: [['നഗരത്തെ വിറപ്പിച്ച് പോലീസ് ചേസ്. റോഡ് അടച്ചിട്ടും ഡ്രൈവർ കടന്നു. റോഡ് പണി തീർക്കാൻ ഇതിലും നല്ല സമയമില്ലെന്ന് നഗരസഭ.', "A police chase shook the town. They closed the road and the driver got through. The municipality says there'll never be a better time to repair it."]],
    busted: [['പോലീസിനെ വെട്ടിക്കാൻ ശ്രമിച്ചയാൾ പിടിയിൽ. മണിക്കൂറുകൾക്കകം പുറത്തിറങ്ങി. ജാമ്യക്കാർ ആരെന്ന് അറിവായിട്ടില്ല.', 'A driver who tried to outrun the police was caught, and out within hours. Who paid the bail is not known.']],
    race: [['രാത്രിയിലെ മത്സരയോട്ടത്തിന് പുതിയ ജേതാവ്. പേര് ആർക്കും അറിയില്ല, വണ്ടി എല്ലാവർക്കും അറിയാം.', 'There is a new winner in the night races. Nobody knows the name. Everybody knows the car.']],
    crash: [['നഗരത്തിൽ ഇന്ന് പലയിടത്തും അപകടം. എല്ലായിടത്തും കണ്ടത് ഒരേ വണ്ടിയാണെന്ന് നാട്ടുകാർ. യാദൃച്ഛികമാകാമെന്ന് പോലീസ്.', 'Accidents in several parts of town today. Residents say they saw the same car at all of them. It may be a coincidence, say the police.']],
    wasted: [['റോഡിൽ പരിക്കേറ്റ് ആശുപത്രിയിലായ ആൾ ആരോടും പറയാതെ മടങ്ങി. ബിൽ അടച്ചിട്ടുണ്ട്.', 'Someone taken to hospital from the road has left without telling anyone. The bill was paid.']],
    taxi: [['നഗരത്തിൽ പുതിയ ടാക്സി ഡ്രൈവർ. കൃത്യസമയത്ത് എത്തിക്കുന്നു. യാത്രക്കാർ ഞെട്ടലിൽ.', 'There is a new taxi driver in town, who arrives on time. Passengers are in shock.']],
  },
  any: [
    ['തലശ്ശേരി ബസ് സ്റ്റാൻഡിന് മുന്നിലെ കുരുക്ക് പതിനാലാം മണിക്കൂറിലേക്ക്. കുരുക്കിനുള്ളിൽ ചായക്കട തുടങ്ങി.', 'The jam in front of the Thalassery bus stand is in its fourteenth hour. A tea shop has opened inside it.'], ['കിണറ്റിൽ വീണ പശുവിനെ രക്ഷിച്ചു. രക്ഷിക്കാൻ ഇറങ്ങിയവരെ രക്ഷിക്കാനുള്ള ശ്രമം തുടരുന്നു.', 'A cow that fell into a well has been rescued. Efforts to rescue the rescuers continue.'],
    ['ഇന്ന് ഹർത്താലില്ല. ആരും പ്രഖ്യാപിക്കാൻ മറന്നതാണെന്ന് സംശയം.', 'There is no hartal today. It is suspected that somebody forgot to call one.'], ['തേങ്ങയുടെ വില വീണ്ടും കൂടി. തെങ്ങിന് അറിയില്ല.', 'The price of coconuts has gone up again. The coconut trees have not been told.'],
    ['പുതിയ റോഡ് ഉദ്ഘാടനം ചെയ്തു. ഉദ്ഘാടനം കഴിഞ്ഞ് അടച്ചു.', 'A new road was opened today. After the opening it was closed.'], ['മുഴപ്പിലങ്ങാട് ബീച്ചിൽ പൂന്തിയ കാർ വേലിയേറ്റത്തിൽ കടലിലേക്ക് നീങ്ങി. കാർ സന്തോഷവാനായി കാണപ്പെട്ടു.', 'A car stuck in the sand at Muzhappilangad beach went out with the tide. It was seen to be happy.'],
    ['കാലാവസ്ഥ. ഇന്ന് മഴ പെയ്യാം, പെയ്യാതിരിക്കാം. കുടയെടുത്താൽ പെയ്യില്ല.', "The weather. It may rain today, or it may not. If you take an umbrella, it won't."], ['പയ്യന്നൂരിൽ മോഷണം പോയ സൈക്കിൾ തിരിച്ചുകിട്ടി. എണ്ണയിട്ട നിലയിലായിരുന്നു.', 'A bicycle stolen in Payyanur has been returned. It had been oiled.'],
    ['ബിരിയാണിയിൽ ഉരുളക്കിഴങ്ങ് ഇടണോ എന്ന ചർച്ച തലശ്ശേരിയിൽ സംഘർഷത്തിൽ കലാശിച്ചു. ഉരുളക്കിഴങ്ങ് പിൻവലിച്ചു.', 'A debate in Thalassery on whether potatoes belong in biriyani ended in a scuffle. The potatoes have been withdrawn.'], ['ട്രെയിൻ കൃത്യസമയത്ത് എത്തിയതിനെ തുടർന്ന് നൂറുകണക്കിന് പേർക്ക് ട്രെയിൻ നഷ്ടപ്പെട്ടു.', 'Hundreds missed their train today after it arrived on time.'],
  ],
};

// ---- the adverts (none of these shops exists)
export const ADS = [
  ['ചായ കുടിച്ചിട്ടും ഉറക്കം വരുന്നോ? കാക്ക ബ്രാൻഡ് ചായപ്പൊടി. ഒരു ഗ്ലാസ് കുടിച്ചാൽ അടുത്ത ആഴ്ച ഉറങ്ങാം.', 'Still sleepy after your tea? Crow Brand tea powder. One glass, and you can sleep next week.'], ['ഗോപാലൻ ആൻഡ് ഗോപാലൻ, വക്കീലന്മാർ. ഒരു ഗോപാലൻ വാദിക്കും. മറ്റേ ഗോപാലൻ സമ്മതിക്കും.', 'Gopalan and Gopalan, advocates. One Gopalan argues. The other Gopalan agrees.'],
  ['മണവാട്ടി ജ്വല്ലറി. സ്വർണ്ണം ഞങ്ങളുടേത്. കടം നിങ്ങളുടേത്. സന്തോഷം അമ്മായിയമ്മയുടേത്.', "Manavatti Jewellery. The gold is ours. The loan is yours. The joy is your mother-in-law's."], ['വളവിൽ ടയർ കരയുന്നോ? കരയട്ടെ. പുലിപ്പിടി ടയേഴ്സ്. പിടിച്ചാൽ വിടില്ല.', 'Do your tyres cry on the bends? Let them. Tiger Grip tyres. Once they hold, they never let go.'],
  ['കുഴിയിൽ ചാടി മടുത്തോ? നടുവേദന തൈലം. കണ്ണൂരിലെ റോഡുകൾ സ്പോൺസർ ചെയ്യുന്നത്.', 'Tired of potholes? Naduvedana back oil. Sponsored by the roads of Kannur.'], ['വിദേശത്ത് പോണോ? ഫ്ലൈ കുഞ്ഞാലി ട്രാവൽസ്. ടിക്കറ്റ് ഞങ്ങൾ തരും. തിരിച്ചുവരാൻ അമ്മ കരയും.', "Want to go abroad? Fly Kunhali Travels. We'll give you the ticket. Your mother's tears will bring you back."],
  ['ഇരുപത്തിനാല് മണിക്കൂറും തുറന്നിരിക്കുന്ന ഹോട്ടൽ പാതിര. പൊറോട്ട ചൂടോടെ. ബിൽ തണുത്തിട്ട് മതി.', 'Hotel Paathira, open twenty-four hours. Parotta while it\'s hot. The bill can cool first.'], ['പഴയ വണ്ടി വിൽക്കണോ? ആരുടേതാണെന്ന് ഞങ്ങൾ ചോദിക്കില്ല. ചാലയിൽ വരൂ.', "Selling an old car? We won't ask whose it is. Come to Chala."],
  ['ഇൻവെർട്ടർ ഉണ്ടോ? കറണ്ട് പോയാലും സീരിയൽ കാണാം. മിന്നൽ ഇൻവെർട്ടേഴ്സ്. കണ്ണീർ മുടങ്ങില്ല.', "Got an inverter? See your serial even in a power cut. Minnal Inverters. The tears won't stop."],
];

// ---- the police: the control room, on the wireless; and the officer in the jeep behind you, through the loudspeaker
export const CONTROL_ROOM = { id: 'control', name: 'കൺട്രോൾ റൂം', en: 'Control room', color: '#8ab8ff' };
export const COLOURS = { red: ['ചുവന്ന', 'red'], black: ['കറുത്ത', 'black'], white: ['വെളുത്ത', 'white'], blue: ['നീല', 'blue'], green: ['പച്ച', 'green'], yellow: ['മഞ്ഞ', 'yellow'], orange: ['ഓറഞ്ച്', 'orange'], grey: ['ചാരനിറമുള്ള', 'grey'], brown: ['തവിട്ടുനിറമുള്ള', 'brown'], pink: ['പിങ്ക്', 'pink'] };
export const KINDS = { car: ['കാർ', 'car'], bike: ['ബൈക്ക്', 'motorcycle'], jeep: ['ജീപ്പ്', 'jeep'], lorry: ['ലോറി', 'lorry'], bus: ['ബസ്', 'bus'], auto: ['ഓട്ടോ', 'auto'] };
export const seen = (c, k) => [`എല്ലാ യൂണിറ്റും ശ്രദ്ധിക്കുക. ഒരു ${COLOURS[c][0]} ${KINDS[k][0]}. പിന്തുടരുക.`, `All units. A ${COLOURS[c][1]} ${KINDS[k][1]}. Follow it.`];
export const CONTROL = {
  that: [['എല്ലാ യൂണിറ്റും ശ്രദ്ധിക്കുക. ആ വണ്ടി പിന്തുടരുക.', 'All units. Follow that vehicle.']],
  foot: [['എല്ലാ യൂണിറ്റും ശ്രദ്ധിക്കുക. പ്രതി കാൽനടയായി ഓടുന്നു.', 'All units. The suspect is running, on foot.']],
  north: [['വടക്കോട്ടാണ് പോകുന്നത്. ഓവർ.', 'Heading north. Over.']], south: [['തെക്കോട്ടാണ് പോകുന്നത്. ഓവർ.', 'Heading south. Over.']], east: [['കിഴക്കോട്ടാണ് പോകുന്നത്. ഓവർ.', 'Heading east. Over.']], west: [['പടിഞ്ഞാറോട്ടാണ് പോകുന്നത്. ഓവർ.', 'Heading west. Over.']],
  worse: [['കൂടുതൽ വണ്ടികൾ അയക്കുന്നുണ്ട്. പിടിച്ചുനിൽക്ക്.', "We're sending more vehicles. Hold on."], ['എസ് പി സാർ വിളിച്ചു. അദ്ദേഹത്തിന് സന്തോഷമില്ല.', 'The SP has called. He is not happy.'], ['ഇവനെ വിട്ടാൽ നാളെ പത്രത്തിൽ വരും. വിടരുത്.', "If we lose this one, it'll be in the papers tomorrow. Don't."]],
  block: [['മുന്നിൽ റോഡ് അടച്ചിട്ടുണ്ട്. അങ്ങോട്ട് ഓടിച്ചുവിട്.', 'The road ahead is closed. Drive him towards it.']], cut: [['ഒരു യൂണിറ്റ് മുന്നിൽ കയറാൻ നോക്കുന്നുണ്ട്.', 'One unit is trying to get ahead of him.']], down: [['ഒരു വണ്ടി പോയി. ഡ്രൈവർക്ക് കുഴപ്പമില്ല. വണ്ടിക്കുണ്ട്.', "We've lost a vehicle. The driver is all right. The vehicle isn't."]],
  gone: [['ആരെങ്കിലും കാണുന്നുണ്ടോ? ... ആരുമില്ലേ?', 'Does anyone have eyes on him? ... Anyone?'], ['കണ്ണിൽനിന്ന് മറഞ്ഞു. ഇടവഴികൾ നോക്ക്.', 'He is out of sight. Check the side roads.']], again: [['കണ്ടു! അവിടെത്തന്നെയുണ്ട്!', "Got him! He's right there!"]],
  lost: [['പോയി. എല്ലാവരും തിരിച്ചുവാ. ... റിപ്പോർട്ട് ആരെഴുതും?', "He's gone. Everyone come back. ... Who's going to write the report?"], ['ഇന്നത്തേക്ക് മതി. നമ്പർ കിട്ടിയോ? ... അതും ഇല്ലേ?', 'Enough for today. Did we get the number? ... Not even that?']], got: [['കിട്ടി! ചായ എന്റെ വക!', 'We got him! Tea is on me!']],
};
// (from the jeep. near: right behind you; first: as it begins)
export const HAILER = {
  first: [['വണ്ടി നിർത്ത്! പോലീസാ!', 'Stop the vehicle! Police!'], ['സൈഡാക്ക്! ഇപ്പോ സൈഡാക്ക്!', 'Pull over! Pull over now!']],
  near: [['നിർത്താനാ പറഞ്ഞത്!', 'I said stop!'], ['എങ്ങോട്ടാടോ ഈ ഓട്ടം?', "Where do you think you're running to?"], ['നിന്റെ നമ്പർ ഞാൻ എഴുതിയിട്ടുണ്ട്!', "I've written down your number!"], ['ഡീസലിന് എന്താ വിലയെന്നറിയോ!', 'Do you know what diesel costs!'], ['വഴി മാറ്! വഴി മാറ്!', 'Clear the way! Clear the way!'], ['നിർത്തിയാൽ നിനക്ക് നല്ലത്!', "It'll go better for you if you stop!"]],
  foot: [['ഓടരുത്! നിൽക്കവിടെ!', "Don't run! Stop right there!"]], got: [['കൈ പൊക്ക്! അനങ്ങരുത്!', "Hands up! Don't move!"]],
};
