// NIGHTSHIFT story: "Port Halvern". Three people give you work; each mission unlocks the next.
// Locations: [k, l] = road grid node (k*160, l*160); { x, z } = world position; 'giver' = the mission
// giver's spot. Step types are handled in Story.js:
//   goto    drive/walk to a place (stop: must stop there briefly)
//   steal   get into a specific parked vehicle (heat: police notice when you take it)
//   deliver bring the vehicle you're in somewhere (maxDamage, time limit)
//   lose    shake a police pursuit of the given heat
//   tail    follow an AI vehicle without being spotted or losing it
//   race    beat a rival to the finish
//   ram     knock a fleeing vehicle out before it gets away
//   call    phone call subtitles (non-blocking)
//   own     buy a property (src/world/Empire.js); completes once you own it
//   talk    face to face with someone (with: who; scene: which talk, src/story/Voices.js); done once they've told it
//   choice  you decide: ask, options [{ id, en, set: [flag, value] }]; the flag is kept in the save
// A step with when: (flags) => ... is passed over if it isn't so; intro and outro can be (flags) => lines.

import { money } from '../core/util.js';
import { FOLKS } from '../player/Folk.js';
// (what one of them is made from: the off-road game's people where they're about - player/Folk.js -, else the model or the person from parts they were)
export const castModel = (id) => { const C = CAST[id] || {}; return FOLKS.on && C.folk ? C.folk : C.crew?.model ?? C.model; };
export let CAST = {
  you: { name: 'You', color: '#ffffff' },
  tully: { name: 'Tully', role: 'Mechanic', color: '#ffb03d', model: 'arnold', look: { jacket: 0x5a4632, jeans: 0x2a2a2c, skin: 0x8a5e40, hair: 0x9a9a9a }, spot: { x: 250, z: -410 } },
  mara: { name: 'Mara Voss', role: 'Crew boss', color: '#ff4d8d', model: 'lucy', look: { jacket: 0x121214, jeans: 0x1a1a22, skin: 0xd2a07a, hair: 0x2a0f12 }, spot: { x: -250, z: 96 } },
  deacon: { name: 'Deacon', role: 'Fixer', color: '#3dc8ff', model: 'kenzie', look: { jacket: 0x2a3a52, jeans: 0x3a3a3a, skin: 0x5a3a28, hair: 0x0a0a0a }, spot: { x: 640, z: -480 } },
  rosa: { name: 'Rosa Reyes', role: 'Haulage boss', color: '#b98cff', model: 'songbird', look: { jacket: 0x3a2a4a, jeans: 0x22222a, skin: 0xc08a64, hair: 0x3a1a0a }, spot: { x: 736, z: 300 } },
  jonah: { name: 'Jonah', color: '#9dff6a' },
  kaze: { name: 'Kaze', color: '#ff3df0' },
  graves: { name: 'Lt. Graves', color: '#ff6a3d' },
  vex: { name: 'Vex', color: '#ff2d55' },
  dispatch: { name: 'Dispatch', color: '#9aa8ff' },
};

export let STORY_CHAPTERS = [
  { id: 1, name: 'Port Halvern' },
  { id: 2, name: 'New Management' },
  { id: 3, name: 'Empire' },
];

