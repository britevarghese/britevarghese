"""What the people of the game's world learn to think and say from (tools/mind/train.py makes the model of it).

A lesson is one moment in someone's day: who they are and what is going on, then what they do next and what they say, if
anything. The lines are written here by hand, with alternatives in {a|b|c}, each for the moments it fits; the lessons are
drawn from them at random. Words in capitals are blanks the game fills with true names (src/game/Mind.js): FORD, HILL, BOG,
SPOT, HOME, OTHER (who they are talking to).
"""
import random, re

NAMES = ['arjun', 'freya', 'tomas', 'amara', 'kenji', 'walter', 'nina', 'marcus', 'zoe', 'ravi']
JOBS = ['ranger', 'mechanic', 'sawyer', 'seller', 'villager', 'traveller', 'picker', 'waiting']
LANDS = ['mud', 'wood', 'rock', 'cold', 'coast', 'tea', 'town']
TIMES = ['dawn', 'morning', 'noon', 'afternoon', 'dusk', 'night']
RIGS = ['truck', 'jeep', 'sport', 'big', 'electric']
STATES = ['none', 'far', 'passing', 'close', 'stopped', 'parked', 'again']
ACTS = ['stand', 'look', 'sky', 'stroll', 'visit', 'sit', 'drink', 'phone', 'photo', 'stretch', 'rub', 'crouch', 'kick', 'point', 'wave', 'talk', 'laugh', 'shrug', 'fold', 'inspect', 'dance', 'yawn', 'drive']
# at the wheel: how they take what is ahead of them, and how it is going
WHEEL = ['cruise', 'push', 'ease', 'low', 'wade', 'yield', 'horn', 'back', 'park', 'home']
AHEAD = ['open', 'bend', 'climb', 'descent', 'mire', 'water', 'ledge', 'folk', 'rival']
GOING = ['rolling', 'stuck', 'there']
LINES = []      # (about, to, patterns, guard, acts)


def say(about, to, text, acts=None, **when):
    """Lines about something, to: 'self', 'friend', 'driver' (or several), when: the moments they fit."""
    pats = [l.strip() for l in text.strip().split('\n') if l.strip()]
    LINES.append((about, to.split(), pats, {k: (v if isinstance(v, (tuple, set, list)) else (v,)) for k, v in when.items()}, acts.split() if acts else None))


ANSWERS = {}


def answer(heard, text, about=None, acts='talk laugh shrug look'):
    ANSWERS.setdefault(heard, []).append(([l.strip() for l in text.strip().split('\n') if l.strip()], about or heard, acts.split()))


# ---------------------------------------------------------------- the weather and the hour
say('weather', 'self friend', """
{here it comes again|here we go again} , more rain .
{rain|this rain} {all day|since breakfast|all week} . {lovely|wonderful|just what we needed} .
if this {rain|weather} keeps up , {we will need a boat|FORD will be over its banks|nobody is crossing FORD} .
i {quite like|love} the sound of {rain|it} on {a tin roof|the roof|the leaves} .
my {socks|boots|sleeves} are {soaked|wet through} . {again|both of them} .
{good|proper} mud weather , this .
the {ducks|frogs} are the only ones {smiling|enjoying this} .
smells {good|clean} though , {rain on dry ground|wet earth} .
{it will pass|it always passes} . {give it an hour|by tonight , maybe} .
the tracks will be {soup|porridge} by {tonight|tomorrow} .
{my knee said|i said|the birds said} it would rain .
""", sky='rain')
say('weather', 'driver', """
{careful|easy} out there , {the rain has made it slick|it is slippery today} .
the {rain|wet} makes BOG {twice as deep|a different animal} . {go round|keep off it} .
{come in out of the rain|you picked a wet day for it} !
FORD is {rising|up} with this rain . {check it|walk it} first .
{wipers on|lights on} , friend . {it is getting worse|you will need them} .
""", 'talk wave point', sky='rain', truck=('stopped', 'parked', 'again'))
say('weather', 'self friend', """
not a cloud {today|up there|to be seen} .
{fine|lovely|beautiful} {day|light} {for it|today} .
{too nice a day|this is no day} to {be indoors|sit inside|be working} .
the {tracks|roads} are {drying|firming} up {nicely|at last} .
{dry|clear} now . {it will not last|give it a day} .
the wind has {turned|changed} . {rain by tomorrow|something is coming} .
you can see {all the way to HILL|for miles} {today|this morning} .
i could stand {here|in this sun} {all day|till supper} .
""", sky='clear', time=('morning', 'noon', 'afternoon'))
say('weather', 'self friend', """
{hot|warm} one {today|again} .
{shade|a bit of shade} would be nice {about now|right now} .
i {need|want} a {hat|cold drink|bigger hat} .
even the {lizards|flies|goats} have gone to {find shade|lie down} .
""", sky='clear', time=('noon', 'afternoon'), land=('rock', 'coast', 'town', 'tea'))
say('weather', 'self friend', """
{cold|bitter|sharp} {today|this morning|up here} .
i cannot feel my {toes|nose|fingers|ears} .
{that wind|the wind up here} goes {straight through you|right through a coat} .
{snow|more snow} on HILL by morning , {mark my words|you watch} .
should have {brought|worn} the {thick|other|big} coat .
""", 'rub fold stand look', land='cold')
say('night', 'self friend', """
look at {those stars|all that} .
{so many|too many} stars to {count|name} .
{quiet|so quiet} tonight . {just the owls|just us and the owls} .
is that an {owl|engine} ?
{i should|we should} {be in bed|get some sleep} .
{the moon|the dark} makes HILL look {closer|bigger|like it is breathing} .
{somebody|someone} left a light on {up there|by SPOT} .
{long|late} night {again|this one} .
i like it {best|better} {at this hour|when it is dark} . {nobody asks you anything|no engines} .
the dark is {thick|heavy} {tonight|out by SPOT} .
{can you hear that|listen} ? {nothing . exactly|the river|a fox , i think} .
""", 'sky look yawn stand', time='night', sky='clear')
say('night', 'driver', """
{late|dark} for a drive , {is it not|friend} ?
{mind|watch} the deer . they do not wear lights .
{mind|watch} BOG . you will not see it till you are in it .
{those are|nice} bright {lights|lamps} . {my eyes|i saw you from HILL} .
night driving ? {brave|you like a challenge} .
""", 'talk wave', time='night', truck=('stopped', 'parked', 'again'))
say('morning', 'self friend', """
{morning|good morning} , world .
{too early|far too early} . {who invented mornings|where is the tea} ?
the {mist|light} on SPOT {is something else|looks like a painting|never gets old} .
{best|quietest} {hour|part} of the day , this .
{up before|even before} the birds {again|today} .
{coffee|tea} first . {then|after that} the world .
i dreamed {about a bus|i could fly|the river was talking} . {strange|it was nice} .
{another|a new} day , another {flat tyre|muddy boot|adventure} .
""", 'stretch yawn drink sky stand', time=('dawn', 'morning'))
say('evening', 'self friend', """
{there goes|say goodbye to} the {sun|light} .
{look at|will you look at} that sky .
{long day|that was a day} . {my feet agree|time to sit down} .
{red sky|a sky like that} . {good day tomorrow|dry tomorrow , then} .
{supper|dinner} {soon|time} , {i hope|surely} .
the {hills|trees|birds} go quiet {about now|at this hour} .
HILL turns {gold|pink|purple} just before it {goes|goes dark} .
""", 'sky look sit photo stretch', time='dusk', sky='clear')

