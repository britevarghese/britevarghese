// Vehicle catalog: original NIGHTSHIFT cars plus licensed real cars — handling parameters, prices,
// tiers, unlock rules (driver level or career mission) and upgrade effects.
import { CALIBRATION } from './RealCarCalibration.js';
// How each kind of vehicle sits on its springs, as measured on real ones: hz, the body's own bounces a second (a family car
// 1.2-1.4, a sports car 1.5-1.9, a track car 2 and more); zeta, how much of what would stop it dead the dampers give; lean
// and dive, degrees for each g of cornering and braking; bump and droop, the wheels' travel up and down, m
const RIDE = {
  saloon: { hz: 1.3, zeta: 0.32, lean: 5.2, dive: 3.4, bump: 0.085, droop: 0.12 }, hatch: { hz: 1.42, zeta: 0.32, lean: 5.4, dive: 3.6, bump: 0.08, droop: 0.115 },
  mpv: { hz: 1.28, zeta: 0.3, lean: 6, dive: 3.8, bump: 0.09, droop: 0.12 }, crossover: { hz: 1.36, zeta: 0.32, lean: 5.8, dive: 3.6, bump: 0.095, droop: 0.13 },
  suv: { hz: 1.28, zeta: 0.29, lean: 6.8, dive: 4.2, bump: 0.11, droop: 0.15 }, jeep: { hz: 1.42, zeta: 0.27, lean: 7, dive: 4.2, bump: 0.12, droop: 0.16 },
  van: { hz: 1.45, zeta: 0.28, lean: 6.2, dive: 3.6, bump: 0.1, droop: 0.13 }, pickup: { hz: 1.75, zeta: 0.25, lean: 5, dive: 2.8, bump: 0.09, droop: 0.12 },
  lorry: { hz: 1.7, zeta: 0.24, lean: 5.6, dive: 2, bump: 0.11, droop: 0.13 }, bus: { hz: 1.28, zeta: 0.26, lean: 6, dive: 1.8, bump: 0.11, droop: 0.13 },
  auto: { hz: 1.7, zeta: 0.24, lean: 7, dive: 4, bump: 0.08, droop: 0.11 }, bike: { hz: 1.75, zeta: 0.34, lean: 0, dive: 3.2, bump: 0.1, droop: 0.1 },
};
const ride = (p, k) => { p.ride = { of: p.suspensionStrength, ...(typeof k === 'string' ? RIDE[k] : k) }; return p; };
export const CARS = {
  kestrel: {
    id: 'kestrel', name: 'Kestrel RS', class: 'SPORTS', price: 0, carType: 'sports',
    blurb: 'Balanced front-engine coupe. High grip, eager turn-in.',
    params: { mass: 1420, enginePower: 290, maxSpeed: 77, grip: 1.26, driftGrip: 0.42, steeringAngle: 0.58, brakingForce: 17000, wheelBase: 2.62, trackWidth: 1.6, cgHeight: 0.46, frontWeight: 0.52, drive: 'RWD', gears: [3.3, 2.25, 1.68, 1.32, 1.06, 0.87], finalDrive: 3.7, redline: 7800, downforce: 1.5, suspensionStrength: 2.2, suspensionDamping: 0.5, length: 4.45, width: 1.9, wheelRadius: 0.34 },
  },
  hikari: {
    id: 'hikari', name: 'Hikari R4', class: 'TUNER', price: 18000, carType: 'tuner',
    blurb: 'Light turbo four. Loves to drift, responds best to upgrades.',
    params: { mass: 1240, enginePower: 245, maxSpeed: 73, grip: 1.24, driftGrip: 0.4, steeringAngle: 0.56, brakingForce: 15500, wheelBase: 2.53, trackWidth: 1.52, cgHeight: 0.47, frontWeight: 0.55, drive: 'RWD', gears: [3.5, 2.4, 1.8, 1.4, 1.12, 0.92], finalDrive: 4.1, redline: 8400, downforce: 1.3, suspensionStrength: 2.3, suspensionDamping: 0.5, length: 4.3, width: 1.8, wheelRadius: 0.33, driftAssist: 1.15 },
    upgradeBonus: 1.35,
  },
  brawler: {
    id: 'brawler', name: 'Brawler 71', class: 'MUSCLE', price: 32000, carType: 'muscle',
    blurb: 'Big V8 torque, lazy cornering. Power-slides on demand.',
    params: { mass: 1680, enginePower: 420, maxSpeed: 79, grip: 1.16, driftGrip: 0.36, steeringAngle: 0.52, brakingForce: 16000, wheelBase: 2.8, trackWidth: 1.62, cgHeight: 0.52, frontWeight: 0.56, drive: 'RWD', gears: [2.9, 1.95, 1.45, 1.12, 0.9], finalDrive: 3.4, redline: 6600, downforce: 1.0, suspensionStrength: 1.8, suspensionDamping: 0.42, length: 4.8, width: 1.96, wheelRadius: 0.36, powerOversteer: 1.35 },
  },
  stratos: {
    id: 'stratos', name: 'Stratos V12', class: 'EXOTIC', price: 95000, carType: 'exotic',
    blurb: 'Mid-engine all-wheel-drive missile. Precise and brutally fast.',
    params: { mass: 1500, enginePower: 450, maxSpeed: 90, grip: 1.4, driftGrip: 0.46, steeringAngle: 0.55, brakingForce: 21000, wheelBase: 2.73, trackWidth: 1.7, cgHeight: 0.42, frontWeight: 0.44, drive: 'AWD', gears: [3.1, 2.2, 1.7, 1.36, 1.12, 0.95, 0.8], finalDrive: 3.6, redline: 8800, downforce: 2.2, suspensionStrength: 2.5, suspensionDamping: 0.55, length: 4.6, width: 2.02, wheelRadius: 0.35 },
  },
};
// NIGHTSHIFT originals: no unlock needed beyond their level/price
ride(CARS.kestrel.params, { hz: 1.6, zeta: 0.38, lean: 3.6, dive: 2.6 }); ride(CARS.hikari.params, { hz: 1.62, zeta: 0.38, lean: 3.7, dive: 2.7 }).engine = 'turbo';
ride(CARS.brawler.params, { hz: 1.3, zeta: 0.3, lean: 5.4, dive: 3.8 }).engine = 'bigtwin'; ride(CARS.stratos.params, { hz: 1.85, zeta: 0.42, lean: 2.3, dive: 1.9, bump: 0.07, droop: 0.1 }).engine = 'revs';
CARS.kestrel.unlock = { level: 1 }; CARS.kestrel.tier = 'D';
CARS.hikari.unlock = { level: 1 }; CARS.hikari.tier = 'D';
CARS.brawler.unlock = { level: 5 }; CARS.brawler.tier = 'C';
CARS.stratos.unlock = { level: 16 }; CARS.stratos.tier = 'A';

