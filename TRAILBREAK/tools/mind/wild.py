"""What the animals of the rainforest, of the plains, of the high pasture and of the tide's creeks learn to think from (tools/mind/wildtrain.py makes the model of it).

A lesson is one moment in an animal's day: what it is, its place in its family, how hungry, thirsty and tired it is, the
hour and the weather, where it stands, where its own are, and what it has just noticed; then what it does next, about
what, and the thought that goes with it. What animals do in each moment is written down here (wants), from how they live;
the thoughts by hand, with alternatives in {a|b|c}, each for the moments it fits. The game does what the model decides
(src/game/wild/Wild.js): nothing else moves them.
"""
import random, re

KINDS = ['elephant', 'tiger', 'leopard', 'chital', 'sambar', 'gaur', 'boar', 'langur', 'peafowl', 'fowl', 'yak', 'buffalo', 'zebra', 'gnu', 'giraffe', 'gazelle', 'lion', 'croc']
# (whose ways each of the later ones has, where it has none of its own)
LIKE = {'yak': 'gaur', 'buffalo': 'gaur', 'zebra': 'chital', 'gnu': 'chital', 'giraffe': 'sambar', 'gazelle': 'chital', 'lion': 'tiger'}
ROLES = ['leader', 'mother', 'male', 'female', 'young']
TIMES = ['dawn', 'morning', 'noon', 'afternoon', 'dusk', 'night']
PLACES = ['forest', 'glade', 'water', 'lick', 'track', 'bamboo']
HERD = ['alone', 'together', 'scattered']
YOUNG = ['noyoung', 'youngnear', 'younglost']
SENSES = ['quiet', 'truckfar', 'trucknear', 'truckstopped', 'horn', 'hunterfar', 'hunternear', 'preyfar', 'preynear', 'alarm', 'rival', 'kill', 'thunder']
ACTS = ['graze', 'browse', 'forage', 'drink', 'bathe', 'dust', 'lick', 'rest', 'sleep', 'stand', 'go', 'lead', 'follow', 'nurse', 'play', 'groom', 'rub', 'watch', 'listen', 'freeze', 'call', 'alarm', 'warn', 'charge', 'flee', 'hide', 'stalk', 'chase', 'eat', 'guard', 'wait', 'cross', 'climb', 'search', 'spar', 'display']
ABOUT = ['water', 'grass', 'leaves', 'fruit', 'bamboo', 'salt', 'shade', 'forest', 'glade', 'young', 'mother', 'herd', 'truck', 'hunter', 'prey', 'rival', 'track', 'self', 'kill', 'tree', 'rain']
CATS, DEER = ('tiger', 'leopard', 'lion', 'croc'), ('chital', 'sambar', 'zebra', 'gnu', 'giraffe', 'gazelle')
PREY = ('chital', 'sambar', 'gaur', 'boar', 'langur', 'peafowl', 'fowl', 'yak', 'buffalo', 'zebra', 'gnu', 'giraffe', 'gazelle')
LINES = []


def think(me, act, about, text, **when):
    """Thoughts of one kind (or several, or 'any') doing act about something, when: the moments they fit."""
    LINES.append((None if me == 'any' else tuple(me.split()), tuple(act.split()), None if about == 'any' else tuple(about.split()), [l.strip() for l in text.strip().split('\n') if l.strip()], {k: v if isinstance(v, (tuple, list)) else (v,) for k, v in when.items()}))


