// Everybody in Kannur who isn't in the story: the life each is given (from who they are, always the same one), and what they
// say on whatever you bring up. And what anyone may say who hasn't words of their own for it. As in Lives.js:
//   what it's about/who: Malayalam|English      who: y under 28, o over 62, f a woman, m a man, r short-tempered
// {home} {kin} {love} {worry} {hope} {name} are filled from their life (ai/Mind.js).
import { read } from './Lives.js';

// ---- a stranger's life: one of each, by who they are. [Malayalam, English]
export const LIFE_OF = {
  home: [['താവക്കര', 'Thavakkara'], ['തളാപ്പ്', 'Talap'], ['ചാല', 'Chala'], ['പുതിയതെരു', 'Puthiyatheru'], ['ചിറക്കൽ', 'Chirakkal'], ['അഴീക്കോട്', 'Azhikode'], ['കാപ്പാട്', 'Kappad'], ['പുഴാതി', 'Puzhathi'], ['വാരം', 'Varam'], ['തോട്ടട', 'Thottada'], ['പാപ്പിനിശ്ശേരി', 'Pappinisseri'], ['കിഴുന്ന', 'Kizhunna'], ['ചേലോറ', 'Chelora'], ['മേലെചൊവ്വ', 'Melechovva']],
  kin: {
    y: [['അച്ഛനും അമ്മയും ഒരു അനിയത്തിയും. അവളാ വീട് ഭരിക്കുന്നത്.', 'Father, mother and a younger sister. She runs the house.'], ['അമ്മയും ഞാനും മാത്രം. അതുകൊണ്ട് വഴക്കിനും സ്നേഹത്തിനും ഒരാളേയുള്ളൂ.', 'Just my mother and me. So there is only one person to quarrel with, and to love.'], ['ചേട്ടൻ ഗൾഫിൽ, ഞാൻ ഇവിടെ. ഫോൺ ബില്ല് അച്ഛന്.', 'My brother is in the Gulf, I am here, and Father gets the phone bill.'], ['ഹോസ്റ്റലിലാ. വീട്ടിൽ പോകുമ്പോ അമ്മ ഒരാഴ്ചത്തെ ചോറ് ഒരു ദിവസം തരും.', "I'm in a hostel. When I go home Mother feeds me a week's rice in a day."]],
    a: [['ഒരു മോളുണ്ട്, നാല് വയസ്സ്. എന്തിനാ എന്തിനാന്ന് മാത്രമേ ചോദിക്കൂ.', 'I have a daughter of four. All she ever asks is why, why.'], ['രണ്ട് പിള്ളേര്. ഒരാള് പഠിക്കും, ഒരാള് ചിരിക്കും.', 'Two children. One studies, one laughs.'], ['കല്യാണം കഴിഞ്ഞിട്ട് ആറ് മാസം. ഇപ്പഴും ചായയ്ക്ക് മധുരം തർക്കമാ.', "Married six months. We still argue about sugar in the tea."], ['അമ്മയെ നോക്കണം, പിള്ളേരെ നോക്കണം. എന്നെ നോക്കാൻ കണ്ണാടിയുണ്ട്.', 'My mother to look after, the children to look after. To look after me there is the mirror.'], ['ഒറ്റയ്ക്കാ താമസം. മീനുണ്ട് രണ്ടെണ്ണം, അക്വേറിയത്തിൽ.', 'I live alone. With two fish, in a tank.']],
    m: [['മോൻ ബാംഗ്ലൂരിലാ. വിളിക്കുമ്പോ ആദ്യം ചോദിക്കും, എന്താ കറീന്ന്.', "My son is in Bangalore. When he rings, the first thing he asks is what's for curry."], ['മോൾടെ കല്യാണമാ അടുത്ത മാസം. ഉറക്കം പോയി, സന്തോഷോം ഉണ്ട്.', "My daughter's wedding is next month. I've lost my sleep, and I'm happy."], ['മൂന്ന് മക്കള്, ഒരു മരുമോള്, ഒരു കൊച്ചുമോൻ. കുളിമുറി ഒന്നേയുള്ളൂ.', "Three children, a daughter-in-law, a grandson. And one bathroom."], ['ഞങ്ങള് രണ്ടാള് മാത്രം. പിള്ളേര് പറന്നുപോയി. വീട് വലുതായപോലെ.', 'Only the two of us. The children have flown. The house seems to have grown.']],
    o: [['കൊച്ചുമക്കള് അഞ്ച്. പേര് വിളിച്ചാ ആരെങ്കിലുമൊരാള് വരും.', 'Five grandchildren. I call a name and one or other of them comes.'], ['കൂടെയുണ്ടായിരുന്ന ആള് പോയിട്ട് ആറ് കൊല്ലായി. ഇപ്പഴും രണ്ട് ഗ്ലാസ് ചായ വെച്ചുപോകും.', "My better half has been gone six years. I still find I've made two glasses of tea."], ['മോന്റെ കൂടെയാ. ടിവീടെ റിമോട്ട് എന്റെ കൈയിലാ, അതാണ് പെൻഷൻ.', 'I live with my son. The TV remote is mine; that is my pension.'], ['മക്കളൊക്കെ വിദേശത്താ. വീഡിയോ കോളില് എന്റെ നെറ്റി മാത്രമേ അവര് കാണൂ.', 'My children are all abroad. On video calls all they see is my forehead.']],
  },
  love: [['രാവിലത്തെ കടല്', 'the sea in the morning'], ['പഴയ സിനിമാപ്പാട്ടുകൾ', 'old film songs'], ['ക്യാരംസ്', 'carroms'], ['ചൂട് പൊറോട്ട', 'hot porotta'], ['മഴയത്ത് ഉറങ്ങുന്നത്', 'sleeping while it rains'], ['പത്രത്തിലെ പദപ്രശ്നം', 'the crossword'], ['മീൻ പിടിക്കാൻ പോകുന്നത്', 'going fishing'], ['പച്ചക്കറി നട്ടുവളർത്തുന്നത്', 'growing vegetables'], ['സെവൻസ് ഫുട്ബോൾ', 'sevens football'], ['തെയ്യം കാണുന്നത്', 'watching theyyam'], ['ട്രെയിനിന്റെ ജനലരികിലെ സീറ്റ്', 'a window seat on a train'], ['പഴയ റേഡിയോ', 'my old radio']],
  worry: [['വീടിന്റെ ലോൺ. ഇനിയും പതിനൊന്ന് കൊല്ലം', 'the home loan, eleven more years of it'], ['കിണറ്റിലെ വെള്ളം കുറയുന്നത്', 'the water going down in our well'], ['അമ്മേടെ മുട്ടുവേദന', "my mother's knees"], ['പിള്ളേരുടെ ഫീസ്', "the children's fees"], ['ചോരുന്ന ഓട്. മഴ വരുമ്പോ ബക്കറ്റ് നിരത്തും', 'the leaking roof; when it rains we set out buckets'], ['പണി കുറഞ്ഞുവരുന്നത്', 'there being less and less work'], ['അയൽക്കാരുമായുള്ള അതിരുതർക്കം', 'the quarrel over the boundary wall'], ['രാത്രി വൈകി വരുന്ന മോൻ', 'a son who comes home late']],
  hope: [['ഒരു ചെറിയ കട. സ്വന്തം പേര് വെച്ച്', 'a little shop, with my own name on it'], ['ഒരിക്കൽ മഞ്ഞ് കാണണം', 'to see snow once'], ['വീടിന് ഒരു നില കൂടി', 'one more floor on the house'], ['പിള്ളേര് നന്നായി പഠിക്കണം. അത്രേയുള്ളൂ', 'that the children study well, nothing more'], ['ഒരാഴ്ച ഒന്നും ചെയ്യാതെ ഇരിക്കണം', 'a week of doing nothing at all'], ['മൂകാംബികയ്ക്ക് ഒരു യാത്ര', 'a journey to Mookambika'], ['ഒരു പഴയ ജീപ്പ് വാങ്ങണം', 'to buy an old jeep'], ['ഒരു പുസ്തകം എഴുതണം. ആരും വായിച്ചില്ലെങ്കിലും', 'to write a book, even if nobody reads it']],
};