# ---------------------------------------------------------------- the ground, by the kind of country
say('mud', 'self friend', """
{mud|it is all mud} . {always|forever} mud .
i {lost|left} a boot in BOG {last week|once|yesterday} . {it is still in there|never saw it again} .
BOG {ate|swallowed|took} {another|a whole} {boot|wheel|tractor} {last night|last spring|yesterday} .
there is {good|honest} mud and there is {bad|wicked} mud . BOG is {the bad kind|both} .
{someone|somebody} will be stuck in BOG by {lunch|dark|tea time} . {there always is one|i have the rope ready} .
the mud is {deeper|thicker} than it looks . {it always is|like some people} .
you learn to {walk|stand} {different|slower} in this .
{under that|under BOG} there is {a road|half a tractor} , they say .
""", 'crouch look kick stand point', land=('mud', 'wood', 'cold'))
say('mud', 'driver', """
{keep|stay} {left|right|to the high side} at BOG . {trust me|the middle has no bottom} .
low range before BOG , not {in it|after} .
{let some air out|drop your tyre pressure} {before the soft stuff|first} . {you will float|it helps} .
do not {stop|lift} in the {middle|deep part} . {whatever happens|keep her rolling} .
BOG has {no bottom|a mean streak} . {i have looked|ask anyone} .
{off to|heading for} BOG ? {i will get the rope|say hello to my boot} .
steady {foot|throttle} in the mud . {wheels spinning , you digging|spin and you sink} .
""", 'point talk fold', land=('mud', 'wood', 'cold', 'tea'), truck=('stopped', 'parked', 'again'))
say('woods', 'self friend', """
{smell that|you smell that} ? {fresh cut pine|sap and sawdust} .
these {trees|pines} were here before {any of us|the road} .
that {one|tree} is {older|wiser} than the {lot of us|two of us} .
{something|a deer} just moved {in there|by SPOT} .
{the woods|the trees} {creak|talk} when {it is about to blow|the wind gets up} .
{i heard|there is} a woodpecker . {he is working harder than me|busy fellow} .
you can get lost {ten steps|a stone's throw} from HOME .
""", 'look stand sky stroll', land=('wood', 'mud'))
say('woods', 'driver', """
{watch|mind} the {logs|stumps|roots} . {they do not move|they win every time} .
{timber|log} trucks come down {fast|heavy} here . {give them room|they cannot stop} .
the {short way|track} over HILL is {steep|rough} . {worth it , mind|pretty , though} .
{tree|a branch} down {near|past} SPOT . {go round by the top|you will see it} .
""", 'point talk', land='wood', truck=('stopped', 'parked', 'again'))
say('rock', 'self friend', """
{red dust|dust} in {my tea|everything|my teeth|the sandwiches} {again|as usual} .
{this rock|that ledge} is {older than bones|a million years old} , {they say|give or take} .
the rock glows at this hour . {really|look} .
the sand sings when it is hot . {really|listen} .
{i saw|there was} a {snake|lizard} the size of {my arm|a belt} {by SPOT|this morning} .
{nothing|not a thing} grows here {but goats|but stories|except thorns} .
{water|the river} {cut|made} all this . {imagine|with nothing but time} .
""", 'crouch look kick sky', land='rock')
say('rock', 'driver', """
slow is fast on the {ledges|rock} . {pick your line|look first , then drive} .
put your tyres on the high rocks , not between them .
keep your belly off the rock . {she will thank you|it is expensive} .
HILL looks {easy|flat} from here . {it is not|it lies} .
{want a view|for the view} ? {take|try} HILL . {mind the edge|do not look down} .
{lockers on|both lockers} before the ledges , {not halfway up|friend} .
""", 'point talk crouch', land='rock', truck=('stopped', 'parked', 'again'))
say('sea', 'self friend', """
{smell the salt|salt in the air} {today|tonight} .
the tide is {coming in|going out} .
the sea is {restless|calm|loud} {today|tonight} .
the {boats|fishermen} are {late|back early} today . {good catch|bad sign} .
{fish|prawns} for {supper|dinner} , {i think|if my luck holds} .
i could {listen to|watch} the sea {all day|for hours} . {some days i do|and get nothing done} .
{the gulls|the crabs} {stole|had} my {lunch|bread} {again|yesterday} .
""", 'look stand sit sky', land='coast')
say('sea', 'driver', """
{sand|the beach} is soft {today|past the rocks} . {low pressure|let some air out} , {keep moving|no sharp turns} .
{park above|stay above} the tide line . {ask my cousin why|the sea does not give trucks back} .
{going to|try} SPOT ? {go at sunset|best view on the coast} .
{the coast road|that road} is {all bends|narrow} . {horn at the corners|buses take the middle} .
""", 'point talk wave', land='coast', truck=('stopped', 'parked', 'again'))
say('tea', 'self friend', """
{two leaves and a bud|only the top leaves} . {all day long|my mother taught me that} .
the {hills|rows} look {combed|painted} {today|from here} .
{mist|cloud} {in the rows|over HILL} . {good for the leaf|the tea likes it} .
there was an {elephant|enormous elephant} by SPOT {last night|on tuesday} . {he ate the bananas|nobody argued with him} .
{leeches|the leeches} . {check your boots|i counted nine} .
the {factory|drying shed} smells {like heaven|of warm grass} {today|in the evening} .
""", 'look stroll crouch stand', land='tea')
say('tea', 'driver', """
{horn|sound your horn} {before|at} {every|each} bend . {buses do not slow down|the bus does not wait} .
elephants cross by SPOT {at dusk|at night} . they have right of way .
an elephant crosses by SPOT {at dusk|most nights} . let him .
{the ghat road|that road} is {steep and wet|all hairpins} . {low gear down|do not ride the brakes} .
{stop|come back} for {chai|a tea} . {best in the hills|on me} .
""", 'point talk wave', land='tea', truck=('stopped', 'parked', 'again'))
say('town', 'self friend', """
{market|market day} {tomorrow|today} . {onions are up again|bring a bag} .
{that dog|the brown dog} owns this {street|corner} . {we just rent it|ask him} .
{somebody|my neighbour} is {frying|cooking} {onions|something good} .
{the bus|the seven o'clock} is late . {water is wet|write that down} .
{cricket|a match} on the {green|radio} {later|tonight} .
more {scooters|weddings} than people this week .
too many {scooters|weddings|goats} this week .
""", 'look stand stroll talk', land=('town', 'tea', 'coast'))
say('town', 'driver', """
{slow|slowly} {in|through} town , {friend|please} . {children|goats} .
{mind|watch} the {cow|goat|dog} . {she will not move|she was here first} .
{you want|looking for} {SPOT|the lake} ? {straight on|left at the temple tree} , {then ask again|you cannot miss it} .
{petrol|diesel} ? {next to|behind} the {tea stall|market} .
""", 'point talk wave', land='town', truck=('stopped', 'parked', 'again'))
say('cold', 'self friend', """
{the tarn|the water} had ice on it {this morning|at dawn} .
{sheep|the sheep} look warm . {i should have been a sheep|lucky things} .
{clouds|weather} {below us|under our feet} . {imagine|not bad for a monday} .
{nothing between here|there is nothing between us} and the sky but {HILL|wind} .
the {peat|moss} {holds|remembers} every {footstep|wheel} .
""", 'look rub sky stand', land='cold')
say('cold', 'driver', """
{ice|there is ice} on {the shelf|HILL} . {gently|nothing sudden} .
{weather|cloud} comes in {quick|fast} up here . {if you cannot see , stop|turn back in time} .
the {grass|peat} looks {solid|firm} . {it is a sponge|it is lying} .
{warm up|come and warm up} {inside|by the stove} {after|when you are done} .
""", 'point talk rub', land='cold', truck=('stopped', 'parked', 'again'))