// ------------------------------------------------------------------ licensed real cars
// Real-world figures (approximate, public data): power kW, kerb mass kg, drivetrain, 0-100 km/h s,
// top speed km/h, dimensions m. Physics params are derived from them (see realParams) and then
// calibrated with tools/dev/physics-metrics.mjs so t100 lands near the real figure.
// src: CC-BY 4.0 source model on Sketchfab (downloaded/converted by tools/import-cars.mjs; attribution is
// shown in the garage and in public/assets/models/cars/CREDITS.md). standIn: original model shown,
// scaled to the real dimensions, until the real model has been imported.
// Car names and badges are trademarks of their manufacturers; this is a non-commercial fan project.
const REAL = [
  { id: 'bmw_m3_e30', brand: 'BMW', model: 'M3 (E30)', year: 1986, tier: 'D', carType: 'tuner', unlock: { level: 1 }, price: 0,
    spec: { trans: 'manual', kw: 147, kg: 1200, drive: 'RWD', t100: 6.7, vmax: 235, len: 4.345, wid: 1.68, hgt: 1.37, wb: 2.565, track: 1.42, wr: 0.31, fw: 0.51, redline: 7250, gears: [3.72, 2.40, 1.77, 1.26, 1.00], fd: 3.25, grip: 1.12, era: 1986 },
    blurb: 'The touring-car legend. Light, nimble, and it rewards a smooth right foot.',
    src: { uid: 'ac3c7013434e403e8faff87948caf422', title: '[FREE] BMW M3 E30', author: 'TinoD2' }, standIn: 'sa_sedan' },
  { id: 'subaru_wrx_sti_gc8', brand: 'Subaru', model: 'Impreza WRX STi (GC8)', year: 1999, tier: 'D', carType: 'tuner', unlock: { level: 3 }, price: 29000,
    spec: { trans: 'manual', kw: 206, kg: 1260, drive: 'AWD', t100: 5.0, vmax: 240, len: 4.35, wid: 1.69, hgt: 1.405, wb: 2.52, track: 1.46, wr: 0.31, fw: 0.6, redline: 8000, gears: [3.08, 2.05, 1.47, 1.09, 0.86], fd: 3.9, grip: 1.18, era: 1999 },
    blurb: 'Turbo boxer, symmetrical AWD, rally DNA. Launches like nothing else in its class.',
    src: { uid: '457f01e7e8d14b088e3f092c1be9e75c', title: 'Subaru Impreza WRX STi Version VI (GC8)', author: 'Car2022' }, standIn: 'sa_sedan' },
  { id: 'mazda_rx7_fd', brand: 'Mazda', model: 'RX-7 (FD)', year: 1992, tier: 'D', carType: 'tuner', unlock: { level: 4 }, price: 33000,
    spec: { trans: 'manual', kw: 188, kg: 1260, drive: 'RWD', t100: 5.3, vmax: 250, len: 4.285, wid: 1.76, hgt: 1.23, wb: 2.425, track: 1.46, wr: 0.32, fw: 0.5, redline: 8000, gears: [3.48, 2.02, 1.39, 1.00, 0.72], fd: 4.1, grip: 1.18, era: 1992 },
    blurb: 'Twin-rotor twin-turbo. Perfect balance, screaming redline, born to drift.',
    src: { uid: 'd35ff630df614771b82e7b2f59035b1e', title: 'Mazda RX-7 FD', author: 'Lexyc16' }, standIn: 'hikari', driftAssist: 1.1 },
  { id: 'porsche_930_turbo', brand: 'Porsche', model: '911 Turbo (930)', year: 1975, tier: 'C', carType: 'sports', unlock: { mission: 'widowmaker' }, price: 45000,
    spec: { trans: 'manual', kw: 191, kg: 1140, drive: 'RWD', t100: 5.5, vmax: 250, len: 4.29, wid: 1.775, hgt: 1.32, wb: 2.27, track: 1.43, wr: 0.32, fw: 0.39, redline: 6800, gears: [2.25, 1.30, 0.89, 0.63], fd: 4.22, grip: 1.12, era: 1975 },
    blurb: 'The original Widowmaker. Rear engine, big turbo lag, lift off mid-corner at your peril.',
    src: { uid: '8568d9d14a994b9cae59499f0dbed21e', title: 'FREE 1975 Porsche 911 (930) Turbo', author: 'lionsharp' }, standIn: 'sa_fastback', powerOversteer: 1.3 },
  { id: 'nissan_skyline_r34', brand: 'Nissan', model: 'Skyline GT-R (R34)', year: 1999, tier: 'C', carType: 'tuner', unlock: { level: 6 }, price: 48000,
    spec: { trans: 'manual', kw: 243, kg: 1560, drive: 'AWD', t100: 4.9, vmax: 250, len: 4.6, wid: 1.785, hgt: 1.36, wb: 2.665, track: 1.48, wr: 0.33, fw: 0.57, redline: 8000, gears: [3.83, 2.36, 1.69, 1.31, 1.00, 0.79], fd: 3.55, grip: 1.22, era: 1999 },
    blurb: 'Godzilla, second generation. ATTESA AWD and an RB26 that loves boost.',
    src: { uid: 'ff8fb2251dfa4bb9979e7022c5a6666c', title: 'Nissan Skyline R34 GT-R', author: 'Lexyc16' }, standIn: 'sa_sedan' },
  { id: 'toyota_supra_mk4', brand: 'Toyota', model: 'Supra Turbo (A80)', year: 1994, tier: 'C', carType: 'tuner', unlock: { level: 7 }, price: 52000,
    spec: { trans: 'manual', kw: 240, kg: 1570, drive: 'RWD', t100: 4.9, vmax: 285, len: 4.515, wid: 1.81, hgt: 1.275, wb: 2.55, track: 1.52, wr: 0.33, fw: 0.53, redline: 6800, gears: [3.83, 2.36, 1.69, 1.31, 1.00, 0.79], fd: 3.27, grip: 1.2, era: 1994 },
    blurb: 'Iron-block 2JZ inline-six. Long legs, huge top end, tuner royalty.',
    src: { uid: 'eb9bb1eb41db431cb078088ae1ce45f8', title: 'Toyota Supra MK IV (1994)', author: 'TinoD2' }, standIn: 'kestrel', powerOversteer: 1.1 },
  { id: 'honda_nsx_na1', brand: 'Honda', model: 'NSX (NA1)', year: 1990, tier: 'C', carType: 'sports', unlock: { level: 9 }, price: 58000,
    spec: { trans: 'manual', kw: 201, kg: 1370, drive: 'RWD', t100: 5.7, vmax: 270, len: 4.405, wid: 1.81, hgt: 1.17, wb: 2.53, track: 1.51, wr: 0.32, fw: 0.42, redline: 8000, gears: [3.07, 1.77, 1.23, 0.97, 0.77], fd: 4.06, grip: 1.22, era: 1990 },
    blurb: 'Mid-engine precision tuned by a champion. Telepathic steering, VTEC howl.',
    src: { uid: '1cc15628a00a4739a6b6c01128927c8d', title: 'Honda NSX 1990', author: 'Lexyc16' }, standIn: 'sa_wedge' },
  { id: 'bmw_m4_f82', brand: 'BMW', model: 'M4 Coupé (F82)', year: 2014, tier: 'B', carType: 'sports', unlock: { level: 11 }, price: 78000,
    spec: { trans: 'dct', kw: 317, kg: 1570, drive: 'RWD', t100: 4.1, vmax: 280, len: 4.671, wid: 1.87, hgt: 1.383, wb: 2.812, track: 1.6, wr: 0.34, fw: 0.52, redline: 7600, gears: [4.81, 2.59, 1.70, 1.28, 1.00, 0.84, 0.67], fd: 3.46, grip: 1.25, era: 2014 },
    blurb: 'Twin-turbo straight-six with a wicked sense of humour. Torque on tap everywhere.',
    src: { uid: '25d00f20b8cf4828bd934acb31e0aae4', title: 'BMW M4 F82 Razor 2014', author: 'heynic (www.vecarz.com)' }, standIn: 'sa_sedan', powerOversteer: 1.15 },
  { id: 'nissan_gtr_r35', brand: 'Nissan', model: 'GT-R (R35)', year: 2017, tier: 'B', carType: 'sports', unlock: { level: 13 }, price: 98000,
    spec: { trans: 'dct', kw: 419, kg: 1750, drive: 'AWD', t100: 2.9, vmax: 315, len: 4.71, wid: 1.895, hgt: 1.37, wb: 2.78, track: 1.6, wr: 0.35, fw: 0.54, redline: 7100, gears: [4.06, 2.30, 1.59, 1.25, 1.00, 0.80], fd: 3.7, grip: 1.32, era: 2017 },
    blurb: 'Hand-built V6, launch control, AWD brutality. Physics-defying pace for its weight.',
    src: { uid: '7b142ea3376e4811a326256c59bbc7a2', title: 'Nissan Skyline GTR r35', author: 'BlackSnow02' }, standIn: 'kestrel' },
  { id: 'chevrolet_corvette_c8', brand: 'Chevrolet', model: 'Corvette Stingray (C8)', year: 2020, tier: 'B', carType: 'muscle', unlock: { level: 14 }, price: 105000,
    spec: { trans: 'dct', kw: 369, kg: 1530, drive: 'RWD', t100: 3.0, vmax: 312, len: 4.63, wid: 1.93, hgt: 1.235, wb: 2.72, track: 1.64, wr: 0.35, fw: 0.4, redline: 6500, gears: [2.91, 1.76, 1.22, 0.97, 0.81, 0.64, 0.49], fd: 5.17, grip: 1.33, era: 2020 },
    blurb: 'America went mid-engine. Small-block V8 thunder with supercar balance.',
    src: { uid: '790c40ccff6843eab0b7b4bd18421ff8', title: '2019 Chevrolet Corvette C8 Stingray', author: 'Haris3D' }, standIn: 'sa_wedge' },
  { id: 'porsche_911_gt3', brand: 'Porsche', model: '911 GT3', year: 2018, tier: 'B', carType: 'exotic', unlock: { mission: 'track_weapon' }, price: 125000,
    spec: { trans: 'dct', kw: 368, kg: 1430, drive: 'RWD', t100: 3.4, vmax: 318, len: 4.56, wid: 1.85, hgt: 1.27, wb: 2.46, track: 1.56, wr: 0.34, fw: 0.39, redline: 9000, gears: [3.75, 2.38, 1.72, 1.34, 1.11, 0.96, 0.84], fd: 3.97, grip: 1.38, era: 2018 },
    blurb: '9,000 rpm flat-six, rear-wheel steer, zero compromise. A race car with plates.',
    src: { uid: '78d5c47ab2554c2592b7e499179a0792', title: 'Porsche 911 GT3', author: 'ChevroletSS' }, standIn: 'sa_fastback' },
  { id: 'audi_r8_v10', brand: 'Audi', model: 'R8 V10 performance quattro', year: 2021, tier: 'A', carType: 'exotic', unlock: { level: 18 }, price: 175000,
    spec: { trans: 'dct', kw: 456, kg: 1595, drive: 'AWD', t100: 3.1, vmax: 331, len: 4.43, wid: 1.94, hgt: 1.24, wb: 2.65, track: 1.64, wr: 0.35, fw: 0.42, redline: 8700, gears: [3.13, 2.59, 1.96, 1.54, 1.21, 0.97, 0.75], fd: 4.0, grip: 1.36, era: 2021 },
    blurb: 'Naturally aspirated V10 and quattro grip. Everyday supercar, nightly weapon.',
    src: { uid: '8dd1c237238244d1a2a49d764d321b87', title: '2021 Audi R8 V10 Performance Quattro (Type 4S)', author: 'supercarmodels' }, standIn: 'sa_wedge' },
  { id: 'ferrari_f40', brand: 'Ferrari', model: 'F40', year: 1987, tier: 'A', carType: 'exotic', unlock: { mission: 'legend_of_the_night' }, price: 260000,
    spec: { trans: 'manual', kw: 352, kg: 1100, drive: 'RWD', t100: 4.1, vmax: 324, len: 4.36, wid: 1.97, hgt: 1.12, wb: 2.45, track: 1.6, wr: 0.34, fw: 0.42, redline: 7750, gears: [2.77, 1.94, 1.45, 1.13, 0.84], fd: 3.54, grip: 1.26, era: 1987 },
    blurb: 'Twin turbos, no driver aids, no mercy. The last car signed off by the founder.',
    src: { uid: '52a66c41cfcd4f999fb1b1c49bf24d70', title: 'Ferrari f40', author: 'BlackSnow02' }, standIn: 'sa_wedge', powerOversteer: 1.25 },
  { id: 'mclaren_senna', brand: 'McLaren', model: 'Senna', year: 2018, tier: 'A', carType: 'exotic', unlock: { level: 22 }, price: 320000,
    spec: { trans: 'dct', kw: 588, kg: 1300, drive: 'RWD', t100: 2.8, vmax: 340, len: 4.744, wid: 1.958, hgt: 1.229, wb: 2.67, track: 1.66, wr: 0.35, fw: 0.42, redline: 8250, gears: [3.98, 2.61, 1.91, 1.48, 1.18, 0.95, 0.77], fd: 3.31, grip: 1.45, era: 2018, downforce: 3.2 },
    blurb: 'Downforce first, comfort never. The most extreme road car McLaren ever built.',
    src: { uid: 'ea3e43a6eb004853a87fe9c58422eb96', title: 'McLaren Senna Free', author: 'BlackSnow02' }, standIn: 'sa_wedge', import: { doorStyle: 'butterfly' } },
  { id: 'lamborghini_centenario', brand: 'Lamborghini', model: 'Centenario LP 770-4', year: 2016, tier: 'S', carType: 'exotic', unlock: { level: 26 }, price: 450000,
    spec: { trans: 'isr', kw: 566, kg: 1520, drive: 'AWD', t100: 2.8, vmax: 350, len: 4.924, wid: 2.062, hgt: 1.143, wb: 2.7, track: 1.72, wr: 0.36, fw: 0.43, redline: 8500, gears: [3.91, 2.44, 1.81, 1.46, 1.19, 0.97, 0.84], fd: 2.87, grip: 1.4, era: 2016, downforce: 2.6 },
    blurb: 'A centenary tribute with a 770 PS V12. Forty were made. You have one.',
    src: { uid: 'd679af35b5694301a185c7454a700c73', title: 'Lamborghini Centenario LP-770 Interior SDC', author: 'Lambo_SC04' }, standIn: 'sa_wedge', import: { doorStyle: 'scissor' } },
  { id: 'lamborghini_huracan_tt', brand: 'Lamborghini', model: 'Huracán Twin Turbo', year: 2019, tier: 'S', carType: 'exotic', unlock: { mission: 'apex_predator' }, price: 0,
    spec: { trans: 'dct', kw: 735, kg: 1480, drive: 'AWD', t100: 2.5, vmax: 360, len: 4.459, wid: 1.924, hgt: 1.165, wb: 2.62, track: 1.67, wr: 0.36, fw: 0.43, redline: 8500, gears: [3.13, 2.59, 1.96, 1.54, 1.21, 1.00, 0.77], fd: 3.8, grip: 1.4, era: 2019, downforce: 2.4 },
    blurb: 'Twin-turbo V10 built for the street-racing scene. The final prize of the night.',
    src: { uid: '1d3809ea5a6749d9864ec4c32511d716', title: 'Lamborghini Huracan Twin Turbo [LOST]', author: 'BlackSnow02' }, standIn: 'sa_wedge', import: { doorStyle: 'butterfly' } },
];

