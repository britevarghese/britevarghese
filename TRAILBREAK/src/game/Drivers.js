// Who can be at the wheel (pure: the lobby and the pause menu list them, the server knows their names, the tests go
// through them). Their models: public/assets/driver/ (its CREDITS.md), loaded as they are needed (render/DriverAssets.js).

/** By id: the name on the card, his or her model (named by its content: the server lets the browser keep it for good). */
export const DRIVERS = {
  arjun: { name: 'Arjun', wears: 'Grey hoodie', file: 'man.glb?v=3af4681b55' },
  freya: { name: 'Freya', wears: 'Leather jacket', file: 'freya.glb?v=e295367e20' },
  tomas: { name: 'Tomas', wears: 'Checked shirt', file: 'tomas.glb?v=fdfeb73933' },
  amara: { name: 'Amara', wears: 'Dark blazer', file: 'amara.glb?v=f0c6eeac92' },
  kenji: { name: 'Kenji', wears: 'Red track jacket', file: 'kenji.glb?v=8e7a540836' },
  walter: { name: 'Walter', wears: 'Field vest', file: 'walter.glb?v=f34f9528a6' },
  nina: { name: 'Nina', wears: 'Grey T-shirt', file: 'nina.glb?v=d894b07a81' },
  marcus: { name: 'Marcus', wears: 'Denim jacket', file: 'marcus.glb?v=737a77d18a' },
  zoe: { name: 'Zoe', wears: 'Black hoodie', file: 'zoe.glb?v=6f451bde7f' },
  ravi: { name: 'Ravi', wears: 'Denim shirt, cap', file: 'ravi.glb?v=472d6dbae2' },
};
export const DRIVER_IDS = Object.keys(DRIVERS);
export const FIRST_DRIVER = DRIVER_IDS[0];

/** A driver's id as someone gave it (saved, or from a friend's game: any version of it), or the first one's. */
export const driverId = (id) => (typeof id === 'string' && Object.hasOwn(DRIVERS, id) ? id : FIRST_DRIVER);
