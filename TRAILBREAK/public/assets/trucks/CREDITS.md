# Truck model credits

These trucks' bodies are real 3D models from [Sketchfab](https://sketchfab.com), licensed under CC BY 4.0
(https://creativecommons.org/licenses/by/4.0/). Each was converted for the game with `tools/cars.py` (its settings in
`tools/cars/`): turned to face the game's way and scaled to the real truck's wheelbase (and width), the wheels, axles,
shocks and brake discs taken off (the game fits its own, on its physics), one rim kept for the game's wheels, the
body's paint, glass and lamps given the game's own (so the paint can be any colour, the glass cracks and the lamps
light), and the textures resized to WebP.

Ten of them (the Thar, Bronco, Ram, Suburban, Ranger Raptor, Pajero, Unimog, M4 CSL, Huracán and 911) were mended after
that with `tools/mend.py`: small holes in the paint closed, two-tone paint cut along its line and lamps made whole again.

- `thar.glb` (Mahindra Thar): "THAR 4X4" by MB_Mahesh, https://sketchfab.com/3d-models/thar-4x4-66ee970b18014c98a1750064b65657b0
  (https://sketchfab.com/MB_Mahesh); narrowed 8% to the Thar's real width, its static axles, shocks and discs removed.
- `wrangler.glb` (Jeep Wrangler): "Jeep Wrangler 3D Model" by Suyog modak,
  https://sketchfab.com/3d-models/jeep-wrangler-3d-model-531f120594d946be8cd9d87b5095f856 (https://sketchfab.com/Suyogmdk);
  narrowed 12.5% to the JK's real track, its brake discs, spare rim and ground disc removed.
- `bronco.glb` (Ford Bronco): "Bronco Car Animation (Red)" by neshallads,
  https://sketchfab.com/3d-models/bronco-car-animation-red-0f5a7d85d82540ab9436527fb8bbe4f7 (https://sketchfab.com/neshallads);
  narrowed 2.5% to the Sasquatch Bronco's track, its springs, shocks, arms and rear axle removed, its rims cut from its
  wheels.
- `hummer.glb` (Hummer H1): "Hummer H1 (Retry School)" by Voxel_CG,
  https://sketchfab.com/3d-models/hummer-h1-retry-school-580511d3b2df43f2bd2edda79655428c (https://sketchfab.com/voxel_cg);
  narrowed 6% toward the H1's real track and width, its springs, shocks and wishbones removed, the dense parts
  simplified, its tan panels given the game's paint.
- `shepherd.glb` (Land Rover Defender 110, the 2026 model): "Land Rover Defender 110" by hartwelkisaka,
  https://sketchfab.com/3d-models/land-rover-defender-110-0048bbc91b0f4c4289533e08de716806 (https://sketchfab.com/hartwelkisaka);
  its suspension's brakes and hubs removed, the parts simplified (its cab less than the rest).
- `hummerev.glb` (GMC Hummer EV): "GMC Hummer EV 2022" by Unn Interativa,
  https://sketchfab.com/3d-models/gmc-hummer-ev-2022-b686365d37a94cbdbb3a01d169f5a0de (https://sketchfab.com/unninterativa);
  its wheels, brakes and the plates' logo taken off, the interior and the trim simplified, the second skin its
  surfaces were drawn with taken out and the paint mended where simplifying had torn it (`tools/unskin.py`).
- `mule.glb` (Willys MB): "Willys Jeep UN" by Mateusz Woliński (jeandiz),
  https://sketchfab.com/3d-models/willys-jeep-un-133bed35638e47fc8bacf12319ee369a (https://sketchfab.com/jeandiz);
  widened 3% to the MB's real track, its static axles and drive shaft removed, its white UN paint (and markings) given
  the game's paint, its rims darkened, the dense parts simplified.
- `ranger.glb` (UAZ Hunter): "UAZ Hunter expedition" by zhe_kan,
  https://sketchfab.com/3d-models/uaz-hunter-expedition-e6db8a23a6c8406a8ad876f1c7a3290f (https://sketchfab.com/zhe_kan);
  narrowed 5%, its axles, springs, shocks, roof rack and roof lamps removed (the game fits its own), its orange paint
  given the game's paint and the rest of that texture plain black, the dense parts simplified.
- `bruiser.glb` (Ram 2500 Power Wagon): "Dodge Ram 2500" by VanuaG,
  https://sketchfab.com/3d-models/dodge-ram-2500-b4259af6d85d472b8fde9517bcd38154 (https://sketchfab.com/VanuaG);
  widened 5% to the Ram's real track, its wheels told apart by where they are (its parts share one texture), its
  orange paint given the game's paint, the headlamp and tail-lamp lenses the game's lamps.
- `hauler.glb` (Chevrolet K20 Suburban): "1970 Truck" by Raphael Escamilla (Raffey),
  https://sketchfab.com/3d-models/1970-truck-e0953a2cfb7349dab78fa363fe6545e8 (https://sketchfab.com/Raffey);
  narrowed 9% to the Suburban's real width, its axles, springs, wheels and wheel trims taken off (the game fits steel
  wheels), its orange paint given the game's paint (the cream band kept).
