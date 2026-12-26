// Where the driver's seat is in a car that keeps its model's own (measured off it, in the design frame, m): y the
// cushion's top under his seat, z the backrest's face 20 cm over that, lean how far the backrest leans back (rad), floor
// the floor under his feet; open: no roof over his head. (The seats the game builds: render/Cockpit.js gives the same.)
export const OWN_SEATS = {
  gecko: { y: 0.628, z: -0.318, lean: 0.44, floor: 0.401 },
  hummerev: { y: 0.932, z: 0.023, lean: 0.36, floor: 0.659 },
  senna: { y: 0.2, z: 0.078, lean: 0.36, floor: 0.137 },
  mule: { y: 0.812, z: -0.407, lean: 0.08, floor: 0.46, open: true },
  ranger: { y: 0.838, z: -0.296, lean: 0.42, floor: 0.52 },
  cruiser: { y: 0.722, z: -0.035, lean: 0.33, floor: 0.469 },
  shepherd: { y: 0.818, z: -0.174, lean: 0.245, floor: 0.5 },
  huracan: { y: 0.406, z: -0.181, lean: 0.3, floor: 0.204 },
  rhino: { y: 1.389, z: 0.677, lean: 0.08, floor: 1.05 },
  bruiser: { y: 0.809, z: 0.415, lean: 0.2, floor: 0.49 },
  bronco: { y: 0.858, z: -0.165, lean: 0.41, floor: 0.55 },
  hauler: { y: 0.816, z: 0.034, lean: 0.29, floor: 0.441 },
  r35: { y: 0.429, z: -0.426, lean: 0.23, floor: 0.25 },
};
