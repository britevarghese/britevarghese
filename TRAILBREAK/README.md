# TRAILBREAK: Offroad Legends

**Offroad Legends** (the TRAILBREAK project) is a co-op off-road driving game that runs in the browser. You and up to three friends take old 4x4s into
**the Wilds** ([more](#the-wilds)): four off-road maps joined into one, 57 km of tracks and not a metre of tarmac: the
bogs, fords and drowned forest of **Mudwater**, the logging hills of **Timberfall**, the slickrock, slot canyon and dunes
of **Red Ledges**, and **High Fell**'s moor, scree, frozen tarn and snow. Everyone starts there.

**Black Monsoon** ([more](#ultra-pro-black-monsoon)) is the hardest world, for trucks built for it: the **Ultra Pro** level. Three maps
of hill forest in the rains, none of it ever dry: **the Maw**, a basin of mud with no bottom; **Redback**'s clay gullies
and landslide; and **the Tailings**, a drowned mine.

**Frostline** ([more](#frostline-ice-and-deep-snow)) is ice and snow: a frozen lake to race on and a mountain of powder over it, with winter
tyres, studs and chains to fit. **Sunhammer** ([more](#sunhammer-the-desert)) is desert: dunes, a salt lake, a wadi. **Kaadu**
([more](#kaadu-the-rainforest-and-its-animals)) is rainforest, where elephants, tigers and eight other kinds of animal live by
their own small language model, and cross the track when they decide to.

Six more worlds have a map each and a way of driving of their own. **Norbu La** ([more](#norbu-la-the-high-pass)) is the
Himalaya: one road, one truck wide, to a pass five thousand metres up, with half the air an engine wants. **Cinderback**
([more](#cinderback-the-volcano)) is a live volcano: black ash that runs downhill with you on it, and lava. **Slackwater**
([more](#slackwater-the-tide)) is mangroves and mud, and a sea that comes in over all of it and goes out again while you
drive. **Goliath** ([more](#goliath-the-open-pit)) is a working pit a kilometre wide with haul trucks the size of houses.
**Ngurumo** ([more](#ngurumo-the-plains)) is the savanna: lions, giraffes, herds of gnu and zebra, a river of sand, and
thunderstorms that fill it. **Inchworm Valley** ([more](#inchworm-valley-rock-crawling)) is granite at walking pace: seven
painted lines from a warm-up to the nearly impossible.

The twelfth world, **Coast to Snow**, is a big road-and-trail **Open World**, 12 km across and filled edge to edge like a Forza map, driven from the sea to the snow with no
loading screen on the way (see [The open world](#the-open-world)). Every map the game had is in it, each where it
stands: **Ashwood Valley** (mountain trails, a river with fords, a mud bog, a rock garden, snow on the peaks), the
**Kerala Ghats** (tea estates on misty hills, a waterfall, flooded paddy fields, red laterite tracks through rubber and
coconut, a granite dome) and the **Konkan Coast** (8 km across, the real coast round Kashid beach in Maharashtra from
open elevation and land-cover data: a coast road by the Arabian Sea, ghat roads in hairpins up to a forested tableland,
an airstrip on top), and round them nine areas of new country: Korlai's headland with its fort and lighthouse, the
Borli valley and its lake, the Table Land's mesa, the Chalkewadi wind farm, the Koyna lake under Ashwood's pines,
the Bhimashankar jungle and its quarry, the Konkan Ghat and the Ashwood Pass, and the Deccan's farmland plateau with
the town of Shivapur, its fields, its lake and an expressway. Together you find the survey beacons, race the rallies,
and winch each other out when one of you gets stuck.

On Windows it installs as a game of its own (see [Install on Windows](#install-on-windows)): a window, a Start-menu
and desktop shortcut, and no browser or Node.js needed. It still plays in a browser too: open the server's address in
Chrome, Edge or Firefox.

- **Engine:** three.js (WebGL2). Each map is generated identically on every client from a fixed seed, the trucks are
  real 3D models, the boulders are built from code, and so are the buildings, of photographed wood, stone and iron. The ground wears photo-scanned textures (grass,
  pine-needle forest floor, trail dirt, gravel, rock, mud, sand, snow, river stones; for Kerala red laterite, granite,
  red mud, the leaf litter and the roads; for the coast clean tarmac: 9 MB in all), blended per metre by their height
  maps. The trees are twenty kinds, most of them grown for the game out of scanned leaves and bark (10 MB; see [The trees](#the-trees)): the full model close up, and beyond that pictures of it
  rendered from eight sides when the game starts, each far tree showing the one from the side you see its model from (so
  it doesn't change shape, or lean another way, as its model takes over when you drive up).
  Meadow grass grows in tufts around you, the sky has drifting clouds and stars, and everything is lit by (and the paint
  and water reflect) that sky. Water is as clear or as muddy as it is deep.
- **Physics:** written for off-roading, running at 480 Hz (see [The physics](#the-physics)).
- **Server:** Node.js 18+ with no npm dependencies. Static files, http and https on one port, and WebSocket rooms.

## The screens

Every page is the place you are about to drive: its photograph, taken in the game, and its colour (blue for Frostline, sand
for Sunhammer, green for Kaadu, violet for Black Monsoon, red for Cinderback, pink for Inchworm, and so on), in Barlow and
Barlow Condensed.

- **Home:** the world you picked fills the page, your truck standing in front of it in 3D (drag to turn it) in its build and
  paint. Its name, what kind of ground it is and a word of advice are on the left, with the other worlds small beneath; on
  the right Drive (a room for your friends), the room code, Quick match and Drive alone; along the top Regions, Trucks and
  Garage, your money and your name; under the truck its paint and its driver.
- **Regions:** the thirteen worlds as thirteen pictures. Pick one and under it are what it is like, how many maps, kilometres
  of track and races it has, its hardest grade, what to fit, and a photograph of each of its maps (in Kaadu and Ngurumo, of the
  animals too). The arrow keys go from one to the next, Esc goes back. (`src/ui/Regions.js`; the photographs are taken by
  `tools/regionpics.cjs` from the list in `tools/regionpics.json`, so a map that changes can have its picture taken again.)
- **On the way:** the same photograph with the world's name over it, how far the loading has come, and things worth knowing.
- **Driving:** a compass along the top with the degrees, the survey beacons, your friends (each with how far off,
  held at its edge when they are to the side or behind you) and the next gate on it;
  top right, whether you are online (and your ping), your name and driver level, how many are in the room, and the
  menu. Bottom left, the minimap turns with the truck (the N on its rim shows where north is; tap it for the full
  map); in the open world the land round you is drawn at 1.6 m a pixel, its tracks as wide as they are, its woods
  crown by crown, sharp, not the whole world's 8 m picture blown up, and drawn again a couple of milliseconds a
  frame as you go on. Bottom right, one dial: the revs round the rim (red past the redline), the speed in the middle, the gear
  under it (D and which gear in the automatic), the 2WD / 4WD / 4LO badge beside it, and the range, lockers, gearbox
  and tyre pressure under it, each with the key that works it on a keycap below (L, X, G, P; 4 in the badge; B under
  SWAY OFF, Y under what is broken, to fit the spare). Your **level** comes from all the money you have ever earned (level 2 at $1,000, 3 at
  $4,000, 4 at $9,000...), so spending never takes it down.
- **Paused (Esc):** the whole game stops where it is (your truck, its sound, the camera, the clocks; in an online
  room friends' trucks go on, theirs aren't paused, and they see yours standing still). What to do is down the left
  side; beside it the room and invite link, voice chat, the world and gameplay settings (time of day, weather, shadows, sound, steering assist,
  vibration, graphics, damage, a steering wheel's calibration and paddles). Down the side: Resume ride, the garage, races and
  modes, the map builder, the dealer, back to the station and the controls.
- **Modes & races (N):** a card for each (one without its own picture shows its map's): free roam, the map builder, the party modes, the checkpoint races, the
  events and the deliveries, with a picture of it (taken in the game: `tools/modepics.cjs`), the par times, your best
  and what gold pays; Start lines you up, Go to the start sets the satnav. A picture is named for the map its event
  is on (`src/game/ModePics.js`), so a card in the open world has the picture its event has on that map alone: the
  open world's cards used to ask for pictures under its own name, which none had, and every card there was blank (18
  requests a time the list opened, each answered "not found"). The events only the open world has (the coast's, the
  stretches' between the maps, the world's own races, free roam) had no picture at all: those 28 are taken now, as the
  others were, a truck just past the start banner seen from the front, so all 49 cards have one. The side bar shows one kind at a time, or opens the garage or
  the settings.
- **Garage (U):** the parts in rows, each with what fits and what it changes against the factory part (+31% crawl
  ratio, +23% belly height...); presets; the truck turning in the middle (rotate, zoom, five views, and Photo saves a
  picture of it); under it, a grade for the build off-road (D to S, from clearance, angles, travel, wading, gearing,
  lockers and stability), power, torque and weight, and the key off-road numbers, each against stock.

## Install on Windows

TRAILBREAK for Windows 10 and 11 (64-bit) is the same game in its own window, served on the PC by the game's own
server, so it plays offline and keeps its saves between launches.

1. Open this repository's [latest release](https://github.com/britevarghese/britevarghese/releases/latest) and
   download **TRAILBREAK-Setup-0.1.N.exe** (the only .exe there; each build is a new version).
2. Run it. The installer isn't code-signed, so Windows SmartScreen may say it doesn't recognise it: choose **More
   info**, then **Run anyway**. **It never asks for an administrator:** it installs for you alone, into your own user
   folder, and adds TRAILBREAK to your Start menu and desktop. You can pick another folder of your own; Next stays
   greyed out while the one chosen is Windows' or Program Files, which only an administrator can write to.
3. Start **TRAILBREAK**. It opens maximised on the lobby and goes full screen when you drive (the pause menu's
   **Full screen**, or **F11**, turns that off and on). **Esc** is always the pause menu and leaves full screen alone. In a
   browser, Chrome and Edge do the same (hold Esc to leave full screen); in others Esc leaves it and opens the menu, and
   Resume goes back.

**One file, and all of it is on your PC.** `TRAILBREAK-Setup-…exe` is the only file there is to download. It holds the whole game: every truck, sound and picture, the people's minds, and all
33 maps ready built (`tools/maps.mjs` builds them where the installer is made; some 187 MB on your disk; 925 before 0.1.68). Before 0.1.41 the maps
were the one thing that wasn't: each PC built them for itself the first time, and again after an update that changed them.
Playing needs no internet; it is only for updates and for playing with friends elsewhere. What earlier versions had built
and kept is cleared away.

**Your graphics card:** on a PC with two graphics chips (most gaming laptops) the game runs on the faster one: the
installer tells Windows so for you alone, the same setting as **Settings > System > Display > Graphics > High
performance** (yours is left as it is if you have set one), and the app asks for it again as it starts. The pause menu
names the card the game is drawing with, and says so, with a button to Windows' setting, if it is the slower one or no
card at all (Windows' own software drawing, which is very slow: a missing graphics driver).

**Graphics: Automatic** draws all your card can. Any card made for games goes up to **Ultra**; a strong one starts there, the
others go up once they are seen to have the room (graphics built into the processor go up to High). A strong card (an RTX 3060, an
RX 6700 or an Apple Max chip, and up) that draws Ultra in well under half the time there is for a frame goes on up to **Maximum**
([what it draws](#maximum-graphics)). What a card has left at the top goes into a finer picture, up to four pixels drawn for each on a full HD screen. It
steps down only when the graphics are what is slow: the time the card and the handing over of a frame take is measured, so
another program, or a map coming in, no longer costs you quality, and a laptop's screen that shows 48 a second on its battery
is not taken for a slow PC (`src/game/Quality.js`). Pick a level yourself in the pause menu and it stays there.

**The window:** the game opens over the whole screen, and opens again the way you left it. **F11**, the button in the front
page's corner and *Full screen* in the pause menu put it in a window and back. In a window it has a title bar of its own, in
the game's colours: the app's menu, full screen, and Windows' minimise, maximise and close buttons in the colour of the region
picked (`src/ui/WindowBar.js`). Over the whole screen the same buttons are on the front page, and the pause menu has **Quit
game** (pressed twice). Dragging the mouse over a page marks none of its text and picks up none of its pictures.

**Updates:** the game keeps itself up to date. When it starts, and every hour while it runs, it looks for a newer
release here and downloads it while you play (only what changed, where it can). The home page and the Esc menu show the
version you have, how far a download is, and **Restart and update** once one is there; or it installs when you close the
game. Close the game while one is still downloading and it stays as an icon by the clock until that is finished, then
installs and is gone. The installer shows its progress (about a minute) and asks for nothing. If the internet drops, it
tries again in a minute, then two, five, up to thirty, and says why. **Alt**, then **Help > Check for updates**, looks
straight away, and **Help > Show the update log** has what it did. A copy that an old installer (before 0.1.25) put in
*for everyone who uses this computer* needs an administrator's Yes from Windows each time; running the newest installer
once by hand puts the game in for you alone, and offers to take that copy off. The first release (0.1.0, build 1) came
before updates: install the newest over it once by hand.

**If the graphics card is reset** under the game (its driver updated, crashed or timed out), the game loads again and starts
one graphics level lower for ten minutes; a page that crashed comes back by itself, once a minute. The app keeps what
happened, and when, in **Help > Show the graphics log**. Chromium's own watchdog, which ends a graphics process that is only
busy, is off (`disable-gpu-watchdog`): Windows resets a card that is really hung.

**Playing with friends on the same Wi-Fi or LAN:** press **Drive** for a room, then Esc, and under *Room & invite*
turn on **Friends on this Wi-Fi can join**. The invite link then carries this PC's network address
(`https://192.168.x.x:47610/?room=K7QMP&map=world`: that of the Wi-Fi or the cable, not a virtual machine's or a VPN's; there is no
link before that, as nobody else could open it) and the game carries on where it was (the room reconnects in a
moment). The first time, Windows asks whether TRAILBREAK may use the network: allow it on private networks. Friends
open the link in their own TRAILBREAK (**Join a friend's game**, under the lobby's buttons), where they drive their own
trucks, builds and career on your game (their game plays on your PC's server; it checks one answers first), or in a
browser, where the certificate warning is this PC's own certificate (*Advanced > Proceed*). The app hosts again the
next time it starts, until you turn it off. **Join a friend's game** also takes an online server's address, such as
your [Render](#host-it-online-render) one.

Press **Alt**, or the button at the left of the title bar, for the app's menu (it has no letter shortcuts, so Ctrl+W, a downshift while you hold W, never closes
the window):

- **Game:** Play on this PC, Full screen, Reload the game, Quit (and Restart and update, when one has downloaded).
- **Multiplayer:** Host a game on this network and Join a game (the same as in the game), and Back to my own game
  after joining someone else's.
- **Help:** this README, the credits and licences of the trucks, sounds and textures, Check for updates, and the update log.

The game is served at `http://127.0.0.1:47610`, or the next free port above it if another program has that one. Your
career, trucks, own maps and settings are kept with the app, apart from the browser version's, and come with you into a friend's
game you join from the app. They are in a file as well (`%APPDATA%\TRAILBREAK\saves.json`, the one before it beside it as
`saves.json.old`), so a start on another port has them too (`src/core/Saves.js`).
Uninstall from **Settings > Apps** (your saves stay unless you delete `%APPDATA%\TRAILBREAK`).

**How the installer is built:** `desktop/` is the app ([Electron](https://www.electronjs.org/) running `server.js` in
a utility process) and its installer ([electron-builder](https://www.electron.build/), NSIS). The [TRAILBREAK for
Windows](../.github/workflows/trailbreak-windows.yml) workflow runs the game's tests, builds the maps, builds the installer with them on a
Windows runner, has a new user of that PC who is no administrator install it and take it off again, and publishes it as a new release whenever the game or the app changes on the development branch
(`claude/sweet-volta-hxo6tl`): version 0.1.*N* for the workflow's run *N*, with the `latest.yml` and installer
blockmap that [electron-updater](https://www.electron.build/auto-update) in the installed games reads (from this
repository's latest release: `build.publish` in `desktop/package.json`). Before publishing, it installs the new build
on the Windows runner (checking the game files and both shortcuts), starts it and drives it
([desktop/test/smoke.cjs](desktop/test/smoke.cjs): the game from its own server, the menu, the updater reading the
latest release; then, with Windows' firewall letting nothing of the game's out, the lobby, a drive, the maps read from the
disk and not one built, nothing asked of the internet), then uninstalls it; a build that fails any of that is not published, so
the installed games never update to it. The lobby and driving pictures are kept with the run. Once it's published, a
copy of the release before it is installed on a Windows runner and left to update itself
([desktop/test/update.cjs](desktop/test/update.cjs)): it must find the new release, download it, say so in the lobby,
install it when the game is closed, and start as the new version. A second, quick workflow
([TRAILBREAK updater check](../.github/workflows/trailbreak-updater.yml)) does the same with a small build of the app
whenever `desktop/` changes, however a player may go about it: Restart and update, closed with one ready, and closed in the
middle of a download ([desktop/test/selfupdate.cjs](desktop/test/selfupdate.cjs)). To build it yourself on
Windows, with Node.js 18+:

```
cd TRAILBREAK\desktop
npm ci
npm start        (the app, from these files)
npm run dist     (dist\TRAILBREAK-Setup-0.1.0.exe)
```

## Quick start

| Platform | How |
|---|---|
| Windows | Install Node.js 18+ and double-click `start.bat` |
| Linux / macOS | `./start.sh` or `node server.js` |

The server prints every address players can use (`http://localhost:3000` on this PC, `http://192.168.x.x:3000` on
the LAN). Open it, enter a name, pick a map, a truck and a paint colour, set it up in the **Garage** if you like,
and press **Drive**.

- **Playing together:** leave the room code empty to start a new room on the map you picked. Press Esc in the game
  for the invite link (`http://host:3000/?room=K7QMP&map=kerala`) and send it to your friends: whoever joins a room
  drives its map. Rooms hold 4 drivers (`multiplayer.maxPlayers` in
  `config.json`). A link keeps working after a server restart: the room is created again by whoever arrives first.
- **Quick match:** **Quick match: play online** puts you in a public room with other players looking for a game on
  the map you picked (the fullest one with a seat free), or opens one that the next to look will join. Rooms started
  with a code stay private: only their link gets in. (Not in the Windows app on your own PC's game: nobody else looks for one there.)
- **A connection that drops** keeps your seat for a minute: the game is back in it by itself, with the room's weather and map as they
  are and your truck's damage, and a race you were in goes on. The others drive through your truck meanwhile. Somebody who is paused, parked
  or gone for long in the middle of a race is put out of it, so that nobody waits on them (`server/rooms.js`).
- **Alone:** **Drive alone (offline)** needs no connection after the page has loaded. Your beacon progress on each
  map is kept in the browser.
- **Steering wheel or gamepad on another PC:** browsers only give controllers to secure pages, so open
  `https://host:3000` instead (the same port). The certificate is self-made, so the first time choose
  *Advanced > Proceed*.

Options: `node server.js --port 8080`, `--no-https`, `--no-multiplayer`, or edit `config.json`.

## Host it online (Render)

To play with friends anywhere, put the server on [Render](https://render.com) (free plan):

1. On <https://dashboard.render.com>: **New > Blueprint**, and **Connect** this repository (the first time, let Render
   see it on GitHub).
2. Branch: `claude/sweet-volta-hxo6tl`. **Blueprint Path:** `TRAILBREAK/render.yaml`. Then **Deploy Blueprint**.
3. When the `trailbreak` service shows **Live** (a minute or two), open its address,
   `https://trailbreak-xxxx.onrender.com`, press **Drive**, then Esc for the invite link and send it to your friends.

New commits on that branch deploy by themselves. Rooms hold 4 drivers (`multiplayer.maxPlayers` in `config.json`).
A free service sleeps after 15 minutes with nobody connected; the first visit after that takes about a minute to wake
it. While anyone is driving it stays awake. Render restarts the service now and then (and with each new commit):
everyone's game reconnects by itself, back into the same room by its code within a few seconds, each truck where it was
(the beacons found in that room start again on the server; each game keeps its own).

Without the Blueprint: **New > Web Service** with this repository, branch `claude/sweet-volta-hxo6tl`, root directory
`TRAILBREAK`, runtime Node, build command `node --version`, start command `node server.js`, instance type Free.

## Controls

| Action | Keyboard | Gamepad |
|---|---|---|
| Throttle / brake (hold brake when stopped to reverse) | W / S | RT / LT |
| Steer | A / D | Left stick |
| Handbrake: rolling, it locks the rear wheels for a handbrake turn or a drift (see below); slower than a walk it holds the truck on any slope it can grip, the clutch held down so the throttle revs the engine and letting go launches | Space | A |
| Transfer case HIGH / LOW (nearly stopped) | L | D-pad up |
| 2WD / 4WD | 4 | D-pad left |
| Diff lockers (if fitted): open, rear, front + rear | X | D-pad down |
| Tyre pressure: air down (stopped) / back up | P | |
| Horn (animals hear it too) | O | |
| Garage (parts are fitted at the station; at the garage it first mends any damage) | U | |
| Disconnect the front anti-roll bar | B | |
| Gearbox AUTO / MANUAL (manual: Shift up, Ctrl down; a steering wheel's paddles and H-shifter, below) | G | |
| Winch: hook the nearest tree or friend ahead (with neither in reach, bury the spare wheel as an anchor) / unhook | F | X |
| Winch in / pay out (hold) | E / Q | RB / LB |
| Recover: back on the wheels, or back to dry ground when stuck | R | B |
| Call your friends for a tow (they see where you are) | T | |
| Fit the spare in place of a flat tyre (stopped) | Y | |
| Recovery boards: stuck in mud or sand, dig out and lay them under the wheels in deepest; again to pick them up | K | |
| Events: start one at its start line (with friends: open a race, or join one); twice to give up | J | Right stick press |
| Back to the ranger station (broken down: the tow truck takes it into the workshop) | Backspace | |
| Camera: chase, far, front (the truck from ahead of it), side, bonnet, driver's seat, side mirror, wheel (along the front tyre and its suspension), bumper (drag to look around) | C | Y, right stick |
| Look back, while held, from any view: past the truck from in front of it, or from its tail when you sit in it | Z, middle mouse button | left stick pressed in |
| Headlights | H | D-pad right |
| Map (zoom, pan, set a route, fast travel; or tap the minimap) | M | View |
| Chat: the room's messages, quick phrases (or the chat button) | Enter | |
| Voice chat: join it, then mute and unmute your mic (push-to-talk: hold it) | V | the mic button |
| Modes & races: party modes, checkpoint races, events | N | |
| Pause, invite link, settings | Esc | Start |
| Controls | F1 | |
| Logbook: today's challenges, records, speed cameras, badges ([more](#skills-speed-cameras-and-the-logbook)) | I | |
| Photo mode: the game stands still and the camera is yours ([more](#photo-mode-the-replay-and-the-ghost)) | F2 | |
| Replay: the last two minutes from the cameras beside the track | F4 | |
| Frame rate (how the game is running on this machine: frames a second, the longest wait for a frame and the late ones in the last ten seconds, the graphics level, what a frame draws, the maps still loading); also in the pause menu, and kept | F3 | |

### Photo mode, the replay and the ghost

**Photo mode** (F2, or the pause menu; `src/ui/PhotoMode.js`): the game stops where it is and the camera is yours. W S A D fly it, E and Q raise and
lower it, Shift hurries, a drag turns it, the wheel zooms, H hides the panel, Enter takes the picture. On the panel: seven looks, the blur behind the
car, how far off it is sharp (your car, or whatever you click), tilt, the hour of the day, headlights, light, contrast, colour, and five shapes (the
screen, cinema, square, portrait, phone). The picture has nothing of the game's on it, is as sharp as your screen whatever the graphics level, and goes
into Pictures > TRAILBREAK in the Windows app, into the downloads in a browser.

The blur is a real lens's: the same moment drawn from up to 96 points of its opening, all turned to agree at the distance it is set to, and added up as
light (`src/core/FreeCam.js`, `src/render/Darkroom.js`). So it is the same on Low as on Ultra and needs no more of the graphics card than the game
does, only a second or two of holding still; the bar under the button shows how far it has come.

**The replay** (F4, the pause menu, or after a race; `src/ui/Replay.js`): the last two minutes again, from cameras set out beside the way as television
would (`src/game/Director.js`: on the bank of a bend, low by the wheels, a long lens from far off, over the trees, going on ahead; each tried first for
whether it sees the car past the ground and the trunks), or from the car's own. Space stops it, the arrows go five seconds back or on, 1 2 3 are a
quarter, half and full speed, C the next camera, F2 photographs the moment, and Save video plays from there into a file (Videos > TRAILBREAK). Friends'
trucks, the people's, the police and the traffic are in it (`src/game/Recorder.js`: where everyone was, thirty times a second, in one ring of numbers
made once); the animals and the people on foot stand as they are now.

**The ghost** (`src/game/Ghost.js`, `src/render/GhostView.js`): in a race alone your quickest run so far goes along as a car of glass, the one it was
driven in, and each checkpoint says how far ahead of it or behind you are. A run is kept in some 160 characters a second, the sixty latest races of them.
Off in the pause menu (Ghost in races).

**The map** (M, the MAP button, or a tap on the minimap) works like Forza's: drag to move about, the wheel, a pinch
or + and - to zoom, the buttons to centre on your truck and to show or hide the events, beacons, places, trail names
and friends. Tap anything on it, or any spot on the ground, for what it is and **Set route**: the satnav plots the
quickest way there by road and trail (src/game/Route.js), straight across country where that is quicker, and shows it
on the map, on the minimap, on the compass and as a line of chevrons on the ground ahead; it plots it again when you
leave it, and a route to a friend follows them. **Fast travel** takes you to a station, the garage, an event's
start line, a beacon you have found, a friend, a deep bog, the river rocks or a rocky hill's tor (not in the middle of
a run). The **Fast travel** button on the map (or T with the map open) lists your friends, each with how far off, then
the deep mud and river rocks, then the rocky hills (the nearest five tors on the maps that are in), then your truck's
home and every map's base, nearest first: Travel jumps
there, Route sets the satnav, and a tap on the name shows it on the map. The coast round Kashid, where you start, is
mostly roads; the first time a map with rocky hills comes in you're told how to get to them. Somewhere whose map
isn't in yet (a friend who started at a far-off home) has that map built before any other, and you are taken there
the moment it is in. While the map is
open your truck stands on its handbrake.

**Friends' trucks** are drawn smoothly however their states reach you: each state is held at the time its driver's
game took it (not when the server passed it on), a state the server sends again is held once, each friend is drawn as
far behind as their states take to come (between 80 ms and 0.6 s, by how late theirs arrive), and a late state's
correction is eased in over a few frames instead of seen as a jump. When a friend first shows up far off (they may have
started at another home), you are told how far and on which map, and how to fast travel to them.

**Handbrake turns and drifts.** Rolling, Space is the rear wheels' brake alone, as a pulled lever is: steer, pull
it, and the rear wheels lock and the tail steps out while the fronts roll on and steer; let go and catch it with the
throttle and the opposite lock (on the keys the steering helps you catch it). It used to put on every brake, so the
truck mostly stopped: from 50 km/h on dirt a Thar was down to 14 km/h before its tail came out, and in 4WD it hardly
turned at all (13 degrees of slide), the transfer case locking the fronts to the locked rears. Now it comes out of the
handbrake at about 39 km/h with the tail 22 degrees out, in 2WD or 4WD. While the handbrake is pulled at speed, and
until the slide is over, the front axle's drive is let go of the rear's, as a rally car's hydraulic handbrake opens
its centre coupling. A part-time truck's transfer case can't do that; the game allows it, or the handbrake would lock
all four wheels in 4WD. The gearbox holds its gear while the rear wheels are locked, and the stability control stays
out of the way until you let go. Slower than a walk, Space is every brake and holds the truck where it is.

**The pages by keys or gamepad.** On any page over the game (the pause menu, the garage, the dealer, Modes & races, Controls) Tab, the
arrows, the cross or the stick go from one thing to the next, Enter, Space or A press it, Esc or B go back; the driving keys do nothing
there, and the truck waits on its brake. On a phone the Controls page lists the buttons on the screen instead of the keys.

**Chat** (in a room): Enter, or the chat button beside the mic, opens the room chat: everything said since you
joined, a line to type in (Enter sends, Esc closes) and quick phrases to send with a tap (Follow me, Need a tow!,
Race?, GG...). While it is closed the latest lines float up beside the minimap, the button counts what you haven't
read, and what a friend says shows in a bubble over their truck for a few seconds.

**Voice chat** (in a room): press V, or the mic button under the players list, to join it; the browser asks for the
microphone once (joined by itself, because you were in it last time, your microphone starts muted). Then V mutes and unmutes you, or, with push-to-talk picked in the pause menu, you talk while you hold V
(or the button). The pause menu's Voice chat panel has the rest: open mic or push-to-talk, mute your mic, mute
everyone, the voices' volume, and for each player a mute and a volume, with how they are connected. The players list
shows a mic beside everyone in the voice chat, green while they talk. Each pair of players links directly (WebRTC,
through Google's public STUN servers), so a friend can see your internet address, as in any peer-to-peer voice chat;
where two networks can't link directly, the audio goes through the game server instead (16 kHz, 64 kbit/s, only while
talking). Talking needs the https:// address (or localhost); without a microphone you can still listen. Voices stay on
while the game is paused or in another tab: mute everyone to silence them.

Every truck and car sounds like its own kind of engine: real recordings, cut into single firings, played back at the
rate the game's engine fires (src/audio/engine-worklet.js, an AudioWorklet). The note is where the tachometer says: a firing
for every cylinder every two turns of the crank, so a V8 at 650 rpm idles at 43 Hz. The exhaust and the block keep
their real resonances at any revs, because each firing plays as recorded, only spaced to the new revs. The firings
come in runs, in their recorded order, from where the recording's revs were nearest the game's (the game's idle plays
the recording's idle). On throttle and off it draws on firings recorded pulling and slowing, and from holds at steady
revs. A run gives way to another when it drifts from the revs, lined up on the waveform, never to a firing just
played (a few firings going round and round is what made the old sound buzz). Where the game's revs hold and the
recording's climb (a pull on a dyno), the run sways: on past the game's revs, then back through the firings it has
just played, turning at a different point each time, instead of jumping back over and over. A V10's two banks of five fire in
turn and its sound repeats every pair of firings, so its bank is cut in pairs and played at their rate. The banks
(public/assets/audio/engines/*.grains.*, built by `tools/sounds/build_grains.py` from `tools/sounds/sources.json`):

| Bank | Recording | Trucks |
| --- | --- | --- |
| `ls` | a Corvette C5's own V8 from its idle through full pulls to 5,900 rpm; above, a supercharged GM V8 on a dyno to 7,750 | Corvette Stingray |
| `v8` | Chevrolet Caprice V8 (idle and holds), a Dodge Ram 1500 5.7 V8 pulling on the road, the Corvette's V8 above 1,500 rpm | K20 Suburban, the V8 swaps |
| `v8m` | a cammed V8 at idle, the Ram's 5.7 HEMI, the Corvette's V8 above 1,500 rpm | Ram Power Wagon's 6.4 HEMI, tuned V8s, the Wrangler's 392 HEMI |
| `v8s` | a Land Rover 5.0 V8 at idle (smooth, not a cammed one's lope), the Ram's HEMI, the Corvette's V8 above 1,500 rpm | the G 63 (and its V12), the Land Cruiser, the AMG GT, the Defender's OCTA V8, the M4 CSL's S63 swap |
| `fv8` | a Ferrari 360's flat-plane V8, idle to 4,900 rpm; above, the GM V8 on the dyno | McLaren Senna, the Corvette Z06's flat-plane V8 |
| `v10h` | a Lamborghini Huracán EVO itself, started, idling and driven off, to 2,400 rpm; an Audi R8's (the same V10) from there to 4,100; above, the dyno's V8, cut at every second firing | Lamborghini Huracán |
| `v10` | Audi R8 V10, cut in pairs of firings; above 4,100 rpm the dyno's V8 | Audi R8 |
| `m3` | a BMW M3's straight six driven hard on an airstrip: idle, pulls through the gears to 7,700 rpm, the overrun; above, a Supra's six on a dyno to 8,250 | BMW M4 CSL, Toyota Supra, Skyline GT-R (R34) |
| `i6` | Jaguar E-type 4.2 straight six, an Acura V6, the Supra's six above 3,650 rpm | the old petrol sixes |
| `v6` | Acura 3.2 V6, a mic at the exhaust while driving; above 3,650 rpm the Supra's six | Wrangler, the Pajero's V6, the Prado, the NSX |
| `v6t` | a Mercedes-AMG C 43's twin-turbo V6 at the exhaust, idle to 3,750 rpm; above, the Acura and the Supra | Bronco, the GT-R (R35) |
| `box4` | a Subaru Impreza WRX's flat four at the exhaust, cut in pairs of firings to keep its unequal pipes' burble; above 3,900 rpm a Mazda MX-5's four | Subaru Impreza STi |
| `i4s` | a Mazda MX-5's twin-cam four with a free exhaust, revved to 6,900 rpm; a Suzuki Jimny's idle, a Rover 216 | BMW M3 (E30), Mazda RX-7 |
| `lada` | a Lada Niva's own 1.7; above 1,800 rpm a Rover 216 GSi | Lada Niva, UAZ Hunter |
| `flat4` | a 1965 Jeep CJ-5's Hurricane four (the Go Devil with overhead inlet valves); above 1,950 rpm the Rover | Willys MB |
| `i4` | Suzuki Jimny four at idle, a Rover 216 GSi four revving to 6,900 rpm | the Niva's and the jeep's swaps, the Thar's and the Roxx's petrols |
| `d4c` | a Mercedes-Benz Sprinter's 2.0 common-rail diesel at its bonnet and its exhaust, to 2,700 rpm; above, a Peugeot 1.5 BlueHDi to its pump's 3,900 rpm cut | Thar and Thar Roxx, Ranger Raptor, the Prado's diesel |
| `d4` | Toyota Hilux turbo-diesel four, a VW TDI revving, the Peugeot | Pajero, the UAZ's diesel |
| `d6` | Ram 5.9 Cummins turbo-diesel six (the top of the revs from the TDI) | Unimog, the Power Wagon's Cummins swap |
| `d6m` | a modern common-rail diesel at idle (a Skoda TDI); the revs from a six, the Acura V6 on the road, filtered to the diesel's tone, and the Supra's six | Defender 110 (its D350 straight six) |
| `d8` | Ford F-350 turbo-diesel V8 (the top of the revs from the TDI) | Hummer H1, the Land Cruiser's diesel |
| `f6` | a Porsche 911 flat-six at idle and revving, the Jaguar six and the Acura V6 filling the revs, the Supra's six above 3,650 rpm | Porsche 911 Turbo (930) |

**A note, not a hiss.** Many of these were recorded on the road, in the wind. Three things keep that out of the engine: the cuts between firings
are locked to the engine's own note (`locked` in `tools/sounds/track.py`: pinned to each pulse's peak they jittered, and played back the note
came out as a hiss); each moment is averaged with the same moment of the engine's cycles before and after it (`cleaned`), so what every
cylinder does stays and what only happened to be there goes; and what is left is held back at idle, but for a diesel's clatter. At its
redline the K20's V8 stood 7 dB under its own hiss, and now stands 3 over it; the Huracán's at 5,500 rpm went from 12 under to 2. A recording of sharp
pulses also used to play up to 13 dB quieter than a smooth one (the Thar beside the Prado): every engine now starts at the same level, and its size is
added to that. (`test/engine.test.mjs` holds every car's engine to it.)

Still short: the Hummer H1's diesel (its recordings reach 2,300 rpm of its 3,300) and the Power Wagon's Cummins swap
(2,900 of 3,200): above those the top firings play faster than recorded. No free recording of a big diesel revving higher, of a
Skyline's or a Supra's own engine on the road, or of a rotary has turned up yet.

**The Defender's six.** Its D350 is a 3.0 straight-six diesel, but its bank used to rev on a VW 1.9 TDI four (a phone
recording, and only to 2,900 of its 4,500 rpm): a four's buzz and clatter, like the old Defender's 2.2, not the new
one's six. No free recording of a six-cylinder diesel revving has turned up (two Dodge Cummins revs on Freesound are
too noisy to cut into firings), so its revs now come from sixes: the Acura V6 recorded at the exhaust while driving
(even firing, six firings in two turns, as a straight six fires) to 3,200 rpm, and the Supra's straight six from
3,650 to 5,000. They are filtered to the tone of the diesel's idle, which is still the Skoda TDI's soft ticking, and
the turbo is a diesel's (a lower whistle that spools up more slowly), not a twin-turbo petrol's. The filtering
(`match_donor` in the builder) had never actually run: it measured each firing over a 4,096-sample window, longer
than the 800 samples around a firing it was given, so every span was skipped. It now measures each firing over 512
samples and smooths over an octave (the recordings' resonances, not where the firing harmonics fall), at most 9 dB
either way.

Where a recording has few firings at some revs (a quick sweep through them, or none at all: the Thar's diesel has
nothing between about 2,850 and 3,650 rpm, where it cruises at highway speed), the player holds to the revs nearest on
one side that it has plenty of, playing their firings at the game's rate, and goes over to the other side only when that
is clearly nearer; and a run of firings plays on while it is within 4% of the game's revs (or, in a gap, about as near
as anything is). Picking the nearest firings either side, it swung from below the gap to above it and back several
times a second: in the Thar off the throttle at 3,400 rpm (lifting off at highway speed) it changed to another stretch
of the recording 39 times a second, 9.7 of them jumps of more than 8% in the recorded revs, and the loudness fluttered
by 11% at 3 to 15 Hz; now 13 a second, 1 such jump, 3.4%. Over every engine's bank at a third and three-quarters of the
way to its redline, on and off the throttle, the flutter averages 3.4% (it was 3.6%) and is at most 7.5% (10.4%).

**Lifting off.** The gearbox keeps its gear when you lift off, as a driver coasting does: the engine holds the truck
back and its revs fall with the road speed, and the sound goes over to the overrun. It used to shift up the moment the
throttle closed (its shift point falling to 1,750 rpm): in the Thar at 122 km/h it went from 4th to 6th within a
second and a half, and with the clutch out between gears the revs fell to 1,730 and were snatched back up to 2,770,
twice (a swoop down and up each time, nothing like a real car lifting). Now it stays in 4th, the revs falling evenly from
3,520 to 2,280 over 8 s as the truck slows from 122 to 83 km/h. Off the throttle it still shifts up near the redline
(rolling faster downhill).

**Changing gear.** A manual box's clutch goes out for about a third of a second as the gear changes (a quick driver's
hand), and the throttle brings the revs to the next gear's speed whatever the pedal, as a driver lifts off changing up
(or blips them up changing down); then the clutch bites, the throttle fed back in as it does. Held flat through the
gap, the engine used to race up to the limiter and bounce off it for half a second at every change up, the throttle
cut and given back each frame, and came down only as the clutch bit (the Thar floored from rest went to 4,400 rpm
over a 4,200 redline at each shift; now it never passes 4,050, and 0.5 s after a change is 1,400 rpm down). A gear
put in standing with the throttle already down (from reverse to forward and back) holds the revs where the truck pulls
away from until it bites. Climbing a 15 degree sand dune flat out in a Chevrolet K20 at 8 psi, the shorter gap gets it
70 m up in 15 s (57 before; 34 at 30 psi), where a longer one cost so much speed between gears that it came into 3rd too
slow to pull it and changed back down, over and over. (`test/shifts.test.mjs`.)

**Opening the throttle.** The engine is heard pulling the moment the throttle opens: the sound's load follows the
pedal in under a tenth of a second (a little slower letting go), where it used to lag a fifth of a second behind it
while the revs answered at once, so a stab of throttle sounded like coasting until the revs had climbed, and went on
pulling after a lift. Pulling hard is twice as loud as the overrun at the same revs (it was 1.4 times) and brighter,
the intake and exhaust roaring: in the Thar, tapping the throttle at a crawl now swings the level 8 dB, where it swung
3 to 4. The revs the note follows are smoothed a little: wheels hopping over ruts and rocks shook them by about 26
cents a dozen times a second, a flutter in the note no flywheel lets through. (`test/engine.test.mjs` runs the
worklet offline on real banks: its note is where the revs say, and a stab of throttle doesn't click.)

A big engine is louder than a small one and has more of its low end (a shelf under 140 Hz): the Power Wagon's 6.4
HEMI most of all, deep and loud, then the 392 swap, the old big-blocks and the big diesels' rumble.

On top: the starter (a motor chopped by the compression strokes, slower and heavier on a diesel; the engine turning
over on it), the turbo on turbo engines (its whistle spools up with boost and winds down after a lift), and the gearbox
and transfer case whining under load, louder in low range and in reverse. Each gear change clunks as the gear goes in;
pulling hard, an upshift cuts the engine for a moment and the exhaust cracks (a pop or two over a low boom, with a
flash of flame and a puff of smoke at the tailpipe; a diesel only chuffs), and lifting off from high revs the exhaust
crackles and pops for a moment. Without AudioWorklet the engine falls back to recorded loops crossfaded by rpm and
throttle.

A petrol engine's turbo let off in the middle of a pull blows its boost off with a sneeze of air.

**Inside and out.** From the driver's seat what is outside comes through the glass and the doors: the engine's and the tyres' highs stay out and
its low end drums in the cabin (smash the windows and most of it comes in). From outside, the open air gives a little of it back.

**Strikes, crashes and scrapes** (`src/audio/Contacts.js`) are recordings too, where they were one burst of filtered noise for everything: an empty car
body struck by hand, bonnets slammed, a film's car crash, a school bus crushed by a fork-lift truck, metal on rock, windows broken, plastic
snapped, knocks inside an old car's body, metal dragged over concrete, sheet steel dragged and rubbed, branches, a log thrown down, a big tree
coming down (`tools/sounds/hits.json`, built by `tools/sounds/build_hits.py`). The physics says what touched what, how fast it came together,
how hard it presses and how fast it slides (`Touch` in `src/physics/Vehicle.js`), and the sound follows it:

- A rock under the floor clanks and thuds; a wing against a trunk dents, and the faster the more it crunches, with the bark's snap in it; two
  cars meet in metal; earth only thumps, mud hardly that. From a touch to a crash it is not one sound louder but more of them.
- Scraping goes on as long as the body rubs: harder is louder, faster higher and brighter; stone, sheet metal, steel on steel and gravel each their
  own, on the side it is on.
- The springs reaching their stops knock through the body, loudest from inside. A windscreen cracks, windows shatter, a lamp goes.
- A hard blow drowns the engine for a moment. A truck jolting on a ledge isn't a drum roll: a strike lost under the one before it isn't played.

The Hummer EV and the Cybertruck have no engine to hear: their drive units whine (three orders of the motor speed, each a narrow band of
noise round its pitch, so they sing and breathe like a real gearbox), the inverters hiss pulling hard and whistle at
walking pace, a deep two-note drone through the speakers (the Hummer's) rises with the speed and swells with the
power, and at walking pace they play a pedestrian warning.

Under the tyres: a rolling roar that rises with the speed, a crunch on gravel and dirt, the hum of a mud-terrain's
lugs on tarmac and rock, and in mud the tread sucking out of it every few lugs, a squelch falling in pitch, lower and
louder the deeper the tyre is in, over the slosh of the mud round it, and clods slapping the wheel arches off a
spinning tyre; on gravel, stones flicked up against the underbody now and then (each a short burst of noise through
a swept filter, at random: the mud used to be one low rumble wobbling nine times a second). Over washboard, rocks and
roots the body drums low and loose things in it rattle, as hard as the suspension is working (louder from the
driver's seat).

The sound goes off while the game is paused, in the garage, the dealer and the events list, and whenever the game's
tab is hidden (another tab, or the browser minimised); it comes back when you drive on.

While you drive, the HUD shows the transfer case range, 2WD or 4WD (RWD or AWD on a sports car, AWD LOCK on the G 63
with its centre diff locked), the lockers (or LSD), the gearbox (AUTO or STICK,
with M when you shift yourself) and the tyre pressure. ENGINE OFF / FLOODED appears when water has got into the intake
(press the throttle to start it again). The coolant temperature shows once the radiator leaks, and what is broken
(FLAT FL, AXLE R, STEERING, SPRING, ENGINE 60%) shows beside it: see [Damage](#damage).

**A steering wheel's shifters:** its paddles change gear (pulling one puts an automatic box in manual, as a
paddle-shift automatic would; G goes back to automatic), and an H-pattern shifter puts the box in the gear its stick is
in (out of every gate: neutral; reverse only stopped). The paddles are found by the wheel's make: a Logitech (G29, G920,
G923) has the right paddle on button 5 and the left on 6, and its shifter's gates on 13 to 19; a Thrustmaster has its
paddles on 1 and 2; a wheel the browser reads as an Xbox pad has them on the bumpers. Any other, or paddles you would
rather have elsewhere: the pause menu shows the wheel and its **Gear up** and **Gear down** buttons; click one and pull
the paddle. On a wheel the paddles and the shifter do nothing else (the winch stays on E and Q).

**Calibrating a steering wheel:** many wheels pass themselves off as an Xbox pad, and the browser can't tell them from
one: such a wheel steered like a thumbstick (a dead zone, a curve, and the assist below), so a quarter turn of a 900°
wheel barely moved the car's wheels. In the pause menu, **Calibrate steering** and turn the wheel all the way left and
right, then let it back to the centre: from then on it is a wheel, and its whole turn is the car's whole lock, in
proportion (half the turn, half the lock). The game finds the axis that moved, and keeps the calibration for that
controller. It works for a wheel the game does know too, to set how far you turn it (a 900° wheel turned 270°).

**The steering wheel in the cab turns as far as yours does:** with a steering wheel, the one you see (and the driver's
hands on it) follows yours, not a car's ratio (a car's turns about 14 times the front wheels' angle, one and a quarter
turns each way to full lock, where a 270° wheel turns 135°). Set how far your wheel turns lock to lock in the pause
menu (**Rotation**: 180° to 1080°; a Logitech, Thrustmaster or Fanatec wheel starts at 900°, any other at 270°).

Steering wheels are detected by name (or calibrated): their whole travel is the whole lock. A thumbstick steers on a
curve (a third of the way over is a ninth of the lock), so a small push is a small turn. With the steering assist on
(the default) every control gets it, keys, sticks and steering wheels alike, a wheel following your hands three times
as fast as the keys (so a nudge of the wheel at 90 km/h is a gentle turn, not the spin it was without it): full lock
at walking pace, gentler at speed (the wheels ease round more slowly the faster you go, and the truck's swing
into a turn is damped, so it settles into the turn instead of lurching and wobbling). At speed it turns the wheels as
far as the front tyres grip on that ground (on a road, about 0.65 g of cornering on off-road tyres, as the real trucks
manage), but no further, so the nose doesn't plough on wide, and no further than a tall truck can take: it asks well
short of the pull that would lift the inside wheels, and stops turning in once the weight has gone over onto the
outside ones, so the Unimog and the Willys stay on their wheels with the steering snapped to full lock at 80 km/h.
From 100 km/h on a key asks for a bend of the car's way, not only a swing of its nose: the nose leads while the tyres
still take up the load, and comes back as early when the key is let go, so a sports car at 250 km/h is round in a bend
in under a second and straight again in about one (it took a second and a half, and two). Its wings count: a McLaren
Senna, 800 kg heavier on the road at 250, corners there at 1.8 g, a Skyline at what it does at 100.
When the tail slides out, it steers into the slide for you, towards where the front wheels are going, and lets go as
the car comes back, so a rear-engined Porsche 930 holds a fast bend instead of spinning. You can turn it off in the
pause menu. With it on, every truck also gets stability control, as the modern trucks have anyway: floored round a
bend, the power comes off the moment the nose starts to plough wide or the tail steps out, and comes back as the tyres
grip again, and while the truck swings round faster than you are steering, the outer front wheel is braked to turn it
back, so the truck holds the line its tyres can hold instead of spinning round. On phones
and tablets, on-screen controls appear: steering on the left, pedals on the right, buttons for the winch, recovery,
range, locks, camera, map and menu (play in landscape).

### The scout drone

`5` (or the pause menu) sends a drone up from the roof of a car that stands still, to look at the way ahead: `W` `S` ahead and back, `A` `D` turn, `E` `Q` up and down, the mouse looks, `Shift` is faster (a
gamepad's triggers, stick and bumpers likewise). `F` marks the place it looks at and lays the way there. `5` again calls it home; it comes by itself while there is still battery enough to.

- **It flies as a camera drone does** (`src/game/Drone.js`): let go of, it holds its place and its height; it keeps off the ground, the water and the trunks, climbs over the crowns in its way and passes under them
  when flown low. Three and a half minutes of battery, 480 m of radio (the picture snows over before that), charged in the car.
- **The world goes on** while it is up (`src/core/Scout.js`), the car on its brakes; the map and the compass are the drone's, with the car marked. Not in a race, nor with the police behind you.

### The radio

`.` goes to the next station and `,` to the one before (past the last it is off); its list and its volume are in the pause menu. Five stations: Night Coast FM (synthesizers), Dust and Strings (guitars, brushes,
a double bass), Monsoon Radio (flute, drone, hand drums), Redline (fast drums, heavy bass) and Slow Water (electric piano).

- **No recording is in it.** Each song is made up by rule (`src/game/Radio.js`): a key, a round of chords for the verse and one for the chorus, a tune of eight bars that asks and answers, a bass, drums, a
  form, a name. The n-th song of a station is always the same one, and which is on goes by the clock: friends who drive together hear the same thing at the same moment.
- **The instruments are worked out in numbers** (`src/audio/instruments.js`), away from the page (`radioWorker.js`: about a second for a station): plucked strings, a bent sine for the electric piano, saws
  through a closing filter, tuned skins. `test/radio.test.mjs` measures that they are in tune.
- **It comes from the car** (`src/audio/Radio.js`): clear in the cab, through the glass outside; a cruising car is about as loud as it, a hard pull goes over it. It costs under 0.1 ms a frame.

## Damage

Trucks can break the way real ones do (physics/Damage.js). How much is the **Damage** setting (Esc menu):

- **Cosmetic** (the default): crashes only show. The panels take a few shallow dents (a dozen at most, never deeper
  than 6 cm), the windscreen cracks and the windows shatter, a headlamp can break; nothing mechanical goes. No leaks or
  overheating, no bent steering, broken springs, snapped shafts or flat tyres, and the engine never seizes or stalls:
  upside down it keeps running, and with water in the intake it only coughs and loses power until it breathes again.
- **Forgiving**: it takes a proper crash to break anything (about twice the speeds below), a holed
  radiator leaks slowly, an overheating or oil-starved engine runs rough and loses power but never seizes, and water
  in the intake stalls it rather than bending a rod (unless it is revving flat out). Tie rods only bend in a big hit,
  and then only a little.
- **Realistic**: what follows, so drive like it's yours.


- **Crashes and roll-overs** dent the body where it hits (closing faster than about 8 km/h; steel bumpers and rock
  sliders shrug off what would crease a fender or a sill), crack the windscreen and then shatter it, smash headlamps.
- **The radiator:** a front hit holes it. The coolant runs out over a few minutes, the temperature climbs, the engine
  loses power (steam pours from the grille) and, driven on, seizes. Stop and it cools.
- **The oil pan:** high-centring hard on a rock with no skid plates cracks it, and the engine wears out.
- **Steering:** a front tyre slammed into a rock or a tree bends the tie rod: the truck pulls to one side and you
  drive with the steering wheel off centre.
- **Suspension:** a hard landing blows the dampers (the corner bounces) and cracks the main leaf (it sags).
- **Tyres:** a sharp rock at speed can cut a sidewall; aired down hard, a big side load pulls a tyre off its bead
  (beadlocks hold it). A flat runs on its rim, low and draggy. You carry one spare: stop and press **Y**.
- **Axle shafts:** hammering ledges at full throttle with the lockers in, so the tyres hop and bite, can snap a shaft.
  That wheel turns free; with an open diff its whole axle stops driving (engage 4WD to get home).
- **The engine:** water into the intake above about 1300 rpm bends a rod (at idle it only stalls); upside down it
  starves and stops (press the throttle to restart it once it is back on its wheels).

A seized engine or an axle that can't drive puts up the **Broken down** panel: call your friends for a tow (they
hook your bumper and winch, or drag you to the station garage) or call the tow truck (Backspace), which takes the truck
into the station workshop, where the mechanics mend everything and hand you the bill (an engine rebuild is the big
one). Broken down anywhere at the station, U brings the workshop out to you. Driving into the station garage and
opening it (U) mends everything too. Your friends see your dents, your glass, your lamps, your flat tyres and your
steam.

## Money, the dealer and events

Each driver has a career, kept in their own browser: money, the trucks and parts they own, their best times. You
start with $2,500. **For now every truck and every garage part is free**: pick any of the seventeen trucks or the
fourteen sports cars in the lobby or at the dealer and drive it, and fit it with anything in the garage at no charge (`FREE_TRUCKS` and `FREE_PARTS` in
`src/game/Career.js` turn the dealer's and the garage's prices back on). The truck you pick turns in 3D in the lobby,
in its build and paint (drag to turn it).

**The showroom** (**Trucks** on the home page, and the dealer: each map's own, Ashwood 4x4 Sales, Ponmala Motors in
Kerala, Konkan Motors on the Konkan Coast)
is where a car is chosen. The car stands on a turntable ringed with light in a dark showroom, its reflection in the
polished floor (drag to turn it, the mouse wheel or a pinch to come closer); beside it its maker and model, how rare
it is, its price, and its figures: power and torque, and for a sports car (and the 4x4s whose figures the physics is
held to) the maker's 0-100 km/h and top speed, for a 4x4 how high it clears and how deep it wades; then the button that takes it (select it, drive it, or buy it). Under
them every car is on a rail of cards (all of them, the sports cars or the 4x4s; the arrow keys step through them).
Rarity goes by price: **common** under $20,000, **rare** under $60,000, **epic** under $130,000, **legendary** above. The
cards' pictures are drawn by `tools/thumbs.cjs` (the cars in the showroom, from the front three-quarters, each in a
colour it's known in).

- **Earning:** surveying a beacon pays a $600 bounty (friends in the room get a share when you find one), towing a
  friend out pays a rescue fee, events pay prize money, and [deliveries](#deliveries) pay for each load brought in.
- **Spending:** the dealer (pause menu, or the lobby's showroom) sells seventeen trucks, from the $4,500 Lada Niva
  to the $95,000 G 63 (see [The trucks](#the-trucks)), and fourteen sports cars, from the $45,000 Impreza STi to the
  $1,150,000 McLaren Senna (see [The sports cars](#the-sports-cars)); the garage prices every part and bills only for parts you
  haven't bought for that truck (once bought, a part is yours to fit and take off again). Repairs and the tow truck cost
  money, and can run you into the red (down to -$5,000): a truck is never left broken.

### Skills, speed cameras and the logbook

**Skills** (`src/game/Skills.js`) are seen wherever they happen, with nothing set out for them: a jump of 4 m or more, a drift held for 14 m, a run on two
wheels, a slope of 25 degrees climbed, a ford half a metre deep, traffic passed by a hand's breadth. Each has points, more for each that follows on the
last (up to five times), fewer for the same one over and over; they are paid when a few quiet seconds have passed and lost in a crash.

**Speed cameras** (`src/game/cameras.js`, `src/render/CameraPosts.js`): 59 yellow boxes on posts by the straightest of the roads and tracks, on every
map but the deepest mud and ice. One, two and three stars pay $100, $250 and $600, each once. What each asks for was found by driving it
(`tools/traps.mjs`): three cars, both ways, on the game's physics, so one star can be had in a slow car and three only in a quick one. They are on the
map (M), and go over when they are hit.

**The logbook** (I, or the pause menu; `src/game/Logbook.js`, `src/ui/LogbookPage.js`) keeps how far you have driven and in what, the best of every skill
and your top speed, the cameras' stars and 25 badges; and three challenges a day, the same three for everybody all day long, new ones at midnight, each
paid ($400 to $1,200) and $1,500 more for all three. It is kept with the career, in the browser or the app's saves.

### Rescue calls

Now and then, while you drive alone, somebody of the country calls on the radio (`src/game/Rescue.js`, `src/core/Rescues.js`): off the track and in to
the axles, or beside it with no fuel, a flat battery or a tyre down. J takes the call and the satnav leads there; Modes & races (N) has one whenever you
want it. Out of fuel and the like, you stop beside them and lend a hand. Stuck, their truck is really stuck: a truck on the game's physics, driven into
the soft by its own wheels until it stays there (a place it drives out of again is no call). When you come, its driver has let the tyres down and dug;
stand on firm ground as far off as the rope goes, hook on (F), pull (E), and they go with it on the throttle. Of 15 tried on three maps, 11 were out in
one pull of a 42 kN winch and the others wanted a second. It pays $260 to $900. Off in the pause menu. All 33 maps have them.

### Deliveries

Haul a load across the open world for pay: **Modes & races (N) > Deliveries**, then **Take the job**. The satnav takes
you to the pickup; stop there (inside the yard, for two seconds) and the load goes on. Drive it to the drop and stop:
it comes off, and you're paid. The line under the compass says what you carry, where to, how far, and how much of the
load is still whole.

| Job | From | To | Load | Road | Pays |
|---|---|---|---|---|---|
| Gas for Fell Hut | Mudwater Camp | Fell Hut | 8 cylinders, 238 kg | 2.5 km | $600 |
| Beams for Timberfall Camp | The Old Mill | Timberfall Camp | 12 beams of sawn timber, 300 kg | 2.0 km | $540 |
| Diesel for Tower Knoll | The Old Mill | Tower Knoll | 1 drum of diesel, 189 kg | 1.1 km | $330 |
| Beams for Baldy Lookout | Timberfall Mill | Baldy Lookout | 8 beams of sawn timber, 200 kg | 1.3 km | $370 |
| Cement for Red Ledges | Timberfall Camp | Red Ledges Camp | 8 bags, 400 kg | 2.1 km | $610 |
| Diesel for the High Shelf | Red Ledges Camp | The High Shelf mast | 2 drums of diesel, 378 kg | 2.0 km | $580 |
| Diesel for the summit mast | Fell Hut | The summit mast | 1 drum of diesel, 189 kg | 2.4 km | $550 |
| Cement for Korlai Fort | Kashid Motor Station | Korlai Fort | 8 bags of cement, 400 kg | 6.0 km | $1,470 |
| Diesel for the lighthouse | Korlai Bazaar | Korlai Lighthouse | 2 drums of diesel, 378 kg | 1.7 km | $510 |
| Gas for Ghat Dhaba | Kashid Motor Station | Ghat Dhaba | 12 cooking-gas cylinders, 356 kg | 11.5 km | $2,550 |
| Ponmala tea to the coast | Ponmala Tea Factory | Kashid Motor Station | 12 sacks of tea, 420 kg | 15.6 km | $3,660 |
| Tea for Ghat Dhaba | Ponmala Tea Factory | Ghat Dhaba | 6 sacks of tea, 210 kg | 4.1 km | $860 |
| Diesel for the fire tower | Ashwood Ranger Station | Ashwood Fire Tower | 1 drum of diesel, 189 kg | 1.1 km | $330 |
| Diesel for the old mine | Ashwood Ranger Station | Ashwood Old Mine | 2 drums of diesel, 378 kg | 1.4 km | $450 |
| Cement for the forest station | Ghat Dhaba | Ponmala Forest Station | 10 bags of cement, 500 kg | 2.4 km | $740 |
| Gas for Lalghati Base | Bearwood Timber Camp | Lalghati Base | 8 cooking-gas cylinders, 238 kg | 1.5 km | $420 |
| Diesel for the Pass Hut | Koyna Dam | Pass Hut | 2 drums of diesel, 378 kg | 5.3 km | $1,290 |
| Beams for Ashwood | Bearwood Sawmill | Ashwood Ranger Station | 12 beams of sawn timber, 300 kg | 6.1 km | $1,340 |
| Timber for Koyna Dam | Bearwood Sawmill | Koyna Dam | 16 beams of sawn timber, 400 kg | 2.4 km | $680 |
| Timber for the Pass Hut | Bearwood Sawmill | Pass Hut | 10 beams of sawn timber, 250 kg | 7.7 km | $1,560 |

The loads are what these places really move, in the units they come in: cement in the Indian standard 50 kg bag
([IS 11652:2017](https://evtlindia.com/isi-mark/bis-certification-for-hdpepp-woven-sacks-for-packaging-of-50-kg-cement-is-11652-2017),
the standard for the woven sacks of 50 kg cement); cooking gas in the 14.2 kg domestic cylinder, 29.7 kg full
([Indian Oil](https://www.iocl.com/MediaDetails/9580): about 15.5 kg empty); diesel in 200-litre drums, 189 kg full (a
[galvanised 200 l drum](https://www.tankundlager.com/en/200L-Galvanized-Drum-22kg-IMDG-RID-ADR-Compliant-1.2mm-Steel-Screw-Tension-Ring/B0485)
22 kg empty, diesel 0.82-0.845 kg/l by EN 590); tea in paper sacks of about 35 kg (the sizes of the tea sacks in IS
15576, about 50, 35 and 28 kg); sawn timber in 150 x 150 mm beams 2.4 m long, 25 kg each (0.054 m3 of pine at about
460 kg/m3: lodgepole pine's specific gravity is 0.41 at 12% moisture,
[USDA Agricultural Handbook 72 via Oregon State University](https://wood.oregonstate.edu/table-relative-working-and-physical-properties-metric),
0.41 x 1000 x 1.12). The road distances are the satnav's, measured over the whole world; the pay is $150, $120 a km and $0.25 a kg-km.

**The load shows** in an open bed: the Ranger Raptor's, the Hummer EV's and the Willys's tub carry it where you can see
it, cement bags and tea sacks lying flat, gas cylinders and drums standing, beams lengthwise out past the tailgate,
loaded from the cab end between the wheel arches, layer on layer on a floor half a metre under the rails. The Ram
2500's and the Cybertruck's beds ride under a hard cover, and a wagon's load floor is inside: there it goes unseen,
but it weighs the same. Friends in the room see your load too: your truck comes to their game with it on.

**The load is real weight:** it sits on the bed (or a wagon's load floor), a quarter metre up from the floor, at the
cab end of a bed, just ahead of the rear axle in a wagon, and the springs stay set for the truck empty, so the truck
squats under it by what its springs give: 500 kg sits a UAZ Hunter 4.7 cm lower at the back, a Thar 5.6 cm, a K20
Suburban 3.3 cm. Its centre of gravity rises 4 to 7 cm, it pulls slower (0-30 km/h 3.2 s empty, 3.8 s with 500 kg in
the UAZ; 3.0 against 3.9 s in the Lada), and it sinks deeper in mud (8.9 cm standing in the bog empty, 11 cm loaded,
in the UAZ). Light trucks feel half a tonne most.

**The load can be hurt:** hard jolts through the bed floor (over about 2.5 g: a landing off a drop, a hole taken
fast) and crashes (stopping short at over 4 g) cost it a share of its value; paper tea sacks and cement bags split far
sooner than steel gas cylinders and drums shrug it off. Cement and tea soaked in a ford deeper than the bed floor are
ruined in seconds. Rolling over spills the load and loses the job. You're paid for what arrives whole: the pay less the
share lost. No fast travel with a load on (the job is the drive); towing home keeps it on the truck; switching trucks
leaves it behind.

**Events** (pause menu > Events, or the chequered flags on the map): Ashwood and Kerala have four each, the Konkan Coast
three. Drive to a start line and press **J**. The truck is lined up and counted down; drive through the gates in order
to the finish. Where two events start at the same line (the Kashid Ghat Rally and Coast to Snow, in the open world) one
banner carries both names, one above the other (two banners in the one place showed each other's posts and fought
over the text); J there starts the one picked last in the Events list or on the map. Beat the par times for a medal: each medal level pays once (bronze, then silver, then gold come to the
gold prize), and every finish pays a little.

The Wilds:

| Event | What it asks for | Par (gold / silver / bronze) |
|---|---|---|
| Pan Drag | 250 m flat out across Red Ledges' dry lake (a stock Thar takes 14.6 s, a G 63 10.5) | 13 / 15 / 18 s |

Ashwood Valley:

| Event | What it asks for | Par (gold / silver / bronze) |
|---|---|---|
| Summit Hill Climb | 1.3 km of switchbacks up 260 m from the Summit Ford to the lookout | 3:15 / 3:55 / 4:50 |
| Cattail Bog Dash | a run-up, then the length of the bog flat out | 20.5 / 25 / 32 s |
| Rock Garden Trials | a slalom of tight gates up through the boulders; each hard knock of the body is +5 s | 1:10 / 1:30 / 2:00 |
| Sand Wash Drag | 100 m of soft sand: power, and the right tyre pressure (air down) | 9.4 / 10.8 / 12.8 s |

Kerala Ghats:

| Event | What it asks for | Par (gold / silver / bronze) |
|---|---|---|
| Kurinji Hill Climb | 760 m up 140 m from the tea factory, the jeep track through the estates to Kurinji Top | 1:50 / 2:15 / 2:45 |
| Paddy Field Dash | across five flooded paddy fields and over their bunds, the mud dragging harder the faster you go | 28.5 / 35 / 45 s |
| Anapara Rock Trials | tight gates through the boulders at the foot of the granite dome and up its slab; +5 s a knock | 0:58 / 1:15 / 1:40 |
| Kadavu River Run | 150 m flat out down the river's shallows and through the ford | 10.5 / 12.5 / 15.5 s |

Konkan Coast:

| Event | What it asks for | Par (gold / silver / bronze) |
|---|---|---|
| Airstrip Drag | a quarter mile flat out from a standing start down the plateau airstrip's runway | 17.5 / 20.5 / 25 s |
| Kashid Ghat Hill Climb | 3.6 km of the ghat's hairpins up 246 m from Kashid to the edge of the tableland | 3:30 / 4:35 / 5:40 |
| Kashid Beach Dash | 850 m along the middle of Kashid's soft sand: air the tyres down for it | 1:02 / 1:22 / 1:42 |

**Checkpoint races** (as in Off-Road League; pause menu > Events, or their flags on the map): circuits of laps and
point-to-point rallies along the trails, through numbered inflatable checkpoint arches (the next one glows; the finish
is chequered) with the course as a line of chevrons on the ground. The screen shows the checkpoints passed (2/10), the
lap, the clock and your best (or the gold time), with **RESTART** (Backspace) and **LEAVE** buttons; in a run, **R**
puts you back at the last checkpoint passed, facing the next, while the clock runs on.

| Race | Map | What it is | Par (gold / silver / bronze) |
|---|---|---|---|
| Four Camps | the Wilds | 9.4 km: The great circle: Mudwater Camp to Timberfall, over the red rock and across High Fell, and back down through the bogs to where you began | 25:00 / 30:50 / 39:10 |
| Mudwater Run | Mudwater | 1.5 km: From the camp through the ford and north up the timber road to the edge of the fells: three deep bogs, no dry line | 4:00 / 4:50 / 6:00 |
| The Drowned Road | Mudwater | 0.7 km: East through the flooded wood: keep a steady bow wave and find the bed by its dead trees | 2:00 / 2:25 / 3:00 |
| Swallow Loop | Mudwater | 1.1 km: Round the deepest bogs in Mudwater. Bring a winch | 2:55 / 3:25 / 3:55 |
| Timber Haul | Timberfall | 2.3 km: The length of the haul road: up from the flood plain, through the creek and over the high landing | 4:55 / 5:50 / 6:40 |
| Creekbed Crawl | Timberfall | 0.6 km: Up the bed of the creek, boulder to boulder. A crawl: each hard knock costs fifteen seconds | 4:40 / 5:40 / 7:00 |
| Skidder Hill | Timberfall | 0.5 km: Straight up from the creek to the top of Baldy, the way the timber came down | 1:50 / 2:10 / 2:30 |
| Peat Hags | High Fell | 1.4 km: Across the moor, in and out of its black trenches. The heather holds; the peat does not | 3:45 / 4:25 / 5:15 |
| Shelf Road | High Fell | 2.0 km: Up across the scree on a ledge a truck wide | 5:40 / 6:55 / 8:40 |
| Over the Ice | High Fell | 1.7 km: Across the frozen tarn and up the back of the cirque to the snow line | 5:30 / 6:30 / 7:55 |
| The Narrows | Red Ledges | 1.2 km: Through the slot from the wash to the foot of the high shelf. A crawl: each hard knock costs fifteen seconds | 2:55 / 3:35 / 4:30 |
| Fin Ride | Red Ledges | 1.8 km: Up and over the fins on the grip of bare rock | 3:50 / 4:40 / 5:50 |
| Dune Run | Red Ledges | 1.6 km: Soft sand and slip faces: let the tyres down and keep it moving | 3:55 / 4:45 / 6:00 |
| Bog Loop Circuit | Ashwood | two laps round the edge of the Cattail Bog, four checkpoints a lap | 4:30 / 5:25 / 6:40 |
| East Ford Rally | Ashwood | from the station round the bog, through the East Ford and up to the Rock Garden | 1:52 / 2:14 / 2:45 |
| Pinecrest Forest Sprint | Ashwood | under the old pines to the fire tower | 45 / 54 / 66 s |
| South Meadows Rally | Ashwood | down the old valley road and across the meadows to the cabin | 1:07 / 1:20 / 1:38 |
| Mirror Lake Run | Ashwood | the Mirror Lake Trail to the far shore | 49 / 58 / 72 s |
| Gorge Track Rally | Ashwood | down the Gorge Track through rock and pine | 50 / 60 / 73 s |
| Estate Road Rally | Kerala | 1.6 km of hairpins up through the tea to the factory gates | 3:40 / 4:23 / 5:22 |
| Paddy and Rubber Rally | Kerala | across the paddies on the bunds and into the rubber trees | 2:05 / 2:30 / 3:03 |
| Anapara Sprint | Kerala | east out of town to the great rock | 1:34 / 1:53 / 2:18 |
| Konkan Loop | Coast | an 11.6 km lap of the hills: south along the coast road, up the south ghat, across the plateau and down the Kashid ghat's hairpins | 10:50 / 14:00 / 17:30 |
| Coast Road Sprint | Coast | the coast road end to end, 8.9 km: round the northern headland, behind Kashid beach and down the shore | 5:40 / 7:15 / 9:00 |
| Kashid Ghat Rally | Coast | 10.4 km from Kashid over the ghat to the map's eastern edge: the hairpins, then the tableland and its valleys | 9:00 / 11:30 / 14:20 |
| Plateau Sprint | Coast | 2.5 km across the tableland from the Kashid ghat to the south ghat, past the airstrip | 1:37 / 1:58 / 2:25 |
| Konkan Ghat Road | Open world | 1.9 km of the two-lane ghat road from the coast's edge across the upland and down into Kerala | 1:57 / 2:20 / 2:53 |
| Kundalika Descent | Open world | 0.9 km off the ghat road and down the river track to the bank of the river out of Kerala | 58 / 69 / 85 s |
| Ashwood Pass Climb | Open world | 1.2 km up the pass road from the Ashwood side to the saddle | 1:19 / 1:35 / 1:58 |
| Cairn Ridge Trail | Open world | 1.2 km off the top of the pass, round the ridge to the west on the cairn trail and back to the road | 1:18 / 1:33 / 1:55 |
| Korlai Fort Run | Korlai | 1.3 km off the coast highway, out along the headland and through the old fort's two gates to the lighthouse | 2:32 / 3:03 / 3:46 |
| Mesa Climb | Table Land | 5.0 km off the highway, up the gravel road in bends onto the laterite mesa and round its rim to the top | 7:11 / 8:37 / 10:38 |
| Turbine Ridge | Chalkewadi | 2.3 km from the gate up the windfarm track onto the bare crest, under the turning blades | 3:43 / 4:28 / 5:30 |
| Koyna Lakeside | Koyna Glen | 1.6 km down through the Koyna gap and along the lake under the pines to the dam | 1:58 / 2:22 / 2:55 |
| Bhimashankar Jungle Road | Bhimashankar | 1.5 km down the jungle valley from the rest house towards Koyna | 1:45 / 2:05 / 2:35 |
| Deccan Ghat Descent | Deccan | 1.1 km off Kerala's ridge, through the gap in the escarpment and down to the expressway | 1:47 / 2:08 / 2:38 |
| Tamhini Road | Deccan | 5.6 km from Shivapur south over the farmland plateau to the world's southern edge | 7:48 / 9:21 / 11:32 |
| Timber Run | Bearwood Taiga | 1.2 km from the timber camp across the Bearwood at the ford and up the mud of the logging track to the cutting | 2:45 / 3:20 / 4:05 |
| Blackwater Crossing | Bearwood Taiga | 1.4 km round the edge of Blackwater Bog in the mud and back over the river at the west ford to the log landing (a stock UAZ needs low range up the far bank, and in the deep mud) | 3:25 / 4:10 / 5:00 |
| Muskeg Trail | Bearwood Taiga | 0.95 km down the old logging trail through the woods north of the bog: ruts deeper than a stock truck's diffs, holes one after another on alternate sides, roots across it, mud. A crawl, not a race: each hard knock (the body or an axle striking the ground faster than 1.5 m/s) is +15 s, and too slow in its mud you sink. A stock Ranger gets stuck; a Thar or a Wrangler gets through crawled carefully, a built truck easier | 6:30 / 8:00 / 10:00 |
| Lalghati Canyon Run | Lalghati Canyon | 1.3 km down the canyon floor from the base between the red walls, past the mouth of Hidden Creek and through the river at the shallows | 2:15 / 2:42 / 3:20 |
| Ledge Road Climb | Lalghati Canyon | 1.1 km up the shelf road cut along the canyon's south wall, round the bend and up the west wall to the rim, a hundred metres up | 2:05 / 2:30 / 3:05 |
| Coast to Snow | Open world | 18.6 km across the whole world, 16 checkpoints: up the Kashid ghat, over the Konkan Ghat into Kerala, through the town and the tea, up the Kurinji jeep track, over the Ashwood Pass and down to the ranger station | 26:15 / 31:29 / 38:50 |
| North Coast Highway | Open world | 10.5 km along the north of the world, 14 checkpoints: from the coast past Korlai, through Borli and the Devkund Gap, under the Chalkewadi turbines and down to the Koyna dam | 15:17 / 18:21 / 22:38 |

The races live in each map's `races` list (src/world/maps/), built by src/game/Races.js onto the trails as they are
(the world's ground isn't changed by them). The open world's are its stretches' own and one of its own across them all
(`src/world/maps/world.js`): Coast to Snow is routed by the satnav through its via points from one map to the next, and
joins the events once every map is in.

**Party modes** (Esc > Modes & races, **N**, or MODES on a phone), best in a room with friends; alone you play them
against the clock:

- **Elimination:** everyone starts in a wide circle round the station (on the coast, the airfield's apron) that holds,
  then shrinks, again and again, to nothing, behind a glowing wall (on the minimap and the map too, the next circle
  dashed). The way to the next circle is shown all the time: a line on the ground, red when you are outside, a mark on the
  compass and the minimap with how far it is, a beam of light at its middle and a ribbon round its edge. Outside the
  wall your truck loses a tenth of its health a second; at none you're out. The last truck in wins;
  alone, last as long as you can (3:37, the whole way, for gold). Every truck in the room works out the same circles
  from the match's start time.
- **King of the Hill:** race to the rise (Meadow Rise on Ashwood, Reservoir Rise in Kerala, the Ghat Viewpoint on the coast:
  the satnav shows the way) and hold it: 45 s inside its ring with nobody else in it wins (contested, nobody's time
  counts). Push them out! The trucks line up nose to tail on the track, facing the way up it, near enough that one fit for the
  hill can win it in time (`test/grounds.mjs` hillFaults checks all four places). They stood wherever was level within 27 m
  before: some in the woods, some at the lip of a cliff.

**Map builder** (Esc > Map builder, or Modes & races): build your own course on the map you are on, from a camera over
it. Pick a prop from the palette (ramps, a big ramp, kickers, dirt mounds, shipping containers, crates, logs, log piles,
rocks and boulders, barrels, tyre stacks, concrete barriers, fences, mud pits, a start line and checkpoints) and click
or tap the ground to put it down: Q and E (or the turn buttons) turn it, and checkpoints face on from the last one.
With nothing picked, click a prop to pick it, drag it to move it, Del to take it away; Ctrl+Z undoes. Drag the ground
to move about, right-drag (two fingers) to turn the view, the wheel (pinch) to zoom, W A S D to move too.

Everything you put down is part of the ground at once, with the same physics as the rocks: tyres climb ramps and
launch off them, logs bump, containers stop you, mud pits rut. **Test drive** puts your truck in it; with a start line
and checkpoints it is a race (**Race it**, or in Modes & races, with medals from its length). The map you are
building is kept in the browser as you go (one per map), **My maps** keeps copies under a name, and **Share** gives
a link that opens your map for anyone (`?map=ashwood&layout=...`). In a room your friends see it as you build it,
and can build on it too, at the same time (what each changes goes onto what the room has: src/game/Together.js), and your own map there is put by under My maps; whoever joins later gets the room's map (src/game/Props.js, src/ui/Builder.js,
src/render/PropView.js).

The **Modes & races** list (Esc, N) has them all, grouped: free roam, the party modes, the checkpoint races and the
events, each with **Start** (lined up and counted down at once; with friends in the room it opens it for them to join)
and **Go to the start**.

With friends in the room, J opens a race instead: they get a message and 15 seconds to press J, which lines them up
beside you; everyone's clock starts together (the server's), and the places pay out (1st $2,500, 2nd $1,200, 3rd
$600, 4th $300, more for the hill climb and less for the drag). The par times came from driving each course in every
stock truck with a simple robot driver (`node` scripts against the real world and physics).

## What a race needs

Every race, delivery and King of the Hill of the eleven off-road worlds was driven by a test driver in a stock Mahindra Thar, on
ground nobody had cut up yet: first as it comes, then with its tyres let down to 14 psi, then in better builds one after another
(`src/game/Kits.js`). It goes about it as a player does: slows for a ledge, backs off and has another go when it sticks. What counts
is getting there at two speeds of three without the winch or a roll, and in a race inside the bronze time as well; the winch comes
out only where nothing else gets through. What it took:

| | Nothing: a stock Thar | Tyres let down | A size up, a lift, a rear locker | A rock crawler | Sand tyres and a run at it | A mud build | A mud build and the winch |
|---|---|---|---|---|---|---|---|
| 73 races and dashes | 30 | 30 | 2 | 4 | 1 | 2 | 4 |
| 35 deliveries, loaded | 20 | 11 | | | | | 4 |
| 18 hills to hold | 13 | 3 | | | 1 | 1 | |

Then everything a stock or lightly built Thar had managed was driven once more in high range, as it stands when you get in: 36 of
those need low range too, or their time.

Letting the tyres down is worth more than any part you can buy. Up the Korongo's dry sand the Thar takes 3:32 on road pressures and
1:32 at 14 psi; bronze is 1:45. The one race that rolls every truck driven briskly is the Inchworm: take it at a walking pace.

The medal times were checked the same way, with a Ford Ranger Raptor beside the Thar. 39 of the golds and 22 of the bronzes were
tighter than either could drive, or as good as (the Rift's bronze was 2:05, and the best run of any truck 2:31). Gold is now a little under the best run, bronze a
little over the Thar's in the build its card asks for (0.1.61).

- The **Modes & races** card says how *your* truck stands: ready, ready on softer tyres, or what it is short of.
- **Fit & start** (for a delivery, **Fit & take**) puts what is missing on for that race or job alone. Your own build, and the air in
  your tyres, are back when you leave it, or the load is off.
- **The truck is set for it at the line** (for a delivery, as the load goes on): tyres let down, low range and the lockers in, where
  it was measured with them. A line on the screen says what is in. L, X and P change any of it, and all of it is put back after.

A race that crosses several tracks is laid by waypoints (`src/game/Races.js`). Each is taken onto its track, the course never leaves
the tracks between them, and no kink is left where one sits off the road. (Until 0.1.60 most long races had some: the High Pass's
guide line went out over the edge of the Balcony and back.)

## Stuck?

When the truck is upside down, in deep water or going nowhere, a panel offers the ways out: flip it upright where it
lies, go back to the last firm, dry ground you drove on, call your friends for a tow, or go back to the station. Going
nowhere with the wheels spinning, it first names what the truck has that isn't in yet: 4WD, low range, its lockers (a
stock UAZ, open diffs and all, spins its wheels on a steep muddy pitch in high range that it walks up in low).

- **Call for a tow (T):** your friends get a message with where you are, a red **!** on their compass and a ring on
  their map. When one gets within winch range, the game tells them how: point the bumper at your truck, **F** to hook
  it (the line goes to your nearer recovery point, front or rear), hold **E** to pull. Their truck holds on its brakes
  while it pulls.
- **Winch yourself out on a friend:** while you are calling for a tow, hook your friend's truck and winch in. Their
  truck becomes the anchor and holds still; yours comes out (a little throttle helps).
- **Alone:** hook a tree with the winch (**F**, then hold **E**), or **R**. The tree it takes is the one that pulls you the way
  your bumper points: near that line, some 15 m ahead for the choice, and stout enough to hold. (It used to take the
  nearest, which could be the trunk at your bumper with nothing to reel in, a sapling, or one off to the side that dragged you off
  the track; and in thick woods it saw only the first 64 trunks.) So point the bumper up the track before you press F.
- **The spare as an anchor (F with no good tree):** out in a mud field or a bog there's often no tree within the
  winch's reach, or only one far off to the side. Then, where the ground ahead will hold your truck, F buries the spare wheel as a deadman anchor, the old way: flat in a trench dug across the line,
  its bottom 0.76 m (30 in) down, the strap round it and out through a slot toward the truck, on the firmest ground
  straight ahead within the line's reach (`src/game/Anchor.js`). What holds it is the soil in front of it, pushed up
  in a wedge: Rankine's passive earth pressure on the face the wheel turns to the line (as wide as the wheel, as tall
  as its tread), with the soil's unit weight, friction angle and cohesion (typical values: sand 32 degrees and no cohesion, gravel 38, firm earth 28 and 10 kPa, from
  [Penn State's table of useful numbers](https://sites.psu.edu/tzhu/files/2016/10/Some-Useful-Numbers-1g1rkuu.pdf);
  mud a clay of very low undrained strength, 12 kPa in the [BS 5930 / ISO 14688-2 bands](https://www.geocentrix.co.uk/help/content/references/iso14688/undrained_shear_strength_of_fine_soils.htm),
  the softer the weaker), and half as much again for the wedges at its ends, fitted to field
  pull tests ([Expedition Portal's review of the Deadman anchor](https://expeditionportal.com/?p=50765): a stock spare
  30 in down in sand held about half what a purpose-made deadman did; [4x4 guidance](https://jacosuperiorproducts.com/blogs/news/off-road-recovery-anchors-no-tree):
  a buried spare in firm dry earth, 3,000 to 5,000 lb). So a 32 in spare holds about 2,400 lb (10.7 kN) in dry sand,
  3,200 lb damp, 4,750 lb (21 kN) in firm earth, 2,500 lb in mud, 1,500 lb in the taiga's deep mud and 1,150 lb in
  a bog in the rain; nothing at all in rock, tarmac or under water. Pulled harder than that it ploughs toward the
  truck, the disturbed soil holding it back at 86% of it (the tests' sustained pull against their peak), and after
  0.6 m it's out of its trench and the line goes slack. A stock Ranger sunk to its belly in a soft bog takes 17 to
  19 kN on the line to come out (suction and the mud in front of it, near its own weight), so a spare dug into the
  firm ground past the bog's edge winches it out, and one dug into the bog itself ploughs out in a couple of seconds
  (`test/anchor.test.mjs`): walk the line out to firm ground. F again digs it up.
- **Recovery boards (K):** you carry a pair of recovery boards (traction boards: stiff, cleated plastic boards 1.15 m
  by 0.33 m) and a shovel. Stopped and stuck in mud or sand, K digs out and puts them in (`src/game/Boards.js`):
  - **Dig out first.** A truck sunk past its ground clearance is beached: its weight rests on its belly and axles,
    not its tyres, and no board under a tyre will move it. The mud under the belly and axles, between the tyres'
    tracks and out past both ends, is dug down as deep as the deepest tyre stands, and the wall of each tyre's hole
    ahead of it (behind, in reverse) is dug back to a ramp it can climb, so the wheels without a board can follow.
  - **The boards go under the wheels in deepest** (the front pair or the rear), wedged under each tread and lying on
    the ground ahead (behind, in reverse), tilted up out of the rut no steeper than a tyre will climb (17 degrees; the
    mud above that dug away for it). To the tyres a board is firm, gripping ground: the cleats bite, wet or dry, and it
    spreads the load over ground that won't carry a tyre.
  - **Ease out:** low range and a gentle, steady throttle. Wheelspin only digs again. Stop by them and K picks them up;
    drive off without them and you are taken to have gone back for them. The **BOARDS** chip shows while they are down.

  It is what recovery guides say to do: dig deep in front of the tyres, wedge the boards' ends under the treads with the
  cleats up, then the lowest gear and gentle throttle, and keep the shovel handy ([4X4 Australia's recovery-board
  guide](https://www.4x4australia.com.au/gear/recovery/4x4-recovery-guide-recovery-boards),
  [CarsGuide](https://www.carsguide.com.au/adventure/how-to/how-to-use-vehicle-recovery-tracks-69115)). In the tests a
  stock Ranger stood in a bog's heart and then floored sinks to its belly and goes nowhere, and dug out with the boards
  in it drives out (`test/boards.test.mjs`); tried without digging, the boards alone freed neither it nor a stock
  Defender. The boards are yours alone: your friends' trucks don't drive on them.

## The trucks

Real trucks with real 3D models: the Mahindra Thar you start in and its five-door sister the Thar Roxx, the Lada Niva, the Willys MB, the UAZ Hunter, the
Chevrolet K20 Suburban, the Mitsubishi Pajero, the Toyota Land Cruiser 200 and Land Cruiser Prado, the Jeep Wrangler Rubicon, the Ford Bronco, the Ford Ranger Raptor, the
Ram 2500 Power Wagon, the Hummer H1, the electric GMC Hummer EV, Tesla Cybertruck and BYD Yangwang U8 (the one that floats), the Land Rover Defender 110, the Mercedes-AMG G 63 and
the Mercedes-Benz Unimog U1300L, each built to its real numbers, from a one-ton jeep to a six-ton portal-axle truck.
Every one takes every part in the garage.

Each has its cab and a driver at the wheel. The steering wheels are the models' own, cut out of their dashboards so they
turn (the Thar, the Wrangler, the Raptor, the Pajero and the Prado came with empty or bare cabs: the game builds their seats, dash,
footwells and wheel). The driver is a lifelike person (a real 3D character: ten to choose from, below), seated with their
feet to the pedals, their arms reaching the wheel and their fingers round its rim. Their hands turn the wheel with the road wheels and
steer push-pull: past their reach they let go and take the rim again further back, one hand always holding, never
crossing over the top (the hand going up the rim lets go first while the other pulls on down), and driving straight
again they go back to a quarter to three. On the keys or a stick the wheel you see turns as hands turn one: after the
front wheels, 0.64 of a turn each way at full lock, and never faster than a quick shuffle round the rim (1.4 turns a
second, getting going and stopping as arms do), though the keys swing the front wheels over in a fifth of a second; a
steering wheel of your own spun harder than that slides through the hands. His fingers lie round the rim, each joint as
far on round it as the bone before it reaches, at the thickness that wheel's rim has, his thumbs along the near side.

The hands are at ease on it (`rimHold` in `render/Person.js`): the palm turns round the rim to the way the forearm comes, and the
rim lies aslant across it, from the root of the forefinger to the heel under the little one, as anyone's does on a wheel that
leans away; the elbow goes out a little where that is not enough. The wrists of all ten drivers in the 32 cars there were then are bent 9 degrees
at the middle and 26 at the most. (They were held square to the rim, whatever the arm did: 53 and 75, a wrist broken over the top
of the wheel.) To take a new grip a hand loosens and slides round the rim, rather than springing open off it.

He sits on his seat: his hips 3 or 4 cm down in the cushion, his back along the backrest, leant as far as it leans, his
feet on the floor (`render/Seats.js`, measured off each model's own seat; the seats the game builds give theirs). He used
to be hung from the camera, his eyes where the cab view's are and the rest of him below: 10 to 20 cm inside the cushion
in nearly every car, to the waist in the Willys, whose eyes looked into painted steel (they are 16 cm higher now, over
the cowl). A man's eyes are 75 cm over the cushion he sits on, so the built seats are that far down. Where the roof is
too low for him (the Huracán) he slides down in it.

He is belted (`render/Belt.js`): the webbing is laid on his clothes once, over the shoulder by the door, down to the
buckle and across his lap, and hung on the same bones, so it moves with his chest; a last piece runs to the slot by the
pillar. Not in the Willys, which had none. And his face lives (`render/Face.js`, `render/Posture.js`): the model's eyes
were fixed wide open; its lids now rest over them, blink every few seconds and as he looks elsewhere, and narrow over
rough ground; his eyes go to the bend, the mirror or the dials before his head does, and never stay on one thing long. In
a closed cabin he is lit as things in there are, not by the whole blue sky.

In the cab view (C) you sit in his place: the arms, the hands on the wheel, the belt over your chest and your lap when
you look down are his. (They were another model's gloved ones.) From outside, you see him through the windows. The garage
and the dealer show the seat empty.

| Truck | Price | Kind | Wheelbase | Weight | Engine | Gearbox | Low range / axles | Stock tyres | Under the diffs | Approach / departure / breakover |
|---|---|---|---|---|---|---|---|---|---|---|
| Lada Niva | $4,500 | the Soviet small 4x4: permanent four-wheel drive, wishbones in front and a five-link coil axle behind | 2.20 m (87") | 1290 kg | VAZ 1.7 four, 127 Nm | 5-speed manual | 1.78 / 4.68 | 175/80 R16 (26") | 20 cm | 38 / 30 / 32 degrees |
| Willys MB | $6,500 | the original jeep (1941-45): leaf springs on beam axles at both ends, a fold-down windscreen and no roof | 2.03 m (80") | 1220 kg | Go Devil 2.2 four, 142 Nm | 3-speed manual | 1.97 / 4.88 | 6.00-16 NDT (28") | 21 cm | 45 / 43 / 39 degrees |
| Ford Ranger Raptor | $22,500 | the 2019 desert runner: wishbones and long-travel Fox shocks in front, coils on a Watt's-linked axle behind, a rear locker, traction control | 3.22 m (127") | 2410 kg | EcoBlue 2.0 bi-turbo diesel, 500 Nm | 10-speed automatic | 2.72 / 4.10 | LT285/70 R17 (33") | 24 cm | 26 / 21 / 26 degrees |
| UAZ Hunter | $9,500 | the Hunter Expedition: a ladder frame, beam axles on coils in front and leaf springs behind, a bull bar, winch and side steps | 2.38 m (94") | 2000 kg | ZMZ 2.7 four, 209 Nm | 5-speed manual | 1.94 / 4.625 | 245/75 R16 M/T (31") | 20 cm | 31 / 28 / 36 degrees |
| Land Rover Defender 110 | $36,000 | the 2026 110: an aluminium monocoque, independent suspension at all four corners on air springs, a rear limited-slip diff, traction control | 3.02 m (119") | 2430 kg | D350 3.0 straight-six turbo-diesel, 700 Nm | 8-speed automatic | 2.93 / 3.31 | 255/60 R20 (32") | 22 cm | 30 / 38 / 22 degrees |
| Mahindra Thar | $15,500 | the 2020 Thar LX hard top: independent front, five-link rear, rear auto-locker (MLD) and front brake locking | 2.45 m (96") | 1850 kg | mHawk 2.2 turbo-diesel four, 300 Nm | 6-speed manual | 2.48 / 4.27 | 255/65 R18 (31") | 21 cm | 39 / 31 / 30 degrees |
| Mahindra Thar Roxx | $23,500 | the 2024 five-door Thar, AX7L 4x4 automatic: double wishbones in front, a five-link rear axle on coils, an electronic rear locker, traction control | 2.85 m (112") | about 2100 kg (Mahindra publishes no kerb weight: an estimate) | mHawk 2.2 turbo-diesel four, 370 Nm | 6-speed automatic | 2.48 / 4.27 | 255/60 R19 (31") | 21 cm | 41 / 39 / 28 degrees |
| Jeep Wrangler | $18,000 | the JK Rubicon two-door: lockers both ends, brake traction control, a 4:1 Rock-Trac low range, a front sway bar that disconnects | 2.42 m (95") | 2000 kg | 3.6 Pentastar V6, 353 Nm | 5-speed automatic | 4.0 / 4.10 | LT255/75 R17 (32") | 22 cm | 34 / 33 / 34 degrees |
| Ford Bronco | $21,000 | the Badlands four-door with the Sasquatch package: independent front, five-link rear, lockers both ends, brake traction control | 2.95 m (116") | 2380 kg | 2.7 EcoBoost twin-turbo V6, 563 Nm | 10-speed automatic | 3.06 / 4.70 | 315/70 R17 (35") | 29 cm | 43 / 35 / 32 degrees |
| Chevrolet K20 Suburban | $14,500 | the square-body three-quarter-ton wagon: leaf springs on a Dana 60 and a 14-bolt, an NP205 | 3.29 m (129.5") | 2480 kg | 6.6 V8, 410 Nm | 4-speed manual, 6.55:1 granny | 1.96 / 4.10 | LT235/85 R16 (32") | 17 cm | 34 / 21 / 27 degrees |
| Mitsubishi Pajero | $16,000 | the third-generation long-wheelbase five-door: independent suspension at all four corners, Super Select four-wheel drive, traction control | 2.78 m (109") | 2180 kg | 3.2 DI-D turbo-diesel four, 373 Nm | 5-speed automatic | 1.90 / 4.10 | 265/70 R16 (31") | 27 cm | 30 / 26 / 31 degrees |
| Toyota Land Cruiser 200 | $44,000 | the 2017 J200: a ladder frame, wishbones in front, a four-link beam axle on coils behind, permanent four-wheel drive through a Torsen centre diff that locks, traction control | 2.85 m (112") | 2720 kg | 5.7 V8, 544 Nm | 8-speed automatic | 2.62 / 3.31 | 285/60 R18 (31.5") | 20 cm | 29 / 23 / 27 degrees |
| Toyota Land Cruiser Prado | $26,500 | the 2010 J150 five-door: a ladder frame, wishbones in front, a four-link beam axle on coils behind, permanent four-wheel drive through a Torsen centre diff that locks, traction control | 2.79 m (110") | 2210 kg | 4.0 V6, 387 Nm | 5-speed automatic | 2.57 / 3.73 | 265/65 R17 (31") | 19 cm | 30 / 26 / 27 degrees |
| Ram 2500 Power Wagon | $24,000 | the crew-cab Power Wagon: coils on beam axles at both ends, lockers front and rear, a front sway bar that disconnects, traction control | 3.80 m (149") | 3280 kg | 6.4 HEMI V8, 582 Nm | 6-speed automatic | 2.64 / 4.10 | LT315/70 R17 M/T (35") | 22 cm | 32 / 25 / 29 degrees |
| Hummer H1 | $32,000 | the H1 Alpha hard top, the civilian Humvee: independent suspension at both ends on geared hubs, tyre inflation from the cab, Torsen rear, brake traction control | 3.30 m (130") | 3650 kg | 6.6 Duramax turbo-diesel V8, 705 Nm | Allison 5-speed automatic | 2.72 / 5.24 (with the hub gears) | 37x12.50 R17 | 38 cm | 49 / 41 / 32 degrees |
| GMC Hummer EV | $38,000 | the Edition 1 pickup, electric: three motors, e-lockers at both ends, independent suspension on air springs (at its raised Terrain height), traction control | 3.45 m (136") | 4110 kg | three electric motors, 746 kW (1,000 hp), ~1,400 Nm from a standstill | single-speed reduction | none / 12.5 | LT315/70 R17 (35") | 33 cm | 44 / 33 / 22 degrees |
| Tesla Cybertruck | $39,500 | the Cyberbeast, electric: three motors, a locking front differential and a rear one locked by its two rear motors, independent suspension on air springs (at its raised off-road height), traction control | 3.64 m (143") | 3190 kg | three electric motors, 630 kW (845 hp), ~930 Nm from a standstill | single-speed reduction | none / 15.02 | LT285/65 R20 (35") | 34 cm | 40 / 32 / 25 degrees |
| BYD Yangwang U8 | $48,000 | electric: four motors, one at each wheel; a sealed body that floats (its emergency float mode); independent suspension on the DiSus-P hydraulic body control (at its raised off-road height), traction control | 3.05 m (120") | 3460 kg | four electric motors, 880 kW (1,180 hp), 1,280 Nm from a standstill | single-speed reductions | none / 12.4 | 275/55 R22 (34") | 33 cm | 35 / 29 / 28 degrees |
| Mercedes-Benz Unimog U1300L | $42,000 | the 435 two-tonner with a box body: portal axles on coils at both ends, diff locks front and rear, tyre inflation from the cab | 3.25 m (128") | 6200 kg | OM 352 5.7 diesel six, 363 Nm | 8-speed truck box, 9:1 first | none / 7.17 | 12.5 R20 (42") | 46 cm | 42 / 28 / 33 degrees |
| Mercedes-AMG G 63 | $95,000 | the W463 G-Wagen: a ladder frame, coils on beam axles at both ends, permanent four-wheel drive with three diff locks (centre, front and rear), traction control | 2.85 m (112") | 2625 kg | M157 5.5 twin-turbo V8, 760 Nm | 7-speed automatic | 2.16 / 4.0 | 275/50 R20 (31") | 19 cm | 36 / 34 / 20 degrees |

They drive like what they are. The Niva weighs 1.3 tons and floats over mud, but it is slow and narrow on a side slope.
The heavy trucks run their tyres harder (45 psi on the Power Wagon, 55 on the Unimog: P steps down through two-thirds
and two-fifths of that to the wheels' minimum), carry stiffer tyres and stronger axle shafts, and their parts cost more
to buy and fit. The Unimog's portal axles ride the diffs high above the hubs: 46 cm under them on stock tyres. It has
diff locks at both ends, onboard air and its air intake high up behind the cab from the factory, and wades 1.2 m. It is
also slow: 0-60 km/h takes 21 seconds and it tops out at 85 km/h.

The **GMC Hummer EV** is electric. Its motors are geared straight to the axles (12.5:1, one gear), so it has all of its
torque from a standstill and nothing to shift: 0-100 km/h in under 4 seconds, four tons and all. There is no idle, so
it doesn't creep: it sits silent until you press the pedal. Lift off and the motors brake it, charging the battery
(one-pedal driving, stronger than an engine in gear). Its traction control is a motor's: it holds the wheels at the
slip that grips best, taking torque off the instant they spin past it and giving it back as they bite (less spin still
while the tyres are holding it round a bend), and the brakes stop any wheel spinning away from the other on its axle,
so even on grass it digs in and goes instead of spinning; in the air it holds the motors back. On its air springs the
nose rises and the tail squats as it launches, as the real truck's does. No air intake to drown: in deeper water
than its battery is sealed for (32 inches) the power is cut back instead. The dial shows its power (kW) instead of the
revs, green while it regenerates, and it sounds like an electric truck: the motors' whine rising with the speed, the
inverters, and a low hum at walking pace. The garage takes everything but a gearbox, a crawl box or a snorkel.

The **Tesla Cybertruck** (the three-motor Cyberbeast) drives the same way: 630 kW through one 15.02:1 reduction, 209 km/h
flat out, three tons on 35-inch all-terrains, both axles locked for the dirt (its front locker, and its two rear motors
holding the rear wheels together), its air springs raised. Its model is the 2019 show truck, which had cameras for
mirrors: the game fits the production truck's door mirrors (and, as the real one, no rear-view mirror). The
**BYD Yangwang U8** (featured first in the showroom) floats. Its body is sealed (buoyancy 0.75 of its hull's volume,
where the other trucks' leaky bodies have about 0.3), so in water over about 1.2 m deep it lifts off the bottom and
its emergency float mode takes over (the HUD shows AFLOAT): each wheel's own motor turns it as a paddle, W / S ahead and
astern up to about 3 km/h, A / D one side's wheels against the other's to turn it on the spot (half a turn in about
35 s). The paddles' push grows with the square of the tread's speed through the water (`floatStep` in
physics/Vehicle.js). As soon as its wheels bear on the bottom again (a seventh of its weight on them) the drivetrain has
them back and it climbs out on all four motors. Its body is the game's own (render/U8Body.js: one skin laid
round an outline of the car, over its arches, with its crease, its light columns and the box on its tail): the free 3D models
of the U8 are licensed for non-commercial use only, or are re-uploads of one under a different licence. The
**Thar Roxx** is the Thar stretched to five doors: 40 cm more wheelbase, the mHawk diesel turned up to 175 PS behind a
six-speed automatic, an electronic rear locker; steadier and roomier than the three-door, and heavier.

The **Mercedes-AMG G 63** has permanent four-wheel drive: a centre differential sends 40% of the drive to the front
axle and 60% to the rear, and lets them turn at their own speeds on a road. Off the road, press **4** (below about
30 km/h) to lock it (the HUD shows AWD LOCK): the axles turn together, as the part-time trucks' do in 4WD, and with the
front and rear lockers in, all four wheels pull. Its 571 PS V8 takes it to 100 km/h in about five seconds.

Every truck's body is a real 3D model (see [Credits](#credits)), converted by `tools/cars.py` into the game's frame
(scaled to the real truck's wheelbase and width, the dense ones simplified): the game paints it any colour, cracks its
glass, lights its lamps and fits its own wheels and, under it, the car's own suspension and drive, every part joined and moving with the wheels
(`src/render/Undercarriage.js`: arms, knuckles, springs, dampers, axles, links, half-shafts, motors, steering, bars, one mesh
of 16 to 35 thousand triangles whose points follow the two parts they lie between; `src/render/Bays.js` opens the flat floor
many models are closed with around the axles, and takes out the few arms some have drawn on it), and every garage part goes on it (the
lift raises the model, the tyres grow in its arches). `tools/racks.py` measures each body's roof and bed rails, and
`tools/partmounts.cjs` where every other part goes, by rays cast at the body in a browser (`src/render/partMounts.js`):

- **The rack** is a low basket on towers that stand on the roof where it is, behind the light bar. On a pickup its legs clamp onto the
  bed's rails, braced, no higher than the cab; on the Cybertruck and the Ram, whose beds are covered, it lies along the cover, sloping
  as it does. A sports car gets a slim one, and no cans on it; the Willys, with no roof, none. Loaded, it carries jerry cans, a case,
  a jack and, where there is the length for it, the spare; an electric truck's water and cases, no fuel.
- **The snorkel** lies on the wing, goes up the windscreen pillar in two clamps and ends in a ram head over the roof's corner.
- **The light bar** follows the roof's front edge a finger above it: a slim LED bar, or four round lamps on the older trucks.
- **The winch's** fairlead is in the bumper's face, the hook drawn up to it, clear of the number plate.
- **Beadlocks** are a ring of bolts round the car's own wheels (they used to put plain black ones in their place).
- A tuned engine's bright exhaust tip is only on trucks whose exhaust the game draws, and on no electric one.

A ready-made build says only what that truck can take of it. `test/partsfit.test.mjs` holds every body to all this.

The Hummer EV's maker drew every surface twice, one skin facing out and one in, lying in each other. Simplified apart,
the two came through each other in patches, each in the other's shadow, so the side toward the sun looked camouflaged,
and the paint was torn behind the front wheels and along the bed. `tools/unskin.py` takes the second skin out of every
part and mends the paint from an earlier conversion that was whole there: 212,000 triangles where it had 361,000, and
5 MB where it had 8.4.

`tools/mend.py` puts right what converting left wrong in other models, without their sources: solid parts marked
see-through (the Bronco's hard top, most of the Huracan's trim); two-tone paint and stripes sorted triangle by triangle,
which left sawteeth of the maker's colour along the line, cut along it instead (the Suburban, the Bronco); slits torn in
the paint, closed and sewn (the M4); lamps whose triangles had gone to the paint, the trim or the windows (the Pajero, the
Unimog, the Thar, the Raptor, the Ram). It runs on what `tools/cars.py` writes, once.

The lamps are `render/Lamps.js`: a head lamp's glass is clear, the maker's reflector and bulbs behind it, lit from the bulb
and not all over; one modelled as a plain white disc is fluted. The tail lamps are red glass with ribs moulded in, over
their insides where the model has them, and glow red in the cells of the reflector.

Where the game builds a cabin into a model it cuts the model's own out (`render/TruckAssets.js`), but never the car's
outside skin: a low roof curves down into the cabin's box, and lost its middle to it.

The Thar's front is independent: each front wheel rides its own wishbones, and the springs carry each wheel alone. Its
rear auto-locker locks the rear axle by itself when a wheel spins below about 30 km/h (the HUD shows MLD LOCKED), and in
4WD the brakes hold back a spinning front wheel. The mHawk diesel pulls its 300 Nm from 1,600 to 2,800 rpm; the garage
has a remap, the mStallion 2.0 turbo-petrol and the six-speed automatic for it. The Bronco and the Wrangler have
traction control: with the lockers off, the brakes hold back a wheel that spins away from the other on either axle
(but not the outer wheel rolling further round a bend), and when every wheel spins, the engine is throttled back until
they bite, sooner while the tyres are also turning the truck. The Bronco's ten-speed automatic (as the garage's
six-speed) reads the grade: it holds its gear while a climb slows the truck, and skips straight down several gears when
it must.

### Number plates

In Sunhammer, the desert, every car carries the Emirates' number plates (`src/render/Plates.js`): Dubai's, a letter and five figures
with the city's name in Arabic and English, or Abu Dhabi's, its category in white on a red field; long or short, as the car's own
plate space takes. The number is reckoned from the driver's name and the car (`src/game/plateOf.js`), so everybody sees the same one
on it; mud and dust cover it as they do the car. `tools/plates.cjs` measures where they go on each car, front and back, and lists the
plates the models came with (their makers' jokes), which come off there; the winches' fairleads moved clear of the plates. The
lettering is drawn from outlines (`tools/plateglyphs.py`), so it needs no font.

## The sports cars

Fourteen sports cars and supercars, on real 3D models (see [Credits](#credits)), for the Konkan Coast's roads and
highway (and for anyone who wants to take a Lamborghini up a mud track): the BMW M4 CSL, the Mercedes-AMG GT S, the
Chevrolet Corvette Stingray (C8), the Lamborghini Huracán, the Audi R8 V10 plus (in a widebody kit), the BMW M3 (E30),
the Honda NSX, the Porsche 911 Turbo (930), the Nissan Skyline GT-R (R34), the Nissan GT-R (R35), the Mazda RX-7 (FD),
the McLaren Senna, the Subaru Impreza WRX STi and the Toyota Supra (A80). The lobby and the dealer list them under
**Sports cars**, with the maker's 0-100 km/h time and top speed.

| Car | Price | Layout | Wheelbase | Weight | Engine | Gearbox | Factory tyres | The maker: 0-100 km/h, top speed | In the game: 0-100, 100-0 |
|---|---|---|---|---|---|---|---|---|---|
| Subaru Impreza WRX STi (GC8) | $45,000 | front engine, all-wheel drive (40:60 through a centre diff), right-hand drive | 2.52 m | 1345 kg | EJ20 2.0 turbo flat-four, 280 PS, 353 Nm | 5-speed manual | 205/55 R15 | 4.9 s, 250 km/h | 5.3 s, 38 m |
| Mazda RX-7 (FD) | $52,000 | front-mid engine, rear-wheel drive | 2.43 m | 1325 kg | 13B-REW twin-rotor Wankel, twin turbos, 255 PS, 294 Nm | 5-speed manual | 225/50 ZR16 | 5.3 s, 250 km/h | 5.8 s, 38 m |
| Chevrolet Corvette Stingray (C8) | $75,000 | mid engine, rear-wheel drive, the Z51 package | 2.72 m | 1730 kg | LT2 6.2 V8, 495 hp, 637 Nm | 8-speed dual-clutch | 245/35 ZR19 · 305/30 ZR20 | 3.5 s, 312 km/h | 4.1 s, 36 m |
| BMW M3 (E30) | $88,000 | front engine, rear-wheel drive, a limited-slip diff | 2.56 m | 1275 kg | S14 2.3 four, 200 PS, 240 Nm | 5-speed dog-leg manual | 205/55 VR15 | 6.7 s, 235 km/h | 7.2 s, 38 m |
| Mercedes-AMG GT S | $90,000 | front-mid engine, rear transaxle, rear-wheel drive | 2.63 m | 1645 kg | M178 4.0 twin-turbo V8, 510 PS, 650 Nm | 7-speed dual-clutch | 265/35 ZR19 · 295/30 ZR20 | 3.8 s, 310 km/h | 4.2 s, 36 m |
| Toyota Supra Turbo (A80) | $98,000 | front engine, rear-wheel drive, right-hand drive | 2.55 m | 1585 kg | 2JZ-GTE 3.0 twin-turbo six, 326 PS, 427 Nm | 6-speed manual | 235/45 ZR17 · 255/40 ZR17 | 4.9 s, 285 km/h | 5.5 s, 38 m |
| Honda NSX (NA1) | $105,000 | mid engine, rear-wheel drive, right-hand drive | 2.53 m | 1440 kg | C30A 3.0 VTEC V6, 274 PS, 284 Nm | 5-speed manual | 205/50 ZR15 · 225/50 ZR16 | 5.7 s, 270 km/h | 6.3 s, 36 m |
| Nissan GT-R (R35) | $120,000 | front engine, rear transaxle, all-wheel drive (ATTESA E-TS) | 2.78 m | 1815 kg | VR38DETT 3.8 twin-turbo V6, 485 PS, 588 Nm | 6-speed dual-clutch | 255/40 ZRF20 · 285/35 ZRF20 | 3.5 s, 310 km/h | 4.0 s, 39 m |
| BMW M4 CSL | $135,000 | front engine, rear-wheel drive | 2.86 m | 1700 kg | S58 3.0 twin-turbo six, 550 PS, 650 Nm | 8-speed automatic | 275/35 R19 · 285/30 R20 Cup 2 R | 3.7 s, 307 km/h | 3.9 s, 32 m |
| Porsche 911 Turbo (930) | $145,000 | rear engine, rear-wheel drive | 2.27 m | 1215 kg | 3.0 turbo flat-six, 260 PS, 343 Nm | 4-speed manual | 205/55 VR16 · 225/50 VR16 | 5.5 s, 250 km/h | 6.0 s, 35 m |
| Audi R8 V10 plus (widebody) | $165,000 | mid engine, quattro all-wheel drive | 2.65 m | 1630 kg | 5.2 V10, 610 PS, 560 Nm | 7-speed dual-clutch | 245/30 R20 · 305/30 R20 | 3.2 s, 330 km/h | 3.5 s, 37 m |
| Lamborghini Huracán LP 610-4 | $230,000 | mid engine, all-wheel drive | 2.62 m | 1610 kg | 5.2 V10, 610 PS, 560 Nm | 7-speed dual-clutch | 245/30 R20 · 305/30 R20 | 3.2 s, 325 km/h | 3.5 s, 39 m |
| Nissan Skyline GT-R (R34) | $280,000 | front engine, all-wheel drive (ATTESA E-TS), right-hand drive | 2.67 m | 1635 kg | RB26DETT 2.6 twin-turbo six, 280 PS (about 320 in fact), 440 Nm | 6-speed manual | 245/40 ZR18 | 4.9 s, 260 km/h | 5.4 s, 39 m |
| McLaren Senna | $1,150,000 | mid engine, rear-wheel drive, 800 kg of downforce at 250 km/h | 2.67 m | 1385 kg | M840TR 4.0 twin-turbo V8, 800 PS, 800 Nm | 7-speed dual-clutch | 245/35 R19 · 315/30 R20 Trofeo R | 2.8 s, 340 km/h | 3.3 s, 29 m |

(The weights are with fuel and a driver; the game's times are from a standstill on a flat road, a little slower than
the makers', who launch on warm, rubbered-in surfaces. Every car's top speed in the game is within 6% of its maker's.)

**The 4x4s held to their real numbers** (`test/trucks-real.test.mjs`): each 4x4 was driven on a flat road against what
its maker says, or a magazine measured, and where they parted the truck was put right, not the figure:

| Truck | Real: 0-100 km/h, top speed | In the game (was) | What was wrong |
|---|---|---|---|
| Ram 2500 Power Wagon | 7.9 s (0-60 mph in 7.2-7.7 s), 166 km/h | 8.6 s, 163 km/h (199) | its 103 mph governor was missing: a 3.3 t brick ran on to 199 |
| Land Rover Defender 110 D350 | 6.4 s, 191 km/h | 6.5 s, 188 km/h (212) | its 119 mph governor |
| Mercedes-AMG G 63 (W463) | 5.4 s, 210 km/h; 100-0 in 37-39 m | 5.0 s, 207 km/h, 39.9 m (235 km/h, 48.7 m) | its governor, and it left the factory on road tyres, not all-terrains |
| Hummer H1 Alpha | 12 s (0-60 mph in 11.1 s tested), 145 km/h | 12.2 s, 142 km/h (160) | its 90 mph top speed |
| Ford Bronco 2.7, Sasquatch | 6.6 s (0-60 mph in 6.2 s tested), 161 km/h | 7.1 s, 158 km/h (196) | held to 100 mph on 35-inch all-terrains |
| Jeep Wrangler JK 3.6 | 8.2 s, 178 km/h (110-112 mph) | 8.1 s, 182 km/h | (right already) |
| UAZ Hunter Expedition | 130 km/h | 131 km/h (140) | the bull bar and roof rack's drag |

A **governor** (a truck's `vmax`) is its engine computer's: the engine is cut back over the last few km/h before it,
whatever the gearing and the tyres. The **highway (H/T) tread** is a road SUV's own, the one the G 63 comes on: it stops
and corners on tarmac nearly like a car's (the G 63 from 100 km/h in 39.9 m; tests measure 37-39), but has 70% of an
all-terrain's grip in mud, slides on wet grass and cuts on sharp rock half as often again; any 4x4 can fit it in the
garage, and the G 63 can fit all-terrains. The garage's **top speed** is now worked out gear by gear, from the engine's
power at the revs each speed takes (a tall top gear holds an engine below its peak power), up to its limiter: within
5% of what every car and truck reaches flat out, where it said 193 km/h for a Wrangler that tops out at 182.

They drive as they are built:

- **Rear-wheel drive** (the BMWs, the AMG, the Corvette, the NSX, the 930, the RX-7, the Supra, the Senna): the rear
  wheels take all the drive, the front ones only steer.
- **All-wheel drive** (the Huracán, the R8, both GT-Rs, the STi): a centre differential splits the drive between the
  axles (40% to the front on the STi, 30% on the Huracán and the R8, 10% on the GT-Rs) and a coupling holds the axles
  together, sending more of it to the axle that grips when the other spins: they pull away on gravel, grass or ice where
  a rear-wheel-drive car spins its tyres.
- **Gearboxes:** a dual-clutch box changes up with no break in the drive: the next gear's clutch takes over at once,
  and the ignition is cut for an instant while the revs drop to the new gear. Pulling away, the manual and dual-clutch
  cars use **launch control**: the clutch slips at the revs where the engine pulls hardest (fewer at part throttle) and
  takes up the drive as the car catches up with them. The M4's automatic locks its torque converter from first gear.
  **Traction control** holds the driven tyres near the slip that grips best.
- **Downforce:** the wings and the floor press the car onto the road with the square of its speed, front and rear
  separately: the Senna makes 800 kg of it at 250 km/h, more than half its weight.
- **Low:** a hand's width under the floor (12 cm): anything taller grounds them.
- **Lights:** the models' own headlamps light up at night.

**The garage** fits a road car with a road car's parts: summer performance tyres or track semi-slicks (or all-terrain
tyres for gravel, as the 911 Dakar and the Huracán Sterrato have), forged alloys, a 2" lift, a limited-slip diff, its
tuned engine and its engine swaps (the M4's S63 V8, the Corvette's Z06 LT6, the RX-7's three-rotor 20B, the Supra's
big single turbo...), the axle ratios its maker offered, its gearbox and the others a road car could take, and a roof
rack. Its tyres stay its own size (front and rear as it came). No lockers, crawl box, snorkel, armour, winch or light
bar: they are a truck's. The ready-made builds are **Track day** (semi-slicks, a limited-slip diff and the engine tuned),
**Safari** (raised 2" on all-terrain tyres, a roof rack) and **Flat out** (the strongest engine, semi-slicks and the
limited-slip diff).

Every car has its cabin and the driver at the wheel, and the steering wheel turns. The Huracán, the GT-R (R35), the
Senna, the Bronco, the Defender, the Ram, the Hummer EV, the U8, the Niva, the Suburban, the Unimog, the Willys and the
UAZ keep the ones their models came with. The other nineteen came with a cabin unfinished, half-built or empty: it is taken
out (`layout.interior.cut` and `hollow` in their `tools/cars/<id>.json`) and the game builds one, fitted to what was
measured of the car (the foot and top of its windscreen, its windows' sill, how far in its doors are) and to where the
driver sits (`src/render/Cockpit.js`), laid out as the real car's is (`src/render/CabinLooks.js`): the Thar's round vents,
grab rail and two levers; the Roxx's ivory leatherette and wide screens; the Ranger Raptor's blue seams, suede and red
mark on the wheel; the Pajero's wood and beige; the G 63's quilting, upright dash and three lock switches; the H1's great
tunnel between the seats; the Cybertruck's bare shelf and one screen; the C8's squared wheel and red bolsters; the M3's
checked cloth; the M4 CSL's carbon buckets; the 930's five dials and tan hide; the R34's meters on top of the dash; the
STi's blue suede; the cockpits of the RX-7 and the Supra, wrapped round the driver. The dash is one moulded skin with a
brow over live instruments (`src/render/Dials.js`), its stack of vents, screens and switches, a console, stitched and
bolstered seats with their belts, door cards, carpet and a lined roof. All of it is one mesh in one material
(`src/render/Trim.js`), which draws leather's grain, perforation, cloth, suede, carbon, wood and brushed metal. The
paint that faces into any cabin is lined, seen through the windows as from the seats.

**Ten drivers to choose from** (`src/game/Drivers.js`): Arjun, Freya, Tomas, Amara, Kenji, Walter, Nina, Marcus, Zoe and
Ravi, picked by their portraits in the lobby, or in the pause menu while you drive; your friends see yours, and you
theirs. Each is a person of their own build, not one man in other clothes, and sits by their own measurements, taken off
the model as it loads (`src/render/DriverAssets.js`): how far their back and their hips are from the joints inside them,
how long their hands and legs are, how high their hair or hat stands under the roof and how far the back of the head is
from the headrest. From the driver's seat the sleeves and the hands on the wheel are theirs too. Only the ones in the room
are loaded (0.6 to 1.8 MB each). `tools/people.mjs` makes them from the Rocketbox library; `tools/thumbs.cjs … drivers`
takes the portraits.

**And somebody beside you** (`src/render/Passenger.js`; pause menu: *Passenger*, or nobody): one of the same ten, belted in on their own side.
On an easy road their hands lie in their lap and they look about them, out of the window and across at you; where it is rough, or you
slide or lean, the outer hand goes up to the handle over the door and keeps hold of it until a few seconds after, the arm reached there
joint by joint. Only in your own car, and only on your own screen: friends don't see them.

**Arms' reach.** They hold the wheel with their elbows bent (to about 135 degrees), as people do: where it is far from the
seat they come off the backrest a little, then slide forward on the seat, their feet still by the pedals. The seats of the
cabins the game built are set forward on their rails for it (`src/render/Cockpit.js` forward). Nobody's arms are
lengthened.

**The driver** sits as a person does (`src/render/Posture.js`, `src/render/Person.js`): his back curved into the seat, his
shoulders easy, his elbows and knees bent. He leans and steadies his head against the bends, nods under the brakes,
bobs over the rough, looks into the corner before the car turns and over his shoulder reversing, takes a hand off the
wheel for the gear lever and to rest, works the pedals and breathes.

**The mirrors** work in every view: the rear-view mirror and both door mirrors show what is behind, each a picture
drawn from where the eye looking at it (the camera's) is reflected behind its glass (through the glass's own
rectangle, so the whole picture lands on it), set as a driver sets them. They are small pictures, drawn one mirror a
frame (every other frame on medium graphics), and only for a glass big enough on the screen to show one (the driver's
seat, the bonnet; a door mirror close by in the chase view). On low graphics they work from the driver's seat: each is drawn into a
corner of the screen before the frame is and copied from there, so that no shader has to be built for them on the road. A glass smaller than
that, and other players' cars' mirrors, are polished glass giving back the sky and the world round the truck, not a dark pane
(`src/render/Mirrors.js`). The picture is on glass of the mirror's own outline, bowed a little as real ones are
(`tools/mirrorglass.cjs` measures it). The
door mirrors' glass was found in each model (the part standing out from the side ahead of the door, its face turned
back). `python3 -I tools/cockpits/interiors.py .` measures every car (`cabmeasure.py`, `mirrors.py`) and writes its
`layout.interior` into `tools/cars/<id>.json` and `public/assets/trucks/<id>.json`. Every 4x4 has them too
(`tools/cockpits/truckmirrors.py`, the glass measured off each model the same way): the Unimog its two on each side,
the Willys its one round mirror on a stalk, and where a model has none (the Thar's mirrors, the rear-view mirror of the
Wrangler, H1, UAZ, Ranger Raptor and Pajero) a housing is built for it, on an arm or a stalk. A model's own trim with
pieces missing (the GT-R's door and pillars) is cut away or backed with sheets of the same stuff: `loose`, `fill` and `tint` in its
`interior`.

## The garage

Open it from the start screen, or press U while driving (out on the trail, fitting parts takes the truck back to
the station garage). Pick parts one by one or start from a ready-made build (Weekend trail, Rock crawler, Mud bogger,
Overlander, and one made for each of the other worlds, below; a sports car has its own: see [The sports cars](#the-sports-cars)). The truck turns on a stand in front of you with its parts on it, and the numbers show what they change
against stock: clearances, approach, departure and breakover angles, wheel travel, wading depth, the angle it tips at,
crawl ratio, power, top speed, weight and centre of gravity. Builds are kept per truck in the browser, and your
friends see your build.

**Presets for the maps** (`PRESETS` in `physics/Upgrades.js`): the ones made for the world you are in come first, under its name; each
of the others says whose it is. Each was driven round races of its world by a test driver who backs off and has another go but never
winches, beside a stock truck on road pressures (seconds; or how far it got):

| World | Preset | What it is | Race, truck | Stock | Preset |
| --- | --- | --- | --- | --- | --- |
| Frostline | Snow and ice | studded winter tyres a size up, 2" lift, rear locker | Unbroken, Thar | stuck at 58% | 389 |
| Sunhammer | Dune runner | 35" sand tyres on beadlocks at 8 psi, the most powerful engine, both lockers | The Anvil, Thar / Land Cruiser | stuck at 65% / 66% | 140 / 103 |
| Kaadu | Rainforest | 37" mud tyres on beadlocks, 6" long-travel, snorkel, both lockers, winch | The Wallow, Thar / Land Cruiser | stuck at 4% / 4% | 276 / 246 |
| Norbu La | High pass | winter tyres a size up, tuned engine and deeper gears for the thin air | The Balcony, Thar | 279 | 227 |
| Cinderback | Ash and lava | 35" all-terrains on beadlocks, both lockers, sliders | The Rift, Thar | 251 | 228 |
| Slackwater | Tidal flats | 35" mud tyres on beadlocks, snorkel, both lockers, winch | Tiger Track, Thar | stuck at 50% | 172 |
| Goliath | Open pit | 35" mud-terrains on beadlocks, 4:1 box, engine swap, both lockers | Rim Run, Thar | 558 | 427 |
| Ngurumo | Safari | all-terrains a size up, snorkel, rear locker, a plain roof rack | The Korongo, Thar / Land Cruiser | 294 / 174 | 105 / 100 |
| Inchworm Valley | Boulder line | 35" mud-terrains on beadlocks, 4:1 box, both lockers, only a 2" lift | the Inchworm, Land Cruiser at a walk | rolls at 35% | 565 |
| Cape Meridian | Highway | factory height, all-terrains on alloys, the most powerful engine, a light bar | The Flats, Raptor / Wrangler / Thar | 137 / 129 / 156 | 109 / 106 / 146 |
| Black Monsoon | Ultra Pro | 37" mud tyres on beadlocks, 6" long-travel, engine swap, both lockers, snorkel, winch | The Throat, Thar; the Slurry, Land Cruiser | stuck at 2%; 18% | 327; 153 |

(The first Safari carried fuel and a spare on its roof and went over on the Escarpment; the first Boulder line stood on a 6" lift and
went over on the Inchworm. That course still rolls trucks: of six runs in the Boulder line two got round, the Land Cruiser's.)
Road cars have one of their own for the ice: studded tyres, a 2" lift and a limited-slip diff.

Every part changes the physics, the way it does on a real truck:

- **Lift (2", 4", 6" long travel):** raises the body, the belly, the bumpers and the centre of gravity, but not the
  diffs (only bigger tyres lift those). Makes room for bigger tyres. The long-travel kit has soft springs and much more
  articulation, and leans a lot more on side slopes.
- **Tyres (27" to 46", from the factory size up to what the tallest lift clears; a sports car keeps its own):** more clearance under the diffs, better angles, they roll over bigger rocks and sink less.
  They also weigh more, add rotating inertia and gear the truck taller: 35s on stock gears are slow off the line until
  you re-gear. Tyres too big for the lift rub, and the bump stops are extended to stop them hitting the body.
- **Tread:** all-terrain, mud-terrain (more grip in mud, snow and grass, a little less on rock and road, louder) or
  bias-ply mud tyres (the most in the bog, poor on rock and tarmac), each with its own rolling resistance. A sports car
  takes summer performance tyres or track semi-slicks (the most grip on a dry road, and they let go sooner past their
  peak; hopeless on anything loose), or all-terrains.
- **Wheels and air:** the factory wheels can be aired down to 14 psi, beadlocks to 6 (a sports car's forged alloys, on
  low-profile tyres, to 26). Aired down, the footprint gets longer
  and wider, so the tyre floats over sand and mud instead of digging in, and wraps over rock; on firm ground it rolls
  harder and steers vaguely. Without a compressor you can only air back up at the station.
- **Axle gears (3.54 to 7.17), 4:1 crawl box, gearbox (sixteen, from a 3-speed manual to a 10-speed automatic and an
  8-speed truck box; a sports car has the axle ratios its maker offered and sixteen sports gearboxes of its own, from
  the 930's four-speed to dual-clutch boxes with six to eight speeds):** the crawl ratio, from 28.7:1 on a stock Willys MB to 258:1 on a Unimog with the crawl box
  (walking pace at idle, and slower). The manual gearboxes have no torque converter: no creep, and in low range the
  engine holds the truck back down steep hills.
- **Differentials:** open (the wheel with the least grip gets the power), a clutch-type limited-slip rear (always on, up
  to 2.6 times the torque to the wheel with grip, a dab of brake helps it), or selectable lockers.
- **Engine:** stock, tuned (+13% torque), or a swap (the big-block weighs 45-80 kg more over the front axle).
- **Snorkel:** the stock air cleaner is under the bonnet; water over it stops the engine (drive in too fast and the
  bow wave reaches it first). The snorkel moves the intake up to the roof.
- **Winch:** 9,500 lb with steel cable, or 12,000 lb with longer, lighter synthetic rope.
- **Armour:** skid plates let the belly slide over rock, rock sliders protect the sills.
- **Light bar and roof rack:** much more light at night; the loaded rack puts 75 kg up high, and you will feel it on a
  side slope.

### Paint and stickers

The garage's second page (`src/ui/StickerPage.js`): sixteen paints, twelve designs in two colours (stripes, a side band, blades, two-tone, rally bars, a chequered tail, a sunrise, a map's height lines,
camouflage, mountains), a number worn on a disc, plain or on a plate, and up to sixteen letters of your own along the sills. Free, kept for each car, on at once, and seen by friends in the room.

- **How old it looks**: new, used, worn or rusty. The paint fades, most where it looks up, and chips at its edges and low down, a ring of bare primer with rust in
  the middle of it, brown runs under that; what is stuck on goes with the paint under it. Only looks: nothing breaks sooner.
- **A look is a short code** (`src/game/Stickers.js`): `5-f2f0ea-c9382b-1-27-NIGHT OWLS`, its age twenty a step on the first number. The room passes on nothing that isn't one (`server/rooms.js`).
- **It is drawn in the car's own metres** (`src/render/Stickers.js`) on one sheet: the left side, the right side, the car from above. Where the door begins and ends is measured on the car itself, with whatever
  stands in front of the paint (a strip, a step, a handle) counted out, so that a number sits on the door and the words clear of the trim.
- **The paint's own shader lays it on**, under the dust and the mud, and as vinyl: it doesn't shine like the metal flake round it.

## The weather

Esc > Weather: Clear or Rain. In an online room the weather is everyone's: whoever changes it changes it for the room,
and whoever joins gets the room's (a room that has none yet takes theirs), as it has been for a while: the ground
already wet in the rain. Started in the rain, it has been raining a while too.

- **It comes on and eases off** over some ten seconds: the sky closes over low and grey, the sun all but goes, the haze
  thickens and the colours dull; the rain falls round you in streaks (`src/render/Rain.js`: one mesh, the drops hanging
  in the world as you drive through them, slanting past at speed, none in the cab), and you hear it, a hiss all about
  and in the cab a drumming on the roof; the birds stop.
- **The ground gets wet** over some twenty seconds of rain, and stays wet after it: once the rain stops it dries over
  some four minutes, as a shower's ground does in the sun and the wind, slick all the while (the physics' grounds part
  way between dry and wet as it wets and dries, `src/physics/Surfaces.js` wetSurfaces). Wet through, earth's peak grip
  drops to about four fifths of dry, as a wet earth road's does (0.55 against 0.68), so a Thar braking from 54 km/h
  stops in 19 m where it stopped in 16; turf is slicker still (21 m against 15), but not the ice a locked wheel sliding
  on wet grass finds; rock and tarmac carry a film of water (tarmac 18 m against 14, about as wet asphalt's grip, 0.50
  against 0.65, would have it); the loose top of earth and grass turns to a soft mud a spinning tyre digs through
  faster; mud is softer and deeper (ruts 9 cm where they were 7.7); damp sand is firmer, the water binding its grains
  (ruts 6.6 cm where they were 10.8). Sand at the water's edge is damp whatever the weather: on a beach, a sand bar or
  a lake's shore, from the waterline up 0.6 m (as it is drawn wet) it is the rain's damp sand (`sand`, `src/world/World.js`):
  a Ranger sinks 7 cm in it where it sinks 11 in the dry sand above, its rolling resistance coasting from 5 m/s is 0.15
  against 0.21 (loose sand's is 0.15 to 0.3), and flat out from a standstill it covers 30 m in 6 s against 19. Drive
  the firm strip along the water, as the US Army's trials on beach and desert sands found (wet sands more trafficable
  than dry to moist ones: [Waterways Experiment Station, TM 3-240, 15th supplement, 1959](https://apps.dtic.mil/sti/tr/pdf/AD0218089.pdf));
  under the water, saturated, it's as soft as dry again. No dust comes off the tyres; at speed they lift the water off the ground in a
  fine spray hanging low behind each one, thickest off a road's film of water, brown off bare earth, and fling drops
  of it off the tread (`src/render/Effects.js`), and you hear them hiss on it.
- **The ruts fill:** over a minute and a half of rain the water stands in a worn track's ruts on its bare earth and
  mud, along about half their length in puddles 3 to 13 m long, up to two thirds of the rut's depth (5 to 6 cm on
  the whole, 11 at most; a pothole in the rut under it fills first). It is real water, the same the ground draws
  (`src/world/Worn.js` rainWater): a tyre driven into it splashes it up and out to the sides, brown with the earth
  stirred up in it, with a splash you hear. After the rain the puddles soak away and dry over some six minutes.
- **It looks wet:** all the ground darker and glossier, grass and rock too; on bare earth and mud the water stands
  along the ruts and in the deepest hollows of its relief, and in puddles where the ground lies low and level (none on
  a slope, which the water runs off), and while it rains the drops ring it (`src/render/Terrain.js` uWet, uPond,
  uRain); the rough track's holes hold the rain anyway. After the rain the sky clears and the ground stays dark and
  glossy, the puddles shrinking as it dries.
- **On the truck:** the mud on it stays wet and the rain rinses the dust off (the mud too, slowly); beads of water
  gather on the glass, on the windscreen again behind the wipers, which keep going (`src/render/TruckModel.js`).

## The physics

Everything that makes off-roading off-roading is simulated, not faked:

- **Chassis:** a 6-DOF rigid body with an inertia tensor, gravity, air drag, and collision points on its hull: the
  belly can get high-centred on a rock, the roof lands on the ground when it goes over.
- **Beam axles:** each axle is a heavy unsprung body with its own heave and roll. When one wheel climbs a rock the
  other is pushed down (articulation), and the wheels stay square to the axle. Leaf springs sit inboard of the
  wheels, dampers are stiffer in rebound than in bump and digressive (past 0.25 m/s, a wheel thrown up a log and not
  the body leaning, their force rises at half the rate, as modern valving lets a sharp bump through), limit straps stop the droop, bump stops are progressive (5 cm of
  rubber, less where there is little travel), and
  there are anti-roll bars at both ends (most 4x4s have one at the back too: 60% of the front's where a truck's spec
  gives none). The front one can be disconnected for more articulation at the cost of more lean.
- **Each car's own suspension** (`src/physics/Suspension.js`): the kind its maker built, pinned where such a one is, for
  the physics and for the parts drawn under the car alike, so what you see moving is what you drive on.

  | | Front | Back |
  | --- | --- | --- |
  | UAZ Hunter | beam axle on coils, two leading arms and a rod across | beam axle on three-leaf springs |
  | Chevrolet K20, Willys MB | beam axle on leaf springs | the same (a Willys': under the axle) |
  | Lada Niva | wishbones, the coil on the lower arm | beam axle, four links, a rod across, coils |
  | Ranger Raptor | long forged wishbones, coil-overs with reservoirs | beam axle, four links and a Watt's linkage, coil-overs |
  | Land Cruiser 200, Prado | wishbones on tall knuckles, coil-overs | beam axle, four links, a rod across, coils; KDSS |
  | Defender | aluminium wishbones, air springs | integral link, air springs |
  | Pajero | wishbones, coil-overs | links and trailing arms, coils: no beam |
  | Ram Power Wagon, G 63 | beam axle, long radius arms, a rod across, coils | beam axle, links (the G: long arms), a rod across, coils |
  | Unimog | portal axle on a torque tube, a rod across, coils | the same |
  | Thar; Thar Roxx | wishbones, coil-overs | beam axle, five links; the Roxx: a Watt's linkage |
  | Wrangler | beam axle, four arms and a track bar, coils | the same |
  | Bronco | forged wishbones, coil-overs with reservoirs | beam axle, five links, coil-overs |
  | Hummer H1 | A-arms, geared hubs, the brakes inboard on the diff | the same |
  | Hummer EV, Cybertruck | short and long arms on tall knuckles, air springs, a motor between them | wishbones, air springs, a motor |
  | Yangwang U8 | wishbones, hydraulic struts linked end to end (DiSus-P) | the same |
  | M4 CSL; M3 (E30); 911 (930) | struts: on two links; on crescent arms; on torsion bars | five links; semi-trailing arms on coils; on torsion bars |
  | AMG GT S, C8, Huracán, R8, NSX | aluminium double wishbones, coil-overs | the same |
  | Senna | wishbones, dampers linked across and along, no anti-roll bars | the same |
  | R34, R35; RX-7, Supra; STi | links; wishbones; wishbones; struts | links; wishbones of links with a trailing one; struts on two links and a trailing one |

  From the pins follows how each wheel moves, worked out once for a car and a lift (`WheelPath`, `beamPath`):
  - *Camber:* on two arms a wheel leans in 1.2 to 2.8 degrees for each 10 cm it rises (3 on a strut, 4 on a semi-trailing
    arm), so the outer tyre stays nearer upright as the body leans; a beam axle's tyres stay square to the road. A tyre leaning
    out of the turn holds a little less, a wide low one most, and one that leans is pulled the way it leans.
  - *Roll centre and jacking:* as a wheel rises its footprint moves out, and by that leverage part of the road's sideways push
    goes into the body up the arms (a roll centre 3.5 to 9 cm over the road in front, 8 to 16 at the back), the outer side
    held up, the car lifted a little: the 911's most. A beam axle takes it at its rod, its Watt's linkage or its springs'
    eyes, 40 to 85 cm up: it leans less for the same bars.
  - *Steering by itself:* links that swing unequally turn a back axle up to half a degree as it twists, semi-trailing arms toe
    their wheels in, a rod across swings the axle a few millimetres sideways. A Watt's linkage doesn't.
  - *Springs:* air and hydraulic ones stiffen as they are squeezed; a leaf pack holds back a few per cent of its load by its
    leaves rubbing.
  - *Linked:* the Land Cruisers' KDSS, the Senna's and the U8's dampers hold the body in a turn and let go when one axle twists
    against the other.
  - *Anti-dive and anti-squat:* part of a braking or driving tyre's pull goes through the links, not the springs (20% on
    struts, 25% on wishbones, 30% on leaves, 35 to 45% on links and radius arms in front; 50 to 60% at the back).

  A lift raises the arms' pins with the frame up to 5 cm and drops them on brackets past that. The kinds are the real cars', from
  makers' press packs, manuals, parts lists and road tests; where the pins sit is placed to fit each car's track, tyre and
  frame, with the roll centre and camber gain such a suspension has.
- **Measured against real trucks** (a test driver on the flat, `npm test` keeps them to it):

  | | Trucks (off-road) | Sports cars | Real |
  | --- | --- | --- | --- |
  | Bounce (ride frequency) | 1.2 to 1.7 Hz (the Unimog 2.0) | 1.2 (M3 E30) to 2.4 Hz (Senna) | 1 to 1.5 Hz SUVs, 1.2 to 2.5 Hz sports cars |
  | Damping (share of critical) | 0.2 to 0.3 | 0.24 to 0.29 | 0.2 to 0.4 |
  | Body roll in a turn | 6.9 to 8.9 degrees per g | 1.8 to 4.5 | 5 to 8 SUVs, 1.5 to 4 sports cars |
  | Nose dive braking at 0.8 g | 1.8 to 2.9 degrees | 1.2 at 1.3 g | 2 to 4 degrees |
  | Squat launching flat out | 1.4 to 1.7 degrees | 0.7 | 1 to 2 degrees |

  Each truck's anti-roll bars were set by driving it round a steady turn: 7.5 degrees of lean per g for the modern
  4x4s and pickups, 7 for the wide, low Hummer H1, 8.5 for the old, tall or narrow ones (the Unimog, the UAZ, the
  Willys, the Niva). They had been leaning 8 to 10.6. Set again once each car had its own roll centres: the beam-axle trucks'
  bars came out 40 to 65% softer (the Unimog needs none, the Willys only its leaves' twist), the others' 10 to 25% stiffer.
- **Each on its own suspension** (`src/physics/trucks.js`). Published figures where there are any: the Bronco's 222 and
  259 mm of travel (Ford), the Hummer EV's 13 inches (GMC), the H1's 3.5 up and 4.5 down (AM General), and the factory
  springs of the M3 E30, the R34 V-spec, the R35, the Supra and the C8 Z51 as owners and tuners list them, at the wheel.
  The rest are set by how such a car rides. All fourteen sports cars had the same 13 cm of travel and were on their bump
  stops after 1.5 cm of it: now 12 (the Senna) to 19.5 cm (the STi). Over an 8 cm ridge at 30 km/h an M3's body is hit
  with half a g where it was hit with a whole one.
- **Logs** (`layLogs`, `src/world/World.js`): the trunks across a graded trail and the logs of its corduroy roads are
  rigid and straight, lying as the ground under them lets them, and the tyres stand on the very trunks drawn
  (`src/render/Roots.js`), on wood: slick in the rain. (They were bumps in the ground's height: over mud a tyre pressed
  the log down as it does mud, and stood hub-deep in the one drawn, which hung over the hollows like a rope.)
- **The width of a tyre:** on firm ground the inner and outer edges of its tread feel it too, and a step beside it
  presses its sidewall and pushes it off. Soft mud closes round its shoulders.
- **Under the truck:** the diff housings and spring plates hang below the axles and touch the ground (a rock between
  the wheels stops the truck on its diff), the belly and the bumpers ride on the body. Soft ground gives way under a
  diff by the same pressure-sinkage law as under a tyre: sunk in ruts deeper than its clearance, a truck ploughs a
  groove through the hump of mud between them with its diffs (it used to hang on that mud as on a rock, which is what
  stopped a stock Thar at the same deep-mud spots in the taiga: driven by the bot, it now gets through all 18 starts of
  its two rallies, from 7). Its belly, broad and flat, still rests on the mud when it sinks that far: high-centred.
- **Tyres:** each tyre finds the ground with rays around its tread, so it meets a ledge on its front face and climbs
  it. It is a radial spring. Its grip comes from a transient model (bristle deflections with relaxation lengths,
  combined slip on a friction ellipse, load sensitivity): a parked truck holds on a slope instead of creeping, and
  wheelspin or braking eats cornering grip.
- **Drivetrain:** engine torque curve, idle governor and rev limiter. A torque converter with stall multiplication
  and a lockup clutch feeds the automatic; the manual gearboxes have a clutch (worked for you: it slips to pull away
  and opens rather than stall). Then a two-speed transfer case, part-time 4WD and open, limited-slip or locked
  differentials. They are solved as exact constraints every substep. So with open diffs the wheel in the air or on
  ice gets all the power and the truck sits there, and locking the diffs gets you out. In low range the truck crawls
  at idle and a manual holds it back downhill. The sports cars drive the rear wheels alone, or all four through a
  centre differential that splits the torque between the axles and a coupling that limits their difference (the G 63's
  centre diff locks solid); a dual-clutch box shifts with no break in the drive, a launch control holds the clutch at
  the engine's strongest revs pulling away, and their wings and floors press them down, front and rear, with the
  square of the speed.
- **Trees and things in the way:** a trunk meets the truck stiff, as its crumple zones do, so a heavy truck stops in
  a short crush instead of sinking into the tree, and the trunk rubs past rather than being climbed. Whether it gives
  way is the bending the truck puts on it (each push times its height up the trunk) against what green wood of that
  thickness takes: young trees and banana plants snap at walking pace, a coconut palm, rubber tree or birch goes to a
  truck at town speeds (a heavy one sooner), a dead snag easily, and the big pines, mango trees and forest giants
  stand. It falls the way it was pushed, its stump left standing. Young trees grow along the trails' edges and in the
  woods round them; fences, trail markers and signs line the trails, barrels, crates and woodpiles stand by the
  buildings, and each goes flying when hit. What is knocked down stays down, for everyone in the room.
- **Torque twist:** the propshaft's torque rolls the axle housing against the frame. Under power the right rear tyre
  goes light (with an open diff it is the one that spins: the classic one-wheel peel) and the engine rolls the body
  the other way.
  Only a beam axle: an independent one's diff is bolted to the body, which takes both twists at once, and they cancel
  (the sports cars used to turn slowly off their line flat out, the Senna by 50 degrees over ten launches; now they run
  straight).
- **Mud:** deep, and it lets a truck down into it. Ordinary mud takes a stock truck's tyres 10 to 15 cm down; the soft
  mud in the middle of a mud field 25 to 40 cm, and a named bog's heart to the belly, which then rests on the mud,
  spreads the truck's weight and drags. A sunk tyre has a wall of mud ahead of it: in soupy mud it shoves that aside as
  it rolls and wades on, in firmer mud it has to climb it. Spin the tyres and they dig, fast: in two-wheel drive a
  stock Ranger floored in soft mud spins one rear wheel up, is 40 cm down on it in two seconds and sits on its belly
  going nowhere; in low range on all four it wades 20 m on in ten. Held fast, a driver revs up and drops the clutch to
  break the tyres loose (the automatic clutch used to sit slipping at 1,200 rpm for ever). Soupy mud runs back into the
  ruts behind you over a quarter of a minute; firm mud keeps them. A track through it has a firmer bottom, trodden down
  by years of tyres, so the ruts hold a truck that the mud beside them would swallow, and a track that climbs has
  drained to bare earth. Bow waves come off the nose, sheets and clods off the tyres, and a crown of it where a wheel
  drops into a hole (`src/physics/Vehicle.js`, `src/world/Deform.js` shove, settle; `src/render/Effects.js`).
  **Where to find it:** every region but the dry canyon has a named bog near its station (Kashid Bog, Bearwood Quagmire,
  Cattail Mire, Korlai Mudflat, Black Cotton Flat...): all on the map to be driven to or set down at.
- **Ground:** 11 surfaces (grass, dirt, gravel, rock, mud, sand, snow, road, riverbed, ice, and Kerala's tea), each
  with its own grip and force curve. Firm ground peaks then falls off. Loose ground keeps pulling at high slip, and in
  it the tyre sinks to the depth its contact pressure can hold up (pressure-sinkage). A spinning tyre digs itself
  deeper. On firm earth, grass and gravel it digs too, through the loose layer on top: held on the spot and floored in
  low range, a Thar's tyres dig 1 cm into earth in 3 s and 5 cm in 9 s (6 cm at most), less into gravel, and only a
  couple of centimetres into grass, whose turf holds (the soil shows where they tear through it). A tyre that is
  rolling moves on before it digs, so pulling away and driving leave the ground as it was; a truck stuck and spinning
  sinks into its own holes (`src/physics/Surfaces.js` loose, dig). The soil sinks under the load a tyre carries, not
  under each jolt of it, so a fast truck doesn't hammer itself into its own ruts; wet mud also drags harder the faster
  you plough through it. And wet mud takes time to give: the longer a tyre presses a patch, the deeper it goes. Rolled
  over at a walk or faster, the mud has no time to squeeze out from under the tread, and the truck rides higher than
  it would sink standing (in deep mud a Thar crawling through leaves ruts about 30 cm deep, and stands 38 cm down when it
  stops); stopped, it settles into its own footprints, and a bog's peat goes on creeping under it as its water drains.
  So keep moving through a bog: a Thar stopped there a minute crawls out at 40% throttle less
  than half as far as after a short stop, and needs more to break free (`src/physics/Surfaces.js` rate, creep;
  sinkage that grows with the time under load, as a soil bin study found compaction does, and as saturated soils
  settle while their water drains and peat creeps). Ruts stay in the ground for the next truck (where soft ground meets firm, a rut runs out up a
  ramp), and friends' trucks press their ruts into your ground too. Ruts steer a truck, as real ones do: the ruts
  trucks press into soft ground, and a worn track's baked hard (or in sand or snow; not its old ruts in mud, where
  water stands and their walls slump). A tyre has a little play in a rut, which is wider than its tread. Pushed off to
  one side, it rides up the rut's wall, and the wall pushes it back. The deeper the rut, the harder the push (up to
  0.6 of the tyre's load, about the steepest slope of a 12 cm rut's wall), until the tyre is over the top. So a truck
  in ruts, its own or another's, follows them against a little steering, and the rear wheels drop into the front ones'
  ruts. In slick mud a firmer turn climbs out. On firm ground the tyres grip well enough to climb out at a crawl with
  a moderate turn, but at speed a nudge of the wheel leaves the truck running on in a worn track's ruts. Each tyre
  reads the rut it is rolling into, half a metre ahead of where it touches the ground, and is drawn into it the more
  the faster it rolls (`src/physics/Vehicle.js`, rut walls; the ruts across a tyre: `src/world/World.js` rutsAcross).
  A tread packs with sticky mud as it rolls through it and grips the less as it goes over to a slick: an all-terrain's
  fine voids the most (up to 16% less grip), a mud-terrain's open ones half that, a bias-ply mud tyre's paddles the
  least, road tyres a third. Turned faster than it clears itself (4 m/s of tread for an all-terrain, 2.6 a
  mud-terrain, 1.8 a bias-ply) it flings the mud out, and on firm ground it scrubs out within a few dozen metres.
  Driven through mud at a steady pace a tread stays about a third packed; crawled through it, it packs full, so a
  truck crawled into a bog has less to pull it out with when it is floored (keep the wheels turning). The tyre is
  drawn so: its tread filled level with mud in a smooth band, the lugs showing again as it clears
  (`src/physics/Vehicle.js` clog). A map's mud can be deeper than its kind (`deepMud`, Bearwood Taiga's 1.7 times as
  soft, as a logging track in the thaw): the tyres go down half as far again, to 0.52 m at most, and a truck wallows
  through at half the speed, flat out in low range (at part throttle in high a UAZ sits in its own holes). It is that
  deep on the level and in the hollows, where the water stands; a bank drains, its mud a slick skin over firmer
  ground, so from a grade of 6% to 16% it thins to its kind's (`src/world/World.js` softness, deepAt). Water stands
  along most of the length of its tracks' worn ruts, not in stretches, and its mud has a skin of water that catches
  the light at a glancing look, as standing water anywhere does (dull, the two read as dry dark earth). (Ruts worn
  deeper there, up to 18 cm, left a stock UAZ hung up on the hump between them on both its rallies: they are as deep
  as anywhere's mud.)
- **Tyres:** each tyre is drawn pressed flat where it meets the ground, by as much as the load deflects it in the
  physics, its sidewall bulging out beside the flat patch, so an aired-down tyre on rock squats on it instead of the
  rock showing through a round tyre; and it cakes with mud in mud, snow, sand and wet riverbeds (more when it spins),
  in clumps thicker on the tread, washing off in water and flung off on firm ground as the tyre rolls (gone in a few
  hundred metres), and the rim with it, packed into the barrel and round the lip, dull where it lies
  (`src/render/TruckModel.js` tyreMaterial, rimMaterial, flexTyres). Behind each rim's spokes are the brake disc and its dust
  shield, and the tyre's beads sit under the rim's lip, so nothing behind the wheel shows through it. The tread is
  moulded as a real one is, each block a little smaller on top than at its foot: an all-terrain's two rows of blocks
  down the middle, each side's half a pitch behind the other's and slanted against it, its shoulder blocks long and
  short by turns, the long ones stepping down onto the sidewall; a mud-terrain's big slanted blocks with open voids
  between them and its shoulder lugs long and short by turns (`src/render/TruckModel.js` tireGeometry; it was a grid
  of square bricks, a stack of them seen from the wheel camera).
- **Water:** buoyancy and drag on the hull, extra rolling resistance, and the air intake: water there chokes the
  engine (on Cosmetic damage it keeps running on a third of its power; on Forgiving and Realistic it stops until it
  is out again). The water lifts the hull in the middle of its part under water, so a truck deep enough to float sits
  level: heeled over, its low side, deeper in, is lifted back. Drag meets the area the flow does (the front going
  ahead, the side going sideways), so a truck driven into a pond pushes a bow wave and slows hard, nose down.
- **Hot brakes:** all a brake takes from the truck goes into its disc or drum as heat (each sized for the truck: a
  Wrangler's front discs 10 kg, a Ram's 17), and leaves it to the air, faster the faster the wheel turns, and by
  glowing. A hard stop from 100 km/h warms the front discs by 45 to 60 degrees. Past their limit the pads fade: a 4x4's
  from 380 C, down to four tenths of their grip by 680; drums (the Willys all round, the UAZ, the Suburban, the Niva
  and the Thar at the back) from 270; a sports car's from 500, the M4 CSL's and the Senna's from 650. So ten hard stops
  one after another leave a G 63 taking longer to stop, and a truck held on its brakes down a long ghat loses them,
  where a low gear lets the engine hold it with the brakes cold. Hot discs glow a dull red behind the spokes from about
  500 C, cooked pads smoke at the wheels, and the game tells you, once a descent, to change down. A ford puts them out
  (`src/physics/Vehicle.js` brakeHeat, `src/core/Game.js` hotBrakes; `test/brakes.test.mjs`).
- **A wet road at speed:** a tyre has to press the rain's film out from under its tread, with less time to the faster it
  rolls. Up to about 50 km/h it grips as wet tarmac does at a walk; from there the film lifts more and more of it, as it
  nears the speed it would plane at, which goes with the root of its pressure (Horne's equation: 94 km/h at 32 psi for a
  smooth tyre; its grooves carry the water off to well past that). A Thar from 100 km/h stops in 64 m where it took 46
  dry; from 140 on semi-slicks an M4 CSL takes 116 m against 59, a G 63 on its road tyres 111 against 81. Aired down for
  the dirt, a tyre planes sooner.
- **In the air** the wheels' own spin is all a driver has: the throttle spins them up and lifts the nose, the brakes stop
  them and drop it, so a jump can be levelled (what the wheels take, the body gives the other way; and they lean it as
  it swings round, as any spinning wheel does).
- **Wet brakes:** water deep enough to reach a brake (40% of the tyre's radius up, with what the tyre throws up inside
  the wheel) wets it, and a wet brake gives two fifths of its dry torque until it dries. The US standard's
  water-recovery test ([FMVSS 105, S5.1.5](https://www.law.cornell.edu/cfr/text/49/571.105): 2 minutes at 5 mph
  through a 6 in trough, then five stops from 30 mph at 10 ft/s2) lets the first four stops take up to 150 lb on the
  pedal against a dry 10 to 60 lb and wants the fifth back within 45 lb of dry; owners' manuals say the same (apply them
  a few times to dry them). The heat of braking dries them (four stops from 30 mph leave a front brake a few per cent
  wet), and slowly the wheel's turning. Run that test here and a Ranger's stops from 30 mph go 34.2 m, 26.9, 24.3, 23.2,
  22.7 against 22.1 m dry; through 8 cm of water they stay dry, and the H1's big wheels keep its discs above 6 in
  (`test/wetbrakes.test.mjs`). Out of the water a hint says so.
- **River current:** a river runs down the slope of its surface, as fast as water that deep runs down that slope over
  stones and boulders: Manning's equation with the roughness Jarrett measured on steep stony streams (n = 0.39
  S^0.38 R^-0.16, R in feet, slopes 0.2 to 4%, as the [HEC-RAS manual](https://www.hec.usace.army.mil/confluence/rasdocs/ras1dtechref/6.6/basic-data-requirements/geometric-data/energy-loss-coefficients)
  gives it): the steeper and shallower, the rougher, so a steeper bed hardly runs faster (`src/world/World.js`
  currentSpeed, flow). Ankle-deep water over the stones runs at about half a metre a second, a knee-deep ford at 1
  to 1.3 m/s (the Kundalika ford at Kundalika Rocks, 1.3; the Bearwood ford, 1.3), the Deep Ford, 1.2 m deep, at 2.2,
  a river's channel at 3. A lake, the sea and the puddles lie level: still. The truck's drag in the water is the water
  going past it, its current less the truck's own way through it: on the hull, and on the wheels, each tyre's side a
  disc as deep as it is in, which is all the current has to push on before the water reaches the floor. Side on to
  the flow the body's drag coefficient is 1.4 (a flooded vehicle's, 1.2 to 2.0, in the University of New South Wales
  Water Research Laboratory's flood tests, [WRL TR2017/07](https://www.unsw.edu.au/content/dam/pdfs/engineering/civil-environmental/water-research-laboratory/publications/WRL-TR2017-07-Vehicle-Stability-Testing-for-Flood-Flows.pdf)).
  So once the water is over the floor, lifting the truck and taking the weight off its tyres, a light truck goes:
  a 2 t Ranger, Wrangler or Thar stands on its brakes in a knee-deep ford running at 1.3 m/s, the Thar starts to
  slide in 0.9 m at 1.7 m/s, and in the Deep Ford's 1.2 m at 2.2 m/s all three are carried off downstream at a
  couple of metres a second; the 3.3 t Bruiser and 3.65 t H1 are pushed but get across, the 6.2 t Rhino stands
  (`test/current.test.mjs`). That is the real thing, if anything on the safe side: in WRL's tests a 2.4 t Nissan
  Patrol, its cabin sealed, lost grip fast once the water was over its floor (0.45 m) and floated off its wheels at
  0.95 m, and the US National Weather Service's warning is that
  ["just 2 feet of rushing water can carry away SUVs and trucks"](https://www.weather.gov/safety/flood-turn-around-dont-drown).
  The bow wave and the wake are the water going past, so a truck stopped in a river heaps the water up on its
  upstream side; a hint says how fast the water is running when it's pushing you.
  And you hear the rivers: the running water about the truck, out to 40 m, a rush and babble over the stones the
  louder the faster it runs (as the square of its speed, 2 m/s as loud as it gets) and the nearer, brighter the faster,
  with a low roar under it where it runs fast and rough (riffles and rapids over 2 m/s); lakes, the sea and puddles lie
  still and silent (`hearRiver`, `src/core/Game.js`; `src/audio/Audio.js`). In the cab it's muffled. The splash of
  the truck in the water is the water going past it too: stopped in a ford, you hear the river rush round the wheels.
- **Tyre tracks:** every tyre leaves its track in the ground it rolls over: soil and forest floor pressed darker,
  grass crushed browner and its tufts laid flat the way the truck went, mud smoothed and wet, sand and snow crisp,
  with the lugs of the tread printed across it (chevrons down the middle, staggered blocks on the shoulders), smeared
  where a tyre spun or slid, and the track's edges and the lugs lit in relief. A tyre caked in mud prints dark muddy
  treads onto firm ground out of a mud hole, even onto rock and tarmac, fading as it sheds the mud over a few hundred
  metres, and a big clod thrown up lands as a splat that stays. Friends' trucks leave theirs too. The tracks are a
  picture of the ground round your truck, 6 cm a pixel (12 on Low graphics), that each wheel is stamped into as it
  rolls, on the GPU; it reaches at least 32 m every way round the truck, and as you drive on, the ground left
  farther behind is wiped for the ground ahead (`src/render/TrackMap.js`). (The tread's lugs are reckoned by how
  far each tyre has rolled, which the picture holds with the way it was going: one lug after another round any bend.
  Reckoned by where a point lies along the way the tyre rolled, the least change of heading swung them by several lugs,
  and a bend up close was swirls, like the lines on a map. In dry sand the print is soft and broken, in snow it is crisp.)
- **What the tyres throw up:** a spinning tread flings clods and wet drops of mud along its tangent at its speed round
  the hub (a rolling one sheds some in mud), and wet mud in sheets off a spinning one; a tyre sunk deep in mud shoves
  lumps of it out ahead and to the sides, and splashes the muddy water standing in its rut; dry sand flies as sand
  (`Effects.sand`): a fan of grains off the tread, a sheet pushed out sideways by a tyre that slides, a bow wave ahead of
  one that ploughs, and the fine part hanging behind in billows that drift with the wind and run off down the slope.
  Nothing in it is water: on the camera's glass it lies as dry dust and blows off (any pale grain was taken for a clean
  drop, and the desert rained). A rut in dry sand slumps to the 33 degrees sand lies at; damp sand holds its walls; a tyre spun on grass tears up turf, lumps of the soil under it, some with the grass on top (green lumps, they
  were, shaped like clover leaves). Each clod is a lump with a rough, uneven outline, grainy, as earth is. On dry ground the dust rolls up behind in a plume that thickens with the speed, billows up and drifts out
  over the verges, hanging in the air for seconds (most of it from the rear wheels; a damp map's earth, the taiga's,
  raises little: its `dustiness`). It used to be a few faint puffs, hardly there at 80 km/h.
  A sheet of wet mud is a thick, smooth, ragged splash that comes apart into gobs and drops as it flies (it was torn
  into thin strings, and up close a wheel's worth of them read as curled ribbons).
  The mud and dust are the
  colour of the ground of the map you are in, as are the mud caked on the tyres and on the paint (the taiga's dark
  peat, the coast's red laterite; in the open world they change as you drive from one map into the next: they were the
  start map's everywhere, so the taiga's trucks threw red clods). The tyres throw it up the bodywork in a fan round
  each wheel arch, longest behind it, and along the sills and low at the ends, in splashes with crisp edges that run
  down where it is wet, its edge wandering up and down along the truck. It used to be a soft brown shading along the
  bottom of the paint. Fresh mud on the paint is wet, dark and shining, and dries pale and dull out of the mud in a
  couple of minutes; above the mud caked low down, drops of it are spattered higher up the sides (but not on the cab's
  own panels seen from the driver's seat, which are painted as the body is). The glass gets it too (it used to stay
  spotless on a truck caked in mud): the side windows spattered like the doors below them, the back window filmed over
  with what the wake sucks in behind the truck. Mud flung off the front tyres spinning in mud, or thrown over the
  bonnet out of mud or water driven into fast, lands on the windscreen, thickest low down and up its sides, with drops
  and runs above. Once it lands in their arcs the wipers come on and sweep while it keeps coming, each sweep clearing
  two arcs but for a smear the washers rinse off in a few seconds. The mud they push piles up at the ends of their
  sweep, and outside their arcs it stays until water washes it off. From the cab the mud on the glass is dark
  against the light and the wipers' blades sweep across. Which of a car's glass is its windscreen is told by where it is
  and which way it faces (`windscreenOf`, `src/render/TruckAssets.js`), however far back it lies: a GT-R's was half taken
  for a side window, with a row of teeth where the halves met, and a Cybertruck's wholly. On dry ground (earth, gravel, sand: hardly on grass or
  tarmac) dust settles over the paint and the glass the faster you drive, a film the paint shows through, paler than
  the earth it rose from (the map's own, the coast's red laterite), thickest low down, round the wheel arches and on
  the back, where the wake sucks it in, and thickening over a kilometre or so of dusty track; water washes it off and
  mud cakes over it (a clean truck used to stay clean however far it drove the dirt roads). Friends' trucks get muddy
  and dusty too, reckoned on your machine from the ground under them (it isn't sent; they used to stay clean). All of
  it is lit by the whole of the sky's light (the ground gets most of its sky light from the sky's environment map,
  which the particles don't have; given only what was left to the hemisphere light beside it, a clod flew off nearly
  black). In water each tyre raises a crown of it as it drives in, throws a rooster tail off the tread and a curtain out
  to either side, the nose throws one off each corner, thin sheets that tear into strings and then to fine drops and
  mist as they fly (they were a cloud of white pills, each drop as big as an egg), and a lace of foam and ripple rings spread behind on the surface as it is drawn. All of
  it is lit by the sun and the sky (render/Effects.js), and you see it round your friends' trucks too.
- **Water washes:** driven through a ford, the mud comes off the paint, the tyres and the glass, the harder the deeper
  the water and the faster you go, and as high as it is thrown: a slow wade leaves it on the doors. A river's bed is not
  mud to pick up (it was: a truck came out of a river muddier than it went in).
- **On the camera's glass** (Settings, *Mud and water on the screen*; `src/render/Splats.js`, `src/render/Lens.js`): the
  mud the wheels fling spatters the edges of the picture, runs, dries and crumbles off; water leaves drops, each a little
  lens with the picture upside down in it, that run down and dry, and now and then a slosh streams down the sides. The
  middle, where you are looking, stays clear, and water washes the mud off. From the driver's seat it is on the
  windscreen instead.
- **Where grounds meet:** the edge between grass and bare earth, earth and mud, or meadow and forest floor wanders
  as it does on the ground. Each map's grounds are laid out on its grid (1 m on the small maps, 2 m on the big world),
  and each pixel was drawn from the four cells round it, so every edge stepped along the grid in straight runs and
  right-angled or 45° elbows, plainest in the patches of bare earth beside a trail. Now the point is shifted first, in
  a noise a couple of cells across and a finer one near by, by up to about a cell (no further than the physics blends
  one ground into the next), and the grass's tufts and the ground's tint keep to the same edges
  (`src/render/Terrain.js` cellAt).
- **No stamped pattern:** each ground's scan covers 1.5 to 5 m, and repeated in one lattice it read as a stamped
  pattern across a mud field or a meadow (the mud's dark leaves in rows), seen from the cab or from above. Within
  50 m the ground seen from above is now laid out in a triangular grid of cells about a metre and a half across, each
  with the scan turned and shifted its own way, the three cells about a point blended (Mikkelsen's hex-tiling, JCGT
  2022), the brighter copy favoured so the blend keeps its contrast; its relief is turned with it. Nothing lines up
  any more. Farther off, the scan over a tile three and a half times the size mixed in breaks it up, as before
  (`src/render/Terrain.js` gTop; at High graphics: it reads each scan three times).
- **Wet mud:** mud is drawn wet, darker and glossy, wetter in places, and the ground at the water's edge is wet too,
  as is the earth round a patch of mud a metre or three out (it used to be dry right up to the mud, a dark stain
  painted on the ground). It is wet all over, its lumps glistening and the film of water smoothing its fine relief
  (the gaps between its lumps were drawn darker and wetter than the lumps themselves, and deep mud read as dry clods
  in a network of dark cracks). The film on it is full of silt, so it gives the sky back brown (clear, the sky's blue
  over red-brown mud came out purple). A tyre spun or slid on grass tears up the turf: its blades go and the map's bare soil
  shows (`src/render/Terrain.js`, `src/render/Grass.js`). A mud hole or field has been driven through before: old ruts
  cross it, a pair for each
  truck that went through, wandering, of uneven width and worn out in places, their floors dark and damp, water
  standing in the odd hollow of one (drawn only: the ground the tyres find is as it was).
  The ruts are wetter still, with mud pushed up in ridges either side, and in the deep ones water stands, filling
  the hollows first and mirroring the sky. The sky they and the rivers, lakes and pools mirror is the sky alone (the
  scene's environment map), so toward the horizon, where the hills and trees would stand in it, less of it shows: a
  pool seen across the ground was a pale sheet of the bright horizon, the river a silvery one. Ruts near by are
  drawn as they are pressed, on every graphics level (`src/world/MudSkin.js`, `src/render/MudMap.js`): beside the ground the tyres
  feel, in 25 cm cells, each stamp presses a skin of it in cells of 12.5 cm, 128 by 128 to a 16 m square, and most of what it presses out (62% of mud,
  50% of sand, 42% of snow) piles up in banks beside the rut, mud in clods, sand smooth, the more on the side a sliding tyre pushes to.
  A 64 m picture of those heights round the truck goes to the graphics card, only the cells that changed, a few hundred a frame; the terrain's
  vertices go down and up by it in the vertex shader, its light is worked out from it at each pixel, and its shadow cast by it. Water lies in the
  floor of a deep rut, not up its walls, and what the tyres turned up is darker, wetter paste. (The patches used to be made anew on the processor, two a
  frame: ploughing mud on Low now takes it 5.5 ms a frame where it took 8.8, and the slowest one in a hundred 15 where they took 30.) The tread's prints have
  depth: looking along them, each is seen in past its near edge, and the sun leaves one side of it dark (from Medium). Steep rock (a
  road's cut through the hill on the Ashwood Pass, Cairn Ridge's faces) is lit in relief: its beds in ledges a metre
  or so apart and of uneven thickness, wavering along the hill, each jutting out over a shaded recess at its foot and
  leaning back to a shelf, broken by joints into blocks (Kerala's granite hardly: each map's `rockBeds`). It used to be
  a smooth bank with a picture of rock on it. The
  relief evens out with distance (its edges drawn wider where a pixel is bigger) and where a face is seen edge on, so
  no ledge glints as a white line or a scatter of sparks. Seen from afar (80 m and more), a steep slope shows the
  gullies the rain has worn down it, a few metres to tens across, running downhill, lit and shaded across the slope:
  out there a mountainside was a smooth grey bank, the ground's grid too coarse for them. (Both are reckoned along
  the world's own axes, not along each face: a frame turned with the face was unsteady kilometres from the origin and
  scrambled them into a maze of scratches.)
- **The picture** (High and Medium graphics; render/Post.js): drawn in high dynamic range, its edges smoothed by
  multisampling (4x, 2x on Medium), then finished as a racing game's is. At speed what the camera rushes past streaks
  along its path, the nearer the longer (the verge and the road's edge, hardly the hills: over a 1/90 s shutter, half
  the 1/45 s it was, which smeared the roadside and even the start banners at 110 km/h), and the whole picture
  smears as the camera swings round; your own truck stays sharp, and so does the cab from the driver's seat. The
  brightest light (the sun, its glints on paint, chrome and water, lamps at night) blooms into what is round it. A
  filmic tone curve, a little more contrast, faintly cooler shadows and warmer highlights and a soft vignette finish
  it. The haze thickens with distance and thins with height (valleys are hazier than the hilltops) and glows toward
  the sun. On High your truck's paint, glass and chrome reflect the world round it, the road, the trees and the sky
  going by (a small cube map drawn a face a frame, render/Probe.js), not the sky alone. The sun's shadows come in two
  cascades: a wide map 140 m across, and on High and Medium a near one 40 m across round your truck with texels under
  a third the size, so its shadow and the dappled leaves' round it are sharp (render/Renderer.js).
- **Light that sits things on the ground** (render/Post.js, render/Renderer.js, render/Sky.js):
  - *Ambient occlusion:* how much of the open sky each point sees, worked out from the shapes round it in the picture's
    depth (14 points round each pixel up to 1.8 m off, 8 on Medium, at half the size, smoothed). Under a truck, where its
    tyres meet the ground, in the wheel arches, under eaves, at the foot of walls and inside the cab the sky's light
    doesn't get in and it is darker. Without it a truck stood on the ground like a picture stuck on it.
  - *Daylight in proportion:* the land in the sun is far brighter than the sky behind it; it was drawn the other way
    round, the woods and hills murky under a bright sky. By day the picture is now exposed for the land (1.6 times as
    wide), the sky held where it was, and what mirrors the sky (water, wet ground) by the same.
  - *An exposure that follows,* as an eye does: a little wider in a dark wood or a moonlit night, narrower on open sand
    or with a wall in the headlights, over a second or so, metered mostly on the land.
  - *Evenings:* a low sun is orange over ground still lit blue from the sky overhead, the picture exposed for it (a red
    sun with no blue to it had turned the coast's laterite blood red and its grass black), and little colour is seen in
    what is nearly dark.
  - Colours are less heavy than they were (the saturation of the picture 0.95, from 1.1), and dry earth, turf and leaves
    give back a third of the sky's sheen a smooth sheet as rough would: with all of it red earth was washed wine red and
    the far trees came out silvery.
- <a id="fast-and-small"></a>**Fast and small, in eleven steps**: what the game does so that it runs on a laptop and takes little room, and what each comes to.
  1. *Only what is in view* is drawn: every piece of ground, square of trees, building and tile of water has its bounds, and the near trees are picked one by one (render/Vegetation.js `choose`).
  2. *Nothing behind a hill* (render/Unseen.js): the land's skyline round the camera, 360 ways out to 2.3 km, made anew as the camera moves; what lies wholly under it is left out of the picture. It errs to
     the safe side only: at every place looked at on every kind of map the picture is the same with it and without. And of our own car, the parts its body hides (render/Asked.js): the graphics card is asked
     whether any of each came through, and what twice did not is left out, tried again every fourth frame, and back at once when the car is looked at from elsewhere.
  3. *Far trees are cards* with a picture of the tree from the side they are seen from, made as the game loads.
  4. *Less detail farther off*: ground in patches of halving size, boulders in three grades, trees whole, without twigs and as cards, other cars in three grades, animals and people.
  5. *Many things in one draw*: trees of a kind, stones, posts, blades of grass, a site's buildings by what they are made of. Shadow copies are not made ready for the picture at all.
  6. *Numbers as small as they need be* (world/MapFile.js): a map's heights are whole steps of a millimetre, kept as what each differs by from the plane through its neighbours, and all of it
     deflated: the 33 maps take 187 MB where they took 923. They open in a worker, the largest in about a fifth of a second. Car, tree and yard models keep theirs in 16 and 8 bits.
  7. *One picture for many things* (render/Pictures.js, Photos.js): each file is held once, however many things are painted with it, and at the size the level has use for: on Low none of a tree or a person is over
     512 a side, whole again when a higher level is chosen.
  8. *Light worked out once*: the lamps' pools on the road and in the tunnels are painted (render/LightPools.js), the hills' shade over a map is worked out as it loads (render/LandShade.js), and the shadows of
     all that stands still are drawn once and kept (render/StillShade.js): each frame starts from a copy of them, the cars, people and animals drawn over it. They are drawn anew as the car has gone 9 m, as the sun
     has turned, or after 0.8 s. Medium keeps both shadow maps so, the levels above the wide one alone, the leaves' shadows stirring round the car.
  9. *Nothing made and thrown away*: dust, drops, smoke, leaves, tyre marks and sparks have a fixed number of places, the oldest giving way (render/Effects.js, Leaves.js, SkidMarks.js); trucks and cars on the road come from a pool.
  10. *Made by rule*: every map is worked out from its numbers (world/WorldGen.js), and the same from the same; the files hold what that gives, so that nobody waits for it.
  11. *Sound made as it is heard*: an engine is put together firing by firing as it turns (audio/engine-worklet.js), wind, tyres and gears are worked out.

- <a id="sliding-on-tarmac"></a>**A car sliding on tarmac, in seven steps**, each checked on an RX-7 going sideways down Cape Meridian's coast road:
  1. *Shapes* (render/Round.js, High and up): a model of few triangles shows its corners along the roof and round an arch. As it loads, each triangle is split in four and the new points are
     set on the curve that the surface's own lean describes, once or twice over, up to 260,000 triangles on High, 420,000 on Ultra, 520,000 on Maximum. Edges that two panels share stay shared,
     sharp folds stay sharp, and a car that has them already is left as it is.
  2. *Surfaces*: tarmac is stones in tar, each with its own height and lean (render/RoadWear.js), instead of a soft pattern; coloured paint has metal in it (render/TruckModel.js `metalOf`).
     Tyres leave **black marks** where they slide (render/SkidMarks.js, every level): rubber on the tops of the stones, darker at the tread's edges, fainter in the wet. **Leaves** lie on roads
     under trees, needles in a pine wood and broad ones in the hot countries, thickest along the edges; a fast car takes them up in its wake (render/Leaves.js, Medium and up).
  3. *Shadows*: as described below.
  4. *Light that comes back off things* (render/Bounce.js): on Ultra as well as Maximum now, in half as many directions.
  5. *Reflections* (render/CarMirror.js): the paint mirrors by the car's own shape. The road is mirrored where it lies, not as if it were far off (High and up), and from Ultra up rays go out
     from the paint through the picture, to what stands beside the car.
  6. *Smoke* (render/Smoke.js, Ultra and up): the air round the car is worked out in a box of 9.6 x 2.4 x 9.6 m that goes along with it, pushed by the body, the turning wheels and the wind,
     in cells of 15 cm on Ultra and 10 cm on Maximum,
     and carries the smoke along, which is kept finer, in cells of 7.5 cm and 3.75 cm. A tyre smokes once it is hot from sliding on dry tarmac. Below Ultra, and away from the car, in replays and
     off other cars, it is puffs (render/Effects.js `tyreSmoke`), on every level.
  7. *Camera* (render/Focus.js, Ultra and up): from outside, the car is seen through a film camera's lens: 24 mm film, f/1.4, a sixtieth of a second, focused on the car. What is far
     behind it goes soft by the lens's own arithmetic. Off with **Camera focus** in the settings; never from the driver's seat.
     The wheels smear round their own axles as far as they turn in that time (render/Post.js `wheels`, Medium and up): at speed the spokes run into a disc instead of standing still.
- <a id="maximum-graphics"></a>**Maximum graphics** (`max`), above Ultra, for strong graphics cards: about twice Ultra's work, and none of it on any other level.
  - *Light that comes back off things* (render/Bounce.js): round each point the horizon is followed out to 4 m in what the picture shows. What stands over
    it shuts out that much of the sky, and sends the light it shows itself: red earth glows under a car's sills and on the shaded side of a stone.
    Ultra has it in half as many directions; the levels below have the dark where things meet, and not the light.
  - *The smallest shadows*, which no shadow map has: under a pebble, a blade of grass, a tyre's lugs. A ray goes from each point toward the sun through
    the picture's depth, a hand's breadth near the camera and a pace farther off, and takes away the sun's light alone: every solid
    material leaves in the picture's alpha how much of its light is the sun's (render/Renderer.js).
  - *Ground with depth* (render/Terrain.js `gGoDown`), out to 26 m: the look is followed down through the heights in the ground's own pictures (4 cm in gravel,
    7 in rock), so a stone hides what lies behind it, and from there up to the sun, so the cracks and the gaps lie in shade.
  - *Puddles that mirror* what stands round them, as the lakes do (render/Reflect.js), and wet tarmac a dim smear of it: on the other levels the ground gives back the sky alone.
  - *Rain on the paint* (render/TruckModel.js `beads`, `runs`): beads on the bonnet and the roof, drops that fill, let go and run down the doors with a wet
    trail behind them, each a small lens in the lacquer.
  - *Farther and finer*:

    | | High | Ultra | Maximum |
    | --- | --- | --- | --- |
    | Blades of grass | 44 m | 58 m | 84 m |
    | Bushes, ferns, reeds | 80 m | 110 m | 150 m |
    | Loose stones | 28 m | 38 m | 60 m |
    | Trees in full | 160 m | 200 m | 320 m |
    | Animals in full, in sight | 36, 330 m | 55, 450 m | 90, 620 m |
    | The truck's reflections, a side | 128 | 128 | 256 |
    | Edges looked at, times over | 4 | 4 | 8 where the card can |
    | Light in the air, steps | 6 | 12 | 20 |
    | People about at once | 9 | 12 | 16 |

- **Headlamps that light the road, not the bonnet**, on every level: a headlamp throws most of its light far ahead, and as light from a point it glared plain
  white on whatever was within ten metres. Half as much falls at 5 m, two thirds at 10, nine tenths at 50 (render/Renderer.js `SPOT_FALL`), and the
  light in the air is a long shaft down the road, no white cloud over the car (render/Beams.js).
- **Other cars are blurred by their own way** (`Game.movingCars`, render/Post.js movers; Medium and up): one coming the other way is a long streak, one alongside at
  your speed stays sharp while the road under it runs.
- **The moon** (render/Sky.js) stands in the south-west all night, with its seas and a glow in the thin cloud; its light is stronger than it was. A little film grain (pause menu).
- **Low graphics by day:** the car's glass shut out two thirds of the light there where the other levels' shuts out four tenths, and from the driver's seat an
  afternoon was dusk: now as much on each (render/TruckModel.js `glassMaterial`). And the eye opens in the shade there too: Low has no picture of its own to
  measure, so it is told by the crowns overhead, the cloud, the height of the sun and whether one looks out from a cab (render/Eye.js).
- **Snow, ice, soft shade and light in the air.** What each graphics level draws of it (Maximum: as Ultra, or more):

  | | Low | Medium | High | Ultra |
  | --- | --- | --- | --- | --- |
  | Powder off the tyres, light glowing in the snow, snow on the boughs, tread in the tracks | yes | yes | yes | yes |
  | Broken spoil beside the tracks, finer clouds | | yes | yes | yes |
  | A frozen lake's mirror | | from the last picture | from the last picture | a second picture |
  | Shadows that soften with height | | | 9 points | 16 points |
  | Headlight beams, the sun's rays | | | 6 steps | 12 steps |

  - *Snow* (render/Terrain.js): grain and wind-blown ridges by noise; a tyre presses its tread into it and leaves a crumbled lip beside the track;
    what the sun sends in comes out again bluish round the shade's edge, and packed snow is bluer than fresh.
  - *Powder* (render/Effects.js `snow`): each wheel throws a plume behind it, a fan to its side and, where the snow is deep, a bow wave: clouds of
    powder with ice crystals glinting in them, and few lumps. It grows with the wheel's speed and how deep it stands, catches the headlights, and
    does not splash on the camera's glass as water does. Any cloud (haze, dust, powder) thins to nothing where it meets the ground,
    instead of being cut off by it in a straight edge.
  - *A frozen lake* (render/Ice.js) is a mirror where the wind has blown it clean, less where it is cracked or milky, and most looked at low. On Ultra
    the world is drawn a second time, at half the size, from as far under the ice as the camera is over it, only while a lake is in sight.
  - *Soft shadows* (render/Renderer.js `sunSoft`): the sun is a disc, so a shadow is sharp at the foot of what casts it and a blur from the crown of a
    tall tree. How high the thing is that shuts out the light is asked at four heights, then the shadow map is looked at over as wide a disc.
  - *Light in the air* (render/Beams.js): along each line of sight, how much of the headlamps' light the haze sends to the eye (a bright core and a
    wide spill; other cars' lamps too, six at most), and a low sun's rays between the trunks. Strong in the cold, in rain and in fog, faint on a clear warm
    night, cut off at the top as a headlamp is; by day with the sun high or behind you the pass is not drawn.
  - *Boughs under snow* (tools/snowtrees.py): needles white with frost at their tips and a cushion of snow along each twig. White on top, dark needles underneath. They were
    painted in smooth lumps on both sides, and a spruce close by looked like camouflage cloth. On a car the snow is a crust with a crumbled edge that stands off the paint.
- **Close to, on every map.** What a survey of all 33 found weak, put right:
  - *What the tyres throw* (render/Effects.js): dry earth and gravel fly as sand does, soft billows and fine grains, few lumps, and those low (a test
    holds them under 3.4 m; they went over the roof, popcorn against the sky). All of it, the mud on the paint and on the camera's glass too, has the hue
    of the ground drawn under the tyre (`colourOf`, Terrain.js `earthAt`), and is in the shade where it flies through shade (the sun's shadow map).
  - *Tracks* (render/Terrain.js, Medium and up): in earth and mud the prints of the tyres before stand in relief in the worn ruts, with crumbs along
    their edges; a fresh print is deeper and pushes up a broken lip on every soft ground. Wet mud is gritty on its lumps and shines in its hollows only.
  - *Tarmac* (render/RoadWear.js): the stones in it, hairlines where it is old, seams and tar that stand proud; no dust off a clean sealed road.
  - *Logs and roots* (render/Roots.js) in furrowed bark, split wood grain, rings on a sawn end; *loose stones* (render/Stones.js) each their own shade,
    speckled, dust on them; *pines* (tools/growtrees.py `needles`) in separate brushes with dark feet and light tips.
  - *The far land* meets a map's edge without the sky showing under it: made fine along the edge (points 16 m apart, not 64), sunk under the map by the
    graphics card the moment it comes in, and mended before other ground is built. A map of two countries says where the other lies past its edge
    (`farPart`: behind Cape Meridian's desert stood green hills).
  - *Low and Medium* (render/Terrain.js `gColor`): a ground's tile seen again and again in rows, a gravel plain like a ploughed field, is broken up in
    patches of two sizes of it; where the large one covers the small one that is not read, so it costs nothing.
- **Buildings of real wood, stone and iron** (render/Builder.js, render/Photos.js, render/Landmarks.js,
  render/KeralaBuildings.js): fifteen surfaces photographed from the real thing (weathered logs and planks, cedar
  shingles, corrugated iron, clay tiles, slate, laterite, limewash), each laid at its true size with the grain along the
  piece, and worn where it stands: rain marks, moss, the ground's earth up the foot. See
  [The camps](#the-camps-their-yards-and-their-nights).
- **Truer ground:** the coast's and Kerala's laterite is the rust orange it is, not maroon (public/assets/ground: the
  scan's gain), paler where it has dried to dust and darker where it holds the damp; meadows go to straw in patches; and
  grass thins out into earth in tufts and bare spots a hand or two across, not at a line. Trees past the shadow maps'
  reach throw their shade too: the ground there is darkened by the crowns standing toward the sun (render/Terrain.js
  uShade).
- **Meadows with no edge to their grass:** the tufts are drawn only so far out (24 m on Low, 58 on Ultra), and they
  all sank into the ground at that one distance: a line across every meadow, a stone's throw from the truck on Low, a
  smooth lawn past it. Each tuft now ends at a distance of its own, and where they thin out the ground's shader draws
  the grass on (`src/render/Terrain.js` gBlades): the look down into the blades is followed from their tips to the
  ground, to the first tuft it meets, light at the tips and dark between them, so it stands up as grass does and keeps
  the tufts' size and colour. It costs no frame time that could be measured, on Low or High (drawn in software).
- **Undergrowth** (`src/world/Plants.js`, `src/render/Undergrowth.js`): bushes and ferns between the trunks and along
  the tracks' verges, heather on High Fell's moor, and reeds with their brown heads at the edges of still water and out
  into its shallows: without it the woods were a lawn with trunks on it. Four small models made and painted in the game,
  placed 8 m of ground at a time by how thick the trees stand there, how far the nearest track is and how deep the
  water, in clumps and drifts; none within 2.5 m of a track's middle. A map says how thick each grows (`under`: none in
  the red deserts, no reeds in the paddies or the sea). Out to 80 m on High (110 on Ultra, 52 on Medium, 32 on Low),
  each to a distance of its own. They sway in the wind, lean away from the wheels going by and stay pressed flat where
  a tyre has been. Under a car they stand no higher
  than its belly (`src/render/Belly.js`): they came up through a low one's floor. Making them as you drive takes 0.1 ms a frame on average, 1.5 ms at most is spent starting new ones,
  and only those within 40 m are drawn into the shadow maps.
- **Water that mirrors what stands round it** (`src/render/Water.js`, `src/render/Reflect.js`): the banks, the dead
  trees and the reeds, the truck wading in, the bright sky between them. The last frame's picture and its depth are
  kept anyway, so a ray from the water is followed through them until it passes behind something they show (16 steps on
  High, 22 on Ultra, 10 on Medium; Low has the sky alone); nothing is drawn twice for it. Its ripples come in three
  sizes, turned from each other so none repeats, the small ones evening out with distance, and lie in gusts with glassy
  lanes between (they were one steep pattern, and a river was black and white stripes); and a forest river is brown
  with peat, clear in the shallows and gone a metre down (a map's `water.peat`).
- **Snow on the boulders:** a boulder standing in snow has it lying on its top, broken at the edges, and drifted against
  its foot, and above the snow line it lies on the trees (`src/render/Rocks.js`, `Vegetation.js`): they were bare and
  dark on a white hill.
- **No frost on the grass:** against a low sun the grass and bushes shone white, each blade a smooth card giving back
  the sky. Turned every way as real blades are, they give back little of it.
- **Far trees:** on High every tree within 160 m is its full model (85 m before; 60 m on Medium, 38 on Low), and
  beyond that a picture of its model on a card, taken when the game starts. The pictures carry the shade the model has
  where it stands: its inner crown and low branches, and its trunk under the crown in the crown's shadow (without it
  every trunk out there was pale against the dark of the woods, and a row of the coast's evergreen giants read as
  cut-outs, pale cones under flat discs). Only the models within 85 m of the camera cast shadows, as all of them did
  before they went out to 160 m, and the ones further out than 45 m leave out their twigs: the smallest of their bark's triangles, a tenth of its area and as much as half
  their number, under a pixel out there (side by side with the whole models at 100 to 200 m, no different to see).
  Measured with the models out to 160 m instead of 85: on the coast road 4.6 M triangles a frame instead of 3.0 M, in
  Kerala's forest 10.3 M instead of 6.1 M, the shadows as they were (the 470 trees past 85 m there are 2.8 M triangles,
  4.0 M with their twigs). No kind of tree runs out of models anywhere tried.
  The card lets the sky through a crown as its needles do (a picture shrinks into solid pads of green): gaps a leaf or
  two across, never finer than a pixel, as many as the species' own (`open` in TREE_SETS), its leaves lighter and
  darker between them; the crown shades itself, and a trunk keeps its colour with the sun behind it. The same trees on
  Mudwater Road as models and as cards: mean colour (83, 97, 73) and (90, 103, 74), where they were (77, 90, 71) and
  (97, 111, 81).
- **Cameras round the truck:** the chase camera sits 7.4 m behind it, looking a little down on it (lower than it
  was, so the truck stands in the picture rather than the ground ahead); the far one at 13 m; the front view looks
  back at the truck from 7.2 m ahead of it and the side view from 6.6 m off its flank, each following it round as the
  chase does (src/core/CameraRig.js).
- **Leaves in the way:** from the chase cameras, leaves and branches between the camera and your truck dither away
  (as in Forza), wider by the camera, where one twig would fill the view, and stopping 2 m short of the truck, so the
  bushes it pushes through stay. A tree fern over a track in Kerala's tea used to fill the whole picture as you drove
  under it. Not from the seats and mounts on the truck, nor in the mirrors (render/Vegetation.js seeThrough).
- **Headlights** (H, and on by themselves at night): each lamp throws a wide cone that lights the verges and the road
  close in, and between them a narrow soft beam aimed 50 m down the road, as a dipped headlamp sends most of its light
  just under the horizon. The wide cones alone lit an asphalt road for a few metres and no further (out there their
  light meets the road edge on, and asphalt is dark); now the road shows 40 to 60 m ahead. The beam falls off slowly
  with distance, so a bank right in front of the truck doesn't glare white, and it dims by half for each broken lamp.
  Off the road the lamps' spread matters more: each is turned a little out and down, with no edge to it, so the ground
  is lit from the bumper on and the trees beside the track stand out (a narrower pair left a ring of light on the next
  rise and the ruts under the bumper dark).
  The road paint is retroreflective, as real road paint is (glass beads in it): the centre dashes and edge lines in
  the beams shine back down the road ahead, less the further off and where the paint is worn (render/RoadMarkings.js).
- **The land past the maps** goes on as the map's own country: a desert's edge in dunes, a volcano's in ash, the plains' in dry grass
  (`farGround`: which of the map's grounds, `Terrain.farIds`), in the very colours the map has there (`OpenWorld.farLand`, its `tint`), so
  there is no line where the map ends; and the little map shows it in those colours too. (It was grass everywhere: a green hill stood at the
  desert's edge, a cliff where a dune's steep face went on past it, and the little map was green past every map.) It
  is wooded as the map beside it is (each map's `farWoods`: the coast's open country, the
  ghats' and Kerala's forest, the pass's and Ashwood's in between), in broad tracts with clearings and ragged edges,
  drawn crown by crown: some 8 m across, their tops in the sun and the gaps in shade, lighter and darker, yellower and
  bluer, evening out to their mean colour where a crown is under a pixel. It used to be smooth bare slopes there, grass
  and pink-brown rock, beside the ghat's forest of trees; now the woods climb the steep slopes too (to 48°), the bare
  rock is only on the steeper faces, and it is a grey of the rock's own brightness (the coast's red-brown laterite read
  pink through the haze) (render/Terrain.js farCover).
- **Graphics level:** the game holds 60 fps: if the frame rate stays under 52 fps for two 4-second spells running, it
  steps the graphics down a level (and says so), and once it runs at a full 58-60 fps for 12 s it steps back up toward
  the level you chose (not again if the last step up was soon stepped down). Only for the session: it used to keep the lowered
  level as your setting, so one slow spell (the open world building its maps on a first visit) left the game on Low,
  with its ground textures and trees, for good. Anyone whose level was lowered that way, and who never picked one,
  gets High back once.
- **Frame rate on the screen** (F3, or the pause menu; `src/ui/PerfMeter.js`): frames a second, the longest wait for a
  frame and how many came late (over 50 ms) in the last ten seconds, the graphics level drawn (and the one set, where
  the game has stepped down from it), the draws and triangles of a whole frame (its shadows, mirrors and reflections
  with it), and the maps still loading. It tells a slow machine (few frames a second, always) from a stutter (a full
  frame rate with long waits now and then), and what either goes with.
- **Where a session starts** (`src/game/Quality.js`): your setting stays as you chose it, but a machine that can't
  draw it no longer spends the first half minute of every session finding that out (two steps down, stuttering, just
  when the open world is loading as well). A session starts at the level the last one settled at on this machine, and
  steps up from there once it runs at a full 60 (only after the world's maps are all in: a slow spell that was theirs
  counted against the level otherwise); a step up that didn't hold isn't tried again for four sessions. The very first
  session goes by the graphics card's name: a card made for games starts at High, integrated graphics, phones and
  anything unknown at Medium, a software renderer or an old integrated chip at Low. The game says where it started
  (Esc to change); pick a level yourself and you get it, always.
- **No frame waits on a shader** (`src/render/Renderer.js` `warm`, `src/render/Warm.js`, `src/game/Quality.js`): a material's shader is
  compiled by the graphics card the first time a frame draws with it, and the frame waits: a fraction of a second
  apiece on Windows, where each is translated for Direct3D. So they are compiled ahead, all handed over together
  (the card compiles them side by side, the game not waiting where the browser allows: `KHR_parallel_shader_compile`). The sky's light
  is made before any of them (`Renderer.skyLight`): it is part of every lit material's shader, and made only by the first
  picture, as it was up to 0.1.61, it threw away what the loading screen had compiled. 55 shaders were then compiled again
  in that one picture, nothing moving for 19 s (in software, the desert on *high*); on a slower PC's first start after an
  update Chromium took its graphics process for hung and ended it, and the game started over. Now 8 or 9 small ones are left
  for it (the shadows'), 0.8 s. The loading screen waits for all the others, the page going on, and counts them (*Preparing
  the graphics: 34 of 64*); the garage's and the dealer's views are made the same way, one after the other.
  three.js keeps a program for each state a material is drawn in, and on Medium and High the frame is drawn into
  post-processing's target, not onto the screen: its own `compileAsync`, which the loading screen used, compiles for
  the screen. On the coast at Medium that made 69 programs no frame ever drew with, and of the 126 the game does draw
  with only the 59 in view of the first frame were ready: the rest were compiled one at a time while you drove, as each
  kind of thing first came into view (a stutter each). Now all 126 are ready before the first frame, and none of the
  wasted ones is made; a map coming in, a friend's truck and your own truck rebuilt (a load put on: the new model
  takes up its shaders before the old one lets go of them, where they were thrown away and compiled again) are
  compiled the same way before they are shown. (three.js counts a part's lights over again when it compiles a part
  of a scene: the truck's headlamps twice, and its shaders made for lamps that aren't there. `Warm.js` has each
  counted once.) The session's level is told to the renderer before the world is put together, so what is compiled
  on the loading screen is compiled for it.
- **The loading screen says how far it is, 0 to 100%** (`src/ui/LoadBar.js`): each part of the load (the map read, its rocks,
  camps, ground, trees and grass, the shaders, your truck, the traffic, the garage, the first pictures) is worth as much
  of the hundred as it takes of the time. How long that is, it learns: each load's times are kept, by map and graphics
  level, for the next. A part that can count (shaders, pictures, the ground's rows) moves the number by its count, any
  other by the clock. It never goes back, and says 100% only when the game is there.
- **The first picture is drawn behind the loading screen** (`Renderer.firstDraws`, `Warm.js` `drawKinds`): a shader that is
  built is still made ready for the card the first time it draws, and its pictures and shapes are handed over then. The game
  used to open on all of that at once: 14 s of nothing moving in software (Ultra Pro on *low*), and longer in the app's own window
  there, with everything on the screen that says the game has begun, and on a player's laptop the graphics card was reset just then.
  Now one of each kind of thing is drawn first, 2 to 16 at a time as the card keeps up, each lot waited for (`settled`: a fence,
  the page not held), then two whole pictures (*Drawing the first picture: 38%*). The game opens at the pace it goes on at.
- **Only what is seen is drawn, and the dearest of it last**: the ground's shader is half of a frame's work, and up to 0.1.63 it ran
  first, for ground the trees and the truck then covered, for all of the land beyond the map, which the map then covered (15% of a
  frame, none of it seen), and the sky for the whole screen before either. Now what stands on the ground is drawn first, then the
  ground, the far land and the sky, each only where nothing is yet (`renderOrder`: `Terrain.js`, `Sky.js`): 27 to 29% less work a
  frame (in software; Ultra Pro and the desert on *low*, the mangroves on *high*), the picture the same to the last pixel. The roots
  and logs across a map's trails were one mesh, 472,000 triangles on Ultra Pro's first map, drawn twice a frame wherever the camera
  looked; they are a mesh to each 48 m square now, the near ones drawn (`Roots.js`), and the water is cut into tiles (`Water.js`).
- **Behind the garage, the dealer and the map nothing is drawn** (`Game.holds`): the world's last picture stays there. On *low* the
  garage took 1,640 ms a picture in software with the world drawn behind it, and takes 124 with its own truck alone, drawn at the
  graphics level (`GaragePreview.previewLevel`), its shadow only when the truck changes. The pause menu draws a quarter of the frames.
- **Low graphics have somewhere lower to go** (`Quality.coarseStep`, `Renderer.setCoarse`): a card still too slow for them draws fewer of the
  screen's pixels, a step at a time (85, 72, 62, 54% a side), and more again once it has the room. Your own truck, seen from
  outside, has its lighter shapes there (460,000 triangles to 250,000).
- **A change of graphics level without a freeze** (`Game.changeQuality`): between Low and the other two every shader
  is another one (the screen or the target), and the level used to change at once: the next frames compiled them all
  over again as they came to them (46 in the first four frames after, in the test above), the game stood still just
  when a machine was already short of frames. Now the new level's shaders are compiled first, in the background and a
  part of the scene at a time, the game drawn at the level it had meanwhile; the level changes on the frame they are
  ready (the last change asked for is the one made). The near shadow map, which Low leaves out, no longer changes the
  shaders either: its sun casts at every level, and on Low its shadow has no strength and its map is a token of a few
  texels drawn once (a second count of shadow maps made every shader, the shadow pass's own among them, another one
  again). And the mask that keeps the truck sharp in the motion blur is drawn with the scene's lights on its layer:
  with none, three.js drew the next frame's shadows with shaders made for a scene of no lights, a second set of them
  compiled the first time the truck moved. A light bar fitted or taken off and shadows switched on or off still
  change every shader: those are compiled the same way, in the background a part of the scene at a time, the scene
  keeping the lamps and the shadows it had until they are ready (`Game.fitBarLight`, `Renderer.switchShadows`: 62
  shaders each, the page held for 58 ms at most as a bar goes on and 82 as the shadows go off). In the same test a
  change of level now compiles none as a frame waits, nor do the headlamps, the other views, the rain or the night. (A shader's shadow sampler with no
  map to read fails the draw without an error in the page, the land gone from the picture and the truck driving on
  over it: the installed game's test now reads WebGL's error flag after its drive.)
- **Menus that open without a freeze**: a script plays the open world through what a player does once it is in (fast
  travel round the bases, the map, pause, Modes & races, the garage, the dealer, buying and changing trucks, fitting
  parts, loads on and off, events and party modes, rain, night, the views, a drive) and watches the page's thread
  with a heartbeat, each action's longest hold. The worst it found, and what they are now (drawn in software):
  - **A new map's trees, as it comes in: 2.7 to 4.9 s of the graphics card's time in one go, now a picture at a time.** Each set of trees is
    photographed from eight sides, twice, for its far pictures (`render/Vegetation.js` bake): eighty pictures and more of whole trees were
    handed to the card at once, in the middle of driving, and nothing moved until they were done (measured drawn by the processor; the
    pictures are the same to the pixel).
  - **Somebody getting into a truck, or pulling up in one:** their skin, hair and clothes were half a dozen shaders built as they were first
    drawn, the picture waiting for each (a second or so on a laptop with Windows). They are made ready first, and then shown
    (`core/Game.js` takeSeat, readyTruck); a shadow's own shaders and a speech bubble's are made behind the loading screen
    (`render/Kinds.js`), and a truck's pictures go to the card a few at a time (`render/Textures.js`).
  - **The map, open:** all its tracks (29,000 points on the biggest world) were stroked four times over every frame, and a route set on it was
    drawn whole on the little map twelve times a second for the rest of the drive. Now the ground and the tracks are drawn once for a view and
    kept, and only what is in view of a line is drawn at all (`ui/WorldMap.js`, `ui/mapLines.js`).
  - **Cars looked at in the dealer** are let go of again (`render/TruckAssets.js`): ten of them left 420 MB on the card, now 19.
  - **One frame that goes wrong** is not the end of the game any more: it goes on with the next.
  - **Modes & races (N), the first opening: 4.8 s, now 0.1 s.** The map builder's card has a picture of the map
    round the station: it was made by drawing the open world's map into a canvas and encoding a JPEG of it
    (`toDataURL`), the map read back from the graphics card and the JPEG made as the game waited. It is cut and
    scaled by the browser off the page's thread now (`createImageBitmap`) and drawn into its card when it is ready.
  - **The garage (U), the first opening: 2.7 s, now 0.1 s.** Its 3D view (a WebGL context of its own) was made at
    that opening, and its first picture compiled every shader as it drew. It is made on the loading screen now, with
    your truck in it, at its size, and drawn once there (`Garage.prewarm`): some drivers, a software renderer's
    above all, do the rest of a shader's work at its first draw, so it is drawn, not just compiled. Its shaders are
    compiled before any later picture of a new model (`GaragePreview.warm`: in the background where the browser
    can, the view drawn once they are ready), and the dealer's view no longer makes a workshop light it doesn't use.
    (And the garage now knows its truck by truck and build together: by the build's code alone, a truck with the
    same code as the last, two stock builds can be, showed the last one.)
  - **The first tyre marks on soft ground: 0.85 s, now none.** The tracks are drawn into a picture of their own
    (`src/render/TrackMap.js`), and its shader was compiled at the first print. It is compiled, and drawn once with
    a strip of no size, on the loading screen.
  - **The dealer, the first opening: 0.2 s:** its 3D view too is made on the loading screen now, with your truck in it
    (`Showroom.prewarm`).
  - **A truck's model** (each load on or off, each part fitted, each change of truck) is built in a fraction of the time:
    the Defender again in 7 to 12 ms where it took 48 to 52 (its scripts, on the build machine). A model body's shapes
    were copied for every truck built, and joined again into the one shape that casts its shadow; now they are shared by
    all the trucks of the kind, on the graphics card once, a panel copied only when it is dented (`applyDents`;
    `test/dents.test.mjs`), and the shadow's shape is joined once for each kind. (And a part without an index had one
    counted into a list and converted.)
  Fast travel holds the page no longer than 50 ms, the map's opening 32, a load on or off 50 to 60, the rest of the
  list under a fifth of a second, but for a truck driven for the first time, its model just read (0.16 to 0.27 s), and
  the garage opened with another truck than it was made for in a browser that can't compile shaders in the background
  (no KHR_parallel_shader_compile, the software renderer's case: it waits for them, 2.5 s).
- **The lobby's truck no longer turns on behind the game** (`src/ui/TruckView.js`): the lobby's turning truck waits
  for its model to come down before it is drawn. Pressed Drive before it was in, the lobby let the view go, then the
  model came and the view made itself again (a WebGL context of its own) and turned on, hidden, drawn every frame
  beside the game for the whole session; the dealer's did the same when it was closed with a car still loading. A
  view stopped or let go now drops what it was waiting for: in the test, 0 frames of it once the game is up, where
  there were 162 on the loading screen alone and more every second after.
- **Names on the map that don't collide** (`src/ui/mapNames.js`): a camp has half a dozen badges in a knot, and their
  names were written over each other. The names that matter most go first (friends, camps, events, then trails, beacons
  and the rest), each under its badge, over it or beside it, clear of every other name and badge; one with no room is
  left off until you zoom in. A trail named along its line isn't named again at its badge.
- **No blank land on the map:** a map still being built (or being painted: the coast, 8 km across, takes seconds) was
  an empty dark square with its bogs, rocks and stations marked on nothing. Each is now sketched as the game starts,
  all of them roughly at once and then finer, the nearest first (`src/ui/MapPaint.js` sketchMap): its hills, from the landform it will be built on, shaded, in its
  own colours, with its snow, its rivers, and its roads and tracks; its finished picture then takes the sketch's place.
  And the bright line on the minimap along the border of two maps is gone: the slope of a map's last row of pixels was
  taken to the far land's rougher ground beyond it, and shaded as a cliff.
- **The maps' picture painted in short turns** (`src/ui/HUD.js`, `src/ui/MapPaint.js`): each map is drawn onto the
  open world's map (M, and the minimap) as it comes in, in the idle time between frames. Its woods were discs drawn
  on the canvas, one for every tree; a canvas keeps what it is asked and draws it later, all at once, in a turn no
  clock in the painting could see: the coast's 219,000 trees held the page for 2.8 s (drawn in software; a graphics
  card is quicker, but it is one turn all the same), which is a freeze as the coast comes in for a truck whose home
  is another map. Each tree is now mixed into the picture's own pixels as a soft dot of its own area (the picture
  differs from the discs' by under 1% a pixel on average), a few thousand a turn, and each long road is drawn in a
  turn of its own (the coast's 9,000 points of road in one held a frame up by a sixth of a second). Painting the
  coast's map now holds the page for 18 ms at most at a time, where it held it for 2.8 s, and takes 2.8 s in all
  where it took 7.2 (drawn in software, the game running). The ground's heights are worked
  out once each (a pixel's slope is between its neighbours' heights, which were asked for afresh: three to five
  times over), and the clock is looked at every 16 pixels, not once a row: painting the far land takes 0.43 s of the
  page's thread where it took 0.73, a map's ground up to a sixth of what it did, and a turn longer than a frame is
  rare (one where there were five). The world's own races (their courses found over every map's roads) are worked
  out in idle time too, not in the frame the last map comes in on.
- **Smooth frames:** what the open world builds as you drive is held to a few milliseconds a frame, so a frame never
  waits on it: the ground's patches 4 ms a frame across all the maps drawn (a coarse patch of the far land, each of
  its vertices sampling every map round it, built over several frames, the coarser one it replaces drawn till then;
  the far land round a map coming in made again a patch at a time, not all at once; a map's coarsest ground made
  while it loads; `src/render/Terrain.js` grow), the canyon's ledges 2.5 ms (a strip at a time), the minimap's
  close-up 1.5 ms, and the boulders sorted into their levels of detail one map a frame, only the ones drawn sent to
  the graphics card; and the ground's patches reuse the arrays of those let go, so less garbage stalls the game as it
  is collected. A map's small things are drawn only from near enough to see them: its breakables (saplings, posts,
  signs) from within 500 m of it, its road paint and wear from within 1.5 km (from the canyon, the maps round it drew a
  million and more triangles of them, every frame, each under a pixel), and a boulder from within 500 times its own
  size: a frame in the canyon is some 2.2 million triangles in 290 draws, not 4.1 to 4.8 million in 340 to 390. Down Lalghati's gorge at 90 km/h (the game's own work a frame, in headless Chromium) the slowest 1% of
  frames went from 24 ms to 11.5 ms and the worst from 107 ms to 19 ms.
- **Gears in the mud:** with every axle locked all four wheels spin together, and the gearbox used to take that for speed and change
  up, a third of a second without drive each time, just when the truck needed it. Wheels turning at more than twice the truck's
  own speed now keep it in its gear. A mud build goes through the Throat, Ultra Pro's worst bog, in 6½ to 8 minutes instead of 9 to 10, with
  two pulls of the winch at most instead of three to five.
- **Winch:** a steel line with a stall-limited motor (line speed falls with load). Hook a tree to pull yourself
  out, or hook a friend's truck: your truck holds on its brakes and theirs feels the line tension.
- **Steering kickback:** the forces on the front tyres turn the wheels about their kingpins (a tyre shoved back by a
  rock or a ledge acts at the scrub radius, side forces act behind the kingpin and centre the wheel). The sudden part
  kicks the steering wheel (you see it in the cab) and turns the road wheels a little against your grip, as on
  a real beam-axle truck. With **Vibration** on (pause menu), a gamepad rumbles with the shake of the ground, the buzz
  of gravel and rock, mud judder and hard hits; an Android phone buzzes; the camera trembles. Browsers can't drive a
  steering wheel's force-feedback motor, so wheels don't rumble.

The ground is checked against what real 4x4s do on it (`test/surfaces.test.mjs`): a stock truck in low range climbs
about 35 degrees of rock, 30 of dirt, gravel or grass, 12-15 of soft sand, mud or snow (several degrees more aired
down to 15 psi) and 4 of ice; it stops from 50 km/h in about 12 m on the road, 13-14 m on dirt or grass and 100 m on
ice; grass grips like packed dirt but its turf drags, so flat out a truck is 15-20% slower on it than on dirt (a
Ranger 97 km/h instead of 120); soft sand and mud drag like a brake. Down a steep hill in low range the gearbox holds first and the engine holds the
truck back (a granny-geared four-speed crawls down at walking pace).

The behaviours are checked by tests (`npm test`): ride height and weight on the tyres, holding on a 25 degree
slope, sliding in mud, acceleration, low range climbing 30 degrees, open versus locked diffs on split friction,
climbing a ledge, steering and body roll, tipping on a side slope, ruts and digging (and which tyre spins), the winch,
and the room server. And the garage: a lift raises the body but not the diffs, bigger tyres slow the acceleration
and re-gearing brings it back, aired-down tyres sink less in sand, steel wheels stop at 14 psi and beadlocks go to 6,
lockers only when fitted, a limited-slip diff beats an open one, a manual doesn't creep and holds the truck downhill,
the crawler climbs a 35 degree rock slope the stock truck can't, a stock intake floods where a snorkel doesn't, tyres
too big for the lift rub, a rock between the wheels stops the stock truck on its diff but not one on 35s, and on a
tilt table the stock Willys MB lifts its wheels at about 38 degrees, a tall build at about 25.

## Ashwood Valley

About 2 km across: the ranger station where everyone starts, the old valley road, trails up the Corrie Range to the
snowy summit, the river from the north-west gorge to the south-east with three fords, Mirror Lake, Cattail Bog, the
rock garden and the Alder mine on the east ridge, the Pinecrest fire tower, the sand wash, puddles that hold water and
mud, and thick woods. Survey beacons show as orange light beams; drive up to one to survey it for the whole room.
(The beams are soft columns of light, brightest through their middle and faded out as you come up to them: drawn as an
even tube of light, close up one stood as a hard-edged slab across the view, plain to see at night.)

The trails are built like real ones: the beds are graded (cut into the rises and built up over the dips, at most
3 m) to about 19 degrees where the hill allows, switchbacks climb the steep ground (the Summit Trail's were laid out
by a search over the land for the gentlest way up, with bends a long truck can take), the fords' banks are cut down
in ramps, and puddles only lie where the ground is level. A stock truck in low range can drive every trail; the last
pitches onto the summit are the steepest (about 25 degrees, on gravel).

## Kerala Ghats

The Western Ghats, about 2 km across and 450 m from the paddy fields up to the tops. Everyone starts at the Ponmala
Forest Station in the midland valley, among village houses with red tiled roofs and coconut palms. The Ponmala river
comes off the high ranges in the north-east, tumbles down the escarpment through the forest in the Thoovanam cascade,
and winds across the valley to the south-west: its floor is terraced into flooded paddy fields (bunds between the
plots, the roads across them on embankments), and below the village it runs broad and shallow over the Kadavu ford.
The Estate Road climbs the escarpment in hairpins through the shola (the evergreen forest) to the Ponmala tea factory
and the estate bungalow; above them tea bushes cover the hills along the contours, clipped waist high with paths
between the rows (none on a bank steeper than 40 degrees, a road's cut: the rows stacked there into green bars
standing out of it), shola fills the hollows and grassland the tops, with the lookout on Kurinji Top and the mast on
Tower Hill. To the west a rubber estate grows in rows; to the east rises Anapara, a granite dome with a field of
boulders at its foot; to the south are a laterite quarry (its ramp down the west face, rain standing in its floor)
and the Ponmala reservoir. A chai stall stands by the river where the Thoovanam Pool track leaves the road.

The ground plays as it looks: a truck can push into the tea, slowly, flattening a lane through the bushes; the paddy
fields are soft red mud under a hand of water, and their bunds jolt the springs; the tracks are red laterite, the
dome bare granite, and a rut in mud runs out onto firm ground up a ramp, not against a wall. The air is humid, so the
hills fade into haze sooner, and the dust and the mud the tyres throw are red. There is no snow.

## Konkan Coast

A real place: 8 km by 8 km of the Konkan coast of Raigad, Maharashtra, round Kashid beach (18.44 N, 72.92 E), sixteen
times the other maps' 2 km. Its ground is the real ground, from open data (`tools/konkan.py`): the heights from the
SRTM survey (a sample every 30 m, smoothed and drawn through bicubically), and what covers every 10 m of it from ESA's
WorldCover (forest, grass, paddy, villages, bare sand, water). The Arabian Sea along the west, its floor shelving away
from the waterline; Kashid's long crescent of pale sand between two wooded headlands, the village behind it among
coconut palms and paddy fields, red laterite earth; then the escarpment, forest climbing two hundred and fifty metres
to the tableland of the Phansad hills (up to 330 m), cut by deep valleys, with a reservoir in one of them to the north.
SRTM's coastline is blocky and lies out to sea in places, so the coast is WorldCover's: the land is shaped down to the
waterline over its last 150 m (a beach where WorldCover sees sand, a steeper shore elsewhere), and the waterline itself
is smoothed out of WorldCover's 10 m squares. The villages' 141 houses and 24 chai stalls stand where WorldCover sees
built-up land, facing the nearest road. Beyond the map's edge the real land and sea go on, from the same survey every
40 m, out to 12 km.

The roads are routed over that ground (`tools/konkan.py roads`, into `src/world/maps/coastRoads.js`): the least costly
way on a 10 m grid, a step costing its length and more for its grade (steeply past the road's limit) and the fall
across it, never across water; then the line is pulled smooth except where that would make it steeper than its limit,
so the hairpins stay where the slope needs them. Everyone starts at Kashid Motor Station, where the ghat leaves the
coast road. The Coast Road (9.0 km, two lanes) runs the length of the map by the sea, round the northern headland and
behind Kashid beach and down the shore to the south. The Kashid Ghat (10.4 km) climbs from the village in hairpins
(down to 9 m round) to the edge of the tableland, 260 m up, with a lookout over the sea, and crosses it to the map's
eastern edge; the South Ghat (7.6 km) climbs out of the paddy valley to the south. The Plateau Road (2.5 km) joins the
two across the top, past the airstrip: a 1.1 km runway levelled into the laterite, a taxiway and apron, a radio mast.
The coast road, the south ghat, the plateau road and the Kashid ghat make the Konkan Loop, 11.6 km. For the 4x4s the
Ridge Track (3.9 km of dirt) leaves the ghat along a ridge and drops into the valley past the reservoir to the map's
northern edge.

The forest is thick along the roads (what you see from them) and thinner away from them, where the ground's own
colour carries the woods: about 225,000 trees in all, the evergreen giants, mango and jack, bamboo in the hollows, and
coconut groves along the shore. The roads are worn asphalt with mud on the verges; the beach is soft sand, where airing
down pays. The sea is one sheet over the map's water and out to the horizon. The map is generated on a 2 m grid (the
others on 1 m): in Node it builds in about 13 s; in a test here, headless Chromium without a graphics card took 17 s
to load it (Kerala 14 s) and about 345 MB of JavaScript memory. Every map's shaders are compiled together before the
first frame (in parallel where the browser can), not one by one as each is first drawn.

## The Wilds

The world the game starts in (`src/world/maps/wilds.js`): four maps of 2 x 2 km, joined, all off-road.

```
High Fell | Red Ledges
----------+-----------
Mudwater  | Timberfall
```

It is laid out by what off-road games, on phones and off them, have in common, and by how real trail systems are graded.
None of their maps, trails or names are in it.

| What they do | Where it comes from | What the Wilds do |
|---|---|---|
| Dense maps of 1 to 2 km a side, each its own country | SnowRunner's maps ([sizes](https://www.jetpunk.com/user-quizzes/1730044/snowrunner-unique-map-features/stats)); the regions of [Expeditions](https://www.gamepressure.com/expeditions-a-mudrunner-game/what-are-the-differences-between-regions/z8112bb) | four 2 km maps: bog, forest hills, rock and sand, moor and snow, each asking for another way of driving |
| The ground is the opponent, not the clock | [Epic on SnowRunner](https://store.epicgames.com/news/snowrunner-is-a-trucking-game-where-your-only-enemy-is-earth) | mud over its own depth, ruts that stay, 17 named bogs, slopes at the edge of what a tyre holds |
| You choose the way: short and bad, or long and dry | [MudRunner Mobile](https://apps.apple.com/us/app/mudrunner-mobile/id1465720386) | the esker beside the bog road, the back track round the knoll, the shelf road or the ice |
| Players complain when they can't tell how deep water is | the same game's reviews | depth posts at the fords: white showing over the water, a stock truck wades it; yellow, a raised one; only red, go round |
| And when a map is big and empty | reviews of [Mudness](https://apps.apple.com/us/app/mudness-offroad-car-simulator/id1608170490) | something every few dozen metres: an obstacle, a ford, a hole, a view |
| Real trails: named obstacles close together, with a way round | the [Rubicon Trail](https://en.wikipedia.org/wiki/Rubicon_Trail); [onX's](https://www.onxmaps.com/offroad/blog/a-guide-to-off-road-technical-trail-ratings) and [Trails Offroad's](https://trailsoffroad.com/technical-ratings) ratings | every track graded 2 to 5, on its sign and the map |

| Map | The ground | Its tracks |
|---|---|---|
| **Mudwater** (you start here) | a flood plain: wet hollows between wooded hummocks, a river, a drowned wood, black bog, clay pits, an esker, a knoll with a fire tower | Mudwater Road, Esker Track, Drowned Road, Blackwater Traverse, Widow Ford Track, Sawyer's Track, Riverbed Run, Swallow Loop, Pits Track, Knoll Climb, Knoll Back Track, Alder Track, North Woods Track, Heron Track |
| **Timberfall** | steep wooded hills, a creek full of boulders, a clear-cut, a bald top with a lookout | Timber Road, Creekbed Crawl, Skidder Hill, The Widowmaker, Devil's Steps, Sidehill Track, Backwoods Track, North and East Ridge Tracks, South Fork Track, Cutover Loop |
| **Red Ledges** | domes of bare rock, fins, a slot canyon a truck and a half wide, dunes, a dry lake to go flat out on | Ledge Road, The Narrows, Fin Ride, Broken Stairs, Dune Run, High Shelf Track, North Rim Track, Bowl Track, Pan Track, Red Flats Track, Domes Track |
| **High Fell** | heather and black peat hags, scree, a cirque with a frozen tarn, two tops in the snow | Fell Road, Peat Hags, Shelf Road, Summit Push, Scree Shoot (down only), Tarn Track, East Top Track, Col Track, Low Fell Track, West Gill Track |

**Tracks, not roads.** A track here is one truck wide, wanders as trucks have made it, and is never graded: it keeps the
dips, rises and sidelong lie of the land, and is only dug down to a ford. It wears whatever it crosses: ruts in earth
and mud, bare rock on the domes, sand, ice on the tarn, stones where the snow has blown off a steep. A hill climb goes
straight up the fall line. Each was driven end to end by the test driver: grades 2 and 3 in a stock Thar, 4 and 5 in a
Wrangler with its lockers in; the Scree Shoot can only be driven down.

**The satnav** has no road to follow here, so it keeps to the tracks and prefers the easier ones: across country costs it more
than the hardest track does, and in a gorge or on a cliff more than twice that (`src/game/Route.js`). It changes from one track
to another only where they meet, not where they run side by side with a bank between them.

Trucks start where they belong: the Unimog and the K20 at Timberfall Camp, the rock crawlers at Red Ledges, the G 63
and the Niva at Fell Hut, the rest at Mudwater Camp, and the sports cars on the Pan, the one place in it for them.

`src/world/maps/wildland.js` has what the four share (gradient-noise land shapes, tracks, climbs, woods, standing water);
`tools/routeroads.mjs <map>` lays their tracks; `test/wilds.test.mjs` checks the whole.

## Ultra Pro: Black Monsoon

The hardest world, a card of its own in the lobby (`src/world/maps/ultra.js`): three maps of 2 x 2 km, joined. A stock
truck gets round very little of it. Start from the **Mud bogger** build, let the tyres down (**P**), lock the diffs, and
keep the winch ready.

```
The Tailings |
-------------+---------
The Maw      | Redback
```

| What it comes from | What it does here |
|---|---|
| The [Rainforest Challenge](https://www.sa4x4.co.za/travel-rainforest-challenge-malaysia/) in Malaysia: jungle in the monsoon, rivers that swell till nobody can cross them, trucks winched one behind another through knee-deep mud, a stage of it known as the Twilight Zone | the setting, the weather, and tracks whose pace is the winch's (its mud goes deeper than knee-deep: this is a game) |
| The mud-and-timber truck games ([MudRunner Mobile](https://apps.apple.com/us/app/mudrunner-mobile/id1465720386) and its like): ground that is the opponent, churned deeper by every try at it, and the winch as the last way out | bogs that get deeper where a truck has spun; but in the worst of them always a trunk in reach of the winch, so a truck that is stuck is never lost |
| [Offroad Outlaws](https://apps.apple.com/us/app/offroad-outlaws/id1286538410): rock, mud pit and hill climb close together, all of it open to wander | something of each on every map, a hard way and a harder one between any two places |

None of their maps, tracks or names are in it.

| Map | The ground | Its Ultra Pro tracks | The rest (graded 4 and 5) |
|---|---|---|---|
| **The Maw** (most trucks start here) | a drowned basin half a kilometre across: black mud with no bottom, brown water, a dead forest standing in it, rafts of peat; a river; a drowned valley | The Throat, Sinkers Line, Hungry Mile, Gullet Climb | Drown Road, Corduroy, Rim Track, Leech Run, Breaker Hill and its back track, Fellers Track, Pithead Track |
| **Redback** | red clay hills in thick jungle, cut by gullies; a hillside that came down; a river in spate | Seven Gullies, Grease Pole, Rope Hill | Timber Drag, The Slip, Red Run, Elephant Walk, Spine Track and five more |
| **The Tailings** | an open-cast mine left to the rains: a pit in five benches with a lake in the bottom, spoil heaps, a pond of grey slurry behind its dam, a drain cut through the rock | The Slurry, Highwall, Flooded Cut | Pit Road, Haul Loop, Down the Hole, Dam Crest, Spoil Ridge, Back Way, Overlook |

**Mud with no bottom.** Elsewhere a track through a bog has been trodden to something of a floor. Not here: each bog says
how soft its track itself is (`bed`, `world/World.js` deepAt). How far a Wrangler gets into a level field of it, in low
range with its lockers in (measured, `physics/Vehicle.js`):

| Softer than plain mud by | Stock, 30 psi | Mud bogger, let right down (14 psi) | Where, as wet as it lies there |
|---|---|---|---|
| 2 to 3 | through | through | the tracks between the bogs |
| 5 | through with a run at it; from a standstill, stuck | through | the Corduroy, the Hungry Mile |
| 7 to 11 | a truck's length | through, sunk 60 to 80 cm | the Sinkers, The Lips, Thin Crust |
| 13 | | 50 to 80 m | The Gullet, No Crust |
| 16 | | a truck's length | the Maw (14), and off the line anywhere in the worst of them |

It is the depth that stops a truck: the deeper its tyres go the more mud each has to shove aside, and past its belly its
weight comes off them. New here is the last of it: sunk that far, its nose has to push a wall of mud ahead of it, held by
the mud's weight and strength (`physics/Vehicle.js` plough; the passive pressure on a wall in soft clay), little on
a light truck, whose belly rides up on the mud, and over a tonne on a Unimog buried to its doors. Only in mud this soft: no
bog of another world is, even in the rain.

**Clay.** Wet laterite is close to grease. Its earth has about three quarters of the grip other wet earth has (`slick`), and
the ground never dries past two thirds wet, rain or not (`soaked`). The Grease Pole is as steep as mud tyres hold on it.
Rope Hill is steeper: seven or eight pulls, tree to tree. Hold the brake while you hook on again.

**Trenches** are new, on its Ultra Pro tracks only: ruts a third of a metre deep, the clay between them left standing to
hang a truck up on. Straddle them with a wheel on the middle, or go in and keep the speed up.

Each of the tracks was driven end to end by the test driver in a Wrangler with the Mud bogger build at 14 psi, hooking on
to the nearest trunk whenever it was stuck. `test/ultra.test.mjs` checks the rest.

## Frostline: ice and deep snow

`src/world/maps/frost.js`, two maps joined: **Glass Lake** (`glasslake.js`), a lake over a kilometre across frozen from shore to
shore, with an ice road between snow banks, a race ring scraped on the ice and a ridge where the sheet has buckled; and
**Whitehorn** (`whitehorn.js`), the mountain over it: a pass between ploughed walls, a glacier with crevasses across it, slopes of
powder nobody has driven.

- **Ice** grips about a tenth of what tarmac does. Measured on the game's own physics, a Thar stops from 40 km/h on the lake in 69 m
  on all-terrains, 48 m on winter tyres, 34 m on studs, 29 m in chains. From a standstill it climbs 8% of ice on all-terrains, 16% on
  studs, 20% in chains; on packed snow 25%, 35% and 40% (`test/winter.test.mjs` keeps the order of it).
- **Snow** lies by the wind: thin on the backs, deep in the lee (`snowland.js drifted`, `World.powderAt`). A track is packed hard, and so
  is a camp's yard and the ground before a garage's doors: a tyre goes in a centimetre or two there, and every one of the 34 cars drives
  off from its place as it comes from the maker (`test/starts.test.mjs`). (Until 0.1.58 the yards lay as deep as the slopes and even
  packed snow took a tyre 20 cm in: hardly a truck, and no road car, could leave the camp.) Off the tracks a truck sinks by what its
  tyres press on the snow with: a stock Thar crosses snow three times as loose as it packs at 30 psi and is stopped by four; let down to
  14 (**P**) before it goes in it drives through six. Stuck in it, **P** (or the *Stuck?* panel's button) digs the wheels out and lets
  the tyres down in one.
- **Tyres for it** (`src/physics/Upgrades.js` TREADS, in the garage under Suspension and tyres): *winter* (siped), *studded winter*,
  *snow chains* (best on snow and ice, slow and rough anywhere else, not made for more than 50 km/h) and, for the dunes, a *sand tyre*.
  They are drawn as they are: the sipes, the studs, the chains' links. A car that arrives in Frostline without winter tyres is lent studded
  ones by the camp for as long as it is there (`src/game/Lent.js`); its own build stays as it was. Road cars can be fitted with them too.
- Its bad weather is snow, not rain (a world's `storm`). The snow's drifts, ripples and glitter and the ice's cracks and depth are
  drawn by `src/render/Terrain.js`; the snow-laden spruce is made by `tools/snowtrees.py`.

Every track has been driven end to end by the test driver. Whitehorn's in a Thar (Overlander build) in chains at 12 psi with no
winch, all but the Blue Wall, which took a Wrangler (Rock crawler build) in chains and a run at it; Glass Lake's three wildest
(Pressure Ridge, Overflow, Unbroken) in that Wrangler at 9 psi, the last two with three or four pulls of the winch; its easy ones on
winter tyres. Untouched snow (the races Unbroken and Powder Bowl) starts with the tyres let down for you.

## Sunhammer: the desert

`src/world/maps/dunes.js`: **the Sand Sea** (`sandsea.js`), rows of dunes with a hard windward side and a loose slip face, a star dune
ninety metres high, a gravel corridor between them; and **Kettle Flats** (`kettle.js`), a salt lake to go flat out on with a crust you
can fall through in the middle, a walled wadi and a plateau of sharp stone. Loose sand works as deep snow does (`sandland.js dunes`): at
road pressure a stock truck stops in it, at 12 psi it goes. A sand tyre stands higher in it than lugs do. Bad weather is a sandstorm.

The test driver has done every track here too: the Sand Sea's on sand tyres at 11 psi and at speed (a dune is climbed with what you
bring to it: at a walk it stops two thirds of the way along the Crest Line), Kettle Flats' the same way but for two: the Thin Crust
wants mud tyres and no lifting off, and the Camel Steps, through a gap in the plateau's wall, patience in low range.

## Kaadu: the rainforest and its animals

`src/world/maps/kaadu.js`: a river, two pools, a salt lick, bamboo, and about a hundred animals: elephants, tigers, leopards, chital,
sambar, gaur, wild boar, langurs, peafowl and junglefowl, in herds and families (`KAADU.wild`).

**They think for themselves.** Each has a small language model of the animals' own (0.7 million weights, 0.7 MB,
`public/assets/mind/wild.bin`), run on this computer in a thread of its own, with no connection. An animal feels (hungry, thirsty,
tired), notices (a truck, moving or still or sounding its horn; a cat; its prey; an alarm; a calf gone from sight), and asks the model
what to do. What comes back is what it does, and the thought that goes with it, shown over its head when you are near (Settings: *Animals'
thoughts*). `src/game/wild/Wild.js` carries it out and decides nothing itself; only leaping from under a truck's wheels and
bolting from a charging tiger are reflexes. It was taught by `tools/mind/wild.py` (what such animals do in each moment, and
245 patterns of thought written by hand) with `tools/mind/wildtrain.py`, 13 minutes on four processor cores.

- **They cross the road when they decide to.** A herd whose way lies over a track stops at its edge, and its leader's mind is asked. Before
  a moving truck an elephant mother mostly waits, watches or warns; before one that has stopped she often leads them over, calves in
  the middle. The horn (**O**) or a gunned engine close by makes her stand her ground, and sometimes charge.
- **They eat, drink, rest and raise young.** Calves keep to their mothers, are nursed, get lost and are looked for, and grow up;
  new ones are born when nobody is near. The forest is kept as you left it (in this browser or app).
- **They hunt.** Tigers and leopards stalk, chase, mostly miss, and sometimes eat.
- **They move as animals do** (`src/game/wild/Body.js`): no recorded movement; legs solved from where the feet are, the gait
  following from size and speed. In the test a planted foot slides under an eighth of what the body moves.

Each player sees their own animals for now: a friend's herd is somewhere else.

**What makes it a rainforest and not a wood** (`src/world/Plants.js`, `src/render/Undergrowth.js`): plants of a few great waxy leaves, palms
too young for a trunk, red-hearted rosettes, and vines hanging in strings out of the big trees (never lower than 5.4 m over a track).
Leaves are yellower against the sun than in front of it, and shine after rain; the stones wear cushions of moss.

**The air is damp** (a map's `damp`, `src/render/Beams.js`; High graphics and up): along each line of sight the sun's own shadow map says
where the sun gets through the leaves, so shafts of light stand in the gaps between the crowns whichever way you look, and the cars
drive through them; thicker in the morning and after rain, and by moonlight too.
On Low and Medium a plain mist between the trees stands in for it, at no cost.

**The Veil** (`src/render/Falls.js`): above the Ranger Road's ford a stream comes over a bluff, 12 m down into a pool open to the river. Up the
Riverbed it is some 90 m from the ford, and you can drive into it. What is seen anywhere on the sheet is what went over the lip as long ago
as water takes to fall that far, so its strands stretch and tear as they gather speed; drops fly off it and up from the pool, and mist
stands over it. A map's `cascades` puts one anywhere there is a face of rock.

Its nine tracks have been driven end to end by the test driver: six in a Thar (Overlander build, mud-terrains), and the Ranger Road,
the Riverbed (six pulls of the winch) and Tusker's Wallow in a Wrangler (Rock crawler build).

## Norbu La: the high pass

`src/world/maps/norbu.js`: a valley at 4,600 m, a gorge, and the pass at 5,004 with a frozen lake behind it. **The Balcony** is a
shelf blown out of the gorge's wall; **the Loops** climb out of it in hairpins; **the Old Road** is what the Loops were
built to be rid of, with two landslides across it nobody clears; the **Nala Track** fords meltwater with ice at its
edges; the **Cairn Steps** go straight up a bare ridge. A tea house, a monastery on its rock, prayer flags, herders'
tents and four herds of yaks.

- **Thin air** (`src/physics/Air.js`): the standard atmosphere's pressure and temperature for the height you are at (the
  chip by the engine says it, and the share of its power the engine has left). An engine that breathes for itself loses
  as much as SAE J1349's correction says it does: 56% of its torque is left at 4,500 m. A turbocharged one keeps 79%.
  An electric motor doesn't breathe. There is less drag, too.

## Cinderback: the volcano

`src/world/maps/cinder.js`: a cone 300 m high with a lake of lava in it, a river of it down one side, flows gone cold (**the
Clinkers**), a fissure (**the Rift**), hot springs (**Steam Valley**) and a plain of ash.

- **Ash runs:** on a slope steeper than it cares to lie at, what a tyre stirs goes downhill and takes the truck with it
  (`src/world/World.js` runAt; the more it spins, the faster). Cross a slope aiming above where you want to be.
- **Lava** (`src/world/Lava.js`, `src/render/LavaView.js`) lights the ash clouds and the ground beside it at night, takes a tyre in a
  few seconds and the truck not long after. **The Roof** is a tunnel's lid, and bears. Its bad weather is ashfall.

## Slackwater: the tide

`src/world/maps/slackwater.js`: an estuary of mangroves, a village on legs, plank bridges, a lighthouse at the end of a spit.

- **The tide** (`src/world/Tide.js`) goes from low water to high, three metres, in eight minutes, and out again in eight. It is
  the same for everyone in a room. The chip on the dash and the board at the landing say how high it stands and when it turns. At low
  water the flats and **Boatman's Ford** are roads; at high water they are sea. Races that need a tide start on it.
- **Plank bridges** (`src/world/Decks.js`) are driven on, piles and all. The boats lie on the mud and come up with the water.
- Crocodiles in the creeks, and a tigress who swims.

## Goliath: the open pit

`src/world/maps/goliath.js`: a pit 150 m deep in ten steps, the haul road down it, two spoil tips, a crusher, conveyors, a shovel.

- **The haul trucks** (`src/world/Haulers.js`, drawn by `src/render/HaulerView.js`) are fifteen metres long, go loaded at 22 km/h
  and empty at 37, tip at the crusher and load at the shovel. They keep left, blow twice at whatever is in front of them,
  and don't stop. Where each is comes from the clock alone, so everyone in a room sees them in the same place.
- Floodlight towers with pools of light under them after dark, dust all day, and the heaviest delivery jobs in the game.

## Ngurumo: the plains

`src/world/maps/ngurumo.js`: grass up to the bonnet, granite kopjes, baobabs, a dry river (**the Korongo**) you can drive down,
black cotton soil, and about a hundred and thirty animals with minds of their own: a pride and two brothers, elephants with
ears the size they come in Africa, giraffes, buffalo, gnu, zebra, gazelles, a leopard, wild pigs and crocodiles.

- **Storms come by themselves**, one about every quarter of an hour, with lightning that lights the whole plain and its
  thunder as long after as it is far away (`src/render/Lightning.js`).
- **Then the river comes down:** its bed is sand until enough has fallen, and a metre and a half of brown water after
  (`spate`, `src/world/World.js` setFlood). The black soil turns to grease at the same time.
- Mind the aardvark holes.

## Inchworm Valley: rock crawling

`src/world/maps/inchworm.js`: granite domes either side of a creek and seven lines over them, each marked in its own paint on the
rock and with a board at its foot: white, green, blue, yellow, red, black, and **Inchworm** itself, the headwall. Their
ledges and boulders are a quarter as big again as the same grade's elsewhere, and closer together (`crawl`,
`src/world/Obstacles.js`). Stock trucks do the first four; red wants lockers, black a crawler's build, and
Inchworm lets up some crawlers and not others: three of the four it was proved with, the last time. Low range, 10 psi, one wheel at a time.

## Cape Meridian: the highways

Eight kilometres a side of tarmac (`src/world/maps/meridian.js`), for the sports cars: an original map, not one out of any other
game. A four-lane ring of twenty-one kilometres runs from the bay's long stayed bridge up the shore, through two avalanche
galleries at the mountain's foot and a tunnel under a spur of it, down the edge of a desert and home through the south woods; across the middle go the
quick two-lane roads: Summit Pass and its hairpins, the arch over the Halden's gorge, Canyon Road out through the red walls, the
Valley Road through the farms, Forest Road, and the Cape Road to the lighthouse. The game starts at
Meridian Motors in the harbour town. A test driver on the game's own physics takes a Corvette round the ring in 5:14 without
touching anything; the medal times come from that driver, in that car and in an E30.

- **The summit**: off the pass a road of ten hairpins climbs three hundred and fifty metres up the mountain's south face to a level terrace at
  640 m, the highest ground there is: an observatory, and a car park with its noses to the rail over all of it. The mountain is laid
  to its two roads (`laid`, `climbed`), a hillside from one traverse to the next, so that there is a view from every bend.
- **Viewpoints**: the summit, four car parks beside the roads, the pass and the lighthouse. Stopped at one, J (the event key; right stick
  pressed on a pad, VIEW on a touch screen) takes the camera out over the rail and slowly across the country, what is out there named and how
  far off it is (`src/ui/Vista.js`; a landmark's `vista`). Anything that drives brings it back.
- **The Raceway**: two and a half kilometres on the desert floor, with pits, stands, kerbs and walls of tyres, off the highway by a road of its own.
- **Port Meridian**: streets off the valley road with kerbs, pavements and lamps; each house on its plot, a wall and a gate to the street
  (`src/world/Gardens.js`, the same walls for the eye and for the car).
- **What stands along the roads** (`src/world/Highway.js` works it out from the roads and the ground, `src/render/HighwayView.js`
  draws it): crash barriers where the land falls away or a bend throws a car outward, the bridges' decks and parapets, the tunnel,
  the lamps, the signs. A tunnel goes through a hill and a gallery stands at the foot of one: the earth over them (`coverOf`) meets the slope
  at its edges. What is swept along a road is a profile in `src/render/Sweep.js`, and a test asks of each whether it faces those who
  see it (the first tunnel was made inside out: from within, lamps in the open sky). The barriers are long flat things to the physics, not rows of posts: a car that meets one at an angle
  slides along it and loses what the scrape costs; head on it stops.
- **Traffic** (`src/game/Traffic.js`): ten of the game's cars, made plain (`tools/trafficcars.cjs`), nine to twenty-six at a time by
  the graphics chosen. They keep right, keep their distance, move over for a slower one, turn off on to the side roads and wait at
  the end of them, and pull over for a siren. One that is hit slides and spins as its weight and yours say, and stands there with its
  hazards on.
- **Police** (`src/game/Pursuit.js`): patrols stand on the verge every couple of kilometres. Over 130 km/h on the highway or 90 on the
  small roads in sight of one, or into one, and it comes after you. The longer it goes on the hotter it gets, one to five stars: more
  cars, faster ones, cars coming in ahead of you, roads blocked with a gap left in them, and from four stars spikes across the gap,
  which flatten the tyres that cross them (Y fits the spare). They are cars on the same physics as yours (an NSX as it left the factory, and a
  Skyline when it gets hot), and nothing helps them along. Out of their sight for ten seconds (one star) to twenty-four (five) and you are away, and paid for it; stand still for
  three seconds with one beside you and you are caught, and pay a fine. Being towed out of it counts for neither. They are on the
  small map, red and blue.
- **There is a person in each** (`src/game/Officer.js`): a face, a name on the radio, and their own skill, nerve, temper and patience. They know what
  they have seen, a moment late, and what the others tell them; they look ahead, not through hills, and less far in the dark and the rain.
  They choose about once a second what to do (follow, close, box, bump, ease off, give up), misjudge a bend now and then, take fright at speed and
  at a knock and get over it. Lose them and they drive on after you a while, then look about. Stand still and the one who caught
  you gets out, walks to your window and says what it is about (`src/game/WindowStop.js`, `src/render/OfficerView.js`).
- **Races**: nine on the open roads and the circuit, and three with the police in them from the start (Hot Coast, Hot Flats, and Wanted, all the way
  round at four stars), where being caught ends the run.
- Both can be turned off in the pause menu (Traffic, Police). With friends in the room the roads are empty but for you: each player's
  game would have traffic of its own, and a friend would drive through yours.

## The open world

Coast to Snow, the road world in the lobby: the Konkan Coast, the Kerala Ghats and Ashwood Valley in one world
12 km across (`src/world/maps/world.js`), with eleven stretches of new country filling it round them, so it is land
from edge to edge, as a Forza map is: drive from Kashid beach up the ghat, across the upland, into Kerala's tea hills
and over the pass to Ashwood's snow, or north along the coast highway past Korlai's fort to the wind farm and Koyna's
lake, or south down the Deccan escarpment to the fields and the town, all without a loading screen. The satnav plots
a way between any two places in it by road and track (from the coast's station to Ashwood's: 18.6 km).

**Where you start** in it depends on what you drive (`src/world/homes.js`): each kind of car has a home suited to it, and its
map is built first (after the maps it is laid onto), so the game starts there. The heavy trucks (the Unimog, the UAZ
Hunter, the K20) start at the Bearwood Timber Camp in the taiga; the rock crawlers (the Wrangler, the Bronco, the
Ranger Raptor) at Lalghati Base in the canyon; the Defender and the Willys at the Ashwood Ranger Station; the G 63 and
the Niva at the Pass Hut; the Thar Roxx and the Pajero at the Ponmala Forest Station in Kerala; the Power Wagon at the
Ghat Dhaba; the Hummer H1 at the Bhimashankar Rest House; the Hummer EV and the Cybertruck at Shivapur Motors; the
Thar at Kashid Motor Station; the U8 on Kashid beach, by the sea it can swim in, and the Land Cruiser and the Prado on its sand; and the sports cars on the North Coast
Highway at Korlai. Drivers who share a home each get a bay of their own, side by side or in rows: the yard is searched
for dry, level ground clear of trees, posts, rocks and buildings, and a bay another truck is in is left to it. The same
goes for a station you are towed back to or travel to.

**Open country and mud.** The new stretches' woods stand in stands with open ground between them (the taiga, Koyna
Glen, Bhimashankar and the pass thinned to between a third and a half of the trees they had), and every stretch with
ground level enough by its tracks has open **mud fields** (`mudFields` on a map, so many a km of track;
`src/world/WorldGen.js`): broad flats of churned mud 50 to 120 m across that a track runs through or a dirt road runs
beside, a shallow lumpy dish with pools standing in its low spots and no trees on it. The open world's maps have more
besides (each its own random numbers, so the standalone maps are built as they were):

- **Rock fields** (`rockFields`, so many a km): outcrops 35 to 80 m across beside the tracks and roads, bare rock
  heaved up a metre or two in lumps, big boulders strewn over it and only small ones, bedded down, on the track
  through it. No trees grow on them.
- **Muddy stretches** (`mudTracks`, the share of a track's length): 40 to 120 m of a level track churned to mud, its
  verges too, the ruts sunk deeper and water standing in them every 15 to 30 m; on a dirt or gravel road, its verges
  and shoulders. Kept off the river, so a ford stays as deep as it was.
- **Loose rocks** (`looseRocks`, so many times the usual): boulders scattered over the open ground, kept clear of the
  roads and the tracks.

All of it is kept off the race courses, so the par times hold, and comes as close as 50 m to a home station. Walking
every road and track in 10 m steps, before and after:

| Map | mud within 40 m, before → after | boulders within 40 m, before → after |
| --- | --- | --- |
| Konkan Coast | 1% → 27% | 14% → 46% |
| Kerala | 7% → 35% | 18% → 58% |
| Ashwood | 9% → 46% | 34% → 62% |
| Kashid Ghat | 5% → 31% | 22% → 45% |
| The Pass | 0% → 16% | 61% → 75% |
| Korlai | 29% → 47% | 11% → 48% |
| Borli Valley | 6% → 45% | 8% → 55% |
| The Table Land | 4% → 49% | 18% → 60% |
| Chalkewadi | 2% → 34% | 6% → 57% |
| Bhimashankar | 0% → 44% | 10% → 49% |
| Koyna Glen | 4% → 31% | 19% → 52% |
| The Deccan | 8% → 29% | 16% → 48% |
| Bearwood Taiga | 77% → 84% | 9% → 60% |
| Lalghati Canyon | 61% → 89% | 65% → 76% |

**Worn tracks.** The open world's tracks (`wornTracks` on a map; `src/world/Worn.js`) are worn into the land the way
years of trucks wear a jeep track, as the tracks in MudRunner or Expeditions are, not laid on it like a road:

- **The bed** sinks 10 to 25 cm below its verges, which come up to it over 3 m rather than a smooth 6 m ramp (where it
  is cut into a slope or built up over a drop, over the whole 6 m still). It follows the lie of the land more closely
  along its length, but is still graded, so it is never steeper than a stock truck climbs, and it lies level across.
  A building's yard beside it is levelled up or down to the track over a bank, never into its bed (a house's yard
  below the Anapara Track had cut a 3 m step into it that trucks went over the edge of).
- **Two ruts** run where the wheels go, 1.6 m apart, each 60 cm across. They wander from side to side down the track
  and are 5 to 15 cm deep on earth, a little deeper in mud (where trucks press their own ruts deeper as they pass),
  shallow on gravel and hardly there on rock. The spoil stands a little proud beside them. They steer a truck as
  any rut does (see Ground, in the physics).
- **Potholes** cross the track here and there.
- **Washboard:** on a track's dry earth, gravel and sand, traffic beats the ground into ripples across it, crest to
  crest 0.72 m (field observations put washboard at [0.5 to 1 m](https://ar5iv.labs.arxiv.org/html/2007.05109)), up
  to about a centimetre either side of the ground (2 cm from crest to trough, as a surveyed unpaved road's averaged,
  [21 mm](https://www.issmge.org/uploads/publications/1/141/1394.pdf)), in patches along about half its length a few
  tens of metres long (`src/world/Worn.js` ripple). None on grass, whose roots hold it, nor in mud, nor on a rough
  track, which nothing drives fast enough. The tyres ride over the ripples themselves, so the truck rattles over them
  at speed: a stock Thar's body shakes about 0.8 m/s² rms over them from walking pace to 80 km/h, ten times what the
  smooth track gives, its wheels still on the ground and its braking no worse. The ground draws them banded, the
  troughs darker with the grit gathered in them, the crests paler, and lit as relief.
- **A rough track** (`rough` on a route: the taiga's Muskeg Trail) is worn as a truck has to crawl: its ruts 13 to 29 cm
  deep on firm ground, a hole every 6.5 m or so in one rut and then the next (an axle twister: the truck rocks from one
  corner to the other with a wheel in the air) and now and then one right across, roots across it on its firm ground,
  and the trees left close either side. The roots are drawn as roots, gnarled tubes of bark lying across the ruts and
  the hump and diving under the verges (`src/render/Roots.js`), each the bump the tyres climb: its top is the bump's
  top and it is as wide at half its height, so a tyre sits on the root, not in it. Their bark is grey-brown and
  furrowed, rubbed to the pale wood where the wheels go over them and mossy out under the verges. Most of the holes
  hold the rain 10 cm below their rim (`holeWater`, on firm ground as in the mud; the odd one is drained): brown
  water with wet banks, and a tyre that drops into one is in it, so it splashes, sounds and washes off mud as water
  does anywhere.

**How hard a trail is.** The open world's trails are graded 1 to 6, as an off-road club's are, and each has obstacles on
it to suit, planned as its map is made (`src/world/Obstacles.js`, `src/world/maps/grades.js`), with easy going between
them to read the next one in:

| Grade | What is on it | What it asks for |
|---|---|---|
| 1 Easy | a two-track, no obstacles | any car with some clearance |
| 2 Moderate | ledges to 17 cm, rollers, shallow washouts, one every 40 to 70 m | four-wheel drive |
| 3 Hard | ledges to 26 cm, rocks and logs to climb, axles crossed up, mud holes, one every 20 to 35 m | low range |
| 4 Severe | ledges to 37 cm, gullies half a metre deep, one every 10 to 20 m | low range, lockers, a line picked through each |
| 5 Extreme | ledges and rocks to 47 cm, one every 7 to 15 m | lockers and big tyres, or the winch |
| 6 Ultra Pro | mud with no bottom, trenches worn deeper than an axle clears, wet clay to 60%, one every 6 to 12 m | a mud build, tyres let down, and the winch as well |

- **Steep wet clay** (Ultra Pro's climbs, over 26%) has no rocks or ledges laid on it, only the ruts: the clay is the obstacle, and it wants a
  run at it.
- **What is on them:** beds of rock standing across the track in steps, lower on one side (that side is the line); humps
  left and right by turns that stand a truck on two opposite wheels; the bed tilted towards the drop; rollers;
  gullies cut across at a slant; holes of brown water and mud; fallen trunks to climb and logs laid side by side over
  soft ground; and stretches strewn with bedded stones, some to straddle and some to put a tyre on. Each is on ground
  that would have it: ledges on rock, washouts where it climbs, trunks in the woods, holes on the level.
- **Sizes** follow how real trails are rated (onX Offroad's
  [technical trail ratings](https://www.onxmaps.com/offroad/blog/a-guide-to-off-road-technical-trail-ratings),
  [Trails Offroad's](https://trailsoffroad.com/technical-ratings)), where a ledge of a foot or so makes a trail hard and
  two feet an extreme one.
- **Six new trails** were laid for it: the **Slickrock Loop** (canyon, 5), the **Boulder Nala** up a dry stream bed (Deccan,
  5), the **Crag Staircase** (Ashwood, 5), the **Windfall Trail** through storm-felled woods (Ashwood, 4), the **Monsoon
  Nala** (Kerala, 4) and the **Old Skid Road** (taiga, 4).
- **The trail log** (`src/game/TrailLog.js`): driving onto a graded trail names it, says how hard it is and what it asks
  for. Drive it end to end, either way, in any truck and as many goes as it takes, and it is in the log for good and
  pays once by its length and grade. No clock. Each trail's start is on the map (M) in its grade's colour with how much
  of it you have driven, and on a sign where it begins.

The ruts are too fine for the ground's grid, so they are reckoned at each point from the track's line, the same for the
physics (the wheels drop into them) and the drawn ground. The terrain's shader draws the track a pixel at a time
(`src/render/Terrain.js`): the ruts pressed dark and smooth, with tread marks, and water standing along them in the mud;
the hump between them grown over in clumps of grass, with grass tufts standing on it (`src/render/Grass.js`); the bare
earth trodden browner; and the verge's grass reaching in to a ragged edge instead of a line. Where a track runs on into
the next map, its ruts run straight down the middle at an even depth, so the two maps' ruts meet. The ground's
vertices carry the track's place out a step past its reach, and the shader draws nothing where a triangle still runs
off it: they used to carry none there, and between one on the track and one off it the shader drew a false pair of
ruts along the edge of the track's reach, stepped as the vertices are.

**Rocky hills.** A rocky hill's rock is not a smooth bank with a picture of rock on it. The open world's bare rock
(`rockRelief` on a map; `src/world/Bedrock.js`) is built as geology builds it: an outcrop's outline is set by its
joints and its steps by its bedding (Migoń and others, on the tors of central Europe).

- **Beds:** the rock lies in beds a metre or so thick (some thinner, some a few metres), their planes wavering over
  the hill. Where they come out on a slope, most stand out as a ledge over the recess at the foot of the bed above,
  shadowed as deep as the ledge stands out; about one in five weathers flush, with no ledge, so the beds either side
  stand as one thicker unit and the steps don't come in an even rhythm. Every fourth bed or so a bench stands out
  farther, about five metres apart up a face. A gentle slab crosses in low stair steps of 10 to 20 cm, the slickrock
  steps a rock-crawling trail is rated by; a steeper face goes up in ledges and benches standing up to half a metre
  out.
- **Joints:** two sets of near-vertical cracks, 2 to 4.5 m apart, cut the rock into blocks. As a massive rock's do,
  each runs through a few beds rather than stopping at every one (so they don't stagger like courses of bricks), and
  they wander, crowd together in places and leave long unbroken stretches in others (from half their spacing to six
  times it), rather than ruling the rock into a grid. A face shows the set running across it; one lying askew to both
  shows each faintly, rather than the two crossing in diamonds. On a slab, each block stands a little proud of or sunk
  below the next, and the cracks between them are open: about a hand's width with their weathered edges, coming and
  going along their length (drawn as a share of the block, up to 70 cm wide, they lay over a canyon as a dark web).
- **Where it is real:** the relief is in the ground itself. The wheels climb its steps, and the drawn ground's
  vertices are moved by it out to about 70 m. The terrain's shader lights every pixel of the rock from the same
  function: its noise is copied bit for bit in JavaScript and checked against the GPU's to under a fifth of a
  millimetre. On a track over the rock it is worn down to a third, and at a map's edge it fades out, so the map meets
  the next one or the land beyond as its ground does.
- **What the ground can't draw:** its vertices are half a metre apart at the closest. Up a face steeper than about 35
  degrees the beds come too close together across it for that, and drawn there they turned into a zigzag. So up such
  a face the ledges are in the lighting only and the ground carries the benches; past about 60 degrees, the benches
  too are in the lighting only. In the ground, the ledges' lips and the cracks are rounded off, and the rock's
  roughness is in the lighting only: drawn sharp, they stood out of the ground's outline in steps up close. The
  ground as drawn is 1 to 2 cm off the relief up close (10 cm at worst), and 3 to 7 cm off farther out.
- **Far off:** where the ledges are under a few pixels (from some 30 m on a face seen square, sooner on one seen
  aslant) the benches stay in the lighting, and each bed keeps a shade of its own, out to where they too are under a
  few pixels; and every ground's texture is mixed there with itself over a tile three and a half times the size,
  turned, so its repeats don't line up into a pattern (they had laid a rock face out in rows of scales).
- **Tors:** on each map's most prominent crests stand free-standing stacks of the blocks the joints and beds part the
  rock into. Two or three blocks a column, the lower ones broader, rise from bare rock on the rounded top (1 to 4 a
  map). They are on the map, and in its fast travel list.
- **Clitter:** the blocks a tor has shed lie strewn in trails down the slope below it.
- **Loose stones** (`render/Stones.js`) are drawn only, 2 to 12 cm; a tyre treads those it rolls over into the ground, down
  to its own underside, so none shows inside it.
- **Talus:** at the foot of each rock face, the stones it has shed lie in an apron, thickest close under the face,
  the bigger ones rolled farther out.

All of it keeps off the tracks, the courses, the buildings and the beacons, and is drawn from its own random numbers,
so the maps on their own are built as they were. Driving on it costs the physics about half a millisecond more a frame.

**Deep mud and river rocks.** Two places to go for the hard stuff, both on the map and in its fast travel list (under
*Deep mud and river rocks*, nearest first) from the start, wherever you begin (a map not in yet is loaded and you're
taken there once it's drawn; the bogs' spots, which its generator works out, are kept in `BOG_SPOTS`,
`src/world/OpenWorld.js`, and checked against what it builds), and both kept off every event's course:

- **Kashid Bog and Coast Road Bog** (`deepBogs` on the coast; `src/world/WorldGen.js`, `World.deepAt`): the two mud
  fields nearest Kashid Motor Station, 130 m and 290 m from it, just off the coast road. Each field's dish is sunk a
  further quarter of a metre off its track, with pools of standing water in its low middle, and its mud is softer
  towards its heart: 3.4 times the coast's mud in Kashid Bog's (2.4 in the smaller one's), easing back to the field's
  own over its outer edge. That is deeper than the taiga's mud. A stock Thar, Ranger or Wrangler that keeps its
  momentum ploughs across with its tyres sunk some 30 cm; one that stops in the middle may not get going again, and in
  the rain or crawling in low range one bogs down climbing out of the dish. It is the 4x4 driver's rule, "as slow as
  possible, as fast as necessary": enough momentum to carry through, and wheel speed rather than more torque once
  the tyres are spinning ([CarAdvice, 4x4 tips on mud](https://www.caradvice.com.au/762941/4x4-tips-slingin-some-mud-the-right-way/)).
  Fast travel sets you down on firm ground at its edge, facing in.
- **Kundalika Rocks** (`KUNDALIKA_ROCKS` in `src/world/maps/world.js`), in the Konkan Ghat where the Kundalika South
  track fords the river below the bank the river track ends on. The [Kundalika](https://en.wikipedia.org/wiki/Kundalika_River)
  runs from the Sahyadri to the sea at Revdanda over the basalt of the Deccan Traps, which underlies all of
  Maharashtra and whose rivers run entrenched in it ([Joshi 2017, IGI field guide to the Deccan inland](https://indiageomorph.org/uploads/docs/IGI%209th%20ICG%20Field%20Guide_Deccan%20Inland_Joshi%202017.pdf)).
  So here the river spreads wide and shallow over its rock: the track wades some 60 m of it, 0.5 to 0.66 m deep (it
  was 2 m deep before, and the track could not be driven). Its banks are bare rock for 4 to 16 m up from the water, with the bedrock's ledges in
  them; slabs of it step down into the water; and some 1,200 boulders lie in clusters in the shallows and up the banks,
  a fifth of them more than 2 m across. On the track's own line lie only stones bedded in, up to about 25 cm proud, to
  crawl over (stock trucks cross in about 40 s at a walk, with nothing in the intake); off it, a line through the
  boulders has to be picked, or the truck hangs up or rolls. Its rock is coloured dark grey, as scoured basalt is
  (the Ghat's own tint; the rest of its ground stays the coast's colours). Fast travel sets you down on the bank above
  the ford.

  Its rock in the water is slippery, as river rock is: rubber on stone, wet, grips at 0.6 to 0.7 on a coarse face but
  about 0.22 on sandstone polished smooth and 0.01 or less on polished limestone (Stutzenberger and Havens, [Kentucky
  highway research report 124, 1958](https://uknowledge.uky.edu/ktc_researchreports/1238)), and a river's stones are
  polished smooth and filmed with algae. So a boulder's face, or a ledge, under the water grips at 0.3 (`RIVER_ROCK`,
  `src/physics/Surfaces.js`), under half the grip of the gravel bed round it; within 0.6 m above the water, splashed,
  it is wet rock, as in the rain (73% of dry); away from the water, dry (`stone`, `src/world/World.js`). They are drawn
  so too: under the waterline dark and glossy with an olive-brown film, and wet and dark a hand's breadth above it
  (`src/render/Rocks.js`). The track's own ford, on the stones bedded in its line, is as it was; off it, across the
  boulders, a 4x4 with open diffs spins on their slimy faces: of two lines across the river 12 m either side of the
  ford, a stock Wrangler crawls both (33 and 43 s), a stock Thar spins out on both, which it crossed before. A
  22-degree slab a Wrangler walks up dry it can't climb slimed under a river (`test/riverrock.test.mjs`). Pick the
  line on the gravel between them.

The bogs' extra pools no longer let any puddle be carved into a river: a track's puddle on a shallow ford had dug a
metre-deep mud hole in the riverbed. The Konkan Ghat's rule that grows its steep rock over, as Kerala's is, now comes
before a map's own word on its ground, so rock a map lays bare stays bare. The maps driven on their own are unchanged.

The country is laid out as the real country round Kashid is: the stretches north of the coast and the Deccan to the
south stand on the same real elevation data as the coast (its bake carries the heights 12 km out, every 40 m), their
own features made on top of it; the roads through them are routed over the ground (`tools/routeroads.mjs`, below).

- **Korlai** (1.8 km, north of the coast, on the sea): the coastal plain carried north, and Korlai's headland out
  into the Arabian Sea, a ridge with sheer sides. Along its crest stands the old Portuguese **fort**: 150 m of
  curtain walls with merlons, standing on the ground all along, round bastions at the corners and along both sides,
  gateways at either end with the road through them, and the gable of its ruined church inside; the lighthouse
  stands at the tip. The bazaar behind Revdanda beach, and the creek's mud flats.
- **Borli Valley** (1.8 km): a broad valley under a wooded ridge, Supegaon lake in it, a hamlet at the end of its lane and a
  track up to the lookout on the ridge.
- **The Table Land** (1.8 km): a laterite ridge, and on it a mesa, sheer-sided and flat-topped, a gravel road up onto
  it and a track round its top; the coast highway goes through the ridge at Devkund Gap.
- **Chalkewadi** (1.8 km): the high ridges over the coast's north-east corner, bare to the wind, and along their
  crests ten **wind turbines**, 62 m towers with 31 m blades, all facing into the monsoon wind from the west-south-west
  and turning, each at its own pace, a red light on each for aircraft.
- **Koyna Glen** (2 km, under Ashwood): a long lake in a deep valley, held behind an earth dam, pine and fir up its
  sides; the Koyna road comes down off Chalkewadi through a gap in its west ridge and along the shore to the dam, and
  the Pinecrest trail climbs from the dam to Ashwood; the Glen Head Track climbs north out of it over the ridge.
- **Bearwood Taiga** (2 km, the far north, over the ridge at the head of Koyna Glen; `src/world/maps/taiga.js`):
  logging country in the manner of the mud-and-timber truck games, open ground under a big sky: stands of dark spruce,
  pine and fir with wide clearings, meadows and old cuttings between them (about 24,000 trees, a lone one here and
  there), the tracks' verges cleared 20 m back, the wet ground all but bare (a birch, a dead snag), the Bearwood river
  winding west across a boggy basin, and its ground in Ashwood's textures (brown mud, not the coast's red laterite),
  dark and muted. The Timber Road comes
  over the ridge from the glen to the **Bearwood Timber Camp** on a terrace above the river: the garage, a **sawmill**
  (an open shed on posts under a tin roof, the saw bench and its blade, a log deck, a heap of sawdust, stacked boards)
  and the log yard. The Bearwood Ford Track crosses the river and climbs to the cutting in the far woods; the
  Blackwater Track runs round the bog and back across the river at the west ford to the log landing; the Deep Ford
  Track crosses it between them; the Lookout Track climbs a knoll to a watchtower; the **Muskeg Trail**, an old logging
  trail left to rot, winds through the woods north of the bog from the ford track to Blackwater Track, the trees close
  in either side of it. **Log piles** (stacked in a pyramid,
  pale cut ends, stakes either side, solid to drive into) stand at the camp, the landing and the cutting.

  All the going those games have, each its own ground under the tyres (`src/physics/Surfaces.js`), measured on the
  generated map and driven on the physics:

  | Going | Where | What it does to a truck |
  |---|---|---|
  | Gravel | the Timber Road, all of it (a trail can be laid with its own surface: `surface` on a route) | fast and loose: less grip than dirt, slides in the bends |
  | Deep mud | the tracks across the wet ground (a fifth of the map is mud), mud holes on their level stretches | deep mud (`deepMud` 2.2): the tyres sink up to 0.53 m and dig in when they spin; the faster you plough, the harder it drags |
  | Mud fields | nine open flats of churned mud 60 to 100 m across that the tracks run through, pools standing in their low spots | the whole field to plough across, or round its edge; no trees on them |
  | The Mud Pit | by the camp: a borrow pit dug a metre down, 0.36 m of water over the mud | a Thar, a Wrangler and a UAZ all wallow through in low range, flat out (90 m in 15 to 28 s, the UAZ slowest), their tyres 0.3 m down in the mud |
  | Swamp | Blackwater Bog: its lowest third under black pools up to 0.4 m deep, the tracks kept dry round it | mud under water: the tyres sink and slip, and the water drags |
  | Shallow fords | the Bearwood Ford and the west ford, 0.4 m over a riverbed of stones | wet but firm; the banks up out of them are steep (the west ford's north bank: a stock UAZ needs low range) |
  | Deep ford | the Deep Ford, 1.02 m over the ford's bed and deeper either side of it, the river running through it at 2.2 m/s | a stock air intake (0.95 m) goes under, and the current takes a light truck: a 2 t Thar or Wrangler, lifted by the water, is carried off downstream (in still water it would get across choked to 35% of its power on cosmetic damage, and with the snorkel at full power); the 3.3 t Bruiser and the 3.65 t H1 are pushed but get across; the Yangwang U8 floats, and the river carries it while it paddles |
  | Shallows and sand | the Bearwood Shallows above the ford, ankle deep (0.24 m) over gravel for 120 m, a sand bar on the inside bank | the river to drive along; soft sand that sinks and drags |
  | Rock | the Boulder Field on Lookout Hill's flank: 343 boulders up to 2.8 m on bare rock | the grippiest ground there is, the boulders to crawl over in low range |
  | Rough trail | the Muskeg Trail, 0.95 km: on its firm ground ruts 13 to 29 cm deep (deeper than a stock Thar clears under its diffs, 21 cm), a hole every 6.5 m or so, 18 to 40 cm deep, in one rut and then the other, one in five right across, and roots 7 to 15 cm high across it; half of it mud (`rough` on a route: `src/world/Worn.js`) | crawl it: in low range at a walking pace a stock Thar rocks through the holes a wheel in the air, its diffs ploughing the mud between the ruts; faster it crashes down into them and onto the roots (the Muskeg Trail event counts each hard knock), and too slow in its mud it sinks. A stock Ranger gets stuck |
  | Steep climbs | the Lookout Track (31%), the ford banks | low range and lockers |
  | Open ground | the clearings and meadows between the stands | drive anywhere: across country between the tracks |

  Beacons mark the Mud Pit, the Deep Ford, the Boulder Field and the Shallows.

- **Lalghati Canyon** (2 km, west of the taiga and north of Chalkewadi; `src/world/maps/canyon.js`): red rock country in
  the manner of those games' canyon maps. The Bearwood leaves the taiga across its west edge (at its own level, 66 m)
  and runs west through a broad canyon it has cut 110 to 125 m down into a plateau of red sandstone, its floor wide
  open (280 to 340 m across between the walls), then north out of the world. Its walls stand in ledges, beds of harder rock 8 to 13 m deep over steep faces of softer (the generator steps
  the ground, the terrain shader draws the beds and their joints, and the map's tint colours the strata in bands of
  cream, orange and deep red); fallen blocks lie at their feet. The beds stand out in three dimensions too, as
  bedded sandstone weathers: at the lip of each bed a ledge of the harder rock juts 1 to 2.5 m out over the face below,
  the recess under it in shadow, and here and there a thinner one partway down a face, cut by joints into blocks that
  stand out a little more or less than the next (a map's `ledges`: `src/world/Ledges.js` traces each bed's lip along
  the walls, `src/render/Ledges.js` builds the slabs a square at a time near the camera; none within a few metres of
  a track). Here and there at the foot of the gorge's walls the softer rock has worn back under the harder into an
  alcove, an arched hollow 25 to 50 m across and 10 to 15 m deep under an overhanging brow of rock, with room to drive
  a truck in under its roof (a map's `alcoves`: `src/world/Alcoves.js` is their shape, the map cuts the floor into the
  ground and `src/render/Alcoves.js` builds the roof over it)
  ([NPS: Navajo National Monument](https://www.nps.gov/articles/nps-geodiversity-atlas-navajo-national-monument-arizona.htm),
  [NPS: Mesa Verde's alcoves](https://www.nps.gov/meve/learn/historyculture/cp_cliff_palace_alcoves.htm)). The faces
  are streaked dark with desert varnish where rain runs off the ledges (a map's `varnish`, in the terrain shader;
  [NPS: desert varnish](https://www.nps.gov/articles/desertvarnish.htm)), and on the floor near the walls stand
  hoodoos, pillars of the beds left standing as the wall wore back, each with a cap rock
  ([Utah Geological Survey: Thor's Hammer](https://geology.utah.gov/potd-february-07-2017-thors-hammer-bryce-canyon-national-state-park));
  each is drawn as one column of rock (`src/render/Pillars.js`) over the blocks a truck runs into.
  The river runs red-brown with the sand it carries, its bed hidden a hand's depth down and the walls in its
  reflection (a map's `water.silt`, `src/render/Water.js`); its banks are wet a few metres up from the water, rounded
  stones lie in clusters in its shallows and along its edges, and flat slabs of the bedrock step down into it where a
  bank is rock. The boulders take the colours of the beds (a map's `rockTint`), and the grass is dry and straw-coloured
  away from the water. Its own ground set
  (`public/assets/ground/canyon.json`): a sandstone scan for the rock, cracked red earth, red sand, and the coast's red
  mud, grass and stones; its own trees (`canyon` in `src/render/Vegetation.js`): acacias spreading their flat crowns
  (about 5,000 trees in all, a few by the water, scattered over the floor and the ledges, none on the cliff faces), thor (the candelabra spurge) in the rocks, and dead trees; reeds stand
  along the waters' edges and out into the shallows (a map's `reeds`, `src/render/Grass.js`). Its air is clear and warm,
  the colours rich. **Lalghati Base** stands on the floor where the canyon opens to the taiga.

  | Place | What it is |
  |---|---|
  | The canyon floor | the river between sand and shingle bars, red mud flats spreading out from it where it floods (7% of the map is mud, six open mud fields among them), acacias here and there; the Gorge Track up it from the taiga, through the river in the **Lal Shallows** at the bend (spread wide, knee deep) and on north along the east bank |
  | Hidden Creek | a side canyon off the south side, 45 m across, its creek knee deep (0.43 m) in a channel down the middle and across the main floor to the river, the track up beside it, to the **Hidden Pool** under a dry fall at its head |
  | Red Pool | a box canyon off the north side, across the river at the ford, a waterhole in the reeds under its end wall |
  | The Ledge Road | a shelf cut along the south wall, round the bend and up the west wall, 1.16 km at 9% from the floor to the rim, 5 m wide with room either side, the wall above it and a drop of 50 m on the other side |
  | The plateau | slickrock and red sand, dry washes, domes of rock; the Rim Track along it round the bend to the **Rim Lookout** over the canyon |
  | The escarpment and the bench | the plateau's south edge, a wall down to the bench below, broken where a ramp of fallen rock comes down (the Chimneys Road's hairpins); on the bench the **Mud Flats** (red mud, standing water in its low spots) and the **Chimneys**, three sandstone buttes |

  (The generator's river banks ramp up out of the water so a truck can climb out anywhere; a river between cliffs,
  `river.cliffs`, keeps its 12 m ramp and leaves its canyon's walls standing beyond it.)

- **Bhimashankar** (2 km, between the coast, the Konkan Ghat and the pass): evergreen jungle on ranges either side of
  a valley, the Bhimashankar road up it from the Konkan Ghat to Koyna, and the Bhor quarry in the hills east of it, a
  pit cut in benches with a ramp down into it at one even grade.
- **The Deccan** (4 km, south of the Konkan Ghat and Kerala): the plateau below the escarpment, from the real ground.
  The Konkan Ghat's river runs on across it (at the level it leaves the ghat) and out of the world; Shivapur, a town
  of streets and houses on a terrace above the river; fields in parcels on two grids (the valley's, turned with it,
  and the uplands', squarer), each sown with its crop (mustard, cane, wheat, sunflower, millet, ploughed or fallow);
  Shivsagar lake out on the plain; a four-lane expressway along the valley; the Kerala ghat road down through a gap in
  the escarpment; and the Tamhini road south over the plateau to the world's southern edge.
- **The Konkan Ghat** (2 km, east of the coast): the coast's tableland carried on east, its broad upland falling to
  the river that comes out of Kerala (the same river, at the same level, running on across it and out of the world)
  and rising into Kerala's forested ridges. The **Konkan Ghat Road** (2.1 km of two-lane tarmac) carries the Kashid
  ghat road on from the coast's edge, down through the gap in the ridges into Kerala (and on, its two lanes and their
  lines with it, to the paddy and rubber track); the **Kundalika River Track**
  leaves it for the riverbank. Ghat Dhaba (a chai stall and a bus stop) stands by the road.
- **The Ashwood Pass** (2 km, north of Kerala): a range of ridges with a saddle through it. The **Ashwood Pass Road**
  (2.1 km) climbs from Kerala's tea plateau (276 m) and drops through the saddle to Ashwood's valley (82 m); the
  **Cairn Ridge Trail** loops off it over the ridge to the west. A hut and a flag at the top. Snow lies on its
  ridges above 390 m on the Ashwood side; its snow line rises towards Kerala (570 m at the seam), so Kerala's green
  ridges, laid onto its southern edge, stay green on both sides of the join.

**Each stretch's air.** A stretch can have its own (`air` in its map: fog density, cloud cover, the sun's strength and
the colour saturation): the taiga's fog closes in to a few hundred metres under an overcast sky, the light flat and
the colours muted. It comes on as you drive in, blended from 100 m outside the stretch to 260 m inside it, and goes
again as you leave (`airAt` in `src/world/OpenWorld.js`, set on the renderer each frame: `setAir` in
`src/render/Renderer.js`); everywhere else the world's own air is as it was.

**The new country's roads** are routed over its ground (`tools/routeroads.mjs`, written to
`src/world/maps/countryRoads.js`; run it again after changing a stretch's ground or a road's waypoints): between each
two of a road's waypoints, the cheapest way over a grid of the ground (5 m, the Deccan's 8 m; 16 ways out of each
point), as a road builder would lay it, costing its length, more for every percent of grade and much more past the
road's own, its turns, water and the world's open edges; then smoothed. Where a road reaches the edge of its stretch it
carries straight on across it for its last 45 m, the way the road beyond it goes (a hand-laid spur of an old map) or
square across the edge (both sides routed): all 16 roads that cross from one area into another do it with no turn at
the join (within 9°; the North Coast Highway first doubled back on itself where Korlai meets Borli, a 152° turn). A
waypoint can mark a leg to lay straight (the fort road through its two gates). The roads are then laid on graded
ground, as the stretches' roads are.

**Joins between different grids.** The new stretches are on 2 m grids (on a 1 m grid the Deccan's 4 km square alone
would hold 16.8 million points). Where one is laid onto a map on a 1 m grid (Ashwood, Kerala, the Konkan Ghat and the
pass), that map's edge is made straight between every other point, the ones the stretch has too, easing back to its
own ground over 4 m (`coarserEdges` in `src/world/BigWorldGen.js`): the stretch is drawn and driven straight between
its points, and the finer edge stood up to 1.76 m off that line between them (Koyna's edge against Ashwood's), a
crack in the ground. And where two maps share one edge of a stretch (the Konkan Ghat and Kerala along the Deccan's
north), each one's edge is carried on past its end only where no other takes over: Kerala's, carried 260 m past its
corner, folded the Deccan's ground along the Konkan Ghat's seam in a crease 13 m deep; now 1.9 m. At a corner, where
two edges' bands meet, the ground is the two neighbours' carried in together, each by how near its edge is (laid on
one after the other, the second took over and its edge was pulled back to the first's a few metres in): the worst
crease across any seam, measured over 12 m, was 8.1 m (Koyna's corner with Ashwood and Bhimashankar) and is now 3.6 m,
on the crest of a ridge.

Each map is generated as it is when it is driven alone, in its own frame, and stands at its own place in the world.
Where a road leaves one, its edge ridge is cut down to a pass and a spur of road runs out through it (built after the
map's own trails, so its trees and boulders fall where they always do): the coast's ghat road carried on east, a road
west out of Kerala off the paddy and rubber track, a road north off the Kurinji jeep track, and Ashwood's old valley
road south. The stretches are generated after the maps either side of them and laid onto their edges: their ground
gives way to the neighbour's over the last 220 m, carried on at the neighbour's own slope, and once everything is cut
into it the edge is the neighbour's height at every point, so nothing steps where two maps meet (the stretches are on
1 m grids, as Kerala and Ashwood are, so the points along a seam are the same points). What is carried in is the
neighbour's edge averaged along it, over more of it the further in (half as far either way as it is in, up to 80 m):
its hills and valleys run on into the stretch, but not its every hummock, drawn out straight across the band into
furrows with bare rock down their sides (over the first 120 m in from the Kerala and Ashwood seams the ground's
unevenness across 4 m was 1.7 to 2.2 m, and is now 0.17 to 0.42 m; the stretches' own ground away from the seams has
0.18 to 0.5 m). Towards Kerala their steep ground is grown over as Kerala's is, bare rock only on the sheerest faces
(on the whole of the Konkan Ghat, and on the pass for 210 m in from the seam, giving way over as far again): rock
covered up to 68% of the land next to Kerala, and now 0 to 13%, as on Kerala's side (up to 17%). Their roads are laid on graded
ground: the ground along each line smoothed and kept within the road's grade, cut into the rises and built up over the
dips as deep as that takes, its ends held to the roads they meet, and the land laid onto it with banks either side
(no stretch of the roads between the maps is steeper than 16%, measured over 10 m). In Node the whole world builds in
about 25 s, and a test (`test/world.test.mjs`) checks the seams, the grades across them, the river at the Kerala seam,
the satnav's route from the coast to Ashwood, and a truck driving over each join on the real physics.

**Half the work a frame in the woods.** In thick woods on High a frame was 11.3 million triangles, 9.1 of them trees. The
models round the camera were all drawn whichever way it looked, and every one within 85 m twice more, whole, for the two
shadow maps. Now (`src/render/Vegetation.js` choose) only the trees in the picture are drawn into it, whole within 45 m
and past that without their twigs; and into each shadow map only the trees whose shadow falls in that map and in the
picture (all round, while a mirror shows what is behind), the wide map's, 7 cm a pixel, with fewer twigs yet. They are
chosen again as the camera moves a metre or turns a degree, 0.1 ms a frame. Grass and undergrowth behind the camera
aren't put out either (`src/render/View.js`): 3.9 million triangles. (In Kerala's rainforest 21.1 million, now 6.6.)

And a leaf behind another is thrown away before its colour is worked out (`src/render/Depth.js`). The depth buffer has to
tell apart a hand's breadth and nine kilometres, and did it with a logarithm that every pixel's shader worked out and
wrote, so the graphics card couldn't know a leaf was hidden until it had shaded it. It is now a floating-point buffer
with near at 1 and far at 0, as exact, and worked out by the card itself (`EXT_clip_control`; a browser without it has
the logarithm still). Three.js's soft shadows didn't allow for it: put right there.

Together, drawn in software (no graphics card here, so only the ratios say much): the woods on High 5.6 s a frame, now
2.8; a forest road 6.2, now 2.7; the river 5.4, now 2.8; the swamp 3.7, now 2.2; the woods on Medium 3.8, now 2.2, and on
Low 2.1, now 1.0. The pictures are the same: beside the old ones, at most 0.14% of the pixels differ enough to see, along
the edges of leaves.

**Fewer draws a frame.** Every draw the browser asks of the graphics card costs it time of its own, however small
the thing drawn, so a frame is drawn in as few as it can be. A map's buildings, each a mesh for each of its materials,
are made into one mesh for each material across the map once they are up (the coast's two hundred were some 870 draws
a frame in the view and the mirrors, and 180 into the shadows; now 88 and 39); the rocks and the trees' models at a level
of detail with none in it, and the spare slots of the breakables' meshes, aren't drawn at all. Counted over one frame at
high graphics at the coast's start, the draws came down from about 1,840 to 600 (the view 1,141 to 289, the shadows
420 to 205, the mirrors 159 to 107), the same picture.

**Loading like Forza.** (In the installed game the maps are read from its files; this is how the game served from its sources
gets them.) The maps are built in Web Workers, several at once (`src/world/WorldLoader.js`,
`worldWorker.js`; once you are driving, half the cores less one, so the game keeps the rest), the coast first: the game
starts as soon as the coast is ready, and the others join the world while you drive, each stretch as soon as the maps either side of it are in. A map that comes in is drawn by its own
renderers (`src/render/WorldView.js`: its terrain, trees, grass, water, rocks, buildings, road markings and what
breaks, in a group at its centre), its colours baked a few milliseconds at a time in the idle time between frames (`src/core/Idle.js`: after a frame's
own work, when there is time to spare before the next; taken a task after a task, the pieces of several maps coming
in at once ran back to back for a second and more, every frame in that time late by up to a piece's length; with a
fast travel waiting on a map, or the truck within a kilometre of one not in yet, they hurry as before); until then its
ground is the far land, and nobody gets near it before it is there. Every map is kept in the browser's storage
(IndexedDB, under a fingerprint of the generator's code and the coast's data: a change to either builds them afresh),
so the next visit skips building them. In a test here (headless Chromium drawing in software, without a graphics card,
much slower than a real computer), the open world was first ready to drive 126 s after the click on the first visit
and 37 s on the next, with the other four maps all in 39 s after that; the Konkan Coast alone took 99.5 s on the same
machine. Measured again after the changes below: 56 s on the first visit (20 s of it building the coast in its worker)
and 34 s on the next, of which 22 s, either way, is the software renderer compiling the shaders (a graphics card does
that in a few seconds). With the world filled out to twelve maps: ready to drive 136 s after the click on the first
visit, and on a later one ready in 58 s with all twelve in 58 s after that; with every map in and drawn, the browser
held 660 to 760 MB of JavaScript memory.
With every map in, the browser held about 680 MB of JavaScript memory before the changes below; measured the same way
(every map in, a frame drawn in each), 763 MB before them and 560 MB after. Most of what it holds now is the maps' own
grids (heights, surfaces and water, which the physics reads): the ground textures' pixels are let go once the graphics
card has them (they held 130 MB), the colour of the land far off is kept on a 2 m grid rather than a 1 m one, and the
water, road wear and road markings of each map let go of their arrays once they are on the card.

What comes in while you drive is kept light on the page's own thread. The young trees and roadside things of a map are
placed in its worker (and kept with it in storage), not when it joins; its ground textures are decoded and packed in
a worker too (`src/render/groundWorker.js`); the maps that grow the same set of trees share one set of tree models
and one set of their pictures for far off (the Ghat and Kerala the coast's, the pass Ashwood's), and the water's
ripples are made once for all of them; its parts are built a step at a time with the game running between them; and
its shaders are compiled in the background (`Renderer.warm`: for the graphics level drawn) before it is shown, so its
first frame on screen doesn't wait for them. The trees' shaders no longer differ by species (the height of a crown is a uniform), so every map's
trees share the same few. A map the camera has left (beyond 2.6 km of its square) puts its tree models away and shows
every tree as its card again (until then the models it had round the camera stayed drawn: 0.33 M triangles of the
coast's trees, seen from the pass 3 km off). In the same software-drawing test, the page's own thread was busy for 45 s while the other
four maps came in, and 32 s after these changes (most of what is left is drawing Ashwood's tree pictures, which a
graphics card does in a moment).

At run time (`src/world/OpenWorld.js`) the world answers as one map does, in world coordinates: the ground, the water,
the trees and what breaks go to whichever map's square holds the point. Its beacons, buildings, roads, events, races
and party modes are every map's (each map's events where they are on it; the party modes once per map: Elimination ·
Kerala and so on). Around it all, one more terrain draws the far land: each map's own landform carried on past its
edge, met to its edge, blended between maps (each map's weighted as the inverse square of how far off it is, so the
far land meets every map's edge to within 0.3 m: a blend that gave a map 200 m off nearly the weight of the one at
hand left the far land up to 139 m above or below a map's edge, a sheet of land hanging in the air with the sky
showing under it). Along a map's edge where no map lies beyond, the far land also runs 12 m on under the map's
square, sunk below its ground: seen from afar, along a crest at the edge, the map's ground and the far land each left a
pixel here and there to the other by a hair, and the sky showed through them in a dotted white line. What a room shares carries the map: a tree knocked down in Kerala is
`kerala:t123`; a beacon's number is its map's place in the world times 100 and its own.

Where a stretch meets a map whose ground has textures of another set (the ghat and the pass, at Kerala), the stretch's
own give way to that map's over the last 160 m, so both sides of the seam are textured alike; and every stretch's
land takes on its neighbours' colours towards their seams, the same kind of ground against the same kind (gravel
against gravel, grass against grass): the neighbour's tint over each against the stretch's own, smoothed along the
seam, gives a factor that fades over the same 160 m. Far off, where the colour of the land stands for the textures,
each kind of ground there is coloured as the textures show it close up (the neighbour's set's colour, as far as they
have given way to it), so the land looks the same from near and far. The first way of matching the seams took the
land's average colour either side, which took on what differs in the land itself: by Kerala, where its forest floor
meets the stretches' grass, it darkened the pass road's gravel to 0.73 of the brightness of the same gravel on
Kerala's side, and seen from a distance it turned the stretches' grass brown and their rock mauve (the factor took
30 to 40% off the green and none off the blue). Now the gravel is within 6%; measured along the seams, the land
either side is as bright within 5% where it is the same land (the coast and the Ghat, the pass and Ashwood), and where
it is not, the difference is what is there: next to Kerala the stretches' open grass is 1.2 to 1.3 times as bright as
Kerala's forest floor, which its trees stand over. Each map's ground is shaded at its edge with the ground across the
seam (its neighbour's, or the far land's until that comes in), so the seams show no line of shading either.

**Roads across the seams.** A road that runs out of one map into the next is paved a few metres on past the edge (its
line carried straight on, `extend` in `world/maps/world.js`), and each map's road surface, lane lines and wear are cut
off at its own square: where a road crosses a seam at an angle (the coast's ghat road meets the Konkan Ghat's at 36°)
neither side's tarmac stops short of the other's, and the lines and the wear run on across the join. The Kerala spur
to the pass is gravel, as the pass road it runs on into is. The repairs in the two-lane roads' asphalt are patches inside one
lane (a darker, fresher square of tarmac with a ragged dark seam of sealant round it), kept clear of the edge lines. The station and the workshop are the nearest ones: towed
home, a truck goes back to the yard of the map it is on.

**Events across the world.** The stretches have races of their own (the Konkan Ghat Road and the Kundalika Descent on
the Konkan Ghat; the Ashwood Pass Climb and the Cairn Ridge Trail on the pass; and one or two in each of the new
areas, the events table above), and once every map is in, the **North Coast Highway** (10.5 km from the coast to the
Koyna dam: the robot driver's Wrangler 15:17, Thar 15:41, Ranger 16:01) and **Coast to
Snow** join them: 18.6 km from Kashid beach to Ashwood's ranger station, the whole world in one rally. A careful
robot driver on the real physics finished it in every stock truck tried (Thar 26:32, Wrangler 26:15, Ranger 27:14),
and its par times come from those runs, as the other races' do. (The Ranger, the longest of them, first grounded at
the corner from Kerala's estate road onto the Kurinji jeep track by the tea factory, where the road is cut into the
slope a metre and a half below the yard's edge: in the open world that corner is a short track of graded ground, the
Factory Turn, and all three trucks take it.) If a friend opens it before the whole world is in on your side, the chat
says so: it can be joined once every map is in.

### The camps, their yards and their nights

The buildings are put together from what real ones are: whole logs notched over each other at the corners, chinked with
mortar, on a slate footing; doors of planks with strap hinges; rafters under the eaves, gutters and downpipes; a porch
on peeled posts. Behind each window is a room: the glass shows its walls, curtains, a shelf and a picture, and they
shift as you pass, because the look through it is carried on into a box behind it (render/Photos.js `pane`). A garage
stands open: its bench with the tools on the wall over it, shelves of tins, strip lights, a tool cart, welding bottles.
The sawmill has its log on the carriage, the blade, the boards coming off the rollers and stacked to dry.

- **The yards** (world/Yards.js): about each kind of building, what people leave there: drums, jerrycans, gas bottles,
  stacks of tyres, a covered car, crates, chairs on the verandah, a picnic table, a chopping block with its axe, a ring
  of stones for a fire with logs to sit on. Thirty-one things scanned from real ones (public/assets/yard: 2.5 MB in
  all). They stand the same for everyone, clear of the tracks, the trees, the water, where trucks start and where the
  people park; a truck sends the light ones flying (they are roadside things: world/Breakables.js) and is stopped by
  the heavy. All of a map's are one draw (render/Yard.js), each in a lighter shape further off.
- **After dark** (render/CampLights.js): lights come on in the rooms, the lanterns by the doors and the workshops, and
  the fires are lit from dusk to dawn, unless it rains. Two real lights serve them all, on the two nearest to you.
- **What it costs:** the buildings' big parts are one mesh for each material over a whole map; the small ones (glazing
  bars, tools, gutters) are drawn within 95 m. A camp takes 3% more triangles than before, a coast village 1%.

New surfaces: `tools/surfaces/make.py <folder>`; new things: `tools/yards/make.mjs`, then `atlas.py`. Both fetch from or
read Poly Haven's CC0 scans; `tools/yards/list.json` says which.

### The villages and the town

No two streets are alike: a house is one of four kinds (world/Yards.js `houseKind`: worked out from where it stands, so
the same for everyone), all on the same ground: under a tiled hip roof; an old one of laterite blocks or limed mud under a
low gable; two storeys of concrete in a bright wash, with a balcony, a parapet and a black tank on the roof; and, where
there are houses enough about, a shop, one shutter up on its shelves and counter and a painted board over the door. The
current comes to them down concrete poles, the wires sagging from one to the next, a lamp out over the road on every
other. Behind and beside them: washing on a line, a well, a pedestal of holy basil, low walls. Whoever keeps a shop is
behind its counter; there are customers, people on their steps and verandahs, and some on their way down the street.

### Rock

Steep rock wears photographed cliffs (render/Terrain.js `gFace`: two more layers in every map's ground set, one of broken
blocks, one of tall slabs, made even about a grey so that the colour is the map's own). They are laid from the side, at
their own size and four times it, one over the other, so there is always a crack to judge a wall by; in the wet country
dark with damp and moss. A mountain's side has the same at forty and at a hundred and forty metres, for its buttresses
and clefts. Boulders are cracked the same way. Earth and tarmac no longer hang on walls too steep for them to lie on.

### On the ground

A map is laid down in layers, and what a later one did to the ground left some of what stood on it behind. The builder's last
step (`src/world/WorldGen.js`, after everything is set out, so that nothing is set out differently for it) puts that right on
every map: trees and stones down on the ground under them (they were set at the height of the nearest point of its grid, on a
steep slope a metre and more out), none on the face of a cliff and no stone on a road; each puddle no higher than its rim; a bank
where a pool or a bog would stand open-sided over lower land; the ditch along the foot of the canyon's walls filled; and a map's
own `ease`: a ramp where one track dropped a metre and a half onto another. A road that meets a river has a bridge over it
(`roadbridge`: the Deccan's two were driven through half a metre of water, one of them four lanes wide). Tarred roads are whole to
past their edge lines, an earth shoulder beside them, and narrow lanes have the same edge.

Every track leads somewhere: Borli Lane to a hamlet, Borli Ridge and Cairn Saddle to lookouts of their own, the Supegaon track
back to the coast highway, the Korongo out of its river to the camp. `test/laid.test.mjs` holds every built map to all this: what
stands on it, water, steps, where tracks end, whether a truck can come to each of its places, and that maps meet at their edges.

### The trees

The pines, firs, spruces, birches and oaks of the north, the mango, the peepal with its roots hung to the ground, the
rainforest's giants on their buttresses, the rubber and the canyon's flat acacias are grown by `tools/growtrees.py`:

- **Real leaves.** Leaves photographed one by one (ambientCG's scans) are laid along twigs into sprays, some hundreds to a
  spray, each lighter or darker, turned its own way and shading the one under it; the firs and spruces have scanned twigs.
  The bark is scanned too (Poly Haven).
- **Grown, not drawn.** Each bough reaches for the nearest empty part of the crown its species fills, and is as thick as what
  it carries; the great limbs fork where that tree's do. Some 600 sprays hang on a tree, 5,000 to 11,000 triangles, no more
  than the models they took over from.
- **Light in the crown.** Every leaf knows how much hangs over it and outside it, so a crown is light at its skin and dark
  within; each head of leaves is lit as a round thing; and the sun comes through the leaves.
- **Full a way off.** A leaf's picture is half gaps, and shrunk it thinned to dark specks against the sky; now it is filled
  out by as much as it is shrunk. The pictures that stand for far trees let through only the sky the crowns do; none runs into
  the next one's in the sheet they are kept on (a dark dash hung over every far spruce), and a thin trunk stays as the tree
  shrinks (the desert's and the plains' acacias were crowns with nothing under them), its wood from the one nearest picture,
  a copy sharper than the leaves: from both, a fork was filled in.

`public/trees.html` shows them side by side: `row(['mango', 'peepal'], { h: 14 })`.

### The shade of the hills

The sun's shadow maps end 70 m out. Past them a canyon's walls and a valley's floor stood in full sun, however low it was. Now
each map knows, for where the sun is, the height below which every spot of it is in the shade of the land toward the sun
(`src/render/LandShade.js`: one pass over its heights from the sunny side on, some 15 ms of work spread over a few frames as
the sun moves; it agrees with a ray walked over the hills at 99 spots in 100, `test/landshade.test.mjs`). The ground, the
trees and their pictures read it, and near the truck the hills between it and the sun are drawn into the shadow maps, as a
coarse strip of land, so whatever stands there is in the shade too. And a wall 300 m off down the sun no longer has a square of
shade sliding over it, nor shreds of glare where the sun only grazes it.

### People about the place

They stand as people do: settled on one leg for a while and then the other, the free foot turned out, their hands in
their pockets, on a hip, clasped, or hanging. Someone may be sitting by the fire when you come, and after dark more of
them go to it and hold their hands out to it; they sit on the chairs and at the picnic tables. Those with a trade get on
with it when nothing better is on: a mechanic walks in by the garage's door and works at the bench, a sawyer at the
rollers, the chai seller along the counter (game/Folk.js `BENCH`).


There are people at the camps, the garages, the mills, the bus stops and the villages (`src/game/Folk.js`): the ranger on
the station's porch, a hand by the garage door, whoever sells the chai behind the stall's counter and whoever is drinking
it. Nobody is ever run over: they get out of the way of a truck coming at them, at a run, and come back once it has gone.
They stand and walk on their own feet (`src/render/People.js`), each foot planted as long as it bears; the same people in
the same places for everyone. They load as you come within 190 m, a piece at a time between frames, and are let go of behind
you; the nearest 3, 5, 8 or 12 of them are there at once, by the graphics level.

**No two of them are alike.** Thirty-two people to begin from, none of them one of the ten drivers, and then each is made
somebody (`src/game/Looks.js` says who, `src/render/Individual.js` makes them):

- **Of their country:** wool hats, fur ones, scarves and gloves in the snow; turbans, keffiyehs, long shirts and dark glasses
  in the desert; kurtas, headscarves, caps and moustaches in India; checked shirts and brimmed hats in the northern woods;
  helmets, tool belts and work clothes at the mills and garages. Their names are of the place too, no two the same on a map.
- **A face of their own:** the nose, its bridge and tip, the jaw, chin, cheeks, brow, lips, mouth, ears and lids, how wide
  and how long it is; the skin, the eyes; hair that goes grey with age, the beard before the hair and the brows last; clean
  shaven, stubble, a moustache, a beard on the chin or a full one, drawn hair by hair, thinning up the cheeks.
- **A body of their own:** tall or short, thin or heavy, and clothes dyed each their own colour, cloth, skin and hair told
  apart by a map `tools/people.mjs` works out from the model.
- **A way of going of their own:** how briskly, how long a step, how much they swing their arms and hips, stoop with age, turn
  their toes out, hold their chin.
- **A face that lives** (`src/render/Expression.js`): the lips go with the words over their head, sound by sound; they laugh,
  yawn, frown, raise their brows when a truck nearly has them, narrow their eyes at the sun (not behind dark glasses), look
  you in the eye when you stop by them, and between all that are glad or sour by nature. Drivers' faces do the same at the
  wheel, their teeth set over the rough.
- **Skin that takes the light as skin does:** it goes a little way in and comes out red at the edge of the shade.

A look is one short word (`kurta-iv3k9`), so it is the same person in every game of a room and nothing more need be sent.
`public/people.html` is a page to look at them: `row(['kurta-iv3k9', 'tomas'], { view: 'bust' })`, `some('kerala', 10)`.

**They have minds of their own.** What each does next is not on a list or a timer: a small language model decides it
(`src/game/Mind.js`), a transformer like the big ones, 1.5 million weights in a 1.5 MB file. It is told their moment, word
by word: who they are, their work, the kind of country, the hour, the weather, the truck by them (its kind, whether it is
muddy, whether it has just stopped, sped past or nearly hit them), who is with them, what they were just at and what was
just said to them. It answers with what they do and what they say:

- **What they do:** stroll, sit on the porch's edge or the bench, drink their tea, ring someone, take a photo, stretch, rub
  their hands, crouch over a track, kick a stone, fold their arms, dance when nobody is looking, go over to somebody, walk
  round your truck and look it over.
- **What they say** is over their heads, within 30 m: about the weather, their work, the ground ahead, your truck, each
  other. Someone they are with hears it and answers, two or three times, and they part. The model leaves blanks for places
  (`FORD`, `HILL`, `BOG`) and the game fills in the true ones of that map; when they point, they point at the place itself.
- **They drive.** Most camps, garages, mills and cabins have somebody's truck by them, set up for the country it is in (a mud
  bogger in the bogs, a crawler in the rocks). When its owner's mind says so, they walk over, get in and drive it themselves
  to one of the places round about, look at the view a while, drive home, park and get out; usually within a couple of
  minutes of your getting there. See below.
- **Who they are:** Walter's knee foretells rain, Kenji photographs herons, Zoe is bored, Ravi is always hungry.

It runs on your own computer, in a thread of its own (`src/game/mindWorker.js`): about a hundredth of a second to a thought,
one thought at a time, no graphics card, no network, and nothing you do leaves the machine (but to your friends in your room,
see below). **People's talk** in the pause menu turns the
words off (they go on with their day). It only knows this world: it cannot hold a conversation with you.

It was taught here from nothing (`tools/mind`): `corpus.py` holds everything it has ever heard, some 730 lines written by
hand with their variations, each for the moments it fits, and what a driver knows; `train.py` teaches it, in half an hour or so on a plain processor;
`export.py` packs it. No other text, model or person's data went into it. A ready-made small model was tried first: 133 MB,
half a gigabyte of memory, two seconds a thought, and it made no sense of the task.

**How they drive.** Their truck is one of the game's own, on the same physics as yours, driven by its pedals, wheel and levers
alone, never moved along by hand while you are near (`src/game/Pilot.js`, `src/game/Rides.js`). Two things share the work:

- **Their mind** is told what is ahead (a bend, a climb, a way down, a bog, a ford, a ledge, somebody on the track, another
  truck) and says how to take it: cruise, push on, ease off, low range, wade, give way, flash the lights, back out. It also
  does the talking at the wheel. It was taught what a good driver does with each.
- **A driver's hands** carry that out: they brake for a bend before it, pick low range and the lockers before the mud and not
  in it, do not stop in a ford, keep a line clear of the trees, stop for people, who step aside for them, go round a truck left on
  the track (where there is no room they wait, then give it up and go home; they never push into yours), and turn round in a few goes where there is no room. Stuck, they let some air out of the tyres, back out the way
  they came and try another line, and at the last winch themselves to a tree. These come first whatever the mind says.

They only set off for places that have been proven, in the dry: `tools/drives.mjs` drives every truck they might have there and back on
each map, by the same driver, and only the drives all of them came home from are in `src/game/drives.js`. Within 110 m of a
player their truck is all physics (you can bump it, and it leaves ruts); beyond 140 m it goes along its way as a picture of itself;
parked, it sleeps till something touches it. Nobody sets off while you are in a race.

Up to four trucks to a camp, on every graphics setting. Most of what a truck's physics cost was the ground: its fine relief
worked out some forty times a step, 480 steps a second, at nearly the same places. For their trucks it is worked out once at
points 10 cm apart and remembered (`src/world/Memo.js`; ruts, logs, rocks and water stay the world's own, as they are at that
moment): a truck takes about a third of the time it did, and drives the same. On a computer that falls under 52 frames a
second only the nearest of them are all physics.

What they gave the graphics card was more yet: a model made to stand beside is up to six hundred thousand triangles, and its
shadow four hundred thousand again. Beyond 24 m a truck, a friend's too, is drawn from a lighter copy of itself, and beyond 60 m
from a lighter one yet (`src/render/Lighter.js`: the points in each cube as big as a pixel is from there made one): a quarter
and a tenth of the triangles, and nothing to see of it. The shape that casts a truck's shadow, yours as well, is lighter for good.
The copies are made in a worker (`src/render/lighterWorker.js`), and a truck that comes along is shown once it has them: made a
few milliseconds at a time between frames they took a slow computer many seconds, a million triangles drawn in every frame of
them. On *low* every truck keeps to its lighter copy close by too.

**The same for everyone in a room** (`src/game/Shared.js`). People who stand near each other are a camp, and each camp is lived
out on one player's machine: its people think there and its trucks drive there, and that game tells the others what each is
at, ten times a second. Everyone sees the same person say the same thing, and the same truck in the same place, a quarter of a
second late, as with a friend's. The server says whose a camp is: the first to come near it. If they drive far off, leave, or
their window is hidden for some seconds, a friend who is there takes it over, and the truck drives on from where it is. On a
server older than this, each player has their own people, as before.

**How it runs on your computer.** The pause menu's **Copy performance report** gives the last seconds of driving as text to paste:
frames a second, the longest wait, the graphics card's time over a frame (where the browser tells it), and what your truck, theirs, the people and
the drawing took. It holds nothing about who you are or who you play with.

## Project layout

```
server.js, server/        static host + https + WebSocket rooms (rooms.js)
src/physics/              Vehicle (chassis, axles, tyre contact, winch, water), Tire, Drivetrain, Surfaces, trucks,
                          Upgrades (the garage's parts and what each does to the physics)
src/world/                WorldGen (a map's world, from its definition), World (ground for the physics), Deform
                          (ruts), Noise; the open world: BigWorldGen (its maps, the stretches laid onto their
                          neighbours), OpenWorld (one ground of them all), WorldLoader and worldWorker (built in
                          workers, kept in the browser's storage, or read from the installed game's files: MapFile)
src/world/maps/           the maps. The Wilds: wilds (the world: where its four maps stand, its long race), wildland (what they
                          share), mudwater, timberfall, redledges, highfell. Ultra Pro: ultra (the world), monsoon (what its
                          maps share), maw, redback, tailings. All of them: countryRoads (their routed tracks), grades (every
                          track's grade, every world). Coast to Snow: index (the list, and each map's grids: its size and
                          cell), ashwood, kerala,
                          coast (each one's land, river, trails, beacons, buildings, events and its own generator
                          hooks: Kerala's tea, paddies and quarry; the coast's real ground, sea, villages and forest),
                          coastRoads (the coast's routed roads), world (the open world: where each map stands, its
                          passes and spurs, the Konkan Ghat and the Ashwood Pass), north, east and deccan (the new
                          country round them), country (what those share: fields, planting, their routed trails),
                          seams (a stretch laid onto its neighbours, roads on graded ground), countryRoads (their
                          routed roads, generated) and routed (what the router routes); src/world/Fort.js (Korlai
                          fort's plan, drawn and collided with alike)
tools/konkan.py           the Konkan Coast's ground from open data (fetch, bake into public/assets/maps/coast) and
                          its roads (routed over it)
tools/routeroads.mjs      the new country's roads, routed over its ground
tools/maps.mjs            builds the maps the installed game comes with
src/ui/PageKeys.js        the pages from the keyboard and a gamepad
Cape Meridian             world/maps/meridian.js (the land, the roads, the town, the races), world/Highway.js (barriers, bridges, tunnels,
                          lamps, signs, from the roads), render/HighwayView.js and render/build/highway.js (all of it drawn),
                          game/Traffic.js and render/TrafficView.js, game/Pursuit.js (the police), game/Racer.js (the driver who
                          drives them), render/Livery.js (their cars' dress), core/Highways.js (all that, in the game)
tools/trafficcars.cjs     the traffic's cars, out of the game's own models
tools/mind/               the language model the people think with: what it learns from, its teaching, its packing; tools/drives.mjs proves where they can drive to
src/render/               Renderer, Sky, Terrain (LOD patches), WorldView (the open world: each map's renderers, the
                          far land), Vegetation, Tea (the estates' rows of bushes), Rocks,
                          Water (and the coast's sea), RoadMarkings and RoadWear (the coast's lane lines; the wear,
                          cracks and mud on its tarmac), Landmarks and
                          KeralaBuildings, Builder and Photos (how the buildings are put together, and of what), Yard (the things about them,
                          the fires), CampLights, TruckModel (chassis, axles, wheels, parts), Person and Hands (the driver,
                          his hands on the wheel; DriverAssets loads and measures them, Driver draws one while they load), TruckAssets
                          (each truck's real model) and TruckBodies (built-in bodies that stand in while a model loads),
                          Effects (particles, winch line), TrackMap (the tyres' tracks in the ground),
                          EventCourse (start banners, gates), Post (motion blur,
                          bloom and the grade), Probe (the reflections on the player's truck),
                          Reflect (what the water mirrors), Undergrowth (bushes, ferns, heather, reeds), Cockpit, CabinLooks, Dials and Trim (the
                          cabins), Posture (how the driver sits and moves), Splats and Lens (mud and water on the
                          camera's glass), ModeView and RouteLine (the party modes' circles, the way to go), People (those at the camps and villages)
src/core/                 Game (the loop), Input, CameraRig
src/game/                 Drivers (who can be at the wheel), Folk (the people about the place), Looks (who each of them is), Mind and mindWorker (the small language model they think with), Pilot, Rides and drives (how they drive, their trucks, and where to), Shared (the same people and trucks for a whole room), Career (money, trucks, parts, best times), Events (the courses, runs, medals, races),
                          EventPlay (events in the game: start lines, countdown, clock, prizes, races with friends),
                          Jobs and Delivery (the deliveries: the jobs and their loads; taking, loading, hauling, pay)
src/audio/, src/net/, src/ui/   sound, multiplayer client, HUD and maps, the garage (Garage, GaragePreview)
public/index.html, css/   the screens and their icons; public/assets/fonts (Barlow), public/assets/ui (the worlds'
                          and maps' photographs and the Modes & races cards' pictures, taken in the game)
public/preview.html       developer view: ?cam=x,y,z&look=x,y,z&mods=Vegetation,Water,...
public/people.html        developer view of the people, side by side
public/trucks.html        developer view of one truck: ?truck=hauler&build=overland (a preset or a build code);
                          &cargo=gas:12 puts a delivery's load in its bed
test/                     node --test suites
desktop/                  TRAILBREAK for Windows: the app (main.js, preload.js, join.html), its icon and installer
                          (package.json: electron-builder, NSIS)
```

## Credits

The number plates' lettering: Barlow Condensed, and three words in Noto Kufi Arabic (both SIL Open Font License 1.1).

Truck models: the Mahindra Thar, "THAR 4X4" by MB_Mahesh; the Lada Niva, "Lada Niva" by Greg McKechnie; the Willys MB,
"Willys Jeep UN" by Mateusz Woliński (jeandiz); the UAZ Hunter, "UAZ Hunter expedition" by zhe_kan; the Chevrolet K20
Suburban, "1970 Truck" by Raphael Escamilla (Raffey); the Mitsubishi Pajero, "Mitsubishi Pajero 4WD" by rileylane; the
Toyota Land Cruiser 200, "Toyota Land Cruiser J200 2017" by David_Holiday, and the Prado, "Tayota Prado 2010 3D Model" by Betier Models; the
Ford Ranger Raptor, "Ford ranger raptor" by haraldina; the Ram 2500 Power Wagon, "Dodge Ram 2500" by VanuaG; the Jeep
Wrangler, "Jeep Wrangler 3D Model" by Suyog modak; the Ford Bronco, "Bronco Car Animation (Red)" by neshallads; the
Hummer H1, "Hummer H1 (Retry School)" by Voxel_CG; the Land Rover Defender 110, "Land Rover Defender 110" by
hartwelkisaka; the GMC Hummer EV, "GMC Hummer EV 2022" by Unn Interativa; the Mahindra Thar Roxx, "Mahindra - Thar Roxx" by ansari_studios; the Tesla Cybertruck, "Tesla Cybertruck" by TAIGA-ZOE; the Mercedes-Benz Unimog U1300L, "Unimog
Truck" by Levi Giovani; the Mercedes-AMG G 63, "Mercedes Benz G-class W263" by Lexyc16. Sports cars: the BMW M4 CSL,
"BMW M4 CSL" by Mpgs Studios; the Mercedes-AMG GT S, "Mercedes-Benz AMG-GT 2015" by Márcio Meireles (MMC Works); the
Corvette, "Chevrolet Corvette" by Waven; the Huracán, "Lamborghini huracan" by jkazulyblanco; the R8, "Audi R8" by
wallon; the M3, "[FREE] BMW M3 E30" by Martin Trafas; the NSX, "Honda NSX 1990" by Lexyc16; the 930, "FREE 1975
Porsche 911 (930) Turbo" by Lionsharp Studios; the R34, "Nissan Skyline R34 GT-R" by Lexyc16; the R35, "Nissan GT-R
2008" by TGRRRR (PolyTigr); the RX-7, "Mazda RX-7 FD" by Lexyc16; the Senna, "McLaren senna" and "McLaren senna's
tire" by hartwelkisaka; the STi, "Subaru Impreza WRX 1996" by Mac CGI; the Supra, "Toyota Supra MK IV (1994)" by
Martin Trafas. All on Sketchfab, CC BY 4.0, see `public/assets/trucks/CREDITS.md` (converted with `tools/cars.py`).
The drivers: Arjun, "indian man" by madmak21199, on Sketchfab, CC BY 4.0 (converted for NIGHTSHIFT); the other nine from the
Microsoft Rocketbox avatar library, MIT License (converted with `tools/people.mjs`): see `public/assets/driver/CREDITS.md` (the meshoptimizer decoder, MIT, is in
`public/vendor/three/addons/libs`). The Konkan Coast's ground: elevation from SRTM 1 arc-second, courtesy of the U.S.
Geological Survey (NASA/NGA; public domain), via the AWS Terrain Tiles (Mapzen); land cover © ESA WorldCover project
2021 / contains modified Copernicus Sentinel data (2021) processed by the ESA WorldCover consortium, CC BY 4.0; see
`public/assets/maps/coast/CREDITS.md`. Engine, crash and scrape sounds: see `public/assets/audio/CREDITS.md` (Freesound, CC0, CC BY 3.0
and 4.0; built with `tools/sounds/build_grains.py` and `build_hits.py`). Ground textures: CC0 scans from Poly Haven and ambientCG, see
`public/assets/ground/CREDITS.md` (packed with `tools/ground.py`). The buildings' surfaces and the things in the yards: CC0 scans
from Poly Haven, see `public/assets/build/CREDITS.md` and `public/assets/yard/CREDITS.md` (packed with `tools/surfaces` and `tools/yards`). Trees: grown with
`tools/growtrees.py` out of CC0 scans from ambientCG (leaves) and Poly Haven (bark); the coconut palm, banana, bamboo, the snowy birch and
the old dead tree by evolveduk, and the candelabra spurge (as thor) by PlantCatalog, on Sketchfab, CC BY 4.0 (converted with `tools/trees.py`): see `public/assets/trees/CREDITS.md`. three.js is MIT licensed
(`public/vendor/three/LICENSE`). Type: Barlow and Barlow Condensed by The Barlow Project Authors, SIL Open Font License
1.1 (`public/assets/fonts/OFL.txt`). Icons: most are Material Icons by Google, Apache License 2.0. The lobby's and the
cards' pictures are rendered in the game. Everything else is original.