- `trekker.glb` (Ford Ranger Raptor): "Ford ranger raptor" by haraldina,
  https://sketchfab.com/3d-models/ford-ranger-raptor-fffd6f07668a467095718c5e062348e2 (https://sketchfab.com/haraldina);
  widened 2% to the Raptor's real track, its wheels, brakes, springs and headlamp LEDs taken off, the trim simplified.
- `gecko.glb` (Lada Niva): "Lada Niva" by Greg McKechnie (mckechniegreg6),
  https://sketchfab.com/3d-models/lada-niva-26ebf5872bce4ff4ad2baee41882d6b2 (https://sketchfab.com/mckechniegreg6);
  its axles, springs and wishbones taken off, its weathered paint (and its rust and primer patches) given the game's
  paint, the trim simplified and the textures halved.
- `drover.glb` (Mitsubishi Pajero): "Mitsubishi Pajero 4WD [FREE / GAMEREADY]" by rileylane,
  https://sketchfab.com/3d-models/mitsubishi-pajero-4wd-free-gameready-bec38f586d9349ee9c1f295b6f5569cb
  (https://sketchfab.com/rileylane); narrowed 5% to the Pajero's real width, its wheels told apart by where they are,
  its rusty red paint given the game's paint and its windows and lamps the game's glass and lamps (told apart by the
  colour of its one texture).
- `cruiser.glb` (Toyota Land Cruiser 200): "Toyota Land Cruiser J200 2017" by David_Holiday,
  https://sketchfab.com/3d-models/toyota-land-cruiser-j200-2017-374e85a6e18743429f6d9c0e7bbffb3c
  (https://sketchfab.com/David_Holiday), as published under CC BY 4.0; a SketchUp model: its second skin (each face's back,
  drawn again) and its drawn edges taken off, its wheels and its pictures (number plates, the rear doors') too, its seats
  given leather and its dials the game's live ones, the trim simplified.
- `prado.glb` (Toyota Land Cruiser Prado): "Tayota Prado 2010 3D Model" by Betier Models,
  https://sketchfab.com/3d-models/tayota-prado-2010-3d-model-acca60013e8b4adaaa0823389525b5b2
  (https://sketchfab.com/betier); narrowed 2.4% and raised 3% to the Prado's real size, its wheels, brakes, spare, rear axle
  and number plates taken off, its bare cabin replaced by one the game builds, the paint and the trim simplified.
- `rhino.glb` (Mercedes-Benz Unimog U1300L): "Unimog Truck" by Levi Giovani,
  https://sketchfab.com/3d-models/unimog-truck-72caf995b6064890b7bc62371cc79f36 (https://sketchfab.com/levigiovani);
  widened 10% to the U1300L's real track and raised 8.7 cm onto its real 12.5 R20 tyres (the model's own are smaller),
  its static axles, springs and propshafts removed, its weathered cab paint given the game's paint and its windows and
  lamps the game's glass and lamps (told apart by the colour of its texture); the box body keeps its own white.
- `roxx.glb` (Mahindra Thar Roxx): "Mahindra - Thar Roxx" by ansari_studios,
  https://sketchfab.com/3d-models/mahindra-thar-roxx-f85210fe98774b7fab1199d8ee151ead (https://sketchfab.com/ansari_studios);
  widened 2.7% to the Roxx's real track and width, its wheels told apart by where they are (they share the body's
  materials), the dark panel behind its windscreen taken out (the game's glass is see-through); its cab is empty, so the
  game draws its seats and dash.
- `cybertruck.glb` (Tesla Cybertruck): "Tesla Cybertruck" by TAIGA-ZOE,
  https://sketchfab.com/3d-models/tesla-cybertruck-8950fc178e254c9198b2a8555ef1590a (https://sketchfab.com/TAIGA-ZOE);
  the 2019 show truck, scaled to the production truck's wheelbase; its wheels told apart from the suspension they share
  a mesh with by where they are, the suspension removed, its stainless panels given the game's paint and its black trim
  kept (told apart by the colour of its texture); the game fits door mirrors.
- `gclass.glb` (Mercedes-AMG G 63): "Mercedes Benz G-class W263" by Lexyc16,
  https://sketchfab.com/3d-models/mercedes-benz-g-class-w263-1a2a52b16cad4e618af347461817895c (https://sketchfab.com/Lexyc16);
  scaled to the W463 G 63's wheelbase and lowered 1.2 cm onto its real 275/50 R20 tyres, its covered spare taken off
  (the game hangs its own on the rear door).

## Sports cars

The road cars, converted the same way: scaled to the real car's wheelbase, the road wheels taken off (one rim kept, its
brake disc turning with it), the dense parts simplified. Where the model the NIGHTSHIFT game uses turned out to be
taken from another game, a model its author made is used instead.

- `m4csl.glb` (BMW M4 CSL): "BMW M4 CSL" by Mpgs Studios,
  https://sketchfab.com/3d-models/bmw-m4csl-b53782a00cc240a191d5d7d005af1423 (https://sketchfab.com/mpgs.studio);
  its red pinstripes kept as trim, the mirror glass made a mirror.
- `amggt.glb` (Mercedes-AMG GT S): "Mercedes-Benz AMG-GT 2015" by Márcio Meireles (MMC Works),
  https://sketchfab.com/3d-models/mercedes-benz-amg-gt-2015-4d9e0a8cf9a844149bf6630da83eb97b (https://sketchfab.com/mmcworks);
  lowered 2.5 cm onto the GT S's real tyres (the model's are a little larger), a one-sided badge removed.