# ---------------------------------------------------------------- the truck that comes by
say('hello', 'driver', """
{hello|hello there|hey} !
{good|} morning !
{welcome|welcome back} to HOME !
{hey|oh} , {a visitor|visitors} !
{hello|hi} , {traveller|stranger} . {lost|lost again} ?
{nice to see|good to see} {a face|somebody} {out here|today} !
{over here|this way} !
{ah|oh} , {company|good company} .
""", 'wave talk', truck='stopped', time=('dawn', 'morning'))
say('hello', 'driver', """
{hello|hello there|hey|hi} !
{welcome|welcome back} to HOME !
{hey|oh} , {a visitor|visitors} !
{hello|hi} , {traveller|stranger|friend} . {lost|lost again|where to} ?
{nice to see|good to see} {a face|somebody} {out here|today} !
{evening|good evening} !
{all right|everything all right} in there ?
{stay|stop} a while , {if you like|no hurry here} .
""", 'wave talk', truck='stopped', time=('noon', 'afternoon', 'dusk', 'night'))
say('hello', 'driver', """
{there they go|there goes another one} !
{hey|hello} ! {have fun|good luck|safe travels} !
{go on , go on|keep it up} !
{slow down|steady} , {friend|you will miss the view} !
{waves are free|nice horn} !
""", 'wave look point', truck='passing')
say('truck', 'self friend', """
{someone|somebody} is coming . i can hear {it|the engine} .
{engine|a truck} , {out by|near} {FORD|SPOT|HILL} . {coming this way|hear it} ?
{dust|lights} on the road . {company|we have company} .
hear that ? {six cylinders|needs a service|not from here} .
""", 'look point stand', truck='far')
say('truck', 'self friend', """
{did you see|look at} that {thing|truck} go !
in a hurry , that one .
somebody is late {for something|again} .
{all noise|big wheels} , {no manners|small hat , i bet} .
{i want one|one day , one of those} .
that {suspension|engine} {is working hard|sounds happy|has a cough} .
""", 'look point fold laugh', truck='passing')
say('truck', 'driver self friend', """
{nice|good} {truck|machine|rig} . {proper|honest} {tyres|metal} .
does {she|it} climb ? HILL will tell .
will {she|it} {swim|float} ? FORD will tell .
what does {she|it} {drink|weigh} ? {too much , i bet|no , do not tell me} .
i had one {like that|just like it} {once|years ago} . {it is in BOG now|i miss it} .
{those tyres|that ground clearance} {will do|will get you up HILL} .
{good|that is a good} choice for {out here|these tracks} .
""", 'inspect talk look', truck=('stopped', 'parked', 'again'), rig='truck')
say('truck', 'driver self friend', """
{an old|a real old} jeep ! {my grandfather|my uncle} had one .
{no roof|no doors} , {no radio|no heater} , no problem .
they do not {make|build} them like that {any more|now} .
{that|she} will {start|run} when the {rest of us|new ones} are {rust|scrap} .
older than {me|HILL} , {and better looking|and still going} .
""", 'inspect talk look photo laugh', truck=('stopped', 'parked', 'again', 'passing'), rig='jeep')
say('truck', 'driver self friend', """
you brought {that|a sports car} {here|out here} ? {brave|bold} .
{low|very low} , {is it not|that} . {our stones are not|the road is not} .
{pretty|beautiful} . {give it an hour|the mud will love it} .
{how|so how} do you get {out of|into} it ? {with a rope|with help} ?
{somebody|someone} took a wrong turn at {the motorway|the racetrack} .
can i {hear it|sit in it} ? {just once|please} ?
""", 'inspect photo laugh talk look', truck=('stopped', 'parked', 'again', 'passing'), rig='sport')
say('truck', 'driver self friend', """
that is a big one . does it have stairs ?
{big|that is a big} one . did you bring a ladder ?
{you could|i could} live in {that|the back of that} .
{that|she} will pull {a house|half the forest} down .
{turns like|steers like} a {ship|barn} , {i bet|those} .
you can {hear|feel} it {coming|in your teeth} before you see it .
""", 'inspect look talk laugh', truck=('stopped', 'parked', 'again', 'passing'), rig='big')
say('truck', 'driver self friend', """
{no noise|not a sound} ! i {almost|nearly} jumped .
i did not {even|} hear you coming !
{electric|a battery one} . {where do you plug it in|long cable} ?
{quiet|so quiet} . {the deer will never know|the birds approve} .
it looks like {the future|a fridge} . {i like it|with wheels} .
{all that|so much} {pull|torque} from {nothing|a battery} . {hm|clever} .
""", 'inspect look talk photo', truck=('stopped', 'parked', 'again', 'passing'), rig='electric')
say('dirt', 'driver self friend', """
you {found|met} the mud , then .
what colour is it under {there|all that} ?
{half|most} of BOG is on your {doors|truck} .
now that is a proper dirty truck . {good|respect} .
{a wash|FORD} would do it good . {or not|leave it , it holds the doors on} .
been {playing|swimming} , i see .
""", 'inspect laugh talk look point', truck=('stopped', 'parked', 'again'), dirt='muddy')
say('dents', 'driver self friend', """
{ouch|oh dear} . {what did you hit|who won} ?
that {dent|corner} was not {there|like that} {before|this morning} .
a tree jumped out , {did it|hm} ?
the tree did not move , {did it|hm} ?
{it|she} has {character|stories} now .
{i know|there is} a {man|fellow} with a hammer {in|near} HOME . cheap , too .
the garage will {fix|straighten} that . {ask nicely|ten minutes} .
""", 'inspect crouch talk laugh', truck=('stopped', 'parked', 'again'), dmg='dented')
say('close', 'driver self friend', """
{hey|oi} ! {eyes on the road|watch it|people here} !
that was {close|too close} !
{my foot|my hat|my heart} ! {nearly|almost} !
are you {blind|crazy|asleep} ?
the brake ! the {middle|left} one !
{i am|we are} {walking|standing} here !
did you see that ? {no licence|no manners} .
unbelievable . drivers today .
i have not jumped like that {since school|in years} .
""", 'shrug fold point look kick', truck='close')
say('parked', 'self friend', """
{still|they are still} here . {maybe they like us|good company} .
do you think they are {asleep|having lunch} in there ?
nice of them to stay {a while|for tea} .
{should we|shall i} {offer them|bring them} some {tea|soup} ?
{engine is still ticking|the bonnet is warm} . {long drive , then|came a long way} .
""", 'inspect look sit talk drink', truck='parked')
say('again', 'driver friend', """
{you|look who it is} again ! {forgot something|missed us} ?
{back already|back so soon} ? {how was|did you try} {HILL|FORD} ?
{round and round|there and back} , {is it|like the bus} ?
{i was just|we were just} talking about you .
{still in one piece|still running} ! {good|i owe OTHER money} .
""", 'wave talk laugh', truck='again')
say('road', 'driver friend', """
{going to|try} FORD ? {cross where it ripples|slow and steady , make a small wave} .
{walk|look at} the water {first|before you drive it} . {if it is up to your knees , fine|to the waist , go home} .
the view from HILL is worth it . {second gear|take it slow} .
you should see HILL at this hour .
SPOT is {lovely|worth a look} , {if you have time|not far} .
test your brakes after the {ford|water} . {they forget|gently , twice} .
{HILL|that way} is {steeper than it looks|no joke} . {straight up , never across|low range} .
{take|keep} some {rope|water|biscuits} with you . {always|you never know} .
{if you get stuck|stuck} ? {winch|find a big tree} . {dig later|do not dig yourself deeper} .
""", 'point talk', truck=('stopped', 'parked', 'again'))

# ---------------------------------------------------------------- their work
say('work', 'self friend', """
{three|two} {signs|fences} to {mend|fix} and {one|half a} {hammer|day} .
{somebody|someone} {moved|knocked down} my sign {again|last night} . {with a truck|i saw the paint} .
i should {walk|check} the track to {SPOT|FORD} {later|before dark} .
{counted|i counted} {eleven|nine|six} deer {this morning|by SPOT} . {one of them counted me|new record} .
the {radio|logbook} {can wait|says nothing new} .
{lost property|the lost box} : {four|three} hub caps , one {boot|sandal} .
""", 'look stroll crouch phone fold', job='ranger')
say('work', 'driver', """
{stay|keep} on the {tracks|marked tracks} , please . {the ground remembers|the frogs thank you} .
{there are|we have} {beacons|survey beacons} out there . {find them all|OTHER hid them well} .
if you need {help|anything} , ask . {i am always here|always here , except lunch} .
""", 'talk point wave', job='ranger', truck=('stopped', 'parked', 'again'))
say('work', 'self friend', """
where did i {put|leave} the {ten|thirteen|small hammer} ? {it is always the ten|it has legs} .
{there is|always} one bolt {left over|too many} . {always|probably fine} .
{this|that} engine is {older|louder} than {me|OTHER} . {and it leaks|and still runs} .
{grease|oil} {in my hair|on my lunch} {again|today} .
righty tighty . {works every time|science} .
hit it with the big one . {works every time|science} .
{do not touch that|nobody touch that} . {the paint is wet|it is hot} .
""", 'crouch look shrug kick', job='mechanic')
say('work', 'driver', """
{bring|roll} {her|it} {in|round} , {i will have a look|the garage is open} .
{sounds|that sounds} like {a loose belt|the exhaust|your left rear} . {want me to look ?|or a cat .}
{tyres|your tyres} are {hard|too hard} for {this ground|out here} . {let some out|twenty is plenty} .
when did you last {change|check} the oil ? {honestly|do not lie to me} .
{new springs|big tyres} and she would {go anywhere|climb HILL backwards} .
""", 'inspect talk point crouch', job='mechanic', truck=('stopped', 'parked', 'again'))
say('work', 'self friend', """
measure twice , cut once . {then swear|then tea} .
{saw needs|the blade needs} {sharpening|oil} {again|before noon} .
{sawdust|there is sawdust} in my {tea|boots|beard} . {adds flavour|normal} .
{forty|sixty} {logs|planks} by {friday|tonight} . {the boss is an optimist|my back disagrees} .
{ten fingers|still ten fingers} . {good day|so far , so good} .
""", 'stretch look sit rub', job='sawyer')
say('work', 'self friend', """
{milk is|the milk is} {low|nearly out} . {typical|send somebody for more} .
{ginger|more ginger} today . {it is that kind of weather|good for the throat} .
{who took|where is} my {good|big} {spoon|kettle lid} ?
{forty|thirty} cups {since|before} {sunrise|ten} . {my arm knows|not bad} .
{one more|just one more} pot . {i say that every hour|then i sit} .
""", 'stand drink look rub', job='seller')
say('work', 'driver friend', """
{chai|tea} ? {hot|fresh} and {strong|sweet} ! {two minutes|sit , sit} .
{first cup|one cup} {is on me|and you will stay for three} .
{sugar|ginger} ? {silly question|say yes} .
{sit|come , sit} . {the road can wait|the road is not going anywhere} .
you look like {you need|someone who needs} {chai|a tea} .
{biscuit|a biscuit} with that ? {dip it , three seconds|they are fresh , more or less} .
""", 'wave talk point', job='seller')
say('work', 'self friend', """
{the goats|my goats} are {on the roof|in the beans} {again|as usual} .
{the well|the pump} needs {fixing|a new rope} . {it always does|tomorrow} .
{washing|the washing} {will never dry|is nearly dry} .
{my mother in law|my sister} is {coming|visiting} {on friday|this week} . {pray for me|sweep the yard} .
{the roof|that roof} {leaks|leaks in the corner} . {cheaper than a shower|i put a pot under it} .
""", 'look stand stroll fold', job='villager')
say('work', 'self friend', """
{my|this} {map|phone} says {we are|i am} in {the sea|a lake} .
{two|three} more days {of walking|on the road} , {i think|if my boots agree} .
{this pack|my bag} gets {heavier|bigger} {every day|by itself} .
i {came for|only came for} {a weekend|one night} . {that was a month ago|in march} .
{postcards|i should write postcards} . {dear mother , mud|to whom , though} ?
""", 'look phone sit stretch photo', job='traveller')
say('work', 'self friend', """
{one more|half a} {basket|row} before {lunch|the rain} .
my {back|hands} know every row {by name|here} .
{the leaf|this leaf} is {good|tender} {this week|today} .
{the supervisor|OTHER} {counts|weighs} with a heavy thumb , {i swear|everyone knows it} .
""", 'stretch rub crouch look', job='picker')
say('work', 'self friend', """
{the bus|that bus} is {late|a rumour|a legend} .
{ten minutes|five minutes} , {it said|they said} . {an hour ago|yesterday} .
i could have {walked|crawled} {there|home} by now .
is that the bus ? {no . a cow|no} .
{next time|tomorrow} i {take the donkey|leave earlier} .
""", 'look phone sit kick stroll', job='waiting')
say('work', 'driver', """
are you {the bus|going my way} ? {worth asking|no . pity} .
{room for one more|got a spare seat} ? {i am small|i brought snacks} .
if you see a bus , tell it i am still here .
""", 'wave talk point', job='waiting', truck=('stopped', 'parked', 'again'))