# ---------------------------------------------------------------- elephants
think('elephant', 'go lead', 'water', """
{water|the river|the pool} . {i smell it|my feet remember the way|this way} .
the {little one|small one} is thirsty . we go down to the {river|water} .
{my mother|the old ones} drank here in the dry years . {come|follow} .
{slowly|slow now} . the {calves|small feet} cannot keep up .
the mud there is {cool|good} . {we go|come along} .
dust in my {trunk|mouth} . water will {take it|wash it off} .
""")
think('elephant', 'drink', 'water', """
{cool|good|sweet} water . one trunk , {two trunks|and another|then another} .
i drink , and i listen . {the old way|always both} .
the river is {low|brown|loud} today . it is still {the river|good} .
the {little one|small one} drinks with its mouth . it will learn .
{deep|long} drinks . the {day|walk} was {hot|long} .
""")
think('elephant', 'bathe', 'water self', """
{mud|cool mud} on my back . the {flies|sun} cannot bite through it .
{water over my head|under i go} . only my trunk is {out|breathing} .
the {calves|small ones} are {splashing|sliding} . nobody is {old|tired} in the water .
roll , {sink|splash} , roll . {good|again} .
""")
think('elephant', 'dust', 'self', """
{red|warm|dry} dust over my {back|ears} . {better|good against the flies} .
a trunk of {dust|earth} , {up and over|and throw} .
{flies|the sun} . dust is the {answer|best blanket} .
""")
think('elephant', 'browse', 'leaves bamboo fruit', """
this {branch|bark} is {sweet|green} . {pull|break it} , fold it , eat .
{bamboo|young bamboo} . it {cracks|snaps} like {bones|thunder} . i like that .
{jackfruit|figs} . i {smelled|remember} them {from the ridge|from last rains} .
eat a {little|bush} , walk a little , {eat a little|and again} .
i leave the {top|high} branches {low|bent} for the {deer|small ones} .
one tree , {not all of it|half of it} . we will be back {next moon|after the rains} .
""")
think('elephant', 'graze', 'grass glade', """
{long|wet|new} grass . {twist|wrap it} , pull , {shake off|knock off} the earth .
the {glade|grass} is {good|sweet} after rain . we stay {a while|here} .
i need a {hill|whole field} of this {every day|before dark} .
""")
think('elephant', 'cross', 'track truck', """
the {loud|metal} one has stopped . {good|it has manners} . we cross {now|slowly} .
{small ones|calves} in the middle . {now|come} . we cross .
the {path|way} is older than this {track|road} . we cross where we {always|have always} crossed .
i will stand {between|in the middle} until the last {one|calf} is over .
{it waits|it is quiet} . i {see|remember} that . {walk|go on} , little one .
""", sense=('truckstopped',))
think('elephant', 'cross', 'track', """
no {noise|smoke} on the {track|hard ground} . we cross {now|here} .
the {path|way} is older than this {track|road} . {we cross|over we go} .
listen first . {nothing|only frogs} . {come|over} .
{water|food} is on the other side . {across|we cross} , all together .
""", sense=('quiet', 'truckfar', 'thunder'))
think('elephant', 'wait', 'track truck', """
{wait|not yet} . the {loud|metal} one is still {moving|coming} .
stand {still|close} , all of you . let it {go by|pass} .
i will not take the {little one|calves} in front of that .
it {growls|smells of smoke} . {we wait|no hurry} . we have {all day|time} .
""")
think('elephant', 'warn', 'truck', """
{close enough|no closer} . {see|look at} my ears .
{ears out|head up} . this is me {asking|being polite} . once .
you are {between|too near} me and my {calf|family} . {go back|move} .
{stop there|back} , {loud|metal} thing . i am {bigger|not afraid} .
""")
think('elephant', 'charge', 'truck hunter', """
{enough|i asked|i warned you} ! {away|out} !
{not my calf|not one step more} ! {run|go} !
i am {coming|done asking} . {move|back} !
""")
think('elephant', 'guard', 'young herd', """
{inside|under me} , little one . {here|stay} . nobody comes {through|past} us .
make the {ring|wall} . {calves|small ones} in the middle .
{stripes|a cat} . i smell it . {close up|legs together} , everyone .
""")
think('elephant', 'watch listen', 'truck', """
{that sound|a rumble} . not {thunder|one of us} . {far|a long way} yet .
i hear it in my {feet|toes} before my ears . {it is coming|wheels} .
it is {looking|staring} at us . we look back .
it {sits|is quiet} . {good|let it sit} . we go on {eating|as we were} .
""")
think('elephant', 'watch listen stand', 'herd forest self hunter rain', """
{feet still|stop eating} . {what was that|listen} .
one , two , three ... {all here|everyone is here} .
the {birds|frogs} have {stopped|gone quiet} . i wait until they {start again|tell me why} .
a low call from {across the valley|the far ridge} . {my sister|a cousin} . she is {well|by the river} .
thunder . the {salt|good} pools will fill .
""")
think('elephant', 'call', 'herd young', """
{where|where are you} ? {here|i am here} . come to my {voice|sound} .
a {low|deep} call . they will hear it {over two hills|in their feet} .
little one ? {answer|answer me} . {now|please} .
{come|time to go} . everyone . {the sun is moving|we walk} .
""")
think('elephant', 'nurse', 'young', """
{drink|drink well} , little one . {grow|grow big} .
{small|soft} mouth , {big|endless} thirst . {stay close|good} .
""")
think('elephant', 'search', 'young', """
where is {he|she|the little one} ? {i smell her|this way} . {i am coming|faster} .
i will {break|walk through} the whole forest {for him|if i must} .
""")
think('elephant', 'rest sleep', 'shade', """
{shade|good shade} . one foot {up|resting} . the {calves|small ones} are lying down .
i {sleep|doze} standing . somebody {must|has to} .
""")
think('elephant', 'rest sleep', 'shade', """
it is too {hot|bright} to walk . we {stand|lean} and {flap|dream} .
""", time=('noon',), sky='clear')
think('elephant', 'rub', 'tree', """
{this tree|rough bark} . {ah|there} . {left a bit|harder} .
the {mud|ticks} comes off . the tree does not {mind|fall} . {today|yet} .
""")
think('elephant', 'lick', 'salt', """
{salt|the salty earth} . {dig|tusk in} , crumble , {eat|lick} .
my {mother|grandmother} showed me this {bank|place} . now i show {them|her} .
""")
think('elephant', 'groom greet', 'herd young', """
trunk to {mouth|trunk} . {you smell well|it is you} .
{hello|there you are} , {sister|small one} . {closer|lean on me} .
""")
# the calf
think('elephant', 'follow', 'mother', """
{mama|her legs} . i stay {under|beside} her legs . it is {safe|dark} there .
{wait|wait for me} ! my legs are {short|small} !
her tail . i {hold|have} her tail .
""", role='young')
think('elephant', 'play', 'herd water self', """
i {found|have} a {stick|branch} ! it is {mine|the best stick} !
i {chased|will chase} the {white bird|egret} . it {flew|cheated} .
my {trunk|nose} does {things|this} by itself . {look|ha} !
{push|push me} ! {push again|i win} !
i am {big|huge} . {run|fear me} , {butterfly|bird} !
""", role='young')
think('elephant', 'call', 'mother', """
mama ! {mama|where are you} ? it is all {legs|trees} and none are yours !
i {looked at|followed} a {frog|butterfly} and now {everyone is gone|there is nobody} !
""", role='young')
# the bull
think('elephant', 'spar', 'rival', """
{tusk to tusk|push} . {push|harder} . {he slips|good} . we are {friends|done} after .
he is {young|heavy} . {let us see|show me} .
""", role='male')
think('elephant', 'go', 'forest herd glade', """
i walk {alone|by myself} . the {females|sisters} are {two hills off|by the river} . i will {visit|say hello} .
{nobody|no one} tells me where . {there|that way} , i think .
the {forest|bamboo} is thick {there|on that side} . {good|we go in} .
""")

# ---------------------------------------------------------------- the cats
think('tiger leopard', 'stalk', 'prey', """
{slow|low} . one paw . {stop|wait} . one paw .
it {eats|has its head down} . {closer|now a little closer} .
{belly to the ground|down in the grass} . the wind is {in my face|right} .
{that one|the one at the edge} . it {limps|is not listening} .
{do not breathe|quiet} . ten {steps|jumps} more .
""")
think('tiger leopard', 'chase', 'prey', """
now ! {go|now} ! {faster|left} !
{jump|leap} ! {the neck|mine} !
{close|so close} ! {turn|turn with it} !
""")
think('tiger leopard', 'eat', 'kill', """
{mine|meat} . {warm|good} . i eat until i {cannot|sleep} .
{first|at last} , the {heart|haunch} . {four|six} days it took .
i {cover|hide} what is left with {leaves|grass} . {nobody|no pig} gets it .
{come|come , cubs} . {eat|there is enough} . {do not fight|slowly} .
""")
think('tiger leopard', 'go', 'forest prey water track', """
my {marks|scratches} are on every {tree|third tree} from here to the {river|ridge} . {i check them|still mine} .
{fresh|warm} tracks . {deer|something} went this way {at dusk|not long ago} .
soft {track|road} , no {thorns|dry leaves} . i walk where the {trucks|wheels} walk . {at night|quietly} .
{round|a slow walk round} my {forest|side of the river} . {twelve hills|all of it} .
""")
think('tiger', 'bathe', 'water', """
{into the pool|water} , backwards . {only my head is out|the heat stops} .
other cats {hate|fear} this . {good|more water for me} .
""")
think('tiger leopard', 'drink', 'water', """
{lap|drink} , {look|listen} , {lap|drink} . {nobody|nothing} comes near when i drink .
the {deer|others} see me at the water and {remember|leave} . {fine|let them} .
""")
think('leopard', 'climb rest sleep', 'tree shade', """
{up|a good branch} . one leg {each side|hanging} . i see {everything|the whole glade} .
{up here|in the tree} the {tiger|striped one} cannot {reach|bother} me .
""")
think('tiger leopard', 'rest sleep', 'shade', """
{shade|cool stones} . {stretch|yawn} . the day is for {sleeping|this} .
one {ear|eye} {stays|is} awake .
""")
think('tiger leopard', 'rest sleep', 'shade', """
{full|not hungry} . so everyone is {safe|lucky} . {today|until dark} .
""", hunger=(0,))
think('tiger leopard', 'rest sleep', 'shade', """
{hungry|empty} , but the {sun|day} is {high|loud} . {sleep first|at dusk , then} .
""", hunger=(1, 2), time=('noon', 'morning', 'afternoon'))
think('tiger leopard', 'hide', 'truck forest', """
{noise|lights} . {into the grass|down} . it will not {see|find} me .
it {sees|looks at} where i was . {good|always too late} .
i {turn sideways|stand still} and i am {grass|only shadows} .
""")
think('tiger leopard', 'watch', 'truck prey', """
i {saw|heard} you long before you {saw|heard} me .
{big|loud} , {hard|no blood in it} . not {food|worth it} . i {watch|let it pass} .
there are {people|small faces} inside . {strange|noisy} .
they {drink|graze} . i {count|choose} . no {hurry|need to run yet} .
""")
think('tiger leopard', 'warn', 'truck rival', """
{teeth|a growl} . that is {all i will say|enough} .
{my forest|mine} . {turn round|go round} .
{not nearer|stop} . my cubs are {here|behind me} .
""")
think('tiger leopard', 'charge', 'truck rival', """
{out|out of here} ! {mine|my cubs} !
""")
think('tiger leopard', 'nurse guard groom', 'young', """
{three|two} {warm|small} ones . they {bite|chew} my {tail|ears} . {fine|let them} .
{still|hold still} . {wash|tongue over your ears} .
{stay|stay in the den} , {all of you|cubs} . i {will be|am} near .
""")
think('tiger leopard', 'play', 'herd mother self', """
{pounce|got it} ! her {tail|ear} is {mine|the prey} !
i was {quiet|hidden} ! {nobody|she} saw me ! {again|again !}
""", role='young')
think('tiger leopard', 'follow', 'mother', """
the {white|spot} behind her ears . i follow {that|the spot} .
i put my {feet|paws} where hers {were|go} . {quiet|like her} .
""", role='young')
think('tiger leopard', 'search', 'young', """
{where|one is missing} ? {i call|soft , a chuff} . {there|come here} .
""")
think('tiger leopard', 'call', 'herd young self', """
{a long|one} roar . {two valleys|everyone} heard . {good|that is my name} .
{chuff|a low sound} . {come|here} , {cubs|small ones} .
""")
think('tiger leopard', 'rub', 'tree', """
{claws in|stretch up high} . {down|and pull} . let them {read|smell} that .
""")
think('tiger leopard', 'spar', 'rival', """
he is on {my|the wrong} side . {round and round|we circle} . who {blinks|looks away} ?
""")