// gearbox behaviour: shift duration and how much drive survives the shift
const SHIFT = { manual: { shiftTime: 0.3, shiftFill: 0.12 }, dct: { shiftTime: 0.08, shiftFill: 0.75 }, isr: { shiftTime: 0.15, shiftFill: 0.4 } };
// warm idle speeds (rpm): a lazy big V8, a lumpy rotary, high-idling race-bred engines
const IDLE = {
  bmw_m3_e30: 900, subaru_wrx_sti_gc8: 800, mazda_rx7_fd: 800, porsche_930_turbo: 950, nissan_skyline_r34: 900, toyota_supra_mk4: 700,
  honda_nsx_na1: 800, bmw_m4_f82: 700, nissan_gtr_r35: 750, chevrolet_corvette_c8: 600, porsche_911_gt3: 900, audi_r8_v10: 1000,
  ferrari_f40: 1000, mclaren_senna: 1000, lamborghini_centenario: 1000, lamborghini_huracan_tt: 1000,
  harley_iron_883: 1000, kawasaki_zx6r: 1300, yamaha_r1: 1300, bmw_s1000rr: 1350, suzuki_hayabusa: 1100, ducati_panigale_v4r: 1300, kawasaki_ninja_h2: 1300,
};
// what kind of engine: how its pull comes (VehiclePhysics' PULL)
const ENGINE = {
  bmw_m3_e30: 'revs', subaru_wrx_sti_gc8: 'turbo', mazda_rx7_fd: 'turbo', porsche_930_turbo: 'turbo', nissan_skyline_r34: 'turbo', toyota_supra_mk4: 'turbo', honda_nsx_na1: 'revs', bmw_m4_f82: 'turbo', nissan_gtr_r35: 'turbo',
  chevrolet_corvette_c8: 'bigtwin', porsche_911_gt3: 'revs', audi_r8_v10: 'revs', ferrari_f40: 'turbo', mclaren_senna: 'turbo', lamborghini_centenario: 'revs', lamborghini_huracan_tt: 'turbo',
};
// Real-world spec -> physics params (kW power, mass, drivetrain, geometry). Grip and brakes scale with
// the tyre/brake technology of the car's era.
export function realParams(r) {
  const s = r.spec;
  const modern = Math.min(1, Math.max(0, (s.era - 1975) / 45));
  return {
    mass: s.kg, enginePower: s.kw, maxSpeed: s.vmax / 3.6,
    grip: s.grip, driftGrip: 0.34 + s.grip * 0.06, steeringAngle: 0.56 - (s.wb - 2.5) * 0.08,
    brakingForce: s.kg * (10.5 + modern * 3.5),
    wheelBase: s.wb, trackWidth: s.track, cgHeight: 0.38 + s.hgt * 0.07, frontWeight: s.fw,
    drive: s.drive, gears: s.gears, finalDrive: s.fd, redline: s.redline,
    downforce: s.downforce ?? (0.9 + modern * 1.1), suspensionStrength: 1.9 + modern * 0.6, suspensionDamping: 0.45 + modern * 0.1,
    length: s.len, width: s.wid, wheelRadius: s.wr, idle: IDLE[r.id] ?? 850,
    // (an old coupe softer than a new one, a supercar flatter and firmer still, a road-going racer firmest)
    ride: (() => { const low = Math.min(1, Math.max(0, (1.33 - s.hgt) / 0.2)), race = (s.downforce ?? 0) > 2.2 ? 1 : 0; return { of: 1.9 + modern * 0.6, hz: 1.38 + modern * 0.2 + low * 0.25 + race * 0.2, zeta: 0.34 + modern * 0.08, lean: 4.6 - modern * 0.9 - low * 1.2 - race * 0.4, dive: 3.2 - modern * 0.6 - low * 0.5, bump: 0.085 - low * 0.02, droop: 0.12 - low * 0.02 }; })(),
    engine: ENGINE[r.id] || 'petrol',
    ...SHIFT[s.trans || 'manual'],
    ...(r.powerOversteer ? { powerOversteer: r.powerOversteer } : {}),
    ...(r.driftAssist ? { driftAssist: r.driftAssist } : {}),
  };
}
// signature factory colours (used by stand-in models; imported models keep their own paint)
// factory body kit (spoiler / hood variant) each real car wears by default
const LOOK = {
  bmw_m3_e30: { spoiler: 1 }, subaru_wrx_sti_gc8: { spoiler: 2, hood: 1 }, mazda_rx7_fd: { spoiler: 1 }, porsche_930_turbo: { spoiler: 1 },
  nissan_skyline_r34: { spoiler: 2 }, toyota_supra_mk4: { spoiler: 2 }, bmw_m4_f82: { spoiler: 1 }, nissan_gtr_r35: { spoiler: 1 },
  chevrolet_corvette_c8: { spoiler: 1 }, porsche_911_gt3: { spoiler: 3 }, ferrari_f40: { spoiler: 3 }, mclaren_senna: { spoiler: 3 },
  lamborghini_centenario: { spoiler: 1 }, lamborghini_huracan_tt: { spoiler: 1 },
};
const FACTORY = {
  bmw_m3_e30: '#e9e9e4', subaru_wrx_sti_gc8: '#1f3a93', mazda_rx7_fd: '#b3121f', porsche_930_turbo: '#c8102e', nissan_skyline_r34: '#1f4fbf',
  toyota_supra_mk4: '#e2621b', honda_nsx_na1: '#c01818', bmw_m4_f82: '#d8a800', nissan_gtr_r35: '#e9eaea', chevrolet_corvette_c8: '#c3141c',
  porsche_911_gt3: '#b7b9bb', audi_r8_v10: '#5f6468', ferrari_f40: '#d40000', mclaren_senna: '#ff7a00', lamborghini_centenario: '#1c1c1e', lamborghini_huracan_tt: '#6bd03a',
};
for (const r of REAL) {
  const params = realParams(r);
  const cal = CALIBRATION[r.id];
  if (cal) { params.enginePower *= cal.power; params.launchG = cal.launchG; params.maxSpeed *= cal.vmax; }
  CARS[r.id] = {
    id: r.id, name: `${r.brand} ${r.model}`, brand: r.brand, model: r.model, year: r.year, class: `${r.tier}-CLASS`, tier: r.tier,
    price: r.price, carType: r.carType, blurb: r.blurb, unlock: r.unlock, real: true, spec: r.spec, import: r.import, standIn: 'sr_' + r.id, look: LOOK[r.id] || {}, factoryColor: FACTORY[r.id],
    source: { site: 'Sketchfab', uid: r.src.uid, title: r.src.title, author: r.src.author, url: `https://sketchfab.com/3d-models/${r.src.uid}`, license: 'CC-BY-4.0' },
    params,
  };
}