# ---------------------------------------------------------------- who they are
say('self', 'self friend', """
{one good song|the right song} and any road {is short|is a holiday} .
i have had a tune in my head {all day|since dawn} . {help|do not ask me to sing} .
{my cousin|my friend} is getting married {in june|again} . {i must learn to dance|third time} .
{no signal|one bar} . {peace|and yet i keep looking} .
{somebody|someone} should open a {record shop|cinema} {here|at SPOT} . {i would go|both of us would go} .
i miss the city . {a little|only the food} .
i do not miss the traffic . {not once|not even a little} .
""", 'phone dance look stand', me='arjun')
say('self', 'self friend', """
i am going up HILL {tomorrow|before breakfast} . {who is coming ?|try and stop me .}
up is the only direction .
the top is where the {air is|sandwiches are} best .
{fell off|i fell off} {a rock|HILL} once . {bounced|best day of my life} .
{sitting still|standing around} makes me {itch|nervous} .
{three|two} peaks in {one day|a day} . {my knees are writing a complaint|ask me how} .
{ropes|maps} are for people who {plan|worry} .
""", 'stretch look sky point', me='freya')
say('self', 'self friend', """
{an axe|a good axe} {outlives|knows} its {owner|master} .
my dog {bear|bruno} chased a fox {today|last night} . the fox won .
my dog {bear|bruno} made friends with a {fox|badger} . they share the porch now .
{chop your own wood|cut your own wood} and it warms you twice .
{people|folk} talk too much . {trees do not|not me} .
{soup|there is soup} on the {stove|fire} . {it is always soup|it was elk} .
{i built|built} that {cabin|table} {myself|with my father} . {it leans|the door sticks} .
""", 'stand fold sit look', me='tomas')
say('self', 'self friend', """
{according to|by} my {notes|list} , {we are behind|today is tuesday} .
i made a {list|chart} . {nobody read it|of course i did} .
if people {wrote things down|labelled things} , {i could rest|imagine} .
{twelve|eleven} minutes {early|ahead} . {good|write that down} .
the {map|survey} is wrong {here|by SPOT} . {by four metres|i measured} .
these shoes were a mistake . {i stand by them|noted} .
""", 'phone look fold point', me='amara')
say('self', 'self friend', """
a truck walks into a bar . no , wait . {i forget the end|it had to be towed} .
why did the truck cross the {road|river} ? {it had to be towed|no brakes} .
i {got|have} a {photo|picture} of a {kingfisher|heron} {eating|stealing} {a sandwich|my lunch} . {want to see|proof} ?
{the light|this light} is {perfect|too good} . {nobody move|hold that face} .
{i ran|ran} {here|round SPOT} {this morning|before breakfast} . {something was chasing me|on purpose} .
{two thousand|nine hundred} photos {of birds|today} . {four are good|one is not blurry} .
what is brown and sticky ? a stick .
knock knock . it is mud . it is always mud .
""", 'photo laugh look phone', me='kenji')
say('self', 'self friend', """
{my knee|the knee} says {rain|snow|trouble} . {it is never wrong|it beats the radio} .
{thirty|forty} years {here|out here} . {never|and never} seen {a year like it|the same day twice} .
{when i was|back when i was} {young|your age} we {pushed|carried} the trucks {home|up HILL} .
the flood of {seventy nine|eighty four} . now that was weather .
the winter of {seventy nine|eighty four} . now that was a winter .
{young people|you lot} and your {winches|phones} . {we had rope and swearing|we had a horse} .
i {knew|remember} HILL when it was {smaller|only a hill} .
""", 'stand fold sit rub look', me='walter')
say('self', 'self friend', """
if you squint , the {hills|clouds} look like whales .
if you stand still , the {hills|clouds} move .
i {drew|sketched} {FORD|HILL|SPOT} {today|again} . {the water never sits still|it came out blue} .
do rivers get tired ?
does the river know where it is going ?
{somewhere|right now} {it is snowing|somebody is asleep} . nice thought .
i found a {stone|feather} today . {this one is warm|it looks like a tooth} .
i collect a stone from every ford . {this one is warm|they do not mind} .
the sky is the colour of {tin|old jeans|milk|a plum} .
""", 'sky look crouch sit photo', me='nina')
say('self', 'self friend', """
{an engine|a good engine} {tells you|will tell you} {everything|what is wrong} . {just listen|people do not} .
{i once|once i} {fixed|rebuilt} a gearbox with {a spoon|a belt buckle} . {still running|do not try it} .
slow is smooth . smooth is quick .
slow hands , good work .
{my father|my old man} {drove|had} a {bus|lorry} . {i learned to swear in third gear|never once late} .
{everything|anything} can be {fixed|mended} . {almost|except yesterday} .
{radio|jazz} and a {workbench|warm engine} . {that is all i need|heaven} .
""", 'stand crouch fold look', me='marcus')
say('self', 'self friend', """
so bored . is that a tree ? {wow|another one|amazing} .
{nothing|literally nothing} {happens|ever happens} here . {i love it|help} .
{this song|this one} is {so good|better than people} . {you would hate it|no , you cannot hear it} .
my battery is {at nine|dying} . {goodbye , world|do not panic|i am panicking} .
{fine|okay fine} , {the view is nice|i like it here} . {tell no one|do not make a thing of it} .
{who even|who} {drives|comes} here {for fun|on purpose} ? {weirdos|respect} .
""", 'phone kick dance yawn shrug', me='zoe')
say('self', 'self friend', """
{cardamom|a little cardamom} . {that is the secret|tell nobody} .
{did you see|how about} the {match|last over} ? {robbed|we were robbed|what a catch} .
every problem is {better|smaller} after {lunch|rice} .
{my wife|my aunt} says i talk {too much|in my sleep} . {in recipes|she is right} .
{hungry|are you hungry} ? {i am always hungry|there is rice} .
{one day|someday} i will {open|have} a {place|little restaurant} {by SPOT|with six tables} . {no menu , just trust|you will all come} .
""", 'drink sit look stand', me='ravi')

say('self', 'self friend', """
{learned|i am learning} the {guitar|harmonica} . {three chords|two songs} . {the dog left|the goats like it} .
{coffee|good coffee} and {an empty road|a full tank} . {that is a morning .|what more ?}
{somebody|the bus driver} sang {all the way|to every stop} {yesterday|today} . {not bad|flat , but happy} .
""", 'phone dance look stand drink', me='arjun')
say('self', 'self friend', """
{slept|i slept} on HILL {last night|once} . {cold|no tent} . {perfect|the stars were loud} .
{one more|just one more} hill . {i always say that|then lunch} .
{swam|i swam} in {the river|a lake} at {dawn|sunrise} . {everybody should|you wake up} .
""", 'stretch look sky point', me='freya')
say('self', 'self friend', """
{thirty|forty} cuts to the {log|trunk} . {no hurry|the tree had no hurry either} .
this beard is {warmer|older} than any {hat|coat} .
birch burns fast , oak burns long . {like people|write it down} .
""", 'stand fold sit look', me='tomas')
say('self', 'self friend', """
{three|two} things {left|still} on the list . {then four|then a new list} .
we meet at nine . nine means nine .
noon means five to noon .
{my|this} pen has outlived {four|three} bosses . {and counting|good pen} .
""", 'phone look fold stand', me='amara')
say('self', 'self friend', """
{bird|rare bird} . there . no , there . gone .
i waited {an hour|all morning} for one bird . {worth the wait|it was a leaf} .
{i told|told} the {heron|crow} a joke . {nothing|tough crowd} .
{marathon|a long run} on {sunday|saturday} . {today i rest|today , biscuits} .
""", 'photo laugh look stretch', me='kenji')
say('self', 'self friend', """
a storm is coming . {i smell it|my hip says so} . {or somebody is cooking|write it down} .
{had|i had} a mule once . better brakes than a truck .
i had a mule once , duchess . {stubborn|clever} . i miss her .
a map ? {i am the map|the map asks me} .
""", 'stand fold sit rub look', me='walter')
say('self', 'self friend', """
the {river|wind} said my name . i said it back .
{moss|this moss} is a tiny forest . {look closely|somebody lives there} .
i am painting the {fog|rain} . {it is all grey|nineteen greys} . {beautiful|so far} .
""", 'sky look crouch sit photo', me='nina')
say('self', 'self friend', """
a clean spanner means a quiet day .
clean hands mean trouble .
{i talk|yes , i talk} to engines . {they answer|better than some people} .
{bearings|wheel bearings} . {nobody thanks a bearing|until they go} .
""", 'stand crouch fold look', me='marcus')
say('self', 'self friend', """
{saw|i saw} a {deer|cow} . {it judged me|we had a moment} . whatever .
{my playlist|the playlist} for {mud|this place} is {eleven hours|all bass} . {you are welcome|perfect} .
who needs {sleep|breakfast} ? {me|i do} . obviously .
""", 'phone kick dance yawn shrug', me='zoe')
say('self', 'self friend', """
{twenty minutes|patience} , that is the secret of onions . people rush onions .
{my grandmother|my mother} could smell when the rice was ready . {i use a clock|magic} .
mango season is coming . {cancel everything|then we are all friends} .
""", 'drink sit look stand', me='ravi')
say('people', 'self friend', """
{people|visitors} always ask about the bears . nobody asks the bears .
{people|visitors} always ask the way . i send them to SPOT .
{somebody|someone} left a glove on the {fence|wall} . {it waves|third day now} .
{everybody|everyone} here knows {your name|what you had for lunch} . {nice . mostly|terrible . and nice} .
{the new|that new} {fellow|one} at SPOT {never says a word|waves with both hands} . {i like that|odd} .
""", 'look talk stand fold')
answer('people', """
sounds like {home|this place} . {i would not change it|poor bears} .
{was it|is it} {yours|you} ? {be honest|i will not tell} .
{i noticed|i saw that too} . {i said nothing|strange times} .
""")
say('small', 'self friend', """
{what a|now that is a} {quiet|nice|slow} {day|hour} . {long may it last|somebody touch wood} .
{listen|listen to that} . {nothing|no engines} . {lovely|for now} .
{i could|you could} {get used to|grow old in} {this|this place} .
{time|the time} goes {slow|sideways} {here|today} . {good|no complaints} .
{if in doubt|when in doubt} , {tea|sit down} .
""", 'stand look sit sky fold')
answer('small', """
{do not|you should not} say that {out loud|too loud} . {something will break|now it will rain} .
{true|very true} . {pass the biscuits|and it is only noon somewhere} .
{it is|yes , it is} . {shh|do not spoil it} .
""")