- `c8.glb` (Chevrolet Corvette Stingray): "Chevrolet Corvette" by Waven,
  https://sketchfab.com/3d-models/chevrolet-corvette-1069578531e441fd895f919487eaf4f3 (https://sketchfab.com/wavenquack24);
  raised 2% to the C8's height, a box closing off its empty cabin removed (the game draws seats and a dash).
- `huracan.glb` (Lamborghini Huracán LP 610-4): "Lamborghini huracan" by jkazulyblanco,
  https://sketchfab.com/3d-models/lamborghini-huracan-dc5d8c922ada44cc87d4bd4f7d147929 (https://sketchfab.com/jkazulyblanco);
  lowered 1.8 cm onto the Huracán's real tyres, its brake calipers removed.
- `r8.glb` (Audi R8 V10 plus, widebody): "Audi R8" by wallon,
  https://sketchfab.com/3d-models/audi-r8-e17e438f076f4427a58d93aa779edaed (https://sketchfab.com/realwallon); its
  honeycomb grilles simplified.
- `m3e30.glb` (BMW M3 E30): "[FREE] BMW M3 E30" by Martin Trafas,
  https://sketchfab.com/3d-models/free-bmw-m3-e30-ac3c7013434e403e8faff87948caf422 (https://sketchfab.com/Bexxie); its
  brake calipers removed.
- `nsx.glb` (Honda NSX): "Honda NSX 1990" by Lexyc16,
  https://sketchfab.com/3d-models/honda-nsx-1990-1cc15628a00a4739a6b6c01128927c8d (https://sketchfab.com/Lexyc16); the
  game draws its seats and dash.
- `p930.glb` (Porsche 911 Turbo, 930): "FREE 1975 Porsche 911 (930) Turbo" by Lionsharp Studios,
  https://sketchfab.com/3d-models/free-1975-porsche-911-930-turbo-8568d9d14a994b9cae59499f0dbed21e
  (https://sketchfab.com/lionsharp); narrowed 3.6% and raised 2% to the 930's real width and height, its shadow plane,
  doubled clear-coat shell and whip antenna removed.
- `r34.glb` (Nissan Skyline GT-R R34): "Nissan Skyline R34 GT-R" by Lexyc16,
  https://sketchfab.com/3d-models/nissan-skyline-r34-gt-r-ff8fb2251dfa4bb9979e7022c5a6666c (https://sketchfab.com/Lexyc16);
  the game draws its seats and dash.
- `r35.glb` (Nissan GT-R R35): "Nissan GT-R 2008" by TGRRRR (PolyTigr),
  https://sketchfab.com/3d-models/nissan-gt-r-2008-c8cd27c3c8cf4e2d86da031f1e98f8c8 (https://sketchfab.com/PolyTigr);
  its interior and engine bay simplified, its brake calipers removed.
- `rx7.glb` (Mazda RX-7 FD): "Mazda RX-7 FD" by Lexyc16,
  https://sketchfab.com/3d-models/mazda-rx-7-fd-d35ff630df614771b82e7b2f59035b1e (https://sketchfab.com/Lexyc16).
- `senna.glb` (McLaren Senna): "McLaren senna" by hartwelkisaka,
  https://sketchfab.com/3d-models/mclaren-senna-f3ada11a4618463cac2e082c008cc340 (https://sketchfab.com/hartwelkisaka),
  on its wheels, "McLaren senna's tire" by hartwelkisaka,
  https://sketchfab.com/3d-models/mclaren-sennas-tire-a2f9f3674e3242a082a6cf97e247d3cd: the body has no wheels of its
  own, so four of these were set in its arches at the Senna's real sizes; the plate's text removed.
- `sti.glb` (Subaru Impreza WRX STi, GC8): "Subaru Impreza WRX 1996" by Mac CGI,
  https://sketchfab.com/3d-models/subaru-impreza-wrx-1996-0f780b0178e94ab294be62e5bd2fc07e (https://sketchfab.com/MACCGI);
  stretched 1.5% wide and 3.5% tall to the GC8's real size, the game draws its seats and dash.
- `supra.glb` (Toyota Supra Turbo A80): "Toyota Supra MK IV (1994)" by Martin Trafas,
  https://sketchfab.com/3d-models/toyota-supra-mk-iv-1994-eb9bb1eb41db431cb078088ae1ce45f8 (https://sketchfab.com/Bexxie);
  its brake calipers removed.