// ------------------------------------------------------------------ licensed real motorcycles
// Same idea as the real cars: public figures (kW, wet mass kg, 0-100 s, top km/h, length / wheelbase m,
// tyre radius m) and a CC BY 4.0 Sketchfab model. gears are the gearbox ratios, fd = primary x final
// drive. Bikes ride on the same single-track physics with bike: true (lean instead of body roll,
// wheelies, rider on board, the rider is thrown off in a hard crash). style picks the riding pose.
const REAL_BIKES = [
  { id: 'harley_iron_883', brand: 'Harley-Davidson', model: 'Iron 883', year: 2018, tier: 'D', carType: 'muscle', unlock: { level: 2 }, price: 11000, style: 'cruiser',
    spec: { seat: 0.74, trans: 'manual', kw: 38, kg: 256, t100: 6.4, vmax: 170, len: 2.185, wid: 0.87, hgt: 1.09, wb: 1.515, wr: 0.33, fw: 0.47, redline: 6000, gears: [2.94, 2.0, 1.47, 1.15, 0.94], fd: 3.4, grip: 0.98, era: 2018 },
    blurb: 'Blacked-out Sportster with a 45-degree V-twin. Slow, loud, and cool at every red light.',
    src: { uid: '94c9d48a23a1407190e973001da63e50', title: 'Harley Davidson Iron 883 2018', author: 'EmanuelRestrepoVelez' }, import: { flip: true } },
  { id: 'kawasaki_zx6r', brand: 'Kawasaki', model: 'Ninja ZX-6R', year: 2024, tier: 'D', carType: 'tuner', unlock: { level: 3 }, price: 15000, style: 'sport',
    spec: { seat: 0.83, trans: 'qs', kw: 91, kg: 197, t100: 3.3, vmax: 260, len: 2.025, wid: 0.72, hgt: 1.1, wb: 1.4, wr: 0.31, fw: 0.52, redline: 16000, gears: [2.85, 2.2, 1.85, 1.6, 1.44, 1.33], fd: 5.3, grip: 1.16, era: 2024 },
    blurb: 'A 600 that lives above 12,000 rpm. Light, flickable, and brutal in the right gear.',
    src: { uid: '4af2b6840b8045a5af5e8df8a85f04fa', title: 'Kawasaki ninja ZX-6R', author: 'valvetin' } },
  { id: 'yamaha_r1', brand: 'Yamaha', model: 'YZF-R1', year: 2015, tier: 'C', carType: 'tuner', unlock: { level: 8 }, price: 26000, style: 'sport',
    spec: { seat: 0.855, trans: 'qs', kw: 147, kg: 199, t100: 3.0, vmax: 299, len: 2.055, wid: 0.69, hgt: 1.15, wb: 1.405, wr: 0.315, fw: 0.53, redline: 14000, gears: [2.6, 2.18, 1.84, 1.6, 1.45, 1.35], fd: 4.05, grip: 1.2, era: 2015 },
    blurb: 'Crossplane inline-four from MotoGP: it sounds like a V4 and pulls like a superbike.',
    src: { uid: '7b3343ad0c0f4cbe94238c734e1b731a', title: 'Yamaha R1', author: 'ejsnowy' } },
  { id: 'bmw_s1000rr', brand: 'BMW', model: 'S 1000 RR', year: 2019, tier: 'C', carType: 'sports', unlock: { level: 10 }, price: 30000, style: 'sport',
    spec: { seat: 0.824, trans: 'qs', kw: 152, kg: 197, t100: 3.1, vmax: 303, len: 2.073, wid: 0.85, hgt: 1.15, wb: 1.441, wr: 0.315, fw: 0.53, redline: 14600, gears: [2.65, 2.09, 1.73, 1.5, 1.36, 1.27], fd: 4.3, grip: 1.22, era: 2019 },
    blurb: 'ShiftCam inline-four, electronics for everything, and 300 km/h on the clock.',
    src: { uid: '68a6f534194b44a5acc7ccc67630f0b9', title: 'BMW s1000rr', author: 'Hassan Visuals 3D | HassanVisuals3D' } },
  { id: 'suzuki_hayabusa', brand: 'Suzuki', model: 'Hayabusa (GSX1300R)', year: 2008, tier: 'B', carType: 'sports', unlock: { level: 12 }, price: 34000, style: 'sport',
    spec: { seat: 0.805, trans: 'manual', kw: 145, kg: 260, t100: 2.9, vmax: 299, len: 2.19, wid: 0.735, hgt: 1.165, wb: 1.48, wr: 0.315, fw: 0.5, redline: 11000, gears: [2.62, 1.94, 1.53, 1.29, 1.14, 1.04], fd: 3.72, grip: 1.14, era: 2008 },
    blurb: 'The peregrine falcon. Long, heavy and stable, built for one thing: top speed.',
    src: { uid: '121f40c2c0974fb08823f3bd93c578fe', title: 'Suzuki Hayabusa', author: 'JUSTGAME' } },
  { id: 'ducati_panigale_v4r', brand: 'Ducati', model: 'Panigale V4 R', year: 2019, tier: 'A', carType: 'exotic', unlock: { level: 17 }, price: 58000, style: 'sport',
    spec: { seat: 0.83, trans: 'qs', kw: 162, kg: 193, t100: 2.9, vmax: 299, len: 2.11, wid: 0.81, hgt: 1.1, wb: 1.471, wr: 0.315, fw: 0.54, redline: 16000, gears: [2.71, 2.2, 1.89, 1.65, 1.47, 1.35], fd: 4.68, grip: 1.26, era: 2019 },
    blurb: 'Homologation special with a 16,000 rpm Desmosedici Stradale V4 and winglets.',
    src: { uid: '3f1067a86c4c4c3bbfddf61ec0232446', title: 'DucatiV4R', author: 'IrfanMuaz' } },
  { id: 'kawasaki_ninja_h2', brand: 'Kawasaki', model: 'Ninja H2', year: 2015, tier: 'A', carType: 'exotic', unlock: { level: 20 }, price: 72000, style: 'sport',
    spec: { seat: 0.825, trans: 'qs', kw: 152, kg: 238, t100: 2.8, vmax: 300, len: 2.085, wid: 0.77, hgt: 1.125, wb: 1.455, wr: 0.315, fw: 0.5, redline: 14000, gears: [3.07, 2.2, 1.8, 1.55, 1.39, 1.24], fd: 4.4, grip: 1.2, era: 2015 },
    blurb: 'A supercharged inline-four from the company that builds jet engines. Hold on tight.',
    src: { uid: '0ed1b0cc65de4225a7eac76f02d6bc30', title: 'Kawasaki ninja h2 2020', author: 'DR1KING100K' } },
];
// quickshifter: almost no drive interruption on upshifts
SHIFT.qs = { shiftTime: 0.05, shiftFill: 0.85 };
const RIDER_KG = 80;
// Real-world spec -> single-track physics params for a bike with its rider aboard.
export function bikeParams(r) {
  const s = r.spec;
  const kg = s.kg + RIDER_KG;
  return {
    bike: true, mass: kg, enginePower: s.kw, maxSpeed: s.vmax / 3.6,
    grip: s.grip, driftGrip: 0.55, steeringAngle: 0.5, driftAssist: 0.55, maxDrift: 0.34,
    // cruisers scrape their pegs at ~32 degrees, scooters their stands at ~34, a commuter is let over to ~39, sports bikes reach ~48
    maxLean: r.id === 'scooter' || r.id === 'scooty' ? 0.59 : r.style === 'cruiser' ? 0.56 : ['commuter', 'streetbike'].includes(r.id) ? 0.68 : 0.84,
    brakingForce: kg * 10.8,
    wheelBase: s.wb, trackWidth: 0.2, cgHeight: 0.62, frontWeight: s.fw,
    drive: 'RWD', gears: s.gears, finalDrive: s.fd, redline: s.redline, idle: IDLE[r.id] ?? (s.redline > 9000 ? 1300 : 900),
    downforce: 0.22, suspensionStrength: 2.3, suspensionDamping: 0.5, ride: { of: 2.3, ...RIDE.bike }, engine: r.style === 'cruiser' ? 'bigtwin' : s.redline > 9500 ? 'revs' : 'petrol',
    length: s.len, width: s.wid, wheelRadius: s.wr,
    ...SHIFT[s.trans || 'manual'],
  };
}
const BIKE_FACTORY = {
  harley_iron_883: '#141416', kawasaki_zx6r: '#3fae2a', yamaha_r1: '#1d3bb3', bmw_s1000rr: '#e8e8ea', suzuki_hayabusa: '#e8e8ea', ducati_panigale_v4r: '#c8102e', kawasaki_ninja_h2: '#1c1c1e',
};
for (const r of REAL_BIKES) {
  const params = bikeParams(r);
  const cal = CALIBRATION[r.id];
  if (cal) { params.enginePower *= cal.power; params.launchG = cal.launchG; params.maxSpeed *= cal.vmax; }
  CARS[r.id] = {
    id: r.id, name: `${r.brand} ${r.model}`, brand: r.brand, model: r.model, year: r.year, class: `${r.tier}-CLASS`, tier: r.tier,
    price: r.price, carType: r.carType, blurb: r.blurb, unlock: r.unlock, real: true, bike: true, import: r.import, style: r.style, spec: { ...r.spec, drive: 'RWD' }, look: {}, factoryColor: BIKE_FACTORY[r.id],
    source: { site: 'Sketchfab', uid: r.src.uid, title: r.src.title, author: r.src.author, url: `https://sketchfab.com/3d-models/${r.src.uid}`, license: 'CC-BY-4.0' },
    params,
  };
}
for (const [id, c] of Object.entries(CARS)) { c.tier ||= 'D'; c.brand ||= 'VETTA'; c.model ||= c.name; }