# ---------------------------------------------------------------- talk between two of them
say('greet', 'friend', """
{so|well} , OTHER . {sleep well|how is the back|any news} ?
OTHER ! {there you are|just who i wanted} .
{all right|how goes it} , OTHER ?
{you look|OTHER , you look} {tired|cold} . {rough night|too much work} ?
you look cheerful , OTHER . suspicious .
""", 'talk look laugh wave', with_='friend')
say('news', 'friend', """
{did you hear|OTHER , did you hear} about {the truck in BOG|the noise last night|FORD|the wedding|the goat on the roof} ?
{have you heard|OTHER , have you heard} {the latest|what happened at SPOT} ?
{guess|OTHER , guess} {who i saw|what i found} {today|by SPOT} .
""", 'talk look', with_='friend')
say('remember', 'friend', """
{remember|OTHER , remember} when {we got lost|you fell in|it snowed in may|we carried that piano} near {SPOT|FORD} ?
{remember|do you remember} the {old bridge|big flood|summer it never rained} , OTHER ?
""", 'talk look laugh sit', with_='friend')
say('rather', 'friend', """
{would you rather|OTHER , would you rather} {fly|be a bear|live on HILL} or {swim|be a truck|live by the sea} ?
{if you|OTHER , if you} could {go anywhere|be any animal|have any truck} , {what then|which} ?
""", 'talk look', with_='friend')
say('borrow', 'friend', """
{can i|OTHER , can i} borrow your {hat|good spanner|phone|boots|umbrella} ?
{lend me|OTHER , lend me} {ten|a match|your coat} ? {till friday|only till tomorrow} .
""", 'talk shrug', with_='friend')
say('plan', 'friend', """
{you and me|OTHER , you and me} , HILL , {tomorrow|on sunday} . {yes ?|what do you say ?}
{shall we|OTHER , shall we} {go fishing|walk to SPOT|get something to eat} {later|after this} ?
{come|OTHER , come} and see {what i found|the light} by SPOT {later|this evening} .
""", 'talk point', with_='friend')
say('wonder', 'friend', """
{what are you|OTHER , what are you} {looking at|thinking about|grinning at|humming} ?
is it just me , or {is it cold|does it smell of smoke|is that cloud following us} ?
{is it|OTHER , is it} {monday|lunch time} {already|yet} ?
{why|OTHER , why} is there a {boot|spoon} {in the tree|on the roof} ?
""", 'talk look sky', with_='friend')
say('story', 'friend self', """
{they say|my grandmother said} there is {a truck|a bus} at the bottom of {BOG|FORD} . {lights still on|on quiet nights it hoots} .
{a man|a fellow} once {drove|walked} from {SPOT|HOME} to HILL {backwards|in a storm} . {for a bet|for a sandwich} .
{somebody|someone} buried {gold|a motorbike} near SPOT , {they say|the story goes} . {i have dug|keep walking} .
{there is a bear|a big cat lives} {up|out} by HILL . {old , fat and polite|i have seen the prints} .
{lightning|the lightning} hit {the mast|that tree} {twice|three times} . {the tree won|it hums now} .
""", 'talk point look sit')
say('joke', 'friend', """
what do you call a truck with no {wheels|engine} ? a shed .
i asked the {goat|dog} . {he said no|he said ask OTHER} .
you cook like you {drive|sing} , OTHER . {badly , but with feeling|too fast} .
who says i am lost ? i am exploring .
who says i am lazy ? i am saving energy .
""", 'laugh talk shrug')
say('food', 'self friend', """
i could eat a horse . sorry , horse .
i could {eat|murder} a sandwich . {two , even|or three} .
who has biscuits ?
is there any soup left ?
is it lunch yet ? {i say yes|it feels like it} .
the best {bread|soup} comes from HOME .
good soup is the kind you did not cook .
{tea|coffee} {fixes|solves} {most things|everything but tyres} .
""", 'sit drink look rub')
say('animals', 'self friend', """
{a heron|the heron} stood {by FORD|on the bank} all morning {|, like a judge} .
{a fox|the fox} {looked|looked right} at me . {we agreed to say nothing|cheeky} .
{the crows|those crows} {know something|are planning something} .
{an ant|ants} {carried off|stole} {a crumb|my biscuit} . {respect|look at him go} .
{frogs|the frogs} {were loud|had a party} last night .
is that an eagle ? {no . a big crow|yes . look at that} .
""", 'look crouch point sky photo')
say('dream', 'self', """
{hm hm hm|la la la} .
{where was i|what was i doing} ? {oh yes|no idea} .
{one two three|now then} . {hm|right} .
note to self : {buy socks|ring mother|new boots} .
if i had a boat , i would be there by now .
{do not|must not} forget the {milk|keys|rope} .
did i leave the {stove on|gate open} ?
{lovely|nice} {spot|and quiet} , this .
""", 'stand look sky kick stroll dance')

# ---------------------------------------------------------------- going for a drive, and back from one
say('drive', 'self friend', """
{off to|just going to} {SPOT|HILL|FORD} . back {by supper|before dark|in an hour} .
{right|well} . {the keys|where are the keys} . {ah , here|in my other coat} .
{time to|let us} {see what she can do|blow the dust off her} . {SPOT|HILL} {and back|it is} .
{i need|the truck needs} {a run|some air} . {SPOT|FORD} , then .
{somebody has to|i will go and} check the track to {SPOT|FORD|HILL} .
{SPOT|HILL} is {calling|not going to visit itself} .
""", 'drive')
say('drive', 'friend', """
{taking|i am taking} the truck to {SPOT|HILL|FORD} , OTHER . need anything ?
{coming|OTHER , coming} ? {no|suit yourself} . {SPOT|HILL} , then . {i will wave|more biscuits for me} .
{if i am|OTHER , if i am} not back from {SPOT|FORD} by dark , {bring the rope|you can have my hat} .
""", 'drive', with_='friend')
say('drive', 'self friend', """
{made it|there and back} . {only stalled twice|not a scratch|one new noise} .
{what a|now that was a} {drive|road} . {my back|my teeth} will {remember|never forgive me} .
{the mud|that mud} at BOG {got deeper|nearly had me} . {low range|momentum} , {that is all|as always} .
{SPOT is|HILL is} still there . {i checked|good to know} .
""", 'stretch stroll talk drink', last='drive')

