# VETTA: Kannur Nights - fix list

Everything reported in play-testing, worked through one at a time. Each item is ticked when it is fixed and checked in
the game. Newly found problems go at the end of their section.

## The name, and the app
- [x] The game was called NIGHTSHIFT, after a street-racing game in a made-up city, which it no longer is. It's **VETTA: Kannur
  Nights** now (വേട്ട, the hunt), with a logo: a Kathakali eye with a wheel for its iris (`tools/brand`). What players never
  see keeps the old name - the folder, the saves, the addresses - so that nobody's progress and no server's setup is lost
- [x] There was no app: a Windows installer with the whole game in it, that plays with no internet (`desktop/`), built, installed
  and played on a Windows machine before each release (`.github/workflows/vetta-windows.yml`)
- [x] The map didn't say whose data it is: OpenStreetMap's credit is on it now
- [x] The installed game didn't update: *Settings > Gameplay > Updates* looks, fetches and installs (1.7.0)
- [ ] The app isn't signed: Windows says it doesn't know it, the first time

## Doors, faces, menus, and where it begins (1.8.0)
- [x] Going in was "press F" and a black flash, and the shops' fronts were flat pictures. One walks in now: the wall is open where the door is, the room stands
  behind it, made a few milliseconds at a time as you come up (`src/world/Doorway.js`, `Interiors.js`). Hospitals, schools and police stations have porches,
  boards, rooms and staff of their own (`src/kerala/Places.js`, `src/world/PlaceRooms.js`). Every other shop is seen into too: its picture stands on the walls of a
  room 2.3 m deep (`deepFronts`). `tools/dev/doorways.mjs` walks in and out of them all
- [x] A garden wall ran across a shop's front, and through the corner of another: walls were laid by a map with 2 m squares, each before the next house was known
- [x] Mouths didn't move. In the whole of the opening nobody's but your own had been joined to their voice; elsewhere the jaw opened 2 degrees; and most of the
  heads had nothing behind the lips, so an open mouth was a hole one looked through. They have an inside, teeth and a tongue now, open as loud as the voice is,
  and the lips go wide and round with the vowels (`src/player/Jaw.js`)
- [x] The menus: one frame for every page, one typeface, sentences instead of capitals; where one is, what's next and the way back always in the same place
  (`src/ui/Frame.js`; `tools/dev/menus.mjs` looks at each at three sizes)
- [x] The first line of the story was about Ernakulam. It starts in Peravoor now, bank, chase and Babu's workshop, with two jobs there before it comes down to the city.
  Whoever's further on goes on where they were; *New story* on the title starts it again

## From the first player's own laptop (Low, a small graphics chip, at a quarter to midnight)
- [x] Running out through the bank's open door left you standing in a black nothing, the crew hanging in the air: leaving only
  counted by F at the door, and the doorway was open to walk through. Walking out is leaving now, of every building, and the
  bank's door is held while the job's on. The tests had always jumped to the door and pressed F, so they never saw it
- [x] So there is a tester that plays as people do - walks round things, drives along the satnav's way, presses only what the
  screen offers - and looks for glitches, with a sheet of pictures of each mission (`tools/dev/play.mjs`). It found, besides:
  nothing on the screen with one's shoulder to the bank's door; the manager only to be had from behind his desk; "police
  arrive 1:19" standing there all through the chase and the drive; "Not yet. Get out" after getting out; a street racer's name
  over a contact's offer, taking its key, and then on the screen for the whole mission; subtitles over the objective
- [x] The second line of every big message, and the money in the garage, had been invisible since the subtitles came: both
  were called `.sub`
- [x] 10:20 in the morning, and dark: the prologue kept the player's own clock. It has its own now, and a new game runs on
  the game's day
- [x] Under 20 frames a second the whole game ran in slow motion, and getting into a car took nine seconds at twelve: the
  world is moved on two or three times a picture there
- [x] Getting in took 2.8 s from the door and 5.2 from the other side: 1.3 and 2.9 now, the wheel yours as soon as you're in
  the seat; running up to a car with the keys held no longer calls it off; a car taken in the street is made ready beforehand
- [x] The "fire engine" was the recovery truck: a painted lorry with a yellow box on its roof. A Kerala Fire & Rescue water
  tender comes to a crash now - lockers, pump panel, hose reel, ladder, monitor - with two of its crew, who put the smoking
  car out; and the recovery truck has a deck, a folding crane and a wheel lift (`src/vehicles/WorkTrucks.js`)
- [x] The people: most of the crowd wore the heads of cartoon avatars. They're put together from ten photo-real Indian men now
  (`tools/import-people.mjs`), with their own greying, moustaches, moles and lines; headscarves on many of the women
- [x] Every street car accelerated 2-4 s too quickly to 100 km/h, and pulled the same at any revs: each is tuned to its road
  test now, with an engine that pulls as its kind does (`tools/dev/calibrate-cars.mjs`)
- [x] Every body bounced 1.8-2.5 times a second, like a go-kart, and leaned and dived the same: springs, dampers, lean and
  dive of each kind's own (`tools/dev/ride-metrics.mjs` measures them over a road hump, in a corner, under the brakes)
- [x] Few cars at night: at a quarter to midnight on Low there were five, and the parked ones counted among them. More, on the
  main roads near you, and the parked ones are extra
- [x] The satnav's line led back to the nearest junction, wherever that lay, and across the houses to it: it goes along your own
  lane, the way you face, and there's an arrow for the next turn. On foot the little map turned with the body, not the view
- [x] Jagged edges on Low and Very Low: smoothed
- [x] 3.6 GB of memory on Low after a minute's drive, on machines whose graphics take their share of the same 8: the models'
  pictures came at full size whatever the setting (the painted lorry alone: 54 of them, 218 MB). As big as the setting shows
  now, and the traffic's shapes let go once the graphics card has them: 2.7 GB
- [x] With real engines the autos and buses couldn't pull away uphill on a soft verge, and whole streets stood behind them: they
  have the low first gear the real ones have. And a street no longer waits at a junction for a car parked past the corner:
  56 % of the traffic standing there at night before, 1.5 % in Kannur's middle now (`tools/dev/townlife.mjs --quality low --time night`)
- [x] On a long trip the satnav forgot its plan until the main road was reached, aimed at another nearest road each time, and led
  round and round the village: it keeps to its plan unless a new way is clearly shorter (12.4 km left to 9.8 in 26 steps)
- [x] From the bank to Babu's, 1.1 km, it planned 2.3 and changed its mind at the roundabout: it took the one lane nearest the
  car, and the one nearest the place. All of them about either now, in one search (`KeralaRouter.way`)
- [x] With more traffic about, somebody to follow took twice as long to get where he was going: half of it, and nobody parked at
  the kerb, while the story has a vehicle of its own on the road
- [x] At Chala, E for Anitha opened the garage beside her
- [x] The subtitles were gone altogether for an afternoon, after their class was renamed and the first line spoken put the old
  name back: the talking test caught it - but 1.4.0, published by the build as soon as its number was pushed, hadn't got
  them. The number goes up last from now on
- [x] Backed up close to something, the camera went on into the car's own boot: over its roof now
- [x] Boxed in by a bus and an auto in the first getaway of the game, one was caught in fifteen seconds: not in the first twenty
  now, and anywhere it takes them longer while you're still trying to get out of it
- [x] The police Bolero did a hundred in five seconds behind a hatchback: it goes a third harder than what it's after

- [x] Everybody stood with their shoulders up, arms out from their sides and fists closed: the movements were recorded for another
  skeleton, in a fighter's stance. Carried over to each skeleton now (`_carry`), and standing, talking and walking eased
  (`atEase`: elbows 21 degrees out are 9, one foot 38 cm ahead of the other is 8); fingers hang open, and close round what's held
- [x] A corner of a shirt came through a mundu, trousers through a shirt's hem, and a kurta had a ledge at the waist
- [x] "Unfinished, not realistic humans": sandals were a shoe's shape painted as a foot (lumps); every woman wore the same loose
  wig; the headscarf stood in lumps; trouser legs ended ragged; the body showed pale bands at the ankles. Feet are made here now
  (`sandals`: heel, arch, toes, sole, straps), women's hair is tied back over the scalp's own shape (`tied`, `_hairy`: bun or
  plait, `garland`: jasmine), the scarf is smoothed, hems are cut level (`cuff`)
- [x] "The neck and the shoulder is backward posture": every woman's skeleton was taken for the one the movements were made on (told by the
  elbow; by the shoulder now), so nothing was carried over to it; and saree women with another model's head had no nape and no
  eyeballs. The clothes' torn edges were my own thinning of the models (a sixth of the triangles, 2 cm of tolerance): `import-women.mjs`
- [x] Running was a row of jumps: `tools/anim-run.mjs` makes the legs and hips anew; one gait clock; strides as long as their legs
- [x] A kerb was a fall, low walls weren't there, nothing could be stood on: `player/Footing.js`; `tools/dev/moving.mjs` checks it
- [x] Hair and clothes hang on weights of their own: `player/Sway.js`
- [x] "Their dress looks like glitching": the cloth was worked out once a picture, from wherever the body had got to, so every picture that
  took longer than the last was a kick; and the legs pushed single points of it out. It has steps of its own now, the body carried
  smoothly between; 12 columns and 4 rows for 8 and 3; it goes round the legs where they are at each height, and a short hem hangs
  straight. Shake with uneven pictures: 0.65 m/s from one to the next, now 0.26 (even ones: 0.23). 51 us a person near, 20 at 20 m
- [x] "Two wheels up on something, the car looks detached": wheels were kept upright on a level frame while the body leaned over them, 7 cm out
  of the bodywork, and jumped to a new height at once. Each is on its spring in the body's own frame now (`vehicles/WheelSeat.js`,
  traffic too)
- [x] "The tyre is going inside the object": kerbs, footpaths, drain slabs and medians were drawn, and there for feet, but not for wheels
  (a height map of what's drawn against the physics: 3 % of the ground near roads stood 5 cm or more over it). `tyreY` gives them;
  `physics/Contact.js` has a tyre touch an edge before its axle is over it and never go in, climbing cost speed, what's too high or met
  side on be a wall, and bumpers and floor (measured from each model) scrape or hit. `tools/dev/kerb.mjs`: 39 vehicles, 36 ways each
- [x] "Make sure the damage is realistic": no imported car was ever dented (they have no part called 'body'). Crushed the way they're hit now,
  about half a centimetre for each km/h; rims bend, tyres burst, arms break by how hard the wheel was hit; damage grows with the square of the speed
- [x] "People should have memory ... each should be unique ... they can do their normal human life ... a family so need to prepare food at home
  or they have a kid they need to go to school": `src/life`. `Town.js`: the family of each house, made from the house's own place on the
  map, so always the same; `Day.js`: everybody's day by the hour, by age, work, faith, the weekday and what's going on at home (an exam, a
  fever, a wedding, somebody coming from the Gulf: each lasts some days and moves on); `Life.js`: they're where that day has them - in the
  street, at the stall, at the stop, in the kitchen - and go to the real schools, temples, mosques, churches and hospitals of the map;
  `Memory.js`: what each remembers of you, in the save (500 people at most, small things fading). What they say (`story/Living.js`) is
  true of them just then. `tools/dev/lives.mjs` checks all of it, through a day and after the game's been closed and opened
- [x] No children: they can't be hurt by anything (`who.child`), and are only about at a child's hours
- [ ] Autos' and KSRTC drivers are still made up as they come; people don't visit each other's houses by name; nobody ages or marries for good
- [x] What somebody remembered of the last time you spoke was written in two ways into the same place (the day of the game, the clock on the wall), so now and then they talked as if you'd never met. Kept apart
- [x] A child follows whoever has its hand step for step, and in at the door; if that person is knocked down or runs, it waits, and never walks the street alone
- [x] The whole street could stop for a frame when somebody stepped off the kerb whose companion was only just out of their gate
- [x] At a crawl a car scrapes over an edge a little more easily (getting off a kerb: 6.2 s for the slowest tenth, it was 6.9). `tools/dev/unstick.mjs`
- [ ] A very low car can sit on its belly on a high ledge (a footpath 36 cm over the road, 1 place in 240 tried): R puts it back
- [x] A black picture after hitting somebody (a player's photo: the small map showed only a corner of land). Where no time had gone by between two pictures, the
  springs divided nought by nought; a vehicle that was nowhere then overlapped everything, and so was everybody it was compared with; and the character kept it till you got out. None of
  the three can happen now, and `_guard` puts right whatever still might. `tools/dev/guard.mjs`, `physfuzz.mjs`
- [x] After a hard crash a car did 3 km/h: a broken wheel braked it at 2 m/s2. Damage is seen, not felt, now. `tools/dev/wrecked.mjs`
- [x] A driver's seat was measured from the underside of the bodywork (an auto's driver 21 cm too high, head out of the roof), and its windscreen by the roof's aerial (a Dzire's
  driver sat in the boot). `tools/dev/seated.mjs`
- [x] Somebody suddenly on foot was drawn as a trunk and a head till their face was painted
- [x] People, two-wheelers and cars in one another, in walls and poles, most of all after an accident: 11 % of all looks, 0.3 % now. `tools/dev/inside.mjs`
- [x] Two-wheelers reversed under power, revving; and fell over on to their side in a quarter of a second
- [x] Engines hummed: loops of 0.8 s at one pitch, fifteen vehicles with a wrong engine, and everybody else's car a plain tone. `tools/sounds/build_engines.py`, `tools/dev/engines.mjs`
- [x] The gearbox held the engine at 65 to 93 % of its red line whatever the pedal did
- [ ] The engines of the sports cars are laid out of their own firings above the speeds they were recorded at; a full recording of each would be better
- [x] Other people's cars dent where they're hit: one that's been in a crash gets a model of its own (`src/traffic/Crushed.js`). `tools/dev/dents.mjs`
- [x] A low car sat across a ledge for good: tried both ways, it heaves itself off. `tools/dev/ledge.mjs`: 11,231 of 11,232 ways (an auto across a wall 45 cm high stays)
- [x] Nobody came out of a door in the middle of Thalassery: the houses stand behind others, and only what's straight ahead of a door was tried. `src/life/Ways.js` looks round them
- [x] The Thar: one fused lump with no windscreen, crumpled further by the importer. Another model (MB_Mahesh's)
- [ ] On Low, all but the two or three nearest cars show their far model from close by: a middle one is wanted
- [ ] A long shirt bulges a little behind at a full run; passers-by don't put each foot on its own ground as you do; nobody but you climbs
- [ ] Still a game's people, not photographs: the faces are 512-pixel pictures on about 1,300 points, cloth has no folds of its
  own on Low, and the loose haircut is the weakest of what's left (the headscarf has folds now, and sits under the chin: `_folds`)
- [ ] Played as a person plays them, start to finish: the prologue, the white Dzire, the pickup at Puzhathi, Tiger, Kakkanad
  Night. The long drives and tails (Biju, the photo, forty days, the spice route) outlast the tester's patience or get held up
  at an accident; they pass in `missions.mjs`, where the driving is stood in for. The rest have only been through that

## Traffic at the Thalassery bus stand
- [x] It came out worst in every round (16-56 % of the traffic standing): the test leaves the player's car standing in the road
  there, and that's what it measured. With the car off the road: 5 % standing, nothing stuck, no overlaps

## Story and talking (Kerala)
- [x] The radio was songs and nothing else: a host for each station now, adverts, and news that knows what you've done - each
  mission as the town would have heard of it, a chase you got away from, a race won, six knocks in two minutes. They talk over
  the start of a song, keep quiet while somebody of the story speaks, and say that line again after (`tools/dev/radio.mjs`)
- [x] A chase had sirens and no words: the control room calls out your vehicle by its colour and kind, which way it's going, a
  road closed, a jeep lost, and the officer behind you uses his loudspeaker
- [x] They said everything in one tone: quicker and louder when they're angry, slower and softer when they're sad (a change of
  pace and pitch, not acting)
- [x] The story's people, and you, never blinked: they do, oftener while they talk. (Not the crowd: their faces are put together
  from parts, and a lid doesn't fit them)
- [x] Progress made in the browser couldn't be taken into the app: to a file and out of it, checked, with a way back
- [x] People speak, with small subtitles in time with them:
  - they spoke only if the player's own device happened to have a Malayalam voice, and most have none. Every line in Kerala
    (about 4,800 with everybody who may say it) is recorded and comes with the game now: a voice for each of the story's
    people, four for the street with a little difference from person to person, one for you. A line is fetched as it's
    needed, some 15 KB. Each was listened to by a speech recogniser and said again if it wasn't clear
  - the subtitle is one small line, the phrase being said and no more, by the sound's own clock. The talk panel's list of what
    was said is behind the name at its top; the panel itself is the answers and the line to type in
  - they move their mouths: every model has a jaw now, open as far as what they're saying is loud
  - down a phone they sound like one; in the street they're heard from where they stand; the rest of the world goes quieter
    while somebody talks to you; behind the pause menu nobody talks on
  - a line is never cut off by the next: the story's scenes wait for it
  - taxi passengers, the police when you bump into them, and street racers spoke English, in notices: Malayalam now, aloud
  - in the English setting they still speak Malayalam, with English subtitles
  - the voices were a computer's, and a Malayali heard it: replaced in 1.16 (see there). What
    you type isn't spoken, and a name you've told them is only in the subtitle. Port Halvern's people have subtitles, and a
    voice only where the device has an English one
- [x] Nobody in Kerala spoke Malayalam. The whole story does now (prologue, 20 missions, what's to be done), and the street,
  with English beneath, or either alone (`tools/dev/language.mjs`: every line in both)
- [x] One talked to people by pressing E for the next of six fixed questions. Now one says what one likes to anybody, typed,
  tapped or spoken
- [x] Their minds needed an outside AI service and a key: built into the game now. A network of 0.65 MB, trained for it
  (`tools/brain/ask.txt`, 78 things one can mean), understands Malayalam, Manglish and English: 92% right on 219 sentences it
  wasn't taught, 97% when it's sure of itself (all by the same author; no real players' yet). When it isn't sure they ask
  what you meant. Answers come from some 1,600 lines in both languages by trust, mood, memory and the story so far, in a tenth
  of a millisecond, and nothing leaves the page (`tools/dev/mind.mjs`, `talk.mjs`). Small language models that could run in a
  page were tried first and turned down: 1-3 GB to download, and their Malayalam was wrong, or Tamil
- [x] Who called the police at the Puzhathi gate was never told: chapter 3, *The Betrayal*, seven missions, two decisions, two ends
- [x] Money was in dollars in Kannur: rupees, in lakhs
- [x] The Malayalam read through again: 20-odd lines that were stiff, word for word from the English, or took the driver for a man
- [x] The traffic officer turned those he was waving round your car back to waiting every 10 s, half way out: as long as they're
  getting by they go on now (25 s at most). And he tells you to move it, or asks whose it is
- [x] The others in a race didn't see you stopped in the road: 8 times in 8 they drove into you, at 16-57 km/h. They swing round
  now where there's any room (12 tries: one hard knock, two light ones), and wait only in lanes too narrow for two

## Driving and vehicles
- [x] The view behind the car, with a bus or a lorry close behind: the camera was past it or inside it, looking through its
  windows. It rises to see over the roof, in its own time (tried with a bus, a lorry, a jeep and a car placed behind:
  the car hidden all the time before, never once it has risen)
- [x] The instruments and the little map were blurred on a sharp screen: sized while hidden behind the menu, 64 dots
  across, and never again in the installed game
- [x] On a phone (tools/dev/phone.mjs, a Pixel 7 held sideways): the welcome message gave the keyboard's keys (G, F,
  Q, M) and lay across the money and the clock; the garage could be reached only with G (not on the screen, not in
  the pause menu); the place under the minimap read 'KANNUR / KANNUR' in two lines over each other; the pause menu
  said 'ESC resume'. Now: the message names the on-screen buttons and sits under the money; GARAGE is in the pause
  menu whenever G would open it (stopped, not in a race, a chase or a mission - for a pad too); a place in a district
  of the same name is named once, smaller; no ESC on a touch screen
- [x] Killed in a mission (not the prologue), you woke at a garage with the mission still running: it fails now -
  MISSION FAILED, with retry, once the WASTED screen is over (as for BUSTED; the prologue's own failure the same).
  Free roam: back in your car at the nearest garage, the message saying which ('patched up at the hospital' was said
  as you woke in a garage). Touch controls checked too (an emulated phone, real touch events): GAS held, 37 km/h in
  2.5 s; the stick to the right turns the car right
- [x] The map's names piled up: a town's races, garages and jobs all named at once were a heap of letters over
  Kannur, and over the towns' own names. Each name now goes where it covers no other (to the right of its dot, else to
  the left; mission givers first, then garages and jobs, then races); one with no room stays a dot till you zoom in
- [x] The chase camera sat inside a car stopped close behind the player's (a Scorpio queued in Mattannur: the screen
  full of the inside of its body) - it kept out of walls only. It rises over a vehicle it would be inside now, just
  clear of its roof (over an SUV 0.3 m, a KSRTC bus 1.6 m), and back down once it's gone; pulled in instead, as for
  a wall, the view would jump about with every tall car coming up behind in traffic
- [x] On foot: the camera kept out of your own car and the parked ones only - a bus pulling in behind you had it
  inside the bus. The traffic and police too now
- [x] On foot, through a compound wall (tools/dev/onfoot.mjs, Payyanur: 0.6 m across a 0.3 m wall in one step): a car
  alongside pushed you after the walls had pushed you out, into the wall past its middle, and next frame the wall put
  you out on its nearer side - the far one. A wall pushes you back out on the side you were on (you've come only a
  step since), and has the last word after the cars. Set up there, a car overlapping you by 0.6-0.8 m against the
  wall: through it before, on your side of it now. Indoors (six towns) and on foot (Kannur, Payyanur): nothing through
- [x] Stolen vehicles: turning and acceleration (all eleven types tested; the get-in took 6-8 s with the controls dead: now ~3-5 s, gas finishes it)
- [x] Autorickshaw: colour changes when you get in (livery kept); its own single-cylinder sound (and diesel sounds for jeeps, lorries, buses)
- [x] Steering wheels (Logitech G29 / G920 / G923, Thrustmaster, Fanatec, Moza...): the game read every controller as
  an Xbox pad, so a wheel steered with a thumbstick's curve and dead zone and its pedals did nothing (and could turn
  the camera). A wheel is known by its name: linear steering, and its pedals learnt the first time it's plugged in
  (a panel asks for the accelerator, then the brake; each wheel reports them its own way), kept per wheel; paddles
  for nitrous and horn, never the car's reset; the d-pad for the menus. Settings > Controls shows the wheel and sets
  the pedals up again. (No force feedback: browsers don't offer it)
- [x] Budget wheels (Nitho Drive Pro V200, PXN, Hori...): the pedals still did nothing. Such a wheel doesn't give its
  make: in D-Input mode it's a 'USB Gamepad' with the pedals on any axes (or both on one, accelerator one way, brake
  the other), in X-Input mode an Xbox pad with them on the triggers or a stick. A controller that isn't a known
  gamepad and isn't laid out as one is taken for a wheel now, and the setup learns the wheel and both pedals from
  whatever moves (an axis or an analogue button, resting at either end, a pedal that reads 0 until first pressed),
  showing what it sees. Any controller can be set up from Settings > Controls > SET UP WHEEL (an X-Input wheel looks
  like an Xbox pad: a note says so when one is plugged in); until it is, a wheel's pedals are read where a pad has
  its triggers
