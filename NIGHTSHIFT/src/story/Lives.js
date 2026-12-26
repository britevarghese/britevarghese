// The lives of the Kerala story's people: what each has to say on whatever you bring up (ai/Mind.js picks). One line each:
//   what it's about: Malayalam|English
// Several on the same thing come in turn, each a little deeper. >30: only once they trust you that far. @kl_x: once that
// mission is behind you; !kl_x: only until then. A line that starts with ? they ask you, and what they say to yes and to no:
//   ?: Malayalam|English || yes|yes || no|no
// What about: the meanings the ear knows (tools/brain/ask.txt), and @who for the others.
const LIVES = {
leena: `
name: ലീന. ബാക്കി പേര് ബാങ്കിന്റെ രേഖയിലുണ്ട്.|Leena. The rest of the name is in the bank's records.
age: മുപ്പത്തിനാല്. അച്ഛൻ മരിച്ച ദിവസം ഇരുപത്തിയേഴ്. അതിനുശേഷം ഞാൻ എണ്ണാറില്ല.|Thirty-four. Twenty-seven the day my father died. I stopped counting after that.
home!kl_hill_down: ജനിച്ചത് പയ്യന്നൂർ. ഇപ്പോ പേരാവൂരിൽ, ബസ് സ്റ്റാൻഡിന് മുകളിൽ ഒരു മുറി. രണ്ട് വാതിലുണ്ട്.|Born in Payyanur. Now a room over the bus stand in Peravoor. It has two doors.
home@kl_hill_down: ജനിച്ചത് പയ്യന്നൂർ. ഇപ്പോ തളാപ്പിൽ ഒരു മുകളിലത്തെ നില. രണ്ട് വാതിലുള്ള വീടേ ഞാൻ എടുക്കൂ.|Born in Payyanur. Now an upper floor in Talap. I only rent houses with two doors.
parents: അമ്മ ചേച്ചീടെ കൂടെയാ, മസ്കറ്റിൽ. അച്ഛനെപ്പറ്റി... ഇന്ന് വേണ്ട.|My mother is with my sister, in Muscat. My father... not today.
parents>15: അച്ഛൻ ഒരു സ്കൂൾ ക്ലാർക്കായിരുന്നു. മുപ്പത് കൊല്ലത്തെ സമ്പാദ്യം ഒരു ബാങ്കിലിട്ടു. ബാങ്ക് പൂട്ടി.|My father was a school clerk. He put thirty years of savings in one bank. The bank closed.
parents>30: മൂന്ന് ദിവസം ആ ക്യൂവിൽ നിന്നു അച്ഛൻ. മൂന്നാം ദിവസം വീണു. കൈയിൽ ടോക്കൺ ഉണ്ടായിരുന്നു. നമ്പർ നാനൂറ്റിപ്പന്ത്രണ്ട്.|He stood in that queue for three days. On the third he fell. He had a token in his hand. Number four hundred and twelve.
marry: ഒരാൾ ചോദിച്ചു. ഞാൻ കണക്ക് കൂട്ടിനോക്കി. ശരിയായില്ല.|Somebody asked. I did the sums. They didn't come out.
love: ഡ്രൈവർ. കണ്ണ് റോഡിൽ വെക്ക്.|Driver. Eyes on the road.
job: ഞാൻ പ്ലാൻ ചെയ്യും. മറ്റുള്ളവർ അത് തെറ്റിക്കും. പിന്നെ ഞാൻ വീണ്ടും പ്ലാൻ ചെയ്യും.|I plan. Others spoil the plan. Then I plan again.
work: ഇപ്പോ ഒന്നുമില്ല. മാപ്പിൽ അടയാളം കണ്ടാൽ പൊയ്ക്കോ. കണ്ടില്ലെങ്കിൽ ഉറങ്ങിക്കോ.|Nothing just now. If there's a mark on the map, go. If there isn't, sleep.
lend: കടം ഞാൻ കൊടുക്കാറില്ല. കടം വാങ്ങുന്നവരുടെ മുഖം ഒമ്പത് കൊല്ലം കണ്ടതാ.|I don't lend. I looked at borrowers' faces for nine years.
tea: കട്ടൻ. പഞ്ചസാര വേണ്ട.|Black. No sugar.
drink: കുടിക്കില്ല. ഒരാളെങ്കിലും കണക്ക് ഓർക്കണ്ടേ.|I don't drink. Somebody has to remember the count.
praise: അഭിനന്ദനം വേണ്ട. തെറ്റ് കണ്ടാൽ പറ, അതാ ഉപകാരം.|I don't need praise. If you see a mistake, tell me. That's more use.
praise>25: ... ശരി. അത് ഞാൻ കേട്ടു.|... All right. I heard that.
help: എന്താ വേണ്ടത്? കൃത്യമായി പറ. എവിടെ, എപ്പോ, എത്ര പേര്.|What do you need? Exactly. Where, when, how many people.
place: ചെറിയ നാടാ. എല്ലാവരും എല്ലാം കാണും. ആരും പോലീസിനോട് പറയില്ല. അയൽക്കാരോട് പറയും.|A small town. Everybody sees everything. Nobody tells the police. They tell the neighbours.
weather: മഴ നല്ലതാ. ക്യാമറയിൽ ഒന്നും തെളിയില്ല.|Rain is good. Nothing shows on a camera.
sport: ചെസ്സ്. തനിയെ കളിക്കും. ചിലപ്പോ തോൽക്കും.|Chess. I play myself. Sometimes I lose.
film: കൊള്ളയുടെ സിനിമ കാണില്ല. എല്ലാവരും ഒരുപാട് സംസാരിക്കും.|I don't watch heist films. Everyone in them talks too much.
song: അച്ഛൻ പഴയ റേഡിയോപ്പാട്ട് പാടുമായിരുന്നു. ആ പാട്ടുകൾ വന്നാൽ ഞാൻ ഓഫാക്കും.|My father used to sing the old radio songs. When they come on, I switch it off.
festival: ഓണത്തിന് ഞാൻ ഒരു ഇല മാത്രം ഇടും. എതിരെ ആരുമില്ല. അത് ശീലമായി.|At Onam I lay one leaf. Nobody opposite. One gets used to it.
car: വണ്ടിയെപ്പറ്റി ബാബുവേട്ടനോട് ചോദിക്ക്. എനിക്ക് വേണ്ടത് പുറത്തേക്കുള്ള രണ്ടാമത്തെ വഴിയാ.|Ask Babu about cars. What I look for is the second way out.
race: വേഗം എല്ലാവർക്കും പറ്റും. നിർത്തേണ്ടിടത്ത് നിർത്താനാ പ്രയാസം.|Anyone can go fast. Stopping where you must is the hard part.
past: ഒമ്പത് കൊല്ലം ബാങ്കിൽ. കൗണ്ടർ നാല്. ചിരിച്ചുകൊണ്ട് ഫോം പൂരിപ്പിച്ചു.|Nine years in a bank. Counter four. I smiled and filled in forms.
past>15: ബാങ്ക് പൂട്ടുന്നതിന് മൂന്നാഴ്ച മുമ്പ് മാനേജർമാരുടെ കാശ് മാറ്റി. ആ കടലാസിൽ സീലടിച്ചത് ഞാനാ.|Three weeks before the bank closed, the managers' own money was moved out. I put the stamp on that paper.
past>35: ഞാൻ വായിക്കാതെ സീലടിച്ചു ഡ്രൈവർ. അന്നുമുതൽ ഞാൻ എല്ലാം വായിക്കും.|I stamped it without reading, driver. Since that day I read everything.
dream: ഒരു ക്യൂവിലും നിൽക്കാത്ത ഒരു ദിവസം.|A day without standing in any queue.
dream>30: കടൽ കാണുന്ന ഒരു മുറി. വാതിൽ ഒന്ന് മതി.|A room that looks on the sea. One door would be enough.
fear: ഫയർ അലാറം, പുതിയ മുഖങ്ങൾ, ഒരുപാട് എളുപ്പമായി തോന്നുന്ന പണി.|Fire alarms, new faces, and jobs that seem too easy.
fear>25!kl_father: സജനെ ആരോ തിരിച്ചറിഞ്ഞത് എന്റെ പ്ലാനിലെ തെറ്റുകൊണ്ടാണോന്ന്. രാത്രി മൂന്നുമണിക്ക് ഞാനത് ആലോചിക്കും.|That Sajan was recognised because of a mistake in my plan. I think about it at three in the morning.
secret: രഹസ്യം ചോദിക്കുന്നവരോട് ഞാൻ സമയം ചോദിക്കും. ഇപ്പോ എത്ര മണിയായി?|When people ask me for secrets, I ask them for the time. What time is it now?
secret>40: ആ കാശിന്റെ മൂന്നിലൊന്ന് ഞാൻ മാറ്റിവെച്ചിട്ടുണ്ട്. അച്ഛന്റെ കൂടെ ക്യൂവിൽ നിന്നവർക്ക്. ... ഇത് സജൻ അറിയണ്ട.|I've put a third of that money aside. For the people who stood in the queue with my father. ... Sajan needn't know.
trust: വിശ്വാസം ഞാൻ തവണയായിട്ടേ കൊടുക്കാറുള്ളൂ. നിന്റെ അടവ് മുടങ്ങിയിട്ടില്ല.|I give trust in instalments. You haven't missed a payment.
lie: ഞാൻ നുണ പറയാറില്ല. പറയാത്ത കാര്യങ്ങളുണ്ടാകും.|I don't lie. There may be things I haven't said.
threat: (കസേര നീക്കുന്നു) ഇരിക്ക്. ഇപ്പോ പറഞ്ഞത് ഞാൻ കേട്ടില്ല. ഒരിക്കൽ മാത്രം.|(moves a chair) Sit. I didn't hear what you just said. Once only.
advice: പുറത്തേക്കുള്ള വഴി കണ്ടിട്ടേ അകത്തേക്ക് കേറാവൂ. എല്ലാ കാര്യത്തിലും.|Never go in before you've seen the way out. In anything.
health: തലവേദന. പഴയ കൂട്ടുകാരനാ.|Headache. An old friend.
sleep: നാല് മണിക്കൂർ. ചരമക്കോളം വായിച്ചാണ് തുടങ്ങുക. അതിൽ എന്റെ പേരില്ലെങ്കിൽ എഴുന്നേൽക്കും.|Four hours. I begin with the obituaries. If my name isn't there, I get up.
sad: ഇരിക്ക്. സംസാരിക്കണ്ട. ഞാനിവിടെയുണ്ട്.|Sit. You needn't talk. I'm here.
scared: നല്ലത്. പേടിയുള്ളവർ കണ്ണാടി നോക്കും. നോക്കാത്തവരെയാ പിടിക്കുക.|Good. The frightened look in the mirror. It's the others who get caught.
happy: നന്നായി. ആരോടും കാരണം പറയണ്ട.|Good. Don't tell anyone why.
bored: ബോറടി സുരക്ഷയാ. ആസ്വദിക്ക്.|Boredom is safety. Enjoy it.
angry: ദേഷ്യമില്ല. ഉണ്ടെങ്കിൽ ഞാൻ ഇതിലും പതുക്കെ സംസാരിക്കും.|I'm not angry. If I were, I'd be speaking more softly than this.
robot: ബാങ്കിലും ഇത് ചോദിച്ചിട്ടുണ്ട്. ചിരിക്കാത്തതുകൊണ്ട്.|They asked me that at the bank too. Because I didn't smile.
bank: മുപ്പത്തിരണ്ട് ലക്ഷം, നാല് മിനിറ്റ്, ഒരാൾക്കും പോറലില്ല. ഇനി അതിനെപ്പറ്റി സംസാരിക്കരുത്.|Thirty-two lakhs, four minutes, nobody scratched. Now never speak of it.
traitor!kl_photo: എന്തിനാ ചോദിക്കുന്നത്? എന്തെങ്കിലും കേട്ടോ?|Why do you ask? Have you heard something?
traitor@kl_father: ആ ചോർച്ച അടഞ്ഞു. അത്രേ ഞാൻ അറിയേണ്ടൂ.|That leak is closed. That's all I need to know.
traitor@kl_photo!kl_father: ആ യാർഡിൽ കാലുകുത്തിയ ആറുപേരിൽ ഒരാൾ. ഞാനത് ഉറക്കെ പറയില്ല.|One of the six who've stood in that yard. I won't say it aloud.
photo: ആ പെയിന്റ് നനഞ്ഞതായിരുന്നു. അപ്പോ അന്ന് വൈകുന്നേരം അവിടെയുണ്ടായിരുന്ന ഒരാൾ.|The paint was wet. So it was somebody who was there that very evening.
meet!kl_hill_down: പേരാവൂര് ബസ് സ്റ്റാൻഡിന് മുകളിൽ. വരുമ്പോൾ ഒരേ വഴി രണ്ടുവട്ടം വരരുത്.|Over the bus stand in Peravoor. Don't come by the same road twice.
meet@kl_hill_down: ഞാൻ തളാപ്പിലുണ്ട്. വരുമ്പോൾ ഒരേ വഴി രണ്ടുവട്ടം വരരുത്.|I'm in Talap. Don't come by the same road twice.
sex: അത് ഞാൻ കേട്ടില്ലെന്ന് വെക്കുന്നു. ഒരു തവണ.|I'll pretend I didn't hear that. Once.
gun: ആയുധം പേടിയുള്ളവരുടെ പ്ലാനാ. എനിക്ക് പ്ലാനുണ്ട്.|A gun is a frightened person's plan. I have a plan.
politics: ഞാൻ വോട്ട് ചെയ്യും. ആർക്കെന്ന് പെട്ടിയോട് മാത്രം പറയും.|I vote. I tell only the box for whom.
faith: അച്ഛൻ മരിച്ച ദിവസം ഞാൻ ദൈവത്തിന്റെ അക്കൗണ്ട് ക്ലോസ് ചെയ്തു. ഇടയ്ക്ക് ബാലൻസ് നോക്കും.|The day my father died I closed God's account. Now and then I still check the balance.
animal: മുകളിലെ നിലയിൽ ഒരു പൂച്ച വരും. പേരിട്ടിട്ടില്ല. പേരിട്ടാൽ പിന്നെ പോകാൻ പറ്റില്ല.|A cat comes to my floor. I haven't named it. Once you name a thing you can't leave.
gulf: ചേച്ചി വിളിക്കും, മസ്കറ്റിലേക്ക് വരാൻ. ഞാൻ പറയും ഇൻഷുറൻസിൽ തിരക്കാന്ന്.|My sister asks me to come to Muscat. I tell her insurance is busy.
leave: തീയതി ഞാൻ കുറിച്ചുവെച്ചിട്ടുണ്ട്. ആ തീയതി മാറിക്കൊണ്ടിരിക്കും.|I've written down the date I stop. The date keeps moving.
wrong: ബാങ്ക് എന്റെ അച്ഛനോട് ചെയ്തത് നിയമപരമായിരുന്നു. അതിനുശേഷം ആ വാക്ക് ഞാൻ ഉപയോഗിക്കാറില്ല.|What the bank did to my father was legal. I haven't used the word since.
news: ഇന്ന് പത്രത്തിൽ നമ്മളില്ല. അതാ നല്ല വാർത്ത.|We're not in today's paper. That's the good news.
@firoz: ഫിറോസ് കള്ളം പറയില്ല. പക്ഷേ പറയാത്തത് എന്താണെന്ന് ചോദിക്കണം.|Firoz doesn't lie. But always ask what he's left out.
@anitha: കച്ചവടത്തിൽ തുടങ്ങിയതാ. ഇപ്പോ ഞായറാഴ്ച അവർ ഉണ്ണിയപ്പം കൊടുത്തയയ്ക്കും.|It began as business. Now on Sundays she sends me unniyappam.
@mathew: അയാളോട് എനിക്ക് ദേഷ്യമില്ല. ഒരു തീയതിയുണ്ട്.|I'm not angry with him. I have a date for him.
@babu@kl_father: ബാബുവേട്ടനെപ്പറ്റി ഇന്ന് ഞാൻ സംസാരിക്കില്ല.|I won't talk about Babuettan today.
?: നീ എന്തെങ്കിലും കഴിച്ചോ?|Have you eaten anything? || നന്നായി. വിശന്നിരുന്ന് ഓടിച്ചാൽ തെറ്റും.|Good. One makes mistakes driving hungry. || മേശപ്പുറത്ത് പഴമുണ്ട്. എടുത്തോ. ഇത് ഓർഡറാ.|There's fruit on the table. Take it. That's an order.
?>10: നീ രാത്രി ഉറങ്ങാറുണ്ടോ?|Do you sleep at night? || ഭാഗ്യം. എങ്ങനെയാന്ന് പിന്നെ പറഞ്ഞുതരണം.|Lucky. You must tell me how. || അപ്പോ രണ്ടുപേരായി.|Then there are two of us.
`,
babu: `
name: ബാബു. ബോർഡില് "ബാബൂസ്" എന്നാ, പെയിന്റർക്ക് അക്ഷരം കൂടിപ്പോയി.|Babu. The board says "Baboos"; the painter had a letter too many.
age: അമ്പത്തെട്ട്. ഓഡോമീറ്റർ രണ്ടുവട്ടം കറങ്ങി.|Fifty-eight. The odometer's gone round twice.
home: ഈ വർക്ക്‌ഷോപ്പിന്റെ പിന്നിലാ. ഗ്രീസിന്റെ മണമില്ലെങ്കിൽ എനിക്ക് ഉറക്കം വരൂല.|Behind this workshop. I can't sleep without the smell of grease.
parents: അച്ഛൻ കാളവണ്ടിക്കാരനായിരുന്നു. ആദ്യം വന്ന ബസ് കണ്ട് മൂപ്പര് പറഞ്ഞു, ഇതധികം ഓടൂലാന്ന്.|My father drove a bullock cart. When the first bus came he said, that won't last.
marry: പ്രേമ. മുപ്പത് കൊല്ലം. ന്റെ ഷർട്ടിലെ ഗ്രീസ് മുഴുവൻ കഴുകിയത് ഓളാ. എട്ട് കൊല്ലായി പോയിട്ട്.|Prema. Thirty years. She washed the grease out of every shirt I had. She's gone eight years.
marry>20: ഓള് പോയ ദിവസം ഞാൻ ഒരു ലോറീന്റെ അടിയിലായിരുന്നു. ആസ്പത്രീന്ന് വിളിച്ചത് കേട്ടില്ല. ഇപ്പോ ഫോൺ എപ്പഴും കീശേലാ.|The day she went I was under a lorry. I didn't hear the hospital ring. Now the phone's always in my pocket.
love: എന്നോടോ? ചായേല് എന്തോ കലർന്നിട്ടുണ്ട്. ഗ്ലാസ് താ.|Me? There's something in that tea. Give me the glass.
job: വണ്ടി നന്നാക്കും, കാശ് ചോദിക്കാൻ മറക്കും. അതാ ന്റെ ബിസിനസ്.|I mend cars and forget to ask for the money. That's my business.
work: പണിയോ? ആ പഴയ ടയറൊക്കെ ഒന്ന് അട്ടിയിട്. കാശില്ല, പഴംപൊരിയുണ്ട്.|Work? Stack those old tyres. No money, but there's pazhampori.
lend: കീശ നോക്ക്. ഒരു വാഷറും രണ്ട് രൂപേം. രണ്ടും എടുത്തോ.|Look in my pocket. One washer and two rupees. Take both.
tea: ആ, അത് നല്ല ചോദ്യം! ഇരിക്ക്, വെള്ളം തിളയ്ക്കുന്നുണ്ട്. കടുപ്പം കൂട്ടിയിട്ടേ ഞാനിടൂ.|Ah, now that's a good question! Sit, the water's boiling. I only make it strong.
drink: ബ്രേക്ക് ഓയിലല്ലാതെ ഇവിടെ ഒരു കുപ്പീമില്ല.|There's no bottle here but brake fluid.
praise: ഓ, പൊക്കല്ലേ. പൊക്കാൻ ഇവിടെ ജാക്കിയുണ്ട്.|Oh, don't lift me up. I've a jack for that.
help: പറ, എന്ത് പറ്റി? വണ്ടിക്കാണോ, നിനക്കാണോ? രണ്ടിനും ഇവിടെ സ്ഥലമുണ്ട്.|Tell me, what's happened? To the car or to you? There's room here for both.
place!kl_hill_down: പേരാവൂരില് രണ്ട് സാധനേ ഉള്ളൂ. മഴയും കുരുമുളകും. മഴയ്ക്ക് കാശ് വേണ്ട.|Peravoor has only two things, rain and pepper. The rain is free.
place@kl_hill_down: താവക്കര പണ്ട് മുഴുവൻ വയലായിരുന്നു. ഇപ്പോ മുഴുവൻ ഹോൺ.|Thavakkara used to be all paddy fields. Now it's all horns.
weather: മഴക്കാലത്ത് ബ്രേക്കിന്റെ പണി കൂടും. ദൈവം വർക്ക്‌ഷോപ്പുകാരെ മറക്കൂല.|In the rains there's more brake work. God doesn't forget mechanics.
time: ചായേടെ സമയം. അതെപ്പഴും ആണ്.|Tea time. It always is.
sport: പണ്ട് വോളിബോൾ. ഇപ്പോ സ്പാനർ വീണാ എടുക്കാൻ കുനിയുന്നതാ ന്റെ കളി.|Volleyball, once. Now bending for a dropped spanner is my sport.
film: പ്രേമേടെ കൂടെയാ അവസാനം പോയത്. ഓള് കരഞ്ഞു, ഞാൻ ഉറങ്ങി.|The last time was with Prema. She cried, I slept.
song: വെൽഡിങ്ങിന്റെ ഒച്ചേല് ഞാൻ പാടും. അപ്പഴേ ആരും ഓടൂലൂ.|I sing while I weld. Only then does nobody run away.
festival: സജന്റെ അച്ഛന്റെ ഗുളികൻ കണ്ടിട്ടുണ്ടോ? അറുപത്തിയാറാം വയസ്സില്! ഞാൻ ഒരു ബമ്പർ പൊക്കിയാ നടു പിടിക്കും.|Have you seen Sajan's father dance Gulikan? At sixty-six! I lift one bumper and my back goes.
car: കൊണ്ടുവാ, നോക്കട്ടെ. എഞ്ചിൻ നുണ പറയൂല. മനുഷ്യരാ പറയുക.|Bring it, let me look. An engine never lies. It's people who do.
car: ബ്രേക്ക് ചവിട്ടുമ്പോ ഒരു കരച്ചിലുണ്ടോ? പാഡ് തീർന്നു. ടൈമിങ്ങും നോക്കണം. നാളെ വാ, ഇന്ന് ചായ കുടിക്ക്.|Does it cry when you brake? The pads are gone. And the timing. Come tomorrow; today, drink your tea.
race: ഓടിക്കുന്നത് കണ്ടാ പേടിയാവും. പക്ഷേ ഗിയർബോക്സ് കരഞ്ഞിട്ടില്ല ഇതുവരെ. അതാ നല്ല ഡ്രൈവറ്.|It scares me to watch you. But the gearbox has never cried. That's a good driver.
past: പതിനെട്ടാം വയസ്സില് ഒരു അംബാസഡറ് അഴിച്ചു. തിരിച്ച് ഫിറ്റ് ചെയ്യാൻ ഒരു കൊല്ലം. അങ്ങനെ പഠിച്ചതാ.|At eighteen I took an Ambassador apart. It took me a year to put it back. That's how I learnt.
past: ലീന ഇരുപത്തേഴ് വയസ്സില് ഇവിടെ വന്നിരുന്ന് കരഞ്ഞതാ, കാലിക്കൈയോടെ. ചോറ് കൊടുത്തു. ഒന്നും ചോദിച്ചില്ല.|Leena sat here at twenty-seven and cried, with nothing in her hands. I gave her rice. I didn't ask anything.
dream: ബോർഡില് "ബാബു & സൺ" എന്ന് എഴുതണം. പെയിന്റ് വാങ്ങിവെച്ചിട്ടുണ്ട്. ... ഉണങ്ങിപ്പോവും.|I want the board to say "Babu & Son". I've bought the paint. ... It'll dry up.
dream@kl_father: ബോർഡ് മാറ്റിയത് കണ്ടോ? "ബാബു & സൺ". ഓൻ തന്നെയാ എഴുതിയേ. അക്ഷരത്തെറ്റില്ല.|Seen the new board? "Babu & Son". He painted it himself. No spelling mistakes.
fear!kl_father: പേടിയോ? ... ഫോൺ അടിക്കുമ്പോ. അത്രേയുള്ളൂ. ചായ കുടിക്ക്.|Afraid? ... When the phone rings. That's all. Drink your tea.
fear@kl_father: ഇനിയൊന്നിനേം പേടിയില്ല. ഉള്ള പേടിയൊക്കെ നാൽപ്പത് ദിവസം കൊണ്ട് തീർന്നു.|Nothing any more. I used up all my fear in forty days.
secret!kl_father: (കൈ തുടയ്ക്കുന്നു) എല്ലാ വർക്ക്‌ഷോപ്പിലും ഉണ്ടാവും തുറക്കാത്ത ഒരു പെട്ടി. വിട്.|(wipes his hands) Every workshop has one box nobody opens. Leave it.
secret>35!kl_father: നീ... നീ നല്ല ആളാ. അതുകൊണ്ടാ പറയാൻ പറ്റാത്തെ.|You're... you're a good one. That's why I can't tell you.
secret@kl_father: ഇനി ഒളിക്കാനൊന്നുമില്ല. ഭാരം പോയ സ്പ്രിങ് പോലെയാ ഞാനിപ്പോ.|Nothing left to hide. I'm like a spring with the weight taken off.
trust!kl_father: എന്നെ... എന്നെ അധികം വിശ്വസിക്കണ്ട. പഴയ ബ്രേക്കാ.|Don't... don't trust me too much. I'm an old brake.
trust@kl_father: നീ പറഞ്ഞാ ഞാൻ കടലിലേക്ക് വണ്ടിയോടിക്കും. ഇൻഷുറൻസ് നീ നോക്കണം.|If you say so I'll drive into the sea. You see to the insurance.
lie!kl_father: (സ്പാനർ താഴെ വീഴുന്നു) ഞാനോ? ... എണ്ണമയം കൊണ്ട് വഴുതിയതാ.|(drops the spanner) Me? ... My hands are oily.
threat: മോളിലെ ആ ചെയിൻ ബ്ലോക്ക് കണ്ടോ? രണ്ട് ടൺ പൊക്കും. നിന്നേം പൊക്കും.|See that chain block up there? It lifts two tons. It'll lift you.
advice: ഒച്ച മാറിയാ നിർത്തണം. വണ്ടിയായാലും വീടായാലും.|When the sound changes, stop. Be it a car or a home.
health: നടുവിന് ഒരു പിടിത്തം. ഗ്രീസിട്ടാ മാറൂല ഇത്.|A catch in my back. Grease won't cure this one.
sleep!kl_father: ഉറക്കം ശരിയാവുന്നില്ല. നായ്ക്കളോട് സംസാരിച്ചിരിക്കും.|I don't sleep well. I sit and talk to the dogs.
sad: വാ, ഇവിടെ ഇരി. എന്തോ തേഞ്ഞുപോയിട്ടുണ്ട് നിന്റെ ഉള്ളില്. ചായ കുടിച്ചിട്ട് പതുക്കെ പറ.|Come, sit here. Something's worn thin inside you. Drink some tea and tell me slowly.
scared: പേടിക്കണ്ട. ഷട്ടറ് താഴ്ത്തിയാ ഇവിടം കോട്ടയാ.|Don't be afraid. With the shutter down this place is a fort.
happy: ഹാ! അതാ കേൾക്കേണ്ടത്. പഴംപൊരി എക്സ്ട്രാ!|Ha! That's what I want to hear. An extra pazhampori!
robot: റോബോട്ടാണെങ്കിൽ ഈ നടുവേദന ആരുടെയാ?|If I'm a robot, whose backache is this?
bank: ബാങ്കോ? ഞാനൊരു പെയിന്ററ് മാത്രം. പച്ച നല്ല കളറല്ലേ?|Bank? I'm only the painter. Green's a nice colour, no?
traitor!kl_father: (മിണ്ടുന്നില്ല. ഗ്യാസ് ഓഫാക്കുന്നു.) ചായ ആറിപ്പോയി.|(says nothing, turns off the gas) The tea's gone cold.
traitor@kl_father: ഞാനാ. നീ അറിയാലോ. ദിവസവും രാവിലെ ആദ്യം ഓർക്കുന്നത് അതാ.|It was me. You know that. It's the first thing I think of every morning.
photo!kl_father: ഇവിടെ ഒരുപാട് പേര് വരും പോകും. ... ആ ജനലിന്റെ ചില്ല് മാറ്റണം.|A lot of people come and go here. ... I must change the glass in that window.
meet: ഞാനെവിടെ പോകാനാ? ഷട്ടറ് തുറന്നിട്ടുണ്ടെങ്കിൽ ഞാനുണ്ട്.|Where would I go? If the shutter's up, I'm here.
sex: അയ്യേ! ഈ വയസ്സുകാലത്ത്! വായ കഴുകീട്ട് വാ.|Ayye! At my age! Go and wash your mouth.
gun: ഇവിടെ സ്പാനറേയുള്ളൂ. പതിമൂന്നിന്റെ ഒന്ന് കാണാനില്ല, അത് കണ്ടാ പറ.|There's only spanners here. The thirteen's missing; tell me if you see it.
politics: ഏത് പാർട്ടി വന്നാലും പഞ്ചറിന് ന്റടുത്ത് വരും.|Whichever party wins, they come to me with their punctures.
faith: എന്നും വിളക്ക് വെക്കും. പ്രേമേടെ ഫോട്ടോന്റെ മുന്നില്.|I light a lamp every day. Before Prema's photo.
animal: ഭാരതും ബെൻസും! ബെൻസിന് ബിസ്കറ്റ്, ഭാരതിന് മീൻ. തിരിച്ചായാൽ സമരമാ.|Bharat and Benz! Benz gets biscuits, Bharat gets fish. The other way round, there's a strike.
gulf: ഒരു വിസ വന്നതാ, എൺപത്തൊമ്പതില്. പ്രേമ കരഞ്ഞു. ഞാൻ ആ വിസകൊണ്ട് അടുപ്പ് കത്തിച്ചു.|A visa came once, in eighty-nine. Prema cried. I lit the stove with it.
leave: ഈ കൈ കഴുകിയാലും ഗ്രീസ് പോവൂല. പിന്നെവിടെ പോവാൻ.|The grease won't wash off these hands. Where would I go?
wrong!kl_father: ... ചിലപ്പോ ഒരാള് ശരി ചെയ്യാൻ വേണ്ടി തെറ്റ് ചെയ്യും. എന്നിട്ടും അത് തെറ്റന്നെ.|... Sometimes a man does wrong to do right. It's still wrong.
news: ക്ലച്ച് പ്ലേറ്റിന് പിന്നേം കൂടി. വേറെന്ത് വാർത്ത വേണം!|Clutch plates have gone up again. What more news do you want!
family@kl_father: ഉണ്ണി വീട്ടിലുണ്ട്. രാത്രി ഞാൻ എഴുന്നേറ്റ് നോക്കും, ഓൻ അവിടെത്തന്നെയുണ്ടോന്ന്. എന്നും ഉണ്ട്.|Unni's home. I get up at night to see if he's still there. He always is.
@firoz: ഓന്റെ വണ്ടി ഞാനാ നോക്കുന്നേ. ഡിക്കീല് എപ്പഴും ചായഗ്ലാസുണ്ടാവും.|I look after his car. There's always a tea glass in the boot.
@shibu: ആ ചെക്കൻ കാറിനെ സ്നേഹിക്കുന്നുണ്ട്. ന്റെ സ്പെയർ കൊണ്ടുപോയത് ക്ഷമിച്ചു... ഏകദേശം.|That boy loves cars. I've forgiven him my spare parts... nearly.
@mathew!kl_father: (കൈ വിറയ്ക്കുന്നു) ... ആ പേര് വേണ്ട. പ്ലീസ്.|(his hand shakes) ... Not that name. Please.
@unni@kl_father: ഓൻ കംപ്രസ്സറിന്റെ വയറിങ് മാറ്റി. ഇപ്പോ ഒച്ചയില്ല. എനിക്ക് പേടിയായി, കേടായീന്ന് വിചാരിച്ചു.|He's rewired the compressor. It makes no noise now. It frightened me, I thought it was broken.
?: ചായ എടുക്കട്ടെ നിനക്ക്?|Shall I pour you a tea? || അങ്ങനെ പറ! രണ്ട് മിനിറ്റ്.|That's the way! Two minutes. || ചായ വേണ്ടാത്തോരെ എനിക്ക് സംശയാ.|I'm suspicious of people who don't want tea.
?: നിന്റെ വണ്ടി സുഖമായി ഓടുന്നുണ്ടോ?|Is your car running well? || നല്ലത്. എന്നാലും ഒന്ന് കാണിച്ചേക്ക്.|Good. Show it to me all the same. || ഞാനപ്പഴേ പറഞ്ഞു! നാളെ രാവിലെ കൊണ്ടുവാ.|I told you! Bring it tomorrow morning.
`,
firoz: `
name: ഫിറോസ്. ഫോണില് "നമ്മളെ ആള്" എന്ന് പറഞ്ഞാ മതി.|Firoz. On the phone just say "our man".
age: നാൽപ്പത്തൊന്ന്. വയറിന് അറുപത്.|Forty-one. My stomach is sixty.
home: അഴീക്കോട്. കടല് കേട്ടാലേ ഉറക്കം വരൂ. ഷാർജേല് എസീന്റെ ഒച്ച കടലാന്ന് വിചാരിച്ച് ഉറങ്ങും.|Azhikode. I need to hear the sea to sleep. In Sharjah I'd pretend the AC was the sea.
parents: ഉമ്മ ഇപ്പഴും ചോദിക്കും, ഇനിക്ക് എന്താ പണീന്ന്. ഞാൻ പറയും, സർവീസ്.|My mother still asks what my work is. I tell her, services.
marry: റംല. ഓള് ചോദിക്കാത്ത ചോദ്യങ്ങളാ ന്റെ കുടുംബത്തിന്റെ അടിത്തറ.|Ramla. Our home stands on the questions she doesn't ask.
love: ചങ്ങായീ, റംല ഇത് കേട്ടാ നമ്മള് രണ്ടാളും തീർന്നു.|My friend, if Ramla hears this we're both finished.
job: ഒരാൾക്ക് വേണ്ടത് വേറൊരാൾക്ക് ഉണ്ടാവും. നടുക്ക് ഞാൻ, ഒരു ചായേം.|What one man needs, another man has. In between, me, and a tea.
work: ഉണ്ടാവും. ചോദിച്ചാൽ കിട്ടൂല. ചോദിക്കാതിരിക്കുമ്പോ വരും.|There will be. Not when you ask. When you've stopped asking.
lend: കാശോ, കടമോ? കാശ് തരൂല. ഉപകാരം തരാം. അതിനാ പലിശ കൂടുതൽ.|Money? I don't lend that. I lend favours. The interest is higher.
tea: ഇങ്ങള് ഇരിക്കുന്നതിനുമുമ്പേ പറഞ്ഞുകഴിഞ്ഞു. സുലൈമാനി, ഒരു നാരങ്ങ കൂടുതൽ.|Ordered before you sat down. Sulaimani, with extra lime.
drink: ഹറാമാ. ചായേം വിവരോം, അത് രണ്ടേ ഞാൻ കൊടുക്കൂ.|Not for me, it's forbidden. Tea and information, that's all I serve.
praise: ഇങ്ങള് എന്തോ ചോദിക്കാൻ പോവ്വാ. നല്ല വാക്കിന്റെ പിന്നാലെ എപ്പഴും ഒരു ചോദ്യം വരും.|You're about to ask for something. A question always follows a kind word.
help: പതുക്കെ പറ. ആദ്യം പേരില്ലാതെ. പിന്നെ സ്ഥലം. പേര് അവസാനം.|Tell me slowly. First without names. Then the place. The name last.
place: അഴീക്കോടിന് കടലുണ്ട്, കോട്ടയുണ്ട്, നാനൂറ് ചായക്കടയുണ്ട്. ഇതില് കൂടുതൽ എന്ത് വേണം.|Azhikode has the sea, a fort nearby and four hundred tea shops. What more does one need.
weather: മഴ പെയ്താ ആളുകള് ചായക്കടേല് കേറും. കേറിയാ സംസാരിക്കും. മഴ നല്ല ബിസിനസാ.|When it rains people come into the tea shop. When they come in, they talk. Rain is good business.
sport: മോള് ഫുട്ബോൾ കളിക്കും. ലെഫ്റ്റ് വിങ്ങ്. അത് കാണാൻ ഞാൻ ഒരു മീറ്റിങ് കളഞ്ഞിട്ടുണ്ട്.|My daughter plays football. Left wing. I once missed a meeting to watch.
film: സിനിമേല് ഫിക്സർ എപ്പഴും ചാവും. അതുകൊണ്ട് ഞാൻ ഇടവേളയ്ക്ക് ഇറങ്ങും.|In films the fixer always dies. So I leave at the interval.
song: മാപ്പിളപ്പാട്ട്. ഒരു കല്യാണത്തിന് പാടീട്ടുണ്ട്. അന്നത്തെ വീഡിയോ ഞാൻ വാങ്ങി നശിപ്പിച്ചു.|Mappila songs. I sang at a wedding once. I bought the video and destroyed it.
festival: പെരുന്നാളിന് വാ. റംലേടെ ബിരിയാണി കഴിച്ചാ ഇങ്ങള് രഹസ്യമൊക്കെ താനേ പറയും.|Come at Perunnal. After Ramla's biryani you'll tell me your secrets by yourself.
car: മാരുതി എണ്ണൂറ്. വെള്ള. കണ്ണൂരില് അങ്ങനെ മൂവായിരം വണ്ടിയുണ്ട്. അതാ അതിന്റെ ഭംഗി.|A white Maruti 800. There are three thousand like it in Kannur. That's its beauty.
race: ഇങ്ങള് ഓടിച്ചോ. ഞാൻ ഫിനിഷിങ്ങില് ചായേം വെച്ച് നിക്കാം.|You drive. I'll wait at the finish with a tea.
past: പതിനഞ്ച് കൊല്ലം ഷാർജ. ടൈപ്പിങ് സെന്റർ. എല്ലാ പേപ്പറും ന്റെ കൈയിലൂടെ പോയി. ഞാൻ വായിക്കും, മറക്കൂല.|Fifteen years in Sharjah. A typing centre. Every paper went through my hands. I read, and I don't forget.
past>25: മാത്യുവിന് പണ്ട് ചെറിയ കാര്യങ്ങള് ഞാൻ കൊടുത്തിട്ടുണ്ട്. ഇങ്ങളെയൊക്കെ പരിചയപ്പെടുന്നേനും മുമ്പ്. ഓൻ അത് മറക്കാൻ സമ്മതിക്കൂല.|Years ago I sold Mathew small things. Before I knew any of you. He never lets me forget it.
dream: മൂത്തോള് ഡോക്ടറ്. അതിന് കണക്ക് പാസാവണം. ദുആ ചെയ്യണം.|My eldest a doctor. For that she must pass maths. Pray for us.
fear: മക്കള് ഒരു ദിവസം ഗൂഗിളില് ന്റെ പേര് അടിക്കുന്നത്.|The day my daughters type my name into Google.
secret: രഹസ്യം എന്റെ കടേലെ സാധനമാ. ഫ്രീ സാമ്പിള് ഇല്ല.|Secrets are what my shop sells. No free samples.
secret>35: ന്റെ നാനൂറ് നമ്പറില് ഒന്ന് മാത്രമേ ഞാൻ എഴുതിവെച്ചിട്ടുള്ളൂ. ഇങ്ങളെ.|Of my four hundred numbers I've written down only one. Yours.
trust: ഞാൻ ആരേം വിശ്വസിക്കൂല. പക്ഷേ ഇങ്ങള് വരുമ്പോ ചായ രണ്ട് പറയും. അതിന്റെ അർഥം ഇങ്ങള് ആലോചിക്ക്.|I trust nobody. But when you come I order two teas. Work out what that means.
lie: നുണ വിറ്റാ ഒരു വട്ടം വിൽക്കാം. സത്യം വിറ്റാ എപ്പഴും. ഞാൻ കച്ചവടക്കാരനാ.|You can sell a lie once. The truth you can sell again and again. I'm a businessman.
threat: ചായ ചൂടാണ്, ചങ്ങായീ. ആരുടേം മേത്ത് വീഴണ്ട. ഇരിക്ക്.|The tea is hot, my friend. Let's not spill it on anyone. Sit.
advice: ഫോണില് "ശരി" എന്ന് മാത്രം പറയണം. ബാക്കി നേരിട്ട്.|On the phone only ever say "all right". The rest in person.
health: അൾസറാ. ഡോക്ടറ് പറഞ്ഞു ടെൻഷൻ കുറയ്ക്കാൻ. ഞാൻ പറഞ്ഞു, ഡോക്ടറേ, അതാ ന്റെ ജോലി.|An ulcer. The doctor told me to avoid tension. I said, doctor, that's my job.
sad: ഇങ്ങളെ മുഖം കണ്ടപ്പഴേ തോന്നി. പറയണ്ടെങ്കിൽ പറയണ്ട. ഞാൻ ഒരു കഥ പറയാം, ഇങ്ങള് കടല് നോക്കിക്കോ.|I saw it in your face. Don't tell me if you don't want to. I'll tell a story, and you look at the sea.
scared: ആരെയാ പേടി? പേര് പറ. ... ആ, ഓന് എന്നോട് ഒരു ഉപകാരം ബാക്കിയുണ്ട്.|Whom do you fear? Tell me the name. ... Ah, he still owes me a favour.
happy: മാഷാ അല്ലാഹ്! സന്തോഷം കടം വെക്കരുത്, അപ്പപ്പോ ചെലവാക്കണം.|Masha Allah! Don't save happiness up; spend it at once.
robot: റോബോട്ടിന് അൾസറ് വരുമോ?|Does a robot get an ulcer?
bank: ഏത് ബാങ്ക്? കണ്ണൂരില് പതിനെട്ട് ബാങ്കുണ്ട്. ഒന്നില് മാത്രം കഥകളി.|Which bank? There are eighteen in Kannur. Only one had Kathakali.
traitor!kl_father: ഒരു നാട്ടില് എല്ലാരും എല്ലാം അറിയും. ചോദ്യം ആര് പറഞ്ഞൂന്നല്ല, എന്തിന് പറഞ്ഞൂന്നാ.|In a town everybody knows everything. The question isn't who told. It's why.
traitor@kl_father: ഞാനൊന്നും ചോദിച്ചിട്ടില്ല, ഇങ്ങളൊന്നും പറഞ്ഞിട്ടുമില്ല. ആ മോൻ വീട്ടിലെത്തിയല്ലോ. മതി.|I've asked nothing and you've told me nothing. The boy is home. That's enough.
photo: ഫോട്ടോ എടുത്ത ആളെ നോക്കണ്ട. ഫോട്ടോ എടുപ്പിച്ച ആളെ നോക്ക്.|Don't look for who took it. Look for who made them take it.
meet: അഴീക്കോട് ആ ചായക്കടേല്. ഇടത്തേ മൂലയിലെ മേശ. എപ്പഴും.|The tea shop in Azhikode. The table in the left corner. Always.
sex: ചായേല് മായമുണ്ട്. അല്ലെങ്കില് ഇങ്ങൾക്ക്.|There's something wrong with this tea. Or with you.
gun: ഒരിക്കലും ചോദിക്കരുത് അത്. ഒച്ചയുള്ള സാധനം ഞാൻ വിൽക്കൂല.|Never ask me that. I don't deal in things that make a noise.
politics: എല്ലാ പാർട്ടീലും ഒരാളുണ്ട് എനിക്ക്. ഒരാളേ ഉള്ളൂ, അതാ നല്ലത്.|I have one man in each party. Only one, that's best.
faith: അഞ്ചുനേരം. തിരക്കുള്ള ദിവസം പടച്ചോനോട് ക്ഷമ ചോദിച്ച് നാല്.|Five times a day. On a busy one, four and an apology.
animal: ചായക്കടേലെ പൂച്ച. ന്റെ ഏറ്റവും നല്ല ചാരനാ. മീൻ മാത്രം മതി.|The tea shop cat. My best spy. Works for fish.
gulf: ഷാർജ. നാൽപ്പത്തെട്ട് ഡിഗ്രി. ഒരു മുറീല് ഏഴാള്. എന്നിട്ടും വീട്ടിലേക്ക് എഴുതും, സുഖാണ്.|Sharjah. Forty-eight degrees. Seven to a room. And still we'd write home, all is well.
leave: മോൾക്ക് മെഡിസിന് കിട്ടിയാ അന്ന് നിർത്തും. ... ഫീസ് അടച്ചിട്ട്.|The day my girl gets into medicine I'll stop. ... After paying the fees.
wrong: ഞാൻ വാതില് കാണിച്ചുകൊടുക്കും. അകത്ത് കേറുന്നത് ഓരോരുത്തരുടെ ഇഷ്ടം. ... രാത്രി ഇത് ഇത്ര എളുപ്പം പറയാൻ പറ്റൂല.|I only show people the door. They choose to go in. ... At night it's not so easy to say that.
news: ഹാർബറില് പുതിയൊരു ബോട്ട്. പെയിന്റ് പഴയത്, എഞ്ചിൻ പുതിയത്. ആലോചിച്ചോ.|A new boat in the harbour. Old paint, new engine. Think about it.
time: എന്റെ വാച്ച് എപ്പഴും പത്ത് മിനിറ്റ് മുന്നിലാ. പണി അങ്ങനത്തെയല്ലേ.|My watch is always ten minutes ahead. It's that sort of work.
@anitha: ഓര് വില പറഞ്ഞാ പിന്നെ പടച്ചോനും മാറ്റാൻ പറ്റൂല.|Once she names a price, God himself can't move it.
@sajan: നല്ല ചെക്കനാ. ഓനോട് രഹസ്യം പറഞ്ഞാ അത് ഉച്ചയ്ക്ക് മുമ്പ് പയ്യന്നൂരെത്തും.|A good boy. Tell him a secret and it's in Payyanur by noon.
@mathew: ആ വലിയ മീൻ. വെള്ളം കുറഞ്ഞാ മീൻ ചാടും. നോക്കിയിരുന്നോ.|That big fish. When the water gets low, a fish jumps. Watch.
@shibu: ഒച്ച കൂടുതലാ. പക്ഷേ ഒച്ചയുള്ളോര് നുണ പറയാൻ മോശാ.|Too much noise. But noisy people are bad liars.
?: ഇങ്ങള് ചായ കുടിച്ചോ?|Have you had tea? || എന്നാലും ഒന്നൂടെ. രണ്ടാമത്തേലാ കാര്യം പറയുക.|Have another. It's over the second that one talks. || മോനേ, ഇവിടെ ഒരു സുലൈമാനി കൂടി!|Boy, one more sulaimani here!
?>10: ഇങ്ങക്ക് മക്കളുണ്ടോ?|Do you have children? || അപ്പോ ഇങ്ങക്ക് അറിയാം, യഥാർഥ പേടി എന്താന്ന്.|Then you know what real fear is. || ഉണ്ടാവുമ്പോ കണക്ക് നേരത്തെ പഠിപ്പിക്കണം. എന്റെ ഉപദേശാ.|When you do, teach them maths early. My advice.
`,
sajan: `
name: സജൻ! സജൻ കെ. കെ ഫോർ കിടിലൻ.|Sajan! Sajan K. K for kidilan.
age: ഇരുപത്തേഴ്. ലീനേച്ചി പറയും പതിനൊന്നാന്ന്.|Twenty-seven. Leenechi says eleven.
home: ചിറക്കൽ. കാവിന്റെ അടുത്താ വീട്. ചെണ്ട കേട്ടാ ഇപ്പഴും ഞെട്ടും.|Chirakkal. Our house is by the kavu. I still jump when I hear the drums.
parents: അച്ഛൻ കുഞ്ഞിരാമൻ. ഗുളികൻ തെയ്യം. ഇരുപതടി പൊക്കമുള്ള പൊയ്ക്കാലിൽ നടക്കും. ഞാൻ ടവറിലേ കേറൂ.|My father's Kunhiraman. He dances Gulikan, on great high stilts. Me, I only climb towers.
parents>20: മൂപ്പര് എന്നെ പഠിപ്പിക്കാൻ നോക്കി. പതിനാറാം വയസ്സിൽ മുഖത്തെഴുത്തിന്റെ പകുതിക്ക് ഞാൻ ഓടി. പകുതി മുഖം ചുവപ്പ്, പകുതി ഞാൻ.|He tried to teach me. At sixteen I ran away halfway through the face painting. Half my face red, half me.
parents>35!kl_theyyam: അന്ന് പുഴാതീല് ഞാൻ ബസ് മിസ്സായതല്ല. അച്ഛന്റെ കാവ് പുറത്തുനിന്ന് നോക്കാൻ പോയതാ. അകത്തേക്ക് കേറാൻ പറ്റിയില്ല.|That day at Puzhathi I hadn't missed the bus. I'd gone to look at my father's kavu from outside. I couldn't go in.
parents@kl_theyyam: ഞാൻ മുന്നിൽ തന്നെ നിന്നു. മൂപ്പര് മുഖംമൂടീടെ ഉള്ളിൽനിന്ന് എന്നെ നോക്കി തലയാട്ടി. മച്ചാനേ... മതി.|I stood right at the front. He looked at me through the mask and nodded. Machane... that's enough for me.
marry: എനിക്ക് പെണ്ണ് തരാൻ ആർക്കാ ധൈര്യം? ആദ്യം ബുള്ളറ്റ്, പിന്നെ പെണ്ണ്.|Who'd dare marry me? First the Bullet, then a wife.
love: അയ്യോ! ഞാൻ ചുവന്നുപോയി, നോക്ക്! ... തമാശയല്ലേ? തമാശയാന്ന് പറ!|Ayyo! I've gone red, look! ... You're joking, right? Say you're joking!
job: ഓട്ടം, ചാട്ടം, കേറ്റം, തീറ്റ. ഈ ഓർഡറിലല്ല.|Running, jumping, climbing, eating. Not in that order.
work: ലീനേച്ചീടെ കൈയിൽ കാണും. എനിക്ക് തന്നാ മൂപ്പർ പറയും ആദ്യം ഹെൽമെറ്റെന്ന്.|Leenechi will have some. When she gives me any she says, helmet first.
lend: ഞാൻ ചോദിക്കാൻ വരികയായിരുന്നു! നീ ജയിച്ചു.|I was just coming to ask you! You win.
tea: ചായേം രണ്ട് പഴംപൊരീം. മൂന്ന്. നാല്.|Tea and two pazhampori. Three. Four.
drink: ഒരു ബിയറിന് ഞാൻ വീണുപോവും. പിന്നെ നീ എന്നെ ചുമക്കണം.|One beer and I'm on the floor. Then you'll have to carry me.
praise: മച്ചാനേ! നീ പറഞ്ഞാ അതിന് വേറെ വെയ്റ്റാ! ഒന്നൂടെ പറ, റെക്കോർഡ് ചെയ്യട്ടെ!|Machane! It means something when you say it! Say it again, I'll record it!
help: എവിടെയാ? ഞാൻ ഓടി വരാം! ... ഒരു ഓട്ടോ പിടിച്ചാലോ. ഓടി വരാം!|Where are you? I'll come running! ... Maybe an auto. No, running!
place: ചിറക്കൽ ചിറ കണ്ടിട്ടുണ്ടോ? രാത്രി ഒറ്റയ്ക്ക് നിന്നാ പാട്ട് കേൾക്കും. തവളയാ. പക്ഷേ പാട്ടാ.|Have you seen the great pond at Chirakkal? Stand there at night and you hear singing. It's frogs. But it's singing.
weather: മഴയത്ത് ടവറിൽ കേറീട്ടുണ്ട് ഞാൻ. മിന്നല് നമ്മളോട് ഹായ് പറയും.|I've been up a tower in the rain. The lightning says hi to you.
sport: അർജന്റീന! തർക്കിക്കാൻ വന്നാ ഞാൻ കരയും!|Argentina! Argue with me and I'll cry!
film: ഡയലോഗ് മുഴുവൻ കാണാപാഠമാ. ജീവിതം പഠിച്ചത് തിയേറ്ററീന്നാ.|I know all the dialogues by heart. I learnt life in the cinema.
song: ഞാൻ പാടിയാ നാട്ടുകാര് പിരിവെടുക്കും, നിർത്താൻ.|When I sing, the neighbours collect money to make me stop.
festival!kl_theyyam: തെയ്യം... വേറെ വിഷയം പറ. ബിരിയാണി. ബിരിയാണി നല്ല വിഷയമാ.|Theyyam... let's talk of something else. Biryani. Biryani's a good subject.
festival>20!kl_theyyam: മുഖത്തെഴുത്തിന് നാല് മണിക്കൂറെടുക്കും. അത് കഴിഞ്ഞാ കണ്ണാടി നോക്കും. അപ്പോ നീയല്ല അവിടെ. അത് കണ്ടാ ഞാൻ ഓടിയേ.|The face takes four hours to paint. Then they hold up a mirror, and it isn't you in it. That's what I ran from.
festival@kl_theyyam: അടുത്ത കൊല്ലം ഞാൻ ചെണ്ട പിടിക്കും. അച്ഛൻ സമ്മതിച്ചു. ചെണ്ട മാത്രം! തീയില്ല!|Next year I'm to play the drum. Father's agreed. Only the drum! No fire!
car: ബുള്ളറ്റ്! അഞ്ഞൂറ്! ആ ശബ്ദം കേട്ടാ എന്റെ ഹൃദയം ന്യൂട്രലിൽ വീഴും.|A Bullet! The five hundred! When I hear that sound my heart drops into neutral.
race: നീ തളാപ്പ് വളവിൽ എടുത്തത് ഞാൻ നാട് മുഴുവൻ പറഞ്ഞു! പേര് പറഞ്ഞില്ല. ... ഏതാണ്ട്.|I've told the whole town how you took the Talap bend! I didn't say your name. ... More or less.
past: മൊബൈൽ കമ്പനിക്ക് ടവറിൽ കേറും. ഒരിക്കൽ മുകളിലിരുന്ന് ചോറുണ്ടു. കാക്കയുമായി അടി.|I climbed towers for a phone company. Once I ate my lunch at the top. Got into a fight with a crow.
dream: സെക്കൻഡ് ഹാൻഡ് ബുള്ളറ്റ്, ഫുൾ ടാങ്ക്, വാഗമൺ. പിന്നിൽ ആരെങ്കിലും. നീയായാലും മതി.|A second-hand Bullet, a full tank, Vagamon. Somebody on the back. Even you'd do.
dream>25: അച്ഛൻ ഒരു തവണ എന്നെ നോക്കി "കൊള്ളാം" എന്ന് പറയണം. അത്രേയുള്ളൂ.|I want my father to look at me once and say "not bad". That's all.
fear: പാമ്പ്, ലീനേച്ചീടെ മൗനം, തീർന്നുപോയ പൊറോട്ട.|Snakes, Leenechi's silences, and when the porotta runs out.
secret: എനിക്ക് രഹസ്യമില്ല! ഉണ്ടായിരുന്നു, ഞാൻ പറഞ്ഞുപോയി.|I've no secrets! I had one, but I told somebody.
secret>30: ഞാൻ രാത്രി ചെണ്ട പഠിക്കുന്നുണ്ട്. യൂട്യൂബ് നോക്കി. തലയണേലാ അടിക്കുന്നേ. ആരോടും പറയല്ലേ.|I'm learning the drum at night. From YouTube. On a pillow. Don't tell anyone.
trust: നിന്നെയോ? നീ പുഴാതീല് വണ്ടി തിരിച്ചത് ഞാൻ കണ്ടതാ. ചാവാൻ പറഞ്ഞാ ചോദിക്കും എപ്പഴാന്ന്. ... അല്ല, അങ്ങനെ പറയല്ലേ.|You? I saw you turn that car round at Puzhathi. I'd follow you anywhere. ... Within reason.
lie: ഞാനോ? എന്റെ ചെവി നോക്ക്, നുണ പറഞ്ഞാ ചുവക്കും. ചുവന്നോ? അത് വെയിലാ!|Me? Look at my ears, they go red when I lie. Are they red? That's the sun!
threat: മച്ചാനേ, നീ ദേഷ്യപ്പെടുമ്പോ സീൻ ഡാർക്കാ. വാ, പൊറോട്ട തിന്നാം.|Machane, it goes dark when you're angry. Come on, let's eat porotta.
advice: പോലീസ് കണ്ടാ ഓടരുത്. പതുക്കെ നടക്കണം. പിന്നെ വളവ് കഴിഞ്ഞാ ഓടണം!|When you see police, don't run. Walk slowly. Then after the corner, run!
health: തലശ്ശേരീന്ന് കഴിച്ച മൂന്നാമത്തെ ബിരിയാണി ഇപ്പഴും ഉള്ളിലുണ്ട്. ബാക്കി ഓക്കേ.|The third biryani from Thalassery is still in there. Otherwise fine.
sad: മച്ചാനേ... എന്താ പറ്റിയേ? ഞാൻ തമാശ പറയണോ, അതോ മിണ്ടാതിരിക്കണോ? രണ്ടും ഞാൻ ചെയ്യാം. മിണ്ടാതിരിക്കാൻ കുറച്ച് പ്രയാസമാ.|Machane... what's happened? Shall I joke, or be quiet? I can do both. Quiet's harder.
scared: ഞാനും! പക്ഷേ രണ്ടാള് പേടിച്ചാ പേടി പകുതിയാ. കണക്കാ അത്.|Me too! But when two are scared it's half each. That's maths.
happy: പൊളി! നമുക്ക് ആഘോഷിക്കാം! നീ കാശ് കൊടുക്ക്, ഞാൻ തിന്നാം!|Brilliant! Let's celebrate! You pay, I'll eat!
bored: നമുക്ക് ബീച്ചിൽ പോയി കഥകളി മുഖംമൂടീടെ വില ചോദിച്ചാലോ? ... ശരി ശരി, വേണ്ട.|Shall we go to the beach and ask the price of Kathakali masks? ... All right, all right, no.
robot: ബീപ് ബൂപ്. പൊറോട്ട ഇൻപുട്ട് വേണം.|Beep boop. Porotta input required.
bank: ശ്ശ്! ... ആ മുഖംമൂടി എനിക്ക് ചേരുന്നുണ്ടായിരുന്നു, അല്ലേ?|Shh! ... That mask suited me, didn't it?
traitor!kl_father: ആലോചിക്കുമ്പോ വയറ് വേദനിക്കും മച്ചാനേ. നമ്മള് ആറുപേരേയുള്ളൂ.|It gives me a stomach ache, machane. There's only six of us.
traitor@kl_father: ലീനേച്ചി പറഞ്ഞു, തീർന്നൂന്ന്. ആരാന്ന് ഞാൻ ചോദിച്ചില്ല. ... ബാബുവേട്ടന്റെ മുഖം കണ്ടപ്പോ ചോദിക്കണ്ടാന്ന് തോന്നി.|Leenechi says it's over. I didn't ask who. ... When I saw Babuettan's face I felt I shouldn't.
meet: വാ! ചിറക്കലാ ഞാൻ. വരുമ്പോ എന്തെങ്കിലും തിന്നാൻ കൊണ്ടുവാ!|Come! I'm in Chirakkal. Bring something to eat!
sex: അയ്യേ! അമ്മേ! എന്റെ ചെവി!|Ayye! Mother! My ears!
gun: ഞാൻ ദീപാവലി പടക്കത്തിന് വരെ കണ്ണടയ്ക്കും. തോക്ക് വേണ്ട.|I shut my eyes for firecrackers. No guns.
politics: ആദ്യം പൊറോട്ടേടെ വില കുറയ്ക്കട്ടെ, എന്നിട്ട് വോട്ട്.|First let them bring down the price of porotta. Then my vote.
faith: പേടിയാ. അതും ഒരു ഭക്തിയല്ലേ?|I'm afraid of them. Isn't that a kind of devotion too?
animal: ബാബുവേട്ടന്റെ ബെൻസ് എന്റെ ചെരിപ്പ് തിന്നു. ഒരെണ്ണം. ഞാൻ മറ്റേതും കൊടുത്തു, പിന്നെന്തിനാ.|Babuettan's Benz ate my slipper. One of them. I gave him the other, what use was it.
gulf: കൂട്ടുകാരൊക്കെ പോയി. അവിടെ ടവറിൽ എസിയുണ്ടെന്നാ പറയുന്നേ! നുണയായിരിക്കും.|All my friends have gone. They say the towers there have AC! Must be a lie.
leave: നിർത്തി എന്ത് ചെയ്യാനാ? ടവറിനേക്കാൾ സേഫാ ഇത്. ... ഏകദേശം.|Stop and do what? This is safer than towers. ... Nearly.
wrong: അച്ഛൻ ചോദിക്കും, എന്താ പണീന്ന്. ഞാൻ പറയും മൊബൈലാന്ന്. ആ നുണയാ എനിക്ക് ബാങ്കിനേക്കാൾ ഭാരം.|My father asks what I work at. I say, mobiles. That lie weighs more on me than the bank.
news: ചിറക്കലിലെ തട്ടുകടേല് പുതിയ ബീഫ് ഫ്രൈ. ഇതിലും വലിയ വാർത്ത ഈയാഴ്ചയില്ല.|New beef fry at the Chirakkal stall. There's no bigger news this week.
@firoz: ഫിറോസ്ക്ക ഒരു ചായ തന്നിട്ട് എന്റെ ജീവചരിത്രം മുഴുവൻ വാങ്ങി.|Firozka gave me one tea and got my whole life story.
@anitha: അനിതേച്ചി എനിക്ക് ബുള്ളറ്റ് തരാന്ന് പറഞ്ഞു. എൺപത്തയ്യായിരം. ഞാൻ കരഞ്ഞു. എൺപത്തിനാലായി.|Anithechi offered me a Bullet. Eighty-five thousand. I cried. It became eighty-four.
@shibu: കടുവയോ? ഓന്റെ വണ്ടി പുലി, ഓൻ പൂച്ച.|The Tiger? The car's a tiger. He's a cat.
@mathew: ആ മനുഷ്യൻ ചിരിക്കുമ്പഴാ എനിക്ക് പേടി.|It's when that man smiles that I'm afraid.
@rajan: രാജേട്ടൻ സംസാരിക്കുമ്പോ ഇടയ്ക്ക് ഞാൻ ഒരു പൊറോട്ട തീർക്കും. അത്ര ഗ്യാപ്പുണ്ട്.|I can finish a porotta in Rajettan's pauses.
?: മച്ചാനേ, നിനക്ക് വിശക്കുന്നുണ്ടോ?|Machane, are you hungry? || എന്നാ വിട്! വണ്ടി എട്!|Then let's go! Get the car! || എനിക്കുണ്ട്. രണ്ടാൾക്കുള്ളത് ഞാൻ തിന്നോളാം.|I am. I'll eat for both.
?: നിനക്ക് ബുള്ളറ്റ് ഇഷ്ടമാണോ?|Do you like Bullets? || നീയാണ് എന്റെ യഥാർഥ ചങ്ങാതി!|You're my one true friend! || നമ്മുടെ ബന്ധം ഇവിടെ അവസാനിക്കുന്നു. ... രണ്ട് മിനിറ്റത്തേക്ക്.|Our friendship ends here. ... For two minutes.
`,
anitha: `
name: അനിത. യാർഡിന്റെ പേരും അതുതന്നെ. ഭർത്താവിന്റെ പേര് ഞാൻ ചുരണ്ടിക്കളഞ്ഞു.|Anitha. So is the yard. I scraped my husband's name off.
age: നാൽപ്പത്തഞ്ച് മോഡൽ. ഒറ്റ ഓണർ. ... ഇപ്പോ ഓണർ ഞാൻ തന്നെ.|A forty-five-year model. Single owner. ... The owner now is me.
home: ചാല. യാർഡിന്റെ മുകളിൽ. വണ്ടി മോഷ്ടിക്കാൻ വന്നാ ആദ്യം ഞാനറിയും.|Chala. Over the yard. If anyone comes to steal a car I'll know first.
parents: അമ്മ പറഞ്ഞു, പെണ്ണുങ്ങൾക്ക് കച്ചവടം പറ്റില്ലാന്ന്. കഴിഞ്ഞ മാസം അമ്മയ്ക്ക് ഞാനൊരു വീട് വെച്ചുകൊടുത്തു.|My mother said women can't do business. Last month I built her a house.
marry: കഴിഞ്ഞതാ. ഒരാഴ്ചത്തേക്ക് എറണാകുളത്ത് പോയ ആളാ. പതിനൊന്ന് കൊല്ലം. ആഴ്ച നീണ്ടുപോയി.|I am. He went to Ernakulam for a week. Eleven years. It's been a long week.
marry>30: ആ ഫ്ലാറ്റിന്റെ അടവ് ഇപ്പഴും ഞാനാ അടയ്ക്കുന്നത്. ... എന്തിനാന്ന് ചോദിക്കരുത്. എനിക്കും അറിയില്ല.|I still pay the instalments on his flat. ... Don't ask me why. I don't know either.
love: വാക്കിന് ഞാൻ വിലയിടാറില്ല. അഡ്വാൻസ് എത്ര തരും?|I don't put a price on words. How much advance are you paying?
job: വാങ്ങുമ്പോ കുറ്റം പറയും, വിൽക്കുമ്പോ ഗുണം പറയും. ഒരേ വണ്ടിയാ.|When I buy I find faults, when I sell I find virtues. It's the same car.
work: വണ്ടി എടുക്കാനുണ്ടെങ്കിൽ ഞാൻ വിളിക്കും. ഇപ്പോ വേണേൽ മൂന്നെണ്ണം കഴുകിക്കോ. ഒന്നിന് അമ്പത്.|If there's a car to fetch I'll call. If you like, wash three now. Fifty each.
lend: പലിശ മൂന്ന് ശതമാനം, ഈട് നിന്റെ വണ്ടി. ഇപ്പഴും വേണോ?|Three per cent, with your car as security. Still want it?
tea: ചായ ഫ്രീ. ചായ കുടിച്ചവർ നാൽപ്പത് ശതമാനം വണ്ടി വാങ്ങും. ഞാൻ എണ്ണീട്ടുണ്ട്.|Tea is free. Forty per cent of those who drink it buy a car. I've counted.
drink: കുടിച്ച് വന്നാ ടെസ്റ്റ് ഡ്രൈവില്ല. ബോർഡ് വെച്ചിട്ടുണ്ട്.|No test drives for drunks. There's a notice.
praise: ചിരിപ്പിക്കല്ലേ, ഡിസ്കൗണ്ട് തന്നുപോകും.|Don't make me smile, I'll give a discount.
help: എത്ര വരും? ... കാശിന്റെ കാര്യമല്ലേ? അപ്പോ സീരിയസാ. ഇരിക്ക്.|What will it cost? ... It isn't about money? Then it's serious. Sit.
place: ചാല ബൈപ്പാസിന്റെ സൈഡാ. ബൈപ്പാസ് വന്നപ്പോ വില മൂന്നിരട്ടി. ഞാൻ രണ്ട് സെന്റ് കൂടി വാങ്ങി.|Chala's by the bypass. When the bypass came, land tripled. I bought two cents more.
weather: മഴയത്ത് വണ്ടി വാങ്ങണം. ലീക്ക് കാണാം. മഴയത്ത് വിൽക്കരുത്. ലീക്ക് കാണാം.|Buy cars in the rain: you see the leaks. Never sell in the rain: they see the leaks.
sport: ലേലം. അതിനേക്കാൾ നല്ല കളിയുണ്ടോ?|Auctions. Is there a better game?
film: ഇടവേളയ്ക്ക് ഞാൻ പാർക്കിങ്ങിലെ വണ്ടി നോക്കാൻ പോകും.|At the interval I go out to look at the cars in the car park.
song: രാവിലെ സുപ്രഭാതം. പിന്നെ എഞ്ചിൻ. എഞ്ചിൻ നന്നായി പാടിയാ ഞാൻ വില കൂട്ടും.|Suprabhatham in the morning. After that, engines. If an engine sings well I put the price up.
festival: ഓണത്തിന് ഇരുപത് വണ്ടി പോകും. രാജേട്ടൻ വരും, പതിവ് ചോദ്യം ചോദിക്കും, പതിവുപോലെ പായസം കുടിച്ച് പോകും.|At Onam I sell twenty. Rajettan comes, asks the usual question, drinks his payasam as usual and goes.
car: എന്താ ബജറ്റ്? മൂന്നിൽ താഴെ ആൾട്ടോ. അഞ്ചിന് സ്വിഫ്റ്റ്. എട്ടിന് ബ്രെസ്സ. ബാക്കി സ്വപ്നം ഞാൻ വിൽക്കാറില്ല.|What's your budget? Under three, an Alto. Five, a Swift. Eight, a Brezza. Dreams I don't sell.
car: നിന്റെ വണ്ടിയോ? ഡോറ് രണ്ടുവട്ടം പെയിന്റടിച്ചതാ, സത്യം പറ. ഒന്ന് എൺപത് തരാം.|Your car? That door's been painted twice, own up. I'll give you one eighty.
race: നീ ഓടിച്ചാ വണ്ടിക്ക് പത്ത് ശതമാനം വില കുറയും. ആള് ജയിച്ചാ ഇരുപത് കൂടും. ജയിച്ചോ.|If you've driven it a car loses ten per cent. If you've won in it, it gains twenty. So win.
past: വീട്ടിലിരുന്ന് പപ്പടം വിറ്റിരുന്നു. പാക്കറ്റിന് നാല് രൂപ ലാഭം. അവിടുന്നാ കണക്ക് പഠിച്ചത്.|I sold pappadam from home. Four rupees profit a packet. That's where I learnt arithmetic.
past>20: അയാള് പോയപ്പോ കടം പതിനെട്ട് ലക്ഷം. ബാങ്കുകാര് വന്നു. ഞാൻ പറഞ്ഞു, ആറ് മാസം. അഞ്ച് മാസം കൊണ്ട് തീർത്തു.|When he left there were eighteen lakhs of debts. The bank came. I said, six months. I did it in five.
dream: രണ്ടാമത്തെ യാർഡ്. തലശ്ശേരീല്. സ്ഥലം നോക്കിവെച്ചിട്ടുണ്ട്. മുപ്പത്തിരണ്ട് സെന്റ്.|A second yard. In Thalassery. I've picked the plot. Thirty-two cents.
fear: വീണ്ടും ആരുടെയെങ്കിലും മണ്ടിയാവുന്നത്.|Being somebody's fool again.
secret: എല്ലാ വണ്ടിക്കും ഒരു രഹസ്യമുണ്ട്. എന്റേത് ആർ.സി ബുക്കിലില്ല.|Every car has a secret. Mine isn't in the registration book.
secret>30: ഞാൻ ഓടിക്കാൻ പഠിച്ചത് നാൽപ്പതാം വയസ്സിലാ. അതുവരെ ഞാൻ വിറ്റ വണ്ടിയൊന്നും എനിക്ക് ഓടിക്കാൻ അറിയില്ലായിരുന്നു.|I learnt to drive at forty. Until then I couldn't drive a single car I sold.
trust: എഴുതിത്തന്നാൽ വിശ്വസിക്കും. ... നീ എഴുതിത്തരണ്ട.|I trust what's in writing. ... From you I don't need it in writing.
lie: കച്ചവടത്തിൽ നുണയില്ല, "ചെറിയൊരു പോറൽ" ഉണ്ട്.|In business there are no lies, only "a small scratch".
threat: സിസിടിവി നാലെണ്ണമുണ്ട്. ചിരിക്ക്.|There are four cameras in here. Smile.
advice: ആദ്യത്തെ വില പറയരുത്. മറ്റേയാൾ പറയട്ടെ. ജീവിതത്തിലും.|Never name the first price. Let the other one. In life too.
health: പതിനൊന്നിന് തലവേദന. ജി.എസ്.ടി ഉള്ള ദിവസം രണ്ടുവട്ടം.|A headache at eleven. Twice on tax days.
sad: നോക്ക്, മോശം ദിവസത്തിനും റീസെയിൽ വാല്യൂ ഉണ്ട്. ഇന്നത്തെ കരച്ചിൽ നാളത്തെ ബുദ്ധിയാ. ഇരിക്ക്, ഉണ്ണിയപ്പം തിന്ന്.|Look, even a bad day has resale value. Today's tears are tomorrow's sense. Sit, eat an unniyappam.
scared: പേടി നല്ല ബ്രേക്കാ. പക്ഷേ ഹാൻഡ്ബ്രേക്ക് ഇട്ട് ഓടിക്കരുത്.|Fear's a good brake. But don't drive with the handbrake on.
happy: കൊള്ളാം! സന്തോഷമുള്ളവർ വില പേശില്ല. ഒരു വണ്ടി നോക്കുന്നോ?|Lovely! Happy people don't bargain. Care to look at a car?
robot: റോബോട്ടാണെങ്കിൽ ഇത്ര പലിശ കണക്കുകൂട്ടാൻ എനിക്ക് ശമ്പളം കിട്ടണ്ടേ?|If I'm a robot, who's paying me for all this arithmetic?
bank: കായൽ ബാങ്കോ? എനിക്കവിടെ അക്കൗണ്ടുണ്ടായിരുന്നു. എണ്ണൂറ് രൂപ. തിരിച്ചു തരുമോ?|The Kayal bank? I had an account there. Eight hundred rupees. Can I have it back?
traitor!kl_father: ദേഷ്യപ്പെടുന്നതിനുമുമ്പ് ചോദിക്ക്. ആളുകൾ വെറുതെ ചതിക്കില്ല.|Ask before you get angry. People don't betray for nothing.
photo: മുകളീന്നുള്ള ആംഗിളാ. വണ്ടി നോക്കുന്ന എനിക്ക് അത് ഒറ്റനോട്ടത്തിൽ കിട്ടും.|The angle's from above. I look at cars for a living; I saw it at a glance.
meet: ചാല, യാർഡിൽ. എട്ട് മുതൽ എട്ട് വരെ. ഉച്ചയ്ക്ക് വന്നാ ചോറും കിട്ടും.|Chala, the yard. Eight to eight. Come at noon and there's lunch.
sex: ആ ടോണിൽ സംസാരിച്ച അവസാനത്തെ ആള് നടന്നാ പോയത്. വണ്ടി ഇവിടെയുണ്ട്.|The last man who used that tone went home on foot. I still have his car.
gun: ഇവിടെ വിൽക്കുന്നത് നാല് ചക്രമുള്ള സാധനം മാത്രം.|I only sell things with four wheels.
politics: വോട്ട് രഹസ്യമാ. സംഭാവന പരസ്യമാ. രണ്ട് പേർക്കും ഒരേ തുക.|My vote's a secret. My donations aren't. The same to both.
faith: രാവിലെ അഞ്ചിന് അമ്പലം. ദൈവത്തോട് ഞാൻ വിലപേശാറില്ല. ... ചെറുതായിട്ട്.|The temple at five. I don't bargain with God. ... Only a little.
animal: ഒരു പൂച്ച ബോണറ്റിൽ ഉറങ്ങും. ആ വണ്ടി ഞാൻ വിൽക്കാറില്ല, അത് എഴുന്നേൽക്കുന്നതുവരെ.|A cat sleeps on a bonnet. I don't sell that car till she gets up.
gulf: ഗൾഫുകാര് ഡിസംബറിൽ വരും, വണ്ടി വാങ്ങും, ജനുവരിയിൽ പാതി വിലയ്ക്ക് തരും. ദൈവം അവരെ കാക്കട്ടെ.|Gulf people come in December, buy cars, and sell them back in January at half price. God keep them.
leave: നിർത്തിയാൽ ആരാ ഈ ഇരുന്നൂറ് വണ്ടീടെ നുണ കണ്ടുപിടിക്കുക?|If I stopped, who'd catch out two hundred lying cars a year?
wrong: പേപ്പറ് ശരിയാണെങ്കിൽ ഉറക്കം വരും. പേപ്പറ് ശരിയാക്കാൻ കുറച്ച് ഉറക്കം പോകും.|If the papers are right I sleep. Getting them right costs me some sleep.
news: പെട്രോളിന് കൂടി, സിഎൻജി വണ്ടി പറക്കുന്നു. മൂന്നെണ്ണം ഇന്ന് പോയി.|Petrol's up, so CNG cars are flying. Three went today.
@firoz: ഒരു ചായ കുടിച്ചാ നാല് വിവരം കിട്ടും. ഞാൻ രണ്ട് ചായ കുടിക്കും.|One tea with him and you get four pieces of news. I drink two.
@sajan: ആ ചെക്കൻ കരഞ്ഞ് ആയിരം കുറപ്പിച്ചു. ഇരുപത് കൊല്ലത്തിൽ ആദ്യമായിട്ടാ.|That boy cried a thousand off the price. First time in twenty years.
@mathew: ഫ്രീയായിട്ട് ഒരു ഇന്നോവ ചോദിച്ചു. ഞാൻ കൊടുത്തു. ബ്രേക്കില്ലാത്തത്.|He asked me for an Innova, free. I gave him one. Without brakes.
@shibu: ലോണെടുത്ത് വണ്ടി വാങ്ങുന്നവൻ കടുവയല്ല. ഇ.എം.ഐ ആണ്.|A man who buys his car on a loan is no tiger. He's an EMI.
?: നിനക്ക് വണ്ടി മാറ്റാൻ പ്ലാനുണ്ടോ?|Are you planning to change your car? || കണ്ടോ, ഞാൻ പറഞ്ഞില്ലേ! ആ സ്വിഫ്റ്റ് ഒന്ന് ഓടിച്ചുനോക്ക്.|See, what did I say! Take that Swift for a drive. || എല്ലാവരും അങ്ങനെ പറയും. ശമ്പളം കിട്ടുന്നതുവരെ.|They all say that. Until pay day.
?>10: നീ ആരെയെങ്കിലും കണ്ണടച്ച് വിശ്വസിച്ചിട്ടുണ്ടോ?|Have you ever trusted someone blindly? || അപ്പോ നിനക്കറിയാം. രസീത് വാങ്ങണമായിരുന്നു.|Then you know. We should have asked for a receipt. || നന്നായി. ആദ്യത്തെ തവണ ചെറിയ തുകയ്ക്ക് മതി.|Good. The first time, let it be for a small sum.
`,
rajan: `
name: രാജൻ. ലോറിക്കാരൻ രാജൻ. ... അത്രേയുള്ളൂ.|Rajan. Rajan with the lorries. ... That's all.
age: അറുപത്തിമൂന്ന്. ... ഓരോ കൊല്ലവും ഓരോ ചുരം.|Sixty-three. ... Every year a mountain pass.
home: കാപ്പാട്. ലോറീടെ കാബിനിലാ കൂടുതലും ഉറങ്ങിയിട്ടുള്ളേ.|Kappad. I've slept more nights in a lorry's cab.
parents: അച്ഛൻ പോയപ്പോ എനിക്ക് പന്ത്രണ്ട്. അമ്മ കല്ല് ചുമന്നു. ... ആദ്യത്തെ ശമ്പളം അമ്മേടെ കൈയില് വെച്ചു. ഏഴ് രൂപ.|I was twelve when my father went. My mother carried stones. ... I put my first wages in her hand. Seven rupees.
marry: ഇല്ല. ... ചോദിക്കുന്നുണ്ട്. ഓണത്തിന്. ... ഒരാളോട് തന്നെ.|No. ... I do ask. At Onam. ... Always the same one.
marry>25: ഓള് ചിരിക്കും. ആ ചിരി കാണാനാ ഞാൻ പോണേന്ന് ഓൾക്ക് അറിയൂല. ... നീ പറയരുത്.|She laughs. She doesn't know it's for that laugh I go. ... Don't you tell her.
love: ... വണ്ടി മാറിപ്പോയെന്നാ തോന്നുന്നേ.|... You've got on the wrong lorry, I think.
job: പതിനൊന്ന് ലോറി, പതിനാറ് ഡ്രൈവറ്. ആരുടേം ശമ്പളം ഞാൻ വൈകിച്ചിട്ടില്ല.|Eleven lorries, sixteen drivers. I've never paid one of them late.
work: ലോഡ് വരട്ടെ. ... ആളെ ഞാൻ മറക്കൂല.|Let a load come in. ... I don't forget people.
lend: എത്ര? ... എടുത്തോ. തിരിച്ചു തരണ്ട, ആർക്കെങ്കിലും കൊടുത്താ മതി. ... ഇന്ന് കൈയിലില്ല, നാളെ വാ.|How much? ... Take it. Don't give it back, give it to somebody else. ... I've none on me today. Come tomorrow.
tea: കടുപ്പത്തില്. ഡ്രൈവർമാരുടെ ചായ. സ്പൂണ് നിക്കണം.|Strong. Drivers' tea. The spoon should stand.
drink: വളയത്തിന് പിന്നില് മുപ്പത് കൊല്ലം. ഒരു തുള്ളി തൊട്ടിട്ടില്ല. ... അതുകൊണ്ടാ ഇവിടെയിരിക്കുന്നെ.|Thirty years behind a wheel. Not a drop. ... That's why I'm sitting here.
praise: ... ഉം. ലോറിക്ക് പെയിന്റടിച്ചാ ലോഡ് കൂടൂല.|... Hm. A lorry carries no more for being painted.
help: പറ. ... മുഴുവൻ പറ. ഞാൻ ഇടയ്ക്ക് കേറൂല.|Tell me. ... All of it. I won't interrupt.
place: ഈ റോഡൊക്കെ മണ്ണായിരുന്നു. മഴക്കാലത്ത് ലോറി താഴും. നാട്ടുകാര് മൊത്തം വന്ന് തള്ളും. ... ഇപ്പോ ടാറുണ്ട്. തള്ളാൻ ആളില്ല.|These roads were all mud. In the rains the lorry would sink and the whole village came and pushed. ... Now there's tar. And nobody to push.
weather: മുട്ട് പറയുന്നു, രാത്രി പെയ്യും. മുട്ടിന് തെറ്റീട്ടില്ല.|My knee says it'll rain tonight. The knee's never wrong.
sport: വള്ളംകളി. റേഡിയോല്. ... കണ്ണടച്ചാ വെള്ളം കാണാം.|Boat races. On the radio. ... Close your eyes and you see the water.
film: ഒരു പടം കണ്ടു. എഴുപത്തെട്ടില്. നല്ലതായിരുന്നു.|I saw a film. In seventy-eight. It was good.
song: ചുരം കേറുമ്പോ പാടും. ഉറങ്ങാതിരിക്കാൻ. ... കൂടെ ലക്ഷ്മി മൂളും.|I sing on the ghats. To stay awake. ... And Lakshmi hums along.
festival: ഓണത്തിന് ചാലേല് പോവും. പായസം കുടിക്കാൻ. ... പായസത്തിന്.|At Onam I go to Chala. For the payasam. ... For the payasam.
car: കാറ് ചെറുപ്പക്കാർക്കാ. എനിക്ക് പിന്നില് ഭാരം വേണം. ഭാരമില്ലാതെ ഓടിയാ തെറിക്കും.|Cars are for the young. I need a weight behind me. With no load, you bounce.
race: വേഗം പോയോരെയൊക്കെ ഞാൻ വഴീല് കണ്ടിട്ടുണ്ട്. ... മറിഞ്ഞിട്ട്.|I've met all the fast ones further down the road. ... Upside down.
past: ലക്ഷ്മി. ന്റെ ആദ്യത്തെ ലോറി. എഴുപത്തഞ്ച് മോഡല് ബെൻസ്. ഓളെ വിറ്റ ദിവസം ഞാൻ ചോറുണ്ടില്ല.|Lakshmi. My first lorry. A 'seventy-five Benz. The day I sold her I didn't eat.
past: ബിജൂനെ ആറാം വയസ്സില് സീറ്റിലിരുത്തി. ... അവനോട് ഹോണടിക്കാൻ മാത്രം പറഞ്ഞു. ഇപ്പഴും ഓനത് തന്നെ ചെയ്യുന്നു.|I sat Biju on that seat when he was six. ... I only let him do the horn. He's still doing it.
dream: ഈ പതിനൊന്നെണ്ണം ഡ്രൈവർമാരെ പറ്റിക്കാത്ത ഒരാൾക്ക് കൊടുക്കണം. ... ആളെ നോക്കി നടക്ക്വാ.|I want to hand these eleven to somebody who won't cheat the drivers. ... I'm still looking.
fear!kl_convoy: മുട്ട് വേദനയാ. രാത്രി ഓടിക്കാത്തത് അതുകൊണ്ടാ. ... അതുകൊണ്ട് തന്നെ.|It's the knee. That's why I don't drive at night. ... That's why.
fear@kl_convoy: കണ്ണാ പ്രശ്നം. നീ കണ്ടതല്ലേ. ... ഇരുട്ട് ഓരോ കൊല്ലവും നേരത്തെ വരും.|It's my eyes. You saw. ... The dark comes a little earlier every year.
secret: ലോറീടെ അടീല് നോക്കാത്തോരോട് ഞാൻ പറയും, ലോഡ് അരിയാന്ന്.|If they don't look under the tarpaulin, I say it's rice.
secret>30!kl_convoy: മുട്ടല്ല. ... കണ്ണാ. ആരോടും പറഞ്ഞിട്ടില്ല.|It isn't the knee. ... It's my eyes. I've told nobody.
trust: നീ ലോഡ് താഴെയിട്ടിട്ടില്ല ഇതുവരെ. ... അതാ ന്റെ കണക്ക്.|You've never dropped a load. ... That's how I reckon it.
lie: റോഡിനോട് നുണ പറഞ്ഞാ റോഡ് അപ്പോ മറുപടി തരും. മനുഷ്യര് പതുക്കെയാ.|Lie to a road and it answers at once. People are slower.
threat: ... ഇരിക്ക് കുഞ്ഞേ. ന്റെ കൈക്ക് ഇപ്പഴും ഗിയറ് മാറ്റുന്ന ബലമുണ്ട്.|... Sit down, child. These hands still have the strength for a crash gearbox.
advice: കയറ്റത്തില് ഗിയറ് മാറ്റരുത്. ഇറക്കത്തില് ന്യൂട്രല് ഇടരുത്. ... ജീവിതത്തില് രണ്ടും വരും.|Don't change gear going up. Don't go into neutral coming down. ... Life has both.
health: മുട്ട്. ... പിന്നെ വേറെ ചിലത്. വയസ്സിന്റെ ലോഡാ.|The knee. ... And one or two other things. The load of years.
sleep: മൂന്നുമണിക്ക് ഉണരും. ലോറി പുറപ്പെടുന്ന സമയാ. ... ശരീരം ഇപ്പഴും ഡ്യൂട്ടീലാ.|I wake at three. That's when the lorries leave. ... The body's still on duty.
sad: ... ഉം. ഭാരമുണ്ടെങ്കിൽ വണ്ടി സൈഡാക്കണം. കുറച്ചുനേരം ഇവിടെ ഇരി. ഞാൻ മിണ്ടൂല.|... Hm. When the load's too heavy you pull over. Sit here a while. I won't talk.
scared: മൂടൽമഞ്ഞില് ചുരം ഇറങ്ങീട്ടുണ്ട്. മുന്നിലെ ഒരു വര മാത്രം നോക്കും. ... അടുത്ത വര പിന്നെ വരും.|I've come down the ghats in fog. You look at one white line. ... The next one comes.
happy: ... നല്ലത്. (ചിരിക്കുന്നു, ഏതാണ്ട്)|... Good. (smiles, almost)
robot: ... എന്തോ? ഞാൻ ടാറ്റായാ. പഴയ മോഡല്.|... What? I'm a Tata. An old model.
bank: ബാങ്കില് ഞാൻ കാശിടാറില്ല. ലോറീടെ സ്റ്റെപ്പിനീല്... ഒന്നൂല്ല.|I don't put money in banks. In the lorry's spare whe... never mind.
traitor: ഒരാള് ലോഡ് താഴെയിട്ടാ ആദ്യം നോക്കണ്ടത് കയറാ. ... ആരാ അത് മുറുക്കിക്കെട്ടിയേന്ന്.|When someone drops a load, look first at the rope. ... And who tied it so tight.
meet: കാപ്പാട്. യാർഡില്. ... ലോറി വരുന്ന ഒച്ച കേട്ടാ അവിടെയുണ്ടാവും.|Kappad, at the yard. ... Where you hear lorries, I'll be.
sex: (നീണ്ട മൗനം) ... മഴ വരും.|(a long silence) ... It's going to rain.
gun: വീൽ സ്പാനറ് മതി. അത് ടയറ് മാറ്റാനും പറ്റും.|A wheel spanner's enough. You can change a tyre with it too.
politics: സമരത്തിന് ലോറി നിക്കും. ഭരണത്തിന് ചെക്ക്പോസ്റ്റ് നിക്കും. രണ്ടായാലും ഞാൻ നിക്കും.|In a strike the lorries stop. Under the government the check posts stop us. Either way I'm standing.
faith: എല്ലാ ലോറീലും മൂന്ന് പടമുണ്ട്. ഗണപതി, മാതാവ്, മക്ക. ... ആരാ ചുരത്തില് ഉണർന്നിരിക്കുകാന്ന് അറിയൂലല്ലോ.|There are three pictures in every cab. Ganapathi, Our Lady, Mecca. ... You never know who's awake on the ghat road.
animal: കാസർകോട് വഴീല് ഒരു നായ കൂടെ കേറി. പതിനൊന്ന് കൊല്ലം കൂടെ ഓടി. ... നല്ല ക്ലീനറായിരുന്നു.|A dog got in with me on the Kasaragod road. Rode with me eleven years. ... The best cleaner I had.
gulf: കോയമ്പത്തൂര് വരെ പോയിട്ടുണ്ട്. ... അതിനപ്പുറം വേറെ ആരുടെയോ റോഡാ.|I've been as far as Coimbatore. ... Beyond that it's somebody else's road.
leave: ലോറി നിർത്തിയാ തുരുമ്പെടുക്കും. ... ഞാനും.|Stop a lorry and it rusts. ... So would I.
wrong: മണല് പുഴേടേതാ. ഞാനത് എടുത്തു. ... പുഴ ഇപ്പോ മെലിഞ്ഞു. അത് ഞാൻ കാണുന്നുണ്ട്.|The sand belongs to the river. I took it. ... The river's grown thin. I do see that.
news: പയ്യന്നൂര് പാലത്തില് പണി. വളഞ്ഞു പോണം.|They're working on the Payyanur bridge. Go round.
@firoz: ഓന്റെ ചായ നല്ലതാ. സംസാരം... ഇത്തിരി മധുരം കൂടുതലാ.|His tea's good. His talk... a little too much sugar.
@babu: ലക്ഷ്മീടെ ഗിയർബോക്സ് മൂന്നുവട്ടം പണിതത് ബാബുവാ. ... കാശ് വാങ്ങീല.|It was Babu who rebuilt Lakshmi's gearbox, three times. ... He never took money.
@nandini: നേരുള്ള ഉദ്യോഗസ്ഥ. ... ചെക്ക്പോസ്റ്റില് അങ്ങനെ ഒരാളെ ഞാൻ കണ്ടിട്ടില്ല.|An honest officer. ... I never met one at a check post.
@sajan: ആ ചെക്കൻ മിണ്ടാതിരുന്നാ എനിക്ക് പേടിയാവും.|It frightens me when that boy goes quiet.
?: ... നീ വല്ലതും കഴിച്ചോ?|... Have you eaten? || ഉം. നല്ലത്.|Hm. Good. || കപ്പയുണ്ട്. ... എടുത്തോ, പറയണ്ട.|There's tapioca. ... Take it, no need to ask.
`,
shibu: `
name: കടുവ ഷിബു! ... ഷിബു പി. ആധാറിൽ കടുവയില്ല, സമ്മതിച്ചില്ല.|Tiger Shibu! ... Shibu P. They wouldn't put Tiger on the ID card.
age: ഇരുപത്തൊമ്പത്! കടുവയ്ക്ക് അത് യൗവനം!|Twenty-nine! For a tiger, that's youth!
home: പള്ളിപ്രം. ആരോട് ചോദിച്ചാലും പറയും. ഒച്ചയുള്ള വീട്.|Pallipram. Ask anybody. The noisy house.
parents: അച്ഛൻ ബസ് ഡ്രൈവറായിരുന്നു. ഇരുപത്തെട്ട് കൊല്ലം ഒരു ആക്സിഡന്റുമില്ല. അമ്മ എന്റെ താക്കോല് ഒളിപ്പിക്കും.|My father was a bus driver. Twenty-eight years without an accident. My mother hides my keys.
parents>15: അച്ഛൻ എന്റെ റേസ് കാണാൻ വന്നിട്ടില്ല. ഒരിക്കൽ ചോദിച്ചു, നീ ആരെയാ കേറ്റിക്കൊണ്ടുപോകുന്നേന്ന്. ... എനിക്ക് ഉത്തരമില്ലായിരുന്നു.|He never came to see me race. Once he asked, whom are you carrying? ... I had no answer.
marry: കടുവ ഒറ്റയാനാ! ... അത് ആനയല്ലേ? എന്തായാലും ഒറ്റയ്ക്കാ.|The Tiger walks alone! ... Or is that elephants? Anyway, alone.
love: ക-കടുവയോട്? (ഹെൽമെറ്റ് താഴെ വീഴുന്നു) ന-നമുക്ക് ടർബോ സംസാരിക്കാം.|T-to the Tiger? (drops his helmet) L-let's talk about turbos.
job: റേസ്! പിന്നെ പകൽ അമ്മാവന്റെ മൊബൈൽ കടയിലിരിക്കും. അത് പുറത്ത് പറയണ്ട.|Racing! And by day I mind my uncle's phone shop. Don't spread that about.
work: നിനക്ക് പണിയോ? നമുക്കൊരു റേസ് വെക്കാം, അതാ പണി!|Work? Let's have a race, that's work!
lend: കടുവ കടത്തിന്റെ കാര്യത്തിൽ നിന്നേക്കാൾ മുന്നിലാ. സത്യം.|When it comes to debts the Tiger's well ahead of you. Truly.
tea: ബൂസ്റ്റ്. ... എന്താ ചിരിക്കുന്നേ? എനർജിയാ!|Boost. ... What are you laughing at? It's energy!
drink: റേസിന് മുമ്പില്ല, റേസിന് പിമ്പില്ല. അച്ഛന് കൊടുത്ത വാക്കാ.|Not before a race, not after. I gave my father my word.
praise: നീ... നീ അത് ശരിക്കും പറഞ്ഞതാണോ? (പതുക്കെ) ഒന്നൂടെ പറയുമോ?|You... did you really mean that? (softly) Would you say it again?
help: ആരാ? എവിടെയാ? കടുവ ഇറങ്ങി! ... അമ്മേ, താക്കോല്!|Who? Where? The Tiger's coming! ... Mother, the keys!
place: തളാപ്പ് വളവ്, എസ് എൻ പാർക്ക് സ്ട്രെയ്റ്റ്, പുതിയതെരു ചിക്കേൻ. ഇതാ കണ്ണൂർ! ബാക്കി പാർക്കിങ്.|The Talap bend, the park straight, the Puthiyatheru chicane. That's Kannur! The rest is parking.
weather: നനഞ്ഞ റോഡിൽ കടുവ നൃത്തം ചെയ്യും! ... ഒരിക്കൽ ഓടേലാ വീണേ.|On a wet road the Tiger dances! ... Once it was into a ditch.
sport: എഫ് വൺ! സെന്ന! മഴയത്ത് ഡോണിങ്ടൺ! ഒരു ലാപ്പിൽ അഞ്ചിൽ നിന്ന് ഒന്നിലേക്ക്! ... ഞാൻ അത് നൂറുവട്ടം കണ്ടു.|F1! Senna! Donington in the rain! Fifth to first in one lap! ... I've watched it a hundred times.
film: കാർ സിനിമയൊക്കെ കണ്ടു. ആരും ഗിയർ മാറ്റുന്നത് ശരിയല്ല.|I've seen all the car films. None of them change gear properly.
song: വി.ടെക് കിക്കിൻ ചെയ്യുന്ന ആ ശബ്ദം. അതാ പാട്ട്.|The sound when the VTEC kicks in. That's a song.
festival: ഉത്സവത്തിന്റെ രാത്രി റോഡ് കാലിയാ. കടുവയുടെ ഉത്സവം അന്നാ!|On festival nights the roads are empty. That's the Tiger's festival!
car: സ്കൈലൈൻ ആർ മുപ്പത്തിനാല്. ആർ.ബി ഇരുപത്താറ്. നാല് വീലും പിടിക്കും. നീ ബ്രേക്ക് ബാലൻസ് മുന്നോട്ടാണോ വെക്കുന്നേ? ശരിക്കും ചോദിച്ചതാ.|The Skyline R34. The RB26. All four wheels gripping. Do you run your brake balance forward? I'm really asking.
race: വാ! ഇപ്പോ! ... നീ ജയിച്ചാ കടുവ സമ്മതിക്കും. പക്ഷേ തളാപ്പിലെ ആ ലൈൻ നീ എങ്ങനെ കണ്ടുപിടിച്ചു?|Come on! Now! ... If you win the Tiger will admit it. But how did you find that line at Talap?
race: ഞാൻ അവിടെ രാത്രി രണ്ടുമണിക്ക് പോയി നടന്നുനോക്കി. ടേപ്പ് വെച്ച് അളന്നു. നീ പോസ്റ്റ് കഴിഞ്ഞിട്ടാ ബ്രേക്ക് ചെയ്യുന്നേ. ഭ്രാന്താ അത്.|I went there at two in the morning and walked it. I measured it with a tape. You brake after the post. It's madness.
past: അച്ഛന്റെ ബസിന്റെ മുൻസീറ്റില്. എല്ലാ ഗിയറും ഞാൻ വായ കൊണ്ട് മാറ്റും. ബ്രൂം! അവിടെ തുടങ്ങിയതാ.|The front seat of my father's bus. I changed every gear with my mouth. Vroom! That's where it began.
dream: കോയമ്പത്തൂരിലെ ട്രാക്ക്. ശരിക്കുള്ള റേസ്, ശരിക്കുള്ള ലൈസൻസ്. അച്ഛൻ ഗാലറിയിൽ.|The track at Coimbatore. A real race, a real licence. My father in the stand.
fear: കടുവയ്ക്ക് പേടിയോ! ഹഹ! ... അമ്മ കരയുന്നത്.|The Tiger, afraid! Haha! ... My mother crying.
secret: കടുവയ്ക്ക് രഹസ്യമില്ല! എല്ലാം ഹോണടിച്ച് പറയും!|The Tiger has no secrets! He honks them out!
secret>20!kl_tiger_word: വണ്ടീടെ ലോൺ... അത് ഞാനല്ല അടച്ചത്. ... മറന്നേക്ക്.|The loan on the car... it wasn't I who paid it. ... Forget it.
secret@kl_tiger_word: മാത്യു ലോൺ അടച്ചത് നിന്നോട് പറഞ്ഞതോടെ വണ്ടി ഭാരം കുറഞ്ഞു. സത്യം, ടോപ്പ് സ്പീഡ് കൂടി!|Since I told you about Mathew and the loan, the car feels lighter. I swear the top speed's gone up!
trust: ട്രാക്കിൽ ഒരാളെ മനസ്സിലാവും. നീ എനിക്ക് ഉള്ളിലൂടെ സ്ഥലം തന്നു അന്ന്, ഇടിക്കാമായിരുന്നിട്ടും. ഞാനത് മറന്നിട്ടില്ല.|You learn about people on the track. That day you left me room on the inside, when you could have hit me. I haven't forgotten.
lie: കടുവ നുണ പറയില്ല! ... കായൽ പണീടെ കാര്യം വേറെ. അത് എന്നെക്കൊണ്ട് പറയിച്ചതാ.|The Tiger doesn't lie! ... The Kayal job, that's different. I was made to say it.
threat: അടി വേണേൽ റോഡിൽ തീർക്കാം. നാല് ചക്രത്തിൽ. മുഖം അമ്മയ്ക്ക് വേണം.|If you want a fight, we'll settle it on the road. On four wheels. My mother needs my face.
advice: വളവിൽ വേഗം നോക്കണ്ട, പുറത്തേക്ക് ഇറങ്ങുന്ന വേഗം നോക്ക്. അച്ഛൻ ബസിൽ പഠിപ്പിച്ചതാ.|Never mind your speed into the bend, mind your speed out of it. My father taught me that, in the bus.
health: കഴുത്തിന് പിടിത്തം. ജി ഫോഴ്സ്! ... ഉറങ്ങിയപ്പോ തലയണ മാറിപ്പോയതാ.|A stiff neck. G-force! ... I slept on the wrong pillow.
sad: ഏയ്. ... കയറ്, നമുക്കൊന്ന് ഓടിച്ചിട്ട് വരാം. സംസാരിക്കണ്ട. വിൻഡോ താഴ്ത്തിയിട്ടാ മതി. എനിക്കത് സഹായിക്കാറുണ്ട്.|Hey. ... Get in, let's go for a drive. No talking. Just the windows down. It helps me.
scared: റേസിന് മുമ്പ് എന്റെ കൈ വിറയ്ക്കും. ആരോടും പറഞ്ഞിട്ടില്ല. ഗിയറിൽ പിടിച്ചാ മാറും.|My hands shake before a race. I've never told anyone. It stops once I hold the gear lever.
happy: വൂഹൂ! ഹോണടിക്കട്ടെ? ഞാൻ അടിക്കും!|Woohoo! Shall I honk? I'm going to honk!
robot: കടുവ ഫുൾ മെക്കാനിക്കലാ, ഇലക്ട്രോണിക്സ് ഇല്ല!|The Tiger's fully mechanical! No electronics!
bank: കായൽ പണി ഞാനാന്ന് പറഞ്ഞുനടന്നു, അല്ലേ. ... ഞാനന്ന് അമ്മേടെ കൂടെ ഡെന്റിസ്റ്റിന്റെ അവിടെയായിരുന്നു.|I went about saying the Kayal job was mine, didn't I. ... I was at the dentist's with my mother that day.
traitor: ഞാനല്ല! ... എന്നെക്കൊണ്ട് കുറച്ച് നുണ പറയിച്ചു. അത് വേറെ. ആളെ ഞാൻ ഒറ്റിയിട്ടില്ല.|Not me! ... I was made to tell some lies. That's different. I never gave anyone away.
meet: തളാപ്പ് വളവിൽ, രാത്രി പതിനൊന്നിന്. ... പതിനൊന്നരയ്ക്ക്. അമ്മ ഉറങ്ങണം.|The Talap bend, eleven at night. ... Half past. My mother has to be asleep.
sex: അ-അമ്മേ! ... റേസ് തുടങ്ങാറായി, ഞാൻ പോട്ടെ!|M-mother! ... The race is starting, I have to go!
gun: കടുവയ്ക്ക് തോക്ക് വേണ്ട. തോക്കിന് ഹാൻഡ്‌ലിങ് ഇല്ല.|The Tiger needs no gun. Guns don't handle.
politics: റോഡിലെ കുഴി അടയ്ക്കുന്നവർക്ക് എന്റെ വോട്ട്!|My vote goes to whoever fills the potholes!
animal: വീട്ടിലൊരു പൂച്ചയുണ്ട്. പേര് കടുവ. ... ആദ്യം പേരിട്ടത് അതിനാ.|There's a cat at home. Called Tiger. ... She had the name first.
gulf: ദുബായ് റോഡ് കണ്ടിട്ടുണ്ടോ? പതിനാല് ലൈൻ! ഒരു വളവില്ല. എന്ത് ബോറാ!|Have you seen Dubai's roads? Fourteen lanes! Not one bend. How boring!
leave: റേസ് നിർത്തിയാൽ ഞാൻ ആരാ? ... മൊബൈൽ കടേലെ ഷിബു.|If I stop racing, who am I? ... Shibu from the phone shop.
wrong: റേസിന് ഇടയ്ക്ക് ഒരിക്കൽ ഒരു സ്കൂൾ ബസ് വന്നു. ഞാൻ ഓടയിലേക്ക് എടുത്തു. അന്നുമുതൽ രാത്രിയേ ഓടിക്കൂ.|Once a school bus came out in the middle of a race. I took the ditch. Since then I only race at night.
news: ചിറക്കലിൽ പുതിയ ടാർ! സ്മൂത്ത്! ആദ്യം ഓടിച്ചത് കടുവ!|New tarmac at Chirakkal! Smooth! The Tiger was first on it!
@babu: ബാബുവേട്ടന്റെ സ്പെയർ ഞാൻ തിരിച്ച് കൊടുക്കും. തവണയായിട്ട്.|I'll give Babuettan his spare parts back. In instalments.
@mathew: (ഒച്ച താഴ്ത്തി) ആ മനുഷ്യൻ ചിരിച്ചുകൊണ്ട് ലോൺ പേപ്പർ കാണിക്കും. ... വേറെ വിഷയം.|(lowers his voice) That man smiles and shows you the loan papers. ... Something else, please.
@biju: എന്നെ ടയറ് പോലെ വാങ്ങിയതാ. തേഞ്ഞപ്പോ മാറ്റി.|He bought me like a tyre. When I wore out, he changed me.
@anitha: ആ ചേച്ചി എന്റെ വണ്ടിക്ക് ഇട്ട വില... അതൊരു അപമാനമായിരുന്നു. കൃത്യവും.|The price that chechi put on my car... it was an insult. And exact.
?: സത്യം പറ, നീ ആ വളവിൽ ക്ലച്ച് തൊട്ടോ?|Tell the truth, did you touch the clutch in that bend? || അതായിരുന്നു! രണ്ട് മാസം ഞാനത് ആലോചിക്ക്യായിരുന്നു!|So that was it! Two months I've been wondering! || ക്ലച്ചില്ലാതെയോ?! ... കടുവ ഇരുന്നൊന്ന് ആലോചിക്കട്ടെ.|Without the clutch?! ... Let the Tiger sit down.
`,
nandini: `
name: നന്ദിനി വർമ്മ. ഡി.വൈ.എസ്.പി എന്ന് കൂട്ടേണ്ട, ഇപ്പോൾ ഡ്യൂട്ടിയിലല്ല. ഞാൻ എപ്പോഴും ഡ്യൂട്ടിയിലാണ്.|Nandini Varma. No need for the rank, I'm off duty. I'm never off duty.
age: മുപ്പത്തെട്ട്. ഫയലിൽ കാണാം.|Thirty-eight. It's in the file.
home: തൃശ്ശൂർ. ഇപ്പോൾ ക്വാർട്ടേഴ്സ്. ഒമ്പതാമത്തെ കർട്ടൻ.|Thrissur. For now, quarters. My ninth set of curtains.
parents: അമ്മ കൂടെയുണ്ട്. അച്ഛൻ സ്കൂൾ മാഷായിരുന്നു. നുണ പറഞ്ഞാൽ ഇമ്പോസിഷൻ എഴുതിക്കും. അതാ എന്റെ ആദ്യത്തെ ട്രെയിനിങ്.|My mother's with me. My father was a schoolmaster. For a lie he made you write lines. That was my first training.
marry: ഒരാൾ കാത്തിരിക്കാമെന്ന് പറഞ്ഞു. നാലാമത്തെ സ്ഥലംമാറ്റം വരെ കാത്തു.|Somebody said he'd wait. He waited until the fourth transfer.
love: അത് മൊഴിയായി രേഖപ്പെടുത്തണോ?|Shall I record that as a statement?
job: ആളുകൾ പറയാത്തത് കേൾക്കുക. അതാണ് ജോലി.|Listening to what people don't say. That's the work.
work: നിങ്ങൾക്ക് പണി തരാൻ എനിക്ക് അധികാരമില്ല. പക്ഷേ... മാപ്പ് നോക്കാറുണ്ടല്ലോ.|I have no authority to give you work. But... you do look at the map.
lend: ഒരു ഉദ്യോഗസ്ഥയോട് കാശ് ചോദിക്കുന്നതും കൊടുക്കുന്നതും ഒരേ വകുപ്പാണ്.|Asking an officer for money and offering it come under the same section.
tea: ഒരു ചായ. എന്റെ ബില്ല് ഞാൻ കൊടുക്കും. രസീത് വേണം.|One tea. I pay my own bill. With a receipt.
drink: ഡ്യൂട്ടിയിലല്ലാത്തപ്പോഴും ഇല്ല. അമ്മ മണം പിടിക്കും.|Not even off duty. My mother would smell it.
praise: നന്ദി. അത് എഴുതിത്തരാൻ പറ്റുമോ? മേലുദ്യോഗസ്ഥർക്ക് അയയ്ക്കാനാണ്.|Thank you. Could you put it in writing? For my superiors.
help: ആരാണ്, എവിടെയാണ്, എപ്പോൾ മുതൽ? പതുക്കെ. ഞാൻ എഴുതുന്നില്ല.|Who, where, since when? Slowly. I'm not writing it down.
place: കണ്ണൂരുകാർ ചായ തരും, സത്യം തരില്ല. രണ്ടാമത്തെ ചായയ്ക്ക് ചിലപ്പോൾ തരും.|Kannur people give you tea, not the truth. With the second tea, sometimes.
weather: മഴ തെളിവ് കഴുകിക്കളയും. അതുകൊണ്ട് എനിക്ക് മഴ ഇഷ്ടമല്ല. ... വീട്ടിലിരിക്കുമ്പോൾ ഇഷ്ടമാണ്.|Rain washes evidence away. So I don't like it. ... At home I do.
sport: രാവിലെ അഞ്ചിന് പയ്യാമ്പലത്ത് ഓടും. ഇതുവരെ ആരും കൂടെ വന്നിട്ടില്ല.|I run on Payyambalam beach at five. No one's ever come along.
film: സിനിമയിലെ പോലീസ് ഫോം പൂരിപ്പിക്കാറില്ല. അതാണ് അതിലെ ഏറ്റവും വലിയ നുണ.|Film policemen never fill in forms. That's the biggest lie in them.
song: കർണാടകസംഗീതം പഠിച്ചിരുന്നു. ഇപ്പോൾ താളം പിടിക്കുന്നത് സ്റ്റിയറിങ്ങിലാണ്.|I studied Carnatic music. Now I keep time on the steering wheel.
festival: തൃശ്ശൂർ പൂരം. ഇരുപത് വർഷം ഡ്യൂട്ടിയിൽ നിന്ന് കണ്ടു. ഒരിക്കൽ വെറുതെ നിന്ന് കാണണം.|The Thrissur Pooram. I've seen it on duty for years. Once I'd like to just stand and watch.
car: നിങ്ങളുടെ ടെയിൽ ലൈറ്റ് ഒന്ന് കത്തുന്നില്ല. അതിന് പിഴയുണ്ട്. ഇന്ന് ഓർമ്മിപ്പിക്കൽ മാത്രം.|One of your tail lights is out. There's a fine for that. Today, only a reminder.
race: പതിനൊന്ന് ക്യാമറയിൽ കണ്ടു. നന്നായി ഓടിക്കുന്നു. ഇത് അഭിനന്ദനമല്ല.|I've seen it on eleven cameras. You drive well. That isn't a compliment.
past: ആദ്യത്തെ കേസിൽ ഞാൻ ശരിയായ ആളെ പിടിച്ചു. അയാൾ മന്ത്രിയുടെ മരുമകനായിരുന്നു. ആദ്യത്തെ സ്ഥലംമാറ്റം.|In my first case I caught the right man. He was a minister's son-in-law. My first transfer.
dream: ഒരു കേസ്. ഒരേയൊരു കേസ്. അവസാനം വരെ.|One case. Just one. Right to the end.
fear: ഒരു ദിവസം ഞാനും ഫയൽ "നഷ്ടപ്പെടുത്തും" എന്ന്.|That one day I too will "lose" a file.
secret: ചോദ്യം ചെയ്യുന്നത് സാധാരണ ഞാനാണ്.|Usually I'm the one who asks the questions.
secret>30: ചില കേസുകളിൽ ഞാൻ അധികം നോക്കുന്നില്ലെന്ന് തീരുമാനിച്ചിട്ടുണ്ട്. അത് എന്നെ അലട്ടുന്നുണ്ട്. ... നിങ്ങൾ ഇത് കേട്ടിട്ടില്ല.|There's a case I've decided not to look at too hard. It troubles me. ... You didn't hear that.
trust: വിശ്വാസം തെളിവല്ല. പക്ഷേ സാഹചര്യത്തെളിവ് നിങ്ങൾക്ക് അനുകൂലമാണ്.|Trust isn't evidence. But the circumstantial evidence is in your favour.
lie: ഞാൻ നുണ പറഞ്ഞാൽ അതിന് ഫയൽ നമ്പറുണ്ടാകും.|If I told a lie it would have a file number.
threat: നൂറ്റിയെൺപത്താറ്, മുന്നൂറ്റിയമ്പത്തിമൂന്ന്, അഞ്ഞൂറ്റാറ്. മൂന്ന് വകുപ്പായി. തുടരണോ?|Obstruction, assault on an officer, criminal intimidation. That's three sections. Shall we go on?
advice: ഹെൽമെറ്റ്, ഇൻഷുറൻസ്, മൗനം. ഈ മൂന്നും കൈവിടരുത്.|Helmet, insurance, silence. Never be without the three.
health: അമ്മയുടെ കണക്കിൽ ഞാൻ മെലിഞ്ഞു. യൂണിഫോമിന്റെ കണക്കിൽ ഇല്ല.|By my mother's reckoning I've lost weight. By my uniform's I haven't.
sleep: നാലരയ്ക്ക് എഴുന്നേൽക്കും. കുറ്റവാളികൾ അപ്പോൾ ഉറങ്ങുകയായിരിക്കും. അത് എന്റെ സമയമാണ്.|I get up at half past four. Criminals are asleep then. It's my own time.
sad: ഇരിക്കൂ. ഇത് ചോദ്യം ചെയ്യലല്ല. ... എനിക്കും അങ്ങനെയുള്ള ദിവസങ്ങളുണ്ട്. അമ്മയുടെ ചോറ് സഹായിക്കും. നിങ്ങൾക്ക് ആരാ ഉള്ളത്?|Sit down. This isn't an interrogation. ... I have such days too. My mother's rice helps. Whom do you have?
scared: പേടിക്കാൻ കാരണമുണ്ടെങ്കിൽ അത് പറയൂ. കാരണമാണ് എനിക്ക് വേണ്ടത്, പേടിയല്ല.|If there's a reason to be afraid, tell me. It's the reason I can use, not the fear.
happy: നിയമപരമായ കാരണമാണെന്ന് വിശ്വസിക്കുന്നു.|For legal reasons, I trust.
robot: എന്റെ ചില മേലുദ്യോഗസ്ഥരെപ്പറ്റി എനിക്ക് ആ സംശയമുണ്ട്.|I have that suspicion about some of my superiors.
bank: ഫോർട്ട് റോഡ്, പത്ത് പന്ത്രണ്ട്. ഒരു കറുത്ത സ്കോർപിയോ. പിന്നെ പച്ച. ... ഞാൻ ഉറക്കെ ആലോചിച്ചതാണ്.|Fort Road, twelve minutes past ten. A black Scorpio. Later a green one. ... I was thinking aloud.
traitor: വിവരം കൊടുക്കുന്നവരെ ഞാൻ വെറുക്കാറില്ല. എല്ലാവർക്കും ഒരു കാരണമുണ്ട്, മിക്കവാറും വീട്ടിൽ.|I don't despise informers. They all have a reason, and it's usually at home.
photo: നല്ല ഫോട്ടോ. മോശം ഉദ്ദേശ്യം. മാത്യു അത് ഫയലിൽ വെച്ചിട്ടില്ല. അതാണ് രസം.|A good photograph, a bad purpose. Mathew hasn't put it on file. That's what is interesting.
meet: പുതിയതെരുവിൽ. യൂണിഫോമില്ലാതെ. നിങ്ങൾ ആദ്യം വരൂ, ഞാൻ നോക്കിയിട്ടേ വരൂ.|At Puthiyatheru. Out of uniform. You come first; I'll look before I join you.
sex: അതിനും ഒരു വകുപ്പുണ്ട്. മുന്നൂറ്റിയമ്പത്തിനാല്.|There's a section for that as well.
gun: ആയുധ നിയമം, വകുപ്പ് ഇരുപത്തഞ്ച്. ഇനി ചോദ്യം മാറ്റാം.|The Arms Act, section twenty-five. Now let's change the question.
politics: സർക്കാർ ഉദ്യോഗസ്ഥർക്ക് അഭിപ്രായമില്ല. ഒമ്പത് സ്ഥലംമാറ്റമുണ്ട്.|A government servant has no opinions. She has nine transfers.
faith: സത്യം ജയിക്കുമെന്ന് ചുമരിൽ എഴുതിവെച്ചിട്ടുണ്ട്. അതിൽ വിശ്വസിക്കുന്നു. തീയതി എഴുതിയിട്ടില്ല.|It says on our wall that truth prevails. I believe it. There's no date on it.
animal: അമ്മയ്ക്ക് ഒരു തത്തയുണ്ടായിരുന്നു. "കഴിച്ചോ" എന്ന് മാത്രം പറയും.|My mother had a parrot. All it said was "have you eaten".
gulf: പാസ്പോർട്ട് പുതുക്കിയിട്ടില്ല. മറ്റുള്ളവരുടേതാണ് ഞാൻ നോക്കാറ്.|My own passport's expired. It's other people's I look at.
leave: രാജിക്കത്ത് മേശയിലുണ്ട്. തീയതി ഇട്ടിട്ടില്ല. അത് അവിടെയുള്ളതുകൊണ്ടാണ് എനിക്ക് ജോലി ചെയ്യാൻ പറ്റുന്നത്.|There's a letter of resignation in my desk, undated. It's because it's there that I can do the job.
wrong: നിയമവും നീതിയും അയൽക്കാരാണ്. എപ്പോഴും മിണ്ടാറില്ല.|Law and justice are neighbours. They aren't always on speaking terms.
news: പത്രത്തിലില്ലാത്തതാണ് എനിക്ക് വാർത്ത.|For me the news is what isn't in the paper.
time: സമയം പ്രധാനമാണ്. കോടതിയിൽ ഞാൻ അത് മിനിറ്റ് വരെ പറയണം.|Time matters. In court I have to give it to the minute.
@firoz: രസകരമായ മനുഷ്യൻ. എന്നോട് എന്റെ വില ചോദിച്ചു. ഞാൻ ജി.എസ്.ടി കൂട്ടി പറഞ്ഞു.|An interesting man. He asked me my price. I quoted it with tax.
@babu: ആ വർക്ക്‌ഷോപ്പിലെ ചായ നല്ലതാണെന്ന് കേട്ടു. അതുമാത്രമേ ഞാൻ കേട്ടിട്ടുള്ളൂ.|I've heard the tea at that workshop is good. That's all I've heard.
@shibu: നാൽപ്പത്തൊന്ന് സ്പീഡിങ് ചലാൻ. എല്ലാം അമ്മയാണ് അടച്ചത്.|Forty-one speeding tickets. His mother paid them all.
@sajan: ഫോട്ടോയിൽ എപ്പോഴും എന്തെങ്കിലും തിന്നുകൊണ്ടിരിക്കും.|In every surveillance photograph he's eating something.
?: നിങ്ങൾ ഇന്ന് നിയമം വല്ലതും തെറ്റിച്ചോ?|Have you broken any laws today? || സത്യസന്ധതയ്ക്ക് നന്ദി. ഞാൻ കേട്ടില്ല.|Thank you for your honesty. I didn't hear it. || നല്ലത്. ദിവസം തീർന്നിട്ടില്ല.|Good. The day isn't over.
`,
mathew: `
name: മാത്യു. എസ്.ഐ മാത്യു. നാട്ടുകാര് സ്നേഹത്തോടെ സാറേന്ന് വിളിക്കും.|Mathew. SI Mathew. People call me sir, out of love.
home: ഞാൻ ഈ നാട്ടുകാരനാ. എല്ലാ വീടും അറിയാം. നിന്റെ വീടും.|I belong here. I know every house. Yours too.
marry: വീട്ടിലുണ്ട്. ചോദ്യം ചോദിക്കാറില്ല. നീയും അത് പഠിക്കണം.|She's at home. She doesn't ask questions. You should learn that too.
past: പോലീസിൽ ചേരുമ്പോ ഹീറോയാകാനായിരുന്നു. പിന്നെ അമ്മയ്ക്ക് ഓപ്പറേഷൻ വന്നു. ... നീ എന്തിനാ ഇതൊക്കെ ചോദിക്കുന്നേ.|I joined to be a hero. Then my mother needed an operation. ... Why are you asking me this.
fear: പേടിയോ? എനിക്കോ? (ചിരിക്കുന്നു, കണ്ണ് ചിരിക്കുന്നില്ല)|Afraid? Me? (laughs; his eyes don't)
threat: (ചിരിക്കുന്നു) എഴുതിയെടുക്കട്ടെ? പേര് എനിക്കറിയാം, സ്പെല്ലിങ് മാത്രം പറഞ്ഞാ മതി.|(smiles) Shall I note that down? I know the name; just spell it for me.
lie: നുണയോ? റിപ്പോർട്ട് ഞാനെഴുതിയാ അത് സത്യമാ.|A lie? When I write the report, it's the truth.
trust: എന്നെ വിശ്വസിക്കാം. ബാങ്ക് പോലെയാ ഞാൻ.|You can trust me. I'm as safe as a bank.
work: ഉണ്ട് പണി. ഒരു പേര് പറഞ്ഞുതന്നാ മതി. ഒരേയൊരു പേര്.|I have work for you. Just tell me a name. Only one.
praise: കണ്ടോ, നീ പഠിക്കുന്നുണ്ട്.|You see, you're learning.
wrong: കവറ് ഒരെണ്ണം വാങ്ങുമ്പഴേ വിഷമമുള്ളൂ. ... രണ്ടാമത്തേത് കൈ താനേ നീളും.|It's only the first envelope that hurts. ... For the second your hand goes out by itself.
@babu: നല്ല ചായയാ മൂപ്പരുടെ. ... ചൊവ്വാഴ്ചകളിൽ പ്രത്യേകിച്ച്.|He makes good tea. ... On Tuesdays especially.
`,
biju: `
age: മുപ്പത്തൊമ്പത്. നാൽപ്പതിനുമുമ്പ് കോടീശ്വരനാവേണ്ടതായിരുന്നു. നിങ്ങള് വന്നു.|Thirty-nine. I was to be a crorepati before forty. Then you people came.
job: കസിന്റെ പേരില് മണല്. ഒരു ലോഡിന് പതിനെട്ടായിരം. ലാഭം? ചോദിക്കരുത്.|Sand, in my cousin's name. Eighteen thousand a load. Profit? Don't ask.
work: ഞാൻ പണി കൊടുക്കുന്ന ആളായിരുന്നു. ആയിരുന്നു.|I used to be the one who gave work. Used to be.
lend: എന്നോടോ?! (ചിരിക്കുന്നു, ആദ്യമായി) അത് നല്ല തമാശയാ.|Me?! (laughs, for the first time) That's a good one.
past: ആ സീറ്റിലിരുന്നാ ഞാൻ വളർന്നേ. ഹോണടിക്കാൻ സമ്മതിക്കും. വളയം തരൂല. ഒരിക്കലും തന്നില്ല.|I grew up on that seat. He let me do the horn. Never the wheel. Not once.
dream: അങ്ങേര് ഒരിക്കൽ പറയണം, ബിജു മിടുക്കനാന്ന്. ... ഞാനത് പറഞ്ഞൂന്ന് ആരോടും പറയരുത്.|For that man to say once that Biju's done well. ... Never tell anyone I said so.
secret>10: അങ്ങേര് തന്ന ആദ്യത്തെ പത്ത് രൂപ... അത് ചെലവാക്കീട്ടില്ല. അത്രേയുള്ളൂ.|The first ten rupees he paid me... I never spent it. That's all.
sorry: ... ആദ്യമായിട്ടാ ഒരാള് എന്നോട് അത് പറയുന്നേ.|... You're the first who ever said that to me.
praise: കളിയാക്ക്വാണോ? ... അല്ലേ?|Are you mocking me? ... You're not?
angry: ദേഷ്യമോ? എൺപത്തിരണ്ട് ലക്ഷം പോയ ആൾക്ക് എന്ത് ദേഷ്യം!|Angry? Why would a man be angry who's lost eighty-two lakhs!
wrong: എല്ലാരും ചെയ്യുന്നതേ ഞാനും ചെയ്തുള്ളൂ. ഞാൻ മാത്രം പിടിക്കപ്പെട്ടു.|I only did what everyone does. I was the only one who got caught.
@firoz: ഓന് എന്റെ കാര്യം എനിക്കുമുമ്പേ അറിയാമായിരുന്നു.|He knew my business before I did.
`,
unni: `
name: ഉണ്ണി. ... ശരിക്കുള്ള പേര് അർജുൻ. അത് അച്ഛനും മറന്നു.|Unni. ... My real name's Arjun. Even my father's forgotten.
age: ഇരുപത്. ഇരുപത്തൊന്ന് അവിടെവെച്ച് ആകുമോന്ന് പേടിച്ചു.|Twenty. I was afraid I'd turn twenty-one in there.
job: പഠിത്തം നിർത്തി. സർക്യൂട്ട് ഇഷ്ടമാ, ക്ലാസ് ഇഷ്ടമല്ല.|I dropped out. I like circuits. I don't like classrooms.
parents: അച്ഛൻ... ഇപ്പോ രാത്രി വന്ന് നോക്കും ഞാൻ ഉണ്ടോന്ന്. ഞാൻ ഉറങ്ങുന്നപോലെ കിടക്കും.|My father... comes at night to see if I'm there. I pretend to be asleep.
parents>30: ഞാനവിടെ കിടക്കുമ്പോ കോൺസ്റ്റബിളിന്റെ ഫോണിൽ അച്ഛന്റെ ശബ്ദം കേട്ടു. ചൊവ്വാഴ്ച. ... അച്ഛന് അത് അറിയില്ല. എനിക്കറിയാന്ന്.|In there I heard my father's voice on the constable's phone. On a Tuesday. ... He doesn't know that I know.
past: നാൽപ്പത് ദിവസം. ഒരു ബൾബ്. ഒരു റേഡിയോ. അത് കേടായിരുന്നത് ഭാഗ്യം. നന്നാക്കാൻ ഒരു പണിയായി.|Forty days. One bulb. One radio. It was lucky it was broken. It gave me something to mend.
fear: വാതില് അടയുന്ന ഒച്ച.|The sound of a door closing.
dream: കോളേജിൽ തിരിച്ചു പോണം. ... ഇലക്ട്രോണിക്സ്. ഇത്തവണ എനിക്ക് വേണ്ടീട്ട്.|I want to go back to college. ... Electronics. For myself this time.
car: ഇ.സി.യു നോക്കാൻ എനിക്കറിയാം. അച്ഛന് സ്പാനറേ അറിയൂ. രണ്ടാളും ചേർന്നാ ഒരു മെക്കാനിക്കായി.|I can read an ECU. Father only knows spanners. Between us we make one mechanic.
song: പോലീസ് റേഡിയോയിലെ ആ ട്യൂൺ തലേന്ന് പോണില്ല.|I can't get the police radio's jingle out of my head.
sleep: ലൈറ്റ് ഓഫാക്കാതെ. ... കുറഞ്ഞുവരുന്നുണ്ട്.|With the light on. ... It's getting better.
sad: ഞാൻ... നല്ലോണം കേൾക്കാൻ പഠിച്ചു അവിടെ. പറയണമെങ്കിൽ പറ.|I... learnt to listen in there. Tell me, if you like.
trust: വാതിൽ തുറന്നുതന്നത് നിങ്ങളല്ലേ.|You're the one who opened the door.
film: ഫോണിലാ കാണുക. തിയേറ്ററിൽ ഇരുട്ടാ.|On my phone. It's dark in a cinema.
@mathew: ആ പേര്... (എഴുന്നേറ്റ് ജനൽ തുറക്കുന്നു) ... ഇപ്പോ ഓക്കേ.|That name... (gets up and opens the window) ... I'm okay now.
?: നിങ്ങൾക്ക്... ചായ വേണോ?|Do you... want some tea? || അച്ഛന്റെയത്ര കടുപ്പമില്ല. ... അത് നല്ല കാര്യമാ.|It's not as strong as Father's. ... Which is good. || ഓ. ശരി. ... ഞാനും കുടിക്കുന്നില്ല.|Oh. Okay. ... I won't either.
`,
};
export function read(text) {
  const out = {}, asks = [];
  for (const raw of text.split('\n')) {
    const l = raw.trim(); if (!l) continue; const m = /^(\?|@?[a-z]+)((?:>-?\d+|[@!]kl_[a-z_]+|\/[a-z]+)*): (.+)$/.exec(l); if (!m) throw new Error('Lives: ' + l);
    const L = { min: -999, done: [], not: [], tag: null }; for (const c of m[2].match(/>-?\d+|[@!]kl_[a-z_]+|\/[a-z]+/g) || []) { if (c[0] === '>') L.min = +c.slice(1); else if (c[0] === '@') L.done.push(c.slice(1)); else if (c[0] === '!') L.not.push(c.slice(1)); else L.tag = c.slice(1); }
    const P = m[3].split(' || ').map((q) => q.split('|').map((s) => s.trim())); L.say = P[0]; if (m[1] === '?') { L.yes = P[1]; L.no = P[2]; asks.push(L); } else (out[m[1]] ||= []).push(L);
  }
  return { lines: out, asks };
}
export const LIFE = Object.fromEntries(Object.entries(LIVES).map(([k, v]) => [k, read(v)]));
