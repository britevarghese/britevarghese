// Whose number plate is what (render/Plates.js draws them): pure, so that every machine reckons the same.
/** The worlds with plates of their own (world/maps/world.js ids). */
export const PLATED = new Set(['dunes']);
// (the letters Dubai gives to private cars, less those read as figures; and Abu Dhabi's categories)
const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ', CATEGORIES = [1, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 21, 50];

/** Whose plate is what: { emirate: 'dubai' | 'abudhabi', code, number }, always the same for the same words; null in a world without them. */
export function plateOf(who, worldId) {
  if (!PLATED.has(worldId)) return null;
  let h = 2166136261; for (const c of String(who)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  const next = () => { h = Math.imul(h ^ (h >>> 15), 2246822519); h = Math.imul(h ^ (h >>> 13), 3266489917); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  next(); const dubai = next() < 0.5, code = dubai ? LETTERS[Math.floor(next() * LETTERS.length)] : String(CATEGORIES[Math.floor(next() * CATEGORIES.length)]);
  return { emirate: dubai ? 'dubai' : 'abudhabi', code, number: String(10000 + Math.floor(next() * 89999)) };
}

/** A plate's size (m): [across, up]. */
export const plateSize = (plate, short) => (short ? [0.335, 0.155] : [plate.emirate === 'dubai' ? 0.55 : 0.52, 0.11]);