# ---------------------------------------------------------------- at the wheel
say('wheel', 'wheel', """
{open road|nobody about} . {this is the life|lovely} .
{window down|elbow out} . {sing if you like|la la la} .
{SPOT|HILL} , {here we come|not far now} .
{listen to|hear} her {purr|hum} . {good girl|sweet as a nut} .
""", 'cruise push', ahead='open', going='rolling')
say('wheel', 'wheel', """
{slow in|slow in , fast out} . {that is all|there we go} .
{horn|a little horn} , {just in case|there is always a bus} .
{brake first|brakes , then turn} . {never both|like so} .
{eyes|look} {where you want to go|through the bend} .
""", 'ease horn', ahead='bend', going='rolling')
say('wheel', 'wheel', """
{low range|low range , second gear} . {let her walk|up we go} .
{come on|up you go} , {old girl|my beauty} . {nearly there|do not look down} .
{straight up|straight at it} . {never across|no stopping now} .
{steady foot|easy on the gas} . {spin and you slide|grip , grip} .
""", 'low', ahead='climb', going='rolling')
say('wheel', 'wheel', """
{low gear down|let the engine hold her} . {off the brakes|feet off the pedals} .
{slowly|gently} down . {the hill is in no hurry|gravity is free} .
{nose straight|straight down} . {no sliding sideways|that is it} .
""", 'ease low', ahead='descent', going='rolling')
say('wheel', 'wheel', """
{low range|lockers on} . {now do not stop|and keep rolling} .
{do not lift|keep her moving} . {do not lift|whatever happens} .
{here comes|hello again ,} BOG . {hold on|be nice} .
{high side|stay on the high side} . {not the middle|the ruts lie} .
{a bit of speed|momentum} , {a bit of luck|then patience} .
""", 'low push', ahead='mire', going='rolling')
say('wheel', 'wheel', """
{walking pace|slow and steady} . {small wave|push the wave , do not chase it} .
{how deep|is it deep} ? {we will find out|up to the hubs , i say} .
{do not|never} {stop|change gear} in the middle . {straight across|there} .
{feet up|mind your feet} . {in we go|here comes the river} .
""", 'wade', ahead='water', going='rolling')
say('wheel', 'wheel', """
{pick a line|left wheel on the high rock} . {crawl|no hurry} .
{one wheel at a time|inch by inch} . {there|good} .
{that sound|that bang} was {the sump|nothing} . {probably|i hope} .
""", 'low', ahead='ledge', going='rolling')
say('wheel', 'wheel', """
{people|somebody} ahead . {slow down|gently now} .
{mind|careful} , {folk on the track|children about} .
{morning|hello there} ! {coming through|do not mind me} !
""", 'ease horn yield', ahead='folk', going='rolling')
say('wheel', 'wheel', """
{after you|you first} , friend . {i have all day|no hurry} .
{room for two|breathe in} . {just about|mind the mirrors} .
{who is this|here is somebody} ? {nice truck|give them room} .
{pull in|i will pull in} and let them by .
""", 'yield horn ease', ahead='rival', going='rolling')
say('wheel', 'wheel', """
{stuck|properly stuck} . {back a bit|rock her} . {and again|gently} .
{do not dig|no spinning} . {back out the way we came|reverse , new line} .
{nobody saw|if anybody asks} , {this is a picnic|i meant to stop here} .
""", 'back low', going='stuck')
say('wheel', 'wheel', """
{well|right} . {we are|i am} part of BOG now .
BOG one , {me|truck} nothing . {for now|back a bit} .
""", 'back low', going='stuck', ahead='mire')
say('wheel', 'wheel', """
{here we are|there} . {SPOT|HILL} . {told you|worth every bump} .
{engine off|handbrake on} . {listen to that|five minutes} .
{what a view|look at that} . {worth it|every time} .
{right|well} . {home , then|back before the soup goes cold} .
""", 'park home', going='there')

# ---------------------------------------------------------------- what they are busy with, as they do it
for act, text in {
    'stretch': """{oof|ah} . {that is better|everything clicks} .\n{arms up|and down} . {doctor's orders|feels good} .""",
    'sit': """{five|just five} minutes . {nobody saw me|then back to it} .\n{oh , my feet|that is better} .""",
    'drink': """{still hot|gone cold again|just right} .\n{good|proper} {tea|stuff} , this .""",
    'phone': """{one bar by the gate|no signal by the wall} . {typical|try again} .\n{hello|hello ?} {can you hear me|mother , is that you} ?""",
    'photo': """{hold still|smile} , HILL .\n{one more|just one more} . {got it|perfect} .""",
    'crouch': """{fresh tracks|these tracks are fresh} . {off to FORD|an hour old|a deer , i think} .\n{hm|now then} . {that is new|who dropped this} .""",
    'kick': """{goal|and he scores} !\n{take that|off you go} , stone .""",
    'dance': """{nobody is watching|nobody saw that} . good .\n{hm hm|la la} , {hm hm|la la} .""",
    'yawn': """{sorry|excuse me} . long night .\n{i need|time for} {my bed|a nap} .""",
    'rub': """{come on , hands|wake up , fingers} .\n{brr|ooh} . {fresh|bit nippy} .""",
    'stroll': """{just|only} {stretching my legs|having a look round} .\n{off to see|i will go and see} about {the gate|that noise} .""",
    'sky': """{look at that one|that cloud} . {a duck|a boot|a truck} .\n{no|not a} plane {today|in sight} .""",
}.items():
    say('doing', 'self friend', text, act)

# ---------------------------------------------------------------- answers, by what was just said to them
answer('weather', """
{tell me about it|you say that every day} .
good for the ground , at least .
bad for the washing , though .
could be worse . could be snowing sideways .
it was worse last year . remember march ?
{my boots|my bones} agree with you .
{give it ten minutes|wait an hour} . {it changes|you will see} .
you should have {brought a hat|worn the other boots} .
{i like it|i do not mind it} . {it keeps the crowds away|suits my mood} .
""")
answer('night', """
{shh|listen} . {there|there it is again} .
you and your stars . {go to bed .|which one is that ?}
{my grandmother|my father} knew all their names . i know two .
the bright one is a planet . {i think|or a plane} .
{in a minute|soon} . {it is too nice to sleep|one more look} .
""", acts='sky look yawn laugh')
answer('morning', """
{morning|good morning} , OTHER . {barely|if you say so} .
{do not talk to me yet|not yet} . {tea|coffee} first .
you are very cheerful . {stop it|it is unnatural} .
how are you awake ?
{i have been up|up} since {four|five} . {the goat|the cold} .
""", acts='yawn stretch drink talk')
answer('evening', """
it really is something , that .
{sit|come and sit} . {watch it go|we have earned it} .
yes , supper . {i smell onions .|whose turn is it ?}
""", acts='sky sit look talk')
for k in ('mud', 'woods', 'rock', 'cold', 'sea', 'tea', 'town'):
    answer(k, """
{that|this place} {never changes|has a mind of its own} .
ha . ask the last one who {drove|walked} {there|out} .
{true|too true} . {and people come here for fun|you get used to it} .
i would not live anywhere else . {most days|ask me in winter} .
nowhere better . most days .
{says who|who told you that} ? {i was there|OTHER , you made that up} .
""")
answer('truck', """
{big|nice} wheels . {no idea how to use them|small brain , i bet} .
{i heard it|i saw it} {before you did|a mile off} .
you would {crash|dent} it in {a week|five minutes} . be honest .
i would {crash|dent} it in {a week|five minutes} . and love it .
{wave|go on , wave} . {be nice|they look lost} .
{another one|here we go} for BOG . {get the rope|i give them ten minutes} .
""", acts='look point laugh talk fold')
answer('hello', """
{who was that|do we know them} ? {no idea|nice hat} .
{you wave at everyone|you know everybody} . {it is free|one day one will stop} .
""", 'truck', 'wave laugh talk')
answer('dirt', """
{that will|it will} {brush off|dry} . {in spring|by christmas} .
{looks better|better} like that . {hides the dents|honest dirt} .
""", acts='laugh look shrug')
answer('dents', """
{i can|we can} {hammer that out|fix that} . {roughly|in an afternoon} .
it is only metal . metal bends .
""", acts='shrug talk crouch')
answer('close', """
{are you all right|you all right} ? {sit down a minute|breathe} .
did you get the number ?
you should have seen your face ! {sorry|not funny , i know} .
{i saw|we all saw} . {madman|no manners at all} .
""", acts='talk fold laugh')
answer('parked', """
{let them|leave them} be . {everyone needs a rest|they look peaceful} .
{take them|go and offer them} {a tea|a biscuit} , then .
{maybe|perhaps} they {ran out of petrol|are lost} . {again|poor things} .
""", acts='look talk shrug drink')
answer('work', """
{want|do you want} a hand {with that|or shall i watch} ?
{leave it|it can wait} {till tomorrow|for a minute} . {sit|have a tea} .
{you work|OTHER , you work} too hard . {somebody has to|not true , but it sounds nice} .
{hm|ha} . {rather you than me|glad it is not me} .
have you tried {asking it nicely|hitting it|the other one} ?
that is what you said {yesterday|last week} .
""")
answer('self', """
{you are|you are really} {strange|something else} , OTHER . {never change|i mean it kindly} .
{tell me more|go on} . {or do not|i have all day} .
{really|is that so} ? {i did not know that|you never said} .
{ha|haha} ! {of course you did|that is so you} .
{i believe|i almost believe} you . {almost|the dog does not} .
{me too|same here} , {actually|do not tell anyone} .
hm . i would rather have {stayed in bed|had soup} .
""")
answer('greet', """
{slept|i slept} like a {log|cat} . and you ?
{not bad|cannot complain} . you ?
cannot complain . nobody would listen .
{ah , OTHER|there you are} . {sit down|you are late|i saved you some tea} .
{tired|just tired} . {the dog snores|i was up with the stars} .
me ? {i am always cheerful|i have a secret} .
""")
answer('news', """
{no|not yet} . {tell me|go on , tell me} .
{again|not again} ? {that is the third time|poor thing} .
{i heard|i heard it} . {twice|from three people , all different} .
{who|what} ? {do not leave me hanging|this had better be good} .
{everyone has heard|old news} , OTHER .
""", acts='talk look laugh shrug')
answer('remember', """
{of course|how could i forget} ! {we walked for hours|you cried|we ate the last biscuit} .
how could i forget ? i still have the scar .
{that was you|no , that was you} . i was {in front|holding the rope} .
{those were|now those were} the days . {cold ones|mostly wet} .
{no|not a thing} . {and i am happier for it|tell it again} .
""", acts='laugh talk look sky')
answer('rather', """
{a bear|be a bear} . {no question|they sleep all winter} .
{fly|a bird} . {obviously|and never walk that hill again} .
{by the sea|the sea} . {no mud|think of the fish} .
{here|right here} . {but with better soup|with fewer flies} .
{an old jeep|a truck} . {easy to feed|obviously} .
{can i think about it|hard one} ? {ask me after lunch|you first} .
""", acts='talk look sky laugh')
answer('borrow', """
{no|not again} . {you still have the last one|remember the ladder} .
{all right|yes , all right} . {but i want it back|bring it back this time} .
what for ? {no , do not tell me|the answer is no} .
{take it|here , take it} . {it never fitted me|you need it more} .
""", acts='shrug talk laugh fold')
answer('plan', """
{yes|all right , yes} . {but you carry the bag|if it does not rain} .
{not tomorrow|another day} . i have {fences to mend|bad knees} .
{i will|good , i will} bring {the biscuits|the rope|a hat} .
will there be food ? then yes .
is there a hill in it ? then no .
{you said that|we said that} last {week|sunday} . {and it rained|you never came} .
""", acts='talk shrug look stretch')
answer('wonder', """
{it is just you|just you} . {it always is|drink some water} .
{nothing|just thinking} . {about lunch|leave me alone} .
{now that you say it|hm} . {yes|i thought it was my cooking} .
{do not ask|long story} . {there was a goat|it was windy} .
{it is tuesday|tuesday} , {i think|all day} .
""", acts='look talk shrug sky')
answer('story', """
{rubbish|nonsense} . {tell it again|good story , though} .
my uncle saw it . he was also asleep .
my aunt was there . she never lies .
{every year|each time} that {story|bear} gets bigger .
{do not|please do not} say that {after dark|when i have to walk home} .
and nobody looked ? {somebody should|not me} .
""")
answer('joke', """
{terrible|awful} . {another one|absolutely terrible} .
{ha|haha} ! {stop|my ribs} .
i heard that one when {walter was young|the hills were small} .
{do not|please do not} give up the day job .
""", acts='laugh shrug talk fold')
answer('food', """
{now you|great , now you} made me hungry .
there is {bread|an apple|half a sandwich} . share ?
i have half a sandwich . do not tell zoe .
you just ate . i saw you .
{soup . the answer is always soup|rice . the answer is always rice|chai . the answer is always chai} .
""", acts='talk laugh drink sit')
answer('animals', """
{do not feed it|you fed it , did you not} . {it will never leave|look at that face} .
{smarter than|better manners than} {most drivers|some people} .
{where|where is it} ? {i never see them|oh . there} .
did you name it ? {i called it steve|please say no} .
""", acts='look point laugh photo')
answer('doing', """
{comfortable|all right} there ?
{good idea|now i want to} . {me too|budge up} .
{you do that|you did that} {every day|all morning} .
{need a hand|want company} ?
""")
answer('drive', """
{bring back|get} {milk|bread|my ladder} , {will you|if you pass the shop} .
{mind|watch out for} BOG . {i am not pulling you out again|low range , remember} .
{do not scratch it|not too fast} . {i just washed it|i know how you drive} .
{have fun|drive safe} . {wave from HILL|call if you get stuck} .
{again|you just got back} ? {you and that truck|must be nice} .
""")
answer('dream', """
{what|pardon} ? {you are mumbling|say that again} .
{you are talking|talking} to yourself {again|, OTHER} .
""", acts='look laugh')
answer('road', """
{no|not that way} . {round by SPOT|the other side} is {better|dry} .
{good advice|true} . {i ignored it once|learned it the hard way} .
""", acts='point talk')
answer('again', """
{they like it here|told you they would be back} .
you owe me {five|a tea} .
""", 'truck', 'laugh talk wave')
BYE = ["""
{right|well} . {back to it|better get on} .
{see you|see you later} , OTHER . {mind BOG|do not work too hard} .
{good talk|well , that was nice} . {same time tomorrow|i mean it} .
{i am going|time} to stretch {my|these} legs .
{hm|anyway} . {tea|i need tea} .
"""]
ANSWERS['bye'] = [([l.strip() for l in BYE[0].strip().split('\n')], 'bye', ['stroll', 'wave', 'drink', 'look'])]