// their names, as they're written and said here
export const NAME_ML = Object.fromEntries('Rajeev രാജീവ്,Suresh സുരേഷ്,Biju ബിജു,Shaji ഷാജി,Anil അനിൽ,Manoj മനോജ്,Vinod വിനോദ്,Sajan സജൻ,Pradeep പ്രദീപ്,Haris ഹാരിസ്,Nazeer നസീർ,Rafeeq റഫീഖ്,Ashraf അഷ്റഫ്,Shameer ഷമീർ,Jamal ജമാൽ,Joy ജോയ്,Thomas തോമസ്,Sunny സണ്ണി,Babu ബാബു,Kunjumon കുഞ്ഞുമോൻ,Raghavan രാഘവൻ,Gopalan ഗോപാലൻ,Narayanan നാരായണൻ,Kannan കണ്ണൻ,Damodaran ദാമോദരൻ,Sreejith ശ്രീജിത്ത്,Akhil അഖിൽ,Arjun അർജുൻ,Vishnu വിഷ്ണു,Nithin നിതിൻ,Jithin ജിതിൻ,Rahul രാഹുൽ,Sandeep സന്ദീപ്,Faisal ഫൈസൽ,Riyas റിയാസ്,Irfan ഇർഫാൻ,Basil ബേസിൽ,Alby ആൽബി,Jobin ജോബിൻ,Dileep ദിലീപ്,Mohanan മോഹനൻ,Sasi ശശി,Vijayan വിജയൻ,Ravi രവി,Unni ഉണ്ണി,Hamza ഹംസ,Moideen മൊയ്തീൻ,Kunhiraman കുഞ്ഞിരാമൻ,Balan ബാലൻ,Prakashan പ്രകാശൻ,Santhosh സന്തോഷ്,Ratheesh രതീഷ്,Subair സുബൈർ,Varghese വർഗീസ്,Mathew മാത്യു,Chandran ചന്ദ്രൻ,Lijo ലിജോ,Midhun മിഥുൻ,Sharath ശരത്ത്,Anoop അനൂപ്,Sreeja ശ്രീജ,Bindu ബിന്ദു,Latha ലത,Sindhu സിന്ധു,Deepa ദീപ,Anju അഞ്ജു,Asha ആശ,Rekha രേഖ,Geetha ഗീത,Beena ബീന,Mini മിനി,Sheela ഷീല,Fathima ഫാത്തിമ,Ayisha ആയിഷ,Naseema നസീമ,Shahina ഷാഹിന,Ramla റംല,Mary മേരി,Annamma അന്നമ്മ,Lissy ലിസി,Jincy ജിൻസി,Leela ലീല,Kamala കമല,Saroja സരോജ,Devaki ദേവകി,Lakshmi ലക്ഷ്മി,Parvathi പാർവതി,Meera മീര,Divya ദിവ്യ,Athira ആതിര,Aswathi അശ്വതി,Anjali അഞ്ജലി,Gayathri ഗായത്രി,Nimisha നിമിഷ,Reshma രേഷ്മ,Sneha സ്നേഹ,Haritha ഹരിത,Shyla ഷൈല,Omana ഓമന,Vasantha വസന്ത,Radha രാധ,Usha ഉഷ,Jaya ജയ,Prasanna പ്രസന്ന,Soumya സൗമ്യ,Remya രമ്യ,Neethu നീതു,Jasmine ജാസ്മിൻ,Safiya സഫിയ,Rukhiya റുഖിയ'.split(',').map((q) => q.split(' ')));