export let STORY = [
  {
    id: 'fresh_plates', giver: 'tully', title: 'Fresh Plates',
    intro: [
      ['tully', "So you're the driver Mara sent. Clean shoes, no record. Won't last."],
      ['tully', "There's a grey sedan parked up in the Market District. The owner owes me for a transmission."],
      ['tully', 'Bring it back here in one piece. Every dent comes out of your cut.'],
      ['you', 'Easy money.'],
    ],
    steps: [
      { type: 'steal', vehicle: 'sedan', paint: '#8a9098', at: [-1, -2], text: 'Steal the <b>grey sedan</b> parked in the Market District.' },
      { type: 'deliver', to: 'giver', maxDamage: 0.55, text: "Take the sedan to <b>Tully's garage</b>. Don't wreck it." },
    ],
    outro: [['tully', "Huh. Not a scratch. Alright, kid. Mara's going to want to meet you."]],
    reward: { cash: 3000, xp: 600 },
  },
  {
    id: 'wheelman', giver: 'mara', title: 'Wheelman', requires: ['fresh_plates'],
    intro: [
      ['mara', 'Tully says you can drive. Tonight we find out.'],
      ['mara', "Jonah's finishing a job on the east side. He'll need a ride out, and he'll be bringing company."],
      ['you', 'Company?'],
      ['mara', 'Blue lights. Lose them, then bring him home.'],
    ],
    steps: [
      { type: 'goto', to: [2, 0], stop: true, inVehicle: true, text: 'Pick up <b>Jonah</b> on the east side.' },
      { type: 'call', lines: [['jonah', "Go, go, go! They're right behind me!"]] },
      { type: 'lose', heat: 2, text: 'Lose the <b>police</b>.' },
      { type: 'goto', to: 'giver', stop: true, inVehicle: true, text: "Take Jonah back to <b>Mara's</b>." },
    ],
    outro: [['jonah', "That was insane. You're alright."], ['mara', "Good. Deacon's been asking for a driver. Go see him at the docks."]],
    reward: { cash: 5000, xp: 1000 },
  },
  {
    id: 'tail_light', giver: 'deacon', title: 'Tail Light', requires: ['wheelman'],
    intro: [
      ['deacon', 'Name is Deacon. I find things out for people.'],
      ['deacon', 'A courier van leaves these docks every night and nobody knows where it goes.'],
      ['deacon', "Follow it. Not too close, not too far. If he makes you, we lose the whole route."],
    ],
    steps: [
      { type: 'tail', vehicle: 'van', paint: '#e8e8e2', route: [[4, -2], [4, 0], [2, 0], [2, 2], [0, 2]], text: 'Follow the <b>courier van</b>. Stay out of sight.' },
      { type: 'call', lines: [['deacon', 'A warehouse on Birch Street. Interesting. Good work. Now get out of there.']] },
    ],
    outro: [],
    reward: { cash: 6000, xp: 1200 },
  },
  {
    id: 'sore_loser', giver: 'mara', title: 'Sore Loser', requires: ['tail_light'],
    intro: [
      ['mara', "Kaze's been telling every crew in town the Vosses are finished."],
      ['mara', 'He wants a race. Winner takes the other crew\'s corner.'],
      ['you', "Then let's take it."],
    ],
    steps: [
      { type: 'goto', to: [-1, 0], inVehicle: true, text: 'Meet <b>Kaze</b> at the start line.' },
      { type: 'race', rival: 'kaze', car: 'nissan_skyline_r34', route: [[-1, 0], [1, 0], [1, 2], [3, 2], [3, 0]], text: 'Beat <b>Kaze</b> to the finish.' },
    ],
    outro: [['kaze', "...Whatever. It's just a corner."], ['mara', "It's never just a corner. Nice driving."]],
    reward: { cash: 8000, xp: 1500 },
  },
  {
    id: 'insurance_job', giver: 'tully', title: 'Insurance Job', requires: ['sore_loser'],
    intro: [
      ['tully', "Kaze's crew stole a van full of my parts. Sore loser."],
      ['tully', "They're moving it across town right now. I don't want it back. I want it off the road."],
      ['tully', 'Ram it till it quits. Nobody gets hurt, the insurance pays me, everybody is happy.'],
    ],
    steps: [
      { type: 'ram', vehicle: 'van', paint: '#3a3f36', from: [1, -2], route: [[1, -2], [1, 1], [-2, 1], [-2, 3], [-4, 3]], hits: 4, text: 'Ram the <b>van</b> off the road.' },
    ],
    outro: [['tully', "Heard the crash from here. Beautiful. Drinks are on me."]],
    reward: { cash: 7000, xp: 1400 },
  },
  {
    id: 'hot_property', giver: 'deacon', title: 'Hot Property', requires: ['insurance_job'],
    intro: [
      ['deacon', 'Remember that warehouse? Your courier was moving a car. A very expensive car.'],
      ['deacon', "It's parked outside right now, and the cops have a tracker on it."],
      ['deacon', 'Take it, shake the tracker, bring it here. Scratch it and the buyer walks.'],
    ],
    steps: [
      { type: 'steal', vehicle: 'porsche_911_gt3', paint: '#f0f0f0', at: [0, 2], heat: 3, text: 'Steal the <b>911 GT3</b> outside the warehouse.' },
      { type: 'lose', heat: 3, text: 'The car is tracked. Lose the <b>police</b>.' },
      { type: 'deliver', to: 'giver', maxDamage: 0.45, text: 'Bring the GT3 to <b>Deacon</b> at the docks. Keep it clean.' },
    ],
    outro: [['deacon', 'Buyer is very happy. And now I know who owns that warehouse: Lieutenant Graves.']],
    reward: { cash: 15000, xp: 2500 },
  },
  {
    id: 'last_call', giver: 'mara', title: 'Last Call', requires: ['hot_property'],
    intro: [
      ['mara', 'Graves has been taking money from Kaze, from us, from everybody.'],
      ['mara', "He's leaving town tonight with all of it."],
      ['mara', 'Run him off the road before he reaches the highway. Then disappear.'],
      ['you', 'And after that?'],
      ['mara', "After that, this city is ours."],
    ],
    steps: [
      { type: 'ram', vehicle: 'suv', paint: '#0e0f11', from: [-2, -1], route: [[-2, -1], [0, -1], [0, -3], [3, -3], [5, -3]], hits: 5, text: 'Run <b>Graves</b> off the road.' },
      { type: 'call', lines: [['graves', "You have no idea who you're messing with!"]] },
      { type: 'lose', heat: 4, text: 'Lose the <b>police</b>.' },
      { type: 'goto', to: 'giver', stop: true, inVehicle: true, text: "Get back to <b>Mara's</b>." },
    ],
    outro: [['mara', "Graves is done. Kaze's gone quiet. Port Halvern is ours."], ['mara', 'Get some sleep, driver. Tomorrow we get to work.']],
    reward: { cash: 30000, xp: 5000 },
    chapterEnd: 1,
  },
  // ---------------------------------------------------------------- chapter 2: New Management
  {
    id: 'rush_hour', chapter: 2, giver: 'rosa', title: 'Rush Hour', requires: ['last_call'],
    intro: [
      ['rosa', "So you're the one who put Graves in a ditch. Mara said you'd come looking for work."],
      ['rosa', "I run every truck out of the Ironworks. Five of my drivers dropped their parcels at the wrong yards tonight."],
      ['rosa', 'Collect all five before the shift change. After that, the night crew steals anything left lying around.'],
    ],
    steps: [
      { type: 'collect', label: 'PARCELS', time: 170, points: [[4, 1], [5, 2], [5, 4], [4, 4], [6, 3]], inVehicle: true, text: 'Collect the <b>five parcels</b> around the Ironworks before the shift change.' },
      { type: 'goto', to: 'giver', stop: true, inVehicle: true, text: 'Bring the parcels to <b>Rosa</b>.' },
    ],
    outro: [['rosa', "Every single one. You're hired, driver."]],
    reward: { cash: 9000, xp: 1800 },
  },
  {
    id: 'convoy', chapter: 2, giver: 'rosa', title: 'Convoy', requires: ['rush_hour'],
    intro: [
      ['rosa', 'Graves is gone, but his old friends in the department still want my trucks off the road.'],
      ['rosa', "One of my trucks is running a load to the docks. They'll try to stop it."],
      ['rosa', 'Stay with it. Keep the cops busy. If that truck gets wrecked, so do we.'],
    ],
    steps: [
      { type: 'escort', vehicle: 'truck', paint: '#c8c2b4', label: 'TRUCK', route: [[4, 2], [4, 0], [4, -2], [4, -3]], heat: 2, maxDist: 115, speed: 14, text: 'Escort <b>Rosa\'s truck</b> to the docks.' },
      { type: 'lose', heat: 2, text: 'The truck made it. Now lose the <b>police</b>.' },
    ],
    outro: [['rosa', 'Load delivered, nobody arrested. Deacon wants a word with you, by the way.']],
    reward: { cash: 12000, xp: 2200 },
  },
  {
    id: 'ghost_car', chapter: 2, giver: 'deacon', title: 'Ghost Car', requires: ['convoy'],
    intro: [
      ['deacon', "There's a black sedan that shows up wherever the police are about to raid someone."],
      ['deacon', 'Somebody inside the department is driving it. Follow it until it parks.'],
      ['deacon', 'Then take the car. Whatever is in the glovebox, I want it.'],
    ],
    steps: [
      { type: 'tail', vehicle: 'sedan', paint: '#0e0f11', route: [[3, -1], [1, -1], [1, 1], [-1, 1]], waitText: 'GET CLOSE TO THE SEDAN', text: 'Follow the <b>black sedan</b>. Stay out of sight.' },
      { type: 'steal', reuse: true, text: 'The driver walked off. Steal the <b>black sedan</b>.' },
      { type: 'deliver', to: 'giver', maxDamage: 0.5, text: 'Bring the sedan to <b>Deacon</b>.' },
    ],
    outro: [['deacon', 'A ledger. Payments, names, dates. Kaze is on every other page.']],
    reward: { cash: 14000, xp: 2600 },
  },
  {
    id: 'double_cross', chapter: 2, giver: 'mara', title: 'Double Cross', requires: ['ghost_car'],
    intro: [
      ['mara', 'Kaze called. He wants a rematch, winner takes everything.'],
      ['you', "He's on every page of that ledger. It's a setup."],
      ['mara', "Of course it is. Win anyway. Then get out before the trap closes."],
    ],
    steps: [
      { type: 'goto', to: [-2, -1], inVehicle: true, text: 'Meet <b>Kaze</b> downtown.' },
      { type: 'race', rival: 'kaze', car: 'mazda_rx7_fd', route: [[-2, -1], [-2, 1], [0, 1], [1, 1], [1, 2], [3, 2]], text: 'Beat <b>Kaze</b> across the city.' },
      { type: 'call', lines: [['mara', "There it is: roadblocks everywhere. Get out of there!"]] },
      { type: 'lose', heat: 3, text: 'It was a trap. Lose the <b>police</b>.' },
    ],
    outro: [['kaze', "You weren't supposed to get away."], ['mara', "He's out of friends. Rosa has a plan for finishing this."]],
    reward: { cash: 18000, xp: 3200 },
  },
  {
    id: 'kingmaker', chapter: 2, giver: 'rosa', title: 'Kingmaker', requires: ['double_cross'],
    intro: [
      ['rosa', "Kaze's crew is moving everything they own out of the city tonight. Three cars."],
      ['rosa', "Stop all three and there's no Kaze crew left. Just us."],
      ['rosa', 'Nobody gets hurt. Just a lot of very expensive scrap.'],
    ],
    steps: [
      { type: 'ram', vehicle: 'suv', paint: '#1c2e4a', from: [5, 1], route: [[5, 1], [5, 3], [3, 3], [3, 5]], hits: 3, text: 'Take out Kaze\'s <b>first car</b>.' },
      { type: 'ram', vehicle: 'sedan', paint: '#5a1a1a', from: [4, 3], route: [[4, 3], [2, 3], [2, 1], [0, 1]], hits: 3, text: 'Take out the <b>second car</b>.' },
      { type: 'ram', vehicle: 'nissan_skyline_r34', from: [2, 2], route: [[2, 2], [2, 0], [0, 0], [0, -2], [-2, -2]], hits: 4, speed: 30, text: 'Stop <b>Kaze</b> himself.' },
      { type: 'call', lines: [['kaze', 'Alright! Alright. The city is yours. I am done.']] },
      { type: 'goto', to: 'giver', stop: true, inVehicle: true, text: 'Get back to <b>Rosa</b> at the Ironworks.' },
    ],
    outro: [['rosa', 'Mara, Deacon, Tully and me. Nobody runs Port Halvern alone anymore.'], ['mara', "Come see me when you've caught your breath. We're not done."]],
    reward: { cash: 40000, xp: 7000 },
    chapterEnd: 2,
  },
  // ---------------------------------------------------------------- chapter 3: Empire
  {
    id: 'grand_opening', chapter: 3, giver: 'mara', title: 'Grand Opening', requires: ['kingmaker'],
    intro: [
      ['mara', "Street money gets you noticed. Clean money keeps you out of a cell."],
      ['mara', "Club Neon is up for sale. Buy it. It's our front, our office, and it pays."],
      ['you', 'And if I can\'t afford it?'],
      ['mara', 'Then drive a cab, run parcels, move a few cars for the export yard. Earn it.'],
    ],
    steps: [
      { type: 'own', property: 'club_neon', text: 'Buy <b>Club Neon</b> downtown (it is on the map). Short on cash? Try the <b>odd jobs</b>.' },
      { type: 'goto', to: { x: -160, z: 240 }, stop: true, text: 'Go to <b>Club Neon</b> for the opening night.' },
    ],
    outro: [['mara', 'Look at that line around the block. Welcome to management.']],
    reward: { cash: 25000, xp: 3000 },
  },
  {
    id: 'protection', chapter: 3, giver: 'tully', title: 'Protection', requires: ['grand_opening'],
    intro: [
      ['tully', "Whatever's left of Kaze's crew is shaking down every business with your name on it."],
      ['tully', "Two cars. They're doing the rounds right now."],
      ['tully', 'Make them understand the neighbourhood changed hands.'],
    ],
    steps: [
      { type: 'ram', vehicle: 'suv', paint: '#2a2a2e', from: [-3, -1], route: [[-3, -1], [-3, 1], [-1, 1], [-1, 3]], hits: 3, text: 'Stop the <b>first crew car</b>.' },
      { type: 'ram', vehicle: 'sedan', paint: '#4a1010', from: [-1, 3], route: [[-1, 3], [1, 3], [1, 1], [3, 1]], hits: 3, speed: 28, text: 'Stop the <b>second crew car</b>.' },
      { type: 'lose', heat: 2, text: 'Somebody called it in. Lose the <b>police</b>.' },
    ],
    outro: [['tully', 'Word travels fast. Nobody will touch your places again.']],
    reward: { cash: 22000, xp: 3200 },
  },
  {
    id: 'bank_job', chapter: 3, giver: 'deacon', title: 'The Bank Job', requires: ['protection'],
    intro: [
      ['deacon', 'Graves kept his money in a private vault downtown. Graves is gone. The money is not.'],
      ['deacon', "My people open the vault. The cash goes out in three armoured bags to three drop points."],
      ['deacon', 'You collect all three before the alarm goes city-wide, then shake whoever follows you.'],
    ],
    steps: [
      { type: 'goto', to: [0, -1], stop: true, inVehicle: true, text: 'Park outside the <b>vault</b> downtown.' },
      { type: 'call', lines: [['deacon', "We're in. Bags are going out now. Move!"], ['dispatch', 'All units, alarm at the Halvern private vault.']] },
      { type: 'collect', label: 'CASH BAGS', time: 120, points: [[1, -1], [2, 0], [1, 1]], inVehicle: true, text: 'Collect the <b>three cash bags</b> before the alarm spreads.' },
      { type: 'lose', heat: 4, text: 'Every cop in the city is looking for you. Lose them.' },
      { type: 'deliver', to: 'giver', maxDamage: 0.8, text: 'Bring the money to <b>Deacon</b> at the docks.' },
    ],
    outro: [['deacon', "Four million, give or take. You'll find your share has already been counted."]],
    reward: { cash: 60000, xp: 6000 },
  },
  {
    id: 'hostile_takeover', chapter: 3, giver: 'rosa', title: 'Hostile Takeover', requires: ['bank_job'],
    intro: [
      ['rosa', 'The rail yard trucking company refuses to sell to me. Their best truck says otherwise.'],
      ['rosa', "It's parked in the south yard. Take it, lose the security, and bring it home."],
    ],
    steps: [
      { type: 'steal', vehicle: 'truck', paint: '#c83a2a', at: [5, -3], heat: 3, text: 'Steal the <b>red truck</b> from the south rail yard.' },
      { type: 'lose', heat: 3, text: 'Lose the <b>police</b>.' },
      { type: 'deliver', to: 'giver', maxDamage: 0.7, text: 'Bring the truck to <b>Rosa</b> at the Ironworks.' },
    ],
    outro: [['rosa', 'They signed the papers an hour ago. Funny how that works.']],
    reward: { cash: 35000, xp: 4500 },
  },
  {
    id: 'the_king', chapter: 3, giver: 'mara', title: 'King of the Night', requires: ['hostile_takeover'],
    intro: [
      ['mara', "There's a new name on the street. Vex. Came from out of town with a Lamborghini and a big mouth."],
      ['mara', "He says whoever runs Port Halvern should be able to prove it. On the road."],
      ['you', 'Then I will.'],
      ['mara', 'Win, lose the heat, and come back to the club. The whole city will be watching.'],
    ],
    steps: [
      { type: 'goto', to: [-3, -3], inVehicle: true, text: 'Meet <b>Vex</b> in the Market District.' },
      { type: 'race', rival: 'vex', car: 'lamborghini_centenario', route: [[-3, -3], [-3, 0], [-1, 0], [-1, 2], [2, 2], [2, -1], [4, -1]], text: 'Beat <b>Vex</b> across the whole city.' },
      { type: 'call', lines: [['vex', "Nobody beats me. NOBODY."], ['mara', "Half the police in town saw that race. Get out of there."]] },
      { type: 'lose', heat: 4, text: 'Lose the <b>police</b>.' },
      { type: 'goto', to: { x: -160, z: 240 }, stop: true, inVehicle: true, text: 'Come home to <b>Club Neon</b>.' },
    ],
    outro: [['mara', 'Listen to them. They are chanting your name.'], ['mara', 'Port Halvern has a king. Go enjoy it: buy the rest of the city if you want.']],
    reward: { cash: 120000, xp: 12000 },
    finale: true,
  },
];