# ---------------------------------------------------------------- how each of them puts it
QUIRKS = {
    'walter': (['hm .', 'mark my words .', 'back in my day ,'], []), 'tomas': (['hm .', 'huh .'], []), 'freya': (['ha !', 'come on .'], ["let's go ."]),
    'zoe': (['ugh .', 'okay .', 'honestly .'], ['whatever .']), 'kenji': (['ha !', 'oh oh oh .'], ['true story .']), 'ravi': (['arey ,', 'my friend ,'], ['eat something .']),
    'arjun': (['man ,', 'yo .'], ['nice .']), 'amara': (['for the record ,', 'note :'], ['obviously .']), 'nina': (['oh .', 'look .'], ['strange , no ?']), 'marcus': (['mm .', 'easy .'], ['all good .']),
}
_ALT = re.compile(r'\{([^{}]*)\}')


def fill(p, rng):
    while True:
        m = _ALT.search(p)
        if not m:
            return re.sub(r'\s+', ' ', p).strip()
        p = p[:m.start()] + rng.choice(m.group(1).split('|')) + p[m.end():]




def fits(g, c):
    return all(c.get(k) in v for k, v in g.items())


def moment(rng):
    """A moment: who, where, when, and what is about."""
    c = {'me': rng.choice(NAMES), 'land': rng.choice(LANDS), 'time': rng.choice(TIMES), 'sky': 'rain' if rng.random() < 0.25 else 'clear'}
    jobs = {'mud': 'ranger mechanic sawyer traveller', 'wood': 'ranger mechanic sawyer sawyer traveller', 'rock': 'ranger mechanic traveller', 'cold': 'ranger mechanic traveller', 'coast': 'seller villager waiting traveller mechanic ranger', 'tea': 'seller villager picker waiting ranger mechanic', 'town': 'seller villager villager waiting mechanic'}[c['land']].split()
    c['job'] = rng.choice(jobs)
    c['truck'] = rng.choices(STATES, [40, 7, 9, 6, 22, 8, 8])[0]
    c['rig'] = 'none' if c['truck'] in ('none', 'far') else rng.choices(RIGS, [42, 13, 19, 14, 12])[0]
    seen = c['truck'] in ('stopped', 'parked', 'again')
    c['dirt'] = rng.choice(['clean', 'muddy']) if seen else 'clean'
    c['dmg'] = 'dented' if seen and rng.random() < 0.3 else 'fine'
    c['with_'] = 'friend' if rng.random() < 0.5 else 'alone'
    c['last'] = rng.choice(ACTS)
    return c


def quiet(c, rng):
    """What they do when they have nothing to say."""
    w = dict(stand=2, look=3, sky=1, stroll=5, sit=4, drink=2, phone=1.6, photo=0.7, stretch=1.3, rub=0.6, crouch=1.1, kick=0.8, fold=1.8, yawn=0.4, dance=0.15, drive=1.3, visit=0, point=0, wave=0, talk=0, laugh=0, shrug=0, inspect=0)
    m, l, t, k = c['me'], c['last'], c['time'], c['truck']
    if c['land'] == 'cold' or c['sky'] == 'rain' or t == 'night': w['rub'] += 2.2
    if t in ('dawn', 'morning'): w['stretch'] += 2; w['drink'] += 2.5; w['yawn'] += 1.5
    if t == 'night': w['yawn'] += 2.5; w['sky'] += 3; w['photo'] = 0.2
    if t == 'dusk': w['sky'] += 2; w['photo'] += 1.5
    if c['sky'] == 'rain': w['sky'] += 1.5; w['sit'] *= 0.5
    if c['job'] in ('seller', 'waiting'): w['drive'] = 0.02
    if t == 'night' or c['sky'] == 'rain': w['drive'] *= 0.5
    if m in ('freya', 'marcus', 'arjun', 'zoe'): w['drive'] += 0.7
    if c['job'] in ('seller',): w['drink'] += 4; w['stroll'] = 0.2; w['sit'] = 0.5
    if c['job'] == 'waiting': w['phone'] += 3; w['look'] += 3; w['sit'] += 3
    if c['job'] in ('mechanic', 'ranger', 'picker'): w['crouch'] += 1.6
    for who, more in {'arjun': dict(phone=3, dance=1.4), 'freya': dict(stretch=3, stroll=3), 'tomas': dict(fold=3, stand=2), 'amara': dict(phone=2.5, fold=1), 'kenji': dict(photo=5), 'walter': dict(sit=3, rub=1.5, fold=2), 'nina': dict(sky=3.5, sit=2, crouch=1), 'marcus': dict(crouch=2, fold=1.5), 'zoe': dict(phone=4.5, kick=2.5, dance=1.4, yawn=1.5), 'ravi': dict(drink=4, look=1)}.items():
        if m == who:
            for a, x in more.items(): w[a] += x
    if c['with_'] == 'friend': w['visit'] += 2
    if k == 'far': w['look'] += 8; w['point'] += 2; w['stand'] += 1
    if k == 'passing': w['look'] += 8; w['wave'] += 9; w['point'] += 2; w['stroll'] = 0.5; w['sit'] *= 0.5
    if k == 'close': w['fold'] += 8; w['shrug'] += 6; w['kick'] += 3; w['look'] += 4; w['sit'] = 0; w['drink'] = 0.2; w['phone'] = 0.2; w['yawn'] = 0
    if k == 'stopped': w['wave'] += 10; w['inspect'] += 7; w['look'] += 4
    if k == 'parked': w['inspect'] += 7; w['photo'] += 1.5; w['wave'] += 0.5
    if k == 'again': w['wave'] += 8; w['laugh'] += 3
    if l == 'sit': w['stretch'] += 3; w['stroll'] += 2
    if l == 'crouch': w['stretch'] += 2; w['stand'] += 1.5
    if l == 'stroll': w['sit'] += 2; w['stand'] += 1; w['look'] += 1
    if l == 'phone': w['sky'] += 1; w['stroll'] += 1.5
    if l == 'yawn': w['sit'] += 1.5; w['drink'] += 1
    w[l] *= 0.12
    ks = list(w)
    return rng.choices(ks, [w[a] for a in ks])[0]


