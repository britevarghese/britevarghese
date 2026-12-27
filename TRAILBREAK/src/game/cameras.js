// Where the speed cameras stand (tools/traps.mjs found them, and drove three cars past each to see what its stars should ask for): on each map, by the
// straightest of its roads and tracks. x, z: the place on the way it looks at, yaw: which way that goes, px, pz: its post; stars: km/h for one, two and three.

/** How many stars a speed (km/h) is worth there. */
export const starsFor = (c, kmh) => c.stars.reduce((n, s) => n + (kmh >= s ? 1 : 0), 0);
/** $ for the stars, each paid once. */
export const STAR_PAY = [0, 100, 250, 600];
export const cameraKey = (map, i) => `${map}:${i}`;

/** Drives by them: update(pos, vel) with the cameras of the maps that are in, gives back the one just passed: { cam, kmh } or null. */
export class Cameras {
  constructor() { this.list = []; this.side = new Map(); this.near = null; }
  /** A map's, put where the map is (cx, cz). */
  add(map, cx, cz) { (CAMERAS[map] || []).forEach((c, i) => { if (!this.list.some((q) => q.key === cameraKey(map, i))) this.list.push({ ...c, key: cameraKey(map, i), map, wx: c.x + cx, wz: c.z + cz, wpx: c.px + cx, wpz: c.pz + cz, sx: Math.sin(c.yaw), sz: Math.cos(c.yaw) }); }); }
  update(p, vel) {
    let hit = null, near = null, least = 260; for (const c of this.list) {
      const dx = p.x - c.wx, dz = p.z - c.wz, d = Math.hypot(dx, dz); if (d < least) { least = d; near = c; } if (d > 40) { this.side.delete(c.key); continue; }
      const along = dx * c.sx + dz * c.sz, off = Math.abs(dx * c.sz - dz * c.sx), was = this.side.get(c.key); this.side.set(c.key, along); if (was === undefined || off > 9 || Math.sign(was) === Math.sign(along) || Math.abs(along - was) > 12) continue; hit = { cam: c, kmh: Math.hypot(vel.x, vel.z) * 3.6 };
    }
    this.near = near && { cam: near, d: least }; return hit;
  }
}