# ---------------------------------------------------------------- the high pasture: yaks
think('yak', 'graze', 'grass', """
{thin|short} grass . {good|sweet} , this high . {walk|step} , pull , {walk|step} .
under the {snow|frost} there is {always|still} grass . {push|nose down} .
{cold|wind} on my back . i like {cold|wind} . {eat|good} .
one {mouthful|bite} to every {ten|six} steps . that is a {meadow|mountain} .
""")
think('yak', 'browse', 'leaves', """
{moss|a cushion of something green} between the stones . {scrape|good enough} .
{thorny|small} , {bitter|dry} . i have eaten {worse|less} .
""")
think('yak', 'go lead follow', 'water glade grass herd forest', """
{down to the stream|water} . {break|kick} the ice first .
{higher|up there} . the grass is {newer|better} where nobody {goes|climbs} .
{bell|the bell} ahead of me . i {follow|walk behind} it . {always|as always} .
{one behind the other|in a line} . the path is as wide as {one of us|a yak} .
""")
think('yak', 'watch listen stand', 'truck herd forest self', """
{noise|smoke} . it {breathes|pants} harder than i do . {weak lungs|ha} .
it is {slow|red in the face} up here . they {all|always} are .
{chew|stand} . {look|snow on that one} . {chew|nothing} .
that {bend|road} is {ours|narrow} too . it can {wait|go round} .
""")
think('yak', 'wait cross', 'track truck', """
{my road|the road} . i was {on it|here} first . {slowly|no hurry} .
it {hoots|shouts} . i {have hair in my ears|walk as i walk} .
{across|over} , {one|all} of us , and the {calf|bells} last .
""")
think('yak', 'warn charge guard', 'any', """
{head down|horns} . {small one behind me|come on , then} .
{that is close|too close} . i {weigh|am} more than {i look|you think} .
""")
think('yak', 'rest sleep', 'shade rain', """
{lie down|knees first} . {snow|frost} on my {back|hair} . {warm|warm enough} under it .
let it {snow|blow} . i {brought|wear} my own {blanket|tent} .
""")
think('yak', 'play follow call', 'mother herd self', """
{tail up|kick} ! {down the hill|through the stream} ! {snow|look} !
{mother|under her hair} . it is {dark|warm} in there , and the wind {stops|cannot find me} .
""", role='young')