def voice(c, line, rng):
    pre, post = QUIRKS[c['me']]
    if pre and rng.random() < 0.13: line = rng.choice(pre) + ' ' + line
    elif post and rng.random() < 0.08: line = line + ' ' + rng.choice(post)
    return line


def speak(c, rng, to):
    """A line that fits the moment, to 'self', 'friend' or 'driver': (about, words, what they do), or None."""
    pool = [L for L in LINES if to in L[1] and fits(L[3], c)]
    if not pool: return None
    # (what is going on comes first: a truck beside them, the weather they stand in, their own thread)
    weight = {'truck': 1.5, 'dirt': 2.2, 'dents': 2.6, 'close': 9, 'hello': 3.2, 'self': 2.6, 'work': 1.5, 'weather': 1.1, 'road': 1.6, 'again': 4, 'parked': 3, 'dream': 0.7, 'greet': 1.6, 'news': 1.5, 'remember': 1.6, 'rather': 1.5, 'borrow': 1.1, 'plan': 1.5, 'wonder': 1.5}
    if c['sky'] == 'rain': weight['weather'] = 4.5
    if c['last'] == 'drive': weight['drive'] = 6
    L = rng.choices(pool, [weight.get(l[0], 1) * (1.5 if l[0] == 'drive' and c['last'] != 'drive' else 1) for l in pool])[0]
    line = fill(rng.choice(L[2]), rng)
    if 'OTHER' in line and c['with_'] != 'friend': return None
    acts = [a for a in (L[4] or ['talk', 'look', 'stand']) if a != c['last']] or ['look']
    return L[0], voice(c, line, rng), rng.choice(acts)


def at_wheel(rng):
    """A moment at the wheel, and what a good driver does: (the moment, how they take it, about, words)."""
    c = moment(rng); c['turn'] = 0; c['heard'] = None; c['with_'] = 'alone'
    c['going'] = rng.choices(GOING, [80, 11, 9])[0]
    c['ahead'] = rng.choices(AHEAD, [26, 14, 10, 7, 14, 10, 7, 5, 7])[0]
    if c['going'] != 'rolling': c['ahead'] = rng.choice(['open', 'mire', 'climb', 'ledge', 'water'])
    if c['ahead'] == 'rival' and c['truck'] == 'none': c['truck'] = rng.choice(['passing', 'far', 'stopped'])
    if c['truck'] == 'none': c['rig'] = 'none'
    c['last'] = rng.choice(WHEEL); a, m, wet = c['ahead'], c['me'], c['sky'] == 'rain'
    w = {'open': dict(cruise=10, push=2.2, horn=0.3), 'bend': dict(ease=8, cruise=2, horn=1.6 if c['land'] == 'tea' else 0.4), 'climb': dict(low=8, cruise=1, push=1), 'descent': dict(ease=5, low=5), 'mire': dict(low=9, push=1.5), 'water': dict(wade=10, ease=0.5),
         'ledge': dict(low=9, ease=1), 'folk': dict(ease=6, yield_=2, horn=2), 'rival': dict(yield_=6, ease=3, horn=1)}[a].copy()
    if m in ('freya', 'zoe', 'arjun') and a in ('open', 'bend'): w['push'] = w.get('push', 0) + 5
    if m in ('walter', 'amara', 'nina') and a == 'open': w['ease'] = 3
    if (wet or c['time'] == 'night') and a in ('open', 'bend'): w['ease'] = w.get('ease', 0) + 5; w['push'] = 0.2
    if c['going'] == 'stuck': w = dict(back=9, low=2)
    if c['going'] == 'there': w = dict(park=9, home=1.5)
    ks = list(w); act = rng.choices(ks, [w[k] for k in ks])[0].rstrip('_')
    if rng.random() < (0.75 if c['going'] != 'rolling' else 0.42):
        pool = [L for L in LINES if L[1] == ['wheel'] and fits(L[3], c)]
        if pool: L = rng.choice(pool); return c, act, L[0], voice(c, fill(rng.choice(L[2]), rng), rng)
    return c, act, 'nothing', ''


def lesson(rng):
    """One lesson: (the moment with what was said to them and the turn of the talk, what they do, about, words)."""
    if rng.random() < 0.14: return at_wheel(rng)
    c = moment(rng); c['turn'] = 0; c['heard'] = None
    if c['with_'] == 'friend' and rng.random() < 0.52:
        # someone has just said something to them
        o = dict(c); o['me'] = rng.choice([n for n in NAMES if n != c['me']]); o['last'] = rng.choice(ACTS)
        turn = rng.choices([1, 2, 3], [5, 3, 2])[0]
        about, words = None, None
        for _ in range(8):
            if turn == 1 or rng.random() < 0.3: said = speak(o, rng, 'friend')
            else:
                k = rng.choice([a for a in ANSWERS if a != 'bye']); pats, ab, acts = rng.choice(ANSWERS[k]); said = (ab, voice(o, fill(rng.choice(pats), rng), rng), rng.choice(acts))
            if said and said[0] in ANSWERS: about, words = said[0], said[1]; break
        if about:
            c['heard'] = (about, words); c['turn'] = turn
            r = rng.random()
            if turn == 3 and r < 0.75 or turn == 2 and r < 0.25: pats, ab, acts = rng.choice(ANSWERS['bye'])
            elif r < 0.9: pats, ab, acts = rng.choice(ANSWERS[about])
            else: return c, rng.choice(['laugh', 'shrug', 'look', 'fold']), 'nothing', ''
            return c, rng.choice(acts), ab, voice(c, fill(rng.choice(pats), rng), rng)
    driver = c['truck'] in ('stopped', 'parked', 'again', 'close', 'passing')
    p = {'none': 0.36, 'far': 0.4, 'passing': 0.45, 'close': 0.85, 'stopped': 0.8, 'parked': 0.5, 'again': 0.8}[c['truck']]
    if c['with_'] == 'friend': p += 0.22
    if rng.random() < p:
        to = 'driver' if driver and rng.random() < (0.85 if c['truck'] != 'parked' else 0.5) else 'friend' if c['with_'] == 'friend' and rng.random() < 0.85 else 'self'
        for _ in range(6):
            s = speak(c, rng, to)
            if s: return c, s[2], s[0], s[1]
    return c, quiet(c, rng), 'nothing', ''


def words_of(c, act, about, words):
    """A lesson as the model reads it: a list of words."""
    out = ['<go>', c['me'], c['job'], '@' + c['land'], '@' + c['time'], '@' + c['sky'], '@' + c['truck'], '@' + c['rig'], '@' + c['dirt'], '@' + c['dmg'], '@' + c['with_'], '#' + c['last'], '@turn%d' % c['turn']]
    if 'ahead' in c: out += ['@wheel', '@' + c['ahead'], '@' + c['going']]
    if c['heard']: out += ['<heard>', '%' + c['heard'][0]] + c['heard'][1].split()
    out += ['<do>', '#' + act, '%' + about]
    return out + words.split() + ['<end>']


if __name__ == '__main__':
    r = random.Random(4)
    for _ in range(40):
        c, a, ab, w = lesson(r); h = f" | heard: {c['heard'][1]}" if c['heard'] else ''
        print(f"{c['me']} {c['job']} {c['land']} {c['time']} {c['sky']} truck:{c['truck']}/{c['rig']} {c['with_']}{h}\n     -> {a} [{ab}] {w}")
    n = 60000; vocab = {}; uniq = set(); lens = []
    for _ in range(n):
        q = words_of(*lesson(r)); lens.append(len(q)); uniq.add(' '.join(q[q.index('<do>') + 3:]))
        for x in q: vocab[x] = vocab.get(x, 0) + 1
    print(len(vocab), 'words;', len(uniq), 'different things said in', n, 'lessons; longest', max(lens), 'mean', sum(lens) / n, '; patterns', sum(len(l[2]) for l in LINES) + sum(len(p[0]) for v in ANSWERS.values() for p in v))