- [x] Settings > Controls said 'None connected' with the wheel plugged in, and SET UP WHEEL stayed grey. Two causes:
  browsers give controllers only to secure pages (https, or http://localhost), so a PC that opened the game at the
  server's LAN or Radmin address (http://192.168..., http://26...) could never see a wheel or gamepad; and the row
  was written once when the tab opened, while a browser shows a controller only after it is first used. The server
  now answers https on the same port (a certificate it makes itself: the browser warns once, Advanced > Proceed);
  on an http page the row says so and OPEN HTTPS goes there, taking the progress and settings along (a note says it
  once too). The row follows what the browser sees, every half second
- [x] A controller test page (/controllers.html, linked from Settings > Controls): what the browser sees of each
  wheel or gamepad, live (every axis and button), whether the page can see controllers at all, a checklist for when
  nothing shows (the V200's purple / orange modes and its HOME button, Windows' joy.cpl, Steam Input and other
  programs that take controllers over) and a report to copy
- [x] Autorickshaw first person: eye on the front bench, centre
- [x] Autorickshaw first person: no hands at all (the cockpit probe stopped early for autos) and no handlebar in the
  model. It has ours now, chrome with black rubber grips over the dash, turning about the raked column with the
  front wheel, the gloved hands round the grips; the seated driver holds the same grips. (The eye could also land
  outside the auto: the cab's box was measured out to the world and back, which grows with the heading)
- [x] Bus / lorry: far too slow (power tuned: bus 0-50 km/h ~7 s, top ~92 km/h)
- [x] Bus: driver seat and first-person eye at the front right of the cab
- [x] Car first person: eye kept ~0.75 m from the wheel/dash, a little lower under the roof
- [x] Getting in: head kept down under the door top and roof until the hips are in (checked: an auto, an Ertiga)
- [x] Getting in looked broken: the head nodded and swung, the body dived in head first, the camera jumped.
  - The pose kept its hips target in a scratch vector that the arm and leg IK wrote over. The body dropped through
    the floor for a frame, and the walking camera jumped to the car's middle and back.
  - The "look at" turned the top of the head toward the target instead of the face, so the head nodded 30-45°
    down: at the door handle, and at the wheel the whole drive. It turns the face now (yaw, then pitch, the neck
    taking a third), within ±75° and 35° down to 25° up.
  - The animation mixer rewrites only the bones whose clip value changed. While the sit-down clip held still, the
    spine's duck added up frame on frame and folded the body double, about 70°. Every person's bones now go back
    to the mixer's own pose before it runs.
  - The sit-down clip's last frame was a standing pose, and the stand-up clip's a seated one (as was the landing
    clip's). The driver popped up out of the seat and dropped back at the end. Those frames are dropped on load.
  - The head ducks under each car's own roof and door frame, measured across its width. It starts on the way to
    the frame and straightens once inside (BMW: head top 1.13 m under a 1.16 m frame).
  - The feet were planted on the car body's underside, 17 cm up, so they stood on air. Getting out ended on
    tiptoe and dropped into the walk. Both now use the real ground beside the door and the standing clip's hip
    height.
  - The sequence runs a little slower (about 2.1 s from the door). The gas pedal hurries the legs in and the door
    shut, rather than skipping them.
- [x] Driver's head through the roof of low cars. The seat height came from the car's highest point: on the 930
  that is 1.65 m, above its 1.23 m roof, so the head stood 18 cm out of the roof; the Huracan, Senna and F40 showed
  the hair or more.
  - The seat now sits under the roof measured right over it.
  - In the lowest cars the driver lies back as a sports seat does (F40 about 40°).
  - Checked: 930, Huracan, Senna, F40, BMW E30 and GT-R. Every head is under its roof (at most 3 cm into the roof's
    own thickness, from 19 cm through it).
- [x] An error in one part of a frame's update skipped the rest of the frame, drawing included, so the picture froze
  while it lasted. The frame is drawn anyway now. (One such error: a two-wheeler's riders were listed as empty
  while their shaders compiled, which threw every frame at start-up.)
- [x] Wheels: traffic wheels roll at each vehicle's own wheel size (autos, buses and lorries were wrong); the shards round the wheels were the model import (fixed)
- [x] Vehicle models incomplete up close: the importer's simplifier tore spikes and holes into dense panels (Scorpio, Dzire, Brezza, Ertiga, Maruti 800...); the near LOD now keeps seams, small trim and panel borders. Re-imported. (Thar scan: still a little rough at the wheels)
- [x] Two-wheeler rider vanishes when hit (always thrown as a body now; no get-up animation exists yet)
- [x] Traffic car floating in the air (parked by a pole): parked cars hung half off raised roads, drains and embankments; now they stand where all four wheels are level (further onto the road, or not parked there), tilted to the ground, never through a pole, wall or stall (checked: 0 of 1,765 parked cars over a drop, five areas)
- [x] Bus tilted on a kerb after a crash and stays there (a player crash is an incident now: towed away)
- [x] First-person driver's hands: black leather riding gloves with hard knuckles and jacket sleeves (a real rigged
  model, Sketchfab, CC BY) at ten to two: the back of the hand to the driver, fingers wrapped round the rim, thumbs
  along it, the forearm turning with the hand, all following the wheel
- [x] Driving into the sea or a river off the road: the water drags the car back (it drove on the sea at speed)
- [x] Hands not on the steering wheel (gripping air above it, or sunk in the dash): the wheel's place was guessed
  from one ray. Each model's own wheel is now found in its geometry (the ring in front of the driver), the hands
  go on its rim, the driver sits square behind it, and the wheel turns with the steering (it stood still while
  the hands went round it). Found in every car with a modelled wheel; where none is found (the Bolero) ours is
  fitted
- [x] First-person grip as drivers really hold a wheel (driving-school 9 and 3, the 'sports grip' of driving games):
  hands near a quarter to three, the palm round the outside of the rim, fingers wrapped behind it, the thumb along
  it; push-pull steering (the hands follow the wheel a little, then the rim slides through them; hand over hand
  swung an arm across the view). The wheel itself turns with the steering
- [x] First-person jacket sleeves bulky (the source model's are ~1.5 times an arm across): drawn in towards the arm's
  bones, the upper arm to 72%, the forearm 72% at the elbow to 92% at the cuff (still over the glove's)
- [x] Bus and lorry first person: the eye ~0.8 m above the driver's seat (it sat just under the cab roof); a bigger,
  flatter wheel (their low-detail cabins have none to find); the hands shown (a rule meant for photo mode turned them
  off whenever the camera was 3 m from the vehicle's middle: a bus driver always is)
- [x] KSRTC bus: our wheel stood beside the model's own white one. Its rim is found now (the search reached only
  a metre ahead of the eye, and its low-detail rim has ~35 points): the hands are on the bus's own wheel, which turns
- [x] Buses and lorries, first person: the driver's eyes are put behind the vehicle's own wheel, or ~1 m behind the
  windscreen and 1.3 m over the cab floor where it has none (the Kerala private bus looked at its passengers' seat
  backs from the middle of the bus; the lorry's eye could fall into the chassis), looking down a little more so the
  wheel and the hands show; the seated driver sits there too
- [x] Private bus: a left-hand-drive model (its wheel and dials on the left, the driver on the right with ours):
  mirrored into a right-hand-drive bus, its doors on the kerb side
- [x] Lorry: the windscreen and side windows were painted into the cab's texture, opaque: their dark glass is
  see-through now (the ALL INDIA PERMIT strip and the frames stay)
- [x] Mini-truck: its hands gripped the headlight (the only ring in front of the driver: the cab is an empty shell);
  it gets our wheel. Its seated driver sat on the cab roof (lorry seat heights): inside now
- [x] Mini-truck: the model's windscreen and side glass were opaque grey (its author named the glass materials
  something else): first person saw little. They're glass now, see-through from the cab and outside
- [x] Autos with a wheel in the air at the road's edge (up to 0.44 m over a drain or a ditch): an auto stands on its
  three wheels, its body on the plane through them, and may tilt further before it is held up (0.45 m, was 0.25 m).
  A scan of the traffic round Kannur for a minute: 9 with a wheel over 0.25 m in the air, now 2 (0.32 m, beside a
  junction whose roads the map leaves apart)
- [x] Vehicles floating at junctions, by culverts and on bridge ramps (an auto on a lawn's edge, an SUV in a jam): the
  physics took a road's centre-line height, or a neighbour road's shoulder up to a metre higher, where the strip is
  drawn tilted or lower. Wheels now sit on the road exactly as drawn (each strip read row by row)
- [x] Junction steps: a road ending on another without a shared point in the map (the point dropped from the main
  road's line, or the side road ending just short of it) kept a level of its own: a culvert's deck ended 0.27 m over
  the main road, and in the Kannur tile 40 such junctions had a step over 10 cm (15 over 40 cm, the worst 2.5 m). The
  side road now eases onto the main road's settled level: 4 left over 10 cm (beside ramps, which keep their own level)
- [x] Steps where a road crosses from one 2 km tile to the next (44-60 cm at one): one tile had sunk its edge as
  water and the other hadn't, and each took the road's level from its own ground. At the edge both take the survey
  they share. The ground there no longer pokes up through a road in a cutting (it was left as surveyed on the edge
  rows: now held under the road from that shared level, alike in both tiles)
- [x] Scorpio: green whatever its paint, its windows opaque black and its whole trim glowing red with the brake
  lights. The model gives ten different materials one name (the windows and the black plastic among them, drawn as
  one), calls its body colour 'primary' and its high stop lamp 'glass'. Renamed by what each one is as the model
  loads: it takes its paint (the prologue's black Scorpio is black), the windows are glass, only the tail lamps glow
- [x] Canal bridge parapets stood 12 cm onto the carriageway (their road face inside the road's edge): moved just off it
- [x] Traffic vehicles with panels missing (a Scorpio's doors and front see-through): parts made of single faces were
  drawn one side only; they are drawn both sides now, as the model has them
- [x] The car (or you) dropped out of the sky when the game started: a saved game loaded somewhere other than Kannur put
  the car down before that part of the map was built - at the last height looked up anywhere, 22 m over Kannur's
  road, where Thalassery's was at 9 m - and it fell 13 m once the roads came in. The map round a saved game is built
  first now, and any car put down where the map isn't built yet is held where it is until it is, then set on the road.
  And the prologue opened on a camera 46 m up, coming down out of the sky onto the bank: it starts at the rooftops now
- [x] The door mirrors showed plain grey: the working ones were hung beside the door by a guess at the car's width, behind
  the model's own housings. The housing is found in each model's shape now and the working glass laid on it, its size and
  its slant (tools/dev/mirrors.mjs: all 20 cars, and every traffic vehicle that has mirrors). The game's own built cars
  had a ball on a stub for a mirror: a proper housing on a foot, with glass
- [x] Brake and handbrake held together at a standstill, the car crept off backwards against its own handbrake: the brake
  chose reverse whatever the handbrake said. Not with the handbrake on now (the grass check found it: the parked car
  wandered 11 cells)
- [x] Eight car models had been changed without their fingerprints in the model list: a browser that had the old ones went
  on showing them. Stamped again; and the model builder keeps the whole list (it dropped the people, the props and the
  driver's hands from it)
- [x] Suspension and tyres, every vehicle. The body stood on one spring and the wheels were drawn where the model had them:
  a bike hung 15 cm over a hill road, a bus's rear wheels up to 50 cm off it. Now each wheel has a spring and a damper of
  its own (VehiclePhysics.js): the body pitches, leans and heaves on them, a wheel drops into a dip or is pushed up by a
  kerb, a tyre with less weight on it holds less, a hill pulls, a hard landing is felt. Speed, braking and cornering on
  the flat are what they were. Every tyre measured against the road on the flat, a 19 % hill, a cross slope and a bump:
  within 10 mm for all 26. The traffic near you runs on the same springs; farther off its wheels follow the
  ground under its own axles (5-9 mm off on average; a long bus over a crest up to 16 cm)
  - [x] the wheels in the model files themselves (tools/carimport/wheelcheck.mjs finds, wheels.mjs repairs): off the
    ground, not level with each other, a lorry's five axles and twin tyres drawn as four wheels, an autorickshaw without
    its front wheel turning
- [x] The traffic's doors and panels looked dented, with ragged black gaps, and trembled. The models were fine: at Kannur's
  map coordinates (211 km from the map's corner) the graphics card's numbers come in 16 mm steps, and every corner of a
  copy went to the nearest. All that is drawn as many copies is placed from an origin near by now (src/core/Near.js):
  traffic, riders, number plates, distant walkers, near trees, stops, stalls, signals, tyre marks
- [x] Cars 30 m off were crumpled, a bonnet hanging loose: their far versions had been cut to a triangle count piece by
  piece. Made again from the near ones, within 12 mm, what can't be seen from outside left out (tools/carimport/lod1.mjs)
- [x] No tyre smoke, dust, spray, sparks or rain splashes in Kerala: they were drawn at sea level, under the ground

## Police and traffic
- [x] Police start a chase when their own car hits you (fault check: whoever drove into whom)
- [x] Police checking points (a Bolero on the verge with its lights, a barricade on the edge, two officers in khaki)
- [x] Traffic police at busy junctions (an officer in khaki on a podium under a white umbrella at the corner)
- [x] Accidents: a recovery truck with a jib hoists the wrecks and tows them away; a traffic officer waves traffic past; crashes the player causes get the same response
- [x] Traffic with purpose: every vehicle has a trip to a real place (autos short fares, cars further, lorries to towns and markets), turns towards it at junctions, pulls in on arrival, then sets off on the next
- [x] Police jeep = Mahindra Bolero, white with KERALA POLICE on the doors and a light bar (the roof figure: cab seat fixed earlier)

- [x] Traffic police run their junction: palm raised to the way held, the other arm waving the other way on, the
  signals following his phases (the queue that's waiting gets its turn); one officer at most, at some busy
  junctions, only once that part of town is built (they stood in the empty void before)
- [x] Checking points stop vehicles: one officer waves a vehicle down, it pulls in, the other walks to its window,
  checks the papers and waves it on. The player too: stop for the check (a stolen car is spotted), or drive through
  and they come after you. The jeep and the barricade are solid
- [x] A jam (three or more vehicles stuck 20 s): an officer walks in and lets one way through at a time, then leaves
- [x] Narrow-street head-on jams re-tested (six runs of 3-4 minutes in Kannur): no head-on lockups. A pile-up of a
  dozen autos for minutes near the start was a lane with no way on: one-way carriageways ending a few metres short
  of the road they run into (the map's pieces sharing no point there), so the first to reach the end stopped for
  good. They run on into the nearest lane starting just ahead, on road all the way (11 such ends round Kannur, now 0)
- [x] Police (and racers, story drivers) drove 1.7 m off their lane on average, often over the centre line: every
  route was shifted 2.6 m to the right (a rule for roads whose route is the centre line); Kerala's routes are the
  keep-left lanes themselves. Followed as they are now: 0.4 m off on average
- [x] Police and other AI drivers ran into trees, poles and walls: they cut bends and junction corners (steering for
  a point across the inside, 1.3-1.5 m off the lane), went back on the throttle at full lock while still turning,
  came at the first of two sharp opposite corners at 55 km/h (the pair counted as one gentle bend), and drifted a
  metre off the lane. They look less far ahead on a bend, never aim across the verge, hold the corner's speed until
  lined up, judge each sharp corner on its own and steer back onto the lane line. A drive test by the same driver,
  ~10 km round Kannur, now leaves the road or hits something at one place only (a tight junction turn straight
  onto a narrow canal bridge)
- [x] AI routes (police, racers, story drivers) cut across corners at junctions: the route dropped every lane point
  within 6 m of the last one, so where one lane ends and the next begins it ran straight across, a metre off the
  lane, and a car on it met the end of a canal bridge's parapet just past the junction. Only points on top of one
  another are merged now. Out of a sharp junction turn the AI also sped up at full lock and swung wide: it waits
  until it's straightened (and slows when a metre or more off its lane); a bridge's parapets keep a little further
  from a junction. A drive test round Kannur (three runs, ~9 km) now has no crashes or runs off the road;
  Thalassery, Mattannur and Taliparamba (one run each) a few scrapes and slips at under 20 km/h (the one looked at:
  a junction turn too sharp for the car's lock)
- [x] AI cars stopped with the brake held drove off backwards: in this game the brake at a standstill is reverse
  gear (a police car parked at a roadblock crept back; one with no route reversed away at up to 35 km/h). They
  stand on the handbrake now
- [x] Full-detail traffic cars cost up to 400k triangles each (the Scorpio; a Dzire 280k, an Ertiga or an 800 200k),
  and up to 8 of them were drawn that way at once on High (12 on Ultra), shadows on top. The nearest cars still get
  full detail, within a triangle budget per quality level (High: 1M; a short drive peaked at 1.0M, was 1.33M)
- [x] AI cars (police, racers, story drivers) ran wide at junctions, at more than a third of a town's sharp turns:
  lanes meet across a junction a few metres apart at right angles - a turn of 3-4 m radius - and a car turns no
  tighter than about 4.7 m at its lock, so it went over the far kerb or into a wall. A route's sharp corners are
  rounded now to an arc the car can steer (a corner split between one lane's end and the next one's start, or a lane
  starting with a hook, taken as one corner; a bend drawn with many points left alone); an arc that would cut the
  kerb's corner, or sweep the car's front corner off the far side, is moved across until it doesn't, the car easing
  over in the last few metres before it, as a driver swings out. The car also ran a few points ahead of itself along
  a curve drawn with close points (it moved on 5 m short of every point, and cut the curve by 1.4 m), and now aims out
  by what steering for a point ahead cuts off a curve. A route no longer drops a lane's start 1.4 m on from the last
  lane's end (it ran a car's width off the lane for 100 m, into a house's wall), and one starting 25 m ahead no longer
  reads as the car being 2 m off it (it steered hard into a wall). Every sharp turn in four towns driven from 30 km/h,
  clean: 77 of 135 -> 120 (Kannur 16 -> 33 of 38, Thalassery 24 -> 33, Mattannur 21 -> 29 of 31, Taliparamba
  16 -> 25 of 28; most of the rest turn back sharper than 120 degrees, which wants a three-point turn). The lorry in
  'Lorry War', stuck in the drain 0.8 km into its route, now drives all 7.6 km of it; a race's rival that stopped
  dead against a canal's parapet finishes
- [x] An AI car handed its next route only once it reached the end of the last one (police on patrol, street rivals
  cruising) met whatever turn the new one began with at speed: riding the roads round Thalassery, a car took a right
  turn at 58 km/h, off the road and into a house. The next leg is added on before the end now, on from where the last
  one ends and the way it came in, so the turn where they join is braked for like any other. A car slows in time to
  stop at its route's end (it braked only in the last 12 m, and came up to the end at 58 km/h); racers and police in
  a chase run on through. A cruise never heads for a dead end, and a car turning round backs up at walking pace and
  only while there's road behind it (turning at a dead end, one backed off at 25 km/h into a barrier)
  - [x] ...a route that has to turn round first is driven from its start: every point of it behind the car was
    skipped, and the car headed for its 21st point, 50 m off across the corner, at 45 km/h into a barrier. It starts
    from the piece beside the car running its way now, if there is one. A three-point turn is forward on full lock as
    far as the road goes, back on full opposite lock as far as the road behind goes, and again, each leg a moment at
    least (a reverse called off the moment it began had a car sitting nosed into a road's edge); in a narrow lane it
    may use half a metre of the verge, and it isn't taken for being stuck while it's at it (cars were reset mid-turn)
- [x] AI cars still ran wide at some tight junction turns (Mattannur: 0.9 m off a 110-degree right turn into a side
  road). The turn's speed was worked out over all the turning in 20 m, the side road's bend after it too, so a turn of
  5.5 m radius was planned at 20 km/h; the brake came on only at 1 m/s over the plan; where the side road bent gently
  away from the junction the arc got half the room, and was rounded to 3.9 m, tighter than the car can steer; and
  steering for a point a few metres ahead turned the car in early, inside the arc and pointing less round it, so it
  couldn't get round the end. Now a junction turn's speed comes from its tightest stretch (15 km/h there), the brake
  comes on from 0.5 m/s over, an arc has the room up to a gentle bend, and at junction pace the car follows the route
  itself: the route's own curvature a moment ahead as the wheel angle, with the way the car is going against the
  route's heading and its distance off it taken out (a route tighter than the car can steer - an acute turn - is
  still steered for a point ahead, which cuts in as it must). Through that turn the car keeps within 0.3 m of its line
  - [x] ...and the acute turns: an arc can be moved out up to 4.6 m into a junction's mouth (3 m at most before, and
    a 125-degree turn round a Y-junction's tip clipped the tip); an acute left is rounded widely too where that keeps
    to the road all round; a corner too sharp for any arc is a proper three-point turn, forward on full lock as far as
    the road goes and back on full opposite lock (steered only as hard as the point ahead asked, a car shuffled a
    metre back and forth at a 140-degree Y-junction for 14 s); and the swing back to the lane after an arc moved out
    ends on the lane (it was put that far along the straight line out of the corner, 2 m off a lane bending gently
    away, and a car went to the road's edge and into a barrier). Every sharp junction turn round Kannur, Thalassery
    and Mattannur driven from 30 km/h: 96 -> 98 of 99 clean (Kannur 32 of 33, Thalassery 35, Mattannur 31); the last
    is a 140-degree turn at a Y-junction, done as a three-point turn in 13 s, half a metre onto the verge. Rides of
    4 km round each of the three towns: no incidents
- [x] The same again round Taliparamba, Payyanur and Iritty, and what was left over from the first round:
  - [x] An AI car came out of a right turn 0.4 m wide and into the corner of a house standing just off a narrow street
    (Taliparamba). A car's middle runs inside the way it points round a bend, so the car was steered by the way it
    was going - and at the arc's end, the wheel coming straight, it still pointed 13 degrees short of the road out
    and set off along its nose. It's steered for its rear axle now, the one place on a car that goes the way it
    points: on that turn it comes out pointing along the road, within 0.16 m of its line
  - [x] A turn that doubles back tighter than the car can turn - from one fork of a Y-junction into the other, 155
    degrees in two corners 4 m apart (Iritty), or an acute left with no room for an arc - was swept round on full
    lock, 2 m off the far side of the road. A car whose next point lies inside the circle it turns on at full lock
    does a three-point turn there and then. (The 140-degree Y-junction turn in Kannur left over last time is clean
    now too)
  - [x] An arc moved out into a Y-junction's mouth that still didn't keep to the road all round was only steered for a
    point ahead, cutting in: the car's inside rear corner went 0.6 m over the junction's tip (Payyanur). Steered for
    its rear axle, the car holds to the arc
  - [x] The nearest junction to a place - where the GPS's way starts, a police car's or a rival's route, the way to an
    incident - was looked for 100 m square by square and the first one found taken: in a test, one time in ten not
    the nearest, up to 90 m further. A car in Payyanur was routed from a junction 53 m off behind the houses, not the
    one 29 m up its own road, and set off across the verge for it, into a tree. It's the nearest now
  - Every sharp junction turn round the six towns from 30 km/h: 188 of 189 clean (Kannur 33 of 33, Thalassery 35,
    Mattannur 31, Taliparamba 28, Payyanur 31, Iritty 30 of 31). The one left is a 134-degree left in Iritty: a
    three-point turn, on the road, slower than the test's 14 s. 5-minute rides round Taliparamba, Payyanur, Iritty and
    Kannur: no incidents
- [x] The streets round the player, watched for 3 minutes at a time in the middle of each of the six towns (the player's
  car stopped in the road, the traffic and the people going about):
  - [x] A traffic car near the player drives on the real vehicle physics, and it took every junction turn at up to
    27 km/h however tight: through a 90-degree right turn 5 m long it ran 7 m wide, over the verge to a wall
    (Taliparamba). Cars near the player slow for the bends and turns ahead now, as two-wheelers did. And one run off
    its line was meant to go back to the traffic model there and then: within the physics' range the next frame made
    it a new body where it stood, so it pushed at the wall for good, its place on its lane running on ahead at 8 m/s,
    and the traffic behind queued for two minutes. It's put back on its lane now
  - [x] Traffic queued behind the player's car stopped in the road, for good, honking. A car or bus behind one that's
    been stopped a while now waits a car's length back and goes round it when nothing's coming the other way and it
    isn't at a junction, slowed to 25 km/h going by; two-wheelers filter past; on a street too narrow to get by, it
    waits. A car coming the other way on a narrow street stopped for the player's car parked in the other lane, 2 m
    across: only what its body would come within half a metre of counts now. Traffic goes round a wreck that has lain
    still a while the same way (a scooter down at a street's mouth held up everything behind it, and the junction)
  - [x] ...and waiting to pull out round it, a car waited for one standing in its own lane further on, itself waiting
    at the junction the queue had blocked: the street locked solid. A car standing still beyond the stretch needed to
    get by counts no more, nor one an officer clearing a jam is holding for it. That officer walked off after 8 s
    whenever every car stuck there was one he was holding (nothing counted as stuck): he stays till the jam's gone
    now, and waves the other lot on straight away when there's no one in the lot he's waving
  - [x] AI cars (police, story drivers, rivals, an ambulance on its way to an accident) came up to a car stopped in
    the queue at 3.5 m/s and shunted it: they stop short now. And they steered away from and slowed for a car coming
    the other way in its own lane on a narrow street
  - [x] Parked cars and scooters were put down where the player's car stood (a scooter parked into it was knocked flat)
  - [x] Traffic stuck a long time out of the player's sight goes quietly (another comes), but only 45 m and more off,
    and "out of sight" took in everything within 60 m: the queue behind the player's car stopped in a narrow street
    stayed for minutes and backed into the junction. One stuck 40 s behind the camera or well off to its side, 12 m
    and more from it, goes now (Mattannur: 8 stuck -> 5, those in view)
  - [x] Going round the player's stopped car: one set off with the road clear and met the traffic coming the other way
    half way out, and neither could move again. It looks again until it's half way out, and pulls back in behind if
    something's coming. A car on the vehicle physics settled a few inches short of the line it was given and stood
    beside the player's car for good: it's aimed a little further out, and goes by once its front is clear. A scooter
    told to go round at 7 m/s rode into the back of the player's car before it had leant out of line: it brakes for
    it till then. A car, a lorry, a KSRTC bus and a scooter each get by in 4-12 s on a wide road, a car and a scooter
    on a narrow street (a bus on a 5 m street waits: too narrow)
  - [x] Autos arriving in a narrow Kannur street, no room at its kerb, stopped on top of one another for seconds at a
    time: one pulling in took the one already stopped there for a parked car to go round, but its own pulling in held
    it to the line. It pulls in behind it now
  - Then: no traffic driving off the road anywhere (it was 650 car-seconds in 3 minutes in Taliparamba; now one
    car-second in all six towns), no crashes between traffic, nobody standing in the road, nothing stuck in five of
    the six towns (the sixth: Mattannur, the player stopped 12 m into a narrow street off a busy junction - 4 m
    across, neither way can get by, and the queue backs into the junction), traffic standing still 2-21% of the time
    in those five (was 16-33%), and 7 one-second overlaps between traffic vehicles in all six (15 before)
- [x] Police chases through the towns, at heat 1 to 5, with the player's car driven off along random routes through
  the traffic (or left standing), in all six towns:
  - [x] A unit came in at a junction's middle facing one of the old grid city's right angles - 108 to 177 degrees off
    its lane in Kannur - and set off with a three-point turn. It comes in now a little way along a lane out of the
    junction, facing its way (the one heading most toward the player), clear of the traffic, and only where there's a
    way by road to the player (on a stretch the lanes don't join to theirs, units stood for good with nowhere to go).
    And from the junctions round the player: drawn from every junction loaded, few fell in the ring (in Taliparamba at
    heat 4, two units came of five)
  - [x] Its way to the player went from the junction nearest it (often the one behind it) to the one nearest the
    player, then straight at them. Now it's on along its own lane to the junction ahead, through the junctions, and up
    the player's lane to where they'll be - or their road's other lane, met head on, whichever's the shorter way. The
    wrong way down the player's lane where no lane leads into its start yet: on a one-way street in Taliparamba's
    middle, starting at the edge of a map tile not built yet, no unit found a way to them and none came. A hairpin at
    a junction counts as a good way round (at a junction its way doubled back at, a unit spent 11 s on a three-point
    turn)
  - [x] Where no way was found (the player turning through a junction, between the lanes), the old one was swapped in
    for the route the unit was on: at 117 km/h one turned for a junction behind it and went into a building at 100. A
    unit keeps its route then, and a new way that turns sooner than it can slow for waits for the next look
  - [x] Straight at the player when close and in sight only where the way there is all road, or they've left the road
    (straight at them at 42 km/h, a unit left the road and hit a tree). No faster than two and a half times the
    traffic's pace on the road it's on (one did 160 km/h through Payyanur's streets), and closing on the player no
    faster than it can slow back to their pace (at 166 km/h 90 m off, one couldn't follow their turn, into a building)
  - [x] Traffic makes way for a siren: over to the kerb and down to a crawl as a police car or an ambulance comes up
    behind, or at it head on in its lane (it never did: units queued behind a scooter). A unit steers round a car
    pulled over for it instead of slowing
  - [x] Heat 4 and 5's roadblocks were never put up in Kerala (the grid city's junctions were looked for). Now the road
    ahead of the player is followed ~240 m, the straightest way at each junction, and two jeeps parked across it out
    of their sight (three on a wide road, one on a narrow one), angled in toward them, staggered so they don't touch
    each other or the kerb (spread evenly, they overlapped and were thrown apart at up to 25 km/h, one into a
    building)
  - [x] The chase's "last seen" place started at the grid city's middle, 200 km off (or where the last chase lost the
    player): a chase that went quiet before any unit had seen them sent the units to search there. It's where the
    chase starts now. A player sitting still in the open got away 26 s in without moving, the units not there yet:
    out of sight counts once they're 60 m from where they were last seen, or after a minute unseen
  - [x] Heat going up gave the Bolero the old interceptor's engine and grip; it's scaled from its own now. A unit left
    400 m behind out of sight (550 m in sight) goes, and a fresh one comes in nearer
  - Then, the last round: busted in Iritty at heat 5 (21 s, the roadblock up at 1.6 s), Kannur (87 s), Taliparamba at
    heat 4 (80 s, eight units and a three-jeep roadblock) and Payyanur; away in Mattannur after 53 s (the units kept
    ~100 m back, out of sight round the buildings). Units come in on their lanes facing their way, nothing over 30 km/h
    hits anything (it was 74-100 km/h into buildings), and traffic pulls over for them (up to 3 minutes' worth of
    car-seconds a chase). Left: Thalassery's middle, where the player's street (the bus stand road) ends at two service
    roads with no traffic on them, so the only way in by road is a long way round - units take 40-60 s to get there
  - [x] ...a unit was sent from a junction picked as the crow flies, 140-280 m off: in Thalassery's middle most of
    them meet the player's street only 1-1.4 km round by road. Of up to three junctions now, the one with the
    shortest way by road (215 m there): the first unit with a player standing there in under 20 s, busted at 26 s

- [x] Street life in all six towns again (tools/dev/townlife.mjs, which itself crashed the first time two cars
  overlapped - its detail switch wasn't passed into the page): cars drove through one another at junctions, 5 times in
  Kannur and Iritty in 3 minutes, 1-2 elsewhere. A car coming the other way was always taken to be in its own lane and
  ignored - also one held at a junction's mouth on its turn, nosed into the road, which an auto then drove straight
  through. Only one on an ordinary lane is ignored now; at a junction, of two nose to nose, one gives way. Overlaps:
  Kannur 5 -> 0, Iritty 5 -> 0, Thalassery 2 -> 0, Payyanur 1 -> 0; Taliparamba 0-1 a run (one jam with the officer
  waving cars on, 65 samples of three cars pressed together, not seen again in five more runs). Left: Mattannur's
  queue behind the player's car stopped in a narrow street (nowhere to go round)
  - [x] ...and two cars that came to overlap at a junction (a Scorpio on its turn, a Dzire at the junction's mouth)
    stood one in the other for the whole three minutes in Thalassery: each had the other ahead, and of two like that
    each car lets the one nearer the clash go first - but the step that pulls overlapping cars apart held the later
    one regardless, which here was the one meant to go. It holds the one further back too now: Thalassery 28 -> 0,
    Kannur 3 -> 0. All six towns after this round: nothing stuck anywhere (Mattannur's queue included, this run),
    nobody in the road; overlaps 0-3 a town, a second or two each as cars squeeze by, Mattannur 7 among the cars
    squeezing past one another beside the player's car in its 5 m street

- [x] Hitches while driving into new country (a tile's build stalling a frame): every step of a tile's build timed
  on a drive (headless, its CPU about half a desktop's). The worst were the ground's mesh (up to a quarter of a second:
  its normals by three's general routine), the first street of a tile (a long road's kerbs in one go, a sixth of a
  second), a tile's roads or walls merged at once (an eighth), the canals' mask (a seventh) and the canopy shade (a
  twelfth). Now the normals are worked out straight from the arrays (several times faster), the long loops pause when
  the frame's share is used, the merges copy a few parts at a time with a pause between, the mask is drawn, read and
  turned over in pieces. The minimap's 5 km picture was redrawn whole (every road, waterway and house of up to 25
  tiles, ~35 ms) each time a tile arrived: now a tile that arrives is drawn in on its own, and a new picture for where
  you've got to is drawn behind the scenes, two tiles a frame, then swapped in. Frames over 40 ms on the same drive
  21 -> 11, the worst 269 -> ~170 ms; what's left comes in pairs with every system slowed at once: the garbage
  collector (the build's churn of JS arrays, still to cut down) and shaders compiling (in the test, without a GPU)

- [x] Cars driving into each other on a small junction with no signal (Kannur, three village lanes meeting in 5 m,
  turns 2.5-6 m long): of two that saw each other the further from the conflict went on - but the one that gave way
  was already standing in its turn, and the other crept into it. Now a car doesn't go into a small junction (its turn
  under 10 m) while another is on a turn there that crosses its own or comes into the same street (worked out once a
  pair, from the turns' lines); through a bigger one, as before. Six towns, 2 minutes each: overlaps 7 -> 0, cars
  standing 17.5 -> 19 % of the time (held at every junction's mouth, not only the small ones: 21 %). Runs vary a good
  deal from one to the next: one pass each
- [x] ...and in Thalassery a car and a bus stood one in the other for two minutes, 73 % of the town's traffic stopped
  behind them (other pairs at the same spot in each of three runs). East of the bus stand the road splits into its two
  one-way carriageways only 22 degrees apart, and a lane of the inbound one, set off its line toward the other, ran
  across the outbound lane in the first 10 m from the junction. Each car took the other for one coming the other way
  in its own lane, and drove on into it. Lanes of two roads that leave a junction within 30 degrees of each other are
  cut back from it now till they're 2 m apart (13 of the 1,171 lanes round Thalassery), and the junction's curves join
  them up from there. Six towns, 2 minutes each: overlaps 0/4/0/0/3/10 -> 1/0/0/0/0/0 (Kannur's one, two autos for a
  moment); the road scan round Thalassery the same (kinks 10/4/1)
- [x] ...and the 2.5 m a lane is cut back from each junction was never cut off a lane of only two points: a third of
  the lanes (190 of 539 round Kannur - every straight piece of road between two junctions) ran right up to the
  junction's middle. A car waiting at a signal there stood half a metre into the crossing road, and its turn was a
  kink a metre or two long that it pivoted round. Every lane is cut back now, whatever its points (2 m of it kept at
  least); the junctions' turns are proper curves. The road scan: Kannur kinks over 6/12/20 cm 85/9/0 -> 92/10/0,
  Thalassery 10/4/1 -> 12/4/1 (the longer turns cross more of each junction's surface)
- [x] ...and a junction in Iritty where two roads leave 54 degrees apart: their inner lanes met in a "left turn" 0.1 m
  long, and a hairpin turn from one road into the other swept over the end of the other's lane, where a car stood
  waiting for it - an auto and an M800 nose in nose for a minute (25 samples of 3 minutes). Lanes leaving a junction
  within 60 degrees of each other are cut back now wherever they come within 2 m (73 of 1,171 round Thalassery, most
  by a metre or two; a plain crossroads' corners aren't). And a car coming the other way on another road's lane was
  always taken to be in its own lane and ignored: it is now only if the two lanes never come within a metre of each
  other (worked out once a pair, crossings between their points included). Six towns, 2 minutes each: overlaps
  0/0/0/1/0/23 -> 0/0/0/0/0/0; Iritty again twice, 3 minutes each: 5 and 0 samples, two cars brushing in passing,
  none at that junction. The six missions with an AI car driving pass, twice over
- [x] tools/dev/townlife.mjs says what holds each stuck car up, as the traffic itself has it (the car in front, a
  junction's turn, a signal, an officer...) and what holds that one
- [x] Buses and lorries, looked at from above at a signal and traced where two buses stood in one another:
  - a KSRTC bus waiting at red stood with its front 3 m into the junction: where to stop was worked out from a
    vehicle's middle, so the longer it was the further its nose went over the line. A bus or a lorry stops by its
    nose now (at a signal and at a small junction's mouth); a car, an auto or a bike where it did. (By its nose, an
    auto came 0.8 m nearer, into the turns across its way, and Thalassery locked solid: so not those)
  - a 12 m bus was set on its lane by its middle, facing the lane's way there: on a bend its front corner swung 1.4 m
    across into the other lane, and turning at a junction its tail swung over the lane beside it. A bus or a lorry
    lies along the line between its axles now, each on its way, as a real one tracks
  - going round a wreck, a lorry swung fully out into the other lane (3 m), and what came the other way took it for
    one in its own lane and drove into it. One swung out more than half a metre is given way to now
  - and a bike waiting at the end of its lane for an Ertiga on its turn, the Ertiga waiting for the bike in front of
    it, stood three minutes, the town's traffic behind: a car at a junction's mouth doesn't wait for one on its turn
    that's waiting for it
  Thalassery, 3 minutes a run: two buses in each other 5-7 s at a time, and once 268 samples of a jam -> five runs of
  1-2 samples of two cars brushing; six towns, 2 minutes: overlaps 1/4/1/0/0/1, all brushes, nothing stuck but behind
  your car in Mattannur's narrow street
- [x] Stop lines at the signals: a white line across each lane coming in, where the traffic's noses stop at red. And
  where they stopped wasn't always right:
  - just short of a busy junction there's often a zebra crossing, and the traffic waited on it at red, 2 m in. The
    stop (and its line) is 0.6 m short of the crossing now - 4.9 m further back on about one approach in ten
  - where the map's road is cut a few metres short of the junction (another road joins there, or the two halves of a
    junction are 5 m apart) the last piece of lane is too short to stop on: its line and its stop were inside the
    junction. They're on the lane coming into it now, at its end if need be (up to 10 approaches a town)
- [x] A knot of little one-way pieces by the Thalassery fork had cars at 9-10 m/s driving through each other: a
  junction's curve from one lane to the next is drawn through where the two lines meet, and there they met behind the
  first lane's end - the two all but parallel, one set off to the side - so a 10 m gap became a 30 m loop back across
  the junction. Where the lines meet behind the one or past the other, the curve is an S between them now (round
  Thalassery, curves over 15 m long 2 -> 1, an ordinary turn). And the cut that keeps two roads' lanes apart where
  they leave a junction close together goes back 8 m at most, not 15
- [x] Two buses stood one in the other at a Thalassery bus stop, 5-11 s at a time, run after run: a KSRTC bus came up
  behind a private bus already pulled in there, took it for a parked car to go round - and pulled in to the same stop,
  back to the kerb, into it. A private bus did the same onto a Scorpio parked there. A bus doesn't pull in at a stop
  something's already standing at now; it goes round it and on. Thalassery, 3 runs of 3 minutes: that stop 11 samples
  -> 1; six towns, 2 minutes: no overlaps anywhere
- [x] An auto turned right across the player at Kannur's middle where the player's street bends before the junction: whether
  they'd meet was judged straight ahead of the player's bonnet, which missed the turn. Judged along the street now

## People
- [x] Arms that flew out to the sides for a moment whenever somebody began, repeated or ended a movement - at every new
  line of a talk, say. Walking and standing gave way sooner than the movement came in, a movement repeated began from
  nothing, and what a body's clips don't add up to three.js makes up with the model's own bind pose. The shares are kept
  in Human.js now and always add up (two story talks watched frame by frame, 900 frames each: arms out in 4 before, 0
  after)
- [x] Feet: 7 to 28 cm into the ground on the smallest lanes (drawn, but nobody's carriageway) and on the paved gap
  between a dual carriageway's halves at a junction. Measured against the ground as drawn: Thalassery 768 of 785 places
  within 3 cm before, 707 of 715 after; Kannur town 1,179 of 1,185
- [x] Eyes: the crowd's heads had their body model's eyeballs, not their own - bulging, staring. Their own now. The
  story's people have skin and hair of here (Leena, Rajan, Nandini), and Sajan and Unni are people of the wardrobe like
  everyone else (always the same two)
- [x] Clothing: men in plain shirts over dark trousers, khaki or a white mundu, black hair; women in sarees; no kurtas or western dress in crowds, drivers or riders
- [x] More women: four saree models (two new: yellow and rose), and churidars (a kurta-coloured top over leggings) on the two women avatars; models with their origin at the waist now come out the right size
- [x] Riders: helmets (riders wear baked helmets; the 'turban' was a helmet on the old kurta models, which no longer ride)
- [x] Characters torn into spikes up close (hands, faces, hair, clothes; the 'blocky' hands at the wheel): the map's
  coordinates run to 200 km and the GPU skinned in float32 there (~1-2 cm steps). Skinning is now worked out about
  the camera: every character smooth
- [x] People sitting in mid-air on the road, hands on a wheel that wasn't there (by a mission marker): the drivers of
  the traffic, seated by a system run apart from the drawing of the cars, which froze with the game while the cars
  drew on. They are seated now right after the traffic is drawn, every frame and whatever the game is doing, and
  only in a vehicle drawn that frame (none in a replay's; a multiplayer guest's traffic gets its drivers too)
- [x] A mission's light column filled the screen yellow when the car stood on the marker: the columns (missions,
  races, garages, contacts, businesses) are brightest at the foot and fade up into the sky, and fade out as the
  camera comes within ~9-30 m (a contact's or business's within ~4-20 m); the ring on the ground stays
- [x] People flying off when hit (and riders thrown from bikes): the ragdoll was started with its limbs' motion for
  1/60 s and stepped at half the frame time, so a person left at twice the car's speed at 60 fps and nearly five
  times at 144 fps (50 km/h: hips 5.8 m up, 45 m away). It steps at a fixed 1/120 s now: hips 1.4 m up, at rest
  ~10 m on, at any frame rate; the feet don't grip the road in the first instant (the body toppled where it stood);
  a fast car carries a person over its bonnet instead of firing them ahead at its own speed
- [x] On foot, the camera sat right behind the character's head indoors and against walls (the bank's vault and
  cash racks hidden), and could end up behind an electric pole or a tree. Up close it now goes over the right
  shoulder and looks on past it; the line to the character is checked every quarter metre, so a pole or a trunk
  brings the camera in front of it at once (easing back out after); low walls and counters below it don't count
- [x] People standing or walking in the road, round the six towns' centres: a tea stall's drinkers stood in a ring 3.6 m
  out in front of it whatever the room, in the road 1.6 m from the lane's middle; a bus queue was spread along the
  map's north-south and east-west lines, so across a north-south road; a walk along the road's edge was checked
  against the carriageway at five points only, and a side road's mouth between two of them was walked across;
  someone who crossed the road walked on along the far side on the near side's walk moved across, which a road
  joining there or a one-way street's other edge put in the carriageway; and an accident's onlookers stood round it
  anywhere, in the lane the traffic was being waved past in. All of them keep to the road's side now (in the
  carriageway, not crossing: 295 of 4,300 looks in Taliparamba, none now)
- [x] People getting on a bus walked to its middle, half a bus's width out in the road, stepping out into the
  carriageway: they go to its door, on the kerb side by the front (Thalassery's middle: 23 looks in the road in 3
  minutes, 3 after)
- [x] Taliparamba's middle: two people stood in the road for minutes, and a car waited at a lane's end. Both were
  just over the edge of the map tile the player was in, 20 m off, on the next tile - not built yet (it was built
  third, after one whose nearest edge was 300 m away). A spot for people to stand (an accident's onlookers, a tea
  stall's or a bus stop's group, a traffic officer, a police check's jeep) was taken as off the road there, the road
  not known yet. Those spots are only taken on built ground now, and the tiles are built nearest edge first (that
  one second, 15 s sooner). Again: none in the road, no car off it
- [x] On foot round the six towns, walking and running at walls, houses, trees and traffic for two minutes each: no
  step through anything solid, never inside it, the feet never under or over the ground, no errors
- [x] Checked, nothing to fix: two players on one server in Kannur (each sees the other within a metre of where they
  are, one runs the street traffic and the other sees its 20 cars, a friend who takes a scooter is seen on a bike,
  no errors); a save slot in Thalassery loaded after the page is reloaded (back on the spot, on the ground, its
  cash, story and paint); Thalassery at evening, night and in the rain (headlights, street lights, the wet road)
- [x] Half of Kerala's traffic is two-wheelers, and none of them could be taken: F at a scooter did nothing (only
  cars were in the list of what can be stolen), and once added, getting on one threw (the rider's seat and pose
  were looked up among the garage's bikes) and the renderer drew it as a four-wheeled car with no one on it. The
  scooter, the commuter and street motorcycles and the classic thumper can be taken now - "steal this bike" - on
  the same single-track physics as the garage's bikes, from their real mass, wheelbase, wheels and top speed (a
  little more go, for a game's pace, as with the auto), ridden sat up as they are (two new riding poses: a
  commuter's, and a scooter's, feet forward on its floorboard). Ridden 3 minutes round Kannur, a scooter and a
  Bullet: nothing to report. (ride.mjs --steal type: a traffic vehicle taken as the player would)
- [x] A fight on foot: someone punched to 3 hp kept squaring up and punched the player, standing there, to death
  (25 s). Beaten under 30, most give it up and run now. (Punches, a shot at a passing car - its driver floors it -
  and the police's pursuit and arrival, on foot in Kannur: no errors)
- [x] Photo mode opened with its key while driving left you in the pause menu when you closed it: back to the drive
  now (from the pause menu, to the pause menu; from a replay, to the replay). And leaving a replay that had never
  begun (nothing recorded yet) threw an error. Every screen opened and closed from a Kerala drive - map, pause,
  photo, replay and photo from it, garage, night and rain, a save, out of the car and back in: back to driving each
  time, no errors
- [x] Into the houses and shops on foot, checked for the first time (tools/dev/indoors.mjs): a dozen buildings in each
  of the six towns - the door found at a wall, in, walking and running about inside 15 s, out. All 72: inside the
  walls, on the floor, never through a wall or a piece of furniture, out on the ground clear of everything; no errors
- [x] On foot, a garden wall (1.25-1.65 m) or a railing stopped you for good: a jump reached 0.9 m, and the only way
  on was round, through someone's gate. Jump at one now (facing it, within reach) and you climb it: hands on the top,
  hauled up onto it, over and down the far side; a waist-high barrier is vaulted, quicker. Not a building, not one
  thicker than a wall, nor where the far side has something solid or a car in the way, is the river, or is a drop
  of over 3 m (a bridge's railing). Where another garden's wall meets it, so the spot straight across is on that
  wall, you go over a little along it. The on-foot test jumps at what stops it: stuck against something 28 times in
  the six towns before, 8 now (between two houses, into a house's wall), no step through anything, never inside it
- [x] The same few people over and over. Everybody is somebody now: walkers, drivers, riders, police, a bank's staff and
  customers, taxi fares are each made from a number of their own - face, build, height, age, hair, clothes, name, manner
  (src/player/People.js). A census keeps who is about, and nobody there looks like, or is named as, anyone else there
- [x] People took no notice of each other, or of you. Now (src/world/Manners.js, StreetTalk.js, Human.js's gestures):
  - those at a tea stall or watching an accident talk in turns, eyes on whoever speaks, a glass of tea in the hand; two
    who know each other stop in the street for a word. What they say is shown when you're near enough to hear it
  - they give way to each other on the footpath, keep to their own line on it, and wait their turn behind a slow one
  - waiting alone, they look at the phone, take a call, look up the road for the bus
  - on foot you can talk to anyone (the event key): who they are, what they do, what they think of the place. A shop's
    keeper greets you as you come in. Walk into someone and they say so
  - a gun pointed at them: hands up, then away. The horn: a look, a step aside - never one into the road - and after the
    fourth time a wave of the arm. A near miss, a crash: heads turn, hands go to heads
  - someone knocked down has people come to them: one kneels, one calls for help
- [x] A folded lungi came out through a long kurta: under one the cloth is let down, and what the kurta covers isn't drawn
- [x] Tea stalls had half their customers standing in the counter, and nobody serving. The customers are at the counter, at
  the ends of the bench and beyond it, never in the road; the stall's owner is behind it, talks with them, and stays when
  the rest run. (The stall's box stopped short of the counter: one could walk into it)
- [x] People walked, crossed, drove and talked by the same few rules, whoever they were. There's a small model for it now,
  trained for this game (tools/brain, 0.7 million numbers, 700 KB; src/ai runs it): what each does goes by their age, sex,
  temper, work, the hour, the rain and what's round them. Grown-ups only, 18 to 85
  - they walk at their own pace (1.35 m/s in their thirties, 1.08 in their eighties), run when they must, keep out of each
    other's way, wait at the kerb and take the gap they'd dare; drivers follow closer or further back, and turn across
    the traffic sooner or later. Its driving is held to a safe distance by the old rule underneath, should it misjudge
  - they talk of some 75 subjects in words of the model's own, walking side by side or standing, and answer you: over 200
    conversations none malformed, nobody called by a form of address that doesn't fit their age and sex
  - the old stoop, talk slower, and some go with a stick
  - it learned from streets copied out of the game, published figures by age, some figures set by hand, and conversations
    written for it: not from recordings of real people (tools/brain/README.md says which is which)
- [x] Walkers went up and down one piece of a road for ever. They go on into the next one, round corners and over junctions
- [x] Every shop was the same inside, whatever its board said: shelves of coloured boxes in a hall as big as the whole
  building. One goes in to the shop whose front it is now, a room as wide as that front, under its own name; what's in it
  goes by its trade, 32 of them (the tailor's machines, the medical shop's walls of small boxes, tables and benches where
  there's food, barber's chairs and mirrors, tyres, sacks of rice and spices, bolts of cloth, books, gold under glass).
  The counter faces the door, with a till, jars and a bill book on it, and its keeper says something that fits the trade
  (src/world/ShopRooms.js; `_shop` in Interiors.js)
- [x] Port Halvern: two men in three had no forearms under their short sleeves, and some no shirt, trousers, shoes or head:
  one of the models people are put together from (kl_elder) was only loaded for Kerala. Loaded there too; of 600 people
  made up for either town, nobody lacks anything. No kurtas on its men any more
- [x] Port Halvern's drivers: the van's had their head in the roof and a second wheel over the car's own, the lorry's and the
  bus's sat on the wrong side of a left-hand-drive cab. Seats and wheels measured from the models cut open; their hands
  are on the wheels
- [x] Indoors, what went by in the street still reached one through the wall: a lorry passing close threw one up to 3.8 m
  across one's own room
- [x] Every saree had a patch in the blouse's colour behind the right knee, and rags of the wide border round it: the
  blouse is painted in its own shape now, not in rectangles that reached over the pallu's corner; the turns underneath
  have the pattern too, and the border is narrow on the corner that's tucked in
- [x] Dzires, Brezzas, Scorpios and KSRTC buses showed two number plates: their model's own blank one and the lettered one
  above or below it; one private bus had its maker's name on its own. The lettered plate goes right over it now, and Port
  Halvern's vans, trucks, buses and jeeps carry theirs on the bumper, two motorbikes on the mudguard (`tools/dev/platefit.mjs`, `OWN`)
- [x] About one shop in seven had no counter and nobody in it: tables, benches and beds were put in first and took its
  place. The counter goes in first now (70 shops entered, 70 keepers)
- [x] The player's car left at a junction (or standing in the middle of one) blocked it for good: traffic went round one left
  in a street, but not there. Now, after 8 s, they steer round it at a walking pace on whichever side is clear, after a
  while with two wheels on the verge, the one close behind waved back a little if need be. A bus still can't get by a car in the middle of a small junction, and waits
- [x] Three cars at a small junction, each across the next one's way, waited on each other till an officer came (107 s in
  Kannur). After 8 s the drivers sort it out: one goes, the others hold for it. Thirteen such rings set up on purpose:
  41 s to come free before (two not in a minute), 19 s now
- [x] Patrol cars and the street racers saw only the traffic: not the player's car (sent down a street with it standing there,
  they drove into it at 30-40 km/h, 10 times in 10, and threw it 5-13 m), nor one another. They see everything on the road
  now, stop for it and go round it, on the verge where the lane's too narrow; too close up, they back off first (18 tries:
  two light touches, at walking pace). On the narrowest lanes, with no room at all, they wait
- [x] A wreck at a junction was waited behind for good, like the player's car there: traffic steers round it the same way (six
  wrecks set down at junctions: 40-73% of the traffic near by standing before, 5-22% now). A long vehicle steering out turns
  about its back axle, and with no way round takes another way out of the junction if there is one
- [x] On hillside roads people walked along the foot of the bank beside the road, or under a pavement built out over it, only
  their heads level with the road (in Iritty 7 in 10 of them). They walk up on the shoulder now: each stretch's line is as
  near the road as the level ground needs, two together go one behind the other where there's no room for both, and nobody
  steps off the edge. More than 35 cm below the road: Iritty 72% -> 2-4%, Mattannur 40% -> 6%, Taliparamba 25% -> 1-6%,
  Kannur 10% -> 2%; more than 80 cm: 55% -> none in Iritty
- [x] No rider in the traffic held the handlebars (open hands beside the grips), and most drivers were not at the wheel: a
  Scorpio's driver sat in the third row, a Dzire's under the dash, a Thar's up to the eyes in it, a lorry's with the head
  behind the sign over the windscreen. Riders' hands close round each model's own grips. Every driver sits where that cab's
  wheel is, measured in the model, both hands on it; the five models that have no wheel, or no bars, get one
- [x] Everybody on a pavement stood in it, to the ankles, on a slope to the shins: the kerbs, slabs and ramps were only drawn.
  People, police and you on foot stand on what one sees there (feet more than 6 cm off: 28 in 100 looks, now under 2)

## Roads and world
- [x] Rooms: everything in them was a bare box of one colour, and most were empty of people.
  - surfaces: wood with its grain, cloth, plaster, glazed tiles, steel, granite; packets with their labels, sacks, books,
    medicine boxes, handloom sheets, a rug, a calendar, a newspaper, a hotel's menu (one stack of small pictures, so a
    room is still one draw call: `src/world/RoomTex.js`, made in about 0.1 s the first time)
  - shapes: cushions, mattresses and sacks rounded; pots, vases, lamps and gas cylinders turned; curtains in folds; leaves
  - what's there: a kitchen with a stove, pots and a sink, shelves of steel vessels, a brass lamp, plants, clothes on
    hooks, switches, the news on the television, something other than white outside the window
  - somebody at home in five houses of six (on the sofa, in the kitchen), customers and meals in the hotels and tea shops;
    they're there when the door opens, not a moment later. Seven new things for people at home to say and four for
    shopkeepers, spoken (44 recordings)
  - the corners' shading was the open air's: blue smudges a metre wide round everything. A room's own now
  - the view: over the shoulder, on the side where there's space, and one starts a step further in
  - on WebGPU the rooms had none of their light. They have it now
- [x] Windows on every street were black holes: frosted and tinted panes in their frames, curtains behind glass with the
  sky in it, a leaf left open
- [x] At night the light of the cars behind lay over the road as a flat beige fog (three police cars' at once hid it
  altogether): it brightens what it falls on now - tarmac, lines, tyre marks, the earth beside
- [x] The coast (looked at in the running game, from a beach and from a boat):
  - ground stood metres up out of the sea, painted sea-green: a survey point in the sea that read over 4 m (a cliff, a
    headland; the survey is 62 m between points) was taken for a hill lake's and sunk only 2.2 m. 25,271 points on 356 of
    the 367 coast tiles with roads. The sea bed is below sea level everywhere now
  - the sea mirrored the surroundings painted for the cars' paint, a town's roofs in oblongs across open water: it mirrors
    the sky it lies under now (the horizon toward the sun and away from it, and overhead). Black dots stood in the sun's
    glitter (the glint too sharp for the picture's numbers), and bands crossed the far water (waves finer than a pixel)
  - no beach: land ended in a ruled line. Sand along the sea's shore, darker where the waves have wetted it, and surf
    running in; found from where the ground really comes up through sea level, not where the map draws the coast
  - boats and a car going under took the water's height from the survey: a boat off a headland sailed in the air
  - every road on those 356 tiles gone over before and after (12,076 km): the same (steps over 12 / 20 cm 36 / 6 before,
    35 / 6 after; none under water). Drawn on both renderers; the boat ride's own test passes. Feet by the road measured
    against the ground as drawn: 1,404 of 1,424 places within 3 cm; the 20 others 5 to 56 cm out, at kerbs and road edges
- [x] On the WebGPU renderer a car could show its dark inside through its paint in stripes, 100 km and more up the map: the
  card worked out each part's place from the camera in short numbers, a centimetre or two out. Worked out in doubles
  now, as WebGL has it (three.js has a switch for it)
- [x] And on WebGPU, for the first game hour, grass black and cars dull wherever the sky's light should reach: three.js
  makes a blurred copy of the surroundings the first time something uses it, which was the shaders' warm-up while the
  game loads, and there it came out black and was kept. Made again by the first frame that is really drawn
- [x] The rings on the ground at a mission, race, garage, shop or job were slabs of colour up to 1.5 m wide (a race's start
  painted a whole junction blue): one thin line with a faint glow inside it
- [x] The game hung for a moment every so often while driving: building each new 2 km piece of the map ran some
  steps in one go (grading the roads up to 0.7 s, the ground maps 0.2 s, merging a district's walls 0.1 s, the
  street edges 0.25 s, the lanes kept clear of walls 0.1 s). They pause every few milliseconds now and the world
  spreads them over frames. Ninety seconds of driving round Kannur (this test machine, slower than a gaming PC):
  worst frame 0.74 s -> 0.15 s, time lost to stalls 9.6 s -> 3.2 s, the slowest 1% of frames 82 -> 55 ms; the roads
  come out exactly the same
- [x] Still hanging, worst at the start: (1) when the traffic models finished loading (often mid-drive) all 17
  vehicle types were made ready at once, a freeze of seconds (5 s on this machine): each is made ready a few
  milliseconds at a time now, in the background; (2) every material's shader was compiled the first frame it was
  drawn, a stall of a tenth of a second and more each on a PC: the menu's first frame compiled ~50 at once, the first
  frame of a drive 28, each new tile up to a dozen. They are compiled in the background (behind the loading screen,
  'Preparing graphics...', and before each tile, vehicle type, rider, tree model, parked scooter and person is first
  drawn); mid-drive compiles 22-33 -> 4 (the shadow pass's own). Tile meshes merge on a fast path, the terrain's
  index buffers are written straight into one typed array
- [x] Small hitches driving into new country, and a little lost every frame:
  - the place name in the corner (and the sound's district) was worked out every frame, twice, against every town
    and neighbourhood in the state: 0.4 ms a time, now and then 40 ms. It's kept until you've gone 25 m
  - a tile's traffic lanes were laid in one go (up to 50 ms for a town's): a few at a time now, the graph itself
    joined up all at once at the end (so a tile dropped part-way leaves nothing in it); the same 542 lanes and 969
    junction turns round Kannur
  - keeping walls and houses out of the lanes went a hundred colliders at a time (up to 30 ms), each tile's lanes
    gridded the first time - the eight tiles round it included: a few dozen at a time now, as the build's few
    milliseconds allow, each lane grid only the lanes by its own tile, in a step of its own
  - a dual carriageway's medians found in the same step as the road junctions (up to 50 ms): a step of their own
  Nine tiles round Kannur: build steps over 33 ms 6 -> 2-4, over 16 ms 37 -> 29; what's left over 33 ms moves from
  step to step run to run (the garbage collector, after the big merges)
  - [x] ...traced: one main-thread garbage collection in the nine tiles' build (63 ms); the rest is work. A tile's
    poles were laid in one go (up to 42 ms): a pause between roads now (19-23 ms). The trees' distant copies and
    their sorting into cells went through every plant at once: pauses in those too
  - [x] ...and again, each slow step traced to what it was doing and whether the garbage collector was in it:
    - the browser keeps a canvas's drawing to do later, all at once, when the canvas is read or uploaded: a tile's
      tree shade (tens of thousands of circles, ~45 ms), the land-use rasters (up to 30 ms at their read) and the
      canal mask. A one-pixel read before each pause has it done a slice at a time
    - steps that went through a whole long thing at once: the house infill along a road (every plot, 30-50 ms), a
      river's line looked over for roads (up to 70 ms) and its walls (36 ms), a road's junctions (60 ms), its centre
      and edge lines (40 ms), the grading's stamp along a road (40 ms), the flat roofs' and tanks' merge (50 ms), the
      medians (32 ms), the lanes' grid for keeping walls out of them (16 ms), the footprints' grid the trees look in
      (20 ms): pauses inside each now. The grading looked up every road's index with indexOf, twice over (up to
      40 ms): once, in a map
    The same nine tiles built (every mesh, plant, building and the canal masks compared). Over 16 ms: 20-30 -> 11-15;
    over 33 ms: 2-5 -> 1-2, and those are the garbage collector or one odd house (moving run to run)
- [x] Stutters on a drive (tools/dev/drive-hitch.mjs: an AI at the wheel out of Kannur, traffic, people and the tiles'
  builds all running, every frame timed and what took it):
  - every pedestrian put on a street looked through every lane of the 25 tiles round about (~50 000) for the ones
    within 200 m: a tea stall's group, a few at once, up to 90 ms. The lanes are looked up in the tiles the circle
    reaches only (a tile's lanes lie inside it, 1.5 m at most past its edge), and kept for the next 15 m; standing
    groups form a few milliseconds' worth a frame, nearest first; new characters are made a few milliseconds' worth a
    frame too (one from the pool whenever there is)
  - the plants near the camera were set out again every 45 m in one frame (~15 000 matrices, up to 50 ms - a stutter
    every couple of seconds at speed): worked out a slice a frame into arrays of their own and put in at once (the
    same plants, compared standing still)
  - a police checking point made a new jeep and two officers each time (~16 ms): the last ones again (0.5 ms)
  - the footprints' grid the planting looks in was kept for nothing after (~2 MB a tile, 53 MB in all): let go.
    What's live after a garbage collection round Kannur: 432 -> 349 MB
  Frames over 16 ms on a 3-minute drive: 142-206 -> 91-127; over 50 ms: 3-12 -> 2-3. What's left over 100 ms is the
  garbage collector (a major collection, 100-150 ms here, once a minute or so: the builds' short-lived lists, kept
  across frames, are promoted and collected late)
  - [x] ...the garbage, traced (a sampling heap profile through a load round Kannur, collected objects included):
    ~38 GB allocated for 25 tiles. The biggest single source, onRoad (5.3 GB, ~135 bytes a call), allocates only
    as the game has compiled it: a fresh copy of the same code, or the same function once its type feedback is
    cleared and warmed again, allocates nothing - nor does a fresh copy fed the game's own recorded calls. Left as is
    (grid keys as whole numbers, the grids as Float64Arrays, the loop as a module function: none of it changed it)
    Then cut at the source: 1395 -> 539 MB allocated a tile (the three tiles round Kannur, the same profile), a tile built
    in ~60 % of the time. Kerbs, walls, shadow skirts and sunshades are written straight into typed arrays (class Floats,
    stripTo, quadTo) instead of through a list a corner; the hot loops (smoothing a road's heights, laying it into the
    ground, a house, a crossing) are plain functions, not the body of the build's generator, which seldom runs as the
    browser's fast code; and a 5 m grid of how far each place is from any road (roadGaps) answers most onRoad / nearRoad
    questions at once. The tiles are the same: every mesh, solid thing and height of five of them compared with the old
    code's, none different (that comparison caught the grid saying "not on a road" to every question asked with a
    margin inside its edge: houses would have stayed standing in the road). The same 2-minute drive, old and new: frames
    over 50 ms 4 -> 0, the worst 131 -> 39 ms
- [x] Garbage every frame of an ordinary drive (a sampling heap profile over 20 s, nothing being built): 58 MB a second.
  The ground and road look-ups - every wheel of every car, every frame - made it: a closure in each call, Math.hypot
  (a fresh boxed number each time, ~10 MB a second on its own), the grid keys, and a new list of a pond's rings.
  Plain arithmetic now (the roads scan the same: kinks over 6/12/20 cm 85/9/0, as before): 58 -> 23 MB a second.
  On a 3-minute drive (traced): the average step 7.8 -> 6.2 ms, frames over 16 ms 142 -> 47, over 33 ms 11 -> 3, the
  worst major collection 144 -> 88 ms. Then the people (a fresh array for each one's place, a closure and eight
  little lists for each one's limbs, every frame), the tile looked up by a string key for every wheel, and the
  camera's list of vehicles: 23 -> 21 MB a second. (What's left is mostly the traffic's driving, three.js's animation
  of the characters, and numbers V8 boxes as it stores them: not traced further.) The tiles built round Kannur: the same but for a shoulder quad
  and a few centimetres of kerb where two equal distances now tie the other way
- [x] ...and traced again (the same profile, the game's random numbers seeded so two builds see the same street):
  18.4 -> 13.1 MB a second.
  - the road's height under a wheel emptied a kept list with length = 0, which V8 takes as leave to let its storage
    go - so every call (90 a frame) made it again - and made a closure for each road it looked at; a pond's edge was
    read point by point as [x, y] = p, which at V8's middle tier makes an iterator a point. Kept and read by index:
    the road heights 54 -> 9 MB in 20 s
  - every character's every animation clip was run every frame, near or far, sitting or walking: the six traffic
    drivers sat still at the wheel ran 29 clips each. Drivers are posed every third frame now, people every second
    frame past 30 m and every fourth past 60 m (their places still every frame; not with an umbrella up, nor in a
    fight), and the two little functions made for each one each frame are made once: the animation 55 -> 38 MB
  - the traffic's drawing made a new object of string keys, Object.entries lists and forEach closures for every kind
    of vehicle each frame, three new objects for every wheel and a closure for each imported model's wheels; its
    driving went through its lists with iterators, copied the list of cars each frame and sorted with a new comparer.
    Counts kept on the kinds, lists made once, plain loops: drawing 27 -> 7 MB, driving 58 -> 36 MB
  - the replay's recording, 30 frames a second of every car, threw a frame away for each new one: they're reused;
    the lanes found round a place went through Math.hypot (a new number every call, a thousand lanes a look); the tea
    bushes spread a tile's every height into Math.max every 0.3 s; the doors' Object.entries every frame
  - and the cars' every field given in their constructor (they came as the driving set them: a new shape each)
  On a 3-minute drive with tiles being built: frames over 16 ms 42 -> 36, over 100 ms 4 -> 1, slow frames with a
  garbage collection in them 4 -> 2. What's left over 50 ms is the tiles' building: the worst, a quarter of a second,
  was a tile's thousands of colliders put into the grid at once with its scooters - in a few hundred at a time now
- [x] The replay (found testing its recording, above): with a motorbike in it, every frame of the replay threw an
  error - the cars it kept had no id, and the bike's rider was looked up as variant NaN. They keep their id now, and
  whether parked, its rider off, a foot down. Driven 30 s, the replay played 10 s and left, no errors
- [x] The tiles' building, step by step (tools/dev/drive-hitch.mjs, and each of the build's slices timed with the label
  it ended on): the slices over 50 ms were all one step done in one go.
  - the parked scooters, all sixteen squares of a tile at once (60 ms): a square at a time
  - the tea stalls and shelters set back from the lanes: every piece of every lane looked at for each try, by its x
    alone (50 ms): by its box first, its points read by index
  - the kerbs made a mesh per 500 m square (a town's square, 150 ms as you drove into it): 250 m squares
  - the ground's points, triangles and normals in one go (85 ms on a fine tile), the ponds and canals in one go
    (160 ms on a backwater tile), the trees' cells looked at the clock every 32 (110 ms in a town), the clearing of
    walls off the roads every 64 (120 ms on a run of long walls): in steps, the clock looked at every 4 and every 8
  The slowest slice on a drive into Kakkanad 156 -> 52 ms; slices over 25 ms 5 -> 3. What's left over 100 ms on the
  drive is the garbage collector, after a tile's build (below)
- [x] Memory: the tiles round the player held about a gigabyte of their meshes' corners in the page (the GPU has its
  own copy), nearly all of it for things too far away to be drawn.
  - the window sunshades (chajjas), a quarter of a gigabyte: made up front, eight corners and three quads each, for
    every building of nine tiles, and drawn within 230 m only. A tile keeps each as 7 numbers now (about 26 MB for
    the nine), and a 250 m square's mesh is made as the camera comes within 160 m of it (a few milliseconds of them
    a frame) and let go 150 m further on
  - the kerbs, the compound walls and the shadow marks under things kept a normal at every corner as three floats:
    the kerbs and walls are flat pieces, their normals each triangle's own, kept as bytes now (the same shading, to
    within half a degree); the shadow marks are unlit and never used theirs. Kerbs 143 -> 95 MB, walls 68 -> 45,
    marks 27 -> 15. (Shaded flat with no normals at all, they'd have lost the shadows on them:
    the sun's shadows are looked up a little out along each corner's normal)
  The meshes' corners kept in the page 805 -> 481 MB; on a 4-minute drive the page's heap 2.8 -> 2.1 GB.
  (Letting go of a mesh's corners once on the GPU, as a phone does, freed 24 MB more: what's drawn is small; left)
- [x] The window sunshades came and went as you drove: they were in 500 m squares drawn only while the camera was
  within 230 m of a square's middle, so near a square's edge the buildings on both sides had none. Along 1.2 km of a
  street in Kakkanad, every 50 m: drawn at 10 of the 25 places before, at all 25 now (4-6 squares round the camera,
  up to 13 000 sunshades, 80 000 triangles)
- [x] ...and the build's garbage: the roads were given their graded surface, a bridge's deck and their strip as drawn
  part way through a tile's build (and a deck taken off with delete), so the road objects kept changing shape, and
  the lookup the build calls most (on a road? a million and a half times a tile) was thrown out of its fast code
  again and again: 163 bytes of garbage a call, 124 MB a tile. The three are there, empty, from the start: 0 bytes a
  call. The same tiles built on both (seven on the old, one more here): 777 -> 687 MB of garbage a tile.
  Checked after all of the above: day and night the same street looks the same; roads, the six towns' traffic and the
  six AI missions as before (all through, no errors; the missions' longest stops 0-48 s, within earlier rounds' 0-77)
- [x] Leaks over a long session (tools/dev/leaks.mjs: Kannur, Thalassery, Mattannur and round again, three laps).
  The heap after a garbage collection was flat lap on lap (Kannur 357 -> 363 MB), but the GPU's textures and
  geometries kept growing (textures +100-160 a lap, geometries +80-230, characters' skeletons +60):
  - a tile let go left its canals' mask on the GPU (1024 x 1024 a tile with any waterway): freed with the tile
  - a character let go (a taxi fare, a passer-by, a policeman done with) left its skeletons' bone textures and its
    recoloured outfit; and the passers-by's pools, one per look, filled up over a drive (a hundred-odd idle
    characters in the scene): freed now, a few of each look kept, 24 in all
  - a vehicle let go (police, a responder, a rival, a story car) freed its paint and body only - not its headlight
    beam, exhaust flames, shadow blob and its canvas, tyre shadows, light bar or rim and tyre paints: all its own
    freed now (not the library model's shared shapes and paints); the recovery truck's crane too
  - a junction officer's podium and a checking point's barricade were built afresh each time and never freed: shared
    shapes now; a race's gates were cleared without being freed: freed
  After, the second lap against the first (Thalassery, Mattannur): textures other than skeletons 429 -> 414 and
  444 -> 434 (were 427 -> 442, 426 -> 475), geometries 733 -> 780 and 867 -> 869 (were 768 -> 880, 874 -> 976), the
  heap after a GC 277 -> 279 and 220 -> 222 MB. The characters' skeletons still rise as the pools fill, up to their cap
- [x] Boats on the water round Kannur (watched 40 s: ten country boats, canopied boats and a ferry): all on the water,
  moving, none on land or run into each other; road and bridge pixels aren't water, so none crosses a road. They sit
  at the water's surface and look right close up
- [x] An 11-second freeze when the first street racer turned up (Port Halvern, 8 s into a drive): painting its
  livery read the panel-groove canvas back to make a normal map, and a GPU canvas's read waits for everything the
  GPU has queued - here the world's shaders compiling. Every generated texture is drawn on a CPU canvas now
  (the racer's livery 7.5 s -> 66 ms), and the grooves' normal map, the model's panels alone whatever the paint, is
  made once per model (a second livery 65 -> 3 ms). Kerala's ground raster, read back too, the same. The hitch test:
  average step 6.3 -> 3.0 ms, worst 11 s -> 0.12 s. (The break, hitch and screenshot tools were left behind when the
  game went to Kerala and play() began loading the world first: they drive Port Halvern again, ?world=halvern, and
  wait for it; the hitch test times every part of a frame)
- [x] A gaming laptop detected as VERY LOW: the first-launch benchmark timed the world being built and the shaders
  compiling, and the auto-quality governor saved every level it took off while driving (each slow start lowered it
  for good). The benchmark draws only, after the shaders are compiled; the governor's drops hold for that session,
  not in the first 40 s of a drive or while a tile is building; earlier detections are measured again. The main menu
  says which graphics the browser uses, and what to change when it is the built-in chip or software
- [x] The start area was built twice: the menu's first frame had its camera at the map's origin, and the world,
  streaming round the camera, dropped the tiles the loading screen had just built; they were built again after
  PLAY. The world streams round the player now. (Trees were made solid only round the starting point too: they
  follow the player now)
- [x] Kannur is the starting area (story, garages, races moved there)
- [x] Canals: walled channels, not water lying on the road
- [x] Dual carriageway median: kerbed divider, no trench
- [x] Flyovers meet the road across tile edges; traffic under a flyover stays below
- [x] Roads: seamless joins: where two roads overlap away from their shared point the lesser one tucks under the main road (drawn and driven), no slab edge or ledge
- [x] Narrow water areas (canals, rivers, ponds, temple tanks mapped as polygons): cut out of the ground, walled, a bed, the physics drops into them; never under a road
- [x] Kannur QA: every main road, the bridges (Valapattanam), the hills, Payyambalam beach, the rivers
  - [x] Valapattanam: NH66 crossed the river as a causeway at water level (the water under the road was read as a string of little culverts); now one bridge about 6 m over the water. Canal walls no longer stand in open river water
  - [x] Rivers: every road over water in the region scanned (Kannur, Valapattanam, Kattampally, Thalassery,
    Mattannur, Iritty): the Kattampally backwater roads lay half a metre over the water, now bridges ~4 m up;
    a long bridge slopes from bank to bank instead of standing at the higher bank's level
  - [x] Payyambalam beach: sand, palms, the sea; no glitches
  - [x] Hills (Iritty): steep stretches are the real grades; looked at with the new trees
  - [x] Areca palms: the real palm model, slimmer; grass tufts: thin blades of their own (they were palm leaflets)
- [x] Median ends: the gap between the halves by a junction is paved, level with them (it was bare earth)
- [x] Sea, rivers and backwaters: live water, waves running across it in several trains, the surface heaving with
  them, lighter crests, the sky reflected at low angles (it was a flat sheet); worked about the camera so the waves
  stay smooth 200 km from the map's origin
- [x] Ride every road and fix what is found
  - [x] Test drives (a careful driver following the lanes, Kannur, Valapattanam, Thalassery, Mattannur, Iritty) found:
    lanes 3.2 m wide on narrow two-way streets (cars drove with a wheel on the verge, scraping the edge walls);
    compound walls cut across the street where they stepped back from it; corner walls and canal parapets
    right in a junction's mouth (no room to turn); houses on cls 7 streets left standing in the lane; the inner
    lane of a one-way road with no way on at some junctions. All fixed
  - [x] AI drivers (police): took 90-degree junction turns at 70 km/h (a turn drawn with several points read as
    several gentle ones; the corner judged from the wrong place; soft braking) and circled a corner point they
    had passed: corners are judged by their real radius and braked for in time
  - [x] Bumps where roads meet: a side road meeting a junction at another level eases in over a longer stretch
    (a gentle curve, not a dip); canal bridges' ramps rounded off at the foot and the top. Kannur 74 -> 55,
    Thalassery 44 -> 29, Valapattanam 53 -> 38; no steps, no floating road. What remains is mostly the gentle
    crest of a small canal bridge
  - [x] Roundabouts were not level: the ring (mapped in pieces) took each arm's height where it joined, 0.74 m up
    and down between two arms 8 m apart. The ring is one level now, its junctions at the ring's level, the arms
    easing onto it
  - [x] A canal bridge whose head is right at a junction dipped 1.5 m in a V there (a ramp crossing another road is
    brought down to it, meant for a ramp passing over a street): by the water it stays up, the side road climbing
    to meet it. Kannur's humps (the same inspector) 77 -> 72; 60 of those are small canal-bridge crests
  - [x] A road running along a canal or a creek (the waterway's line drawn over the road's centre) was read as a
    bridge and lifted on a deck: 1.8 m with a steep ramp by a junction (the one reported, in Kannur), and up to 6-7 m
    for 200 m where a main road's drains, joined up, passed for a river. A crossing has water on both sides of the
    road for a good part of the way over; a road with the water along one side stays on its ground, with the canal
    wall beside it. Mapped bridges and the river bridges stay. Kannur's humps (the same inspector) 72 -> 21,
    Thalassery and Valapattanam 14 and 26; no steps, no new floats
  - [x] Kannur's two worst humps (taken for a footbridge's short ramps): a service road mapped as a bridge over
    another road, lifted 5 m on ramps of 27 % between two junctions 18 m apart. A bridge with no room for ramps a
    car can drive (15 %) crosses at the ground now; a bridge over a road in a tunnel is no flyover either
  - [x] Humps where a road climbing a hillside ends at a junction: a road's level is smoothed along it, and near its
    end the shortened window's mean lay below the road on a climb (a side road met the road at the top of a slope
    2 m under it: a 4.4 m hump to the next junction 7 m on). Near the ends a straight line is fitted instead. Up in
    the hills a road beside a pond also no longer dips into the pond's sunk bed. Humps (the same inspector): Kannur
    21 -> 8, Thalassery 14 -> 7, Valapattanam 26 -> 18; Kannur and the 8 tiles round it 263 -> 132, steep stretches
    64 -> 35, roads banked off the ground 8 -> 0; worst hump 4.4 m -> 1.5 m. Bridges and flyovers as before; no
    steps, no new floats
  - [x] Steps where a road crosses from one 2 km tile into the next (the inspector looked at one tile at a time and
    never saw them): 33 of the 169 crossings round Kannur met their other half a step apart, up to 1.08 m. A
    junction near the edge eased the road's end to its level, a drain right at the edge held it at the bank's level
    (the neighbour may not see the drain), a junction exactly on the edge took an average only one tile had. The
    end at the edge stays at the level both tiles share now: all 169 meet exactly (Thalassery's too). Roads along a
    tile's edge follow the survey smoothly (straight pieces between its points made a sharp crest every 62.5 m on a
    hill). Kannur and the 8 tiles round it 132 -> 113 humps; Kannur 7, Thalassery 6, Valapattanam 17
  - [x] Roads on hills standing on a slab in the air: the ground under and beside a road is kept below its surface,
    and that limit was taken from any point of the road within 14.5 m: on a road climbing at 15 % the ground under
    it was held at its level 13 m further down the hill, 2 to 3 m below it. From the road's nearest point now: roads
    more than 0.6 m above the ground under them, Kannur and the 8 tiles round it, 610 -> 174 (what is left: two roads
    at different levels a few metres apart, on an embankment between them, and at tile edges)
  - [x] Sharp knees and steps at junctions: a road in OSM's pieces eased to a junction on one piece only (a junction
    3.6 m from the joint was a 1 m step up a 29 % slope); a lane coming down a hill over the main road's drain met it
    flat (held at the drain's bank); two junctions a few metres apart on a hillside took levels 1.2 m apart. Kannur
    and the 8 tiles round it 113 -> 102 humps; no steps; every tile edge still meets exactly
  - [x] Jolts on hill roads (a test drive in Iritty: three at 68 km/h on the Thalassery-Coorg highway). The ground
    between a terrain cell's corners stood up to 0.67 m over the road, every cell or so along it: a road through a
    cell's near side has the far corner up to 22 m off, past the band kept under the road, and on a hillside that
    corner held the cell's surface up over the carriageway (the car rode up it; grass over the tarmac). Now over every
    carriageway, every 2 m and five points across, the ground's triangle is kept under the road, the corners holding
    it up lowered by just enough (the high ones, not those beside the road). And where a side road climbing away from
    a junction overlapped the main road's lane higher up (a 0.36 m step on the main road), the main road's own surface
    rules on its carriageway. The same drive: no jolts; that stretch's grade smooth (6-7 %, no 20-35 % kicks)
  - [x] Every road of the whole map, ridden by the tool: all 11,386 tiles, 289,709 km of lanes and turns (roadsweep.mjs: every
    lane and every turn at a junction, each half metre: steps, walls and poles in the way, water, headroom, whether the
    two halves meet at a tile's edge). The same 4,704 tiles (142,904 km) before this work and now:
    steps over 12 cm 16,221 -> 1,643, over 20 cm 4,454 -> 255, over 30 cm 2,033 -> 60, over 50 cm 948 -> 10, the worst 6.98 m -> 1.21 m;
    something solid on the road 974 -> 12; under water 178 -> 0; bridges too low 252 -> 19; very steep places 18,605 -> 9,415
    - all overlapping roads are levelled together as one surface; a road from one main road to another a few metres off
      has to stay fit to drive, and no 4 m of a road climbs far more than the 24 m around it
    - the two halves of a road meet at a tile's edge, at its corners too (62 bridges that end right at an edge are marked
      in the map data, edge_bridges.mjs, so both tiles know); ponds and hill lakes lie under the roads by them, and a road
      along a dam runs on top of it (it ran 9 m under the reservoir)
    - roads beside a flyover's low ramp are moved clear of it (6 m at most), medians kept off the carriageway, service
      roads stop at the building they run into, lanes drawn in past walls
    - 1 km of road mapped as part of a roundabout was levelled with it (100 m of it in a trench 8 m deep): only the pieces
      that go round it are
    - on foot, two garden walls meeting at a narrow angle squeezed you out through one of them (Payyanur): there you stop
    - a tile takes about 5 % longer to build than before (0.5 s here), and a drive stutters no more than it did
  - [x] The bumps and low bridges left after that. A second whole-map run (the same 11,386 tiles, 289,709 km), before and
    after: steps over 12 cm 4,013 -> 2,410, over 20 cm 660 -> 266, over 30 cm 150 -> 28, over 50 cm 27 -> 2; bridges too
    low for a bus 33 -> 4; very steep places 24,762 -> 24,111
    - a raised road gives way where its ramp comes down, strips follow every bend in the grade, a tight bend is eased on
      its inside, gaps at a junction are filled at the level of the piece nearest them
    - a low deck is lifted by no more than it lacks for a bus; two decks side by side stay as they are
  - Left as it is, over the whole map: 28 steps over 30 cm (the worst 1.03 m, a 6 m stub of a lane at the edge of tile
    25,-67; 1,280 places are 8 cm or more worse than before and 3,821 better); 35 places with something solid on the
    edge of a lane; 4 under water; 4 low bridges; 31 of 89,197 edges where the halves are more than 5 cm apart (24
    before: seven came with these fixes, the worst 0.67 m at tile 49,-4). And the very steep places, nearly all of them
    mountain roads as steep in the survey itself. To flatten those the mountain would have to be cut away
- [x] Realistic trees: real coconut palm, banana and broadleaf models (Sketchfab, CC BY) within ~90 m of the camera, with leaf-cut shadows; the generated plants beyond. (Junction-height priority was tried for the remaining road humps: more humps, reverted)
- [x] Houses standing a little into a narrow road (OSM's outlines and our road widths don't quite agree; one more than
  a metre in was already left out): a car keeping its lane ran into a house's corner. Moved back off the road, up to
  2 m, to stand 0.3 m clear of it. Round Mattannur, buildings onto a carriageway or within 1.3 m of a lane 18 -> 1
- [x] T junctions drawn without a shared point (a side road ending part-way along a road, or the point simplified out
  of the through road) were no junction to anything that keeps clear of one: a canal's parapet ran right up to a
  side road's mouth, and a car turning in caught it. Found now by the side road's end lying on the other road
- [x] Steps where a side road meets another road (every lane and junction turn checked for a jump in height: up to
  0.53 m round Iritty). A side road was brought to the junction's level only on the other road's centre line: coming
  down a hillside it met the main road's edge half a metre up, and the main road's surface, which rules on its own
  carriageway, left that as a drop off the kerb. It is held at the other road's level right across that road's
  half-width now - at the other road's own height where it reaches its edge (a highway falling past a slanting
  junction) - and eases into its grade beyond; road strips have a point every 2.5 m near their junctions (drawn every
  8 m, the strip ran straight through that bend). And two roads' points 0.31 m apart across a metre's boundary - a
  link road's start and the highway's point - were no junction at all: points within 0.6 m are one now. Iritty:
  flagged spots 22 -> 12, the worst 53 -> 14 cm (bar a 13 m link between the highway's two carriageways, 0.95 m apart
  in height); Kannur 81 -> 54, worst 46 -> 29 cm. Tile edges still meet exactly
- [x] Where two roads of the same kind meet, the one passing through stays level across the other one's width too
  (OSM splits a road at every junction and the straight pieces are graded as one road: at a fork the two lanes
  overlapped at different grades, a 0.25 m step). Not past a link road; and only as far towards the next junction as
  leaves room to climb to it (two T junctions 7 m apart and 0.64 m different, levelled at both, had a 15 % ramp
  between, 0.29 m under the road forking off). Kannur: flagged spots 54 -> 40; Iritty 12 -> 10. All 12 missions pass
- [x] More junction steps: a road ending on another without a shared point was levelled to that one's height before
  that one was graded, which then moved it (a main road ending on a lane met it 0.2 m up); and where such an end
  ran on just over the other's line it was a crossing as well, each road brought to the other's old height (0.28 m
  apart). The road it ends on now stays at the height it was met at, levelled across it like at a shared point, and
  a crossing found that way is levelled across too. At a narrow fork the levelling runs on for as long as the two
  carriageways overlap (two branches 30 degrees apart were 0.17 m different 8 m out) - not where a highway's two
  carriageways part (they're levelled side by side already). Kannur's worst step 29 -> 13 cm
- [x] A side road crossing a divided highway climbed 0.95 m across the median, from one carriageway to the other (a
  0.33 m jolt on the link between them): the two carriageways were tied together only loosely, the junctions along
  them kept the heights taken before that and pulled them apart again, and the link counted as much as the highway
  at its ends. The carriageways are graded level with each other now, the junctions move with them, and a link meets
  the road it links at that road's level. Iritty's crossing 0.33 -> 0.13 m; no step over 13 cm in Kannur or Iritty
- [x] A road running along a map tile's edge is that tile's alone, and its carriageway over the line was nothing to
  the tile there: grass under a car's wheels (off-road drag), no road to traffic (a car in that lane counted as off
  it), to police checkpoints, people on the pavement or an AI working out its way round a corner. Near an edge the
  next tile's roads count too. AI junction turns round Kannur: 29 -> 30 of 33 clean (the rest are acute, 106-140
  degrees)
- [x] Bridges and their ramps (Thalassery, the road over the railway): a side road passing 6.5 m under the bridge
  was joined to it in the map, and the lanes joined them too - traffic and routes turned off the deck and dropped
  onto the road below, or drove up a wall the other way. Lanes are joined only where the roads meet at a height now.
  A lane ending on the bridge's approach brought the approach down to it, a 0.3 m dip in the main road; it climbs to
  meet the approach now, level across it along its slope (no road can pass under a ramp less than 3.5 m up: a road
  ending on one climbs to it, not left 1.7 m below its side). Thalassery's worst junction step 20 -> 19 cm, the
  5.7 m one gone; Kannur, Iritty unchanged; tile edges still meet exactly
- [x] Scanned Thalassery, Mattannur and all of Iritty with every tile round them built (the road scan, and the check
  that roads meet across tile edges, had been reading tiles still being built, or not loaded at all), and fixed:
  - a canal bridge running off a tile's edge was held up at the edge (as a river bridge is: the neighbour sees the
    river too) where the neighbour didn't see the canal - the road met its other half 0.72 m lower. Only a river's
    bridge is held up at the edge now
  - a road's lane running over the tile's edge (a road meeting the edge at a slant) stood on the next tile's ground,
    0.13 m under the road: the road's surface counts there too, where the next tile has no road of its own
  - a highway mapped as a bridge, left on the ground (no room for its ramps), crossed a street at the street's own
    level, not as a junction: 0.24 m apart where the street left its carriageway. Crossings of such bridges are
    junctions now; one raised over the other still isn't
  - a lane forking off a highway that falls 10 % there was held flat beside it (the fork rule above) and stood 1 m
    over it while still on its carriageway: a fork follows the other road's slope now
  Worst steps: Kannur 13, Iritty 37 (a lane climbing 3.9 m in 21 m from the highway up to a road on the hillside,
  the junctions at its two ends leaving it little room; was 52), Thalassery 14, Mattannur 10 cm. All tile edges
  across the four towns meet exactly
- [x] Every lane and junction turn within 700 m of the six towns' middles scanned again (tools/dev/roadscan.mjs: the
  surface a wheel touches every half metre, flagged where it bends sharply - a step or a kink, not a slope):
  - [x] that steep lane in Iritty: just past a road's last drawn row, the surface took the height of the row before
    it - 2 m back up the hill, 0.3 m higher - a raised strip 0.75 m wide across the junction's mouth (two jolts there
    on a ride at 30 km/h). A point past a strip's end is past it for every piece of it now
  - [x] where two roads leave a junction's point at an angle, each strip ends square there and the outer corner
    between them was neither's: the ground's level, a pit 2 m deep in a junction on an embankment in Kannur. Inside a
    junction where no strip reaches, the surface is the roads' own level now
  - Kinks over 20 cm: Kannur 23 -> 9, Thalassery 6 -> 0, Mattannur 2, Taliparamba 4 -> 1, Payyanur 0, Iritty 8 -> 5;
    over 6 cm, all six towns, 446 -> 353 (most of what's left at 20 cm are speed breakers). Rides round Kannur,
    Iritty and Payyanur: no jolts. Left: a side road in Iritty that meets the highway half a metre up where their
    carriageways overlap
  - [x] a side road ending just short of another's strip (the map's line stops at the other road's edge): the gap
    between them took the verge's level, a crease 0.2 m deep across the side road's mouth in Kannur. It's the roads'
    level now; Kannur's kinks over 20 cm 9 -> 7, the other towns unchanged. The scan leaves the speed breakers out now
    (a 10 cm hump a metre across reads as a 20 cm bend), and waits for a town's lanes as well as its ground (they
    come a few frames later: Payyanur once read 14 lanes of its 332)
  - [x] Scanned again without the speed breakers, the worst left were at the tiles' edges and junction mouths:
    - a road crossing a tile's edge at a slant: each tile's strip ends square across the road where its middle meets
      the edge, and runs on a little past it so there's no gap - held at the end's level. On a road climbing at 15 %
      that run-on was a flat lip 0.26 m off the other tile's strip beside it (Mattannur, Kannur). The run-on carries
      the grade on now, and where the other tile's own strip is there, that's what the wheels touch
    - a side road meeting a main road that climbs, at a slant: the side road was level across its mouth, the main
      road's edge it met sloping - one corner of the mouth 0.28 m under it (Kannur). A lesser road's strip by a more
      important road's edge is eased to that road's level now (all of it to 1.5 m off the edge, none 4.5 m off; not
      a road more than 0.6 m above or below, which is one terraced over the other), and inside its strip it lies just
      under its surface, a lower one too. Two roads whose strips overlap side by side are levelled as one
    - the junction fill from the last round counted one road as two (each piece of road is in every cell of the
      lookup grid it crosses), so it applied past any strip's end - at the tiles' edges, the flat lip above. Roads
      are counted once now; and a closed loop (a residential ring road) has no strip end at its joint - read as one,
      the outside of that bend was the ground's, a 0.21 m dip on a turn in Payyanur
    Kinks over 6 / 12 / 20 cm, the six towns: 242 / 71 / 16 -> 155 / 31 / 3 (Kannur 111 / 27 / 8 -> 75 / 11 / 0,
    Thalassery 30 / 10 / 0 -> 13 / 5 / 0, Mattannur 16 / 5 / 2 -> 14 / 1 / 0, Taliparamba 48 / 9 / 1 -> 22 / 6 / 1,
    Payyanur 0, Iritty 37 / 15 / 5 -> 31 / 8 / 2, its steep side road 0.57 -> 0.28). Rides round Kannur and
    Taliparamba after: no jolts, landings or hits. The scan skips a lane's samples on a tile not built (one at the
    radius's edge read the next tile's bare ground)
  - [x] ...and a step on a road at a tile's edge in Thalassery turned out to be the ground: the two tiles' ground stood
    up to 2.1 m apart along 120 m of their shared edge (a cliff in the ground), and on one side it stood over the road
    for its last metres. Three causes:
    - the class map (what is where) is painted on a canvas, which smooths every shape's edge, blending the codes:
      a road's edge over open land read 20 or 21 - water, the sea - as did a building's, and a land-use edge read
      forest or town. The water beds sink the ground 2.2 m: a survey point on such a pixel was sunk, a dip 125 m
      across round it, and at a tile's edge on one tile only. Each class is painted with a check now; how much of a
      pixel a shape covers is known, and a blend of two shapes reads as the nearest pixel that isn't one
    - and only the water areas sink the ground (the sea, backwaters, lakes, ponds) - not a stream or canal drawn as a
      line, whose channel is cut on its own. A point on a tile's edge is sunk or not as whichever of the two tiles was
      built first had it: each tile's map is cut at its edge, and water along it was at a point in one tile's and not
      the other's (the ground 2.2 m apart in Thalassery, 5.6 m on Kannur's coast)
    - the ground on the edge row under a road crossing it was held down from the survey there, which isn't the
      road's own level at the edge: 0.46 m over it. From the road's level now, which both tiles share
    Edges where the tiles' ground is more than 5 cm apart: Kannur 1732 m -> 40 m (a four-tile corner), Thalassery 534
    -> 0, the other towns 0 (Taliparamba 2 m at 5 cm). The road scan checks the ground along every edge two built
    tiles share now
  - [x] ...the last of them, round Kannur (seen from further west, more tiles about: 200 m of edges, up to 0.67 m):
    a road's end on the edge over water in one tile's map and not the other's, one capping the ground under it and
    the other not (decided by the tile built first now, as the water beds are); a road crossing an edge by a corner
    capping the corner, which two other tiles share and know nothing of the road (corners aren't capped now); and a
    road in one tile's map only, ending on the edge (a side road meeting a main road there). For what one tile alone
    knows, the edge rows of a tile just built and of the built tiles round it are made one height - the lower - in
    both tiles' ground and meshes (a neighbour's mesh on a phone, no copy kept: the new tile takes its heights).
    The 18 edges round there: 0 m apart. Kannur's 0 m too
  - [x] Laying the roads' strips had become two fifths slower with the easing by a main road's edge (every vertex
    looked through the road grid's pieces round it), its slowest step 0.13 s - a hitch. Each road gathers the more
    important pieces near it once, and only the nearest one's level is read: as fast as before (0.86 s for the nine
    tiles round Kannur, slowest step 44 ms; it was 0.88 s, 41 ms). The class map is read once per tile into a table
    (a lookup per ask, not a decoding)
  - [x] Two more of the worst: the easing toward a main road's level stopped dead at a limit of how far apart their
    levels were (0.25 m between roads alike, 0.6 m otherwise), a step of its own where the gap grew past it - it
    fades out now (alike: full to 0.2 m, none at 0.5 m; a main road 0.45 to 0.75 m), and the highway junction in
    Iritty, its three pieces leaving at different grades, went from a 0.29 m crest to 0.09 m. And a road crossing a
    main road without a shared point had its strip's rows 8 m apart there, one inside the main road's strip and the
    next well out, joined straight across its edge: 0.19 m where it left a main road climbing at 15 % in Kannur. A
    row every 2.5 m by a main road's strip now (laying the roads 0.9 -> 1.06 s for nine tiles, slowest step 45 ms).
    And a long highway's strip, every row's levels asked of its own grade and of the roads by it, was laid in one go,
    up to 64 ms (a hitch while driving into new country): it pauses every 16 rows once the build's few milliseconds
    are used, and between its markings - its slowest step 35 ms (headless, about half a desktop's speed)
    Kinks over 6 / 12 / 20 cm, the six towns: 170 / 28 / 2 (Kannur 85 / 9 / 0, Thalassery 10 / 4 / 1, Mattannur
    16 / 1 / 0, Taliparamba 21 / 6 / 0, Payyanur 1 / 0 / 0, Iritty 37 / 8 / 1); every tile edge round them meets.
    Left over 20 cm: Iritty's steep side road and the Thalassery service road under a ramp's edge. Rides round
    Kannur and Thalassery: no jolts
  - [x] ...and with the ground right, two more: a service road in Thalassery runs along under the edge of a flyover's
    ramp, and wherever the ramp was less than 1.2 m over it a car on the service road was put up on the ramp (1.8 m).
    Of a deck and a road beneath it, the one nearer the height asked from now. And the easing of a side road to a
    main road's level by its edge took two highway pieces alike as one more important than the other, and tilted one
    up toward the other 0.5 m higher - the road running along its edge stepped 0.42 m. Of two alike, only one
    nearly level with it (within 0.25 m) now
    Kinks over 6 / 12 / 20 cm after all this: 182 / 39 / 3 (Kannur 90 / 14 / 1, Thalassery 12 / 5 / 1, Mattannur
    16 / 1 / 0, Taliparamba 24 / 9 / 0, Payyanur 3 / 0 / 0, Iritty 37 / 10 / 1) - a few more small ones than after
    the first part, the roads by streams graded on ground no longer sunk there. The scan asks from just over the last
    height (0.15 m), as the physics does from where the car stands. Rides round Kannur, Thalassery and Iritty: no
    jolts, landings or hits. Left: two roads crossing at a slant on a steep hill (each strip level across, 0.2 m
    apart where they overlap), and the Thalassery service road where a flyover ramp's edge overlaps its lane
- [x] AI junction turns where the route reached the corner through a short hop in line with the lane before it (one
  lane's end to the next one's start, 3.9 m): the turn was rounded within that hop, 2 m across - tighter than a car
  can steer - and the car swung its nose 1.5 m off the road. The room for the arc is the straight run up to the corner
  now, and of the two (that and the pieces next to the corner) the one that keeps to the road better is used; not
  for an acute turn to the left, the kerb's side, where the wider arc cut across the corner's walls. Junction turns
  round Thalassery: 32 -> 35 of 35 clean; Kannur 30 of 33 (three acute turns left). The Lorry War lorry's longest
  stop 2 -> 0.3 s. Taliparamba scanned too: worst step 12 cm, tile edges meet within 1.3 cm
  - [x] ...and where the lane out started 2 m behind the lane in's end (the map's pieces overlapping at the junction),
    the two lanes' lines met short of that end and the corner wasn't treated as one: rounded within the 2 m hook,
    the turn was near square and the car ran on into a pole. Kannur 31, Mattannur 30 of 31, Thalassery 35 of 35
    clean; the Lorry War lorry never stops now. Payyanur scanned: worst step 7 cm
- [x] Night: the ground far down the headlights' beam was peppered with black pixels. The light meets it at a degree or two
  out there, and half the bumps of its surface lean away from the lamp: lit, or black, pixel by pixel. Whether the light
  reaches the ground is for the ground's own slope to say now; its bumps only make it lighter or darker. The same on
  WebGPU, which had no allowance for skimming light at all
- [x] Grass under a street lamp stood black in the pool of light: the pool is a layer laid on the ground. Each tuft has its
  share of the lamps' light now
- [x] Roads away from the six towns, scanned for the first time in numbers: 60 of the map's 11,386 tiles picked at random
  among those with plenty of roads (5,095 km of lanes; roadscan.mjs --tiles 60 --busy 1 --seed 7). The game before and
  after, by the same scan, in the 57 different tiles: steps over 20 cm 121 -> 83, over 12 cm 385 -> 293, the worst
  4.2 m -> 0.85 m. In the six towns over 20 cm 4 -> 2, over 12 cm 22 -> 20:
  - a lane ended under the Pullooppi bridge's edge, 4 m down (a bridge joining a higher one over the same water climbs to
    it now); a car going up a steep approach fell through the deck, 4 m (its height was asked of the worked-out curve, not
    of the strip as drawn); a gap half a metre wide between two decks' ends had the river's bed in it
  - a road curving back from a map tile's edge stood on a slab 2 m high, 150 m down it: the slope it carries on over the
    edge with was given to every point on that side of the line. Within a few metres of the end only now
  - a flyover brought down to the street right beside its span: a cliff of 6 m. It passes over that lane too
  - two lanes ending at one point on a main road stood 1.5 m over it: each found only the other there. Pieces mapped as
    bridges but lying on the ground join the road they end on; two junctions 6 m apart on a slope leave room to climb
    between them; a footpath drawn over a bridge's road lies under its top; two roads alike side by side by a highway
    meet at the level they're laid at (Iritty, 0.29 -> 0.12 m)
  - Left: junction mouths on steep hillsides, 0.2-0.85 m over a couple of metres, about one in 64 km of lane; a dozen
    places where a house's corner reaches 0.3-0.5 m over a small lane's edge. And 11,326 tiles nobody has looked at
- [x] Night: traffic, rivals and other players going uphill lit nothing ahead of them, and going down their light hung in
  the air: it was a flat sheet, 15 to 34 m long, under the road where the road rose, ending in a hard straight line where
  it went in. It lies on the road's own heights now (src/renderer/GroundBeam.js: one height looked up per car a frame),
  and looks like a dipped beam, fanning out from the lamps, not a round spot 18 m ahead. The street lamps' pools were
  flat discs, cut off the same way on every hill: laid on the road, the verge and the kerbs now, and fading out as a
  lamp 7 m up does, not at a rim
- [x] Night: the street lights near you pulsed, all night long, between half and full about once a second. The lamps by
  the camera are gathered every 0.4 s, and each was a new entry each time: a real light didn't know its own lamp again,
  went out, and came on over the same one. Entries are kept now (tools/dev/lamps.mjs: 122-212 -> a steady 240)
- [x] Asphalt under a street lamp looked like sand: lit by the real light and by the layer of light laid on it. The layer is
  turned down where a real light is on, and its strength elsewhere brought to what a real one gives: cracks, stains and
  the kerb show under the lamps
- [x] Standoffs at a parked car: a mission's car half way out round one, a bus coming the other way, each stopped for the
  other for good (the Infopark van, 85 s, till the reset). What's coming stops short of the parked car and leaves room to
  come back in, or backs off if it's too far on; and a car half way out keeps going. Staged 36 ways
  (tools/dev/standoff.mjs), and again with a car close behind the bus: all clear
- [x] Traffic turning across you: it gave way to other traffic, never to the car you, a patrol or a racer drives - a
  scooter turned right across a racer's bow at 33 km/h. Now it waits at the junction's mouth till there's room (8 s at
  most). Staged at 12 junctions in Kannur, you going straight on at 45 km/h and it timed to meet you
  (tools/dev/turnacross.mjs): 32 of 120 hit you before, none now; Thalassery 1 of 120, by Infopark none
- [x] Patrol cars and street racers driving into traffic: into the side of cars crossing at a junction (they judged them by
  their width, not their length), into the back of a queue round a bend, nose or tail into cars beside them while turning
  round in the road. And traffic could appear right in front of a moving one, or of another player: no longer within
  14 m and 2.5 s of it. Before, 1 to 5 knocks in six minutes, many at 25-45 km/h; in the last four runs of six
  minutes (49 km) five in all, at 8-18 km/h. They still nudge someone now and then in a tight street
- [x] A car turning into a street stopping in the junction's mouth for a truck parked 20 m in, the traffic coming out
  held by it and it by them, a minute and a half (the van you tail, by Infopark): the distance was taken along its
  nose, not round the corner. And one with no room to move without touching (boxed in between two parked cars, corner
  to corner with an auto) eases its way out after 4 s: standoff.mjs --boxed 1
- [x] A stutter each time an ambulance set out for an accident, and at a drive's first police check: 40 ms spent finding
  where the lettering and the light bar go (now measured once and written down), and the check's jeep and two officers
  all made in one frame (now one a frame). The first street racer in an original car: 28 ms, now 16 at most
- [x] The ambulance was black with 'KERALA POLICE' on its doors, its light bar 30 cm up in the air: white, 'AMBULANCE' in
  red, the bar on its roof. The police jeep's lenses were white (now red and blue) and its lettering couldn't be read
  over the factory stripes (now on a white plate)
- [x] White Ertigas (three in eight of them) with a jagged black patch on the roof: the cabin's lining stood out through it
- [x] The picture tool drew on WebGL whatever --backend said, so two sets of "WebGPU" night pictures weren't: it does
  WebGPU for real now and says on each line which renderer drew it, and every tool in tools/dev stops at an option it
  doesn't know. The headlights on the ground, the grass under the lamps and heavy rain looked at again on WebGPU: right
- [x] Every shop's name and front, the same few painted over and over. Now (src/kerala/ShopSigns.js) 192 signboards, each its
  own name and trade, and under it the front that trade has (24: groceries on shelves, saris, medicines, a tailor's
  machine, tyres, fish on ice... or the shutter down), between pillars, with a step along the foot
- [x] Shopfronts on all four sides of a building, on to the neighbours' gardens: they're on the sides a street sees, the
  others have windows
- [x] Awnings hung over the shops' names: under the boards now, and none where the street is higher than the shop's floor
- [x] Every auto was the same yellow one, every scooter red, every private bus yellow, every lorry orange, every Thar black:
  their paint is part of the model's picture and no colour reached it (eight autos in view, all alike). The paint is found
  in the picture now and takes a colour; no two of a kind near each other have the same one, each is worn a little
  differently, and no two vehicles have the same number. A vehicle you take keeps its colour, number and name
- [x] Autos, mini-trucks, lorries and private buses go by a name painted front and back; buses have a board saying where to
- [x] Just after starting, the street was full of autos (21 of 26) until the other models had loaded
- [x] Houses on a slope stood with their windows in the hill: the ground floor was at the level of the lowest corner, and a
  third of the buildings round Kannur (22,465 of 73,058) have over a metre of slope under them. The floor is at the high
  side now, on a base of cement or laterite down to the ground on the others; shops are level with their street
- [x] Garden walls stopped up to a metre short of their corners, and odd slabs a metre long stood alone in the grass
- [x] No house had a door: windows all round and no way in to be seen. Each has a front now, on the side its road is: a
    teak or painted double door with a fanlight, and before it a sit-out (oxide floor, low walls, pillars, a slab or a
    tiled lean-to) or a landing, with as many steps as the ground falls away (src/kerala/Porches.js). Steps and floor can
    be walked up; a house is gone into by its door and out of it onto the porch, not through any wall
- [x] The garden gate stood in the middle of the plot's side, not before the door, was always the same blue, always shut
    and solid: it stands before the door, in nine colours and two patterns, open, half open or shut, and a shut one swings
    open for whoever walks up (67 of 70 doors reached on foot from the road; the other three have a neighbour's wall in
    the way). Garden walls reach the gate's pillars and join up where they step back from a road; no tree in the way in
- [x] Doors, gates, AC units, balconies, shop boards vanished right beside the player near the corner of a 500 m square
    (they were shown by the distance to its middle): one mesh of each kind now holds just those in reach (NearProps.js)
- [x] Leaves and grass had dark, blocky edges close to (their pictures were black where clear)
- [x] Rows of houses in the same eight paints: each its own shade, fresh or faded, and its own roof tiles' colour

## Story
- [x] The prologue (The Kayal Job), played through for the first time by a tool (tools/dev/prologue.mjs: the cold
  open, the bank, the manager, the keys, the racks, out, into the car with Leena, the police lost, to Babu's):
  - the manager, grabbed (E) to take his key to the strongroom, never went: told to raise his hands as the hold-up
    began, a moment later, and that still to come when he was grabbed, he stood in his cabin with his hands up and
    the strongroom opened only on its 18 s fallback with him nowhere near it. Taking someone somewhere calls off
    what was still to come for them now: he walks to his key (the keys 22 -> 17 s, both keys turned)
  - the cashier followed him on a wall-clock timer, which ran on while the game was paused: on the game's clock now
  Played through, cutscenes watched (126 s) or skipped (43 s), up to the car from either side (7 s with Leena in):
  complete, no errors
- [x] The story begins like GTA's: a prologue, 'The Kayal Job', starts on a new game in Kerala (Esc skips a scene;
  the pause menu skips the prologue, or plays it again later). A cold open in a black Scorpio down the road from Kayal
  Mercantile Bank, Kannur: Leena (she plans it) beside you, Sajan (the guns) behind, the camera cutting between them
  as they talk, each looking at whoever speaks. You walk to the bank with them, Kathakali masks go on at the door;
  Sajan's shot into the ceiling, everyone down, the old guard thinks better of his gun. The manager out of his cabin,
  the cashier with the second key (two keys, as in every Indian bank), the strongroom door swings, the bag filled rack
  by rack; the silent alarm, the bell and a clock running down. Out with the bag: police jeeps, Sajan splits off
  through the market, Leena gets in beside you and keeps talking (looking back at the jeeps) until you lose them;
  then Babu's workshop in Thavakkara, where the car disappears and chapter 1 starts
  - [x] The bank is a real building on a main road near the start with an open front (one behind a compound wall
    and gate could not be walked into); its board, glass doors and an ATM are put up outside, and walking in builds
    the branch: hall, counter, cabin, strongroom, staff and customers, its windows daylight from inside
  - [x] The scenes' cameras stay inside the car's cabin and keep clear of walls, the car and other people; the dark
    windows clear while the camera looks in through the windscreen; game notices wait until a scene is over
  - [x] The strongroom's racks hold bundles of notes (stacked edges, a paper band and a stamp on each) instead of
    plain coloured blocks; the gold-loan packets on the top shelf stay plain envelopes
- [x] Chapter 1 follows on from the prologue: Babu, Leena, Sajan and Firoz talked as if they'd never met you ("So you
  are the new driver Leena talked about"). Now the bank job is in the papers, the Scorpio is green with a Mangalore
  number, Leena's thirty-two lakhs need washing (so Firoz, and whose hawala the pickup carries: SI Mathew's), and
  Shibu goes about saying the Kayal job was his. The last line of the story said Ernakulam; it's Kannur
- [x] Sajan is picked up in person in 'Puzhathi Pickup' (he was an invisible passenger): he waits at the kerb by the
  railway gate, watches your car come, walks round to the passenger door when you stop and gets in (the car held
  until the door shuts), rides through the chase looking back at the jeeps, gets out and follows you if you walk
  off and back in when you return; at Leena's he gets out and walks over to her. Driving off without him fails it
- [x] A contact stays for the last words when a job ends with them (Leena vanished the moment the mission passed);
  lines from someone standing with you aren't phone calls
- [x] A contact's briefing is staged as in GTA: you were left sitting in the car while they talked at the windscreen,
  both of you frozen (a scene doesn't run the game). Now you're out of the car and standing face to face with them,
  both breathing and shifting, whoever speaks gesturing, the heads turned to each other; the shots cut line by
  line: a wide one from the side to open, then over the listener's shoulder onto whoever speaks, a close one when
  they go on talking, all from one side of the two of you, clear of walls and the car. Game tips wait till it's
  over; afterwards you're on foot by your car and the contact stays where they stood while you're about
- [x] A job that ends with the contact (a car brought to Babu, Anitha or Rajan; Sajan back to Leena; the Thar and the
  white Scorpio) closes the same way: out of the car, the last words face to face, then MISSION PASSED (they were
  subtitles while you sat in the car). Someone else with something to say stands with the contact: Sajan just
  dropped off, Leena at Firoz's and at the finale in Chala; everyone looks at whoever's talking. A job that ends
  elsewhere keeps its phone call
- [x] The walking camera went inside a car beside you (getting out after a scene, the seats seen through the roof):
  it keeps out of the cars round you as out of walls
- [x] Contacts stood in odd places on Kerala's roads: Leena on a dual carriageway's median (the pavement was found by
  stepping across the road from the lane, as for traffic on the right). Across the road is kept where it works (Babu
  at his workshop's door), but a median sends them to the lane's own side, and a place right at a big junction to
  the nearest pavement round it, off the road and clear of walls
- [x] Every mission played through by a test (the driving done by teleports, the AI cars watched over their whole
  routes). Found and fixed:
  - [x] 'Spice Route': the pickup you tail stood facing the way it came, for good, 3 km in. Its route was made
    before the roads round two of its places had loaded, so a place was taken as a junction a kilometre off and the
    route went there and back. A mission car's route now waits (up to 15 s) until the roads at every place on it
    are there, and a place the route would have to turn round at is left out
  - [x] Routes (missions, races, the GPS, police) don't turn right round at a junction unless there's no other way,
    and take an acute turn (a Y-junction taken backwards) only when it saves a good deal; a race's or a mission's
    route goes on through each place the way it came in. (A lane's last metre hooks into the junction's centre: the
    turn is judged over the last and first 6 m, or every right turn looked like turning round)
  - [x] A mission car stuck out of sight is put back on its own route a little ahead, facing along it (it was set
    on the nearest lane, which could run the other way)
  - [x] Lorries and buses on mission routes keep to the main roads where they can, avoid acute junction turns and
    roads that bend too tight for them, take corners a quarter slower and aim out to the outside of a sharp turn.
    An AI car on the throttle and not moving now backs off and tries again (a lorry wanting a slow corner speed
    never counted as stuck). Still: in 'Lorry War' the only way out of Attadappa bends 100 degrees in 6 m; the lorry
    leaves the road there and stays in the roadside drain (easy to ram: the job still passes)
  - [x] ...that lorry wasn't off the road: every vehicle turning at walking pace on full lock was braked by its own
    front tyres (below 5 m/s the model held the body from swinging out about the rear axle, so both axles slid, and
    below 1 m/s it read the wheels as sliding sideways). It stopped dead in the bend for 14 s, throttle on. Slow turns
    roll round now: it takes that bend at 16 km/h, its longest stop on the whole 7.6 km 2 s
  - [x] A mission's AI vehicle was put down wherever the roads had loaded when its step began: with the way between
    not built yet, the 'Lorry War' lorry started 1.5 km along its route, by a 110-degree corner it couldn't take from
    a standstill, and sat in the drain for good. It waits for its route to start at its place now (a minute at most)
  - [x] A mission car not put in place yet (its roads not loaded, kilometres off) left the objective with no marker
    and no GPS: both now show the way to the place meanwhile
  - [x] 'press E' for a contact's mission stayed on screen through the whole mission
  - [x] The yellow destination marker stood at sea level: in Kerala its ring was under the road (18 m down at
    Puzhathi), only the top of the beam showing. It stands on the ground now
  - [x] A race against a story rival lined you both up 1.8 m either side of the lane's centre: him half on the
    verge on a narrow road. He's in the lane now, you beside him in the other
  - [x] A mission's 'go to' a place kilometres off was put on the nearest road loaded when the step began, not
    necessarily its own: Chirakkal's spot ended 60 m from any road, the marker in a field and the step never done.
    It's worked out again once that place's roads are in
  - [x] ...but "once its roads are in" was 400 m from the spot it had been given, whether they were in or not: put
    down near the place (a retry, a jump, or just arriving fast), it was worked out before them and became the place
    itself - Varam's, 13 m off the road - and 'Airport Shuttle' couldn't be finished. It waits for the roads there now
- [x] Every mission played through again by a test that stands in for the driving (tools/dev/missions.mjs: the
  player put on the lane at each place, into the car to steal, driven along behind the car you tail, a ram's hits
  counted, a race won late). The AI cars - the van you tail, the Ertiga, Shibu, a police unit on its way - found
  wanting:
  - [x] one stopped dead behind a car parked at the kerb and waited there for good ('Spice Route''s pickup and
    'Airport Shuttle''s Ertiga, minutes on end): the traffic swung out round parked cars, they didn't. They go round
    one standing at the kerb (parked, pulled in) or a wreck lying in the lane at a crawl now, when the road beside it
    has room and nothing's coming the other way, and pull back in behind it if that changes before they're alongside.
    Not round one stopped in a queue
  - [x] ...and with a bus coming the other way on a narrow street, the Ertiga and the bus each waited for the other
    for good: it kept half a metre off anything, the bus 0.45 m, and they'd have passed with 0.35 m to spare. Both go
    by something coming the other way at a walking pace now, with a quarter of a metre to spare
  - [x] and for a stand-off that never clears (a wreck in the lane and the road beside it never free, a car parked
    half in the lane): an AI car that gets nowhere for 30 s with its way not done is put back on its route a little
    ahead, out of sight, as one stuck on the throttle was
  - [x] ...but "out of sight" was 45 m from the camera, whichever way it looked: the van you tail 50 m on jumped
    12 m up the road in front of you. Not where the camera looks now, within 200 m, unless it's been stuck 15 s
    more; and never onto a car standing there (one in a queue was put down on the one in front)
  - [x] a race against Shibu started from a busy junction's traffic as it was: 150 m on he met a bus across the
    road and spent a minute getting round it. The streets are cleared for it, as for a street race
  - [x] ...and the 30 s rule never caught a car that was 'turning': the van you tail, its junction turn into a side
    road too tight to take in one, stopped behind a knocked-down motorbike lying in the junction and sat there five
    minutes, each three-point turn given up after 25 s and begun again the next moment. 30 s getting nowhere is
    stuck now, turning or not
  - [x] and nose to nose: the van turning into a side road met a car coming out of it, neither with room to get by,
    and each waited for the other for a minute and a half. Stopped 6 s for something that won't move for it (one
    coming the other way, standing, or a wreck), an AI car backs a couple of metres with its nose swung away and
    tries again - the road behind it clear, and no car (yours included) on its line there. Both tails, traced: the
    van's longest stop 7 and 9 s (it was 300); the Infopark van gets past that junction's standoff in 9 s.
  - [x] 'Airport Shuttle' failed every time it came straight after the jobs before it ("The courier spotted you",
    50 s in): coming from across the map, the places on the Ertiga's way (Valiyannur, Chelora) weren't built in the
    15 s the route waited for them, and it went to wherever roads were - 150 m out of Varam the wrong way, round, and
    straight back past you at 45 km/h. The route waits up to a minute for its places now; and a route that has to
    turn right round near its start (the nearest lane to the first place runs the other way) begins after the turn,
    the car setting off facing its way. Run after the five jobs before it: passes, its proper 2 km route
  - [x] The van you tail along the Spice Route hit a dozen cars parked half on the road, at 5-6 m/s: it went out
    round each one only from 14 m off, and at 6 m/s wasn't out far enough by the time it got there - it clipped the
    corner. And the slightest touch on a parked car made it a wreck in the street, which the next car along waited
    behind. It goes out round one as soon as it sees it now, up to its corner only as fast as it can stop there till
    it's out far enough; brushed at a walking pace, a parked car stays parked. Going out round one at a crawl no
    longer sets off a three-point turn (the point it steered for, set out to the side, fell inside its turning
    circle, and turning on full lock it pushed into the parked car for half a minute); crept up to a corner and not
    out yet, it backs off and has another go. The Spice Route, traced: 15 cars knocked out of their lanes -> none by
    the van; 40-63 s crawling at parked cars -> 8; longest stop 39 -> 2 s; 3.5 km in 434 s
  - [x] An AI car turning round in a narrow street (Mattannur's 5 m lanes) took 17 s for a right angle, in 10 cm
    shuffles: each leg of its three-point turn ran until the road ran out a car's length past the bumper, and
    standing across a 5 m street both ends read off the road, so each leg ended as it began. The legs look just past
    the bumpers now (at a walking pace): round in 12 s, and on its way. In the police chase test the getaway car
    starting in Mattannur's street never got out of it (busted at 18 s, 10 m from where it started); now it does.
    The chase in the six towns: the getaway gets 0.16-0.85 km (Mattannur 0.01 -> 0.2 km, Payyanur 0.02 -> 0.53 km)
  - [x] A junction in Valiyannur locked solid for good with the van you tail in it: a car parked 6 m into the side
    road, just round the corner, held up a car turning in (too near the junction to go round it, and the queue
    coming out of the road the other way in the way), the queue waited for the junction to clear, and the junction
    was the van and that car. Cars are parked 15 m clear of a road's ends now
  - [x] ...and an AI car waiting in a queue at a junction began turning round on the spot: at the stop line the point
    it steers for is well round the corner, and standing still with that more than a right angle off read as a turn
    too tight to take. In its three-point turn the car in front counted as 'in the way', so it backed up - into the
    queue behind. Waiting on a car in front, it doesn't start one now, nor back up for it. And a car stuck right by the
    camera (the van you tail, 33 m on) is put on its way after a minute and a half, 40 m on past what holds it -
    before, never while you were within 45 m
  - [x] The Valiyannur junctions (two, 45 m apart, a short side road between them) and the long road west of them,
    traced, the van stopping for minutes at a time:
    - behind a car parked at the kerb with a stream coming the other way it waited for a 40 m gap past it, which in
      that traffic didn't come for over a minute. After 8 s of waiting it takes 15 m (what's coming slows for a car
      out in its way, as in Kerala), and keeps to that once it's begun - re-checked against 40 m it pulled back in
      half way out
    - a car parked each side of the road 3 m apart left one way through at a time; parked cars keep 14 m apart now
    - two cars by the player, on the vehicle physics, pushed apart only to touching, stood nose to nose in the north
      junction each waiting on the other (a private bus and an Ertiga, 33 samples of 3 minutes): the step that sorts
      out two like that took in only the ones off the physics. Both now: overlaps there 34 -> 3, nothing stuck
    Left: your car left in a narrow street 9 m short of a junction (Mattannur, 5 m of road) holds the traffic up both
    ways until you move it - letting the traffic go round it that near the junction had it meet the cars coming out of
    the junction (two crashes), so they wait and honk
  - [x] ...and the Spice Route's van still stood 54-75 s beside a car parked at the kerb, now and then. A new test
    that sends the van past parked cars one at a time (tools/dev/passby.mjs) found three faults behind it:
    - how far out to go was worked out once, from where the parked car looked from the van's nose 18 m back: a few
      degrees off the lane read as a metre further over than it was, so it went out 3 cm and crept along its side
    - round a bend, a parked car 14 m on looked well clear off the nose; it was seen only at 9 m, too late to get out
    - the crawl past it, a quarter throttle, didn't move the loaded pickup from a standstill, and a crawl never
      counted as stuck: it stood there until something changed
    Now how far out is taken off the route's line (and kept up to date as it goes), a parked car round a bend is seen
    by where it is off the route, a car wanting to go from a standstill gets a little more throttle the longer it
    stands, and backing off from a parked car's corner it swings its nose out and goes wider next time. Parked cars
    got past: 13 of 13 in three towns, none touched (it was 5 of 8 at the Spice Route, two hit, one left a wreck).
    The six missions with an AI car driving all pass; the Spice Route's longest stop 54-75 -> 2 s (3.5 km in 439 s),
    Infopark's 1.7 s
  - [x] ...and the same test with the Airport Shuttle's Ertiga: twice it waited behind a parked car for good with
    nothing coming, angled on a bend - the check for room out round it looked along the car's nose, and those points
    fell off the road. It looks along the route now, out to the side by what it takes. And a parked car could be left
    filling the lane (its last-resort spot 0.4 m off the lane's middle, where the verge was a drain): the Ertiga, half
    way out round a Thar like that, met an auto coming the other way and neither could go on. A parked car's outer side
    stays off the lane's middle now, or it isn't parked there. Ertiga: 12 of 12 got past, none stood over 5 s (it was
    6 of 9, two stand-offs of 40 s)
  - [x] 'Airport Shuttle' stalled now and then for 3-7 minutes at the same stretch of road (a new per-second trace
    of the AI car whenever it crawls, in tools/dev/missions.mjs, showed why):
    - the van hit a motorbike crossing a junction, and the bike lay wrecked in front of it still carrying the 5.6 m/s
      it had been riding at: the van took it for one moving off, didn't go round it or back off, and waited. What's
      knocked down or wrecked is taken at the speed it's sliding at now
    - backing off a parked car's corner on the lock that swings its nose out (last round's fix) swung it the same way
      every time when each go was blocked at once: it ended up across the road, off it, facing a wall. That lock only
      while it still points within 25 degrees of its route; straight back past that
    - and the reset that puts a stuck AI car on along its route gave up when a car stood on the spot it picked: in a
      pile-up of wrecks the van asked to be moved every few seconds for three and a half minutes. It looks on along
      the route, up to 150 m, for a clear spot
  Now all 12 pass: the cars you tail drive their 3.5 km and 2.1 km with no stop over a second and no jump; the rams,
  the steals and the chases as before. Left: Shibu's runs vary with the traffic - once, a 26 s stop at the first
  junction out of Chirakkal (not seen again in a traced run). Street life round a stopped player car in Kannur and
  Thalassery after these: nothing stuck, no overlaps, no crashes

## Drivers' hands (1.8.1)
- [x] An autorickshaw's handlebar stood 21 cm too high, measured from the underside of its bodywork and not from the road: its
  driver's arms were dead straight and the open hands hung in the air. At its height now, the hands closed round the grips
- [x] Most drivers, and you, sat too far from the wheel: arms at their limit (174 degrees at the elbow) and still short of it. The seat goes
  up to the wheel as one does it oneself; the wrist, not the palm, used to be put on the rim
- [x] A flat roof was read off its corner points as 30 cm lower than it is (Thar, Stratos, G-Class): heads bent, backs laid flat
- [x] Yours: feet through an auto's front panel on to its wheel; a lorry's and a Thar's wheel only drawn in first person; an auto's
  driver's eyes over the top of the windscreen; a van's driver with the hands through the roof
- [x] Getting out of a car on a slope in Mattannur and Payyanur (75258,215453 and 116629,234897): the feet were 16-25 cm under the ground
  for about half a second: the height was taken inside the wall one ran along, before being pushed out of it

## A tour of the whole game, and real goods in the shops (1.9.0)
What a drive and a walk through Kannur, Thalassery, Payyanur and Peravoor by day, by night and in the rain turned up:
- [x] Shop fronts sunk into a rising street up to their boards (Peravoor); boards sticking out blank, their brackets in the air
- [x] FOR SALE boards cut off at both ends; the column of light over them wide enough to fill the street
- [x] Nights nearly black away from the lamps, bare ground black beside lit walls
- [x] The money, the clock and the place's name lost against the sky; big messages all in capitals; a prompt over what's being said
- [x] Bamboo like flat green coins from a little way off; far cars with smudges round their doors
- [x] A new player in Kerala welcomed to Port Halvern
- [x] The camera behind a bus or a lorry as near as behind a car: nothing to see but its back
- [x] The police sent to where the car was left, not to the player on foot half a town away
- [x] Memory from town to town: checked over twelve visits, it levels off after the third
- [x] Missing: lamps by hand and main beam (L), indicators (Z, X), something to eat, a doctor, papers for a car at the police station (B)
- [x] A jam an officer clears: after 5 s the car waved on drove through the one held (Peravoor: 1.4 m inside each other, for a minute). Those
  behind back off in a line now, or it gives way itself
- [x] Passers-by with one foot in the air at a kerb; auto and KSRTC drivers without a home or a day of their own
The insides of shops and houses:
- [x] Goods were coloured boxes ("jewellery": orange discs). About ninety things made as themselves (`src/world/Wares.js`, `WaresShop.js`), in glass
  cases, on lit walls and racks, by trade; a dressing table, steel, a cooker, a mixie, schoolbags and shoes at home
- [x] They can be bought, stolen, asked for, tried on, worn, carried, sold on (`src/world/Loot.js`, `src/player/Wear.js`)
- [ ] The G-Class in the traffic has no front seats in its model: its driver is behind dark glass, on nothing
- [ ] An auto put across a wall 45 cm high stays there (1 way of 11,232): R puts it back
- [ ] WebGPU: a doorway can blink black for one picture as one walks through. WebGL2, the default, doesn't

## Buses, trains, planes, drivers, places of worship, grounds, the river (1.10 to 1.13)

- [x] Buses by a timetable, railways and the metro, four airports, trained drivers and pilots, real churches, temples and mosques, 5,700 sports grounds, 2,450 river landings (see `desktop/CHANGES.md`)
- [x] Gestures came in one jump: a blend of two poses wrote over its own target (`Human.js`, `mixQ`)
- [x] People waiting for the metro stood outside its wall (kept "off the road" that runs under it); a check of its own now (`tools/dev/platform.mjs`)
- [ ] Where the railway was put through (669 map tiles, 37,182 km ridden): steps over 20 / 30 / 50 cm 63 / 10 / 3, before it 23 / 1 / 0; low bridges 13, before it none. The worst: steps at (-4160, 7488), (-41892, 82199), (-44666, 72726),
  (149872, 302091), low bridges at (-43523, -114781), (-11909, -65997), (-10002, 16409)
- [ ] Traffic still touches now and then in tight jams (3.5 times in 10 km, at walking pace); Mattannur's centre stands still a fifth of the time
- [ ] Places of worship and matches have no sounds of their own yet: bells, singing, the crowd. The call to prayer only with a real recording one may use
- [ ] A landing seen from the river: the steps are wide slabs where the bank is very flat
- [ ] The long buildings beside Thalassery's tracks look like houses; a station takes 30 to 45 ms to build in one go

## As one sees it: light, ground, air, houses (1.14)

The user sent an AI-made rally reel that names one rendering technique after another, and then ten photographs of real Kerala houses.

- **Light** (`Atmosphere.js`, `tools/sky/bake.mjs`): sun, sky, shade and the haze's colour all come from one calculation of how sunlight passes through humid air (Rayleigh, Mie, ozone, many times scattered), stored for 48 heights of the sun. What an eye makes of it (it opens up toward dusk, and gets used to a light's colour, not all the way) is in `Atmosphere.set`. The night's own colours are still by hand (`KEYS[0]`).
- **Haze** (`Haze.js`) is three's own fog shader rewritten before any material is made: bright toward a low sun, thinner higher up, mist on the low ground at daybreak and after rain. An update of three.js has to be checked against it (`installHaze`, `installSoftSun` return false if they no longer fit).
- **Ground** (`Materials.js`): tar with stone, tracks, patches, cracks, dust; earth roads; verges; worn paint; weathered plaster. All their noise is read from one small picture.
- **Wheels**: dirt on every vehicle (`Grime.js`), dust, clods and spray (`Spray.js`), tracks (`Tracks.js`). From further off than 1.7 cm a pixel a car's dirt is only a gradient: most of its triangles are smaller than a pixel, and each paid for the whole calculation four times (a town on Low: 365 ms against 103).
- **Camera** (Medium and up, WebGL: `AirPass.js`): beams through the haze by the shadow map, headlamp beams, mirrors on wet ground and water, a shutter by each pixel's own movement (cars keep sharp by their boxes: `AirView.js`).
- **Houses** (`VillaKit.js`, `VillaPlans.js`, `VillaMaterial.js`, `Villas.js`, `VillaWorker.js`): four manners on real footprints, drawn up in a worker when one comes within 55 to 260 m by preset.
- **Gates** are in line with the car porch and 3.6 m wide where there is one (`KeralaTile._compound`), else 2.6 m before the door. Where no car could get in the porch stands empty (`_wayOut`).
- **A door the story sends one to** comes before any car standing by it: F before the bank took an Ertiga that was held up there, and there was no getting in.
- **Memory**: a tile's houses wait as plain numbers (`packPlan`), the squares round doors are 8 m, what's on the graphics card isn't kept twice: 1.14 holds about 55 MB more than 1.13 round Kannur (it was up to 215 before that). `leaks.mjs` measures it; nothing new grows from lap to lap.
- **After a crash** the other driver was gone from their seat a third of a second later: they were only drawn while their car's state was 'drive'.

Open:
- WebGPU has the light, the haze and the houses in simpler dress, but not the dirt, the new ground, the tracks, the beams or the mirrors.
- Low and Very Low have no shadows, no beams, no mirrors but the sky's in wet tar.
- WebGPU: in some starts the grass, or the far trees, or a car just come into sight are black or a tangle in the first pictures; which, is chance. Seen with the software adapter in 1.13 (3 of 5 starts) as in 1.14 (1 to 2 of 5). Not the haze, not the glow (tried without either).
- Number plates stay clean on a muddy car (one picture for all of them).
- Houses with crooked outlines, terraces and blocks of flats keep the old look (roughly one house in twenty by the map's data in Kannur's outskirts, more in the old towns); from beyond their reach all are plain walls and a roof.
- A car parked in a car porch stands level on a sloping yard.
- Mattannur's main road (75300,215450) jams behind a wreck, both queues before each other: 21 to 27 % of the traffic stands on average, single runs 7 to 48 %, in 1.13 as in 1.14 (29 runs). To compare versions here takes ten runs of each; three told me there was a regression where there was none.
- One parked car in ten to twenty can't be driven straight out (another tile's wall, a pole); a Maruti 800 doesn't climb a 15 cm kerb backwards from standing.

## Smooth, sharp, and gone through from the player's eye (1.15)

- **Freezes**: a change of quality level changes shadows and the number of lamps, and with them every shader (104 in one picture, 14.8 s with the software renderer). `Game.changeOver` makes them ready a few at a time with the game going on, waits for the programs themselves (`_made`: three's `compileAsync` looks at what each material has on just now, which is the old one), then changes over. The start of a drive waits for all of them, with a bar. All of a computer's picture goes through the chain (`PostFX`, the short one on Low), so the levels share their shaders. There's no `KHR_parallel_shader_compile` here: `freezes.mjs` makes one out and counts what would have been waited for.
- **Resolution** (`RendererManager.resize`): `pixels` in the preset, in millions, of those the screen really has; `FinalPass` smooths edges and brings it up to the screen's size. The garage: `renderStudio`, four samples.
- **Pace**: processor or graphics card? For the processor, the LOAD part of a lower level (how far, how many), the look left alone; none of it changes a shader.
- **Memory**: `KeralaTile.dispose` empties the tile (its group, near things, plans, villas): something always still knows it (a home its house, the house its porch, the porch its tile), and the whole of its walls stayed. `tools/dev/leaks.mjs`: the heap at the same place, lap after lap.
- **SendLess**: only as much of an InstancedMesh's list as is drawn goes to the card.
- **Cabins** (`Cabin.js`, `CabinFits.js`): fitted to sixteen cars; the model's own inside is cut out of its index list (`clearInside`); one's own body without its head, kept where the eyes are (`Interaction._seatedPose`).
- **Police** (`Stations.js`): from `police.json`. The map has no complete boundaries of the panchayats: a station's area is half way to those round it.
- **Knots** (`TrafficManager._knot`, `_makeWay`, `KeralaPolice._runJam`): `sT`, how long a car has got nowhere (within 4 m; `stuckT` starts anew each time it shuffles); who's bodily in whose next eight metres; the one with the fewest goes (`jamGo`), the others hold (`jamHold`) and back off (`_inWay`). `tools/dev/knot.mjs` stops you in a junction, then has you go on: five cars used to stand 1,500 s together at Kakkayangad, now 0 to 50 in most tries. The cause of the worst: `StreetRivals.update` ran only while you drove with no mission on, and the rival's car stood where it was.
- **Houses**: `KeralaTile` `saved()`: moved up to 7 m or made smaller to six tenths before one is left out.

Open:
- WebGPU: in some starts the grass, the far trees or a car are black in the first pictures. The short chain, the cabins' glass and the shaders made ready beforehand are for WebGL.
- The KSRTC bus's side windows are painted on its model: from the driver's seat only the windscreen is open.
- The Malayalam voices are a small synthetic voice's, and sound like it. (Replaced in 1.16.)
- The map itself (OpenStreetMap) lacks many houses outside the towns, in Wayanad for instance: what it doesn't have isn't there.

## 1.16: voices like people's
Reported: "the malayalam voice is not realistic voice", and of the better one found: "the pauses for each word is what making it artificial".
- [x] The voice itself: Mozhi-TTS v4, made for Malayalam alone and taught by Malayalam speakers, instead of Piper's small one. Of the others tried: ZONOS3-Mini, with
  Telugu and Hindi speakers and with ICFOSS's eight Malayalam ones, was turned down on hearing it; OmniVoice's weights may not be used commercially; Gemini's need the owner's key.
- [x] The pauses: the voice was told of a gap after every written word. Measured in its maker's own clips, 24 to 32 % of the time was silence; in six of eight real speakers (IMaSC), 2 to 10 %.
  `tools/voice/sounds.py` joins words as people do (ഞാനിവിടെ, നീയെവിടെ, അതെന്താ) and leaves a gap only where one takes breath. In all 5,930 lines: no stop of over a
  quarter of a second inside a phrase that has no comma (73 before the last pass). And two of the nine voices, Rajan's and Nandini's among them, had up to half a second of a rumble at
  20 to 30 Hz round every phrase: not to be heard, but the words waited for it. Filtered out; Rajan's lines came out a quarter shorter by that alone.
- [x] A voice for each of 28 parts out of nine and blends of two; older people deeper and slower; questions rise; 753 lines angry, afraid, sad or happy by what kind of line they are.
- [x] Found on the way (`tools/dev/missions.mjs`): an error in the small map since 1.15, for one picture at a time: a tile let go of while it still waited to be drawn into the map's next window (`KeralaMap.update`).

## 1.17: off the road
Asked for: the physics and the nature of an off-road game (Over the Hill was named, and TRAILBREAK, in this same repository), with realistic things.
- [x] A Thar, Bolero, Scorpio or G-Class off the tar is TRAILBREAK's simulation (branch `claude/sweet-volta-hxo6tl`, `src/offroad/phys`), with these cars' own weights, wheelbases and tyres: a body free in
  all directions, two live axles or a beam and independent wheels, tyres that deform and slip, engine, gears, low range, three kinds of lock. It takes the car over as it leaves the road and gives it
  back a second after it's on it again: no jolt (6 mm at most, `tools/dev/offroad.mjs`). It costs 40 to 80 ms of a processor for a second's driving.
- [x] The ground: humps, hollows, stones and rain channels over the survey's bare land, by what grows there; earth tracks with two ruts, a hump between them and mud holes, cut level into a slope with a bank on each side (they slanted with the hill, 25° at Paithalmala, and a car slid off). One grid for the wheels, the feet and
  the picture, so that nothing stands in it or over it (`tools/dev/onfoot.mjs --here 1`: 0 m). Ruts stay, and in the rain mud runs back into them.
- [x] Drawn from photo-scanned ground on the graphics card; 0.3 to 1.1 ms of the processor a picture on average to keep it, the plants and the animals up to date, 5 ms at most (Low, `offroad.mjs`). (At first: a dark band in the shade where the ground was let run
  out by transparency; a line across the country where it ended, 110 m off; the old verges left lying beside the tracks; a crack on Low between its rings; the plants' shapes, 44 ms at once.)
- [x] Ferns, thickets, bushes, granite boulders one can drive up; the trees next to you drawn first (in a dense forest some were solid but not to be seen).
- [x] A winch to the nearest tree, low range that goes in by itself when you're getting nowhere, tyre air, locks; rolled over: R sets it on its wheels.
- [x] Nine kinds of wild animals in the Ghats' forests, in herds with a stretch of their own; most are gone when you come near, elephants turn to face you and charge short. Nobody's run over.
- [x] Jeeps for hire and seven real places to go, on the phone. (Palakkayam Thattu isn't among them by name: where exactly it lies could not be made sure of.)
- [x] A roaming test (`tools/dev/offroam.mjs`): found that a car lying on its side in a river was set upright in it instead of being put back on the road.
- [x] The first mission's getaway ended in the queue at Peravoor's market: driven through by `play.mjs`, the mission took over 670 s. When the alarm rings most of the traffic turns round now: 240, 431 and 292 s in three runs.
- [x] Found on the way: with traffic set as thick by day as by night and as thick when following somebody as ever (a change of mine, two hours old), the followed car on the Spice Route took 541 to over 600 s instead of 446 to 480. Taken back: 405 s.
- [ ] On steep slopes the grass stands upright on a level foot, and from close by its lower side hangs in the air.
- [ ] On slopes of 60 % a 4x4 rolls over and slides a long way, as it would. There's no warning of it but the look of the hill.
- [ ] On the WebGPU renderer (not the default) the country is as it was: its ground is drawn by WebGL's shaders.

## Next (asked for on 1 January)
- [ ] **Peravoor's main street as it is** (the user's pictures, looked at only: nothing of them in the game, shops' names invented, places from OpenStreetMap). What they show and the game hasn't: two-storey shops under deep tin and tile roofs that reach out
  over the footpath on thin posts, where the game has blocks of six floors; signboards across each shop's whole front, one beside the other; goods hanging outside; on the north side a raised footpath of slabs over the drain with a grey pipe railing, on the
  other side two-wheelers parked nose in; lattice poles with very many wires; the corner house with the milk booth and green road sign at the junction, the brown shopping centre with its open-air stair across from it, autos in rank; the church's gate, wide steps up the hill
  and the small yellow shrine beside it; the hospital's drive; zebra crossings at Puthussery Road and Bus Stand Road; two tall Norfolk pines; the bus stand's yard with the panchayat's long building (red pillars, stepped red and white crests); the petrol pump with its big
  tree; then bananas, arecanut and laterite walls out to where the Kottiyoor road turns off
- [ ] **A traffic control room** that watches the roads and tells the traffic police what to do (`src/traffic/ControlRoom.js`, for now only with `?control=1`): sees jams, accidents and wrecks, sends an officer, tells him which side has the longest queue, sends drivers
  round another way; on the phone and the maps. To do: its voices, trying it out, the room itself in Kannur with its screens, cameras on poles at the junctions

## After 1.25: what the user's photos of 1 January showed
- [x] Accidents that locked a town up (the tests of 1.26, and what the user's photo of the fire engine, the ambulance and the recovery truck showed). `tools/dev/overs.mjs`: a street with an accident every few minutes, who's
  driven over and how it came to it, who stands for good and for whom. At Peravoor's northern junction 9 to 19 vehicles stood for good after one to three accidents; now five accidents in twelve minutes come and go, queues of up
  to nine for a minute or so, 0 to 2 standing at the end. Kannur and Mattannur: none.
  - The fire engine's place was 32 m behind the wreck whatever was there, in the middle of a crossroads too: each has a place of its own at the road's edge now, never in a junction, on the road before it if need be.
  - Nobody kept a crossroads free: in only when there's room to get out of it, and another road when there's a queue standing in the one they meant to take.
  - The officer lets the road go first on which the ambulance, the fire engine or the recovery truck is stuck; a bus whose tail is still in the crossing isn't held.
  - A racer's motorbike at 8 km/h made a wreck of a lorry, a lorry that stood in a queue: a bump is no crash, and whoever was bumped drives on after a moment, in a queue too.
  - The recovery truck braked from 22 m at 60 km/h, and ran into whoever stood there at 17 to 26 km/h: they look as far as they need to stop.
  - Waiting politely, an emergency vehicle never got anybody to back out of its way.
  - Whoever stands beside a bend in their own lane is no obstacle: judged along the curve, not straight from the nose. A fallen scooter is carried out between the cars.
  - Racers don't cruise into an accident's queue, and turn round in one.
- [x] People inside vehicles: whoever had somewhere to go walked straight there, through parked and moving cars alike; the crews through the fire engine beside their own. Round them now. The medics got out at 17 km/h: once it stands.
  Cars backed into the officer behind them; cars pulling over for a siren didn't look who walked at the road's edge.
- [x] Peravoor's main street from the junction to where the road to Kottiyoor turns off, as on the user's fifty pictures (looked at only; where each house stands is OpenStreetMap's, the shops' names are the game's own):
  `src/places/Bazaar.js`, a table of some 75 buildings, nearly all of them shops (floors, roof, what hangs over the footpath, colour, what's stood outside). Two buildings near the junction are mapped with eight floors, and stood there six floors high: three and
  four at the most round there now. Roofs of corrugated tin or tiles on posts over the footpath, boards along their edge, tin roofs over the terraces, dresses, bananas, sacks, pots, crates and drums outside, a pipe railing
  along the north side, lattice masts and their wires, the church's gate, wall, steps, arch and shrine, two Norfolk pines, trodden earth instead of a meadow, no trees in the middle of the bazaar; the bus stand's building with two
  floors, dark red pillars, stepped red and white crests and the panchayat's name.
  - [x] "The peravoor town dont have houses near the road" (user): homes with a garden, a wall and a gate stood on it, most at the Kottiyoor end: every empty plot along a road gets one, and so did what the map calls no more than "a
    building". No plot there is filled with a home now, the unnamed ones at the road are shops, those behind them plain buildings.
  - [x] An auto pulled away into somebody walking a step in front of it (overs.mjs, 1.26.0's last round): whoever had stood nine seconds no longer looked at people by the road's edge. Right before the nose they always do now.
  - [x] No ground after a jump to another town, haze and black instead (in the Windows test's own picture since 1.22, and not followed up till 1.26.0): a piece of the map was "ready" before it was in the picture, up to five seconds
    while its shaders were prepared. Where you stand it's drawn at once, the phone's travel waits for it, and the Windows test asks for it (groundShown).
  - [x] An Ertiga backing off went at the officer behind it at 12 km/h, braking hard all the while: the brake pedal is reverse from a standstill. Rolling backwards, they hold it with the handbrake now.
  - [x] A trip to Thalassery turned back after 45 s on a slow computer with the town nearly built. On the dark screen the map is built four times as much a picture now (33 s here, where it had given up), and a town that is coming is
    waited for up to 135 s.
  - [x] A motorbike and a scooter nose to nose in the middle of Peravoor's northern junction, each waiting for the other, seven vehicles and the ambulance behind them for six minutes (overs.mjs): nobody ever asked a two-wheeler to back off.
    Its rider walks it back now once it has stood 12 s. And whoever stands right before a waiting driver's nose takes a step to the side. The jam rebuilt (knot.mjs, five times each, 120 s): three didn't clear before, one locked for
    good; now four clear within 66 s.
  - [ ] In the fifth a motorbike still stood 120 s for a bus across its way: find out which bus, and why that one stood.
  - [x] Jams after that (1.26.0's last round failed on it: 11, 6 and 8 vehicles stuck at the end, 0 or 1 before): holding a car dead still when it rolled backwards took away what had opened full junctions by accident, cars shoving each
    other back. Ten minutes of accidents at Peravoor's junction, stuck vehicles added up every half minute, each run: as before 10 14 3; held dead still 130 32; backing off further when asked 0 25 12 64 35 43; easing back at a walk
    with nothing behind 101 9 0 2 30 20; and edging over to one's own side nose to nose 94 1 1 30 63 96; and who stands in the junction first 96 44. None of these is as good as leaving it alone, all taken out again. Now a car stops
    dead only for a PERSON right behind it: 0 1 14 6 11 14. Two or three runs say nothing here: six at least.
  - [x] (fixed, see below: people jump a metre) A walker who jumped out of a vehicle's way snaps back to where they walked, 1.7 m in one step, against the side of a bus going by at 14 km/h (1.26.0's last round, overs.mjs at 59655,212888). FIRST for the next version: they walk
    back, and only when it's by. Somebody is touched like this or by a car at walking pace in about one ten-minute run in three, as before.
  - [ ] knot.mjs: two of five rebuilt jams still not all clear after 120 s in 1.26.0.
  - [x] The road from Peravoor to Kanichar as on the user's 171 pictures: 579 things metre by metre in src/places/WayData.js (what stands where: places/peravoor-kanichar.md), built by places/Wayside.js, WayThings.js, Skin.js (cut
    laterite, block walls, old plaster) and Bazaar.js (69 shop houses in Manathana, Kanichar and between). tools/dev/wayside.mjs: nothing on the carriageway, every kind built. On Low it costs no more than the lawns before it (373
    draws against 430 in Manathana); building the tiles takes as long as before. A colour code read as a length made one loop 14 million metres long: 1.8 s of standstill, found with tools/dev/cost.mjs.
  - [ ] Still open there: 1400-2500 m from the Kottiyoor turn (no pictures of it yet: ordinary countryside); the Supplyco shop in Manathana has an invented board instead of its own; the mosque's dome and minaret in Kanichar, the
    cinema of brown brick, the white box of the bus bay; the houses' gates are newer than the real ones.
  - [x] On from Kanichar through Kelakam as on the user's next 156 pictures: another 3.3 km, 590 things and 107 shop houses in src/places/WayData.js, what each is made of in places/WayMore.js (garden walls of twenty kinds, church
    shrines, sawmill, nursery, elephant gate, school gate and house, building site, market stalls). Houses of the map that are something else there are left out (GONE), a petrol station put in (FUEL), invented adverts on the boards
    (ADS). Found on the way: a school's porch with its posts on the road at Kanichar; a shop's board hung twice, on the wall and at the awning; three houses by the bus stand that the map calls six floors high and the pictures show with two and three; a piece of footpath across a bus stand's way in.
  - [x] Kelakam's leftovers (user: "Fix them"): St Joseph's Church round in front under its pale blue dome, up on its white wall with the red stair (Worship.js domed, WayData.js DOMED), no trees on a church's paved yard; the market's high
    roof of sheets with its green net by the cross street; the bus stand yellow with two floors and the stair's tower.
  - [x] Grass came up through the paving: the uneven off-road ground round you (WildView.js) didn't know the paved yards along this road (Wayside.js paveGap, KeralaWorld.js wildAt).
  - [x] Somebody pushing a broken-down vehicle jumped three metres (snaps.mjs): when one let go the others were counted anew and stood at the vehicle's other end at once.
  - [ ] Three vehicles stuck for six minutes at Peravoor's junction (1.28.0's round, overs.mjs at 59600,212346): an auto waited for somebody on their way, and they for a bus that was stuck itself but would have liked to go. Tried twice and taken
    out again before the release: letting people walk past what stands (four seconds), or what has wanted to go for three seconds and can't. No fewer stuck on average (19 runs), and somebody touched by a vehicle in 6 of the 19 against none of 9 before (none of the six shows it as the direct cause).
  - [ ] Seen in those runs: a bus that had backed off rolled on backwards round a bend, its side against a man by his scooter; a medic walking up against the nose of a car that was backing off; the fire crew brushed by a lorry in the queue and by an
    auto going by; a car starting while somebody was still beside its nose.
  - [ ] A pusher still moves 1 to 1.5 m in one step, once in four minutes (snaps.mjs, 123,000 and 156,000 steps; it was 3 m; at 59656,212855 and 59658,212839).
  - [x] "Why are you adding additional buildings" (user): `KeralaTile._infill` puts up houses and shops of its own along every road where the map has none (400 to 560 on a tile of 2 km here). None any more within 320 m of the roads we have pictures
    of (Bazaar.known): some 130 to 150 fewer on each of the two tiles counted (Peravoor, Kelakam). Ten houses the map has but the pictures don't show are out too (WayData.js GONE). The rest of Kerala still has made-up ones.
  - [x] Kelakam's bus stand was the wrong building: the long one on the map is the red-banded house with the bank over the shops (three floors); the yellow toilet block stands by itself to its left (WayMore.js _toilets), not on the map.
  - [ ] Houses on the map that trees hide in the pictures still stand open to view here and there (142, 173).
  - [ ] Still open in Kelakam: the blue five-storey building has no open decks.
  - [x] Traffic lights only where Kerala really has them (user: "There are no traffic light on those areas at all"): 533 places from OpenStreetMap in src/kerala/RealSignals.js. They stood wherever a lane joined a main road, thirteen
    of them round Manathana, whose nearest is 21 km off. My first list was several hundred metres out in the north (one latitude for all of Kerala): checked against Kannur, Mattannur, Kozhikode and Kochi since.
  - [x] People jump a metre: the last step to a place, the way back to their path and a corner were done in one step. Walked now (tools/dev/snaps.mjs: 48-71 in four minutes with accidents, now 0)
  - [x] Parked emergency vehicles, police cars out of action and finished racers drove off backwards at over 30 km/h after a small push: the brake pedal is reverse gear once a car stands or rolls back. Vehicle.hold for all of them
    (tools/dev/holdstill.mjs). The user's photo "No one controlling them and its moving" fits it.
  - [x] Deadlocks at accidents: an onlooker nobody asked to step aside (ten minutes, eleven vehicles), somebody on their way and an auto each waiting for the other (three and a half minutes). Twelve runs of ten to twelve
    minutes each before and after: vehicles stuck on average 1.87 -> 1.15, half minutes with five or more stuck 17 % -> 9 %. overs.mjs says now whom a driver waits for.
  - [x] Whoever was called away from the kerb to help ran out in front of a bus at 34 km/h: still down as waiting there, and who waits there doesn't look.
  - [ ] Still open at accidents: now and then seven to eleven vehicles stay stuck at the northern junction, bodies locked in it ("next", "cross", nobody in the way); a turning bus brushes the officer directing the traffic
    (59642,212543, twice); a parked police car sets back without looking whether the officer stands there.
  - [ ] Two vehicles standing in each other for half a minute in a queue held by an officer (an auto and a lorry, a Bolero and a lorry, Kanichar at 54015,212690): in about one of eight three-minute runs, before the new road too.
  - [ ] Not there yet: the auto rank on the junction's north-west arm, the open-air stair of the shopping centre, zebra crossings at 75.7322 and 75.7333, the big tree by the petrol pump, the curved concrete building by the stand.
- [ ] Seen once in some seventy starts (not again): a 4x4 off the road near Peravoor (59673, 212162), beside a tea stall, set back 0.7 and 0.9 m in one picture at 75 km/h.
- [x] **E to talk opened the pause menu** over the talk box. To type one needs the mouse, so the box let go of it, and a mouse let go of was taken for Esc. Only the player's own Esc pauses now; the same for a cheat and for a choice in the
  story, and the mouse is caught again afterwards (`Input.release/recapture`; `tools/dev/mouse.mjs`, with the mouse caught as in the real game: no test had ever done that)
- [x] **Getting into an auto** he walked through its front and windscreen, and through any car if the door was on its other side. The way goes round the corners (`Interaction._round`). Its **driver was gone** the moment F was pressed: they
  sit there till you're at it, climb out on the far side and run (`src/traffic/Ousted.js`, the same figure that sat at the wheel)
- [x] **The picture stood still when a car was taken**: seat, wheel (found in the model's shape by casting rays, 77 ms), cabin (50 to 140 ms) and its shaders all in one picture. A piece a picture while one walks up to it; done while one walks up to it. On the test computer an Ertiga's first picture went from 270-365 ms to 54, the longest on the way in from 365 to 82; a mini truck's longest from 143 to 64 (`tools/dev/takecar.mjs`)
- [x] **Nobody at the wheel** of the recovery truck, the fire engine and the ambulance (`Incidents.cabs`, seated by `TrafficDrivers`)
- [x] The **parked scooters' post** was their own handlebar: a packed shape's numbers end at 1, and all that's higher than a metre was pressed down into a pole through the footboard and the ground. And they lean on a side stand
- [x] **Umbrellas** were a flat cone on a stick: eight panels, ribs, stretchers, a handle in the fist, over the head (`src/world/Umbrella.js`). Who stands outside in the rain has one
- [x] **A phone** hung in the air before the hand: it lies in it, and at the ear (`tools/dev/holds.mjs` shows both close)
- [x] **On one leg**, the other foot 40 cm up: at some roads' edges the ground jumps by that within a hand's breadth, and the foot went up on to it. A foot goes up a kerb's height, and one shifts away from a higher edge (`tools/dev/steps.mjs` looks for such places)
- [x] **A white wall behind the car on a wet road**: the tyres smoked as on dry tar, at 19 km/h already. Rubber doesn't smoke in the wet; low, thin spray instead
- [x] **Runs like a frog**: elbows 18 to 46 degrees out; 7 to 16 now (`tools/dev/gait.mjs`)
- [x] A **police check**: the officer went through the car to its window or stood in it; a **motorbike** stayed in a car that stood still when hit
- [x] The **accident** in the photo (fire engine, ambulance, recovery truck and jeep in a heap) is 1.25's; with what's below they come one after the other and stand in a row. `tools/dev/scene.mjs` watches one from the first bang till the road's open, every
  vehicle against every other: nobody in anybody
- [x] **The game keeps a log** (`src/core/GameLog.js`, `Watch.js`): what's done, which pictures come late and what the time went on, errors, and what looks wrong to the game itself, with a small picture; F8 marks a place. It stays on the player's
  computer. `tools/dev/readlog.mjs` sums one up
- [ ] At 7 of 3,000 places round Peravoor's centre the ground one walks on isn't where it's seen (up to 50 cm, beside roads that lie higher or lower than their side)
- [ ] Young trees glow lime green on Low; a long blue and green board hung in the air before a shop (photo); a hard edge to some women's hair a few metres off

## After 1.25: the dark bar across the car, and what else turned up looking for it
- [x] A black bar right through one's own car and across the whole picture, by night, in the mission with the camera boxes (photo). It was a slice of the field: the camera, swung round beside the car, stood *in* the ground.
  The view behind the car was kept 0.6 m over the car and no more; where the field beside a road is higher than the road it went into it. The place was found from the roads on the photo's little map (250 m from
  Kunithalamukku, to within 4 m) and the bar was there. The camera keeps 0.4 m over the ground it stands on now, and high enough to see you over what rises between (on foot too; replays, scenes and photo mode never go into the
  ground either). `tools/dev/camground.mjs`: round Peravoor the old one was in the ground in 22 of 640 looks, the new one in 0 of 1,280. It costs 0.03 ms a picture on the test computer.
- [x] Headlights that overlap add up. The light on the road multiplies what it lies on, and in a queue each car multiplied what the one before had made: earth beside the road bright yellow, a car behind it white.
  And where the ground drops away under a beam it ends there; it used to hang in the air at the height of the bank.
- [x] The hood's view was inside the bodywork in the SUV (black), the van, the box truck, the lorry and the buses, and behind the cowl on scooters and motorbikes: clear on all 51 vehicles now, whole and dented
  (`tools/dev/hood.mjs` measures them). The Huracan's bumper view had the car's own nose across its lower half.
- [x] A motorbike gives a third as much as a car's front in a crash: its screen and dials were pushed into the rider's view. And a bonnet's edge, hit again and again, stands up 10 cm at the most.
- [x] A cheat's motorbike while sitting in a car left one's own body hanging in the air before it.
- [x] Athirappilly stood across its river like a dam between banks of bare sand, its bench in the water. The map has that whole stretch as river, so what the falls left dry was river bed: forest now, the rock comes down into the
  banks on both sides, steep slopes everywhere show rock in blocks with moss instead of grass drawn out down them, and in heavy rain the three strands swell to one curtain.
- [x] Visitors at the waterfalls that have a name on the map (58 of the 77), where there's a dry, level spot for the railing: there and on the bench, by day, most of them towards evening and at the weekend.
- [x] A passenger takes hold of the handle over the door when they're thrown about (a fast bend, ruts, hard braking) and lets go a while after.
- [x] White slivers along streams: the ground close by began there with its humps at full height and one saw the sky under its edge.
- [x] The rock on steep slopes in WebGPU's renderer too.

## After 1.25: an accident is an accident (the user: "this traffic officer is just waving … if there is someone injured then who ever saw that should call ambulance and they have to take them to the hospital")
- [x] **Somebody badly hurt** stays down (never a child) instead of getting up by themselves after a quarter of a minute. Whoever saw it goes to them: one kneels beside them, one rings 108, out loud; you can ring too (E beside them).
  The ambulance is a van of its own now (108, its doors open at the back, a room behind them; it was an Ertiga with a light bar). Its crew of two bring a stretcher, walk round what stands there, see to them, lift them on to it, strap
  them in, wheel them back and load them, and it drives off with its siren to the nearest hospital on the map that takes such cases (`src/world/Rescue.js`, `OnFootWay.js`; 2,942 hospitals: `tools/kerala/build_hospitals.mjs`)
- [x] **The policeman** stood on the grass and waved at everybody at once. He goes out into the road to where it's stuck, picks one vehicle, points at it and calls it by what it is ("ആ ഓട്ടോ ആദ്യം പോട്ടെ!", the white car, the bus),
  waves it through till it's past, his palm to those who wait, then the next; to your car he comes and tells you. For a jam and at an accident alike (`src/world/Pointsman.js`)
- [x] **The report**: a second officer looks at the damage, asks whoever drove, whoever saw it, and you if it was you, and writes it in a notebook; then the wreck is lifted and the road is free
- [x] They came and went by magic: the police stepped out of nothing and the jeep vanished with the others when the recovery truck was 160 m off. They get out of it (held up in the queue, they walk the last stretch), back into it, and drive away
- [x] 33 new Malayalam lines for it, spoken
- [x] An ambulance leaving through a crowded street, driven on its own wheels, shoved its way into the queue and stuck there: as one of the traffic (`TrafficManager.addFor`) it gets through as the others do, and they make way
- [x] Two officers at once, one for the jam, one for the accident, each waving on those the other held
- `tools/dev/rescue.mjs` plays it through: somebody on foot run over, a rider thrown, two cars

## Kerala's waterfalls
There was none in the game. 77 of them stand where they are now (OpenStreetMap; `tools/kerala/build_falls.py`), Ezharakund and Karakkund in Kannur, Athirappilly, Soochipara, Palaruvi: each falls the way its stream runs there, as high as
the land gives it (44 m at the most; some are higher), a wall of rock in as many steps as it has, water in strands, pool, boulders, mist, its roar; a railing, a bench and its name to look at it from. On the map, and a ride there from
the phone (`src/places/Falls.js`)
- [x] Trees stood still, in a storm too: they lean and their leaves tremble, harder in rain, hardest in a storm
- [x] Undergrowth wasn't lit through by the sun; and all leaves glow when looked at against it
- [x] Steep slopes were a smooth carpet: runnels washed down to the red earth, and the rock where it's steepest

## After 1.25: fewer stops while driving
Measured on a drive of two and a half minutes through a town on Low (test computer, the drawing itself left out): pictures of over 40 ms from 156 of 3,269 in 110 s to 63 of 5,502 in 150 s, 45 of them for shaders, which Windows
makes on the side
- [x] Whoever was thrown off a bike or got out after a crash had their face and clothes painted in that very picture, 75 to 195 ms: a man and a woman are kept ready, drivers, officers, firemen, shopkeepers and the story's people
  are asked for ahead (`HumanLibrary.asked/ahead/soon`, `Pedestrians._spare`)
- [x] The riders' bodies, five to seven to a kind of bike, were made in one go: painted on the side, then one at a time; no bike is shown before its rider
- [x] A dent in your car took 10 to 43 ms: half that, the same dent to the last digit, and the copy of the bodywork made beforehand
- [x] Glass was drawn twice and its shader looked up anew both times, every picture; the M3's badges had wholly clear planes drawn sixteen times a picture
- [x] 200 KB of garbage a picture from looking up the road's height
- [x] At an accident: an officer put down in the lane right before a bus; an onlooker standing where turning vehicles cut a corner; a recovery truck pulling up over somebody lying beside the road (they knew only of those on
  the tarmac). Looked at before anybody steps out (`Incidents._clearOf`, `LaneGraph.turnNear`), and those with a body of their own know of everybody near the road
- [ ] An auto at walking pace nudged somebody who'd been crossing for 18 s (once in six runs of `fallen.mjs`)
- [ ] What's left: 20 to 45 ms now and then for a rival coming in, a vehicle's shapes put together, houses' footprints of a new tile

## 1.25: smoother, songs, a town that learns
- [x] Vehicles from 46 m on are one draw each instead of ten to twenty (paint, glass, lamps, trim and wheels in one shape): 57 to 117 draws a picture fewer in three streets on Low, 1.3 to 2.1 ms of the processor's time (test
  computer without a graphics card)
- [x] A street racer, a police jeep, somebody stepping out of a gate: their shaders were made in the picture they first came into, up to nine at once. Made on the side now, shown when ready (`src/core/Newcomers.js`); right
  beside you at once as before. Shaders once made are kept
- [x] A car's full model went to the graphics card in one go, up to 40 MB: corners shared and packed (`src/traffic/Pack.js`), the most at once on the same drive 52 -> 18 MB
- [x] `tools/dev/freezes.mjs` counted a whole picture where only a few rows of it are sent: 8077 MB on a drive that were 114. `--nodraw 1` leaves the drawing out, `--who 1` says who sends and for whom shaders are made
- [ ] Still over 50 ms on the test computer in fewer than one in a hundred pictures of a drive, longest 109: not one cause, several small ones
- [x] People and vehicles behind a house are neither drawn nor moved (`src/renderer/Behind.js`), people behind your back posed every fourth picture. `tools/dev/behind.mjs` draws each scene with and without them: 48 pictures
  in four towns, 344 of 715 vehicles and 20 of 101 people in view behind something, not one that could have been seen
- [x] Played together: where the other's game had run the traffic for a while, everybody on foot vanished when it was yours again, and a rider could stop the picture (their scooter 12 isn't our motorbike 12)
- [x] The thin inner wall one could walk through in a house at Mattannur: not the wall. Whoever pushes against something for three seconds in a closed corner is put outside it (the strongroom), and a bathroom with a
  narrow doorway counted as closed. Looked at in steps of 6 cm now, not 12
- [ ] Your own car takes some 60 draws

## 1.24: a town with a will of its own
- [x] Whoever was knocked off a scooter stayed lying, and the scooter stood up and moved aside by itself: they get up after a while, pick it up, wheel it to the side and ride on; with nobody there it stays where it is
  (`tools/dev/fallen.mjs`)
- [x] Cars drove over whoever lay on the road, over the firemen and the officers at an accident, and the fire engine over a woman crossing: everybody on the carriageway is known to the traffic and to those that drive with
  a body of their own (police, fire engine, racers), who brake for them and go round them; those on foot look before they step out and while they cross, hurry on or step back
- [x] People walked through the air beside a stadium: spectators called to an accident kept the height of their seat
- [x] Stadiums from outside: white slabs with gaps between them. Pillars, base, openings, barred doors, stains, closed ends, a wall with posts, a gate where no house is in the way
- [x] Plants on the road: not the trees, but the flower beds of houses that stand right at it (`tools/dev/plants.mjs`, `topdown.mjs`: the roads from straight above without what's higher than a man)
- [x] The Bolero turned white when it was hit (`tools/dev/dentpaint.mjs`: every vehicle's colour before and after)
- [x] "The White Dzire": no workshop where the mission sends one, and the car in a garden wall at the end. Babu has his workshop, at Manathana and in Thavakkara, and the garages have theirs (`src/places/Workshop.js`); a car
  that's brought to somebody has to be brought to a stop
- [x] Overtaking as each driver judges it, by a small trained network (`tools/brain/overtake.py`, `tools/dev/overtakes.mjs`)
- [x] Hours for everything, with shutters and notes; days off, illness; what to do on the way decided by a network that learnt it by living (`tools/brain/will.py`, `tools/dev/wills.mjs`); thoughts to be read
- [x] The RTO: 38 offices, learner's test, the 8, the H, the road with an inspector; fines without a licence (`tools/dev/rto.mjs`)
- [x] The main character's beard and short hair on Low: grey-brown blotches. The tufts are as black as what's painted under them
- [x] An accident cleared: the recovery truck and the fire engine drove off through the firemen and the officer, who stood there to the last. They walk to their vehicles, looking out for whoever drives by, and get in first
- [x] Whoever walked into the side of a car that was rolling by walked on inside it: they step back from it
- [x] A small eating place with its counter at the street: from the pavement there was nothing to be had. Barber's chairs beside goods: E sits down there too
- [ ] Two stops of the boats in Kochi where the lines meet head-on
- [ ] One kerb in twenty-four now and then taken for a drop (a landing played)
- [ ] A narrow street with a junction every hundred metres: hardly anybody overtakes

## 1.23: the shops are real
Said: "And why the shops are like a photos - every single shops or anythings any material should be real thing that can be used for any one". The shops along the streets were one painted picture each, with a room behind it only once one stood at its door.
- [x] Near you every shop is its own room now (`src/world/StreetShops.js`): the same room one walks into, with the same goods in the same places, seen from the street. Shut ones have a real rolling shutter. Made a few milliseconds of a picture
  at a time, the nearest first: 10 at once on Low, 28 on Ultra. The goods in a simple form till one stands at the door (`src/world/LiteShapes.js`): a shop costs 27,000 triangles on average, it was up to half a million.
- [x] From further off, pictures of those very rooms (`tools/dev/shopfronts.mjs` takes them), with their depth: nothing changes as one comes nearer. They were painted ones, with other things in them than the shop had.
- [x] Filled as a Kerala shop is (`src/world/ShopRooms.js`): racks along both walls and the back up to the ceiling, cartons on top, strings of packets, bananas, shirts hung along the front, sacks and crates on the floor. A small shop has its
  counter at the street. The day comes in from the front, and less of it further in.
- [x] Somebody keeps it, and customers stand at the counter by the hour of the day (`src/world/ShopFolk.js`). People walking by go in, stand at the counter, come out and walk on; in rows with no street they go from shop to shop.
- [x] A shop whose floor lies above the street has steps up to it (`shopSteps`, `src/kerala/Porches.js`): one flight along a row. 97 of 110 in Kannur's middle; for the others the road is too near.
- [x] Shops in curved and angled buildings can be gone into; they had no rooms at all. Where two meet at a corner of the house, one has the corner and the other front is its show window, under the same board. On a slope the floor is laid
  above the ground (it came up through one floor in ten). In Kannur's middle 86 in 100 fronts open to a room or are a show window; the rest are shut, or built into a hillside.
- [x] One can sit down (`src/player/Sit.js`), E: on the chairs before a shop and in it, at a tea shop's table, in a barber's chair, on a sofa at home, a bench in a park, at a bus stand, at a ground, in a church. It gives back a little health.
- [x] The crates of vegetables and the plastic chairs before the shops, and what a roadside tea stall has out (samovar, glasses, jars, bananas), are the things themselves. They were coloured blocks.
- [x] The tea stalls by the road and the carts on the beach sell (`src/world/Counter.js`): tea, pazhampori, bananas; peanuts, ice cream, pickled mango.
- [ ] Only looked at, not to be taken yet: the goods in a show window; the crates outside.
- [x] "My focus is to make the game realistic as possible and optimized for all devices": on Very Low there were no shops at all, no signs, no fronts. They're there now, with their rooms. How many are open at once goes by the level (5 on Very Low
  to 28 on Ultra) and is one of the things the game takes back by itself when the processor can't keep up (`LOAD`, `src/core/QualityManager.js`).
- [x] Rooms two and three metres wide have a narrower counter and racks half as wide; one in twenty had nobody behind the counter for want of room.
- [ ] With the WebGPU renderer the fronts are the painted ones, as before.

## 1.22: Kannur town and Payyambalam
Asked for: "go on with Kannur town and Payyambalam beach". Outlines, paths and names from OpenStreetMap; what the places are from Kerala Tourism, DTPC Kannur and Wikipedia. The looks are our own drawing.
- [x] `tools/kerala/build_parks.py` reads Kerala's parks (883), beaches (173), large bus stands (221) and statues into `parks.json` (240 KB). Religious statues are left out: they stand with their temple or church.
- [x] Parks (`src/places/Parks.js`): a fence or hedge, a gate with the name, the map's own paths paved, benches, lamps lit at night, flower beds, a fountain or a shelter in the middle, a children's corner. They were empty meadow, or had invented
  houses on them.
- [x] Beaches: sand from the water to where the map has the beach begin, carts, a lifeguard's chair, a warning board, boats drawn up. People come by the hour (`src/places/Leisure.js`): most before sunset, sitting in the sand,
  strolling, sellers at their carts.
- [x] Payyambalam (`src/places/Payyambalam.js`): the beach park, the mother and child by the water, the memorial ground, the police aid post, the raised sea pathway from the lighthouse. The memorials are plain stones and plain figures.
- [x] Large bus stands (`src/places/Depot.js`): Kannur's old one, the KSRTC's, Thavakkara and the HQ stand had a name on a plain building and nothing else. The whole site is tarred now, with platforms under a steel roof, benches,
  the name along the edge, bays with buses nose in, people waiting. The same wherever the map has a large site.
- [x] **"The building heights are wrong"**: the map knows the height or the floors of one building in a hundred (147 of 40,454 in Kannur town). The rest stood there as a guess by kind: two floors nearly everywhere, six for the long
  building at the Old Bus Stand, which has two. `tools/kerala/build_heights.py` measures all of them in Google's Open Buildings 2.5D (satellite, 2023, CC BY 4.0), finds the few metres its picture lies beside the map (4 m at Kannur), and sets
  what it sees against the 15,700 whose floors are known: 2.5 million buildings, 1.65 million with one floor, 0.77 with two, 88,000 with three and more. No more floors than a house has ground for
  (a tower's height had got into a thousand small ones: a twelve-storey block in a village by Peravoor). The game's own houses take after their neighbours. It costs nothing: 8.7 to 9.9 ms of the game's own work a picture in Peravoor, 9.1 before.
- [ ] How sure that is: on buildings it hadn't seen, 49 in 100 right and 91 within a floor (41 and 93 with two floors for all). Four floors and more: 2.4 off on average (4.2 before). One floor or two is often a toss-up on a small house.
- [x] The statue at Kannur's AKG junction, and others the map has: plain figures on a plinth, no portraits.
- [x] **Black patches in the sea** before a low sun, on Medium and up: the reflection pass took off more sky than the water had put there (`src/renderer/AirPass.js`). An old fault.
- [x] The close-by ground's sand was grey beside the beach's own: measured over the same spot and matched (`src/offroad/WildView.js`).
- [x] Built a slice at a time: a big park's fence took 332 ms in one go at first, 17 now; a big stand's yard 67, now 39 (here, with a second browser running).
- [x] `tools/dev/parks.mjs`: gates and paths free to walk, nothing solid on a road, the sea pathway's floor without a gap or a step, buses' bays and waiting places clear, who's there of an evening. Kannur and parks picked at random over Kerala.
- [x] **"fix this support issue"** (the NVIDIA App: "Program doesn't support optimization"): that list is NVIDIA's own and a game can't put itself on it; DLSS needs an RTX card. In its place Settings > Graphics has **Optimize for this
  PC**: the levels tried on the card one after another, the best smooth one kept. On battery it says that the laptop holds the card back. `tools/dev/optimize.mjs`.
- [x] **The picture held up as a town came into view**: all of a map tile's sign boards went to the graphics card in the one picture it was first drawn in, a third of a second here by Kannur's Old Bus Stand. One to a picture now, before
  the tile is shown (`KeralaWorld._buildSteps`), and the stands' boards packed side by side: half that, and part of what's left is a check made only in tests.
- [x] Pitches side by side at different heights tilted each other (up to 659 pairs in Kerala, by the map's data): each keeps its own level now (`levelGrounds`).
- [x] A house of the game's own stood on the first metres of the sea pathway; a park's path ran through the fence of its children's corner.
- [x] The cost on Low against 1.21: the game's own work 10.7 ms a picture by the Old Bus Stand (10.5), 8.9 at Payyambalam (9.2); a tile is built as fast.
- [x] `prologue.mjs` set the car down 30 m straight behind Babu's place, beside the road, which bends there, and drove straight on: into a palm, now. It takes the road.
- [x] `moving.mjs` set the car down in somebody's garden, before the house was there: it waits for the tile and takes the road now.
- [ ] A football pitch in Kannur (Kendriya Vidyalaya) has a road along its edge, whose verge lies up to a metre higher over the pitch's last metre. As in 1.21.
- [ ] Timetable buses go by the road past these stands; those in the bays stand there. One can't climb the statues' plinths or swim out past the surf.

## 1.21: the people of the off-road game
Asked for: "Also change the character used here into the characters from the offroad game". Trailbreak's people are Microsoft Rocketbox avatars (MIT) that it made somebody of their own each.
- [x] `tools/import-folk.mjs` brings 22 of them over (12 MB): the maps of what is skin, hair and cloth made clean (undyed seams at the shoulders, belts dyed with the shirt, cuffs taken for skin, blond holes in dark hair),
  "SECURITY" and "PARAMEDIC" painted over on two backs, relief and hair at half the size.
- [x] `src/player/Folk.js`: who's made from which of them, from who they are already (People.js, Census, Life: names, families, memories, voices are what they were). `src/player/Individual.js` is Trailbreak's: the face moulded, the
  body fuller or leaner, colours mixed in the shader. One skeleton for the men and one for the women, each bone turned as the one the movements were recorded on has it, so all of those fit without a correction.
- [x] As people dress here: checked, striped and printed shirts, sleeves that end above the elbow with a bare forearm, mundu and lungi let down or folded to the knee over bare shins, sandals, a thorthu round the head or the
  neck; moustaches. All of it in the shader and by moving points: no new pictures.
- [x] Who: men in the street, shopkeepers, drivers, riders (baked and drawn together, each in their own colours), police, firemen, staff, the women in headscarves, a third of the younger women; Babu, Leena, Firoz, Shibu, Sajan,
  Anitha, Rajan, Nandini, Unni.
- [x] Faces blink and speak by shapes of their own, seen out to 34 m.
- [x] **Streets of men**: 22 men to 4 women in Peravoor in the morning, in 1.20 as well. Whoever came from elsewhere was the first grown-up of a family, and that's the father. Now any of them, and women have more to go out for.
- [x] `tools/dev/lineup.mjs`: anybody side by side on a plain floor, from any side, doing anything, in seconds.
- [x] Shaped in steps of a few thousandths of a second (body, head, hair, what's cut to fit), their pictures sent to the graphics card one at a time as they're loaded, and one of each kind drawn for the first two pictures of a
  drive, two millimetres tall: a shader is only finished when it's first drawn with. On Low in Kannur, two runs each: the game's own work 12.5 and 11.5 ms a picture (1.20: 12.6, 12.4), the slowest picture 49 and 53 ms (91, 95).
- [x] The story's people stood up to 32 cm deep in a footpath for their first moment, and through a scene that began at once (Leena at Talap).
- [x] The tests: all as in 1.20. What failed there fails here (`counters.mjs`: police indicators, "none tried"; `buses.mjs`: Caltex to Kadachira; `moving.mjs`: "a kerb taken for a fall").
- [x] **You** ("Change the main character much better and more detailed character i dont like the current one"): `tools/import-hero.mjs` makes him from two models (CC BY 4.0, see the credits): the man, his skin and eyes made
  darker, the hair on top from the one before, a beard and the sides grown on as 9,700 small tufts. `src/player/Hero.js` lays threads and pores over the relief of his pictures and lets light a little way into the skin; hair stands in its
  own shade (it was grey at noon). His pictures aren't halved on Low.
- [x] `src/player/Wear.js`: a bought shirt is his own in another cloth (the one cut for the body before hung in tatters); watch, bangles and ring go along the arm and the finger as they are, not along a level arm.
- [x] **Holes in cars**: what the model had inside was cut away once one sat in it, and bits of the roof's edge and the rear pillars with it, for good. Whatever is outermost from above, the sides, the front or the back stays now.
  The roof lining ends where the windscreen and the rear window are (`src/vehicles/CabinShells.js`, measured). `tools/dev/carsout.mjs` pictures every one from outside, `cabins.mjs` from the driver's seat, `cabinout.mjs` measures.
- [x] **The picture stood still when one got into a kind of car for the first time**: rays shot at the bodywork to find the driver's eyes. Shot once by `tools/dev/seats.mjs` now and kept in `src/vehicles/Seats.js`. Here: Dzire 2,114 to
  218 ms, Maruti 800 1,204 to 328, 930 1,462 to 6 and 214 for its cabin.
- [x] In a small window the centre message lay on the mission's meter. `moving.mjs` took a real drop for a kerb: it tells them apart now.
- [ ] Sarees, churidars and children are the ones from before: Trailbreak has none.
- [ ] Evening jams in Peravoor's middle: the play tester, driving the white Dzire after the prologue, sat in them for minutes, an officer clearing one after another (1,302 s for the job, against 468 when it starts with it; 1.20: 492).
- [ ] On WebGPU everybody is as before: the colours are mixed in WebGL's shader.

## 1.20: Mattannur, Thalassery's sea front, St. Angelo, Kerala's lighthouses
The next places, one after another. Outlines and places from OpenStreetMap; what they are from Wikipedia and Kerala Tourism; the lighthouses' heights, shapes and colours from The Lighthouse Directory (ibiblio.org/lighthouse/inkl.htm).
- [x] Mattannur's bus stand was a meadow in the middle of the town: the house nearest to it is too crooked to be one, and that kept ours away from the free ground. It stands there now; the same for others like it.
- [x] Temple ponds (`src/places/Tank.js`): a pond by a temple is a tank of dressed stone, a walk round it and steps into the water on every side, as at Mattannur's Mahadeva temple. Some 2,200 of them in Kerala. No boats on ponds.
- [x] The forts (`src/places/Fort.js`): Tellicherry Fort and St. Angelo at Kannur on the plan the map has of them, bastions and all: laterite walls with their loopholes, a gate one walks in by, steps up to the rampart, guns, houses in the yard.
- [x] All 21 lighthouses of the coast (`src/places/Lights.js`), each as high, with as many sides and in the colours it has: Kannur's red with one white band, the spiral at Tangasseri, the five-sided blue and white one at
  Valiyazheekkal. By night their light turns over the sea.
- [x] Thalassery's old pier on its iron legs, closed, and Overbury's Folly with its watch tower, seats and coffee stall (`src/places/Sights.js`).
- [x] On Low no vehicle in the traffic had a shadow, and they seemed to float: each has its patch of shade now, all in one draw.
- [x] `tools/dev/sights.mjs` goes to all of them: is nothing solid on a road, can one get in by the gate, up to the rampart, down into the pond.
- [x] The cost on Low by Tellicherry Fort: the game's own work 10.0 ms a picture (1.19: 9.9).
- [ ] One can't climb the lighthouses. Bekal, Palakkad and the other forts aren't built yet.

## 1.19: Kelakam, Kottiyoor, Iritty
Asked for: "Do next one by one ... kottiyoor, kelakam", then on by itself. Places from OpenStreetMap; what they are from Wikipedia, Kerala Tourism, the Kerala Police's page and newspapers. No Street View, no photos from Google's map.
- [x] Footpaths, footbridges, arches and wayside crosses where the map has them (`src/places/Lanes.js`; `build_places.py` reads them for all of Kerala). A suspension bridge over the Bavali, arches to both temples at Kottiyoor.
- [x] Akkare Kottiyoor (`src/places/Akkare.js`): no temple stands there, only two stone platforms in the water of the Thiruvanchira, thatched huts and forest. It's open only during the Vysakha Mahotsavam: the gate is
  shut, a notice says so, and what's holy isn't shown. Ikkare Kottiyoor is the permanent one, with people praying at its hours.
- [x] Rivers in the country have earth banks and boulders, not canal walls, and inland water is green-brown, not turquoise.
- [x] Churches, temples and mosques on hillsides turn their front to the lane that leads to them. Halls have a stage and rows of chairs.
- [x] Iritty's old steel bridge of 1933 (`src/places/Truss.js`), six spans on five piers, one drives through it, beside the new one.
- [x] **Wide rivers in the hills had no water** (`src/kerala/Valley.js`): one sheet at the height of the lowest bank lay under the ground nearly everywhere, and what one saw was the ground, painted blue, uphill and down.
  5,293 stretches of river in 2,682 tiles have water now that follows the valley, level from bank to bank, in a bed of its own. Checked with `roadsweep.mjs` on 359 of those tiles, 13,906 km of lanes: no road under water,
  no more steps than before but one of 23 cm. (The sweep still measured the old sheet at first, and found 13 places that weren't there; it knows the new one now.)
- [x] **Shops where the map has shops.** A house the map calls a home was never one, though two in three of the shops on Iritty's main street are in such houses; and 28,700 of Kerala's 76,070 mapped shops stand
  where nobody has drawn a house. The first have shopfronts now, for the others a row is put up by the road.
- [x] Shops at the height of the street they front: a lane behind up the hill counted too, and the row stood up to 2.8 m over the footpath. Over 1.2 m: 134 before, 78 now, of 829 in eight town tiles. What's left are steep streets.
- [x] Where two main roads run together at a flat angle their edge lines crossed in the middle of the tarmac.
- [x] A school's or hospital's porch stood on a drive that runs past the wall; it goes to another wall where there is one.
- [x] Since a bus hit the old bridge at Iritty in October 2025 only small vehicles may use it: buses and lorries take the new one here too.
- [ ] For those it's one way there now; in the game they still go both ways.
- [x] The cost, on Low in Iritty's main street with all its shops: the game's own work 10.6 ms a picture (1.18: 10.7), the same number of draws.
- [x] Memory. Tiles one has left behind stay known to the people who live there, and with them stayed their roads: 46 to 58 MB after Kannur and back. Gone. Kannur and Kottiyoor by turns, three rounds, both versions
  side by side: Kannur 470, 494, 517 MB (1.18: 485, 505, 531), Kottiyoor 194, 226, 210 MB (1.18: 239, 269, 291).
- [ ] Some 20 MB more with every round to Kannur and back, in 1.18 as in 1.19; not found yet what it is.

## 1.18: Peravoor, and every town, as the map has them
Asked for: research each place and make it as it really is, "Start with Peravoor". Google's Street View and the photos on Google's map may not be used for that (their terms), so all of it comes from
OpenStreetMap, whose people have mapped Peravoor house by house, and from what's generally known of the town.
- [x] What the map knew and the game didn't: `build_tiles.py` had only read the places drawn as dots. Those drawn as buildings or areas were missing: the bus stand, the taluk hospital (the game had it
  2 km off), post office, panchayat office, village office, fire stations, libraries, malls. `tools/kerala/build_places.py` reads them for all of Kerala into `places.json` (2.7 MB), and what each of the
  map's 76,000 shops sells. `src/kerala/RealPlaces.js` hands them out.
- [x] The bus stand (`src/places/BusStand.js`): Peravoor's on its real footprint in its tarred yard: two storeys, shops all round that one walks in to, a covered walk on pillars, a gallery, a sheet roof, its
  name in Malayalam and English, benches, people waiting, steps where the ground lies lower, private and KSRTC buses standing. The design is our own, not taken from a photo. Of the 544 other
  places the map calls a bus station (plain stops left out), 214 have a house that serves and are made the same way; where the map has no house, one is put up if there's level ground by the road (Kannur
  HQ, Mananthavady, Iritty); where it's too big, crooked or steep, it stays as it is with the stand's name on it (Kannur KSRTC, Mattannur).
- [x] Petrol pumps at their places: canopy, machines, office, board with the prices, cars filling up. By their names in plain letters; no emblems. One whose place on the map has houses or roads in the way is left out.
- [x] Auto stands: a row of autos on a paved strip beside the road, no kerb before it.
- [x] Shops sell what the map says they sell: the bakery is a bakery, the jeweller a jeweller. They have the game's own names, not the real ones: shops can be robbed in this game, and those are somebody's.
- [x] Public buildings have their real names on a board; a mall's is high up, lit, towards the main street.
- [x] `tools/dev/towns.mjs` goes to stands and pumps all over Kerala: is it off the road, can one get up on to the walk, can people wait there.
- [x] Waiting in the new stand it says when the next buses go, and how far off the stop is that they go from.
- [x] A bus on the board that never came (since 1.8, found by `buses.mjs`): the board at the stop and whoever sends the buses out each asked for their own place on the line whether it runs at that hour. They ask
  for the same one now. And those on their way are there when you've only just arrived, not held back till they're past the stop.
- [x] The cost, on Low at Peravoor's stand: the game's own work 12.2 ms a picture (1.17: 12.0), the same number of triangles; so many people had waited there at first that it was 14.5. Memory, Kannur and
  back over the same route: 673, 718 MB (1.17: 657, 704).
- [ ] The timetable's buses still stop at the old stand by the market, not in the new one; those in the new one only stand there.
- [ ] Kannur, the stop at Caltex: the line to Kadachira doesn't lie on the game's lanes there, and its bus gets on to its road only after the stop.

## Multiplayer
- [x] A friend who joined got disconnected after a while, and in Kerala nobody saw anybody anyway:
  - every position sent from Kerala was thrown away by the server, as outside the world (its limit was 100 km from the
    map's corner; Kannur is 210 km up it), so friends were never shown; and the shared street traffic arrived empty, the
    server knowing only the old city's six kinds of vehicle (no autos, buses, scooters or lorries). Both fixed: two
    players together in Kannur for 6 minutes, each sees the other's car, and the one not running the traffic sees the
    other's 16-23 vehicles, autos to KSRTC buses
  - a friend on a slow link (Wi-Fi, a VPN) fell further and further behind: the server queued every update for them -
    20 snapshots and 10 traffic updates a second - however slowly they were taken off, and the heartbeat, stuck behind
    the queue, timed out and dropped them (at 20 KB/s: a minute behind, then cut off, 79 s in). The game now tells the
    server which snapshot it last had; a player more than 0.8 s behind gets one a second until they catch up, and
    stays connected (the same link: under 3 s behind for 3 minutes, still in). The heartbeat waits for three missed
    answers (45 s) rather than one, and anything the player sends counts as an answer
  - once disconnected the game tried to reconnect once, and gave up if the server didn't answer that moment: it keeps
    trying now (2, 4, 8, then every 15 s) and says when it's back; the server stopped for 20 s mid-game, the game was
    back in about 15 s of its return
  - the server compressed each file the first time it was asked for, holding everything else up meanwhile (the better
    part of a second for the biggest): done off to the side now, once per file however many ask
  - with positions getting through at last, the server's check on teleports came into play: a jump it hadn't been
    told of (a mission's teleport moments after another, a reset) had the player snapped back to where they'd been -
    in a mission, back at its start, its car never coming. A jump is passed on to the others as a teleport now, never
    undone
- [x] Checked again after the traffic's rework (lanes, junctions, buses): two players in Kannur for 2 minutes, each sees
  the other's car where it is, the one not running the traffic sees the other's 20 vehicles; no errors on either