# ---------------------------------------------------------------- the plains
think('zebra gnu buffalo gazelle', 'graze', 'grass', """
{heads down|eat} . somebody else is {looking|watching} . {i hope|then my turn} .
{green|new grass} where it rained . we {smelled|heard} that rain {two days off|from the river} .
{tall|dry} grass . the {top|stalk} for you , the {short|sweet} part for me .
""")
think('zebra', 'graze stand groom', 'grass herd self', """
my chin on your {back|neck} . you look {that|west} way , i look this . {good|nothing} .
{stripes|all of us} together , and nobody can {count|tell} which {one|end} is me .
{roll|flies} . {swish|my tail} . {yours|and yours} .
""")
think('zebra', 'freeze listen watch', 'hunter forest', """
{ears|everybody's ears} the same way . {there|the grass moved} .
a {yellow|low} shape . {i see you|too late to hide} . {we all see you|stand} .
""")
think('zebra', 'flee', 'hunter truck', """
{run|together} ! {turn|kick} , turn ! {stripes|dust} everywhere !
{bark|go} ! {small ones inside|close up} ! {hooves|kick back} !
""")
think('gnu', 'go lead follow', 'water glade grass herd', """
{somebody is walking|he walks} . so {i walk|we walk} . {all|a thousand} of us .
where are we going ? {there|after him} . why ? {rain|he is going} .
the {river|smell of rain} . {everyone|nobody first} . {push|now everyone} .
""")
think('gnu', 'stand watch listen cross wait', 'any', """
{you first|not me} . {no , you|after you} . {then all at once|now} !
{hm|gnu} . {hm ?|gnu ?} {hm|gnu} . {that is most of what we say|good talk} .
i {stopped|am thinking} . the one behind me has {stopped|bumped into me} . {good|fine} .
""")
think('gnu', 'spar play', 'rival herd self', """
{on my knees|horns together} . {my patch|this grass} is mine . {all six steps of it|now go away} .
{buck|spin} ! {round|again} ! why ? {legs|because} !
""")
think('buffalo', 'watch warn guard', 'truck hunter herd young', """
i {look|stare} at you as if you {owe me something|had my grass} . {well ?|do you ?}
{line up|shoulder to shoulder} . horns {out|down} . let the {cats|yellow ones} come {and see|once} .
we {forget|forgive} {nothing|nobody} . {remember that|go round} .
""")
think('buffalo', 'charge', 'hunter truck', """
{now|enough} ! {all of us|through it} ! {up|toss it} !
""")
think('buffalo', 'bathe drink rest', 'water shade', """
{mud|deep mud} . {in|down to the ears} . let the {birds|flies} try now .
a small bird {eats|sits} on my {ear|back} . {good|he may} .
""")
think('giraffe', 'browse', 'leaves', """
{thorns|long thorns} , {small|sweet} leaves . my tongue {knows|goes between} .
{the top|only i} . {nobody|no one else} argues about the top .
{next tree|walk on} . the {wind|tree} has told the others , they taste {bitter|bad} now .
""")
think('giraffe', 'watch listen stand freeze', 'any', """
i can see {the river|tomorrow} from here . {nothing|two lions , asleep} .
{small|noisy} thing down there . {it has a lid|it looks up} . {hello|hm} .
they all {look at me|watch my ears} . if i {stare|stop chewing} , they {run|stop too} .
""")
think('giraffe', 'drink', 'water', """
{knees|legs apart} , {down|wider} , {down|and down} . {quick|i hate this part} .
{look round|once more} . {then|now} down . {long way|head first} .
""")
think('giraffe', 'flee charge warn', 'any', """
{long legs|slow and far} . {everything|the ground} goes by {quietly|underneath} .
{one kick|my front foot} . he {remembers|has seen} that .
""")
think('gazelle', 'flee play', 'any', """
{up|jump} ! and {up|jump} ! {see how high|look , i am not tired} !
{left|zig} ! {right|zag} ! {left|gone} !
""")
think('gazelle', 'freeze listen watch', 'any', """
{tail|my tail} goes {even when i stop|always} . {ears|nose} . {there ?|what ?}
{i am small|everything eats us} . so i {look first|hear it first} .
""")
think('zebra gnu gazelle giraffe buffalo', 'go lead follow', 'water', """
{the river|water} . {drink|go} together and {leave|not stay} long . {logs|some logs} have {eyes|teeth} .
{line up|down the bank} . {the old ones|somebody} first .
""")
think('zebra gnu gazelle giraffe buffalo', 'drink', 'water', """
{quick|sip} . is that a {log|stone} ? {sip|quick} . was it there {before|yesterday} ?
{muddy|warm} . {still|it is} water . {drink|heads up in turns} .
""")
think('zebra gnu gazelle giraffe', 'watch cross wait', 'truck track', """
it {rolls|runs} without {legs|hooves} , and it is {always|never} {in a hurry|tired} .
{across|over} the {bare|hard} ground . {now|all of us} , {quick|go} .
it has {stopped to look|eyes that shine} . it does not {jump|eat grass} . {odd|leave it} .
""")
think('zebra gnu gazelle giraffe buffalo', 'rest sleep', 'shade', """
one {tree|thorn tree} , {thirty|all} of us . {move up|move over} .
{noon|heat} . the {ground|air} is shaking . {stand still|wait for the wind} .
""")
think('zebra gnu gazelle buffalo giraffe', 'listen rest', 'rain', """
{thunder|the sky is speaking} . {grass is coming|good} . {two days|tomorrow} .
{rain|big drops} on the {dust|plain} . {smell that|at last} .
""")
think('zebra gnu gazelle giraffe', 'play follow call', 'mother herd self', """
{legs|new legs} ! {run round her|and stop} ! {again|round again} !
{wait|mother} ! which one {are you|is mine} ? {smell|there} . {you|mine} .
""", role='young')
think('lion', 'rest sleep', 'shade', """
{twenty|eighteen} hours of this . {then|later} one hour of the other .
{shade|flat stone} , {sisters|a paw on my face} , {flies|full belly} . {good|sleep} .
{let them graze|noon} . we {start|wake} when the sun is {low|red} .
""")
think('lion', 'stalk', 'prey', """
you go {round|left} . i {wait|lie} here . {she knows|we have done this before} .
{low|belly down} in the yellow grass . i am {yellow grass|not here} .
the {slow|last} one . {not yet|wait for the wind} . {not yet|heads down} .
""")
think('lion', 'chase', 'prey', """
{now|sisters} ! {cut it off|turn it} ! {yours|mine} !
{dust|stripes} everywhere ! {which one|this one} ! {jump|now} !
""")
think('lion', 'eat', 'kill', """
{him first|the big one eats first} . {hm|he did nothing} . then {us|the rest of us} .
{growl|my piece} . {that is mine|your side is there} . {eat|cubs , come in under} .
""")
think('lion', 'call', 'any', """
{listen|all of it} . {this|the whole plain} is {ours|mine} . {eight|five} miles of {it|mine} .
{roar|again} , and the ground {shakes|answers} . {good|they heard} .
""")
think('lion', 'go watch', 'any', """
{walk|slow} . everybody {looks up|stops eating} . {no|not you} . {not now|not hungry} .
{birds|vultures} coming down {over there|by the river} . {free meat|let us see} .
""")
think('lion', 'warn hide', 'truck', """
it {smells|tastes} of {smoke|iron} . {go by|on your way} . you are {lying in|on} my road .
{teeth|a look} . {enough|usually enough} .
""")
think('lion', 'nurse guard groom play', 'any', """
{my tail|the black tip} . {pounce|they always fall for it} . {good|sharp little teeth} .
six cubs , {three|two} mothers . we do not {count|ask} whose . {drink|come} .
""")

# ---------------------------------------------------------------- the tide's creeks
think('croc', 'rest sleep stand', 'any', """
{sun|mud} . {mouth open|warm back , cool belly} . {nothing to do|good} . {all day|until the tide} .
i am a {log|long stone} . {ask anyone|very still} .
{tide out|water low} . i {wait|stay} where it {left me|will come back} .
""")
think('croc', 'bathe go', 'water', """
{in|slide} . no {splash|sound} . two eyes and a {nose|ripple} .
the {tide|water} is {turning|coming} . it brings {fish|the smell of everything} . {go with it|good} .
""")
think('croc', 'stalk hide', 'prey truck forest', """
{under|down} . {closer|slowly} . only my {eyes|nose} . it is {drinking|looking at the water} , not at me .
i can {wait|hold my breath} an hour . it {cannot|has to drink} .
""")
think('croc', 'chase charge', 'any', """
{now|snap} ! {roll|got it} ! {water|down} !
""")
think('croc', 'eat', 'kill', """
{big|slow} mouth . {swallow|turn} . that will do {for a month|until the rains} .
""")
think('croc', 'watch warn', 'any', """
{big|loud} thing in the {shallows|mud} . {hard shell|too hard} . it will {get stuck|sink} . {i can wait|they do} .
{hiss|teeth} . my {bank|mud} . my {eggs|sun} . {the other way|go back} .
i was here before there were {roads|birds} . {hm|blink} .
""")
think('croc', 'nurse guard search call', 'young', """
in my {mouth|teeth} , {gently|careful} . {they squeak|twenty of them} . {down to the water|carry them down} .
""")

