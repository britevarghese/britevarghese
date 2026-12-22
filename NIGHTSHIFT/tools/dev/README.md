# Dev tools

All tools assume the NIGHTSHIFT server is running from the same checkout (`node server.js --port N`).
Headless Chromium uses software rendering (SwiftShader): FPS numbers are NOT representative, visuals are.

The WebGPU renderer can be run headless too: `launch({ webgpu: true })` (`pw.mjs`) starts the browser with a software
WebGPU adapter. That adapter draws, but loses its device the moment a frame is presented to a canvas (a bare triangle
does it), which the game takes for a failed GPU and reloads on WebGL2. So a page is given `OFFSCREEN_GPU` first
(`page.addInitScript(OFFSCREEN_GPU)`): every canvas's WebGPU context is handed an ordinary texture in place of its
swap chain, the page renders exactly as it does on a screen, and `gpuShot(page)` reads the picture back and lays it
over the page for `page.screenshot`.

| Tool | Purpose |
|---|---|
| `node tools/dev/scenes.mjs --port N --out DIR --prefix before [--only a,b] [--quality medium]` | Port Halvern (?world=halvern): standard screenshot scenes (night/day/rain/aerial/car close-ups/garage) + draw-call report |
| `node tools/dev/physics-metrics.mjs [--json f]` | Objective driving-feel metrics per car (no browser) |
| `node tools/dev/smoke.mjs --port N [--seconds 180]` | Free roam + race + pursuit with rendering off; fails on any JS error |
| `node tools/dev/break-test.mjs --port N [--time day] [--out DIR]` | Breakaway props (Port Halvern, ?world=halvern): hits a lamp post and sidewalk clutter, reports speed kept / debris / light off |
| `node tools/dev/hitch-test.mjs --port N [--quality ultra]` | Port Halvern (?world=halvern): scripted 50 s drive at fixed 60 Hz (render off); average step and the slowest steps with their dominant subsystem |
| `node tools/dev/townlife.mjs --port N [--at x,z\|all] [--minutes 3] [--detail 1]` | Kerala street life round the player's stopped car in a town (all: the six towns): traffic stuck and what's in front of it, overlaps, off the road, crashes, people in the road |
| `node tools/dev/chase.mjs --port N [--at x,z\|all] [--heat 2] [--seconds 120] [--stop 1]` | A police chase through a town's traffic, the player's car AI-driven away (or standing): units' arrival, hits, stuck, traffic knocked, roadblocks, busted/escaped |
| `node tools/dev/onfoot.mjs --port N [--at x,z\|all] [--seconds 120]` | On foot round a town in random directions: steps through walls or houses, standing inside them, feet under or over the ground, where it's stopped, and where it's trapped (five directions tried and not two metres got) |
| `node tools/dev/indoors.mjs --port N [--at x,z\|all] [--n 12] [--seconds 15]` | Into a town's houses and shops on foot: the door found at a wall, in (inside its walls, on its floor, clear of the furniture), about inside (through a wall or furniture, out through its walls, off the floor), out (on the ground, clear of anything solid) |
| `node tools/dev/roadscan.mjs --port N [--at x,z\|all] [--radius 700] [--tiles 10 [--busy 1] [--seed 1] [--list 'tx,tz;tx,tz']]` | Every lane and junction turn round a town, or in whole map tiles picked at random (`--busy 1`: ones with plenty of roads) or listed: the surface a wheel touches every 0.5 m, kinks and steps over 6/12/20 cm and the worst, and solid things standing on a lane |
| `node tools/dev/klshots.mjs --port N [--at x,z\|all] [--looks day,evening,night,rain] [--out DIR]` | Kerala screenshots from the chase camera on a town's street at different times and weather |
| `node tools/dev/gfxcheck.mjs --port N [--quality ultra] [--out DIR/name] [--backend webgpu [--trace 1]] [--world halvern] [--steps chase,night] [--w 480 --h 270]` | The render pipeline under its settings and views: chase, first person, on foot, garage, photo mode, the quality level and ambient occlusion switched at run time (on Low and Very Low too, where it gets a short chain of its own), evening / night / rain; any shader, WebGL or WebGPU error, the post chain at each step, a screenshot of each. `--backend webgpu` runs the game on the WebGPU renderer (slow: pick a few `--steps`, a small `--w`/`--h`). `--trace 1` (WebGPU): what is destroyed while a queued frame still uses it, with where it was made and destroyed |
| `node tools/dev/shot.mjs --port N --out DIR/name --at x,z [--look night] [--quality high] [--world halvern] [--hud 0] [--yaw a] [--backend webgpu] --shots 'name=js@@name2=js2'` (or `--shotsfile F`) | Pictures of anywhere: the car set down at a place, then for each shot a line of script (`G` the game, `__step(n)`, `await __settle(n)`, `await __goto(x,z)`, `THREE`) and a screenshot, with its draw calls, triangles and GL error |
| `node tools/dev/carshots.mjs --port N --out DIR/name [--cars a,b] [--row 4] [--view front\|rear\|side] [--look night]` | Cars lined up on a real street and photographed: paint, glass, lamps side by side |
| `node tools/dev/carmats.mjs --port N [--only id] [--min 0.5]` | What each material of each car model covers (its share of what is seen from outside) and what `CarMaterials.js` takes it for: run it when a car is added |
| `node tools/dev/tilesteps.mjs --port N [--at x,z] [--n 5] [--over 8]` | Where a map tile's build is slow: the same tiles built three times, each slice's best time kept, so what is left is work and not the garbage collector or another program (run it alone) |
| `node tools/dev/nodelook.mjs --port N [--out DIR/name] [--quality high] [--parts shadow,env,grass,post,ao]` | The WebGPU renderer's share of the look (the cloud dome, the grass field's material, ambient occlusion, the grade) run for real on a WebGPURenderer, on a small scene of its own with the game's Environment, GrassField and PostFXGPU: any WebGPU validation or shader error, which materials are in use, a picture of day (with and without occlusion), overcast, dusk and night |
| `node tools/dev/grassfield.mjs --port N [--quality ultra]` | The grass field: tufts standing inland and none left outside the square, no buffer sent to the GPU while nothing moves, the square filled again behind a drive, and at the map's sea edge (no ground beyond, ever) nothing tried again or sent |
| `node tools/dev/mirrors.mjs --port N [--cars bmw_m3_e30,dzire]` | Every car and traffic vehicle: is each door mirror found on the model, how big, where and which way it faces, and how long the search took |
| `node tools/dev/prologue.mjs --port N [--skip 1] [--side passenger]` | The prologue (The Kayal Job) played through: each phase's time, a phase that never ends, the crew in the bank, the manager and cashier on their way to the keys, Leena into the car, errors |
| `node tools/dev/missions.mjs --port N [--only id,id] [--limit 600] [--trace 1]` | The 12 Kerala story missions from their givers, the driving stood in for (put on the lane by each place, into the car to steal, driven behind the car you tail, a ram's hits counted, a race won late): pass/fail and why, each step's time, how the mission's AI car drove (off the road, longest stop, resets; --trace: why it stood or went slow) |
| `node tools/dev/ride.mjs --port N --at x,z [--minutes 4] [--seed 1] [--car id \| --steal type]` | An AI drives the player's car along random routes (no traffic): airborne, hard landings, jolts, hits, sudden stops, leaving the road, resets |
| `node tools/dev/drive-hitch.mjs --port N [--at x,z] [--minutes 3] [--seed 1] [--traffic 1]` | Frame hitches on a Kerala drive (as ride.mjs, with people and the tiles' builds running, and traffic with `--traffic 1`): frames over 16/33/50/100 ms, and for each over 33 ms the subsystems that took it and the build step under way |
| `node tools/dev/leaks.mjs --port N [--stops '[[x,z],...]'] [--laps 3]` | A long session for leaks: lap after lap round the towns, the GPU's textures and geometries, characters' bone textures, the heap after a GC, and geometries gone from the scene unfreed, by owner |
| `node tools/dev/passby.mjs --port N [--at 'spice kannur'] [--n 10] [--type minitruck] [--trace 1]` | A mission's AI car sent past cars parked at the kerb, one at a time: got by or not in 45 s, longest stand, closest to the parked car's side (under 0: touched), knocked or not |
| `node tools/dev/phone.mjs --port N [--device 'Pixel 7'] [--out DIR/name]` | The game on an emulated phone held sideways: main menu, driving with the touch controls, pause menu, the garage from it; screenshots and what's on screen |
| `node tools/dev/phoneapps.mjs --port N [--out DIR/name]` | The in-game phone (T): auto-rickshaw rides in the car and on foot (where each ended: on the road / pavement, on the ground), the mechanic bringing and fixing the car, mask GPS, radio; screenshots |
| `node tools/dev/jobs.mjs --port N [--kinds taxi,parcel] [--limit 600] [--trace 1] [--hop 1]` | Phone jobs: takes a taxi fare and a parcel run, an AI drives the car along the GPS (or `--hop`: set down beside each target), logs pickup, drop kerb, clock and pay |
| `node tools/dev/lamps.mjs --port N [--world halvern]` | the real street lights near a parked car at night hold steady for 3 s; exits 1 if they pulse |
| `node tools/dev/boat.mjs --port N [--at x,z] [--run 1 [--sea x,z]] [--out DIR/name]` | Boats: finds a bank (land beside wide water) near the start or `--at`, takes a boat, drives it (throttle, turn, full speed, brake), heads back and goes ashore; logs the boat's path, any time out of the water, the landing; `--run 1`: a buoy run too, steered round by itself (from `--sea`, a point on open water); screenshot aboard |
| `node tools/dev/business.mjs --port N [--out DIR/name]` | Kerala businesses: where each FOR SALE board was put, buying one with E, a payout, the auto stand's boost on taxi fares, the phone's Business app; screenshot at a board |
| `node tools/dev/events.mjs --port N [--kind snatch\|auto]` | Random street events: forces an offer while driving, takes it (E), rams the thief until the hits count; logs the offer's route, the hits and the pay |
| `node tools/dev/placements.mjs --port N [--only biz\|masks]` | Every business board and Theyyam mask: the car set down at each one's town, and whether its marker found a place off the road (one that can't be placed can never be bought / collected) |

Scenes can script driving with `sim([[steps, {throttle, brake, steer, handbrake, nitro}], ...])` (fixed 60 Hz steps with
rendering disabled, since headless GL is far too slow for real time) — see `drift_night`, `drift_day`, `speed_night`,
`traffic_day`. Pass `--simlog 1` to print the car state after each phase.

Physics metric meanings: `t100` 0-100 km/h s; `brake100m` stopping distance; `stepXX` = half-steer at XX km/h
(`response90` s to 90% steady yaw rate, `overshootPct`, `latG`, `slip` body slip angle rad, `speedKept` km/h after 4 s);
`turnRadius` m at 25 km/h full lock; `slalomMaxSlip`/`liftOffMaxSlip` stability; `drift` handbrake-entry metrics;
`powerSlideMaxSlip` full throttle + 0.7 steer from 50 km/h.
