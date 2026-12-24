// Who can be at the wheel (pure: the lobby and the pause menu list them, the server knows their names, the tests go
// through them). Their models: public/assets/driver/ (its CREDITS.md), loaded as they are needed (render/DriverAssets.js).

/** By id: the name on the card, his or her model (named by its content: the server lets the browser keep it for good). */
export const DRIVERS = {
  arjun: { name: 'Arjun', wears: 'Grey hoodie', file: 'man.glb?v=3af4681b55' },
  freya: { name: 'Freya', wears: 'Leather jacket', file: 'freya.glb?v=2c4d1016a0' },
  tomas: { name: 'Tomas', wears: 'Checked shirt', file: 'tomas.glb?v=37f3708cd1' },
  amara: { name: 'Amara', wears: 'Dark blazer', file: 'amara.glb?v=5b8ca9a373' },
  kenji: { name: 'Kenji', wears: 'Red track jacket', file: 'kenji.glb?v=8b54ad8b9d' },
  walter: { name: 'Walter', wears: 'Field vest', file: 'walter.glb?v=7c72bb6e2c' },
  nina: { name: 'Nina', wears: 'Grey T-shirt', file: 'nina.glb?v=43e4ae448c' },
  marcus: { name: 'Marcus', wears: 'Denim jacket', file: 'marcus.glb?v=7ad42b5a0c' },
  zoe: { name: 'Zoe', wears: 'Black hoodie', file: 'zoe.glb?v=04abb537bb' },
  ravi: { name: 'Ravi', wears: 'Denim shirt, cap', file: 'ravi.glb?v=23a55f8898' },
};
export const DRIVER_IDS = Object.keys(DRIVERS);
export const FIRST_DRIVER = DRIVER_IDS[0];

/** A driver's id as someone gave it (saved, or from a friend's game: any version of it), or the first one's. */
export const driverId = (id) => (typeof id === 'string' && Object.hasOwn(DRIVERS, id) ? id : FIRST_DRIVER);