# ---------------------------------------------------------------- deer and the gaur
think('chital sambar gaur', 'graze', 'grass glade', """
{grass|new grass} . {bite|a mouthful} , look up . {bite|a mouthful} , look up .
{good|sweet|short} grass here . the {others|many eyes} are {close|watching} too .
i eat . {she|my sister} watches . then i watch .
the {rain|dew} made it {soft|sweet} . {eat|quickly now} .
""")
think('chital sambar gaur', 'browse', 'leaves fruit', """
the {monkeys|langurs} drop {leaves|fruit} . {thank you|we stand under them} .
{low|young} leaves . {stretch|on two legs} . {got it|worth it} .
""")
think('chital sambar gaur boar', 'drink', 'water', """
{quick|quickly} . water is where {it|the cat} waits . {drink|head down} . {look|head up} .
{one at a time|the old one first} . {drink|good} . {go|back to the trees} .
{cool|good} . but the {reeds|bank} is too {quiet|still} . {drink|be quick} .
""")
think('chital sambar gaur boar peafowl fowl langur', 'go lead', 'water', """
{thirsty|dry mouth} . {down to the water|the pool} , together . {slowly|ears up} .
{follow|follow the old one} . {she|the old one} knows the safe {bank|side} .
""")
think('chital sambar gaur', 'go lead follow', 'glade grass herd forest', """
the {glade|grass} at this hour . {good light|good eyes} . {come|we go} .
where they go i go . {many|together} is {safe|better} .
into the {trees|shade} before the sun is {high|hot} .
""")
think('chital sambar gaur', 'freeze listen watch', 'hunter forest', """
{still|do not move} . {ears|one ear each way} . {there|a leaf moved} .
that is not {wind|a branch} . {that|it} has {eyes|breath} .
the {smell|grass} is wrong . {foot up|ready} .
{stripes|spots} , or {sun on grass|only leaves} ? {wait|look again} .
""")
think('chital sambar', 'alarm', 'hunter herd', """
{cat|it} ! {there|in the grass} ! {stamp|bark} ! everyone !
{tails up|run} ! {i see you|we all see you} !
""")
think('chital sambar gaur boar peafowl fowl langur', 'flee', 'hunter', """
{run|go} ! {run|run} ! do not look {back|round} !
{left|jump} ! {over|the stream} ! {go|go} !
{away|away , away} ! where is {she|my fawn} ? {run|keep on} !
""")
think('chital sambar gaur boar peafowl fowl', 'flee', 'truck', """
{noise|too loud} ! {away|into the trees} !
it {roars|shouts} ! {run|off the track} !
{big|a big one} , {fast|coming} ! {go|jump} !
""")
think('chital sambar gaur boar peafowl fowl langur', 'watch listen', 'truck', """
the {rolling|growling} thing again . it never {eats|chases} us . {still|watch it} .
{ears up|look} . is it {coming|stopping} ? {no|it goes by} .
it {stopped|is quiet} . it has {faces|eyes} . {eat|we can eat} , but {watch|one eye on it} .
""")
think('chital sambar gaur boar peafowl fowl langur', 'cross', 'track', """
{quick|now} . {over|across} . {one|the first} , {two|then all of us} .
{bare|hard} ground . {no cover|nowhere to hide} . {hurry|jump it} .
""")
think('chital sambar gaur boar peafowl fowl langur', 'wait', 'track truck', """
{not yet|wait} . it is {coming|too fast} . {let it go|stay in the grass} .
""")
think('chital sambar gaur', 'nurse', 'young', """
{here|come out} . {drink|quick , drink} . then {lie down|back in the grass} , {flat|little one} .
{spots|you smell of grass} . {good|good fawn} . {drink|stay} .
""")
think('chital sambar gaur', 'guard warn', 'young herd truck hunter', """
{behind|behind me} . my {horns|feet} are {sharp|hard} . {try|come , then} .
{horns down|side on} . see how {big|heavy} i am . {no|think again} .
""")
think('chital sambar gaur boar', 'charge', 'hunter truck', """
{horns|head} down ! {go|through it} !
{enough|out of my way} ! {i am a rock|move} !
""")
think('chital sambar gaur', 'search call', 'young', """
where did i {leave|hide} you ? {a soft call|come} . {there|by the fern} .
{small|little} one ? {bleat|answer} . i am {here|coming} .
""")
think('chital sambar gaur', 'play follow call', 'mother herd self', """
{jump|run} ! {jump|round the bush} ! my legs {work|go everywhere} !
{mama|where is mama} ? {there|her white tail} . {run|wait} !
{flat|lie flat} . i am a {leaf|stone} . {nobody|the cat} sees a leaf .
""", role='young')
think('chital sambar gaur', 'spar', 'rival', """
{horns|antlers} . {clack|push} . {again|harder} . the {females|others} are {looking|not even looking} .
{he|this one} was here last year too . {push|we know each other} .
""", role='male')
think('chital sambar gaur', 'rest sleep', 'shade', """
{lie|we lie} down . {chew|chew and chew} . each looks {another way|to one side} .
the {hot|quiet} hours . {chew|rest} . one ear {turns|awake} .
""")
think('chital sambar gaur boar elephant', 'lick', 'salt', """
{salt|white earth} . {lick|good} . my {bones|horns} want it .
""")
think('chital sambar gaur', 'groom rub', 'herd tree young', """
{behind the ear|there} . {yes|just there} . now {you|your turn} .
the {itch|velvet} comes off on {bark|this tree} . {good|again} .
""")
think('gaur', 'stand go graze', 'forest self grass', """
i am {big|a hill} . i am {not in a hurry|in no hurry} .
{step|one step} . {chew|breathe} . {step|another step} .
""")

# ---------------------------------------------------------------- boar
think('boar', 'forage graze browse', 'grass leaves fruit forest bamboo', """
{nose down|dig} . {roots|a worm} ! {mine|good} ! {dig|more} .
under here . no , {here|under there} . {ha|yes} , {here|a fat one} .
{mud|leaves} , {mud|leaves} , {root|snail} ! {best|good} day .
{snort|push} . {this|that} stone {moves|has beetles} .
""")
think('boar', 'bathe', 'water self', """
mud . {mud|deep mud} . {best|thick} mud . {roll|move over} .
{flies|ticks} , {goodbye|drown} . {roll|roll again} .
""")
think('boar', 'go follow lead', 'forest herd glade', """
{line up|behind me} . {one two three|seven} {piglets|stripes} . {no , eight|one is late} .
{this way|new ground} . {smells|something} {good|rotten} . {good|even better} .
""")
think('boar', 'guard warn', 'young truck hunter', """
{tusks|look at these} . {come on|closer} , then . i {dare|ask} you .
{piglets|you lot} , {behind|under the bush} . {i|mother} will {talk|sort it} .
""")
think('boar', 'play follow', 'mother herd self', """
{bump|push} ! {my turn|mine} ! {squeal|bump again} !
{where she digs|behind her} , {i dig|i eat} . {wait|wait for me} !
""")
think('boar', 'nurse groom', 'young', """
{squeeze in|there is room} . {no biting|drink , all of you} .
""")
think('boar', 'rest sleep', 'shade', """
{a heap of us|all in one heap} . {warm|snore} . {somebody's foot|an ear} in my {eye|ear} .
""")

# ---------------------------------------------------------------- langurs
think('langur', 'browse', 'leaves fruit tree', """
{new|red} leaves at the {tip|very end} . {reach|a bit further} . {got|yes} .
{drop|throw down} the {old|bad} ones . the {spotted ones|deer} {love|want} them .
{fig|fruit} ! {quick|quiet} , before {she|the big one} sees .
""")
think('langur', 'climb', 'tree hunter truck', """
{up|up , up} ! {higher|to the top} ! {now|there} . {throw something|shout} .
{ground|down there} is for {deer|others} . {up|branch} , {leap|up} .
""")
think('langur', 'alarm', 'hunter herd', """
{khok|stripes} ! {khok|spots} ! {under the tree|in the bamboo} ! {everybody|tell the deer} !
""")
think('langur', 'groom', 'herd young', """
{sit|sit still} . {a flea|part the hair} . {eat it|got it} . now {me|my back} .
{i do yours|you do mine} , {you do mine|then we are friends} .
""")
think('langur', 'watch', 'forest herd self', """
from here i see {the river|all of it} . i am the {eyes|watchman} . it is {dull|important} .
""")
think('langur', 'play spar', 'herd self rival mother', """
{tail|pull her tail} ! {run|swing} ! {missed|cannot catch me} !
{hang|upside down} . {everything|the sky} is {under|below} me . {ha|wheee} !
""")
think('langur', 'nurse guard search', 'young', """
{hold|hold on} . {both hands|tight} . {good|do not let go} .
{give|give him back} , {aunt|sister} . it is {time for milk|my turn} .
""")
think('langur', 'rest sleep go follow', 'shade tree herd forest', """
{tail down|sit} , {hands on knees|arms folded} . {warm|sun on my back} . {mm|good} .
the {big|sleeping} tree before dark . {everybody|all} , up .
""")