export const TIERS = ['D', 'C', 'B', 'A', 'S'];
export const TIER_NAMES = { D: 'D · STREET', C: 'C · SPORT', B: 'B · PERFORMANCE', A: 'A · SUPERCAR', S: 'S · HYPERCAR' };
const unlockKey = (c) => c.unlock?.level ?? 0;
// garage order: by tier, then unlock level, then price
export const PLAYER_CAR_ORDER = Object.values(CARS).sort((a, b) => TIERS.indexOf(a.tier) - TIERS.indexOf(b.tier) || unlockKey(a) - unlockKey(b) || a.price - b.price).map((c) => c.id);
export const REAL_CAR_IDS = REAL.map((r) => r.id);
export const REAL_BIKE_IDS = REAL_BIKES.map((r) => r.id);
export const isBike = (id) => !!(CARS[id]?.bike || TRAFFIC_VEHICLES[id]?.bike);
// imported cars whose interior has no steering wheel: the first-person view draws one
// (the mini-truck's cab is an empty shell: the only ring in front of its driver is a headlight)
// (built with its own wheel on the right: one sits there, by that one. The model's mark for the driver's eye is on the left, and one sat there by a second wheel before the glove box)
export const RIGHT_HAND = new Set(['subaru_wrx_sti_gc8']);
export const NO_STEERING_WHEEL = new Set(['porsche_930_turbo', 'nissan_skyline_r34', 'toyota_supra_mk4', 'honda_nsx_na1', 'minitruck', 'thar']);

export const POLICE_CAR = {
  id: 'interceptor', name: 'Interceptor', carType: 'muscle',
  params: { mass: 1750, enginePower: 320, maxSpeed: 72, grip: 1.22, driftGrip: 0.5, steeringAngle: 0.56, brakingForce: 19000, wheelBase: 2.9, trackWidth: 1.62, cgHeight: 0.5, frontWeight: 0.54, drive: 'RWD', gears: [3.0, 2.1, 1.55, 1.2, 0.98, 0.82], finalDrive: 3.6, redline: 6800, downforce: 1.3, suspensionStrength: 2.1, suspensionDamping: 0.5, length: 4.95, width: 1.92, wheelRadius: 0.35 },
};