export const CAMERAS = {
  ashwood: [{x: -53, z: 569, yaw: -3.052, px: -57.2, pz: 569.4, on: 'Old Valley Road', stars: [100, 120, 125]},
    {x: -216.3, z: -82.8, yaw: -2.575, px: -219.9, pz: -80.6, on: 'Summit Trail', stars: [60, 70, 75]}],
  borli: [{x: 145.7, z: -569.9, yaw: 1.568, px: 145.7, pz: -575.2, on: 'North Coast Highway', stars: [105, 130, 155]},
    {x: 118.6, z: 577.4, yaw: 0.464, px: 123.5, pz: 575, on: 'Borli Lane', stars: [105, 125, 150]}],
  canyon: [{x: -124.1, z: 124.1, yaw: -1.741, px: -124.8, pz: 128.3, on: 'Ledge Road', stars: [55, 65, 70]}],
  cinder: [{x: -573.7, z: 861.8, yaw: 2.547, px: -577.1, pz: 859.4, on: 'Station Road', stars: [55, 65, 70]},
    {x: 454.1, z: 288.1, yaw: 1.925, px: 452.6, pz: 284.1, on: 'Black Sands', stars: [40, 50, 55]}],
  coast: [{x: 1500, z: 100, yaw: 0.524, px: 1508.4, pz: 95.2, on: 'Runway', stars: [105, 130, 155]},
    {x: -1753.8, z: -690.4, yaw: 0.318, px: -1748.8, pz: -692.1, on: 'Coast Road', stars: [100, 125, 150]},
    {x: 2811.5, z: 2023.6, yaw: 2.197, px: 2808.5, pz: 2019.4, on: 'South Ghat', stars: [105, 130, 155]},
    {x: 828.8, z: 345.5, yaw: 0.477, px: 833.6, pz: 343, on: 'Plateau Road', stars: [105, 130, 155]}],
  deccan: [{x: 670, z: -980, yaw: 1.571, px: 670, pz: -985.4, on: 'Shivapur South Street', stars: [105, 130, 155]},
    {x: 230, z: -1060, yaw: 0, px: 224.6, pz: -1060, on: 'Shivapur Lane 1', stars: [85, 100, 120]},
    {x: -636.4, z: -741.5, yaw: 1.088, px: -634.5, pz: -745.1, on: 'Shivapur Ghat Road', stars: [105, 125, 130]},
    {x: 1335.7, z: -457, yaw: 1.117, px: 1337.9, pz: -461.6, on: 'Shivsagar Lake Road', stars: [95, 120, 125]}],
  forest: [{x: -274, z: 472.4, yaw: -0.45, px: -270.2, pz: 474.3, on: 'Bhor Quarry Road', stars: [90, 105, 120]},
    {x: 201.2, z: 193.3, yaw: 0.007, px: 205.4, pz: 193.2, on: 'Bhor Quarry Road', stars: [65, 75, 90]}],
  ghat: [{x: 579.5, z: 40.6, yaw: 1.661, px: 579, pz: 35.4, on: 'Konkan Ghat Road', stars: [115, 140, 160]},
    {x: -553.8, z: 61.3, yaw: 1.772, px: -554.6, pz: 57.3, on: 'Konkan Ghat Road', stars: [110, 135, 160]}],
  glen: [{x: 75.1, z: 865, yaw: 1.093, px: 77.5, pz: 860.3, on: 'Koyna Road', stars: [80, 95, 100]},
    {x: -894, z: -634.1, yaw: 1.57, px: -894, pz: -639.3, on: 'Koyna Road', stars: [105, 125, 140]}],
  goliath: [{x: -25.4, z: 577.2, yaw: 1.648, px: -25.8, pz: 573, on: 'Site Road', stars: [95, 120, 150]},
    {x: -642, z: 794.2, yaw: 3.076, px: -646.2, pz: 794, on: 'Mine Road', stars: [90, 110, 135]}],
  highfell: [{x: -477.3, z: 847.1, yaw: 1.789, px: -478.2, pz: 843, on: 'West Gill Track', stars: [65, 75, 90]},
    {x: 769.8, z: 410.9, yaw: 2.552, px: 766.3, pz: 408.6, on: 'Low Fell Track', stars: [60, 75, 80]}],
  inchworm: [{x: 30.6, z: -220.7, yaw: 2.755, px: 26.7, pz: -222.3, on: 'Valley Road', stars: [70, 85, 90]},
    {x: -48.8, z: 371.4, yaw: -3.033, px: -52.9, pz: 371.9, on: 'Valley Road', stars: [75, 90, 95]}],
  kaadu: [{x: -426.1, z: 34.6, yaw: 2.206, px: -428.5, pz: 31.2, on: 'Ranger Road', stars: [70, 80, 85]}],
  kerala: [{x: 199.6, z: 924.3, yaw: 0.056, px: 203.6, pz: 924.1, on: 'Deccan Road', stars: [105, 130, 150]},
    {x: -788.4, z: 39.9, yaw: -1.574, px: -788.4, pz: 45.1, on: 'Konkan Road', stars: [85, 100, 125]}],
  kettle: [{x: -132.2, z: 232.6, yaw: -1.327, px: -131.2, pz: 236.7, on: 'The Mile', stars: [100, 120, 145]},
    {x: -342.6, z: -385.7, yaw: 1.792, px: -343.5, pz: -389.8, on: 'West Shore', stars: [70, 85, 90]}],
  korlai: [{x: 360.9, z: -105.1, yaw: 3.117, px: 356.8, pz: -105.2, on: 'North Coast Highway', stars: [105, 130, 135]},
    {x: 430.1, z: 567.3, yaw: 3.142, px: 424.8, pz: 567.3, on: 'North Coast Highway', stars: [100, 125, 150]}],
  meridian: [{x: 2960.1, z: 644.3, yaw: 1.508, px: 2960.5, pz: 639, on: 'Valley Road', stars: [150, 195, 220]},
    {x: -2348.6, z: 1426.3, yaw: 1.897, px: -2346.9, pz: 1431.4, on: 'Valley Road', stars: [140, 190, 210]},
    {x: 1026.5, z: -471.9, yaw: 1.161, px: 1024.4, pz: -467, on: 'Canyon Road', stars: [115, 150, 180]},
    {x: -553, z: 754.6, yaw: 1.984, px: -550.9, pz: 759.5, on: 'Valley Road', stars: [155, 200, 225]},
    {x: 1168.5, z: 2585.5, yaw: -2.64, px: 1173.2, pz: 2582.9, on: 'Forest Road', stars: [120, 160, 170]}],
  mudwater: [{x: 110.3, z: 704, yaw: -1.468, px: 110.7, pz: 708.2, on: 'Esker Track', stars: [75, 90, 95]},
    {x: -299.4, z: 230.5, yaw: -2.766, px: -294.4, pz: 228.5, on: 'Esker Track', stars: [65, 75, 85]}],
  ngurumo: [{x: 13.9, z: 8.9, yaw: 1.828, px: 12.9, pz: 4.9, on: 'Plains Road', stars: [65, 75, 80]},
    {x: -542.4, z: 579.3, yaw: -2.259, px: -545.1, pz: 582.6, on: 'Korongo Way Out', stars: [65, 80, 85]}],
  norbu: [{x: 566, z: 836.2, yaw: -2.935, px: 561.9, pz: 837.1, on: 'Valley Road', stars: [75, 85, 110]},
    {x: 517.6, z: -143, yaw: -2.627, px: 513.9, pz: -140.9, on: 'The Loops', stars: [65, 75, 100]}],
  pass: [{x: 25.8, z: 540.2, yaw: -2.879, px: 21.7, pz: 541.3, on: 'Ashwood Pass Road', stars: [95, 115, 140]}],
  redledges: [{x: -800, z: 165.7, yaw: 3.106, px: -804.2, pz: 165.5, on: 'Pan Track', stars: [65, 80, 85]},
    {x: 500, z: 86.9, yaw: 1.988, px: 498.3, pz: 83.1, on: 'Fin Ride', stars: [45, 55, 60]}],
  sandsea: [{x: 659, z: 518.5, yaw: 2.442, px: 655.8, pz: 515.8, on: 'South Dunes', stars: [30, 50, 65]},
    {x: -562.4, z: 60.6, yaw: -2.708, px: -566.2, pz: 62.3, on: 'North Corridor', stars: [50, 65, 75]}],
  slackwater: [{x: 372.9, z: -689.7, yaw: 1.562, px: 372.9, pz: -693.9, on: 'Bund Road', stars: [95, 120, 140]},
    {x: -66.1, z: -711.9, yaw: 1.429, px: -65.5, pz: -716.1, on: 'Bund Road', stars: [95, 120, 140]}],
  tableland: [{x: -400, z: -510.3, yaw: 1.575, px: -400, pz: -515.6, on: 'North Coast Highway', stars: [105, 130, 150]},
    {x: 416.3, z: 620, yaw: -1.576, px: 416.3, pz: 624.2, on: 'Mesa Road', stars: [105, 120, 135]}],
  taiga: [{x: -728.5, z: 458.2, yaw: 0.018, px: -724.3, pz: 458.1, on: 'Blackwater Track', stars: [55, 70, 80]}],
  timberfall: [{x: -752.4, z: -11.6, yaw: 2.906, px: -756.5, pz: -12.6, on: 'Cutover Loop', stars: [50, 65, 70]},
    {x: 83.6, z: -123.7, yaw: 2.322, px: 80.7, pz: -126.8, on: 'Timber Road', stars: [70, 90, 95]}],
  windfarm: [{x: -503.6, z: 372.1, yaw: 0.472, px: -499.8, pz: 370.2, on: 'West Ridge Track', stars: [70, 85, 95]},
    {x: -221.1, z: -559.1, yaw: 2.026, px: -223.4, pz: -563.9, on: 'North Coast Highway', stars: [70, 85, 90]}],
};