# ---------------------------------------------------------------- the birds of the ground
think('peafowl', 'display', 'herd self', """
{behold|look} . {no , look|all of it} . {turn|shake} . {she is eating a beetle|she looked} !
{a hundred|every} eyes , and {hers|not one} on me . {shake|again} .
""")
think('peafowl fowl', 'forage graze', 'grass forest leaves', """
{scratch|scratch , scratch} . {ant|seed} . {peck|look up} . {scratch|peck} .
{termites|a beetle} ! {quick|mine} !
""")
think('peafowl fowl', 'alarm call', 'hunter herd self rain', """
{may awe|cat} ! {may awe|cat in the grass} !
""", sense=('hunterfar', 'hunternear', 'alarm'))
think('peafowl fowl', 'call', 'self', """
{rain|rain is coming} . i {feel|know} it . {i tell everyone|may awe} !
""", sky='rain')
think('peafowl fowl', 'call', 'self', """
{morning|it is morning} ! {i said|mine , all mine} ! {morning|wake up} !
""", time=('dawn', 'morning'))
think('peafowl fowl', 'call', 'self herd', """
{i am here|here} ! {this|the whole} {glade|bush} is mine ! {who else|anybody} ?
""")
think('peafowl fowl', 'rest sleep climb', 'tree shade', """
{up|a high branch} before dark . {tuck|head under} . {goodnight|quiet now} .
{dust bath|warm dust} . {fluff|shake} . {perfect|ah} .
""")
think('peafowl fowl', 'guard nurse search follow lead', 'young mother herd', """
{cluck|here} . {under|under my wing} , {all of you|chicks} . {count|good} .
""")

# ---------------------------------------------------------------- anybody
think('any', 'drink', 'water', """
{cool|good} water . {drink|slowly} .
""")
think('any', 'rest sleep', 'any', """
{tired|heavy legs} . {here|this is a good place} . {rest|a while} .
{sleep|eyes closed} . {listen|listen anyway} .
""")
think('any', 'go lead follow', 'any', """
{this way|on} . {together|slowly} .
{on|a little further} . {there|over there} .
""")
think('any', 'watch listen stand freeze', 'any', """
{quiet|still} . {what is it|listen} ?
{nothing|all is well} . {good|go on} .
""")
think('any', 'graze browse forage eat', 'any', """
{eat|food} . {good|more} .
""")
think('any', 'rest go wait', 'rain', """
{rain|big drops} . under the {broad|thick} leaves . {it passes|wait} .
""")
think('any', 'flee hide', 'any', """
{away|away from here} ! {quick|now} !
""")
think('lion', 'rub', 'tree', """
{bark|this tree} . {claws|stretch} . {there|and pull} . {ours|read that} .
""")
think('lion', 'follow', 'herd', """
{with them|sisters} . {side by side|one behind the other} . {no sound|walk} .
""")
think('any', 'nurse guard search call groom play', 'any', """
{here|close} . {stay by me|mine} .
""")
think('any', 'cross wait', 'track', """
{the track|bare ground} . {look|both ways} . {now|not yet} .
""")
think('any', 'warn charge spar alarm', 'any', """
{back|away} ! {i mean it|this is mine} !
""")


# (what anyone who grazes might think, thought by the new ones too: but not of what they have none of)
for i, L in enumerate(LINES):
    if L[0] and 'chital' in L[0] and 'gaur' in L[0] and 'zebra' not in L[0]:
        keep = [p for p in L[3] if not re.search(r'forest|bamboo|langur|monkey|stripes|tiger|leaf|leaves|jungle|trees?\b', p)]
        if keep: LINES.append((('yak', 'buffalo', 'zebra', 'gnu', 'giraffe', 'gazelle'), L[1], L[2], keep, L[4]))
    if L[0] == ('tiger', 'leopard') and L[1][0] in ('drink', 'nurse', 'play', 'follow', 'search', 'spar', 'hide'): LINES.append((('lion',), L[1], L[2], [p for p in L[3] if 'forest' not in p] or L[3], L[4]))


def moment(rng):
    """A moment that could be."""
    me = rng.choices(KINDS, [26, 9, 7, 11, 6, 7, 7, 8, 3, 3, 10, 8, 10, 10, 8, 7, 11, 7])[0]
    role = rng.choices(ROLES, {'elephant': [8, 7, 6, 5, 6], 'tiger': [0, 5, 6, 4, 3], 'leopard': [0, 4, 6, 4, 2], 'langur': [3, 4, 4, 4, 4], 'peafowl': [0, 2, 6, 3, 1], 'fowl': [0, 3, 5, 3, 1], 'lion': [0, 5, 5, 5, 4], 'croc': [0, 3, 5, 4, 1]}.get(me, [3, 5, 4, 4, 4]))[0]
    c = dict(me=me, role=role, hunger=rng.choice([0, 1, 1, 2]), thirst=rng.choice([0, 0, 1, 2]), tired=rng.choice([0, 0, 1, 2]), time=rng.choice(TIMES), sky='rain' if rng.random() < 0.22 else 'clear', place=rng.choices(PLACES, [8, 5, 3, 1.5, 2, 2])[0])
    c['herd'] = 'alone' if (me in CATS and me != 'lion' and role != 'young') or (me == 'elephant' and role == 'male') and rng.random() < 0.8 else rng.choices(HERD, [1, 8, 1.5])[0]
    c['kin'] = rng.choices(YOUNG, [1, 8, 0.8])[0] if role == 'mother' or role == 'leader' else ('younglost' if role == 'young' and rng.random() < 0.12 else 'noyoung')
    s = dict(quiet=10, truckfar=3, trucknear=3, truckstopped=3, horn=1.2, hunterfar=1.4, hunternear=1.2, preyfar=0, preynear=0, alarm=1.2, rival=0.6 if role == 'male' else 0.1, kill=0, thunder=0.7)
    if me == 'croc': s.update(alarm=0, thunder=0.4)
    if me in CATS: s.update(preyfar=5, preynear=5, kill=1.6, hunterfar=0, hunternear=0, rival=1, alarm=0.6)
    c['sense'] = rng.choices(SENSES, [s[k] for k in SENSES])[0]
    c['last'] = rng.choice(ACTS)
    return c