// Realistic traffic: CC BY 4.0 Sketchfab models imported at a traffic budget (tools/import-cars.mjs
// --traffic) as cars/traffic_<type>.glb; TrafficRenderer draws them instanced and falls back to the
// built-in blocky models while they're missing. len/wid: real size (the traffic collision box too).
const SRC = (uid, title, author) => ({ site: 'Sketchfab', uid, title, author, url: `https://sketchfab.com/3d-models/${uid}`, license: 'CC-BY-4.0' });
export const TRAFFIC_MODELS = {
  sedan: { id: 'traffic_sedan', name: 'Toyota Camry', spec: { len: 4.88, wid: 1.84 }, source: SRC('236a5a6e2fa6420fbdf641f4800cd544', 'Toyota Camry 2020', 'ItsDiyor') },
  hatch: { id: 'traffic_hatch', name: 'Volkswagen Polo', spec: { len: 4.05, wid: 1.75 }, source: SRC('bab77902c638427bb85e68b6762a481f', '2016 Volkswagen Polo', 'BHP3D') },
  suv: { id: 'traffic_suv', name: 'Mercedes-Benz G-Class', spec: { len: 4.82, wid: 1.93 }, source: SRC('1a2a52b16cad4e618af347461817895c', 'Mercedes Benz G-class W263', 'Lexyc16') },
  van: { id: 'traffic_van', name: 'Mercedes-Benz Sprinter', spec: { len: 5.9, wid: 1.99 }, source: SRC('f69de1315bb049c8946d57f6006acd73', 'Mercedes Benz Sprinter 2006', 'Max-7215') },
  truck: { id: 'traffic_truck', name: 'Mitsubishi Fuso box truck', spec: { len: 7.0, wid: 2.1 }, source: SRC('34ade13df9c543d3b5709b2f2f971b2e', '2006 Mitsubishi Fuso', 'tonielpro520') },
  bus: { id: 'traffic_bus', name: 'City bus', spec: { len: 11.5, wid: 2.55 }, source: SRC('14fe03d792914d51b6c6250b393c44fd', 'Generic Town Bus', 'own.guest') },
  // Kerala: what you actually see on the roads there
  auto: { id: 'kl_auto', name: 'Bajaj autorickshaw', spec: { len: 2.64, wid: 1.3 }, wheels: 3, source: SRC('0bdfdf97a0f248008806840f7188367c', 'Tuk Tuk Rikshaw', 'alnmathew') },
  ksrtc: { id: 'kl_ksrtc', livery: true, name: 'KSRTC bus', spec: { len: 10.8, wid: 2.5 }, source: SRC('4a3daa08bfb34119b41b75fd2dbbc9ee', 'KSRTC Bus kerala', 'playmode280513') },
  pvtbus: { id: 'kl_pvtbus', import: { livery: true, mirror: true }, name: 'Private bus', spec: { len: 9.5, wid: 2.4 }, source: SRC('ad4f787739d2433abc8595e962aaad62', 'bus14 (Indian Bus) - Bus Simulator Original', 'vj32621') },  // a town private bus in its own livery
  pvtbus2: { id: 'kl_pvtbus2', import: { paint: 'Flake_Shift_Car_Paint', paintAlso: ['Flake_Shift_Car_Paint.001'] }, name: 'Kerala private bus', spec: { len: 10.6, wid: 2.5 }, source: SRC('a1f06445141d4e68b500440570a72dbf', 'KERALA BUS 3D MODEL', 'rmxdesignz') },
  m800: { id: 'kl_m800', import: { doors: true }, name: 'Maruti 800', spec: { len: 3.34, wid: 1.44 }, source: SRC('adcc7ff83891422d9f3dcaf55debc073', 'Maruti 800 AC', 'BHP3D') },
  dzire: { id: 'kl_dzire', import: { doors: true }, name: 'Maruti Swift Dzire', spec: { len: 3.995, wid: 1.735 }, source: SRC('95451c00cb2d48778f67d798167e7237', '2022 Maruti Suzuki Swift Dzire', 'BHP3D') },
  brezza: { id: 'kl_brezza', import: { doors: true }, name: 'Maruti Vitara Brezza', spec: { len: 3.995, wid: 1.79 }, source: SRC('1a5cbddc8acb457e9d896d7345fd07d8', '2022 Maruti Suzuki Vitara Brezza', 'BHP3D') },
  ertiga: { id: 'kl_ertiga', import: { doors: true }, name: 'Maruti Ertiga', spec: { len: 4.395, wid: 1.735 }, source: SRC('4f14afac3ac44ec4a2fb153e18452f8b', '2022 Suzuki Ertiga', 'BHP3D') },
  scorpio: { id: 'kl_scorpio', import: { doors: true }, name: 'Mahindra Scorpio-N', spec: { len: 4.66, wid: 1.92 }, source: SRC('538b10f2860f44e694dc3e9d3e223bf8', '2022 Mahindra Scorpio-N', 'BHP3D') },
  thar: { id: 'kl_thar', import: { flip: false, paint: 'car_paint', glass: ['window_glass'], doors: true, doorZ: [0.55, 1.04] }, name: 'Mahindra Thar', spec: { len: 3.985, wid: 1.82 }, budget: { body0: 90000, wheel0: 6000, body1: 12000, wheel1: 700 }, source: SRC('66ee970b18014c98a1750064b65657b0', 'THAR 4X4', 'MB_Mahesh') },
  bolero: { id: 'kl_bolero', import: { doors: true }, name: 'Mahindra Bolero', spec: { len: 3.995, wid: 1.745 }, source: SRC('9f1e594c45e24012b50992bbfeeecda0', 'Bolero', 'Waseem_Kadri') },  // the Kerala jeep: taxis, panchayat, police
  lorry: { id: 'kl_lorry', import: { livery: true, windows: { material: 'aiStandardSurface8SG', box: [[-1.7, 1.85, 2.5], [1.7, 3.0, 4.4]] } }, name: 'Tata lorry', spec: { len: 8.6, wid: 2.5 }, source: SRC('8c7650b96d6846de8cc54391ab16cf20', 'Indian Truck', 'afjalymail78692') },  // the hand-painted Tata goods carrier
  // two-wheelers: half of Kerala's traffic (generic names in game; models credited)
  scooter: { id: 'kl_scooter', bike: true, livery: true, name: 'Scooter', spec: { len: 1.8, wid: 0.7 }, wheels: 2, source: SRC('53474287ff1045e49f82819f50b8736f', 'Scooter Motorcycle', 'norberto3d') },
  scooty: { id: 'kl_scooty', bike: true, import: { flip: false, paint: 'Base' }, name: 'Scooty', spec: { len: 1.86, wid: 0.71 }, wheels: 2, budget: { body0: 16000, err0: 0.02 }, source: SRC('e1f193f3097344df851db30d07332257', 'OLA Electric Activa', 'nijjarcreative') },   // the step-through every family has: what most women in Kerala ride
  commuter: { id: 'kl_commuter', bike: true, import: { flip: true }, name: 'Commuter motorcycle', spec: { len: 2.04, wid: 0.75 }, wheels: 2, source: SRC('06fac75c72ed4780a19034447c81e72c', 'Bajaj pulsar 150', 'shreyanshchaurasia13') },
  streetbike: { id: 'kl_streetbike', bike: true, import: { flip: true }, name: 'Street motorcycle', spec: { len: 2.0, wid: 0.76 }, wheels: 2, source: SRC('36d04d99171e4d59b540c25d8650dbd5', 'pulsar 135 ls', 'EmanuelRestrepoVelez') },
  bullet: { id: 'kl_bullet', bike: true, livery: true, import: { flip: true }, name: 'Classic motorcycle', spec: { len: 2.15, wid: 0.8 }, wheels: 2, budget: { body0: 14000, err0: 0.08, wheel0: 1500, werr0: 0.05, fixed0: 800 }, source: SRC('f6495bfbffe443e89c499a2ba8766c88', 'Royal enfield classic 350', 'mansoorman') },  // the Bullet
  minitruck: { id: 'kl_minitruck', import: { doors: true, glass: ['grade_frente.002', 'Default_OBJ.005'] }, name: 'Tata Ace', spec: { len: 3.8, wid: 1.5 }, source: SRC('71e499219de548a7a1be74c237b6a2fb', 'Mini-Truck', 'roy.3dartist') },
};
for (const m of Object.values(TRAFFIC_MODELS)) Object.assign(m, { real: true, traffic: true, import: { doors: false, livery: !!m.livery, ...m.import }, budget: { body0: 15000, wheel0: 900, body1: 2600, wheel1: 140, err0: 0.02, err1: 0.15, ...m.budget } });

// Traffic vehicles the player can take (carjacking). Not in CARS: they never appear in the garage.
const TP = (o) => ({ driftGrip: 0.45, steeringAngle: 0.56, frontWeight: 0.56, drive: 'RWD', downforce: 0.4, suspensionStrength: 1.8, suspensionDamping: 0.45, idle: 750, ...o });
export const TRAFFIC_VEHICLES = {
  sedan: { name: 'Sedan', carType: 'tuner', params: TP({ mass: 1450, enginePower: 125, maxSpeed: 52, grip: 1.0, brakingForce: 13000, wheelBase: 2.75, trackWidth: 1.55, cgHeight: 0.52, gears: [3.5, 2.0, 1.35, 1.0, 0.8], finalDrive: 3.9, redline: 6200, length: 4.7, width: 1.84, wheelRadius: 0.33 }) },
  hatch: { name: 'Hatchback', carType: 'tuner', params: TP({ mass: 1150, enginePower: 95, maxSpeed: 50, grip: 1.0, brakingForce: 11500, wheelBase: 2.56, trackWidth: 1.5, cgHeight: 0.5, drive: 'FWD', frontWeight: 0.62, gears: [3.6, 2.1, 1.4, 1.05, 0.84], finalDrive: 3.9, redline: 6300, length: 4.05, width: 1.75, wheelRadius: 0.31 }) },
  suv: { name: 'SUV', carType: 'sports', params: TP({ mass: 1900, enginePower: 170, maxSpeed: 50, grip: 0.95, brakingForce: 15000, wheelBase: 2.85, trackWidth: 1.62, cgHeight: 0.7, drive: 'AWD', gears: [3.6, 2.1, 1.4, 1.0, 0.78], finalDrive: 3.7, redline: 6000, length: 4.8, width: 1.95, wheelRadius: 0.37 }) },
  van: { name: 'Van', carType: 'muscle', params: TP({ mass: 2300, enginePower: 115, maxSpeed: 42, grip: 0.9, brakingForce: 15000, wheelBase: 3.2, trackWidth: 1.7, cgHeight: 0.85, gears: [3.8, 2.2, 1.45, 1.0], finalDrive: 4.1, redline: 5200, length: 5.3, width: 2.02, wheelRadius: 0.36 }) },
  truck: { name: 'Box Truck', carType: 'muscle', params: TP({ mass: 7500, enginePower: 240, maxSpeed: 33, grip: 0.85, brakingForce: 40000, wheelBase: 4.5, trackWidth: 1.9, cgHeight: 1.2, gears: [5.0, 3.2, 2.1, 1.4, 1.0, 0.8], finalDrive: 5.0, redline: 3000, idle: 600, length: 7.4, width: 2.3, wheelRadius: 0.5 }) },
  bus: { name: 'City Bus', carType: 'muscle', params: TP({ mass: 11000, enginePower: 260, maxSpeed: 30, grip: 0.85, brakingForce: 55000, wheelBase: 6.5, trackWidth: 2.0, cgHeight: 1.3, gears: [5.0, 3.2, 2.1, 1.4, 1.0], finalDrive: 5.2, redline: 2800, idle: 600, length: 11.5, width: 2.55, wheelRadius: 0.5 }) },
};