// ------------------------------------------------------------------------------------------------------------
// Kerala: "Kannur Nights". The same step types, at real places round Kannur town (place names from the map; each is
// moved onto the nearest road when it's needed). useKeralaStory() swaps these in for Port Halvern's.
const KL_CAST = {
  you: { name: 'You', color: '#ffffff' },
  babu: { name: 'Babu', role: 'Mechanic, Thavakkara', hill: 'Manathana', hillRole: 'Mechanic, Manathana', color: '#ffb03d', model: 'kl_kurta_dhoti', folk: { seed: 5101, sex: 'm', age: 58, look: { folk: 'foreman', bareHead: true, tone: [150, 101, 70], grey: 0.75, beard: 'thick', glasses: false, height: 1.69, belly: 0.4, top: { c: 0x3d5878, pat: 'plain' }, low: { kind: 'loose', c: 0x2f3c4c, pat: 'plain' } } }, look: { jacket: 0xe8e2d0, jeans: 0xf2efe6, skin: 0x7a4e30, hair: 0x9a9a9a }, place: 'Thavakkara' },
  leena: { name: 'Leena', role: 'Crew boss', hill: 'Peravoor', hillRole: 'Crew boss', color: '#ff4d8d', model: 'kl_modern', folk: { seed: 4127, sex: 'f', age: 31, look: { folk: 'freya', tone: [176, 124, 86], hairCol: 0x0a0705, grey: 0, glasses: false, height: 1.67, girth: 0, belly: 0, top: { kind: 'kurta', c: 0x1c1c20, pat: 'plain' }, low: { kind: 'leggings', c: 0x2b2e36, pat: 'plain' } } }, tone: 0xa9754e, hair: 0x1c130f, look: { jacket: 0x121214, jeans: 0x1a1a22, skin: 0x9a6a48, hair: 0x0a0a0a }, place: 'Talap' },
  firoz: { name: 'Firoz', role: 'Fixer, Azhikode', color: '#3dc8ff', model: 'kl_kurta_brown', folk: { seed: 6203, sex: 'm', age: 43, look: { folk: 'trader', tone: [158, 108, 76], grey: 0.1, beard: 'thick', glasses: false, height: 1.75, belly: 0.3, top: { c: 0x5a4632, pat: 'plain' }, low: { kind: 'loose', c: 0x2a2a2c, pat: 'plain' } } }, look: { jacket: 0x5a4632, jeans: 0x2a2a2c, skin: 0x6a4228, hair: 0x0a0a0a }, place: 'Azhikode' },
  shibu: { name: "'Tiger' Shibu", role: 'Racer, Pallipram', color: '#ff3df0', model: 'nx_hoodie', folk: { seed: 7301, sex: 'm', age: 27, look: { folk: 'anorak', tone: [150, 102, 72], grey: 0, beard: 'short', glasses: false, height: 1.77, belly: 0, top: { c: 0xd86a1a, pat: 'plain' }, low: { kind: 'trousers', c: 0x1a1a22, pat: 'plain' } } }, look: { jacket: 0xd86a1a, jeans: 0x1a1a22, skin: 0x6a4228, hair: 0x0a0a0a }, place: 'Pallipram' },
  mathew: { name: 'SI Mathew', color: '#ff6a3d' },
  sajan: { name: 'Sajan', color: '#9dff6a', folk: { seed: 777, sex: 'm', age: 27, look: { folk: 'hoodie', tone: [148, 100, 70], grey: 0, beard: 'thick', glasses: false, height: 1.76, belly: 0, top: { c: 0x26262a, pat: 'plain' }, low: { kind: 'trousers', c: 0x1f2430, pat: 'plain' } } }, crew: { model: 777, age: 27, outfit: { top: 0x26262a, bottom: 0x1f2430 } } },
  anitha: { name: 'Anitha', role: 'Car dealer, Chala', color: '#ffd23d', model: 'kl_saree', folk: { seed: 8311, sex: 'f', age: 46, look: { folk: 'amara', tone: [178, 126, 90], hairCol: 0x15100d, grey: 0.15, glasses: false, height: 1.63, belly: 0.15, top: { kind: 'kurta', c: 0x6a2440, pat: 'plain' }, low: { kind: 'leggings', c: 0x2a1a24, pat: 'plain' } } }, look: { jacket: 0x8a2a4a, jeans: 0x3a1a2a, skin: 0x8a5a3a, hair: 0x0a0a0a }, place: 'Chala' },
  rajan: { name: 'Rajan', role: 'Lorry contractor, Kappad', color: '#9dff6a', model: { seed: 40961, sex: 'm', age: 61, look: { folk: 'uncle', head: 'nx_stout', grey: 0.8, beard: 'chevron', glasses: false, mark: 'sandal', tone: [172, 118, 82], height: 1.7, belly: 0.75, untucked: true, foot: 'sandals', top: { kind: 'shirt', c: 0xf4f2ec, pat: 'plain' }, low: { kind: 'mundu', c: 0xf7f6f0, c2: 0xb08a30, pat: 'mundu', k: 0.4, fold: false } } }, look: { jacket: 0xf0ece0, jeans: 0xf2efe6, skin: 0x6a4228, hair: 0xb0b0b0 }, place: 'Kappad' },
  biju: { name: 'Biju', color: '#ff8a3d' },
  nandini: { name: 'DySP Nandini Varma', role: 'Crime Branch, Puthiyatheru', color: '#7fb2ff', model: 'kl_office', folk: { seed: 9133, sex: 'f', age: 44, look: { folk: 'patrol', tone: [164, 113, 79], hairCol: 0x14100d, grey: 0.1, glasses: false, height: 1.68, belly: 0.1, uniform: true, top: { kind: 'kurta', c: 0xa08a5a, pat: 'plain' }, low: { kind: 'leggings', c: 0x8c7a52, pat: 'plain' } } }, tone: 0x9d6b47, look: { jacket: 0xb8a070, jeans: 0xb8a070, skin: 0x8a5a3a, hair: 0x0a0a0a }, place: 'Puthiyatheru' },
  unni: { name: 'Unni', color: '#c8e08a', folk: { seed: 1033, sex: 'm', age: 21, look: { folk: 'ponytail', tone: [154, 105, 74], grey: 0, beard: 'thin', glasses: false, height: 1.71, belly: 0, top: { c: 0x6a7a8a, pat: 'plain' }, low: { kind: 'trousers', c: 0x2a2a2c, pat: 'plain' } } }, crew: { model: 1033, age: 21, outfit: { top: 0x6a7a8a, bottom: 0x2a2a2c } } },
  customer: { name: 'Customer', color: '#d8d8d8' },
  guard: { name: 'Guard', color: '#c8b070' },
  manager: { name: 'Manager', color: '#9ac8ff' },
};

