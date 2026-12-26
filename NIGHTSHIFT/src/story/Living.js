// What people say of the life they're living just now (life/Life.js): what they're at and where they're off to, their children, what's
// going on at home, what they'll do next, and what they remember of you. Every line is true of whoever says it: it's only theirs to say
// when all its marks are:  what it's about/mark+mark: Malayalam|English
// marks: what they're doing (toschool, market, tea...), who they are (mother, father, grandfather, grandmother, child, cook, takes, f, m, y, o),
// their children (kids, one, two, son, daughter, small, big, grand, nokids), at home (gulf, away, couple, mates, olds), what's going on
// there (gexam, gfever, gwedding...; early, late), what's next (nmarket, ncooklunch...), the hour (morning, noon, evening, night, sunday)
const TEXT = `
doing/toschool+daughter+one: മോളെ സ്കൂളിൽ കൊണ്ടുവിടാൻ പോവാ. ബെല്ലടിക്കാറായി.|Taking my daughter to school. The bell's about to go.
doing/toschool+son+one: മോനെ സ്കൂളിൽ ആക്കാൻ പോവാ. ഷൂസ് കണ്ടുപിടിക്കാൻ തന്നെ പത്ത് മിനിറ്റ് പോയി.|Taking my son to school. Ten minutes went just finding his shoes.
doing/toschool+two: പിള്ളേരെ സ്കൂളിൽ ആക്കണം. രണ്ടാളെയും ഒരുക്കുന്നത് ഒരു യുദ്ധമാ.|The children to school. Getting two of them ready is a war.
doing/toschool+grand: കൊച്ചുമക്കളെ സ്കൂളിൽ ആക്കാൻ പോവാ. ഈ പ്രായത്തിൽ എന്റെ ഡ്യൂട്ടി അതാ.|Taking the grandchildren to school. At my age that's my duty.
doing/toschool+child: സ്കൂളിൽ പോവാ. ഇന്ന് കളിക്കാനുള്ള പിരീഡുണ്ട്!|Going to school. We've got games today!
doing/toschool+child: സ്കൂളിൽ പോവാ. കണക്ക് ടീച്ചർ വരാതിരുന്നാ മതിയായിരുന്നു.|Going to school. I hope the maths teacher doesn't come.
doing/fetch: സ്കൂൾ വിടാറായി. പിള്ളേരെ കൂട്ടാൻ പോവാ.|School's nearly over. I'm going to fetch the children.
doing/fromschool+child: സ്കൂള് വിട്ടു! ഇനി കളിക്കാൻ പോണം.|School's out! Now I'm going to play.
doing/fromschool+two: പിള്ളേരെ സ്കൂളിൽനിന്ന് കൂട്ടി വരുവാ. രണ്ടാളും ഒരുമിച്ചാ വർത്തമാനം.|Bringing the children home from school. Both of them talk at once.
doing/fromschool+kids: സ്കൂളിൽനിന്ന് വരുവാ. ഇന്ന് എന്ത് പഠിച്ചൂന്ന് ചോദിച്ചാ, ഒന്നുമില്ലാന്ന് പറയും.|Coming from the school. Ask what they learnt today, and it's 'nothing'.
doing/fromschool+grand: കൊച്ചുമക്കളെ കൂട്ടി വീട്ടിലേക്ക്. വഴിയിൽ മിഠായി വാങ്ങണം, അതാ കരാർ.|Home with the grandchildren. Sweets on the way, that's the bargain.
doing/towork: പണിക്ക് പോവാ. ബസ് പോയാ ഇന്നത്തെ കാര്യം പോക്കാ.|Off to work. If I miss the bus, that's my day gone.
doing/towork: ജോലിക്ക് ഇറങ്ങിയതാ. വൈകിയാ മുതലാളിയുടെ മുഖം കാണണം.|I'm on my way to work. You should see the boss's face when I'm late.
doing/towork+kids: പണിക്ക് പോവാ. പിള്ളേര് ഉണരുമ്പഴേക്കും ഞാൻ ഇറങ്ങും, ഉറങ്ങിയാലേ തിരിച്ചെത്തൂ.|Off to work. I leave before the children wake, and get back when they're asleep.
doing/towork+jnurse: ആശുപത്രിയിലേക്കാ. രാത്രി ഡ്യൂട്ടിക്കാർ കാത്തിരിക്കുന്നുണ്ടാവും.|To the hospital. The night shift will be waiting for me.
doing/towork+jschool: സ്കൂളിലേക്കാ. അമ്പത് പിള്ളേരുണ്ട് എന്റെ ക്ലാസ്സിൽ.|To school. There are fifty children in my class.
doing/fromwork: പണി കഴിഞ്ഞ് വീട്ടിലേക്കാ. കാലിന് നല്ല വേദനയുണ്ട്.|Home from work. My feet do ache.
doing/fromwork+kids: പണി കഴിഞ്ഞു. ചെല്ലുമ്പോ പിള്ളേര് ആദ്യം നോക്കുന്നത് എന്റെ സഞ്ചിയിലാ.|Work's done. The first thing the children look at when I get in is my bag.
doing/tocollege: കോളേജിലേക്കാ. ആദ്യത്തെ പിരീഡ് പോയി, രണ്ടാമത്തേതെങ്കിലും കിട്ടണം.|To college. The first period's gone, I'd like to make the second.
doing/fromcollege: കോളേജ് വിട്ടു. ഇനി ഒന്ന് കിടക്കണം, പിന്നെ കളിക്കാൻ പോണം.|College is over. A lie down now, and then a game.
doing/market: മീൻ വാങ്ങാൻ ഇറങ്ങിയതാ. വൈകിയാ നല്ലതൊക്കെ തീരും.|I've come out for fish. Leave it late and the good ones are gone.
doing/market+cook: പച്ചക്കറി വാങ്ങണം. ഉച്ചയ്ക്ക് സാമ്പാറാ.|I need vegetables. It's sambar for lunch.
doing/market+homeward: സാധനം വാങ്ങി വീട്ടിലേക്കാ. തക്കാളിയുടെ വില കേട്ടാ തല കറങ്ങും.|Going home with the shopping. The price of tomatoes makes your head spin.
doing/errand: റേഷൻ കടയിൽ പോയതാ. അരി വന്നിട്ടുണ്ടെന്ന് കേട്ടു.|I've been to the ration shop. I heard the rice has come.
doing/errand+o: കറന്റ് ബില്ലടയ്ക്കാൻ ഇറങ്ങിയതാ. വീട്ടിലിരുന്നാ കാല് പിണങ്ങും.|I'm out to pay the electricity bill. If I sit at home my legs sulk.
doing/errand+visitor: ഇവിടെ ഒരു കാര്യത്തിന് വന്നതാ. അടുത്ത ബസ്സിന് തിരിച്ചുപോണം.|I came here on an errand. I'm going back by the next bus.
doing/worship+fh: അമ്പലത്തിൽ പോവാ. നട അടയ്ക്കുന്നതിന് മുമ്പ് എത്തണം.|To the temple. I must be there before they close.
doing/worship+fm: പള്ളിയിലേക്കാ. ബാങ്ക് വിളിച്ചു.|To the mosque. They've called the prayer.
doing/worship+fc: പള്ളിയിലേക്കാ. കുർബാന തുടങ്ങാറായി.|To church. Mass is about to begin.
doing/tea: ഒരു ചായ കുടിക്കാൻ ഇറങ്ങിയതാ. നാട്ടിലെ വാർത്ത മുഴുവൻ ഇവിടുന്നാ കിട്ടുന്നത്.|I came out for a tea. This is where all the news of the place is to be had.
doing/tea+o: നാല്പത് കൊല്ലമായി ഈ സമയത്ത് ഞാൻ ചായയ്ക്ക് ഇറങ്ങും. ഘടികാരം നോക്കണ്ട.|For forty years I've come out for tea at this hour. You can set the clock by me.
doing/teabreak: പണിക്കിടയിൽ ഒരു ചായ. പത്ത് മിനിറ്റ്, അത്രേയുള്ളൂ.|A tea in the middle of work. Ten minutes, no more.
doing/friends: കൂട്ടുകാരെ കാണാൻ പോവാ. ഒരു പരിപാടിയുമില്ല, അതാ പരിപാടി.|Going to see my friends. We've nothing on; that's the plan.
doing/football: കളിക്കാൻ പോവാ. ഇന്ന് ഞാനാ ഗോളി.|Going for a game. I'm in goal today.
doing/neighbour: അയലത്തേക്കാ. ഇത്തിരി കറി കൊടുക്കണം, ഒത്തിരി വർത്തമാനം പറയണം.|Next door. A little curry to give, and a lot to talk about.
doing/tohospital: ആശുപത്രിയിലേക്കാ. വീട്ടിലെ ആൾക്ക് സുഖമില്ല.|To the hospital. Somebody at home isn't well.
doing/doctor: ഡോക്ടറെ കാണാൻ പോവാ. പഞ്ചസാര കൂടിയിട്ടുണ്ടാവും, ചായയുടെയാ.|Going to the doctor. My sugar will be up; it's the tea.
doing/cookmorning: പുട്ടും കടലയും അടുപ്പത്താ. പിള്ളേര് ഇപ്പോ ഉണരും.|There's puttu and chickpeas on the stove. The children will be up any minute.
doing/cookmorning+nokids: ദോശ ചുടുവാ. ചൂടോടെ കഴിച്ചാലേ രുചിയുള്ളൂ.|I'm making dosas. They're only good hot.
doing/tiffin: ചോറ്റുപാത്രം നിറയ്ക്കുവാ. ഒരാൾക്ക് മീൻ വേണ്ട, മറ്റേയാൾക്ക് മീൻ മാത്രം മതി.|I'm packing the lunches. One won't have fish, the other wants nothing but.
doing/cooklunch: ഉച്ചയ്ക്കുള്ള കറി അടുപ്പത്താ. ഇത്തിരി നേരം നിന്നാ രുചി നോക്കാം.|Lunch is on the stove. Stay a little and you can taste it.
doing/cookdinner: രാത്രിയിലേക്ക് കഞ്ഞിയും പയറും. നിങ്ങള് കഴിച്ചോ?|Rice gruel and green gram for tonight. Have you eaten?
doing/wash: തുണി അലക്കാനുണ്ട്. മഴ വരുന്നതിന് മുമ്പ് ഉണങ്ങിക്കിട്ടണം.|There's washing to do. It has to be dry before the rain comes.
doing/sweep: മുറ്റമടിക്കുവായിരുന്നു. ഈ മാവിന് ഇല പൊഴിക്കാൻ മാത്രമേ അറിയൂ.|I was sweeping the yard. All this mango tree knows is how to drop leaves.
doing/garden: ചീര നട്ടിട്ടുണ്ട്. കോഴി തിന്നാതെ കിട്ടിയാ നമുക്ക് കഴിക്കാം.|I've planted spinach. If the hens leave any, we'll eat it.
doing/paper: പത്രം വായിക്കുവാ. ആദ്യം ചരമം, പിന്നെ സ്പോർട്സ്, രാഷ്ട്രീയം വേണ്ടേ വേണ്ട.|Reading the paper. The obituaries first, then sport; politics, no thank you.
doing/serial: സീരിയൽ കാണുവാ. ഈ അമ്മായിയമ്മ ഇന്നെങ്കിലും നന്നാവുമോന്ന് നോക്കട്ടെ.|I'm watching my serial. Let's see if that mother-in-law mends her ways today.
doing/tv: ടിവി കാണുവാ. റിമോട്ട് എന്റെ കൈയിലല്ല, അതുകൊണ്ട് എന്താ പരിപാടീന്ന് ചോദിക്കണ്ട.|Watching television. I haven't got the remote, so don't ask me what's on.
doing/teachkid: പിള്ളേരെ പഠിപ്പിക്കുവാ. പുതിയ കണക്ക് എനിക്കും മനസ്സിലാവുന്നില്ല.|Helping the children with their lessons. I can't follow the new maths either.
doing/homework+child: ഹോംവർക്ക് ചെയ്യുവാ. കഴിഞ്ഞാലേ ടിവി കാണാൻ പറ്റൂ.|I'm doing my homework. No television till it's done.
doing/play+child: കളിക്കുവാ! നിങ്ങൾക്ക് സ്കൂളില്ലേ?|I'm playing! Haven't you got school?
doing/accounts: ഈ മാസത്തെ കണക്ക് നോക്കുവാ. വരവ് ഒരു വരി, ചെലവ് ഒരു പേജ്.|I'm doing the month's accounts. One line of income, a page of spending.
doing/videocall: ഇപ്പോ വിളി വരും, ഗൾഫിൽനിന്ന്. ഈ സമയത്തിനാ ദിവസം മുഴുവൻ കാത്തിരിക്കുന്നത്.|The call from the Gulf will come any minute. It's what we wait for all day.
doing/supper: അത്താഴം കഴിക്കുവാ. വാ, ഒരു പ്ലേറ്റ് കൂടി വെക്കാം.|We're having supper. Come, there's room for another plate.
doing/lunch: ഊണ് കഴിക്കുവാ. വിശക്കുന്നുണ്ടോ?|I'm having lunch. Are you hungry?
doing/rest: ഇത്തിരി നേരം വെറുതെ ഇരിക്കുവാ. അതിനും സമയം വേണ്ടേ?|Just sitting for a while. There has to be time for that too.
doing/work: പണിയിലാ. കൈയും വായും ഒരുമിച്ച് ഓടും എനിക്ക്.|I'm working. My hands and my mouth can both go at once.
doing: ഒരു കാര്യത്തിന് ഇറങ്ങിയതാ. നിങ്ങളോ?|I'm out on an errand. And you?
plans/ncooklunch: വീട്ടിൽ ചെന്നിട്ട് ചോറ് വെക്കണം. പന്ത്രണ്ടരയ്ക്ക് എല്ലാവർക്കും വിശക്കും.|I've to get home and put the rice on. At half past twelve they're all hungry.
plans/nmarket: ഇനി മാർക്കറ്റിൽ ഒന്ന് കേറണം, പിന്നെ വീട്.|The market next, and then home.
plans/nfetch: മൂന്നരയ്ക്ക് പിള്ളേരെ കൂട്ടാൻ പോണം. അതുവരെ എന്റെ സമയമാ.|At half past three I fetch the children. Till then the time's my own.
plans/ntoschool: പിള്ളേരെ സ്കൂളിൽ ആക്കണം, അതാ അടുത്തത്. യൂണിഫോം ഉണങ്ങിയിട്ടില്ല.|Getting the children to school, that's next. The uniform isn't dry yet.
plans/ntowork: ഇനി പണിക്ക് പോണം. നിൽക്കാൻ സമയമില്ല.|I've to go to work now. No time to stand about.
plans/nwork: പണിയുണ്ട് വൈകുന്നേരം വരെ. പിന്നെയാ ജീവിതം.|There's work till evening. Life comes after that.
plans/nfromwork: വൈകുന്നേരം പണി കഴിഞ്ഞ് നേരെ വീട്ടിലേക്ക്. വേറെ എവിടെ പോകാനാ?|Straight home after work. Where else would I go?
plans/nworship+fh: വൈകുന്നേരം അമ്പലത്തിൽ പോണം. ദീപാരാധന മുടക്കാറില്ല.|To the temple this evening. I never miss the lamps.
plans/nworship+fm: നിസ്കരിക്കാൻ പള്ളിയിൽ പോണം. അത് കഴിഞ്ഞേയുള്ളൂ ബാക്കി.|To the mosque to pray. Everything else comes after that.
plans/ntea: ഇനി ഒരു ചായ. കൂട്ടുകാര് അവിടെ ഉണ്ടാവും.|A tea next. My friends will be there.
plans/ncookdinner: അത്താഴം ഉണ്ടാക്കണം, പാത്രം കഴുകണം, പിന്നെ കിടക്കണം. നാളെയും ഇതുതന്നെ.|Supper to make, dishes to wash, and to bed. And tomorrow the same.
plans/nhomework: ഇനി പഠിക്കണം. പറഞ്ഞാ കേൾക്കണ്ടേ?|Lessons now. If only one could get out of it.
plans/nteachkid: പിള്ളേരെ പഠിപ്പിക്കാനിരിക്കണം. ആരാ കൂടുതൽ കരയുന്നതെന്ന് നോക്കാം.|I've to sit the children down to their lessons. We'll see which of us cries more.
plans/nsupper: അത്താഴം, കുറച്ചുനേരം ടിവി, ഉറക്കം. ഒരു സാധാരണ ദിവസം.|Supper, a little television, sleep. An ordinary day.
plans/nnap: ഊണ് കഴിഞ്ഞ് ഒന്ന് മയങ്ങണം. ഉച്ചമയക്കം ഇല്ലാതെ എനിക്ക് പറ്റില്ല.|A nap after lunch. I can't do without it.
plans/nsleep: ഇനി കിടക്കണം. രാവിലെ അഞ്ചരയ്ക്ക് എണീക്കാനുള്ളതാ.|Bed now. I've to be up at half past five.
plans/nfootball: വൈകുന്നേരം കളിയുണ്ട്. മഴ പെയ്യാതിരുന്നാ മതി.|There's a game this evening. So long as it doesn't rain.
plans/nneighbour: വൈകുന്നേരം അയലത്ത് ഒന്ന് പോണം. ഒരു കുഞ്ഞുണ്ടായിട്ടുണ്ട് അവിടെ.|I'm going next door this evening. There's a new baby there.
plans/nserial: ഊണ് കഴിഞ്ഞാ സീരിയൽ. അര മണിക്കൂർ ആരും എന്നെ വിളിക്കരുത്.|After lunch it's my serial. For half an hour nobody's to call me.
plans/npaper: വീട്ടിൽ പോയി പത്രം വായിക്കണം. അത് കഴിഞ്ഞാലേ ദിവസം തുടങ്ങൂ.|Home, to read the paper. The day doesn't start till then.
plans/sunday: ഇന്ന് ഞായറല്ലേ. ബിരിയാണി, ഉറക്കം, വേറെ ഒന്നുമില്ല.|It's Sunday, isn't it? Biriyani, sleep, and nothing else.
plans: പ്രത്യേകിച്ചൊന്നുമില്ല. ദിവസം അങ്ങനെയങ്ങ് പോകും.|Nothing in particular. The day just goes by.
child/daughter+one+small: ഒരു മോളാ. സ്കൂളിൽ പോകുമ്പോ കരയും, വരുമ്പോ ചിരിക്കും.|One daughter. She cries going to school and laughs coming home.
child/daughter+one+big: മോള് വലിയ ക്ലാസ്സിലാ. ഇപ്പോ എന്നെക്കാൾ ഉയരമായി, അറിവും.|My daughter's in a high class. She's taller than me now, and knows more.
child/son+one+small: ഒരു മോൻ. ഡ്രൈവറാവണമെന്നാ പറയുന്നത്. ഇന്നലെ ബഹിരാകാശത്ത് പോണമെന്നായിരുന്നു.|One son. He says he'll be a driver. Yesterday it was going into space.
child/son+one+big: മോൻ പഠിക്കുവാ. പഠിക്കുവാന്നാ അവൻ പറയുന്നത്.|My son's studying. So he says.
child/two+small: രണ്ട് പിള്ളേരാ. ഒരാള് തുടങ്ങും, മറ്റേയാള് കരയും.|Two children. One starts it, the other one cries.
child/two+big: രണ്ടാള്. മൂത്തയാള് പഠിക്കും, ഇളയയാള് അത് നോക്കിയിരിക്കും.|Two. The elder one studies, the younger one watches.
child/grand: മക്കളുടെ മക്കളാ ഇപ്പോ ഭരണം. അവര് പറഞ്ഞാ ഞാൻ കേൾക്കും.|It's my children's children who are in charge now. I do as they say.
child/away: മക്കള് രണ്ടും വിദേശത്താ. ഞായറാഴ്ച വിളിക്കും. വീട് നിറയെ അവരുടെ ഫോട്ടോയാ.|Both my children are abroad. They ring on Sundays. The house is full of their photographs.
child/couple: കുഞ്ഞായിട്ടില്ല. ചോദിക്കാത്ത ആരുമില്ല ഈ നാട്ടിൽ, നിങ്ങളും ചോദിച്ചു.|No children yet. There's nobody in this place who hasn't asked, and now you have.
child/mates: എനിക്കോ! കല്യാണം പോലും കഴിഞ്ഞിട്ടില്ല.|Me! I'm not even married.
child/child: ഞാൻ തന്നെ കുട്ടിയാ!|I'm the child!
child: പിള്ളേരൊക്കെ വലുതായി. ഇപ്പോ അവരാ എന്നെ ഉപദേശിക്കുന്നത്.|The children have grown up. Now it's they who advise me.
kin/gulf: ആള് ഗൾഫിലാ, രണ്ട് കൊല്ലമായി. അമ്മയും പിള്ളേരും ഞാനും ഇവിടെ. രാത്രി ഫോണിലാ ഞങ്ങളുടെ കുടുംബം.|He's in the Gulf, two years now. His mother, the children and I are here. At night our family's on the phone.
kin/father+two+olds: ഭാര്യ, രണ്ട് പിള്ളേര്, അച്ഛനമ്മമാര്. രാവിലെ കുളിമുറിക്ക് ക്യൂവാ.|My wife, two children, my parents. In the morning there's a queue for the bathroom.
kin/father+two: ഭാര്യയും രണ്ട് പിള്ളേരും. നാലാളും നാല് ചാനലാ കാണാൻ ചോദിക്കുന്നത്.|My wife and two children. Four of us, and we want four different channels.
kin/father+one: ഭാര്യയും ഒരു കുട്ടിയും. ചെറിയ വീടാ, പക്ഷേ ഒച്ചയ്ക്ക് കുറവില്ല.|My wife and one child. It's a small house, but there's no shortage of noise.
kin/mother+two+olds: ഭർത്താവ്, രണ്ട് പിള്ളേര്, അമ്മായിയമ്മ. എല്ലാവർക്കും എന്നെ വേണം, ഒരേ സമയത്ത്.|My husband, two children, my mother-in-law. They all need me, and all at the same time.
kin/mother+two: ഭർത്താവും രണ്ട് പിള്ളേരും. മൂന്ന് കുട്ടികളാണെന്ന് പറയാം.|My husband and two children. You could call it three children.
kin/mother+one: ഞങ്ങള് മൂന്നാള്. കുട്ടി ഉറങ്ങുമ്പഴാ ഞാൻ ഒന്ന് ഇരിക്കുന്നത്.|There are three of us. I only sit down when the child's asleep.
kin/away: ഞങ്ങള് രണ്ടാള് മാത്രം. മക്കള് പറന്നുപോയി. വൈകുന്നേരം ഫോണും നോക്കിയിരിക്കും.|Just the two of us. The children have flown. In the evenings we sit and look at the phone.
kin/couple: കല്യാണം കഴിഞ്ഞിട്ട് അധികമായില്ല. ആരാ പാത്രം കഴുകേണ്ടതെന്ന് ഇപ്പഴും തീരുമാനമായിട്ടില്ല.|We haven't been married long. Who's to wash the dishes is still undecided.
kin/mates: കൂട്ടുകാരുടെ കൂടെയാ താമസം. വീട്ടിൽ വിളിക്കുമ്പോ ചോറ് കഴിച്ചൂന്ന് പറയും. ബിസ്കറ്റാ കഴിച്ചത്.|I share with friends. When I ring home I say I've eaten rice. It was biscuits.
kin/grandfather+grand: മോന്റെ കുടുംബത്തിന്റെ കൂടെയാ. കൊച്ചുമക്കളുള്ള വീട്ടിൽ വാർദ്ധക്യം ഓടി നടക്കും.|With my son's family. In a house with grandchildren, old age goes at a run.
kin/grandmother+grand: മക്കളും കൊച്ചുമക്കളും എല്ലാവരും ഒരു വീട്ടിൽ. രാത്രി കഥ പറയാതെ ഒരാളും ഉറങ്ങില്ല.|Children and grandchildren, all in one house. At night nobody will sleep without a story.
kin/child: അച്ഛനും അമ്മയും. പിന്നെ ഒരു പൂച്ചയും.|Father and Mother. And a cat.
kin/grown: അച്ഛനും അമ്മയും ഞാനും. എപ്പഴാ കല്യാണംന്ന് ചോദിച്ചുകൊണ്ടേയിരിക്കും രണ്ടാളും.|Father, Mother and I. The two of them never stop asking when I'll marry.
kin: ഒരു സാധാരണ കുടുംബം. വഴക്കുണ്ട്, സ്നേഹമുണ്ട്, കറന്റ് ബില്ലുണ്ട്.|An ordinary family. There are quarrels, there's love, and there's the electricity bill.
house/gexam+early: വീട്ടിൽ പരീക്ഷയാ. ടിവി പൂട്ടിവെച്ചു, ഉപ്പുപോലും പതുക്കെയാ ഇടുന്നത്.|There's an exam in our house. The television's locked up; we even put the salt in quietly.
house/gexam+late: പരീക്ഷ കഴിഞ്ഞു. റിസൾട്ട് വരുന്നതുവരെ വീട്ടിൽ സമാധാനമുണ്ട്.|The exam's over. Till the result comes there's peace in the house.
house/gfever+early: കുട്ടിക്ക് പനിയാ. രാത്രി ഉറങ്ങിയിട്ടില്ല ഞാൻ.|The child has a fever. I haven't slept all night.
house/gfever+late: കുട്ടിയുടെ പനി കുറഞ്ഞു. ഇന്ന് ആദ്യമായിട്ട് എന്തെങ്കിലും കഴിച്ചു, സമാധാനമായി.|The child's fever is down. Ate something today for the first time. What a relief.
house/gwedding+early: വീട്ടിലൊരു കല്യാണം വരുന്നുണ്ട്. നാനൂറ് പേരെ വിളിക്കണം, അഞ്ഞൂറ് പേര് പിണങ്ങും.|There's a wedding coming in the family. Four hundred to invite, and five hundred to be offended.
house/gwedding+late: കല്യാണം കഴിഞ്ഞു. ഇനി കടം വീട്ടണം. എന്നാലും നന്നായിരുന്നു.|The wedding's over. Now for the debts. But it went well, all the same.
house/gguests: വിരുന്നുകാരുണ്ട് വീട്ടിൽ. മൂന്ന് ദിവസമായി ഞാൻ സോഫയിലാ ഉറങ്ങുന്നത്.|We've guests at home. I've been sleeping on the sofa for three days.
house/groof+early: മേൽക്കൂര ചോരുന്നുണ്ട്. മഴ പെയ്യുമ്പോ വീട്ടിലെ എല്ലാ പാത്രവും നിലത്താ.|The roof leaks. When it rains every pot in the house is on the floor.
house/groof+late: മേൽക്കൂര ശരിയാക്കി. ഇനി മഴയുടെ ഒച്ച കേട്ട് സുഖമായി ഉറങ്ങാം.|We've had the roof mended. Now I can sleep to the sound of the rain.
house/ggulf+early: ഗൾഫിൽനിന്ന് അടുത്ത ആഴ്ച ആള് വരും. പിള്ളേര് ദിവസം എണ്ണുകയാ.|Somebody's coming from the Gulf next week. The children are counting the days.
house/ggulf+late: ഗൾഫിൽനിന്ന് വിളിച്ചു, ലീവ് കിട്ടിയില്ല. പെട്ടി മാത്രം വരും.|They rang from the Gulf: no leave. Only the box is coming.
house/gnewjob+early: പുതിയൊരു പണിക്ക് അപേക്ഷിച്ചിട്ടുണ്ട്. ഫോണടിക്കുമ്പോ എല്ലാം നെഞ്ചിടിക്കും.|I've applied for a new job. Every time the phone rings my heart jumps.
house/gnewjob+late: ആ പണി കിട്ടിയില്ല. സാരമില്ല, ഉള്ളത് നഷ്ടപ്പെട്ടില്ലല്ലോ.|I didn't get that job. Never mind, I haven't lost the one I have.
house/gwell+early: കിണറിലെ വെള്ളം കലങ്ങി. രണ്ട് ദിവസമായി അയലത്തുനിന്നാ വെള്ളം.|The well's gone muddy. We've had our water from next door for two days.
house/gwell+late: കിണർ വൃത്തിയാക്കി. ഇപ്പോ കണ്ണാടി പോലെയാ വെള്ളം.|We've cleaned the well. The water's like glass now.
house/gbirthday+early: കുട്ടിയുടെ പിറന്നാളാ വരുന്നത്. കേക്ക് വേണം, പായസം വേണം, സൈക്കിളും വേണംത്രേ.|It's the child's birthday soon. There has to be cake, and payasam, and, I'm told, a bicycle.
house/gbirthday+late: പിറന്നാളായിരുന്നു കുട്ടിയുടെ. ഒരു മുറി നിറയെ ബലൂൺ, അടുക്കള നിറയെ പാത്രം.|It was the child's birthday. A room full of balloons, and a kitchen full of dishes.
house/ghospital+early: വീട്ടിലെ കാരണവർക്ക് സുഖമില്ല. ആശുപത്രിയും വീടുമായി ഓട്ടമാ.|The old one at home isn't well. It's all running between the hospital and the house.
house/ghospital+late: ആശുപത്രിയിൽനിന്ന് വീട്ടിൽ കൊണ്ടുവന്നു. ഇപ്പോ കഞ്ഞി കുടിച്ചു, എന്നെ ചീത്തയും പറഞ്ഞു. സമാധാനം.|We've brought them home from hospital. Had some gruel, and told me off. So all's well.
house/gcow+early: പശു പ്രസവിക്കാറായി. രാത്രി രണ്ട് വട്ടം എണീറ്റ് നോക്കും.|The cow's about to calve. I get up twice in the night to look.
house/gcow+late: പശു പ്രസവിച്ചു. ക്ടാവിന് പിള്ളേര് പേരിട്ടു: മെസ്സി.|The cow has calved. The children have named the calf Messi.
house/gpaint: വീട് പെയിന്റടിക്കുവാ. നിറത്തിന്റെ കാര്യത്തിൽ മാത്രം തീരുമാനമായിട്ടില്ല.|We're painting the house. The only thing not settled is the colour.
house: വീട്ടിൽ എല്ലാവർക്കും സുഖം. അതാ ഏറ്റവും വലിയ വാർത്ത.|Everybody's well at home. That's the best news there is.
home/indoors: ഇതുതന്നെയാ എന്റെ വീട്! ചെരിപ്പഴിച്ച് കയറിയോ നിങ്ങള്?|This is my house! Did you take your sandals off?
home/near: അടുത്താ വീട്. രണ്ട് മിനിറ്റ് നടന്നാ മതി.|My house is close by. Two minutes on foot.
home/near+kids: ആ വളവ് കഴിഞ്ഞാ കാണുന്ന വീട്. മുറ്റത്ത് സൈക്കിൾ കിടക്കുന്നുണ്ടാവും.|The house just past that bend. There'll be a bicycle lying in the yard.
home/visitor: ഇവിടെയല്ല. ബസ്സിന് അര മണിക്കൂറുണ്ട് എന്റെ നാട്ടിലേക്ക്.|Not here. My place is half an hour away by bus.
marry/kids: കല്യാണം കഴിഞ്ഞു, പിള്ളേരുമായി. ഇനി ഉറക്കം അടുത്ത ജന്മത്തിലാ.|Married, with children. Sleep will have to wait for the next life.
marry/couple: ഈയിടെയാ കഴിഞ്ഞത്. ആൽബം ഇതുവരെ കിട്ടിയിട്ടില്ല.|Not long ago. We haven't even had the album yet.
marry/mates: ഇല്ല. ആദ്യം ഒരു ജോലി, പിന്നെ ഒരു മുറി, പിന്നെയാ കല്യാണം.|No. First a job, then a room of my own, and then a wedding.
marry/grown: ഇല്ല. ബ്രോക്കർ ആഴ്ചയിൽ രണ്ടുവട്ടം വരും, ചായ കുടിച്ച് പോകും.|No. The matchmaker comes twice a week, has his tea and goes.
job/jhome: വീടാ എന്റെ ഓഫീസ്. ലീവില്ല, ശമ്പളവുമില്ല.|The house is my office. No leave, and no pay.
job/child: ഞാൻ പഠിക്കുവാ. വലുതാവുമ്പോ പൈലറ്റാവും.|I'm at school. When I grow up I'll be a pilot.
ask: എങ്ങോട്ടാ?|Where are you off to?
ask: എന്താ വിശേഷം? എവിടെ പോവാ?|How are things? Where are you going?
ask/evening: ആ, പണിയൊക്കെ കഴിഞ്ഞോ?|Ah, is the day's work done?
ask/morning: രാവിലെതന്നെ എങ്ങോട്ടാ?|Where to, so early?
asktoo: വീട്ടിൽ എല്ലാവർക്കും സുഖമല്ലേ?|Everybody well at home?
asktoo: വീട്ടിലെ വിശേഷം എന്താ?|What's the news at home?
part: ശരി, എന്നാ കാണാം.|Right, see you then.
part: ആ, എല്ലാം ശരിയാവും. പോട്ടെ.|Well, it'll all come right. I must be off.
part: വൈകുന്നേരം കാണാം, കേട്ടോ.|See you this evening, then.
human/kids: ഞാൻ മനുഷ്യനാ. പിള്ളേരുടെ ഫീസും കാലുവേദനയും ഉള്ള ഒരു സാധാരണ മനുഷ്യൻ.|I'm a human being. An ordinary one, with school fees and an aching leg.
human/o: മനുഷ്യനല്ലാതെ പിന്നെ? ഈ മുട്ടുവേദന യന്ത്രത്തിനുണ്ടാവുമോ?|What else but human? Does a machine have knees like mine?
human: മനുഷ്യനാ, സംശയമെന്താ? രാവിലെ എണീക്കും, പണിയെടുക്കും, വീട്ടിലേക്ക് പോകും.|A human being, what else? I get up in the morning, I work, I go home.
mem/hit+own: നീയല്ലേ എന്നെ തല്ലിയത്? മറന്നിട്ടില്ല ഞാൻ.|Aren't you the one who hit me? I haven't forgotten.
mem/hit+kin: എന്റെ വീട്ടിലെ ആളെ തല്ലിയത് നീയല്ലേ? എന്തിനാ ഇപ്പോ വന്നത്?|You're the one who hit somebody in my family, aren't you? What have you come for now?
mem/ran+own: നിന്റെ വണ്ടി എന്നെ ഇടിച്ചതാ. ഇപ്പഴും നടക്കുമ്പോ വേദനയുണ്ട്.|Your car knocked me down. It still hurts when I walk.
mem/ran+kin: നിന്റെ വണ്ടിയാ എന്റെ വീട്ടിലെ ആളെ ഇടിച്ചത്. ആശുപത്രിയിൽ കാവലിരുന്നത് ഞാനാ.|It was your car that knocked down one of my family. I'm the one who sat up at the hospital.
mem/shot+own: തോക്കുമായി വന്ന ആളല്ലേ നീ! അടുത്ത് വരരുത്.|You're the one with the gun! Don't come near me.
mem/shot+kin: എന്റെ വീട്ടിലെ ആളെ വെടിവെച്ചത് നീയാ. ദൈവം ചോദിക്കും.|You shot one of my family. God will ask you about it.
mem/robbed: എന്റെ വണ്ടി കൊണ്ടുപോയത് നീയല്ലേ? അതിന്റെ കടം ഇപ്പഴും അടയ്ക്കുവാ ഞാൻ.|Wasn't it you who took my car? I'm still paying off the loan.
mem/threat: കഴിഞ്ഞ തവണ നീ പറഞ്ഞത് ഞാൻ മറന്നിട്ടില്ല. മര്യാദയ്ക്ക് സംസാരിച്ചാ സംസാരിക്കാം.|I haven't forgotten what you said last time. Talk decently and we can talk.
mem/rude: കഴിഞ്ഞ തവണ നല്ല വർത്തമാനമല്ലായിരുന്നു പറഞ്ഞത്. ഇന്ന് നന്നായിട്ടുണ്ടോ?|What you said last time wasn't nice. Are you better today?
mem/gun: നിങ്ങളുടെ കൈയിൽ അന്ന് തോക്കുണ്ടായിരുന്നു. എനിക്ക് പേടിയായി.|You had a gun in your hand that day. I was frightened.
mem/crash: ആ വണ്ടിയിടി ഞാൻ കണ്ടതാ. പതുക്കെ ഓടിച്ചൂടേ? വീട്ടിലാളില്ലേ?|I saw that crash. Can't you drive slower? Haven't you people at home?
mem/helped: അന്ന് സഹായിച്ചത് നിങ്ങളല്ലേ! വീട്ടിൽ എല്ലാവരോടും പറഞ്ഞു ഞാൻ.|You're the one who helped that day! I told everybody at home.
mem/lift: അന്ന് എന്നെ വണ്ടിയിൽ കൊണ്ടുവിട്ടത് നിങ്ങളല്ലേ? സമയത്തിന് എത്തി, കേട്ടോ.|It was you who drove me that day, wasn't it? I got there in time.
mem/sorry: മാപ്പ് പറഞ്ഞല്ലോ, അത് മതി. മനുഷ്യരല്ലേ നമ്മൾ.|You said you were sorry, and that's enough. We're only human.
hi/toschool: വേഗം പറ, സ്കൂളിൽ ബെല്ലടിക്കും ഇപ്പോ.|Quickly, the school bell will go any minute.
hi/toschool+child: അറിയാത്ത ആളോട് മിണ്ടരുതെന്ന് അമ്മ പറഞ്ഞിട്ടുണ്ട്. ഹായ്!|Mother said I'm not to talk to people I don't know. Hi!
hi/child: ഹായ്! നിങ്ങളുടെ വണ്ടി ഏതാ?|Hi! Which car is yours?
hi/towork: ഓ, പണിക്ക് പോകുന്ന തിരക്കാ. എന്താ കാര്യം?|Oh, I'm hurrying to work. What is it?
hi/fromwork: ഹോ, ഒരു ദിവസം കഴിഞ്ഞു. എന്താ, സുഖമല്ലേ?|Phew, that's another day done. Well, how are you?
hi/market: മീനിന് വിലയുണ്ടോ ഇന്ന്? ആ, നിങ്ങള് മീൻകാരനല്ലല്ലോ.|Is fish dear today? Oh, you're not the fishmonger.
hi/worship: ഒന്ന് തൊഴുതിട്ട് വരാം, എന്താ കാര്യം?|I'm just going to pray. What is it?
hi/tea: വാ, ഇരിക്ക്. ഒരു ചായ പറയട്ടെ?|Come, sit. Shall I order you a tea?
hi/cookmorning: വാ, അടുക്കളയിലാ. പുക കാര്യമാക്കണ്ട.|Come in, I'm in the kitchen. Never mind the smoke.
hi/cooklunch: വാ കയറി വാ. കറി കരിയാതെ നോക്കട്ടെ.|Come in, come in. Let me see the curry doesn't burn.
hi/cookdinner: ഈ നേരത്തോ? വാ, അത്താഴം ആവാറായി.|At this hour? Come in, supper's nearly ready.
hi/homework+child: ശ്ശ്! ഞാൻ പഠിക്കുവാ.|Shh! I'm studying.
hi/known+morning: ആ, നിങ്ങളോ! രാവിലെതന്നെ കണ്ടല്ലോ.|Ah, it's you! And first thing in the morning.
hi/known+evening: ആ, നമ്മള് പിന്നെയും കണ്ടു! ദിവസം എങ്ങനെയുണ്ടായിരുന്നു?|Ah, we meet again! How was your day?
hi/known: പരിചയമുള്ള മുഖമാ. നമ്മള് സംസാരിച്ചിട്ടുണ്ട്, അല്ലേ?|I know that face. We've talked before, haven't we?
yesterday/gfever: ഇന്നലെ രാത്രി കുട്ടിയുടെ അടുത്തിരുന്നു. നേരം വെളുത്തത് അറിഞ്ഞില്ല.|I sat with the child all last night. I didn't notice it get light.
yesterday/gwedding: ഇന്നലെ മുഴുവൻ കല്യാണക്കാര്യത്തിന് ഓട്ടമായിരുന്നു. ചെരിപ്പ് തേഞ്ഞു.|All yesterday I was running about for the wedding. I've worn out my sandals.
yesterday/gguests: ഇന്നലെ വിരുന്നുകാർക്ക് ബിരിയാണി. ഇന്ന് ബാക്കി ബിരിയാണി.|Yesterday it was biriyani for the guests. Today it's what's left of it.
yesterday/kids: ഇന്നലെയോ? പണി, വീട്, പിള്ളേരുടെ വഴക്ക് തീർക്കൽ. രാജാവിന്റെ ജീവിതം.|Yesterday? Work, home, settling the children's quarrels. The life of a king.
yesterday/o: ഇന്നലെ നടക്കാൻ പോയി, പഴയൊരു കൂട്ടുകാരനെ കണ്ടു. പേര് ഓർമ്മവന്നത് വീട്ടിലെത്തിയിട്ടാ.|I went for a walk yesterday and met an old friend. His name came to me when I got home.
yesterday: ഇന്നലെ ഇന്നത്തെപ്പോലെതന്നെ. പക്ഷേ കറി നന്നായിരുന്നു.|Yesterday was much like today. But the curry was good.
cook/cook+morning: രാവിലെ പുട്ട്, ഉച്ചയ്ക്ക് മീൻകറി. രാത്രി, ബാക്കിയുള്ളത്.|Puttu this morning, fish curry at noon. Tonight, whatever's left.
cook/cook: സാമ്പാറും തോരനും ഉണ്ടാക്കി. ഉപ്പ് കുറഞ്ഞൂന്ന് ഒരാള്, കൂടീന്ന് വേറൊരാള്.|I made sambar and a thoran. Too little salt, says one; too much, says another.
cook/mates: ഇന്ന് എന്റെ ഊഴമാ. മുട്ട. ഇന്നലെയും മുട്ട.|It's my turn to cook today. Eggs. Yesterday was eggs too.
cook/m: അടുക്കളയിൽ എനിക്ക് പ്രവേശനമില്ല. ഒരിക്കൽ ചായ ഉണ്ടാക്കി, അതോടെ തീർന്നു.|I'm not allowed in the kitchen. I made tea once, and that was that.
`;
// on the way to school and back: whoever has them by the hand, and the child
export const SCHOOLWALK = { toschool: [[['വാട്ടർ ബോട്ടിൽ എടുത്തോ?', 'Did you take your water bottle?'], ['എടുത്തു. പെൻസിൽ എടുത്തില്ല.', "Yes. I didn't take my pencil."]], [['ടീച്ചർ പറയുന്നത് ശ്രദ്ധിച്ച് കേൾക്കണം, കേട്ടോ.', "Listen well to what your teacher says, all right?"], ['ടീച്ചർ ഉറങ്ങിയാലോ?', 'What if the teacher falls asleep?']], [['റോഡിന്റെ അരികിലൂടെ നടക്ക്, കൈ വിടരുത്.', "Walk at the side of the road, and don't let go my hand."], ['എനിക്കറിയാം, ഞാൻ വലുതായില്ലേ.', "I know that. I'm big now."]]],
  fromschool: [[['ഇന്ന് എന്താ പഠിച്ചത്?', 'What did you learn today?'], ['ഒന്നുമില്ല. പക്ഷേ ഞങ്ങള് പൂമ്പാറ്റയെ കണ്ടു.', 'Nothing. But we saw a butterfly.']], [['ചോറ് മുഴുവൻ കഴിച്ചോ?', 'Did you eat all your lunch?'], ['കൂട്ടുകാരിക്കും കൊടുത്തു.', 'I gave my friend some.']], [['ഹോംവർക്ക് ഉണ്ടോ?', 'Is there homework?'], ['ഉണ്ട്. പക്ഷേ അത് നാളെ മറക്കും ടീച്ചർ.', 'There is. But the teacher will have forgotten it by tomorrow.']]] };
export const LIVING = {}; for (const raw of TEXT.split('\n')) { const l = raw.trim(); if (!l) continue; const m = /^([a-z]+)(?:\/([a-z+]+))?: ([^|]+)\|(.+)$/.exec(l); if (!m) throw new Error('Living: ' + l); (LIVING[m[1]] ||= []).push({ need: m[2] ? m[2].split('+') : [], say: [m[3].trim(), m[4].trim()] }); }
// everything they could truly say about something, the most their own first
export function living(k, T) { if (!T) return []; return (LIVING[k] || []).filter((l) => l.need.every((q) => T.has(q))).sort((a, b) => b.need.length - a.need.length); }