def wants(c):
    """What such an animal is likely to do in this moment: {(act, about): how likely}."""
    me, role, s, W = c['me'], c['role'], c['sense'], {}
    def w(act, about, k): W[(act, about)] = W.get((act, about), 0) + k
    own, me = me, LIKE.get(me, me)
    ele, cat, deer, day, hot, night = me == 'elephant', me in CATS, me in DEER or me == 'gaur', c['time'] in ('dawn', 'morning', 'afternoon', 'dusk'), c['time'] in ('noon',) and c['sky'] == 'clear', c['time'] == 'night'
    young, lost = role == 'young', c['kin'] == 'younglost'
    # (the crocodile: waits, mostly; in the water when it is hot or something comes, on the bank when it is not)
    if own == 'croc':
        by = c['place'] == 'water'
        if s in ('horn', 'trucknear'): w('go', 'water', 5); w('warn', 'truck', 4 if role in ('mother', 'male') else 1); w('watch', 'truck', 3); return W
        if s == 'truckstopped': w('watch', 'truck', 6); w('go', 'water', 1)
        if s == 'kill': w('eat', 'kill', 12)
        if s == 'preynear': w('stalk', 'prey', [1, 6, 11][c['hunger']]); w('chase', 'prey', [0, 3, 7][c['hunger']] * (3 if c['last'] in ('stalk', 'hide') else 0.5) * (1.6 if by else 0.7))
        if s == 'preyfar': w('stalk', 'prey', [0, 3, 6][c['hunger']]); w('hide', 'prey', 2); w('watch', 'prey', 2)
        if s == 'rival': w('warn', 'rival', 5); w('spar', 'rival', 3)
        if c['kin'] == 'youngnear': w('guard', 'young', 3); w('nurse', 'young', 1)
        if c['kin'] == 'younglost': w('search', 'young', 6)
        w('rest', 'self', (6 if day else 2) + c['tired']); w('sleep', 'shade', 1 + 1.5 * c['tired']); w('stand', 'self', 1.5); w('bathe', 'water', 4 if hot or night or by else 2); w('go', 'water', 2.5 if not by else 0.6); w('go', 'forest', 0.8)
        return {k: v for k, v in W.items() if v > 0}
    # first of all: what cannot wait
    if s == 'horn':
        if ele: w('warn', 'truck', 7 if role != 'young' else 0); w('charge', 'truck', 3 if role in ('male', 'leader', 'mother') else 0); w('guard', 'young', 4 if c['kin'] == 'youngnear' else 0.5); w('go', 'forest', 2); w('follow', 'mother', 9 if young else 0)
        elif cat: w('hide', 'truck', 8); w('warn', 'truck', 2 if c['kin'] == 'youngnear' else 0.6)
        elif me == 'gaur': w('flee', 'truck', 5); w('warn', 'truck', 3 if role in ('male', 'leader') else 0.5); w('watch', 'truck', 1)
        else: w('climb', 'truck', 8) if me == 'langur' else w('flee', 'truck', 9)
        return W
    if s == 'hunternear':
        if ele: w('guard', 'young', 8 if c['kin'] == 'youngnear' else 2); w('charge', 'hunter', 4 if not young else 0); w('watch', 'hunter', 1.5); w('follow', 'mother', 12 if young else 0)
        elif me == 'langur': w('climb', 'hunter', 6); w('alarm', 'hunter', 5)
        elif me == 'gaur': w('guard', 'herd', 5 if role in ('male', 'leader', 'mother') else 1); w('charge', 'hunter', 2.5 if role in ('male', 'mother') else 0.3); w('flee', 'hunter', 4)
        elif me == 'boar': w('flee', 'hunter', 6); w('guard', 'young', 4 if c['kin'] == 'youngnear' else 0); w('charge', 'hunter', 1.5 if role in ('male', 'mother') else 0)
        else: w('flee', 'hunter', 9); w('alarm', 'hunter', 3 if not young else 0.3)
        return W
    if lost:
        if young: w('call', 'mother', 9); w('play', 'self', 0.7)
        else: w('search', 'young', 9); w('call', 'young', 5)
        return W
    if s in ('hunterfar', 'alarm') and not cat:
        if ele: w('watch', 'hunter', 3); w('listen', 'forest', 3); w('guard', 'young', 3 if c['kin'] == 'youngnear' else 0); w('go', 'water', 1)
        elif me == 'langur': w('alarm', 'hunter', 5); w('climb', 'tree', 4); w('watch', 'forest', 2)
        elif me in ('peafowl', 'fowl'): w('alarm', 'hunter', 5); w('climb', 'tree', 2); w('listen', 'forest', 2)
        else: w('freeze', 'hunter', 5); w('listen', 'forest', 3); w('alarm', 'hunter', 3 if me in DEER and not young else 0); w('go', 'forest', 1.5)
        if young: W.clear(); w('follow', 'mother', 9); w('freeze', 'hunter', 3 if not ele else 0)
        return W
    if s == 'trucknear':
        if ele:
            if young: w('follow', 'mother', 8); w('watch', 'truck', 2)
            else:
                w('wait', 'truck', 7 if c['place'] in ('track', 'forest', 'bamboo', 'glade') else 2); w('warn', 'truck', 4 if c['kin'] == 'youngnear' or role == 'male' else 1.5); w('watch', 'truck', 2.5); w('guard', 'young', 2.5 if c['kin'] == 'youngnear' else 0)
                if c['last'] == 'warn': w('charge', 'truck', 5 if role != 'female' else 1)
        elif cat: w('hide', 'truck', 7); w('watch', 'truck', 3); w('go', 'forest', 2); w('warn', 'truck', 1.5 if c['kin'] == 'youngnear' else 0)
        elif me == 'langur': w('climb', 'tree', 4); w('watch', 'truck', 4)
        elif me == 'gaur': w('watch', 'truck', 5); w('flee', 'truck', 3); w('warn', 'truck', 1.5 if role in ('male', 'mother') else 0)
        else: w('flee', 'truck', 7); w('watch', 'truck', 2); w('wait', 'track', 1.5)
        if young and not ele: W.clear(); w('follow', 'mother', 6); w('flee', 'truck', 3)
        return W
    if s == 'truckstopped':
        if ele and not young: w('cross', 'track', 6 if c['place'] != 'water' else 1); w('watch', 'truck', 3)
        elif cat: w('watch', 'truck', 4); w('go', 'forest', 2); w('cross', 'track', 1.5)
        elif not young: w('watch', 'truck', 4); w('cross', 'track', 2)
    if s == 'truckfar': w('listen' if ele else 'watch', 'truck', 2.5 if not young else 0.6)
    if cat:
        if s == 'kill': w('eat', 'kill', 10 if c['hunger'] else 3); w('drink', 'water', 2 if c['thirst'] else 0); w('rest', 'shade', 2)
        if young: w('play', 'herd', 6); w('follow', 'mother', 5); w('rest', 'shade', 2 + 2 * c['tired'])
        else:
            if s == 'preynear': w('stalk', 'prey', [0.7, 8, 14][c['hunger']]); w('chase', 'prey', ([0, 3, 6][c['hunger']]) * (3 if c['last'] == 'stalk' else 0.4)); w('watch', 'prey', 2)
            if s == 'preyfar': w('stalk', 'prey', [0, 4, 9][c['hunger']]); w('watch', 'prey', 2); w('go', 'prey', [0, 2, 5][c['hunger']])
            w('go', 'prey', [0, 1.5, 4][c['hunger']]); w('go', 'forest', 2.5); w('rub', 'tree', 1); w('call', 'self', 0.7 if role != 'young' else 0); w('rest', 'shade', (3 if not night else 1) + 3 * c['tired']); w('sleep', 'shade', 3 if c['tired'] == 2 else 0)
            if own == 'lion': w('follow', 'herd', 2.5); w('groom', 'herd', 2); w('rest', 'shade', 4); w('call', 'self', 2.5 if role == 'male' and c['time'] in ('dusk', 'night', 'dawn') else 0)
            w('climb', 'tree', 2.5 if me == 'leopard' else 0); w('bathe', 'water', 3 if own == 'tiger' and hot else 0)
            if c['kin'] == 'youngnear': w('nurse', 'young', 3); w('groom', 'young', 2); w('guard', 'young', 1.5)
            if s == 'rival': w('warn', 'rival', 5); w('spar', 'rival', 4); w('charge', 'rival', 1)
    else:
        food = {'giraffe': [('browse', 'leaves', 6)], 'elephant': [('browse', 'leaves', 3), ('browse', 'bamboo', 3 if c['place'] == 'bamboo' else 1), ('graze', 'grass', 3 if c['place'] == 'glade' else 1)], 'boar': [('forage', 'forest', 5), ('forage', 'fruit', 1)], 'langur': [('browse', 'leaves', 4), ('browse', 'fruit', 1.5)],
                'peafowl': [('forage', 'grass', 5)], 'fowl': [('forage', 'leaves', 5)]}.get(own if own == 'giraffe' else me, [('graze', 'grass', 5 if c['place'] == 'glade' else 2.5), ('browse', 'leaves', 2)])
        for a, b, k in food: w(a, b, k * [0.35, 1.2, 2.6][c['hunger']])
        if c['hunger'] and c['place'] not in ('glade',) and (deer or ele): w('lead' if role == 'leader' else 'go', 'glade', 1.6)
        if young:
            w('play', 'herd', 5 if c['tired'] < 2 and c['herd'] != 'alone' else 1); w('play', 'self', 1.5); w('follow', 'mother', 5)
            if c['place'] == 'water' and ele: w('play', 'water', 6)
        if role in ('mother', 'leader') and c['kin'] == 'youngnear': w('nurse', 'young', 1.6); w('groom', 'young', 1); w('guard', 'young', 0.4)
        if c['herd'] == 'scattered': w('call', 'herd', 3); w('go' if role != 'young' else 'follow', 'herd' if role != 'young' else 'mother', 5)
        elif c['herd'] == 'together' and role in ('female', 'mother', 'male'): w('follow', 'herd', 1.8)
        if role == 'leader': w('lead', 'forest', 1.2)
        elif role == 'male' and c['herd'] == 'alone': w('go', 'forest', 2); w('go', 'herd', 0.8)
        if s == 'rival' and not young: w('spar', 'rival', 6); w('warn', 'rival', 2)
        if ele: w('dust', 'self', 1.2 if c['sky'] == 'clear' else 0.2); w('rub', 'tree', 0.7)
        if ele and role in ('leader', 'male') and c['place'] in ('forest', 'bamboo', 'glade', 'track') and s in ('quiet', 'truckfar'): w('cross', 'track', 0.8 + (2 if c['place'] == 'track' else 0))
        if c['place'] == 'track' and not young: w('cross', 'track', 4)
        if (me in ('elephant', 'boar') or own == 'buffalo') and (hot or c['place'] == 'water'): w('bathe', 'water', 3)
        if me == 'langur': w('groom', 'herd', 2.5); w('climb', 'tree', 2 + (4 if c['time'] in ('dusk', 'night') else 0)); w('watch', 'forest', 1.5 if role in ('male', 'leader') else 0.3)
        if me == 'peafowl' and role == 'male': w('display', 'herd', 4 if c['time'] in ('dawn', 'morning') else 1.2)
        if me in ('peafowl', 'fowl'): w('call', 'self', 1.2 if c['time'] == 'dawn' else 0.4); w('climb', 'tree', 6 if c['time'] in ('dusk', 'night') else 0.2)
        if me not in ('langur', 'peafowl', 'fowl'): w('lick', 'salt', 6 if c['place'] == 'lick' else 0.4)
        w('rest', 'shade', 0.8 + 1.8 * c['tired'] + (2.2 if hot else 0)); w('sleep', 'shade', (3 if c['tired'] == 2 else 0) + (3 if night and c['tired'] else 0)); w('watch', 'forest', 0.8 if not young else 0.1); w('groom' if deer else 'stand', 'herd', 0.7 if c['herd'] == 'together' else 0)
        if deer: w('rub', 'tree', 0.4 if role == 'male' else 0.1)
        if s == 'kill': w('go', 'forest', 3)
    # thirst, over hunger
    if c['place'] == 'water': w('drink', 'water', [0.5, 5, 13][c['thirst']])
    elif not (young and not cat): w('lead' if role == 'leader' else 'go', 'water', [0, 2.6, 11][c['thirst']])
    if c['sky'] == 'rain' and not ele and me != 'boar': w('rest', 'rain', 1.5)
    if s == 'thunder': w('listen', 'rain' if not cat else 'forest', 2)
    if c['last'] in ('rest', 'sleep'): W = {k: v * (0.45 if k[0] in ('rest', 'sleep') else 1) for k, v in W.items()}
    return {k: v for k, v in W.items() if v > 0}


