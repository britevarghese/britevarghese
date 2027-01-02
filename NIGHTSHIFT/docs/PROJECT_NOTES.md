# VETTA: Kannur Nights - project notes

One page over everything that was done, where it is and what's still open. The long notes behind it: `docs/FIXLIST.md` (every fault found and how it was fixed: 572 done, 55 open), `desktop/CHANGES.md` (what came in each version),
`docs/places/` (what each picture of the road showed), `tools/dev/README.md` (every test).

## What it is

An open-world crime and driving game in Malayalam on the real roads of Kerala, for the browser and as a Windows app that needs no internet. It began on 7 November 2026 as NIGHTSHIFT; the folder, the saves (`nightshift.`) and `window.NIGHTSHIFT` still have that name.

- **Map:** OpenStreetMap roads, buildings, water and names, heights from SRTM, building heights from Google's Open Buildings 2.5D. Tiles of 2 km, loaded as one drives. In the game x runs to the west and z to the north.
- **Story:** 22 missions, beginning in Peravoor.
- **People:** each with a home, a day, a memory. What they understand and say comes from small trained models inside the game; no outside AI service. 28 voices.
- **Only real buildings** (since 1.28.1): what stands there is on the map or in the pictures. Nothing is made up where the map is empty.

## Where things are

| Folder | What |
|---|---|
| `src/core`, `src/renderer` | the game's loop, settings, both renderers (WebGL2 is the default, WebGPU can be chosen) |
| `src/kerala` | the map: tiles, roads, ground, trees, lanes, villas |
| `src/places` | real places: Peravoor's bazaar, the road to Kelakam (`WayData.js` is its list, `Wayside.js` and `WayMore.js` build it), bus stands, churches, temples, mosques, forts, beaches |
| `src/traffic`, `src/police` | drivers, junctions, buses, accidents, police |
| `src/world`, `src/life` | people on foot, rescue, interiors, shops, weather; each person's day and home |
| `src/rail`, `src/air`, `src/water` | trains and the metro, planes, rivers, sea and boats |
| `src/player`, `src/vehicles`, `src/physics`, `src/offroad` | the player, the cars, how they drive, off the road |
| `src/ai` | the trained models: the ear, the mind, the learner |
| `src/story`, `src/races`, `src/progression` | missions and what's said in them, races, money and levels |
| `src/ui`, `src/audio`, `src/camera` | menus, map and phone; sound; the camera |
| `public/assets` | the map's tiles, models, voices, sounds, music |
| `desktop` | the Windows app; `.github/workflows/vetta-windows.yml` builds it on GitHub and publishes each new version once |
| `tools` | what made the map, models, voices; `tools/dev` are the tests |

## How to run it

- **Play:** the Windows app from the repository's Releases page; its Settings have "Check for updates".
- **From these files:** install Node.js 18 or newer, open the `NIGHTSHIFT` folder, `node server.js` (Windows: `start.bat`), then `http://localhost:3000` in Chrome or Edge.
- **Tests:** `npm install` once, start the server, then for instance `node tools/dev/smoke.mjs --port 3000`.
- **A new Windows version:** change the number in `desktop/package.json` and `desktop/package-lock.json`, write it up in `desktop/CHANGES.md`, push. GitHub builds, installs, plays and publishes it.

## How a real place is built

1. The pictures are looked at with the little map under them: where the person stands, which way they look.
2. What they show goes into `docs/places/`, picture by picture, with its place on the map.
3. Buildings and roads come from OpenStreetMap; the pictures give floors, colours, roofs, walls, plants. Nothing of the pictures themselves is in the game.
4. Private shops and adverts get invented names. Churches, schools, hospitals, police and bus stands keep their own. No real people.
5. The game is looked at from the same spot, beside the picture; whatever stands there too much or is missing is put right.