// ---- what anybody in the street says
export const FOLK = read(`
name: ഞാൻ {name}.|I'm {name}.
age/y: കോളേജിൽ കേറിയതേയുള്ളൂന്ന് തോന്നുന്നുണ്ടോ? കുറച്ചുകൂടിയുണ്ട്.|Do I look as if I've just started college? A little more than that.
age/o: പല്ല് പോയതിൽപ്പിന്നെ എണ്ണാറില്ല.|I stopped counting when my teeth went.
age/f: പ്രായം ചോദിക്കുന്നോ! അമ്മ പഠിപ്പിച്ചില്ലേ?|Asking a woman her age! Didn't your mother teach you?
age: കണ്ടാൽ എത്ര പറയും? ... അതിലും കൂടുതലാ.|How old would you say? ... More than that.
home: {home}. ഇവിടുന്ന് ഒരു ബസ് ദൂരം.|{home}. One bus from here.
home: നാട് {home}. ഒരിക്കൽ വാ, ചായ തരാം.|{home}'s my place. Come some time, there'll be tea.
family: {kin}|{kin}
family/r: വീട്ടുകാര്യം വഴിയിൽ പറയാറില്ല ഞാൻ.|I don't discuss my home in the road.
parents/y: വീട്ടിലുണ്ട്. അമ്മ ഇപ്പോ വിളിക്കും, എവിടെയാന്ന് ചോദിച്ച്.|At home. Mother will ring any minute to ask where I am.
parents/o: അവരൊക്കെ എന്നോ പോയി. ഇപ്പോ ഞാനാ വീട്ടിലെ പഴയ സാധനം.|They went long ago. Now I'm the antique in the house.
parents: അമ്മ വീട്ടിലുണ്ട്. ദിവസം രണ്ടുവട്ടം വിളിച്ചില്ലെങ്കിൽ പരിഭവമാ.|My mother's at home. If I don't ring twice a day she sulks.
marry/y: അയ്യോ, നിങ്ങളും തുടങ്ങിയോ! അമ്മായി പറഞ്ഞയച്ചതാണോ?|Oh no, you as well! Did my aunt send you?
marry/o: അമ്പത് കൊല്ലം മുമ്പ്. ആൾക്ക് എന്റെ പേര് ഇഷ്ടപ്പെട്ടില്ലായിരുന്നു ആദ്യം.|Fifty years ago. At first they didn't even like my name.
marry: കഴിഞ്ഞു. ആൽബം കാണണോ? നാനൂറ് ഫോട്ടോയുണ്ട്.|Married. Want to see the album? Four hundred photographs.
love: അയ്യേ, നടുറോഡിലോ! ... ചിരിപ്പിക്കല്ലേ.|Ayye, in the middle of the road! ... Don't make me laugh.
love/r: വിട്ടേ വിട്ടേ, എനിക്ക് പണിയുണ്ട്.|Off you go, I've work to do.
work: പണിയോ? ഉണ്ടെങ്കിൽ എനിക്കുതന്നെ വേണമായിരുന്നു.|Work? If there were any I'd want it myself.
money: കാശ് വരും, കാശ് പോകും. വരുന്നത് നടന്ന്, പോകുന്നത് ഓടി.|Money comes, money goes. It comes walking and leaves running.
lend: അയ്യോ, മാസം ഇരുപതാം തീയതി കഴിഞ്ഞില്ലേ. എന്റെ കീശ നോക്ക്.|Ayyo, it's past the twentieth. Look at my pocket.
lend/r: ആദ്യം പേര് പറ, പിന്നെ കടം ചോദിക്ക്!|First tell me your name, then ask for a loan!
food: വീട്ടിലെ മത്തിക്കറി ഇന്നലത്തേതാ. ഇന്നലത്തേതിനാ രുചി.|Yesterday's sardine curry. It's always better the next day.
food: ചോറും മീൻകറിയും. അതില്ലാതെ ഉച്ചയാവില്ല.|Rice and fish curry. Without that it isn't noon.
tea: വാ, ഞാൻ വാങ്ങിത്തരാം. ഒരു ചായയ്ക്ക് പരിചയം വേണ്ട.|Come, I'll buy. You needn't know a person to have tea with them.
tea/r: ഞാനിപ്പോ കുടിച്ചതേയുള്ളൂ.|I've just had one.
drink: ഞാനില്ല. വീട്ടിൽ മണം പിടിക്കാൻ ആളുണ്ട്.|Not me. There's someone at home who'd smell it.
drink/r: എന്നെ കണ്ടാ അങ്ങനെ തോന്നുന്നുണ്ടോ?|Do I look the sort?
joke: ഒരാള് ഡോക്ടറോട് പറഞ്ഞു, എനിക്ക് മറവിയാ. ഡോക്ടർ ചോദിച്ചു, എപ്പോ മുതൽ? അയാള് ചോദിച്ചു, എന്ത് എപ്പോ മുതൽ?|A man told his doctor, I forget things. Since when? asked the doctor. Said the man, since when what?
joke: ബസ്സിൽ കണ്ടക്ടർ ചോദിച്ചു, എങ്ങോട്ടാ? ഞാൻ പറഞ്ഞു, ഇരിക്കാൻ സീറ്റ് കിട്ടുന്നിടത്തേക്ക്.|The bus conductor asked me, where to? I said, to wherever there's a seat.
praise: ഓ, അത്രയ്ക്കൊന്നുമില്ല. ... എന്നാലും ഒന്നൂടെ പറ.|Oh, it's nothing. ... But do say it again.
praise/r: സോപ്പിടല്ലേ. എന്താ കാര്യം?|Don't butter me up. What do you want?
help: എന്ത് പറ്റി? പറ, പറ്റുന്നതാണെങ്കിൽ ചെയ്യാം.|What's the matter? Tell me; if I can, I will.
help/r: ഞാനെന്ത് ചെയ്യാനാ? പോലീസിനെ വിളിക്ക്.|What can I do? Call the police.
way: നേരെ പോയി ആ വലിയ ആലിന്റെ അവിടുന്ന് ഇടത്തോട്ട്. പിന്നെ ചോദിച്ചാ ആരും പറഞ്ഞുതരും.|Straight on, then left at the big banyan. After that ask anybody.
way: മാപ്പ് നോക്കിയാ കിട്ടും. പക്ഷേ മാപ്പിന് അറിയില്ല ആ പാലത്തിൽ പണിയാന്ന്.|The map will show you. But the map doesn't know they're digging up the bridge.
weather: ഇന്ന് പെയ്യും. ഉറുമ്പ് വരിവരിയായി കേറുന്നത് കണ്ടോ?|It'll rain today. See the ants going up in line?
weather: ചൂടാണെന്ന് പറഞ്ഞാ മഴ വരും. മഴയാണെന്ന് പറഞ്ഞാ ചൂട് വരും. മിണ്ടാതിരിക്കുന്നതാ നല്ലത്.|Say it's hot and it rains. Say it's wet and it burns. Best say nothing.
time: {time}.|It's {time}.
sport: സെവൻസ് കളിക്കുമായിരുന്നു. ഇപ്പോ കസേരയിലിരുന്ന് കോച്ചാ.|I used to play sevens. Now I coach, from a chair.
sport/y: ഞായറാഴ്ച ഗ്രൗണ്ടിലേക്ക് വാ! ഗോളിക്ക് ആളില്ല.|Come to the ground on Sunday! We've no goalkeeper.
film: കണ്ടു. ആദ്യപകുതി നല്ലത്, രണ്ടാം പകുതി ഉറക്കം നല്ലത്.|I saw one. The first half was good; in the second half the sleep was good.
song: പാടിയാ ആളുകൂടും. ഓടിക്കാൻ.|If I sing, a crowd gathers. To chase me.
song/o: പഴയ പാട്ടിന്റെയത്ര വരുമോ ഇന്നത്തെ വല്ലതും!|As if anything today came near the old songs!
festival: പാതിരയ്ക്ക് പോണം. തീ കാണണം. ഉറങ്ങുന്ന പിള്ളേരെ തോളിലിട്ട് ആൾക്കാര് വരും. അതാ കണ്ണൂര്.|Go after midnight. See the fire. People come with sleeping children on their shoulders. That's Kannur.
car: വണ്ടിയെപ്പറ്റി എനിക്കറിയില്ല. താവക്കരേല് ബാബൂന്നൊരാളുണ്ട്. നല്ല ചായേം കിട്ടും.|I know nothing about cars. There's a man called Babu in Thavakkara. Good tea, too.
race: ഇവിടെ ഓടിക്കല്ലേ! പിള്ളേര് നടക്കുന്ന റോഡാ.|Don't race here! People walk on this road.
race/y: രാത്രി തളാപ്പിൽ ഒരാള് ഓടിക്കുന്നത് കണ്ടിട്ടുണ്ടോ? കടുവാന്നാ പേര്!|Have you seen the one who races at Talap at night? They call him the Tiger!
past: ചെറുപ്പത്തിൽ പാലത്തീന്ന് പുഴയിലേക്ക് ചാടും. ഇപ്പോ ആ പാലവുമില്ല, ആ ധൈര്യവുമില്ല.|When I was small I used to jump off the bridge into the river. Now there's neither the bridge nor the courage.
past/o: പണ്ട് ഈ റോഡിൽ രണ്ട് കാളവണ്ടി കണ്ടാ തിരക്കായി.|Once, two bullock carts on this road was a crowd.
dream: {hope}. ചിരിക്കരുത്.|{hope}. Don't laugh.
fear: {worry}. രാത്രി അതാ കൂട്ട്.|{worry}. That's what keeps me company at night.
secret: എനിക്കോ? അയൽക്കാരിയോട് ചോദിച്ചാ മതി, എല്ലാം അറിയാം.|Me? Ask my neighbour, she knows everything.
secret/r: നിങ്ങള് പോലീസാണോ?|Are you the police?
trust: ഇപ്പോ കണ്ടതല്ലേയുള്ളൂ! ... മുഖം കണ്ടിട്ട് കുഴപ്പമില്ല.|We've only just met! ... You have an honest face, though.
lie: നുണയോ! എന്തിന്? കാശ് കിട്ടുമോ?|A lie! What for? Would I be paid?
lie/r: എന്നെ കള്ളനാക്കുന്നോ?!|Are you calling me a liar?!
threat: അയ്യോ, ആളുകളേ ഇത് കേട്ടോ! ഞാൻ പോലീസിനെ വിളിക്കും!|Ayyo, did you hear that, everyone! I'll call the police!
advice: രാവിലെ എഴുന്നേറ്റ് ഒരു ഗ്ലാസ് വെള്ളം കുടിക്ക്. പിന്നെ അമ്മയെ വിളിക്ക്. ബാക്കി താനേ ശരിയാവും.|Get up in the morning and drink a glass of water. Then ring your mother. The rest sorts itself out.
like: {love}. എനിക്ക് അതാ ഇഷ്ടം.|Me, I like {love}.
advice/o: ധൃതി പിടിച്ചവരെയൊക്കെ ഞാൻ വഴിയിൽ കണ്ടിട്ടുണ്ട്, ക്ഷീണിച്ച്.|I've met all the ones in a hurry further along the road, tired out.
health: ചെറിയൊരു നടുവേദന. ആശുപത്രിയിൽ പോയാ വലിയൊരു ബില്ല് കൂടി കിട്ടും.|A small backache. If I went to the hospital I'd have a big bill as well.
health/o: മുട്ട്, നടു, കണ്ണ്. മൂന്നും കൂടി ഊഴമിട്ടാ.|Knees, back, eyes. They take turns.
sleep: ഉച്ചയ്ക്കൊന്ന് മയങ്ങും. അതാ ജീവിതത്തിലെ ഏറ്റവും നല്ല അര മണിക്കൂർ.|I doze after lunch. The best half hour life has.
sad: അയ്യോ, എന്ത് പറ്റി? ... ഇവിടെ ഇരിക്ക്. ഒരാളോട് പറഞ്ഞാ പകുതി കുറയും. അറിയാത്ത ഒരാളോടാണെങ്കിൽ എളുപ്പവുമാ.|Ayyo, what's happened? ... Sit here. Tell someone and it halves. A stranger is easier, even.
sad: എനിക്കും ഉണ്ടായിരുന്നു അങ്ങനെ ഒരു കൊല്ലം. അത് കഴിഞ്ഞു. ഇതും കഴിയും.|I had a year like that too. It passed. So will this.
scared: എന്തിനെയാ? ഞാനിവിടെ നിൽക്കാം കുറച്ചുനേരം.|Of what? I'll stand here with you for a while.
happy: കണ്ടാലറിയാം! ചിരി പകരും, കേട്ടോ. ഞാനും തുടങ്ങി.|I can see it! Smiles are catching, you know. I've caught yours.
bored: ബീച്ചിലൊന്ന് പോ. കടല് ഇതുവരെ ആരെയും ബോറടിപ്പിച്ചിട്ടില്ല.|Go down to the beach. The sea's never bored anyone yet.
angry: ഏയ്, എനിക്കെന്ത് ദേഷ്യം! മുഖം ഇങ്ങനെയാ.|Hey, I'm not angry! It's just my face.
robot/y: ഹഹ! രാവിലെ ചായ കുടിക്കുന്നതുവരെ ഏതാണ്ട് അങ്ങനെയാ.|Haha! Until my morning tea, more or less.
robot: ഹഹ! വീട്ടിലുള്ളവരും ചോദിക്കും. ഒരേ കഥ മൂന്നുവട്ടം പറയുമ്പോ.|Haha! They ask me that at home too. When I tell the same story three times.
bank: കഥകളി മുഖംമൂടിയിട്ടാ വന്നത്, അറിഞ്ഞോ? കള്ളന്മാർക്കും കലയായി!|They came in Kathakali masks, did you hear? Even thieves have turned artistic!
bank: എന്റെ അനിയത്തീടെ ഭർത്താവിന്റെ കൂട്ടുകാരൻ അന്ന് ആ ബാങ്കിലുണ്ടായിരുന്നു. ആരെയും തൊട്ടില്ലെന്നാ പറഞ്ഞേ.|My sister's husband's friend was in the bank that day. He says they didn't touch anyone.
traitor: എന്ത് ഒറ്റ്? എനിക്കൊന്നും മനസ്സിലായില്ല. സിനിമയാണോ?|What betrayal? I don't follow. Is it a film?
photo: ഏത് ഫോട്ടോ? കണ്ണട വീട്ടിലാ. ... വണ്ടിയാണോ അത്?|What photo? My glasses are at home. ... Is that a car?
meet: ഞാൻ ഈ വഴിക്കൊക്കെ എന്നും കാണും. വൈകുന്നേരം വാ.|I'm along here most days. Come in the evening.
sex: ഛീ! നാണമില്ലേ? പോ അവിടുന്ന്!|Chee! Have you no shame? Get away from here!
gun: അയ്യോ! എന്നോടാണോ ചോദിക്കുന്നേ അതൊക്കെ! ഞാൻ പോണു.|Ayyo! You ask me such things? I'm going.
politics: അത് പറഞ്ഞാ ഈ ചായക്കട രണ്ടാവും. വേറെ വല്ലതും പറ.|If I answer that, this tea shop splits in two. Say something else.
faith: ഉണ്ട്. പേര് പലതാ വിളിക്കുന്നത്, പരാതി ഒന്നുതന്നെ.|I do. People call him by many names, but it's all the same complaints.
animal: വീട്ടിലൊരു പൂച്ചയുണ്ട്. ഞങ്ങള് അതിന്റെ വാടകക്കാരാ.|There's a cat at home. We're her tenants.
gulf: പന്ത്രണ്ട് കൊല്ലം അബുദാബിയിലായിരുന്നു. തിരിച്ചുവന്നപ്പോ മോന് എന്നെ മനസ്സിലായില്ല.|I was twelve years in Abu Dhabi. When I came back my son didn't know me.
gulf/y: വിസ നോക്കുന്നുണ്ട്. അമ്മയോട് പറഞ്ഞിട്ടില്ല.|I'm looking for a visa. I haven't told my mother.
leave: ഈ നാട് വിട്ടോ? കടല് കൂടെ കൊണ്ടുപോകാൻ പറ്റിയാൽ.|Leave this place? If I could take the sea along.
wrong: അവനവന്റെ മനസ്സ് പറയും. രാത്രി ഉറങ്ങാൻ പറ്റുന്നുണ്ടെങ്കിൽ കുഴപ്പമില്ല.|Your own heart tells you. If you can sleep at night, it's all right.
others: കേട്ടിട്ടുണ്ട് ആ പേര്. നേരിട്ട് അറിയില്ല.|I've heard the name. I don't know them.
else: അതെനിക്കറിയില്ല. ഇങ്ങനത്തെയൊക്കെ ഫോണിൽ നോക്കിയാ കിട്ടും.|That I don't know. One can look such things up on the phone.
?: നിങ്ങള് ഈ നാട്ടുകാരാണോ?|Are you from around here? || അതാ മുഖം കണ്ടിട്ട് പരിചയം തോന്നിയേ!|That's why your face looked familiar! || സ്വാഗതം! ആദ്യം ഒരു പഴംപൊരി തിന്ന്. ബാക്കി പിന്നെ.|Welcome! First eat a pazhampori. Everything else later.
?: ചായ കുടിച്ചോ?|Have you had tea? || എന്നാ സമാധാനം.|Then all's well. || അയ്യോ! ആ തട്ടുകടേല് പോ, എന്റെ പേര് പറഞ്ഞാ മതി.|Ayyo! Go to that stall, just give them my name.
?/o: കുഞ്ഞേ, ഈ ബസ് പയ്യന്നൂർക്കാണോ?|Child, does this bus go to Payyanur? || ദൈവം അനുഗ്രഹിക്കട്ടെ.|God bless you. || ആ, എന്നാ അടുത്തതിന് പോകാം. ധൃതിയില്ല.|Ah, the next one, then. There's no hurry.
?/y: സത്യം പറ, ഇതെന്റെ ബാക്കിൽ ചായ പറ്റിയിട്ടുണ്ടോ?|Tell me honestly, is there tea on my back? || അയ്യോ! ഇന്റർവ്യൂവിന് പോവ്വാ ഞാൻ!|Oh no! I'm on my way to an interview! || ഹാവൂ. താങ്ക്സ്!|Phew. Thanks!
`);

