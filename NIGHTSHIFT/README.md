<img src="public/icons/icon-192.png" width="96" align="left" alt="">

# VETTA: Kannur Nights

**വേട്ട**, *the hunt*: an open-world crime story on the real roads of Kerala, in Malayalam. Rob a bank in Kathakali masks,
outrun the police, find out who sold you to them; or take any car you like and drive from Payyanur to Thalassery. (Until
December 2026 it was called NIGHTSHIFT, and the folder, the saves and the addresses still are. Its first city, **Port
Halvern**, is there too: `?world=halvern`.)

- **Windows app:** `VETTA-Setup-1.x.x.exe`, on this repository's *Releases* page (*VETTA for Windows*). The whole game, in
  its own window, with no internet needed. How it's made: [`desktop/`](desktop/README.md).
- **In a browser:** nothing to install for players. They open `http://SERVER_IP:3000` in Chrome, Edge or Firefox; with a
  steering wheel or gamepad on another PC, `https://SERVER_IP:3000` (see [Controllers](#controllers)).

- **Engine:** Three.js.
  - The default renderer is WebGL2 (validated).
  - WebGPU can be selected in *Settings → Renderer*. If the WebGPU device fails at runtime,
    the game switches back to WebGL2 by itself.
- **Assets:**
  - The original and traffic vehicles are generated GLB models, built by `tools/generate-models.mjs`.
    The real cars and motorcycles use licensed CC BY 4.0 Sketchfab models converted by
    `tools/import-cars.mjs` (credits are in `public/assets/models/cars/CREDITS.md` and shown in
    the garage).
  - Textures are generated procedurally at the resolution the quality level asks for.
  - Engines, crashes, backfires, blow-off and tyre screech use real recordings from Freesound (CC0 /
    CC BY, credited in `public/assets/audio/CREDITS.md`); everything else is synthesized with Web Audio.
  - Real car names and brands are trademarks of their manufacturers. This is a non-commercial fan
    project; distributing or selling it with them would need the manufacturers' permission.

## Quick start (host)

| Platform | How |
|---|---|
| Windows (easiest) | Run `VETTA_SERVER_SETUP.exe`, then **Start VETTA Server** (Node is bundled). |
| Windows (source) | Install Node.js 18+ and double-click `start.bat` |
| Linux / macOS | `./start.sh` or `node server.js` |

The server binds to `0.0.0.0:3000` and prints every address players can use:

```
========================================
 VETTA SERVER
========================================
 Server started.
 LOCAL:  http://localhost:3000
 LAN:    http://192.168.1.100:3000  (wheel / gamepad: https://192.168.1.100:3000)
 RADMIN: http://26.x.x.x:3000  (wheel / gamepad: https://26.x.x.x:3000)
 PORT:   3000 (http and https)
========================================
```

To use a different port, run `node server.js --port 8080` or edit `config.json`. The server has
no npm dependencies. For firewall setup, Radmin VPN and troubleshooting, see
[docs/HOSTING.md](docs/HOSTING.md).

To build the Windows installer and portable zip, run `npm install` and then
`npm run installer`. This needs `makensis` and downloads a portable Node runtime. The output
goes to `dist/`.

## Host it online (Render)

The repository has a Render Blueprint (`render.yaml` at the repo root).

1. Sign in at <https://render.com> and connect your GitHub account.
2. **New → Blueprint**, pick this repository, then **Apply**. It creates a free web service that runs
   `node server.js` from the `NIGHTSHIFT` folder on branch `claude/sharp-edison-fm66kb` (change `branch`
   in `render.yaml` if you merge elsewhere). Render provides `PORT`.
3. Open the `https://nightshift-xxxx.onrender.com` address Render shows. Pushes to the branch redeploy.

Free services sleep after ~15 minutes idle, so the first visit afterwards takes 30-60 s to wake up.
Saves live in each player's browser.

## Controls

| Action | Keyboard | Gamepad |
|---|---|---|
| Throttle / brake-reverse | W / S | RT / LT |
| Steer | A / D | Left stick |
| Handbrake (drift) | SPACE | A |
| Nitrous | SHIFT | RB |
| Change view, like GTA (close, chase, far, bumper, hood, first person); remembered | V | R3 |
| Look around / look back | Right-mouse drag / C | Right stick / X |
| Get out of / into a car (any car on the street) | F | Y |
| On foot: walk / sprint / jump (at a wall: climb it) | W A S D / SHIFT / SPACE | Left stick / RB / A |
| In a shop: buy or ask / try on / take | B / Y / G | |
| Lights: automatic, main beam, off / indicators | L / Z X | |
| Start mission, event or rival challenge / enter garage | E (in the marker) | X |
| Boat (Kerala): take one at the water's edge / buoy run on open water / go ashore | E / E / E or F | X / X / X or Y |
| Map | M | View |
| Radio station (in a vehicle) | N or . / , | D-pad right / left |
| Phone (Kerala) | T | D-pad up (or PHONE in the pause menu) |
| Instant replay | I | |
| Photo mode | F2 | |
| Reset car (a 4x4 on its side out in the country: back on its wheels) | R | LB |
| Off the road in a 4x4: low range / differential locks / tyre air / winch (hold it to pull) | 4 / 5 / 6 / 7 | |
| Pause | ESC | Start |
| Developer stats (FPS, GPU, engine audio model) | F3 | |
| Fullscreen | F11 | |

### Controllers

Gamepads and steering wheels (Logitech, Thrustmaster, Fanatec, Moza, and budget wheels such as
Nitho, PXN or Hori) work in Chrome, Edge and Firefox. Browsers only give controllers to secure
pages: `https://...` or `http://localhost`. On the server's own PC, `http://localhost:3000` is
fine. On another PC, open `https://SERVER_IP:3000` (the same port). The server answers https with
a certificate it makes itself, so the first time the browser warns: choose *Advanced → Proceed*.
On the plain `http://` address, *Settings → Controls → OPEN HTTPS* moves you there and takes your
progress and settings along. Start with `--no-https` to turn https off.

A browser shows a controller only after one of its buttons or pedals is used while the game's
window is in front. The first time a wheel is seen, a panel asks you to turn it left and press each
pedal; *Settings → Controls → SET UP WHEEL* runs it again for any controller (a wheel in X-Input
mode looks like an Xbox pad). If a wheel never shows up, open `/controllers.html` on the same
address (also linked in *Settings → Controls*): it shows live what the browser sees of each
controller, what to check when nothing appears, and a report to copy.

## Gameplay

- **Story:** a GTA-style campaign in three chapters (17 missions). Mission givers (Tully, Mara
  Voss, Deacon, Rosa Reyes) stand in the city with a coloured marker; walk or drive up and press
  E. Letterboxed cutscenes with subtitles, then objectives: steal and deliver cars, getaways,
  tailing, races, ramming targets off the road, timed pickups and convoy escorts, with phone
  calls, MISSION PASSED / FAILED and retry. Progress shows in *Career* and on the map.
  Chapter 3, *Empire*, has you buy Club Neon as a front, protect your businesses, pull a vault
  job and race Vex for the city.
- **Kannur Nights (Kerala):** the story in three chapters, 22 missions, in Malayalam with English beneath (or either alone:
  *Settings > Gameplay*). It starts in Peravoor, up in the hills of Kannur, and comes down to the city in a pickup full of pepper
  sacks. A bank job in Kathakali masks, SI Mathew's hawala, Biju's airport money; and in chapter 3, *The
  Betrayal*, somebody in the crew has been talking to the police: you find out who by asking them, decide what becomes of
  them, and choose how it ends.
- **Talking:** stop at anybody in the street, or at one of the story's people, or ring them (phone, *Contacts*), and say what
  you like: tap an answer, type it (Malayalam, Manglish, English) or speak it. Everybody has a mind of their own that runs
  inside the game, in the page, with nothing to install, no key and no service: a small trained network understands what you
  mean; what they answer comes from the life they've been given, how far they trust you, the mood you've put them in and
  what they remember of you. They ask things back, take offence, forgive, tell their friends, and ring you now and then.
- **Lives:** every house has its own family, always the same one, and each of them a day of their own by the clock: cooking, the walk to school,
  work, the market, prayers, tea, homework, bed. They remember what passes between you, each in your save, and tell their families
  (`src/life`). Children can't be hurt by anything in the game
- **Off the road:** a Thar, Bolero, Scorpio or G-Class that leaves the tar is driven by another physics: every wheel on its own spring over the real humps
  and holes, axles that twist, four-wheel drive, low range, locks, tyre air, ground that gives and keeps your ruts, deeper in the rain. Stuck, the winch
  hooks to a tree. Hire one on the phone (*Jeeps*), which also knows where to go: Paithalmala, Aralam, Kottiyoor, Madayipara, the beach at Muzhappilangad.
  Elephants, gaur, deer, boar, langurs and peafowl live in the forests; keep your distance from the elephants
- **Doors:** walk in at any open shop, house, hospital, school or police station: no key to press. The doors swing open, the room is there
  behind them, and people are in it. The hospitals, schools and police stations are the real ones, where the map has them, by name
- **Voices:** everybody speaks aloud, in Malayalam, each of the story's people in a voice of their own, with their mouth moving
  and one small subtitle, a phrase at a time, exactly as long as it's being said. On the phone they sound like a phone; in the
  street they're heard from where they stand. *Settings > Gameplay* turns voices or subtitles off or changes the subtitles'
  language; *Settings > Audio* has a volume for people speaking.
  (The microphone is the browser's own, and most browsers send the sound to their maker to be turned into text.)
- **The radio talks:** each station has a host of its own (Nisha, who doesn't sleep; Kunhikannan Maash, thirty-three years a
  teacher; Kaduku, who shouts; Mazha, who has time), with adverts for shops that don't exist and a news reader who has heard
  what you did last night. In a chase the police control room describes your car to its jeeps, and the one behind you has a
  loudspeaker.
- **Your progress goes with you:** *Save game > Save to a file*, and *Load game > Open a file* on another computer, or to go
  from the browser to the Windows app and back. What it takes the place of is kept, to go back to.
- **Empire:** ten properties for sale around the city (green markers). Safehouses are where you
  wake up after a bust, and resting there saves the game and passes six hours. Businesses (car wash,
  cab company, nightclub, freight, export pier, hotel) pay their income every four minutes of play.
  Every car and bike is in your garage from the start; money goes on property and upgrades.
- **Odd jobs:** taxi fares (pick up a waiting passenger, beat the clock, chained fares build a
  tip bonus), courier runs (three parcels against the clock) and car exports (find the listed car,
  steal it, deliver it; damage cuts the price). The matching business pays 50% more. Get out of the
  car to stop working.
- **Police:** they react to serious crimes a cop actually sees: big crashes, running red lights at
  speed, carjacking in front of them, driving far over the limit. Driving normally is left alone.
- **On foot:** get out anywhere, walk around, get back in, or carjack any traffic car (sedans,
  SUVs, vans, trucks, buses all drive). Cars you leave stay parked. Police chase you on foot too.
- **Free roam:** the city has downtown, the Market District, Ironworks (industrial), Dockside
  warehouses, Elm Heights (suburbs), a riverside with bridges, a tunnel, a parking deck, a
  construction zone with jumps, and a six-lane ring highway. Day and night follow your real
  local time by default (or a 48-minute game clock, or a fixed time) with dynamic weather.
- **Suburbs:** Elm Heights houses face their streets in five siding colours, with attached garages,
  driveways (often with a car on them), porches, picket fences or hedges and mailboxes; back yards
  have privacy fences, pools and sheds. Cars parked along streets, in lots and on driveways are drawn
  and solid.
- **Countryside:** beyond the ring highway the world opens up (about 6.8 km across, with mountains
  on the horizon out to 15 km). The Halvern Range rises to the north and west with snow on the peaks;
  Summit Drive climbs to an observatory and radio masts past a giant PORT HALVERN hillside sign. To
  the south, Ocean Boulevard runs along a sand beach with palms, lifeguard towers, a pier with a
  Ferris wheel and a lighthouse. To the east, Harvest Road winds through farm fields to a barn and
  silos, a lake, a roadside diner and a wind farm. The terrain is drivable anywhere (forests have
  real trees to hit), and the map, minimap and GPS cover it. From the hills you can see the city's
  skyline: a lightweight far-city model stands in for streets that aren't loaded.
- **Races and rivals:**
  - Sprint, Circuit, Checkpoint, Speed Run (speed traps), Time Trial and Police Escape events.
  - Street rivals cruise the streets (Port Halvern and Kerala): pull up beside one and press E for a one-on-one sprint.
- **Police:**
  - Units patrol, detect you and pursue you; backup, intercepts and roadblocks at heat 4+.
  - Heat runs from 1 to 5. Evading starts a cooldown. Staying slow while surrounded gets you
    **BUSTED**.
- **Cars:** 4 original cars plus 16 real cars (BMW, Subaru, Mazda, Porsche, Nissan, Toyota, Honda,
  Chevrolet, Audi, Ferrari, McLaren, Lamborghini) with physics calibrated to their real 0-100 and
  top speeds and their own engine layouts. They unlock by driver level (1-30) or career missions.
- **Motorcycles:** 7 real bikes: Harley-Davidson Iron 883, Kawasaki Ninja ZX-6R and Ninja H2, Yamaha
  YZF-R1, BMW S 1000 RR, Suzuki Hayabusa and Ducati Panigale V4 R. Each is calibrated to its real
  0-100 and top speed and has its own engine sound (crossplane R1, twin-pulse V4, 45° V-twin).
  Bikes lean into corners, wheelie off the line, and carry a rider posed to the bike (sport crouch
  or cruiser). Parked bikes rest on the side stand. Buy them in the garage with the cars.
- **People:** the player on foot, other players, mission contacts and the pedestrians nearest the
  camera are rigged, textured characters (photo-real Indian men and women, CC BY 4.0, credits in
  `public/assets/models/humans/CREDITS.md`) animated with motion-captured clips (Quaternius'
  CC0 Universal Animation Library, retargeted by `tools/import-anims.mjs`, `tools/anim-rest.mjs`; the jog and the run made anew by `tools/anim-run.mjs`): idle, walk, jog and
  sprint blended by speed, jumps and landings, stumbling when clipped by a car. Getting in and out
  of a car is choreographed: walk to the door, pull it open, step in and sit down; getting out, swing
  the legs out, stand up and push the door shut (move to skip that last part). Every real car's front
  doors open on their hinges (scissor on the Centenario, butterfly on the Senna); the converter cuts
  them out of each model. Bikes carry a rigged helmeted rider. Farther pedestrians use cheap instanced
  figures; how many are realistic depends on the graphics quality.
- **Garage:** paint (incl. factory colours), finish, vinyl, wheels, spoiler, hood, bumper, tint,
  calipers; engine, transmission, tyres, brakes, suspension and nitrous upgrades.
- **Sound:** every car plays a real engine matched to its layout (V8, V10, V12, flat-6, inline-6,
  V6, I4, V-twin, superbike I4). Each engine is a set of seamless loops cut from a recording at six
  rpm points, for on-throttle and off-throttle (`tools/sounds/build_loops.py`: pitch-steadied, a whole
  number of engine cycles long); the game crossfades the two loops nearest the rpm and blends on/off
  by throttle, so the note is continuous with no splices. Crashes layer recorded metal impacts,
  breaking glass and falling debris. The RX-7's rotary keeps the physical synth model.
- **Shops and houses:** walk in anywhere. Look at a thing: B buys it, Y tries it on or takes it in your hands, G puts it in your pocket. Or ask at
  the counter (B), or in words (E). Whoever sees you take something shouts and rings the police; a jeweller's cases have an alarm. What's yours
  is in the phone's *Bag*: wear it, use it, or sell it in a shop of the same trade.
- **Phone:** press T for the phone. **Travel**: an auto-rickshaw to any town around Kannur, priced by the km (on foot
  or in your car), or a train to Kerala's cities: Kozhikode, Thrissur, Kochi, Alappuzha, Thiruvananthapuram (your car
  rides along, so Kochi's races are a ticket away). **Mechanic** brings your car to you when you've left it behind ($150), or fixes it where it
  stands. **Masks** shows your progress and sets the GPS to the nearest hidden mask. **Jobs** starts taxi fares or parcel runs. Also: **Radio** and **Camera**.
- **Jobs:** the phone's *Jobs* app starts a shift of **taxi fares** (a passenger waits at the roadside; pull up
  beside them, they walk over, get in and ride beside you, and name a town a few km off: beat the clock, drive smoothly, and they tip) or **parcel runs**
  (collect from a shop, deliver against a tighter clock; damage the car and the goods arrive broken). Jobs run back
  to back and the pay rises with your streak.
- **Street events:** every few minutes of driving round Kerala something happens near you: a chain snatcher on a
  scooter ("Kallan! Kallan!") or a stolen auto-rickshaw. Press E within a few seconds to give chase and ram the thief
  off the road for a reward.
- **Businesses:** twelve for sale, from Peravoor and Kelakam in the hills to Kannur and the coast, from a $15,000 thattukada (night food cart) in Kannur to a $350,000
  beach resort at Thottada: a green FOR SALE board by the road in each town, E to buy. They pay every 5 minutes
  of play; the Talap auto stand makes taxi fares pay 50% more and the Thavakkara couriers do the same for parcels.
  The phone's *Business* app lists them and sets the GPS.
- **Boats:** on foot at the edge of a backwater, river or the sea, press E to take a country boat ($50). W / S
  throttle and reverse, A / D steer, shift for full speed; E or F near the bank goes ashore, and the boat stays
  moored there for you. Out on open water, E starts a **buoy run**: a course of buoys against the clock,
  double pay under par, your fastest pace kept.
- **Theyyam masks:** 50 hidden collectibles, one in each of 50 towns and villages around Kannur
  (Thalassery, Mahe, Taliparamba, Mattannur...). Close by, a mask shimmers and chimes; touch it to
  collect. Each pays $500 and XP, with bonuses at 10, 25 and 50. *Career* shows the count and names a
  town where one is still hidden. In Kerala, *Career* also shows your **completion %** (story 45%, races 20%,
  masks 15%, jobs 10%, businesses 10%), every race with its distance or your best time, and your jobs record.
- **Radio:** four stations of original, fully synthesized music, each with its own songs:
  VETTA 99.1 (synthwave), Kayal FM 92.7 (Kerala folk fusion: tabla, chenda, a tanpura drone and a
  plucked lead), Kuthu 104 (mass beats: dhol, claps and a nadaswaram-style reed) and Monsoon Lo-fi 88.5
  (swung electric piano, vinyl crackle and rain), plus Radio Off. Change station in any vehicle; it plays
  while you drive (and aboard a boat), goes quiet on foot, and remembers your station.
- **Extras:** instant replay with cinematic cameras, photo mode with filters and PNG export,
  style combos, driver XP and levels, career missions.
- **Graphics:** quality is detected automatically (up to ULTRA on high-end GPUs) and adjusts at
  runtime if the frame rate drops; everything can be overridden in *Settings*.
- **Progress:** everything is saved in the browser (`localStorage`).

## Architecture

```
server.js, server/        zero-dependency static host + WebSocket multiplayer room (server/room.js)
public/                   index.html, CSS, vendored three.js, generated GLB models
src/core/                 Game loop, GameState, Input, Settings, SaveSystem, QualityManager, EventBus
src/renderer/             RendererManager (WebGPU/WebGL2), PostFX, Environment (time/weather/sky),
                          Materials, procedural Textures, Effects (particles, skid marks)
src/world/                CityLayout (road graph, districts), CityPlanner (buildings, props, colliders),
                          ChunkBuilder/ChunkManager (CITY_CHUNK_X_Z streaming), Props (instancing),
                          LightSystem (fake street lighting), Pedestrians
src/physics/              VehiclePhysics (tire model, weight transfer, suspension, drift assist), Collision
src/vehicles/             Vehicle, VehicleRenderer (car / bike wheel rigs, lights, damage, customization),
                          Rider (IK-posed motorcyclist), AIDriver, catalog
src/traffic/              LaneGraph, TrafficManager (IDM, signals, lane changes), TrafficRenderer (instanced)
src/traffic/Pack.js       a vehicle's shape as the graphics card likes it: corners shared, bytes for floats, a fifth to a tenth of the size
src/police/ src/races/    PoliceManager, RaceManager, RaceEvents
src/camera/ src/audio/    CameraController, procedural AudioManager
src/ui/                   HUD, minimap/world map (2D), menus, settings, garage
src/networking/           NetworkClient (players, on-foot state, shared parked cars, interpolation, collisions)
tools/                    model generator, installer build scripts
tools/brain/              the small model the people walk, drive and talk with: how it's trained (its own README)
src/ai/Ear.js             what a player means by a sentence: a small trained network (tools/brain/ask.*)
src/ai/Mind.js            what somebody answers, and why; Minds.js: the talks, the calls, what's kept in the save
src/player/Folk.js        the people as Trailbreak's (Microsoft Rocketbox): who's made from which, their skeleton; Individual.js: face, figure, colours
src/player/People.js      who they are: from a number, the same person every time; the women in sarees and the children are put together here
src/story/Lives.js        the lives of the story's people; Folk.js: everybody else's; Voices.js: first words, story talks
src/story/Malayalam.js    the story in Malayalam; src/ui/TalkPanel.js: talking with people
src/audio/Voice.js        people speaking: the recorded lines, played and subtitled (src/ui/Subtitle.js, src/audio/phrases.js)
src/audio/RadioHost.js    who talks on the air, and when; src/story/Radio.js: what they say
src/player/Jaw.js         the bone their mouths open with
src/core/SaveFile.js      progress to a file and back
src/renderer/Behind.js    who stands behind a house isn't drawn or moved
src/core/Newcomers.js     whoever comes into the scene is shown once the graphics card is ready for them: shaders on the side, pictures and shapes a few a frame
src/life/                 who lives where, how their days go, what they remember
src/life/Hours.js         when what's open: timetables, shutters, notes, days off; Will.js: what people decide to do on their way, and what they think (ai/WillNet.js, trained by tools/brain/will.py)
src/life/Learning.js      the town goes on learning while you play: lessons beside the game (ai/Learner.js, LearnWorker.js), dangerous places, your driving, shut shops; what went on while you were away
src/traffic/Overtake.js   whether and how a driver overtakes (ai/PassNet.js, trained by tools/brain/overtake.py)
src/places/Rto.js         the driving licence: offices, learner's test, the 8, the H, the road; Workshop.js: Babu's workshop and the garages
src/offroad/              off the road: the ground close by, drawn and driven on alike (Patch.js, WildView.js), the 4x4s' own physics (Rig.js, phys/),
                          plants and rocks (Flora.js, Rocks.js), animals (Beasts.js, Body.js), winch and the rest (Deck.js)
tools/voice/              what's said by whom, and how it was spoken (its own README)
desktop/                  the Windows app (Electron): its own README
tools/brand/              the name's logo and icons, drawn by logo.py and icons.mjs
tools/dev/                language.mjs, mind.mjs, talk.mjs, voices.mjs, radio.mjs: tests of these
```

### Performance

- **Quality levels:** Very Low, Low, Medium, High and Ultra.
  - On first launch the game picks one automatically from a GPU heuristic plus a short
    benchmark of real frames at that level (run again when the picture changes what a level
    draws). While driving on Auto, a card that keeps missing 40 fps first gets a lower render
    resolution, then a lower level for the session.
  - Every setting can be overridden in Settings.
  - *Settings → Graphics → Measure* times a frame of the picture as it is set, on the card it
    is running on, and how much of that the ambient occlusion, the grass and the clouds are.
- **Streaming:** the city streams in 160 m chunks.
  - Near chunks get markings, storefronts, signs and roof detail.
  - Far chunks use cheaper facade materials.
  - Chunks outside the view distance are unloaded.
- **Instancing:** street furniture, traffic cars (per type and material), wheels, pedestrians,
  light pools, halos and particles are all InstancedMeshes, so draw calls stay low.
- **Lighting:** street lighting is faked with additive light pools and wet-road reflection
  streaks. Only the player headlights and a few police lights are real lights. The headlights are a dipped
  beam (`Textures.dippedBeam`: a flat cut-off kicking up to the left, as in India), thrown by spotlights as a
  picture; rough ground catches a skimming light a little more than the books say (`RendererManager.js`), so
  the road shows and a pale wall across it isn't white-hot.
- **Cars:** every real car model's materials are put right as it loads (`src/vehicles/CarMaterials.js`):
  a table says what each part of each car is (paint, glass, lens, chrome, rubber, trim...), its factory
  colour and finish (solid, metallic with flakes, pearl), and the look of each. `tools/dev/carmats.mjs`
  lists what a model's materials cover; run it when a car is added.
- **Reflections:** the street round the player is drawn into a small cube, a face or two a frame
  (`src/renderer/ReflectionProbe.js`), and shows in every car's paint and glass and in Kerala's windows.
  On from Medium up; *Settings → Car reflections* turns it off or up.
- **Trees:** Kerala's tree models are drawn within 16-66 m; past that each is its own picture
  (`src/kerala/TreeImpostors.js`), taken from eight sides as the game loads and lit by the sun of the
  moment: two triangles a tree, out to the haze.
- **Windows:** in Kerala's walls they are set back behind the plaster, with curtains, shutters or a room
  behind the grill (`Materials.js`, `DEEP`): a few shader sums, no geometry.
- **Shading:** screen-space ambient occlusion (`src/renderer/AOPass.js`) darkens
  where things meet: wall bases, under eaves and cars, in drains, between leaves. It is worked out
  from the depth buffer alone (no second scene render) at half resolution and blurred along depth
  edges. On from Medium up; *Settings → Ambient occlusion* turns it off, or on for Low and Very Low
  (which have no post chain: it then gets a short one of its own). Sun shadows have a soft edge and reach 110 m
  on Ultra. Kerala's ground carries blade, clump and patch detail with relief under the sun, and
  compound walls have plaster grain and monsoon streaks.
- **Grass:** small tufts in a square round the player (`src/kerala/GrassField.js`: 12 m and a
  couple of hundred of them on Very Low, 39 m and several thousand on Ultra), one draw call: only on
  ground that grows things, never a road, its verge, water or a building; lit as the ground is,
  leaning with the wind, and shrinking away at the square's edge.
- **Colour:** the picture goes through a film-like tone curve (AgX) with a grade to match, on every
  preset: in the post chain's last passes where there is one, and in the materials' own shaders
  (the renderer's custom tone mapping, `RendererManager.js`) on Low and Very Low, at no extra pass.
- **Sky:** the clouds are a layer 1.4 km up drawn by a shader on a dome at the far plane
  (`Environment._cloudDome`): shapes, broken edges and banks from tiling noise, as much of them as
  the weather has (scattered cumulus on a clear day, a grey lid in the rain), drifting, lit by the sun
  or the moon - bright edges, grey bodies, orange against indigo at dusk - and fading into the haze
  at the horizon. Stars show in the gaps, and come out as the dusk goes.
- **Rooms:** any plain building can be walked into; its rooms are laid out from the building's own number
  (`src/world/Interiors.js`, the shops' fittings `ShopRooms.js`). What things are made of comes from one stack of small
  pictures (`RoomTex.js`), the light is baked into the corners, and whoever is in is one of the crowd.
- **The sea and its shore:** the water mirrors the sky it lies under (`KeralaWorld.waterMaterial`: a few long
  waves worked out in the shader, the ripples on them a picture laid twice). Along the coast each map tile finds
  where its ground comes up through sea level and makes a beach there (`KeralaTile._beachSteps`): sand, the part the
  waves have wetted, and surf running in. `node tools/dev/gfxcheck.mjs --steps beach` draws one.
- **On the WebGPU renderer** the same look is node graphs (`src/renderer/NodeLook.js`: the cloud
  dome, the grass field's material, Kerala's ground, water and tree distances, ambient occlusion; `PostFXGPU.js`: the grade, with AgX as the
  renderer's tone mapping), since the shader text the WebGL materials are extended with never
  reaches it. The sums are the WebGL ones: change one, change the other. Not there yet: the tree
  pictures (the generated plants stand further off), the recessed windows, the road's fine cracks and the
  paint's flakes. *Auto* uses WebGL.

### Multiplayer

Multiplayer is on by default. Everyone who opens the same server address shares the city (up to
8 players; `multiplayer.maxPlayers` in `config.json`). To play alone on a shared server, start
it with `--no-multiplayer`.

- Other players show up with a name tag and on the minimap: in their car or on their bike, or
  walking when they are on foot. Set your name in *Settings → Multiplayer*.
- Their cars are solid, so you can bump and block each other.
- Get out with F and take any car: traffic, a stopped police cruiser, a street rival's car, or a
  car another player left parked. The server hands a parked car to whoever asks first, and its
  owner gets a message.
- Street traffic is shared: players within about 450 m of each other see the same cars (the
  lowest-numbered of them runs it). Police, races and missions are each player's own.
- If the connection drops, the game reconnects by itself (and says so).

Protocol: JSON over `/ws`. Clients send their state at 20 Hz: position, rotation, velocity,
vehicle, paint, on-foot flag, parked cars, a teleport counter for respawns and resets, and the
time of the last snapshot they have had. The server keeps positions to the map and clamps speeds,
passes any jump over 60 m on as a teleport, and broadcasts snapshots at 20 Hz; a player more than
0.8 s behind (a slow link) gets one a second until they catch up, rather than a growing backlog.
Clients interpolate the other players 120 ms behind.

## Regenerating models

```sh
npm install        # installs three.js (dev only)
npm run models     # writes public/assets/models/*.glb
```

## Regenerating sounds

```sh
node tools/sounds/build.mjs   # needs python3 + numpy/scipy: downloads, trims, analyses (sources.json)
```

## Screenshots

These were captured with headless Chromium using software rendering (SwiftShader), so real GPUs will look smoother.

![Pursuit](docs/screenshots/pursuit.png)
![City at night](docs/screenshots/city-night.png)
![Rain](docs/screenshots/rain.png)
![Day](docs/screenshots/day.png)
![Garage](docs/screenshots/garage.png)