Built so far: Peravoor; the road from Peravoor over Manathana and Kanichar through Kelakam (9.8 km, 277 view points). Still without pictures: the kilometre before Manathana (1,400 to 2,500 m from the Kottiyoor turn), and everything from Kelakam's red cleared plot on towards Kottiyoor.

## The rules it's made by

- It plays fully offline; no key, no account, no outside service.
- It has to run on a GTX 1650 laptop on Low; each change is measured against the version before.
- Nobody in the game can hurt a child. Respect in temples, mosques, churches and at memorials.
- A version goes out only after its tests were read and the Windows app itself was played.

## Version by version

| Version | Date | What came |
|---|---|---|
| 1.28.1 | 2027-01-02 | Only real buildings; Kelakam's bus stand as it is |
| 1.28.0 | 2027-01-02 | On from Kanichar through Kelakam, built after your 156 pictures; Plants as on the pictures; 107 shop buildings more; Big boards say something now; Tin roofs end where the house ends; St Joseph's Church in Kelakam |
| 1.27.0 | 2027-01-02 | The road from Peravoor over Manathana to Kanichar, built after your 171 pictures; No traffic lights where there are none; Nothing drives off by itself any more; People don't jump any more; Somebody looking on at an accident steps aside; Peravoor's junction |
| 1.26.0 | 2027-01-01 | Peravoor's main street, from the junction to the Kottiyoor turn, built after your 50 pictures; Pressing E to talk no longer opens the pause menu; Getting into an auto or a car; The recovery truck, the fire engine and the ambulance have drivers; An accident no longer locks the town up; Arriving in another town, the ground is there |
| 1.25.0 | 2027-01-01 | Smoother, above all on Low; The town goes on learning; Songs on the radio |
| 1.24.0 | 2026-12-31 | Drivers see people on the road; Knock somebody off their scooter; Babu has a workshop; Everything has its hours; Everybody has a mind of their own on the way; The RTO |
| 1.23.0 | 2026-12-31 | The shops are real; Filled like a Kerala shop; People go shopping; Steps up to the shops; Sit down; Tea stalls by the road and the carts on the beach sell |
| 1.22.0 | 2026-12-31 | Buildings are as high as they are; Payyambalam; Beaches are beaches now; Kannur's bus stands; Kerala's parks; Settings > Graphics > Optimize for this PC |
| 1.21.0 | 2026-12-30 | A new main character; Shirts you buy fit; Cars are whole again; Getting into a car no longer freezes the picture; The people of the off-road game are the people of Kerala now; Dressed as people dress here |
| 1.20.0 | 2026-12-30 | Thalassery's sea front; St. Angelo Fort in Kannur; All 21 lighthouses of Kerala's coast; Mattannur; Temple ponds; On Low, vehicles stand on the road |
| 1.19.0 | 2026-12-30 | Kottiyoor; Kelakam; Iritty; Shops wherever the map has shops; Real water in the hills' wide rivers |
| 1.18.0 | 2026-12-29 | Peravoor as it really is; And not only Peravoor; Petrol pumps; Shops sell what the real shop there sells; Buses keep their word |
| 1.17.0 | 2026-12-29 | Off the road, properly; Ground that gives; Stuck?; Kerala's forests; Jeeps on the phone; The first mission's getaway |
| 1.16.0 | 2026-12-29 | New Malayalam voices; Everybody has a voice of their own |
| 1.15.0 | 2026-12-29 | Smooth on a laptop; It stays smooth; Sharp on every screen; Real cabins; Police as there is of it; Every house of the map |
| 1.14.0 | 2026-12-28 | Kerala's houses as they really look; Cars stand in people's car porches; Light worked out from the air over Kerala; Roads with wear; Dirt on every vehicle; Fixed: the other driver vanished when you hit their car |
| 1.13.0 | 2026-12-27 | Drivers who read the road; Temples, mosques and churches; People go to pray; Stadiums and grounds; Life at the river |
| 1.12.0 | 2026-12-27 | Airports; Flights by the clock; Trained pilots; Fly yourself somewhere |
| 1.11.0 | 2026-12-27 | Trains; They run by the clock,; Stations; Ride one; Level crossings; Kochi Metro |
| 1.10.0 | 2026-12-27 | Buses that go somewhere; Stops with their names; People travel for their own reasons; Ride along; Bus drivers think ahead |
| 1.9.1 | 2026-12-27 | Buses drive, they don't jump; No more judder; The bank job |
| 1.9.0 | 2026-12-27 | Real things in every shop and house; Buy it, or ask for it; Try it on; ...or run; A bag on the phone; More to do at a counter |
| 1.8.1 | 2026-12-27 | Auto drivers hold the handlebar; So does everybody else; You in an auto |
| 1.8.0 | 2026-12-26 | The story starts in Peravoor,; Walk in at real doors; Shops you can look into; Mouths move when people speak,; New menus; Faster on a laptop |
| 1.7.0 | 2026-12-26 | It updates itself; A proper Thar; Real engines; No more black screen; Crashes dent, they don't end the drive; Bikes have no reverse gear |
| 1.6.0 | 2026-12-26 | Everybody has a life; They live it by the clock; They remember you,; Ask them anything about their life; Go into a house; Children, |
| 1.5.1 | 2026-12-26 | Clothes flow; Wheels stay on the car; Wheels no longer go into kerbs; Too high is a wall; Real damage; Indoors you walk round the furniture, |
| 1.5.0 | 2026-12-26 | Running looks like running; Clothes and hair move; On foot you can stand on things; People stand up straight,; Clothes at their full detail |
| 1.4.4 | 2026-12-26 | The headscarf |
| 1.4.3 | 2026-12-26 | Real feet; Women's hair; A smoother headscarf, |
| 1.4.2 | 2026-12-26 | People stand like people; Hands close round what they hold; Shirts and kurtas hang in one piece, |
| 1.4.1 | 2026-12-25 | The bank job works to the end; People with real faces; Getting into a car takes a second,; Cars pull, bounce, lean and dive like the real ones,; A proper fire engine,; More traffic at night, and it keeps moving |
| 1.4.0 | 2026-12-25 | An unfinished build of 1.4.1 that went out too early: it has no subtitles. Use 1.4.1. |
| 1.3.0 | 2026-12-25 | Go indoors; People at home; Movement; Windows with glass and curtains |
| 1.2.0 | 2026-12-25 | A real coast; People look like people from here; You can see your car; On laptops with two graphics chips; Sharp instruments and map |
| 1.1.0 | 2026-12-24 | The radio talks; The police speak in a chase; Faces and voices; Bring your progress from the browser |
| 1.0.0 | 2026-12-24 | The first VETTA for Windows: the whole game, with no internet needed. |

## Still open, the main ones

- **Jams after accidents** at Peravoor's two junctions: vehicles can stand for some minutes. Two tries at it made things no better and were taken out again.
- Now and then somebody on the road is brushed by a vehicle that's creeping past or backing off.
- Somebody helping to push a broken-down vehicle can still jump 1 to 2 m, once or twice in four minutes.
- Houses that trees hide in the pictures stand open to view in a few places between Kanichar and Kelakam.
- The traffic control room is only there with `?control=1`.
- A crash with a motorbike, a car in a stream, two women talking in the rain: faults in the pictures sent on 1 January, not done yet.
- Villages the map knows little of look empty until there are pictures of them.
- The app isn't signed (that needs a paid certificate), so Windows warns the first time.

All of it, with places and numbers: the unticked lines in `docs/FIXLIST.md`.

## Whose work is in it

Map data © OpenStreetMap contributors (ODbL). Heights: SRTM (NASA/USGS). Building heights: Google Research, Open Buildings 2.5D Temporal (CC BY 4.0). Cars, people, sounds, music and voices: each with its author and licence in the `CREDITS.md` beside it
under `public/assets`. Names and shapes of real cars belong to their makers: the game is a fan project and not for sale without their permission.