// Kerala traffic you can take (real-world mass, wheelbase and size; the slow ones given a game's pace: a Kerala private
// bus, famously, does not dawdle)
Object.assign(TRAFFIC_VEHICLES, {
  auto: { name: 'Autorickshaw', carType: 'tuner', params: TP({ mass: 520, enginePower: 13, maxSpeed: 17.5, grip: 0.82, brakingForce: 4200, wheelBase: 2.0, trackWidth: 0.99, cgHeight: 0.72, frontWeight: 0.38, steeringAngle: 0.62, gears: [3.4, 2.0, 1.35, 0.98], finalDrive: 4.6, redline: 5000, idle: 1100, length: 2.64, width: 1.3, wheelRadius: 0.225, suspensionStrength: 1.4 }) },
  m800: { name: 'Small hatchback', carType: 'tuner', params: TP({ mass: 650, enginePower: 28, maxSpeed: 33, grip: 0.9, brakingForce: 7000, wheelBase: 2.17, trackWidth: 1.16, cgHeight: 0.55, drive: 'FWD', frontWeight: 0.6, gears: [3.58, 2.06, 1.38, 1.0], finalDrive: 4.35, redline: 6000, idle: 850, length: 3.34, width: 1.44, wheelRadius: 0.246 }) },
  dzire: { name: 'Compact sedan', carType: 'tuner', params: TP({ mass: 950, enginePower: 66, maxSpeed: 45, grip: 0.98, brakingForce: 10000, wheelBase: 2.46, trackWidth: 1.54, cgHeight: 0.52, drive: 'FWD', frontWeight: 0.61, gears: [3.55, 1.9, 1.28, 0.97, 0.76], finalDrive: 4.1, redline: 6200, length: 3.995, width: 1.735, wheelRadius: 0.317 }) },
  brezza: { name: 'Compact SUV', carType: 'sports', params: TP({ mass: 1150, enginePower: 77, maxSpeed: 46, grip: 0.96, brakingForce: 12000, wheelBase: 2.5, trackWidth: 1.54, cgHeight: 0.62, drive: 'FWD', frontWeight: 0.6, gears: [3.55, 1.9, 1.28, 0.97, 0.76], finalDrive: 4.1, redline: 6000, length: 3.995, width: 1.79, wheelRadius: 0.339 }) },
  ertiga: { name: 'People carrier', carType: 'tuner', params: TP({ mass: 1150, enginePower: 77, maxSpeed: 45, grip: 0.95, brakingForce: 12000, wheelBase: 2.74, trackWidth: 1.53, cgHeight: 0.62, drive: 'FWD', frontWeight: 0.6, gears: [3.55, 1.9, 1.28, 0.97, 0.76], finalDrive: 4.1, redline: 6000, length: 4.395, width: 1.735, wheelRadius: 0.315 }) },
  scorpio: { name: 'SUV', carType: 'muscle', params: TP({ mass: 1800, enginePower: 129, maxSpeed: 50, grip: 0.95, brakingForce: 16000, wheelBase: 2.74, trackWidth: 1.59, cgHeight: 0.75, gears: [4.1, 2.3, 1.45, 1.0, 0.79, 0.65], finalDrive: 3.7, redline: 4800, idle: 750, length: 4.66, width: 1.92, wheelRadius: 0.378 }) },
  bolero: { name: 'Utility SUV', livery: true, carType: 'muscle', params: TP({ mass: 1615, enginePower: 82, maxSpeed: 38, grip: 0.92, brakingForce: 14000, wheelBase: 2.44, trackWidth: 1.46, cgHeight: 0.82, gears: [3.78, 2.09, 1.38, 1.0, 0.78], finalDrive: 4.1, redline: 4000, idle: 750, length: 3.995, width: 1.745, wheelRadius: 0.347 }) },
  thar: { name: 'Off-roader', carType: 'muscle', params: TP({ mass: 1650, enginePower: 112, maxSpeed: 43, grip: 0.96, brakingForce: 15000, wheelBase: 2.35, trackWidth: 1.52, cgHeight: 0.78, drive: 'AWD', gears: [4.1, 2.3, 1.45, 1.0, 0.79, 0.65], finalDrive: 3.9, redline: 4800, idle: 750, length: 3.985, width: 1.82, wheelRadius: 0.387 }) },
  minitruck: { name: 'Mini truck', carType: 'muscle', params: TP({ mass: 1200, enginePower: 34, maxSpeed: 25, grip: 0.85, brakingForce: 9000, wheelBase: 2.39, trackWidth: 1.2, cgHeight: 0.85, gears: [4.4, 2.5, 1.5, 1.0], finalDrive: 4.9, redline: 4000, idle: 800, length: 3.8, width: 1.5, wheelRadius: 0.306 }) },
  lorry: { name: 'Lorry', carType: 'muscle', params: TP({ mass: 10500, enginePower: 270, maxSpeed: 26, grip: 0.82, brakingForce: 52000, wheelBase: 3.93, trackWidth: 2.36, cgHeight: 1.4, gears: [6.6, 4.4, 2.8, 1.8, 1.25, 1.0], finalDrive: 5.1, redline: 2600, idle: 600, length: 7.8, width: 2.4, wheelRadius: 0.442 }) },
});
for (const id of ['ksrtc', 'pvtbus', 'pvtbus2']) TRAFFIC_VEHICLES[id] = { name: id === 'ksrtc' ? 'KSRTC bus' : 'Private bus', carType: 'muscle', params: TP({ mass: 10500, enginePower: 310, maxSpeed: 28, grip: 0.84, brakingForce: 52000, wheelBase: { ksrtc: 5.37, pvtbus: 5.04, pvtbus2: 5.78 }[id], trackWidth: { ksrtc: 2.03, pvtbus: 1.73, pvtbus2: 1.96 }[id], cgHeight: 1.35, gears: [6.0, 3.6, 2.2, 1.4, 1.0], finalDrive: 5.0, redline: 2600, idle: 600, length: 10.7, width: 2.5, wheelRadius: 0.5 }) };
// where the two-wheelers' handlebar grips are, measured off the models: [the middle of the left one, which way it runs
// outward], [the right one's] (the commuter's bars stand turned a little in its model)
export const GRIPS = {
  scooter: [[[0.315, 1.005, 0.215], [0.1, -0.02, -0.075]], [[-0.315, 1.005, 0.215], [-0.1, -0.02, -0.075]]],
  scooty: [[[0.3, 1.043, 0.3], [0.1, -0.005, -0.02]], [[-0.3, 1.043, 0.3], [-0.1, -0.005, -0.02]]],
  commuter: [[[0.305, 0.945, 0.21], [0.11, -0.03, -0.07]], [[-0.33, 1.015, 0.372], [-0.11, -0.01, -0.025]]],
  streetbike: [[[0.345, 1.01, 0.315], [0.12, 0.002, -0.05]], [[-0.345, 1.01, 0.315], [-0.12, 0.002, -0.05]]],
  bullet: [[[0.27, 1.02, 0.242], [0.07, 0, -0.08]], [[-0.27, 1.02, 0.23], [-0.07, 0, -0.08]]],
};
// and the two-wheelers - half of Kerala's traffic, and what you'd grab first: a scooter, a commuter bike, a street bike
// and the classic thumper, on the same single-track physics as the garage's bikes (real mass, wheelbase, wheels and
// top speed; a little more go than the real thing, for a game's pace, as with the auto)
const KB = (id, style, spec) => bikeParams({ id, style, spec: { trans: 'manual', hgt: 1.1, ...spec } });
Object.assign(TRAFFIC_VEHICLES, {
  scooter: { name: 'Scooter', carType: 'tuner', bike: true, seat: 0.76, style: 'scooter', params: KB('scooter', 'cruiser', { kw: 8, kg: 107, vmax: 90, len: 1.83, wid: 0.7, wb: 1.26, wr: 0.25, fw: 0.45, redline: 8000, gears: [2.6, 1.75, 1.3, 1.02], fd: 5.4, grip: 0.95 }) },
  scooty: { name: 'Scooty', carType: 'tuner', bike: true, seat: 0.73, style: 'scooter', params: KB('scooty', 'cruiser', { kw: 8, kg: 112, vmax: 92, len: 1.86, wid: 0.71, wb: 1.37, wr: 0.203, fw: 0.45, redline: 8000, gears: [2.6, 1.75, 1.3, 1.02], fd: 5.4, grip: 0.96 }) },
  commuter: { name: 'Commuter motorcycle', carType: 'tuner', bike: true, seat: 0.79, style: 'standard', params: KB('commuter', 'sport', { kw: 11, kg: 144, vmax: 115, len: 2.04, wid: 0.75, wb: 1.32, wr: 0.29, fw: 0.45, redline: 9500, gears: [3.0, 1.9, 1.42, 1.15, 0.96], fd: 3.4, grip: 1.0 }) },
  streetbike: { name: 'Street motorcycle', carType: 'tuner', bike: true, seat: 0.79, style: 'standard', params: KB('streetbike', 'sport', { kw: 11.5, kg: 132, vmax: 115, len: 2.0, wid: 0.76, wb: 1.33, wr: 0.29, fw: 0.46, redline: 10000, gears: [3.0, 1.9, 1.42, 1.15, 0.96], fd: 3.4, grip: 1.0 }) },
  bullet: { name: 'Classic motorcycle', carType: 'muscle', bike: true, seat: 0.8, style: 'cruiser', params: KB('bullet', 'cruiser', { kw: 16, kg: 195, vmax: 118, len: 2.15, wid: 0.8, wb: 1.39, wr: 0.32, fw: 0.45, redline: 6100, gears: [2.8, 1.8, 1.35, 1.05, 0.88], fd: 3.0, grip: 0.98 }) },
});
for (const [t, g] of Object.entries(GRIPS)) TRAFFIC_VEHICLES[t].rider = { grips: g };
// What each does in real life: seconds to 40, 60 or 100 km/h with a driver aboard, and its top speed. Road tests where there
// is one (Autocar India: Brezza 1.5 manual 12.7 s and 159 km/h, Thar diesel manual 13.4, a 110 cc scooter 8.1 s to 60;
// CarDekho: Scorpio-N diesel 11.7; MotorBeam: Classic 350 15.5), else worked out from power and weight beside those.
// tools/dev/calibrate-cars.mjs tunes each to it; its springs (RIDE) and its engine's kind go with it
const STREET = {
  sedan: [{ t100: 10, vmax: 195 }, 'saloon'], hatch: [{ t100: 11, vmax: 175 }, 'hatch'], suv: [{ t100: 9.5, vmax: 195 }, 'suv', 'turbo'], van: [{ t100: 16, vmax: 150 }, 'van', 'diesel'],
  truck: [{ t60: 14, vmax: 105 }, 'lorry', 'diesel'], bus: [{ t60: 19, vmax: 95 }, 'bus', 'diesel'], auto: [{ t40: 9, vmax: 58 }, 'auto'],
  m800: [{ t100: 20, vmax: 125 }, 'hatch'], dzire: [{ t100: 12.4, vmax: 170 }, 'saloon'], brezza: [{ t100: 12.7, vmax: 159 }, 'crossover'], ertiga: [{ t100: 12.9, vmax: 165 }, 'mpv'],
  scorpio: [{ t100: 11.7, vmax: 165 }, 'suv', 'diesel'], bolero: [{ t100: 19.5, vmax: 125 }, 'jeep', 'diesel'], thar: [{ t100: 13.4, vmax: 155 }, 'jeep', 'diesel'],
  minitruck: [{ t60: 17, vmax: 80 }, 'pickup', 'diesel'], lorry: [{ t60: 24, vmax: 82 }, 'lorry', 'diesel'], ksrtc: [{ t60: 19, vmax: 90 }, 'bus', 'diesel'], pvtbus: [{ t60: 17, vmax: 95 }, 'bus', 'diesel'], pvtbus2: [{ t60: 17, vmax: 95 }, 'bus', 'diesel'],
  scooter: [{ t60: 8.1, vmax: 83 }, 'bike'], scooty: [{ t60: 7.6, vmax: 88 }, 'bike'], commuter: [{ t60: 5.6, vmax: 108 }, 'bike'], streetbike: [{ t60: 5.3, vmax: 110 }, 'bike'], bullet: [{ t100: 15.5, vmax: 114 }, 'bike', 'bigtwin'],
};
for (const [t, [real, k, engine]] of Object.entries(STREET)) {
  const d = TRAFFIC_VEHICLES[t], cal = CALIBRATION[t]; d.real = real; ride(d.params, k); d.params.engine = engine || 'petrol'; d.params.lowGear = { auto: 2.6, minitruck: 3.4, lorry: 2.2, truck: 2.8, bus: 2.5, ksrtc: 2.4, pvtbus: 2.4, pvtbus2: 2.4, m800: 6 }[t] || true;   // (m/s, where the gears in the table are too tall for what the real one has)
  d.base = { ...d.params, maxSpeed: real.vmax / 3.6 }; Object.assign(d.params, { maxSpeed: real.vmax / 3.6 }); if (cal) { d.params.enginePower *= cal.power; d.params.launchG = cal.launchG; d.params.maxSpeed *= cal.vmax; }
}