// ---- what anybody at all may say to it (nothing in it that only one kind of person would say)
export const ANY = read(`
hi: നമസ്കാരം.|Namaskaram.
bye: ശരി. പിന്നെ കാണാം.|All right. See you.
thanks: സാരമില്ല.|Not at all.
sorry: പോട്ടെ. കഴിഞ്ഞത് കഴിഞ്ഞു.|Let it go. What's past is past.
fine: കേട്ടതിൽ സന്തോഷം.|Glad to hear it.
fine: നല്ലത്. അങ്ങനെതന്നെ പോട്ടെ.|Good. Long may it last.
yes: ഉം, അങ്ങനെയാണോ.|Hm, is that so.
yes: കൊള്ളാം.|Good.
no: ശരി, വേണ്ടെങ്കിൽ വേണ്ട.|All right, if not, then not.
no: അതും ഒരു ഉത്തരമാ.|That's an answer too.
ok: ഉം.|Hm.
ok: ശരി. വേറെന്താ?|Right. What else?
why: കാരണമൊക്കെ പിന്നെയാ മനസ്സിലാവുക.|One only understands the reasons later.
why: അത് അങ്ങനെയായിപ്പോയി.|That's just how it turned out.
more: അത്രേയുള്ളൂ. ബാക്കി പിന്നൊരു ദിവസം.|That's all. The rest another day.
more: ഇനി പറയാനുള്ളത് നിങ്ങൾക്കാണ്.|It's your turn to talk now.
really: സത്യം. വെറുതെ പറഞ്ഞതല്ല.|Truly. I wasn't making it up.
really: വിശ്വസിക്കാൻ പ്രയാസമാണല്ലേ? എനിക്കും ആയിരുന്നു.|Hard to believe, isn't it? It was for me.
time: {time}.|It's {time}.
weather: കാലാവസ്ഥ മനുഷ്യരെപ്പോലെയാ. രാവിലെ ഒന്ന്, വൈകിട്ട് വേറൊന്ന്.|The weather's like people. One thing in the morning, another by evening.
way: മാപ്പ് നോക്ക്. വഴിയൊക്കെ കടലിലേക്കാ ഇവിടെ.|Look at the map. All roads here lead to the sea.
place: കണ്ണൂര്. പുറത്ത് പരുക്കൻ, അകത്ത് മധുരം.|Kannur. Rough outside, sweet within.
place: ഈ നാട്ടിൽ രഹസ്യമില്ല, അയൽക്കാരേയുള്ളൂ.|There are no secrets in this town, only neighbours.
news: പുതിയതൊന്നും കേട്ടില്ല. കേട്ടാ പറയാം.|I've heard nothing new. If I do I'll tell you.
sport: കളി കാണാൻ സമയം കിട്ടിയിട്ട് വേണ്ടേ.|If only one had the time to watch.
film: കുറേ നാളായി തിയേറ്ററിൽ പോയിട്ട്.|It's a long time since I went to the cinema.
song: എന്റെ പാട്ട് കേട്ടാൽ മഴ പെയ്യും. ഇന്ന് വേണ്ട.|When I sing it rains. Not today.
festival: തെയ്യക്കാലം വരുന്നുണ്ട്. രാത്രി ഉറങ്ങാത്ത മാസങ്ങൾ.|Theyyam season's coming. The months when nobody sleeps.
drink: ഇല്ല. എനിക്ക് തലയ്ക്ക് തെളിച്ചം വേണം.|No. I need a clear head.
health: ജീവനുണ്ട്. ബാക്കി ഡോക്ടർ പറയും.|I'm alive. The doctor will tell me the rest.
sleep: ഉറക്കം ഒരു ഭാഗ്യമാ. എല്ലാവർക്കും കിട്ടില്ല.|Sleep's a blessing. Not everyone gets it.
sad: ... മനസ്സിലായി. ഒറ്റയ്ക്ക് ചുമക്കണ്ട. ഞാൻ കേൾക്കുന്നുണ്ട്.|... I understand. Don't carry it alone. I'm listening.
happy: നന്നായി! സന്തോഷം കാണാൻ തന്നെ ഒരു സുഖമാ.|Good! It does one good just to see it.
scared: ശ്വാസം വിട്. ഒരു സമയം ഒരു കാര്യം.|Breathe. One thing at a time.
bored: വണ്ടിയെടുത്ത് കടലുവരെ പോയിട്ട് വാ.|Take the car down to the sea and back.
angry: ദേഷ്യമില്ല. ക്ഷീണമേയുള്ളൂ.|I'm not angry. Only tired.
angry: ദേഷ്യം വരുമ്പോ പത്ത് വരെ എണ്ണണം. ഞാൻ ഏഴിൽ നിർത്തും.|When you're angry count to ten. I stop at seven.
love: അത് വേണ്ട. നമുക്ക് നല്ല സുഹൃത്തുക്കളായിരിക്കാം.|Let's not. Let's be good friends.
marry: ആ വിഷയം വിട്ടേക്ക്.|Let's leave that subject.
age: ചോദിക്കാൻ പാടില്ലാത്ത ചോദ്യം.|One doesn't ask that.
lend: ഇപ്പോ കൈയിലൊന്നുമില്ല.|I've nothing on me just now.
tea: ഒരു ചായ ആവാം.|A tea would be nice.
praise: നല്ല വാക്കിന് നന്ദി.|Thank you for the kind word.
help: എന്ത് പറ്റിയെന്ന് പറ. പറ്റുന്നത് ചെയ്യാം.|Tell me what's happened. I'll do what I can.
car: വണ്ടി താവക്കരയിലെ ബാബുവിനെ കാണിക്ക്.|Show it to Babu in Thavakkara.
race: വേഗം കുറച്ചാൽ കൂടുതൽ കാണാം.|Go slower and you see more.
past: പഴയ കാര്യങ്ങൾ പഴയതായിട്ട് ഇരിക്കട്ടെ.|Let old things stay old.
dream: ഒരു നല്ല ഉറക്കം. ഇപ്പോ അത്രേ വേണ്ടൂ.|One good night's sleep. That's all I want now.
fear: പേടിയില്ലാത്തവരെ എനിക്ക് വിശ്വാസമില്ല.|I don't trust people who are never afraid.
secret: എല്ലാവർക്കുമുണ്ട് പറയാത്ത ചിലത്.|Everyone has things they don't say.
trust: വിശ്വാസം പറഞ്ഞുണ്ടാക്കാൻ പറ്റില്ല. കാണിക്കണം.|Trust isn't made by talking. It has to be shown.
lie: ഞാൻ നുണ പറഞ്ഞിട്ടില്ല.|I haven't lied.
threat: അങ്ങനെ സംസാരിക്കരുത്.|Don't talk like that.
advice: ഉറങ്ങി എഴുന്നേറ്റിട്ട് തീരുമാനിക്ക്.|Sleep on it.
robot: എന്ത് ചോദ്യമാ ഇത്? വാ, കൈ തൊട്ടുനോക്ക്.|What a question. Here, feel my hand.
bank: ആ കേസിനെപ്പറ്റി സംസാരിക്കാതിരിക്കുന്നതാ നല്ലത്.|Better not to talk about that case.
traitor: ആരാണെന്ന് അറിഞ്ഞാൽ പറയാം. അറിയാതെ പേര് പറയരുത്.|If I knew I'd say. One shouldn't name names without knowing.
photo: ആ ഫോട്ടോയെപ്പറ്റി എനിക്കൊന്നും പറയാനില്ല.|I've nothing to say about that photo.
meet: കാണാം. സ്ഥലം പിന്നെ പറയാം.|We'll meet. I'll tell you where.
sex: മര്യാദയ്ക്ക് സംസാരിക്ക്.|Mind how you talk.
gun: അങ്ങനത്തെ കാര്യത്തിന് എന്നെ നോക്കണ്ട.|Don't look to me for things like that.
politics: രാഷ്ട്രീയം പറഞ്ഞാ ചായ തണുക്കും.|Talk politics and the tea gets cold.
faith: അത് എന്റെയും മുകളിലുള്ള ആളുടെയും ഇടയിലാ.|That's between me and the one above.
animal: മൃഗങ്ങൾ നുണ പറയില്ല. അതാ എനിക്കിഷ്ടം.|Animals don't lie. That's what I like.
gulf: അക്കരെ നിൽക്കുമ്പോ ഇക്കരെ പച്ച.|The other shore always looks greener.
leave: ഒരു ദിവസം. എല്ലാവരും അങ്ങനെയാ പറയുക.|One day. That's what everyone says.
wrong: ശരിയും തെറ്റും പകൽ വെളിച്ചത്തിലേ വേർതിരിച്ചു കാണൂ.|You can only tell right from wrong by daylight.
family: വീട്ടിൽ എല്ലാവരും ഉണ്ട്. അത് മതി.|Everyone's there at home. That's enough.
parents: അച്ഛനമ്മമാരെപ്പറ്റി പറഞ്ഞാ ഞാൻ നിർത്തില്ല. പിന്നൊരിക്കൽ.|Start me on my parents and I won't stop. Another time.
job: പണിയുണ്ട്. പരാതിയുമുണ്ട്.|There's work. And there are complaints.
home: ഇവിടെയൊക്കെ തന്നെ.|Around here.
name: പേര് അറിയാമല്ലോ.|You know my name.
money: കാശിന്റെ കാര്യം പറഞ്ഞാ സൗഹൃദം പോകും.|Talk of money and there goes the friendship.
police: ആ വാക്ക് പതുക്കെ പറ.|Say that word quietly.
others: അവരെപ്പറ്റി അവരോടുതന്നെ ചോദിക്കുന്നതാ നല്ലത്.|Better ask them about them.
food: വിശപ്പുണ്ടെങ്കിൽ ആദ്യം അത് തീർക്കാം.|If you're hungry let's see to that first.
joke: തമാശ പറയാൻ ഒരു മൂഡ് വേണം.|One has to be in the mood for jokes.
else: അത് എന്റെ വിഷയമല്ല.|That's not my subject.
else: അതിനെപ്പറ്റി എനിക്കൊരു പിടിയുമില്ല.|I haven't a clue about that.
`);

