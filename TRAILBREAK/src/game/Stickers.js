// What a car wears over its paint: a design in two colours, a number, a few words. Pure: as a short code it is kept for each car (settings.looks), sent to friends (server/rooms.js knows its form too) and
// read back; render/Stickers.js draws it.
//
//   design-colour-colour-style-number-WORDS     e.g. 5-f2f0ea-c9382b-1-27-NIGHT OWLS
//
// And how old its paint looks (WEAR): twenty a step on the design's number, 45 is a used car with design 5.

/** The designs, by number (0: none): what each is called. */
export const DESIGNS = ['None', 'Twin stripes', 'One wide stripe', 'Off-centre', 'Side band', 'Rising blades', 'Two-tone', 'Rally bars', 'Chequered tail', 'Sunrise', 'Contour lines', 'Camouflage', 'Mountains'];
/** How old it looks: as it left the works, and then chipped, faded and rusty (how much: render/TruckModel.js uWorn). */
export const WEAR = ['New', 'Used', 'Worn', 'Rusty'], WEAR_K = [0, 0.45, 0.72, 1];
/** How a number is worn (0: none). */
export const NUMBERS = ['No number', 'On a disc', 'Plain', 'On a plate'];
export const INKS = ['#f2f0ea', '#15171a', '#c9382b', '#e8792b', '#f2b632', '#3f8f4f', '#1f7a8c', '#2f62c9', '#14264d', '#7b3fa0', '#8a5a35', '#b9bdc0'];
export const WORDS = 16;
/** The paints under it: in the garage and in the lobby. */
export const PAINTS = ['#b5532c', '#3d6b8c', '#6b7d3e', '#c9a227', '#8c2f2f', '#e6e1d3', '#2f4f3a', '#4a4a4a', '#f4f4f1', '#121315', '#a9adb0', '#d8231c', '#1d4fa8', '#e8791e', '#c2a878', '#5a2a5e'];
export const PAINT_NAMES = ['Rust orange', 'Steel blue', 'Olive green', 'Mustard yellow', 'Dark red', 'Cream', 'Forest green', 'Graphite', 'White', 'Black', 'Silver', 'Signal red', 'Royal blue', 'Bright orange', 'Sand', 'Plum'];
export const INK_NAMES = ['White', 'Black', 'Red', 'Orange', 'Yellow', 'Green', 'Teal', 'Blue', 'Navy', 'Purple', 'Brown', 'Silver'];

const FORM = /^(\d{1,2})-([0-9a-f]{6})-([0-9a-f]{6})-([0-3])-(\d{0,3})-([A-Z0-9 .!&'-]{0,16})$/;
/** Words as they can be worn: capitals, figures, a little punctuation. */
export const cleanWords = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 .!&'-]/g, '').replace(/ {2,}/g, ' ').slice(0, WORDS);

/** What a code says: { design, a, b, style, number, words }, or null: nothing worn, or no code. */
export function readLook(code) {
  const m = FORM.exec(code || ''); if (!m) return null; const n = Number(m[1]), worn = n < 20 * WEAR.length ? Math.floor(n / 20) : 0, L = { design: n < 20 * WEAR.length ? n % 20 : 0, a: `#${m[2]}`, b: `#${m[3]}`, style: m[5] ? Number(m[4]) : 0, number: m[5], words: m[6].trim() };
  if (L.design >= DESIGNS.length) L.design = 0; if (worn) L.worn = worn; return worn || L.design || L.style || L.words ? L : null;
}
/** The code of a look ('' if it is none). */
export function lookCode(L) {
  if (!L) return ''; const number = String(L.number ?? '').replace(/\D/g, '').slice(0, 3), words = cleanWords(L.words).trim(), hex = (c, d) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c.slice(1).toLowerCase() : d), style = number ? Math.min(3, Math.max(0, L.style | 0)) : 0;
  const design = L.design > 0 && L.design < DESIGNS.length ? L.design | 0 : 0; const worn = Math.min(WEAR.length - 1, Math.max(0, L.worn | 0)); return worn || design || style || words ? `${design + 20 * worn}-${hex(L.a, 'f2f0ea')}-${hex(L.b, '15171a')}-${style}-${style ? number : ''}-${words}` : '';
}
/** Whether there is anything on the paint, and not only its age. */
export const marked = (L) => !!L && !!(L.design || L.style || L.words);
/** A code as it may be used: itself, or '' for anything else. */
export const cleanLook = (code) => (typeof code === 'string' && readLook(code) ? code : '');