export const UPGRADE_KEYS = ['engine', 'transmission', 'tires', 'brakes', 'suspension', 'nitrous'];
export const UPGRADE_NAMES = { engine: 'Engine', transmission: 'Transmission', tires: 'Tires', brakes: 'Brakes', suspension: 'Suspension', nitrous: 'Nitrous' };
export const UPGRADE_LEVELS = ['Stock', 'Street', 'Sport', 'Race'];
export const UPGRADE_COST = [0, 2500, 6500, 14000];
export const PAINT_COST = 400, PART_COST = 900, WHEEL_COST = 1200, VINYL_COST = 700;

// Apply upgrades to base params
export function tunedParams(carId, upgrades = {}) {
  const car = CARS[carId];
  const p = { ...car.params };
  const k = car.upgradeBonus || 1;
  const u = (key) => (upgrades[key] || 0) * k;
  p.enginePower *= 1 + 0.08 * u('engine');
  p.maxSpeed *= 1 + 0.025 * u('engine') + 0.015 * u('transmission');
  p.acceleration = 1 + 0.045 * u('transmission');
  p.grip *= 1 + 0.04 * u('tires');
  p.driftGrip *= 1 + 0.02 * u('tires');
  p.brakingForce *= 1 + 0.12 * u('brakes');
  p.suspensionStrength *= 1 + 0.08 * u('suspension');
  p.grip *= 1 + 0.015 * u('suspension');
  p.cgHeight *= 1 - 0.04 * u('suspension');
  p.nitroCapacity = 5 + 1.2 * u('nitrous');
  p.nitroPower = 0.6 + 0.08 * u('nitrous');
  return p;
}

// Performance ratings (0..10) for the garage UI
export function ratings(p) {
  return {
    speed: Math.min(10, (p.maxSpeed - 60) / 3.2),
    accel: Math.min(10, (p.enginePower * (p.acceleration || 1) / p.mass) * 26 - 1),
    handling: Math.min(10, (p.grip - 0.9) * 16 + p.steeringAngle * 3),
    braking: Math.min(10, p.brakingForce / p.mass * 0.75 - 1),
  };
}

export const PAINTS = ['#b3121f', '#e8e8ea', '#101012', '#1f4fd6', '#f2c200', '#ff6a00', '#1f9d55', '#6b2bd9', '#00b8d9', '#8a8f98', '#ff2d95', '#5c3a1e', '#d9d2b0', '#2a3b2c'];
export const RIM_NAMES = ['Twin-Five', 'Ten Spoke', 'Cross Mesh', 'Turbine'];
export const FINISHES = ['metallic', 'gloss', 'matte', 'pearl'];
export const SPOILER_NAMES = ['None', 'Ducktail', 'Street Wing', 'GT Wing'];
export const HOOD_NAMES = ['Stock', 'Power Bulge', 'Heat Vents', 'Carbon'];
export const BUMPER_NAMES = ['Stock', 'Aero Kit'];
