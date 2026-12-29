// What really stands where in Kerala's towns (OpenStreetMap; tools/kerala/build_places.py): schools, hospitals, places of worship, offices, post offices, libraries, bus stands, pumps, by name, that
// the tiles' own maps don't have; and what each shop on the map sells - so that where there's a jeweller's in Peravoor there's one here, though not by its real name.
let D = null, wait = null;
export const loadPlaces = (url) => (wait ||= fetch(url).then((r) => (r.ok ? r.json() : null)).then((d) => (D = d), () => null));
/** The places of a tile as its own map has them: [kind, decimetres east, north, name]. */
export function placesOfTile(tx, tz) { const q = D?.p[`${tx}_${tz}`]; return q ? q.split('\n').map((l) => { const [k, e, n, ...name] = l.split(','); return [+k, +e * 10, +n * 10, name.join(',')]; }) : []; }
/** Its shops: [what they sell (ShopSigns.js FRONTS), metres east, north, ...]. */
export function shopsOfTile(tx, tz) { const q = D?.s[`${tx}_${tz}`]; return q ? Int16Array.from(q.split(','), Number) : null; }

/** The nearest one within r m of (e, n) that nobody has yet: its trade, taken; -1: none. */
export function takeShop(S, used, e, n, r) { let b = -1, bd = r * r; for (let i = 0; i < S.length; i += 3) { if (used.has(i)) continue; const de = S[i + 1] - e, dn = S[i + 2] - n, d = de * de + dn * dn; if (d < bd) { bd = d; b = i; } } if (b < 0) return -1; used.add(b); return S[b]; }