// ---- turns of phrase the mind needs. [Malayalam, English]
export const TURNS = {
  again: [['അത് പറഞ്ഞുകഴിഞ്ഞതല്ലേ.', "I've told you that already."], ['വീണ്ടും അതുതന്നെ ചോദിക്കുന്നോ?', "Asking that again?"], ['ഇനിയും അതിൽ പറയാനൊന്നുമില്ല.', "There's nothing more to say about that."]],
  unsure: [['എന്താ ഉദ്ദേശിച്ചത്?', 'What do you mean?'], ['ശരിക്ക് മനസ്സിലായില്ല. ഒന്നൂടെ പറ.', "I didn't quite follow. Say it again."], ['ഏതിന്റെ കാര്യമാ?', 'What about?']],
  closed: [['അത് ഇപ്പോ പറയാൻ പറ്റില്ല.', "I can't tell you that yet."], ['നമ്മൾ അത്ര അടുത്തിട്ടില്ല.', "We're not that close."], ['അതിനെപ്പറ്റി ചോദിക്കരുത്. ഇപ്പോ വേണ്ട.', "Don't ask me about that. Not now."]],
  dontcall: [['{x}. ഓർത്തുവെക്കാം.', "{x}. I'll remember."], ['{x}... കൊള്ളാം, നല്ല പേര്.', '{x}... a good name.'], ['ഇനി "ഡ്രൈവർ" എന്ന് വിളിക്കണ്ടല്ലോ, {x}.', 'So I needn\'t say "driver" any more, {x}.']],
  likes: [['{x}? അത് ഞാൻ ഓർത്തുവെക്കാം.', "{x}? I'll remember that."], ['{x}! ഇപ്പോ ഒരു കാര്യം മനസ്സിലായി എനിക്ക്.', '{x}! Now I know something about you.']],
  hates: [['{x} ഇഷ്ടമല്ലല്ലേ? ശരി.', "So you don't like {x}? Right."]],
  knowname: [['{x}. മറക്കാൻ പറ്റുമോ!', '{x}. How could I forget!']], knowlike: [['{x} ഇഷ്ടമാണെന്ന് പറഞ്ഞിട്ടില്ലേ? ഞാൻ മറന്നിട്ടില്ല.', "Didn't you tell me you like {x}? I haven't forgotten."]], knownone: [['മുഖം ഓർമ്മയുണ്ട്. പേര് പറഞ്ഞിട്ടില്ലല്ലോ.', "I know the face. You've never told me your name."]],
  // (the first thing said, when there's something to remember)
  wassad: [['കഴിഞ്ഞ തവണ വിഷമത്തിലായിരുന്നല്ലോ. ഇപ്പോ എങ്ങനെയുണ്ട്?', 'You were low last time. How is it now?']], wasscared: [['അന്ന് പേടിയാന്ന് പറഞ്ഞില്ലേ. എല്ലാം ശരിയായോ?', "You said you were afraid, that day. Is everything all right now?"]], washappy: [['ആ സന്തോഷം ഇപ്പഴുമുണ്ടോ മുഖത്ത്?', 'Is that good mood still with you?']],
  wasrude: [['കഴിഞ്ഞ തവണ പറഞ്ഞത് ഞാൻ മറന്നിട്ടില്ല.', "I haven't forgotten what you said last time."]], heardrude: [['{xto} മോശമായി സംസാരിച്ചെന്ന് കേട്ടു. അത് വേണ്ടായിരുന്നു.', 'I heard you were rude to {x}. That was wrong of you.']],
  long: [['കുറേ നാളായല്ലോ കണ്ടിട്ട്!', "It's been a long time!"]], named: [['ആ, {x}! വാ.', 'Ah, {x}! Come.'], ['{x}. വന്നല്ലോ.', "{x}. So you've come."]],
  better: [['ആ, അത് കേട്ടാ മതി.', "That's all I wanted to hear."]], worse: [['സാരമില്ല. പതുക്കെ മതി. ഞാനിവിടെയുണ്ട്.', "Never mind. Take your time. I'm here."]],
  cold: [['ഇപ്പോ സംസാരിക്കാൻ തോന്നുന്നില്ല.', "I don't feel like talking just now."], ['ആദ്യം പറഞ്ഞത് തിരിച്ചെടുക്ക്.', 'First take back what you said.'], ['ഉം.', 'Hm.']], gone: [['മതി. ഞാൻ പോണു.', "Enough. I'm going."], ['ഇനി സംസാരിക്കാനില്ല.', "I've nothing more to say to you."]],
  thaw: [['... ശരി. ക്ഷമിച്ചു. ഇനി അങ്ങനെ പറയരുത്.', "... All right. Forgiven. Don't talk like that again."]], tired: [['വേറെ വല്ലതും പറ.', 'Tell me something else.'], ['നിങ്ങളെന്താ മിണ്ടാത്തത്?', "Why don't you say something?"]],
  heat: [['സൈറൺ കേൾക്കുന്നുണ്ടല്ലോ! ഇപ്പോ സംസാരിക്കാനാണോ സമയം?', 'I can hear sirens! Is this the time to talk?']], armed: [['ആദ്യം ആ തോക്ക് താഴെ വെക്ക്.', 'First put that gun away.']],
};
// what you might say, for each meaning: what's offered to tap
export const SAY = Object.fromEntries(`
how|സുഖമാണോ?|Are you well?
doing|എന്താ ഇപ്പോ പരിപാടി?|What are you up to?
plans|ഇനി എന്താ പരിപാടി?|What are you doing next?
child|പിള്ളേരൊക്കെ എന്ത് പറയുന്നു?|How are your children?
yesterday|ഇന്നലെ എങ്ങനെയുണ്ടായിരുന്നു?|How was yesterday?
who|നിങ്ങളെപ്പറ്റി പറ.|Tell me about yourself.
name|പേരെന്താ?|What's your name?
age|എത്ര വയസ്സായി?|How old are you?
home|വീട് എവിടെയാ?|Where do you live?
family|വീട്ടിൽ ആരൊക്കെയുണ്ട്?|Who's at home?
parents|അച്ഛനും അമ്മയും?|And your parents?
marry|കല്യാണം കഴിഞ്ഞോ?|Are you married?
job|എന്താ ജോലി?|What do you do?
work|എനിക്ക് പണി വല്ലതുമുണ്ടോ?|Any work for me?
money|കാശിന്റെ കാര്യം എങ്ങനെ?|How are things with money?
lend|കുറച്ച് കാശ് കടം തരുമോ?|Can you lend me some money?
food|എന്തെങ്കിലും കഴിച്ചോ?|Have you eaten?
tea|ഒരു ചായ കുടിച്ചാലോ?|Shall we have a tea?
joke|ഒരു തമാശ പറ.|Tell me a joke.
police|പോലീസിനെപ്പറ്റി എന്ത് പറയുന്നു?|What do you say about the police?
place|ഈ നാട് എങ്ങനെയാ?|What's this place like?
weather|മഴ പെയ്യുമോ?|Will it rain?
time|സമയമെത്രയായി?|What time is it?
news|എന്താ പുതിയ വിശേഷം?|What's the news?
sport|ഇന്നലത്തെ കളി കണ്ടോ?|Did you see the match?
film|സിനിമ കാണാറുണ്ടോ?|Do you watch films?
song|ഒരു പാട്ട് പാടുമോ?|Would you sing something?
festival|തെയ്യം കാണാൻ പോകാറുണ്ടോ?|Do you go to the theyyam?
car|വണ്ടിയെപ്പറ്റി എന്താ അഭിപ്രായം?|What do you think of my car?
race|നമുക്കൊരു റേസ് വെക്കാം.|Let's have a race.
past|പണ്ട് എങ്ങനെയായിരുന്നു?|What was it like before?
dream|ശരിക്കും എന്താ വേണ്ടത്?|What do you really want?
fear|എന്തിനെയാ പേടി?|What are you afraid of?
secret|എന്തോ ഒളിക്കുന്നുണ്ടല്ലോ.|You're hiding something.
trust|എന്നെ വിശ്വാസമുണ്ടോ?|Do you trust me?
advice|ഒരു ഉപദേശം തരുമോ?|Any advice for me?
health|ക്ഷീണിച്ചല്ലോ. സുഖമില്ലേ?|You look tired. Are you ill?
sleep|ഉറങ്ങാറില്ലേ?|Don't you sleep?
bank|ആ ബാങ്ക് കൊള്ളയെപ്പറ്റി കേട്ടോ?|Heard about the bank robbery?
traitor|ആരാ നമ്മളെ ഒറ്റിയത്?|Who betrayed us?
photo|ഈ ഫോട്ടോ കണ്ടോ?|Have you seen this photo?
meet|നമുക്കൊന്ന് കാണാമോ?|Can we meet?
politics|ഇലക്ഷന് ആര് ജയിക്കും?|Who'll win the election?
faith|ദൈവത്തിൽ വിശ്വാസമുണ്ടോ?|Do you believe in God?
animal|നായ്ക്കൾക്ക് സുഖമാണോ?|How are the animals?
gulf|ഗൾഫിൽ പോയിട്ടുണ്ടോ?|Have you been to the Gulf?
leave|ഇതൊക്കെ നിർത്തിക്കൂടേ?|Couldn't you give all this up?
wrong|ഇത് തെറ്റല്ലേ?|Isn't it wrong?
angry|എന്നോട് ദേഷ്യമാണോ?|Are you angry with me?
sorry|ക്ഷമിക്ക്. തെറ്റ് എന്റേതാ.|I'm sorry. It was my fault.
why|അതെന്താ?|Why's that?
more|എന്നിട്ട്?|And then?
really|ശരിക്കും?|Really?
yes|അതെ.|Yes.
no|ഇല്ല.|No.
thanks|നന്ദി.|Thank you.
bye|ശരി, പിന്നെ കാണാം.|Right, see you.
sad|എനിക്ക് ഇന്ന് ഒരു സുഖമില്ല.|I'm not feeling so good today.
happy|ഇന്ന് എനിക്ക് നല്ല സന്തോഷമാ.|I'm really happy today.
way|വഴി ഒന്ന് പറഞ്ഞുതരുമോ?|Can you show me the way?
help|ഒന്ന് സഹായിക്കുമോ?|Could you help me?
praise|നിങ്ങള് കൊള്ളാം, കേട്ടോ.|You're all right, you know.
love|എനിക്ക് നിങ്ങളെ ഇഷ്ടമാ.|I like you.
drink|ഒരു ബിയർ ആയാലോ?|How about a beer?
`.trim().split('\n').map((l) => { const [k, ml, en] = l.split('|'); return [k, { ml, en }]; }));