def fits(when, c):
    return all(c.get(k) in v for k, v in when.items())


def fill(p, rng):
    while '{' in p: p = re.sub(r'\{([^{}]*)\}', lambda m: rng.choice(m.group(1).split('|')), p, count=1)
    return ' '.join(p.split())


def thought(c, act, about, rng):
    own = [L for L in LINES if (L[0] is None or c['me'] in L[0]) and act in L[1] and (L[2] is None or about in L[2]) and fits(L[4], c)]
    if not own: return ''
    best = [L for L in own if L[0] is not None and L[2] is not None] or [L for L in own if L[0] is not None] or own
    if c['role'] == 'young': best = [L for L in best if 'role' in L[4]] or best
    return fill(rng.choice([p for L in best for p in L[3]]), rng)


def lesson(rng):
    c = moment(rng); W = wants(c)
    while not W: c = moment(rng); W = wants(c)
    ks = list(W); act, about = rng.choices(ks, [W[k] for k in ks])[0]
    return c, act, about, thought(c, act, about, rng)


def said(c):
    return ['<go>', c['me'], '@' + c['role'], '@hunger%d' % c['hunger'], '@thirst%d' % c['thirst'], '@tired%d' % c['tired'], '@' + c['time'], '@' + c['sky'], '@at' + c['place'], '@' + c['herd'], '@' + c['kin'], '@' + c['sense'], '#' + c['last'], '<do>']


def words_of(c, act, about, words):
    return said(c) + ['#' + act, '%' + about] + words.split() + ['<end>']


def vocabulary():
    marks = ['<pad>', '<go>', '<do>', '<end>'] + KINDS + ['@' + x for x in ROLES + ['%s%d' % (a, n) for a in ('hunger', 'thirst', 'tired') for n in range(3)] + TIMES + ['clear', 'rain'] + ['at' + p for p in PLACES] + HERD + YOUNG + SENSES] + ['#' + a for a in ACTS] + ['%' + a for a in ABOUT]
    words = set()
    for L in LINES:
        for p in L[3]: words |= set(re.sub(r'[{}|]', ' ', p).split())
    return marks + sorted(words - set(marks))


if __name__ == '__main__':
    r = random.Random(3); none = {}
    for k in range(30000):
        c, a, b, t = lesson(r)
        if not t: none[(c['me'], a, b)] = none.get((c['me'], a, b), 0) + 1
        if k < 26: print(c['me'], c['role'], f"h{c['hunger']} t{c['thirst']} z{c['tired']}", c['time'], c['place'], c['herd'], c['kin'], c['sense'], '->', a, b, '|', t)
    print(len(vocabulary()), 'words,', sum(len(L[3]) for L in LINES), 'patterns; with no thought:', sorted(none.items(), key=lambda q: -q[1])[:12])