const KL_CHAPTERS = [{ id: 0, name: 'Prologue' }, { id: 1, name: 'Kannur Nights' }, { id: 2, name: 'Airport Money' }, { id: 3, name: 'The Betrayal' }];

const KL_STORY = [
  // the prologue (Heist.js): a bank job in Peravoor, up in the hills, with Leena and Sajan, a police chase, Babu's workshop at Manathana. Started on a
  // new story (or from the pause menu), never offered by a contact
  {
    id: 'kl_prologue', giver: 'leena', title: 'The Kayal Job', script: 'heist', prologue: true, chapter: 0, requires: ['kl_prologue_manual'],
    reward: { cash: 25000, xp: 1500 }, steps: [],
  },
  {
    id: 'kl_white_dzire', giver: 'babu', title: 'The White Dzire',
    intro: [
      ['babu', 'You came. Good. The Scorpio is green now, with a Mangalore number. Nobody is asking about it.'],
      ['babu', 'Now, work. A white Dzire is parked near Thondiyil junction. The owner took my money for a gearbox and vanished.'],
      ['babu', 'Bring it to my workshop. Every dent comes out of your share, ketto.'],
      ['you', 'This is the honest work Leena talked about?'],
      ['babu', 'It is my money. That makes it honest.'],
    ],
    steps: [
      { type: 'steal', vehicle: 'dzire', paint: '#f2f2f0', at: 'Thondiyil', text: 'Take the <b>white Dzire</b> parked at Thondiyil.' },
      { type: 'deliver', to: 'giver', maxDamage: 0.55, text: "Bring the Dzire to <b>Babu's workshop</b>. Don't wreck it." },
    ],
    outro: [['babu', "Not one scratch. Okay, okay. Leena called for you. Go, she's waiting."]],
    reward: { cash: 3000, xp: 600 },
  },
  {
    id: 'kl_hill_cameras', giver: 'leena', title: 'Four Cameras', requires: ['kl_white_dzire'],
    intro: [
      ['leena', 'There are four cameras on this road. Four shops. All four of them saw a black Scorpio.'],
      ['leena', 'The shopkeepers want five hundred each for the old boxes. In the morning the police will ask for them free.'],
      ['you', 'And if they are asking already?'],
      ['leena', 'Then drive faster than they ask.'],
    ],
    steps: [
      // (four shops in and about Peravoor, as Leena and the radio have it: 5 km in all. They were in four villages, 15 km of hill road, and nobody could do it in the time)
      { type: 'collect', points: [{ x: 59655, z: 212886 }, { x: 60471, z: 212296 }, 'Kunithalamukku', 'Thondiyil'], time: 780, label: 'CAMERAS', text: 'Get the four shops\' <b>camera boxes</b> before the police do.' },
      { type: 'goto', to: 'giver', stop: true, text: 'Bring the boxes to <b>Leena</b> in Peravoor.' },
    ],
    outro: [['leena', 'Four boxes. Babu says they will do to hold a door open. Eat something. Tonight we go down.']],
    reward: { cash: 4000, xp: 700 },
  },
  {
    // (the pepper from the hills hides the money; and with it the whole story comes down to the city: from the journey on, everybody's there)
    id: 'kl_hill_down', giver: 'leena', title: 'Down the Hill', requires: ['kl_hill_cameras'],
    intro: [
      ['leena', 'Peravoor is a good place. But here everybody knows everybody. By Sunday they will know us too.'],
      ['leena', 'Tonight we go down to Kannur. Thirty-two lakhs, in pepper sacks. The pickup is at Nedumpoil.'],
      ['you', 'And if they open a sack?'],
      ['leena', 'They will sneeze. You will drive.'],
    ],
    steps: [
      { type: 'steal', vehicle: 'minitruck', paint: '#e8e2d0', at: 'Nedumpoil', text: 'Get the <b>pickup with the pepper sacks</b> at Nedumpoil.' },
      { type: 'call', lines: [['babu', 'Listen, driver! The police are checking on the road. My brother-in-law sells tea there. They have a list!']] },
      { type: 'lose', heat: 2, text: 'Lose the <b>police</b>.' },
      { type: 'goto', to: 'Kakkayangad', inVehicle: true, text: 'Take the pickup out by <b>Kakkayangad</b>.' },
      { type: 'travel', to: 'Kannur', name: 'Kannur', card: 'Two hours down the hill road' },
      { type: 'goto', to: 'giver', stop: true, inVehicle: true, text: 'Take the sacks to <b>Leena</b> in Talap.' },
    ],
    outro: [['leena', 'This is Talap. An upper floor, two doors. Babu has his brother\'s shed in Thavakkara.'], ['babu', 'New workshop, old kettle. The tea is the same. Come whenever you like.']],
    reward: { cash: 6000, xp: 1100 },
  },
  {
    id: 'kl_pachalam_pickup', giver: 'leena', title: 'Puzhathi Pickup', requires: ['kl_hill_down'],
    intro: [
      ['leena', "'Kathakali gang robs Kayal Bank.' Front page of every paper. They have the masks and nothing else."],
      ['leena', 'But Sajan came back from Thalassery too soon. Somebody knew him at the Puzhathi railway gate and called the police.'],
      ['you', 'How many?'],
      ['leena', 'Enough. Get him out, lose them, and bring him here.'],
    ],
    steps: [
      // (Sajan waits at the kerb, gets in beside you when you stop, rides through the chase and gets out at Leena's)
      { type: 'goto', to: 'Puzhathi', stop: true, inVehicle: true, rider: 'sajan', text: 'Pick up <b>Sajan</b> at Puzhathi.' },
      { type: 'call', lines: [['sajan', 'Go, go! The jeep is right behind us!']] },
      { type: 'lose', heat: 2, text: 'Lose the <b>police</b>.' },
      { type: 'goto', to: 'giver', stop: true, inVehicle: true, drop: 'sajan', text: 'Take Sajan back to <b>Leena</b>.' },
    ],
    outro: [['sajan', 'Machane, two chases in one week. You are mad.'], ['leena', 'Thirty-two lakhs are no use in a bag under my bed. Firoz in Azhikode can make them clean. Go and see him.']],
    reward: { cash: 5000, xp: 1000 },
  },
  {
    id: 'kl_spice_route', giver: 'firoz', title: 'Spice Route', requires: ['kl_pachalam_pickup'],
    intro: [
      ['firoz', "Firoz. I find things out for people. Leena's money, yes? Sit, have a chaya."],
      ['firoz', 'Money like that goes clean through the hawala men. But in Kannur you must know whose hawala you are using.'],
      ['firoz', 'Every night a pickup leaves the fish godowns by the harbour, and nobody knows where it goes.'],
      ['firoz', 'Follow it. Not too close, not too far. If he sees you, we lose everything.'],
    ],
    steps: [
      { type: 'tail', vehicle: 'minitruck', paint: '#e8e8e2', route: ['Azhikode', 'Arayakkandippara', 'Kanishanmukku', 'Neerkadavu'], text: 'Follow the <b>pickup truck</b>. Stay out of sight.' },
      { type: 'call', lines: [['firoz', 'A godown behind Neerkadavu beach. Interesting. Good work. Now get out of there.']] },
    ],
    outro: [],
    reward: { cash: 6000, xp: 1200 },
  },
  {
    id: 'kl_tiger', giver: 'leena', title: 'Tiger by the Tail', requires: ['kl_spice_route'],
    intro: [
      ['leena', "'Tiger' Shibu is telling every crew from Payyanur to Thalassery that the Kayal job was his."],
      ['leena', 'Let the police look at him. But now he wants a race through Talap. Winner takes the other crew\'s corner.'],
      ['you', "Then let's take it."],
    ],
    steps: [
      { type: 'goto', to: 'Caltex', inVehicle: true, text: 'Meet <b>Shibu</b> at Caltex junction.' },
      { type: 'race', rival: 'shibu', car: 'nissan_skyline_r34', route: ['Caltex', 'Talap', 'Puthiyatheru', 'Chirakkal'], text: 'Beat <b>Shibu</b> to the finish.' },
    ],
    outro: [['shibu', '...Fine. It is only one corner.'], ['leena', 'It is never only one corner. Nice driving.']],
    reward: { cash: 8000, xp: 1500 },
  },
  {
    id: 'kl_scorpio', giver: 'babu', title: 'Black Scorpio', requires: ['kl_tiger'],
    intro: [
      ['babu', "Shibu's boys took a full load of my spare parts. Bad loser."],
      ['babu', "They're driving it out past Chovva right now in a black Scorpio. Not ours. Ours is green now."],
      ['babu', "I don't want it back. Knock it off the road. Insurance pays me, nobody gets hurt, everybody is happy."],
    ],
    steps: [
      { type: 'ram', vehicle: 'scorpio', paint: '#0e0f11', from: 'Melechovva', route: ['Melechovva', 'Adikadalayi', 'Thottada'], hits: 4, text: 'Ram the <b>black Scorpio</b> off the road.' },
    ],
    outro: [['babu', 'I heard the crash from the workshop. Beautiful. Chaya and pazhampori are on me.']],
    reward: { cash: 7000, xp: 1400 },
  },
  {
    id: 'kl_last_ferry', giver: 'firoz', title: 'Last Ferry', requires: ['kl_scorpio'],
    intro: [
      ['firoz', 'Remember the godown? Your pickup was moving money for SI Mathew. Hawala money.'],
      ['firoz', "A policeman's hawala. If Leena's lakhs had gone through his people, he would know whose they were by morning."],
      ['firoz', "His Thar is parked at the Neerkadavu fishing jetty tonight, with all of it inside, and his own men watching it."],
      ['firoz', 'Take it, lose them, and bring it here before the boats go out. Then this town is yours.'],
      ['you', 'And Mathew?'],
      ['firoz', 'Without the money, Mathew is just one more policeman.'],
    ],
    steps: [
      { type: 'steal', vehicle: 'thar', paint: '#1a1a1a', at: 'Neerkadavu', heat: 3, text: "Steal <b>SI Mathew's Thar</b> at the fishing jetty." },
      { type: 'call', lines: [['mathew', 'You have no idea whose vehicle that is!']] },
      { type: 'lose', heat: 3, text: 'Lose the <b>police</b>.' },
      { type: 'deliver', to: 'giver', maxDamage: 0.6, text: 'Bring the Thar to <b>Firoz</b> in Azhikode.' },
    ],
    outro: [['firoz', 'Mathew is finished. Shibu has gone quiet. Kannur is ours.'], ['leena', 'Sleep, driver. Tomorrow there is more work.']],
    reward: { cash: 30000, xp: 5000 },
    chapterEnd: 1,
  },
  // ---- chapter 2: the money moves inland, to Chala, Varam and the airport contracts
  {
    id: 'kl_showroom', giver: 'anitha', title: 'Showroom Condition', requires: ['kl_last_ferry'], chapter: 2,
    intro: [
      ['anitha', 'Firoz says you deliver things without asking questions. Good. I sell cars. Very clean cars.'],
      ['anitha', 'A customer in Pallipram stopped paying for his red Brezza. The bank wants it back. So do I, first.'],
      ['anitha', 'Bring it to my yard. Not one scratch: I can sell it again by Friday.'],
    ],
    steps: [
      { type: 'steal', vehicle: 'brezza', paint: '#a01818', at: 'Pallipram', text: 'Take the <b>red Brezza</b> at Pallipram.' },
      { type: 'deliver', to: 'giver', maxDamage: 0.4, text: "Bring it to <b>Anitha's yard</b> in Chala. Keep it clean." },
    ],
    outro: [['anitha', 'Showroom condition. You will go far, driver.']],
    reward: { cash: 9000, xp: 1600 },
  },
  {
    id: 'kl_infopark', giver: 'anitha', title: 'Airport Shuttle', requires: ['kl_showroom'], chapter: 2,
    intro: [
      ['anitha', 'Somebody is buying my cars with money from the airport contracts. I want to know who.'],
      ['anitha', 'A white Ertiga leaves Varam every evening with the cash. Follow it. Do not get seen.'],
    ],
    steps: [
      { type: 'goto', to: 'Varam', inVehicle: true, text: 'Get to <b>Varam</b>.' },
      { type: 'tail', vehicle: 'ertiga', paint: '#f2f2f0', route: ['Varam', 'Valiyannur', 'Chelora'], text: 'Follow the <b>white Ertiga</b>. Stay out of sight.' },
      { type: 'call', lines: [['anitha', "Chelora? That's Biju's place. Rajan's old partner. Interesting. Go home."]] },
    ],
    outro: [],
    reward: { cash: 10000, xp: 1800 },
  },
  {
    id: 'kl_sand_run', giver: 'rajan', title: 'Sand Run', requires: ['kl_infopark'], chapter: 2,
    intro: [
      ['rajan', "Anitha's friend. Sit. I am Rajan. Thirty years of lorries in Kappad."],
      ['rajan', 'Biju took my pickup full of river sand, with my permit papers inside. Without papers I lose the contract.'],
      ['rajan', "It's parked at Attadappa. The police are watching it, so be quick."],
    ],
    steps: [
      { type: 'steal', vehicle: 'minitruck', paint: '#e8e2d0', at: 'Attadappa', heat: 2, text: "Take <b>Rajan's pickup</b> at Attadappa." },
      { type: 'lose', heat: 2, text: 'Lose the <b>police</b>.' },
      { type: 'deliver', to: 'giver', maxDamage: 0.7, text: 'Bring the pickup to <b>Rajan</b> at Kappad.' },
    ],
    outro: [['rajan', 'Papers are here, sand is here. Biju will be angry. Good.']],
    reward: { cash: 11000, xp: 2000 },
  },
  {
    id: 'kl_lorry_war', giver: 'rajan', title: 'Lorry War', requires: ['kl_sand_run'], chapter: 2,
    intro: [
      ['rajan', "Biju sent a lorry to block my yard. Now it's driving back toward Thavakkara, loaded with my cement."],
      ['rajan', "Stop it. Nobody hurt, but that lorry doesn't reach Thavakkara."],
    ],
    steps: [
      { type: 'ram', vehicle: 'lorry', paint: '#ffffff', from: 'Attadappa', route: ['Attadappa', 'Melechovva', 'Thavakkara'], hits: 5, speed: 18, text: "Ram <b>Biju's lorry</b> until it stops." },
    ],
    outro: [['rajan', 'Cement all over the road, driver half asleep, not a scratch on him. Perfect.']],
    reward: { cash: 12000, xp: 2200 },
  },
  {
    id: 'kl_kakkanad_night', giver: 'leena', title: 'Chirakkal Nights', requires: ['kl_lorry_war'], chapter: 2,
    intro: [
      ['leena', "Biju has a racer now. 'Tiger' Shibu again, in a new car, with Biju's money behind him."],
      ['leena', 'Chirakkal to Pappinisseri. Beat him, and Biju loses face in front of everyone.'],
    ],
    steps: [
      { type: 'goto', to: 'Chirakkal', inVehicle: true, text: 'Meet <b>Shibu</b> at Chirakkal.' },
      { type: 'race', rival: 'shibu', car: 'toyota_supra_mk4', route: ['Chirakkal', 'Puthiyatheru', 'Pappinisseri'], text: 'Beat <b>Shibu</b> to Pappinisseri.' },
    ],
    outro: [['shibu', 'Again? Who taught you to drive like that?'], ['leena', 'Biju is finished on the road. Now finish him properly.']],
    reward: { cash: 14000, xp: 2600 },
  },
  {
    id: 'kl_biju', giver: 'anitha', title: 'Black Money, White Scorpio', requires: ['kl_kakkanad_night'], chapter: 2,
    intro: [
      ['anitha', "Biju is running tonight. A white Scorpio at Chirakkal with every rupee he took from the airport."],
      ['biju', 'Anitha. You should have stayed selling cars.'],
      ['anitha', 'Bring me that Scorpio, driver. After tonight, Chala to Chirakkal is ours.'],
    ],
    steps: [
      { type: 'steal', vehicle: 'scorpio', paint: '#f4f4f2', at: 'Chirakkal', heat: 3, text: "Take <b>Biju's white Scorpio</b> at Chirakkal." },
      { type: 'call', lines: [['biju', 'That is not your car! I know people in the police!']] },
      { type: 'lose', heat: 3, text: 'Lose the <b>police</b>.' },
      { type: 'deliver', to: 'giver', maxDamage: 0.6, text: 'Bring the Scorpio to <b>Anitha</b> in Chala.' },
    ],
    outro: [['anitha', 'Count it later. Tonight we celebrate: Thalassery biryani, on me.'], ['leena', 'Kannur, Chala, Chirakkal. Not bad for one driver.']],
    reward: { cash: 60000, xp: 8000 },
    chapterEnd: 2,
  },
  // ---- chapter 3: who tipped off the police at the Puzhathi gate
  {
    id: 'kl_photo', giver: 'leena', title: 'The Photograph', requires: ['kl_biju'], chapter: 3,
    intro: [
      ['leena', 'Close the door. Sit.'],
      ['leena', 'Mathew is back in uniform. Six weeks of suspension, then one phone call from Thiruvananthapuram.'],
      ['leena', 'And he has this. Look at it.'],
      ['you', 'The Scorpio. Green. The paint is still wet.'],
      ['leena', "In Babu's yard. Six people have ever stood in that yard, driver. I am one. You are one."],
      ['you', 'Somebody knew Sajan at the Puzhathi gate, too.'],
      ['leena', 'Yes. I have not slept since I thought of that.'],
      ['leena', 'Go and talk to them. Firoz. Anitha. Babu. Not with a gun. With your ears.'],
    ],
    steps: [
      { type: 'talk', with: 'firoz', scene: 'photo_firoz', text: 'Talk to <b>Firoz</b> in Azhikode.' },
      { type: 'talk', with: 'anitha', scene: 'photo_anitha', text: 'Show the photograph to <b>Anitha</b> in Chala.' },
      { type: 'talk', with: 'babu', scene: 'photo_babu', text: 'Talk to <b>Babu</b> at his workshop.' },
      { type: 'call', lines: [['you', "Tuesday calls from Thavakkara. The office window. And a boy who hasn't phoned his father in forty days."], ['leena', "Don't say the name on the phone. Please. Not that name."]] },
    ],
    outro: [],
    reward: { cash: 8000, xp: 3000 },
  },
  {
    id: 'kl_forty_days', giver: 'firoz', title: 'Forty Days', requires: ['kl_photo'], chapter: 3,
    intro: [
      ['firoz', 'Unni. Everybody says Bangalore. Nobody has an address in Bangalore.'],
      ['firoz', "I asked in four police stations. No case, no arrest, no boy. You understand? If he isn't on paper, he isn't anywhere."],
      ['firoz', "But one of Mathew's constables buys two dinners every night. And he lives alone."],
      ['you', 'So we follow the dinner.'],
      ['firoz', 'You see? Now you are learning my work.'],
    ],
    steps: [
      { type: 'tail', vehicle: 'bolero', paint: '#e8e8e2', route: ['Adikadalayi', 'Kizhunna'], text: "Follow the <b>constable's car</b>. Stay out of sight." },
      { type: 'call', lines: [['firoz', 'Kizhunna. An ice plant that has made no ice for two years. The boy is in there.'], ['firoz', 'Go to Babu. Go alone. A thing like that a man should be allowed to say himself.']] },
    ],
    outro: [],
    reward: { cash: 10000, xp: 3200 },
  },
  {
    id: 'kl_father', giver: 'babu', title: 'A Father', requires: ['kl_forty_days'], chapter: 3,
    intro: [
      ['babu', 'You know. I heard it in how you shut the car door.'],
      ['you', 'Tell me, Babuetta.'],
      ['babu', "They took Unni with a packet that wasn't his. Mathew sat on that chair, there, and drank my tea."],
      ['babu', "'One phone call now and then, Babu. That's all. And the boy comes home whole.'"],
      ['babu', 'I gave them Sajan at the gate. I gave them the photograph. Every Tuesday I gave them something.'],
      ['babu', 'I never gave them your name. I want you to know that. Now do what you came to do.'],
    ],
    steps: [
      { type: 'choice', who: 'babu', text: 'Decide what happens to <b>Babu</b>.', ask: 'What will you do about Babu?', options: [
        { id: 'forgive', en: 'Keep his secret. He is a father.', set: ['babu', 'forgiven'], trust: { babu: 40, leena: -4 } },
        { id: 'tell', en: 'Leena has to know the truth.', set: ['babu', 'told'], trust: { babu: -6, leena: 18 } },
      ] },
      { type: 'call', lines: [['you', 'Unni first. The rest can wait.']] },
      { type: 'goto', to: 'Kizhunna', stop: true, inVehicle: true, rider: 'unni', text: 'Get <b>Unni</b> out of the ice plant at Kizhunna.' },
      { type: 'call', lines: [['unni', 'Is it... did my father send you?'], ['you', 'Get in. Head down.']] },
      { type: 'lose', heat: 3, text: 'Lose the <b>police</b>.' },
      { type: 'call', lines: [['unni', "I mended their radio. That's how I knew you were coming. They were so scared of you."]] },
      { type: 'goto', to: 'giver', stop: true, inVehicle: true, drop: 'unni', text: 'Take Unni home to <b>Babu</b>.' },
    ],
    outro: (F) => [['babu', 'You got thin.'], ['unni', 'Your tea is still too strong, I can smell it from here.'],
      ...(F.babu === 'told' ? [['you', 'I told Leena. She had to know.'], ['babu', "She is right not to answer my calls. I wouldn't answer them either. You brought him home. I'll not forget it."]]
        : [['you', 'This stays between us three. Leena will hear that the hole is closed. That is all.'], ['babu', 'Whatever you need, whenever. Even if I have to push the car myself.']])],
    reward: { cash: 0, xp: 5000 },
  },
  {
    id: 'kl_crime_branch', giver: 'nandini', title: 'Crime Branch', requires: ['kl_father'], chapter: 3,
    intro: [
      ['nandini', "Sit down. If I wanted to arrest you, I'd have sent a jeep, not a message."],
      ['nandini', 'Nandini Varma, Crime Branch. You drive very well. I have watched you on eleven different cameras.'],
      ['you', 'Then you know I was only passing.'],
    ],
    steps: [
      { type: 'talk', with: 'nandini', scene: 'nandini_deal', text: 'Hear what <b>DySP Nandini Varma</b> wants.' },
      { type: 'call', lines: [['nandini', 'Four shops, four books. Mathew writes everything down; careful men do. His people will move them tonight.'], ['nandini', 'Get them first. Then we will both have a very bad memory about a green Scorpio.']] },
      { type: 'collect', points: ['Puthiyatheru', 'Chirakkal', 'Talap', 'Caltex'], time: 660, text: "Collect Mathew's four <b>account books</b> before his men do." },
      { type: 'goto', to: 'giver', stop: true, text: 'Bring the books to <b>Nandini Varma</b>.' },
    ],
    outro: [['nandini', 'Three years of handwriting. Look, he even wrote down the tea.'], ['you', 'Is it enough?'], ['nandini', 'For me, yes. For a judge, I need somebody who saw him write it.']],
    reward: { cash: 12000, xp: 4200 },
  },
  {
    id: 'kl_tiger_word', giver: 'shibu', title: "The Tiger's Word", requires: ['kl_crime_branch'], chapter: 3,
    intro: [
      ['shibu', "Don't laugh. The Tiger has a proposal."],
      ['shibu', "Mathew paid the loan on my car. And he told me what to say about the Kayal job. The Tiger's mouth, somebody else's words."],
      ['you', 'Why tell me?'],
      ['shibu', 'Because you are the only one who ever beat me without cheating. One more race. If I lose, I drive for you the night you need it.'],
      ['you', 'And if you win?'],
      ['shibu', 'Then you tell everybody. With a mic.'],
    ],
    steps: [
      { type: 'goto', to: 'Caltex', inVehicle: true, text: 'Meet <b>Shibu</b> at Caltex junction.' },
      { type: 'race', rival: 'shibu', car: 'nissan_gtr_r35', route: ['Caltex', 'Talap', 'Puthiyatheru', 'Pappinisseri'], text: 'Beat <b>Shibu</b> to Pappinisseri.' },
    ],
    outro: [['shibu', 'Talap. You brake after the second pole. AFTER. I have been thinking about it for two months.'], ['shibu', 'The Tiger gives his word. Call, and I come. Even if my mother has hidden the keys.']],
    reward: { cash: 15000, xp: 4600 },
  },
  {
    id: 'kl_convoy', giver: 'rajan', title: 'Under the Sand', requires: ['kl_tiger_word'], chapter: 3,
    intro: [
      ['rajan', "There is a man in my shed at Pallipram. Mathew's own bookkeeper. Shaking like an old silencer."],
      ['rajan', 'He will speak to the lady officer. If he gets there. Every jeep between there and the Puzhathi gate has his face.'],
      ['rajan', 'So he goes under a tarpaulin, under the sand, in my lorry. I drive. First time at night in a year.'],
      ['you', 'Your knee, Rajetta?'],
      ['rajan', 'It was never the knee. Stay close, so I can follow your lights.'],
    ],
    steps: [
      { type: 'escort', vehicle: 'lorry', paint: '#c8b48a', label: 'LORRY', route: ['Pallipram', 'Puzhathi'], maxDist: 115, speed: 15, text: "Escort <b>Rajan's lorry</b> to the Puzhathi gate." },
      { type: 'lose', heat: 3, text: 'The witness is through. Now lose the <b>police</b>.' },
    ],
    outro: [['rajan', "He's through. Sand in his ears, but he's through. Lakshmi would have been proud."]],
    reward: { cash: 18000, xp: 5000 },
  },
  {
    id: 'kl_theyyam', giver: 'leena', title: 'The Night of the Theyyam', requires: ['kl_convoy'], chapter: 3,
    intro: [
      ['leena', 'Tonight is the theyyam at Chirakkal. Five thousand people, drums till morning, every policeman in the district on the road.'],
      ['leena', 'And Mathew is leaving. All he has left is in his Thar, behind the kavu. He thinks nobody looks at a jeep when a god is dancing.'],
      ['leena', 'Nandini Varma is waiting at Puthiyatheru with a warrant. She needs the Thar, and what is in it.'],
      ['leena', "Or you bring it to me. It's two crores, driver. Nobody would ever have to stand in a queue again."],
      ['you', 'What do you want me to do?'],
      ['leena', "For once, I don't know. You're the one with the wheel."],
    ],
    steps: [
      { type: 'steal', vehicle: 'thar', paint: '#1a1a1a', at: 'Chirakkal', heat: 3, text: "Take <b>Mathew's Thar</b> from behind the kavu at Chirakkal." },
      { type: 'call', lines: [['sajan', 'My father dances Gulikan at three. I am going to stand in the front this time.'], ['mathew', 'Driver. You should have taken my advice. I give very good advice.'], ['shibu', 'Tiger to driver! I have three jeeps behind me and I am singing! Go!']] },
      { type: 'call', when: (F) => F.babu !== 'told', lines: [['babu', 'Left at the temple pond, the gate is open. I took the lock off an hour ago. Go, my child.']] },
      { type: 'lose', heat: 3, text: 'Lose the <b>police</b>.' },
      { type: 'choice', who: 'leena', text: 'Decide where the money goes.', ask: 'Two crores, and a warrant waiting. Where do you take the Thar?', options: [
        { id: 'law', en: 'To Nandini Varma. It ends tonight.', set: ['end', 'law'], trust: { nandini: 40, leena: 6, babu: 6 } },
        { id: 'money', en: 'To Leena. We have earned it.', set: ['end', 'money'], trust: { leena: 22, nandini: -45, firoz: 6 } },
      ] },
      { type: 'deliver', to: { who: 'nandini' }, when: (F) => F.end === 'law', maxDamage: 0.7, text: 'Bring the Thar to <b>Nandini Varma</b> at Puthiyatheru.' },
      { type: 'deliver', to: 'giver', when: (F) => F.end !== 'law', maxDamage: 0.7, text: 'Bring the Thar to <b>Leena</b> in Talap.' },
    ],
    outro: (F) => (F.end === 'law'
      ? [['nandini', 'SI Mathew was arrested at four in the morning, in front of five thousand people and one god.'], ['nandini', "I never saw you. If I do see you again, I'll be very disappointed. Eat something. Go home."]]
      : [['leena', 'Two crores. I counted it twice. I thought I would feel something.'], ['you', 'And Mathew?!'], ['leena', 'Nandini has the books and the man who wrote them. She got him without the money. She knows who has it.'], ['leena', 'Then Kannur is ours, driver. All of it. Sleep with one eye open.']]),
    after: (F) => (F.end === 'law' ? [['leena', 'Two crores, and you gave it to the police.'], ['you', 'Are you angry?'], ['leena', "No. My father would have liked you. That's all I'll say about it."]] : []),
    reward: (F) => (F.end === 'law' ? { cash: 25000, xp: 15000 } : { cash: 200000, xp: 9000 }),
    chapterEnd: 3, finale: true,
  },
];

// switch the story to Kerala: the cast's spots come from the map's place list ({ x: -E, z: N })
/** Where the story's people are: up in Peravoor and Manathana, or down in the city. -> who that moved */
export function inTheHills(on) { const L = []; for (const [id, c] of Object.entries(KL_CAST)) if (c.up) { const to = on ? c.up : c.city; if (c.spot !== to) L.push(id); c.spot = to; c.role = on ? c.hillRole : c.cityRole; } return L; }
export function useKeralaStory(places, home = { x: 0, z: 0 }) {
  // (a name used more than once: the one nearest the story's home town)
  const at = (name) => { const p = (places || []).filter((q) => q[1] === name).sort((a, b) => Math.hypot(-a[3] - home.x, a[4] - home.z) - Math.hypot(-b[3] - home.x, b[4] - home.z))[0]; return p ? { x: -p[3], z: p[4] } : null; };
  for (const c of Object.values(KL_CAST)) if (c.place) { c.city = c.spot = at(c.place) || { x: home.x, z: home.z }; c.cityRole = c.role; if (c.hill) c.up = at(c.hill) || c.city; }
  CAST = KL_CAST; STORY = KL_STORY; STORY_CHAPTERS = KL_CHAPTERS; money.rupees = true;
  return at;
}
