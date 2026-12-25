// What's inside a shop, by what its board outside says: the bakery's glass case, the tailor's machines, the medical shop's
// walls of small boxes, tables and benches where there's food. And what its keeper says as you come in.
// Things are lists of parts as in Interiors.js: [x, y, z, w, h, d, colour, list, round]
const BRIGHT = ['#c83a2a', '#e8b030', '#2a7ac8', '#3aa04a', '#f0f0f0', '#8a3aa0', '#e87a2a', '#2a2a2a'], STEEL = '#8a8a84';

// what the keeper of each sort of shop says, after the greeting
export const SHOP_SAYS = {
  Stores: ['Rice, soap, biscuits, everything is here.', 'Give me the list, I will pack it.'], Bakery: ['The puffs are just out of the oven.', 'A cake for a birthday? Tell me the name.'], Medicals: ['Have you got the doctor\'s slip?', 'Is it for a headache, or a fever?'],
  Textiles: ['New stock came yesterday. Come, sit, I will show you.', 'A saree, or a shirt piece?'], Hotel: ['Meals or biriyani? Sit anywhere.', 'The fish curry is good today.'], Jewellery: ['Come, sit. Today\'s rate is on the board.', 'A chain, or bangles?'],
  Mobiles: ['Recharge, or is the screen broken again?', 'New phones came this week.'], Hardwares: ['Paint, pipes, nails. Tell me the size.', 'Half inch or three quarter?'], 'Tea Stall': ['Tea? Strong, or light?', 'The fritters are hot.'], Agencies: ['Wholesale only, but come, sit.'],
  Fancy: ['A gift, is it? For whom?', 'Bangles are at the back, all sizes.'], Traders: ['Rice by the sack or by the kilo, as you like.', 'Smell this pepper. From Wayanad.'], Vegetables: ['All fresh, it came at five this morning.', 'Take the beans, they are good today.'],
  Tailors: ['Stitching, or altering?', 'Everything is promised for Friday. Which Friday, I don\'t say.'], Studio: ['Passport photo? Five minutes.', 'Comb your hair first, the mirror is there.'], Electricals: ['Fan, bulb or wire?', 'Is the fuse gone again?'],
  Footwear: ['Which size? Sit, try it on.', 'Leather, or rubber for the rain?'], 'Cool Bar': ['Lime soda, or a sharbat?', 'It\'s hot out. Something cold?'], 'Book Stall': ['School books are on the left.', 'The new weekly came today.'], Furniture: ['All teak. Knock on it, you will hear.', 'We deliver to the house.'],
  Opticals: ['Sit, read the last line for me.', 'Broken frame? Let me see it.'], Tyres: ['A puncture? Ten minutes.', 'Your front ones are finished, I can see from here.'], 'Auto Spares': ['Which model, which year?', 'Original or local?'], Travels: ['Where to? Bangalore bus is full tonight.', 'Ticket, or visa?'],
  Chips: ['Taste one, still warm.', 'Quarter kilo, or half?'], Restaurant: ['Table for how many?', 'Biriyani is ready.'], Saloon: ['Cutting or shaving? Sit, sit.', 'Five minutes, only one before you.'], 'Umbrella Mart': ['The monsoon doesn\'t wait. Three fold, or the long one?'],
  'Fish Stall': ['Mackerel and sardine, this morning\'s.', 'Shall I clean it for you?'], Printers: ['Wedding cards, or a notice?'], Computers: ['Printout, or repair?', 'Did you save it first?'], Handlooms: ['Kannur bedsheets, the real ones. Feel this.'],
};

// the things that stand in a shop of sort `front`: [what, how often, 'wall' or 'centre'], in the order they're placed
export function shopFit(front, type, { rnd, pick, hex, wood, chair, shelf, crates, sacks, fridge, desk, cabinet, sofa, bed, almirah, showcase, basin }) {
  const range = (a, b) => a + rnd() * (b - a);
  // a rack 1.6 m wide: put(k, y) fills shelf k, whose board is at y
  const rack = (put, col = STEEL, n = 4) => {
    const P = [[0, 0, 0.22, 1.6, 0.06, 0.45, col], [-0.78, 0, 0.22, 0.04, 2.0, 0.45, col], [0.78, 0, 0.22, 0.04, 2.0, 0.45, col], [0, 0, 0.02, 1.6, 2.0, 0.03, '#a0a098']], gap = 1.95 / n;
    for (let k = 0; k < n; k++) { const y = 0.06 + k * gap; if (k) P.push([0, y - 0.03, 0.22, 1.56, 0.03, 0.43, col]); put(P, y, gap - 0.05); }
    return { w: 1.6, d: 0.45, h: 2.0, parts: P };
  };
  // along a shelf: things a..b wide, h0..h1 high
  const row = (P, y, a, b, h0, h1, d, cols, top, kind = 'pack') => { for (let x = -0.72; x < 0.7 - a;) { const w = Math.min(range(a, b), 0.72 - x), h = range(h0, h1), c = pick(cols); P.push([x + w / 2, y, 0.24, w * 0.9, h, d, c, undefined, null, kind]); if (top) P.push([x + w / 2, y + h, 0.24, w * 0.6, 0.02, d * 0.6, pick(top)]); x += w; } };
  const folded = (P, y, room, cols) => { for (let x = -0.56; x < 0.7; x += 0.37) { const n = Math.floor(range(2, room / 0.055)); for (let k = 0; k < n; k++) P.push([x, y + k * 0.055, 0.23, 0.33, 0.05, 0.32, pick(cols), undefined, 'soft', rnd() < 0.4 ? 'fold' : 'cloth', 0.02]); } };
  const CLOTH = ['#a82038', '#e0a030', '#2a6a4a', '#304a90', '#f0e8d8', '#7a2a6a', '#d86a3a', '#4a8a9a', '#d8c090', '#202428'];
  // a glass case at waist height with what's in it; lit
  const glass = (fill, col = wood) => { const P = [[0, 0, 0.3, 1.8, 0.45, 0.6, col], [0, 0.45, 0.02, 1.8, 0.6, 0.03, '#d8d8d4'], [0, 1.05, 0.3, 1.84, 0.03, 0.62, '#c8d4d8'], [0, 0.75, 0.24, 1.72, 0.015, 0.4, '#d8e4e8'], [-0.9, 0.45, 0.3, 0.03, 0.62, 0.6, '#9aa4a8'], [0.9, 0.45, 0.3, 0.03, 0.62, 0.6, '#9aa4a8']]; for (const y of [0.46, 0.77]) for (let x = -0.78; x < 0.8; x += 0.2) fill(P, x, y); return { w: 1.86, d: 0.62, h: 1.08, parts: P }; };
  // a table with a bench either side, a steel tumbler or two on it
  const eat = () => { const P = [[0, 0.73, 0.75, 1.15, 0.04, 0.62, '#d8d4c8'], [-0.5, 0, 0.75, 0.05, 0.73, 0.5, STEEL], [0.5, 0, 0.75, 0.05, 0.73, 0.5, STEEL]]; for (const z of [0.2, 1.3]) P.push([0, 0.42, z, 1.1, 0.05, 0.28, wood], [-0.45, 0, z, 0.05, 0.42, 0.24, wood], [0.45, 0, z, 0.05, 0.42, 0.24, wood]); for (const [x, z] of [[-0.3, 0.62], [0.25, 0.88]]) if (rnd() < 0.7) P.push([x, 0.77, z, 0.07, 0.11, 0.07, '#c8ccd0', undefined, true]);
    // (a meal on a leaf: rice, a curry or two, a pappadam)
    for (const x of [-0.27, 0.27]) for (const s of [-1, 1]) if (rnd() < 0.55) { const z = 0.75 + s * 0.19; P.push([x, 0.77, z, 0.36, 0.005, 0.2, '#ffffff', undefined, null, 'leaf'], [x, 0.772, z + s * 0.03, 0.15, 0.045, 0.12, '#f6f2e6', undefined, 'soft', 'plain', 0.022], [x - 0.12, 0.774, z - s * 0.03, 0.07, 0.016, 0.06, pick(['#c86a20', '#a83a1c', '#d8a030']), undefined, 'soft', 'plain', 0.008], [x + 0.11, 0.774, z - s * 0.04, 0.06, 0.016, 0.05, pick(['#6a8a3a', '#e8dcb0', '#8a4a2a']), undefined, 'soft', 'plain', 0.008], [x + 0.13, 0.774, z + s * 0.04, 0.085, 0.006, 0.085, '#e8c070', undefined, true]); } P.push([0.05, 0.77, 0.75, 0.08, 0.2, 0.08, '#7ab0c8', undefined, true]); return { w: 1.2, d: 1.5, h: 0.78, parts: P, seats: [[-0.27, 0.2, 0, 0.47], [0.27, 0.2, 0, 0.47], [-0.27, 1.3, Math.PI, 0.47], [0.27, 1.3, Math.PI, 0.47]] }; };
  const mirror = (w = 1.1) => ({ decor: true, w, d: 0.05, h: 2, solidH: 0, parts: [[0, 0.95, 0.015, w, 0.95, 0.03, wood], [0, 1.0, 0.032, w - 0.08, 0.85, 0.005, '#b4c8d2']] });
  const board = (w, h, y, cols) => ({ decor: true, w, d: 0.04, h: y + h, solidH: 0, parts: [[0, y, 0.015, w, h, 0.03, cols[0]], [0, y + h * 0.62, 0.032, w * 0.8, h * 0.14, 0.004, cols[1]], [0, y + h * 0.36, 0.032, w * 0.7, h * 0.08, 0.004, cols[1]], [0, y + h * 0.18, 0.032, w * 0.75, h * 0.08, 0.004, cols[1]]] });
  const menu = () => ({ decor: true, w: 0.95, d: 0.04, h: 2.05, solidH: 0, parts: [[0, 1.05, 0.015, 0.95, 0.95, 0.03, '#5a3c26'], [0, 1.09, 0.032, 0.87, 0.87, 0.004, '#ffffff', undefined, null, 'menu']] });
  // open sacks, crates tipped to the front with what's in them on top
  const open = (cols) => { const P = []; for (let k = 0; k < 3; k++) P.push([-0.5 + k * 0.5, 0, 0.3, 0.44, 0.52, 0.44, '#cfc09a', undefined, true], [-0.5 + k * 0.5, 0.5, 0.3, 0.38, 0.05, 0.38, pick(cols), undefined, true]); return { w: 1.5, d: 0.6, h: 0.56, parts: P }; };
  const heap = (cols, base = '#8a6a40') => { const P = [[0, 0, 0.35, 1.5, 0.5, 0.65, base]]; for (let k = 0; k < 3; k++) { const x = -0.5 + k * 0.5, c = pick(cols); P.push([x, 0.5, 0.35, 0.46, 0.12, 0.6, '#a5825a']); for (let j = 0; j < 9; j++) P.push([x - 0.14 + (j % 3) * 0.14, 0.6, 0.16 + Math.floor(j / 3) * 0.18, 0.12, range(0.05, 0.1), 0.14, c]); } return { w: 1.55, d: 0.7, h: 0.72, parts: P }; };
  const tyres = () => { const P = [], n = 3 + Math.floor(rnd() * 3); for (let k = 0; k < n; k++) P.push([0, k * 0.21, 0.34, 0.64, 0.2, 0.64, '#17181a', undefined, true], [0, k * 0.21 + 0.195, 0.34, 0.36, 0.008, 0.36, k === n - 1 ? '#050505' : '#17181a', undefined, true]); return { w: 0.68, d: 0.68, h: n * 0.21, parts: P }; };
  const machine = () => ({ w: 1.1, d: 1.05, h: 1.0, solidH: 0.8, parts: [[0, 0.72, 0.28, 1.05, 0.04, 0.5, wood], [-0.45, 0, 0.28, 0.05, 0.72, 0.42, '#2a2c30'], [0.45, 0, 0.28, 0.05, 0.72, 0.42, '#2a2c30'], [0, 0.1, 0.28, 0.5, 0.03, 0.3, '#2a2c30'], [0.05, 0.76, 0.26, 0.42, 0.06, 0.17, '#141416'], [0.2, 0.82, 0.26, 0.09, 0.2, 0.12, '#141416'], [0.03, 0.96, 0.26, 0.36, 0.09, 0.1, '#141416'], [-0.12, 0.84, 0.26, 0.05, 0.14, 0.06, '#c8a040'], [-0.3, 0.77, 0.32, 0.36, 0.03, 0.3, pick(CLOTH)], [0, 0.42, 0.82, 0.36, 0.05, 0.34, wood], [-0.13, 0, 0.82, 0.04, 0.42, 0.28, wood], [0.13, 0, 0.82, 0.04, 0.42, 0.28, wood]] });
  const rail = () => { const P = [[-0.78, 0, 0.28, 0.04, 1.65, 0.04, STEEL], [0.78, 0, 0.28, 0.04, 1.65, 0.04, STEEL], [0, 1.63, 0.28, 1.6, 0.035, 0.035, STEEL]]; for (let x = -0.68; x < 0.72; x += 0.12) P.push([x, range(0.62, 0.8), 0.28, 0.055, 0, 0.42, pick(CLOTH), undefined, 'soft', rnd() < 0.5 ? 'fold' : 'cloth', 0.02]); for (const p of P) if (p[4] === 0) p[4] = 1.62 - p[1]; return { w: 1.65, d: 0.55, h: 1.66, parts: P }; };
  const barber = () => ({ w: 0.7, d: 1.2, h: 1.1, solidH: 0.8, parts: [[0, 0, 0.75, 0.42, 0.05, 0.42, '#b0b4b8', undefined, true], [0, 0.05, 0.75, 0.1, 0.36, 0.1, '#b0b4b8', undefined, true], [0, 0.41, 0.75, 0.54, 0.12, 0.52, '#8a1c20'], [0, 0.53, 1.0, 0.5, 0.56, 0.1, '#8a1c20'], [-0.3, 0.6, 0.78, 0.07, 0.06, 0.45, '#2a2a2c'], [0.3, 0.6, 0.78, 0.07, 0.06, 0.45, '#2a2a2c'], [0, 0.8, 0.12, 0.7, 0.04, 0.24, '#e8e4dc'], [-0.2, 0.84, 0.12, 0.05, 0.16, 0.05, '#3a8ac0', undefined, true], [0.02, 0.84, 0.12, 0.05, 0.12, 0.05, '#c84a4a', undefined, true]] });
  const pc = () => { const d = desk(); d.parts = d.parts.filter((p) => p[1] < 0.75).concat([[0, 0.76, 0.18, 0.5, 0.34, 0.04, '#121316'], [0, 0.79, 0.205, 0.45, 0.27, 0.005, '#2a5a9a'], [0, 0.76, 0.42, 0.4, 0.02, 0.14, '#d8d8d4'], [0.46, 0.3, 0.3, 0.18, 0.4, 0.42, '#1c1e22']]); d.h = 1.1; return d; };
  const screen = () => ({ w: 2.0, d: 0.7, h: 2.2, solidH: 0.4, parts: [[0, 0, 0.05, 1.9, 2.2, 0.03, pick(['#5a7aa8', '#8a9aa8', '#7a5a4a'])], [0, 0.0, 0.36, 1.9, 0.012, 0.6, '#8a94a0'], [-0.92, 0, 0.56, 0.04, 1.8, 0.04, '#1a1a1c'], [-0.92, 1.7, 0.56, 0.42, 0.42, 0.12, '#f4f4f0']] });
  const box = (cols) => rack((P, y, room) => row(P, y, 0.09, 0.2, 0.1, room - 0.1, 0.3, cols));
  const medicine = () => rack((P, y) => { row(P, y, 0.05, 0.1, 0.07, 0.15, 0.16, ['#f4f4f0', '#e8f0f4', '#cfe4d4', '#f0d8d4', '#d8e0f4', '#f4ecc8', '#ffffff'], ['#c83a2a', '#2a7ac8', '#2a9a5a'], 'med'); }, '#e4e8e6', 6);
  const cloth = () => rack((P, y, room) => folded(P, y, room, CLOTH), wood, 4);
  const books = () => rack((P, y, room) => { for (let x = -0.73; x < 0.72;) { const w = range(0.02, 0.05); P.push([x + w / 2, y, 0.2, w * 0.92, range(0.2, Math.min(0.3, room)), 0.2, pick(['#2a4a8a', '#8a2a2a', '#2a6a4a', '#d8c8a0', '#e8e4da', '#5a3a6a', '#d08030', '#303438']), undefined, null, 'spine']); x += w; } }, wood, 5);
  const shoes = () => rack((P, y) => { for (let x = -0.58; x < 0.7; x += 0.39) { const c = pick(['#e8e4da', '#b83a2a', '#2a4a8a', '#d89a3a']); P.push([x, y, 0.22, 0.34, 0.11, 0.3, c]); if (rnd() < 0.7) { const s = pick(['#2a1c14', '#6a4428', '#16181c', '#a03a3a']); for (const q of [-0.07, 0.07]) P.push([x + q, y + 0.11, 0.24, 0.085, 0.06, 0.25, s]); } } }, STEEL, 5);
  const tins = () => rack((P, y) => { for (let x = -0.62; x < 0.7; x += range(0.2, 0.28)) { const c = pick(['#2a5ab0', '#c83030', '#e0a020', '#3a8a4a', '#e8e8e4']); P.push([x, y, 0.22, 0.18, 0.2, 0.18, '#d4d6d8', undefined, true], [x, y + 0.05, 0.22, 0.186, 0.1, 0.186, c, undefined, true]); } });
  const jars = () => rack((P, y) => { for (let x = -0.64; x < 0.7; x += 0.19) { P.push([x, y, 0.22, 0.15, 0.2, 0.15, pick(['#d8a040', '#c87830', '#e8d090', '#8a4a20', '#e0b060', '#b03a30']), undefined, true], [x, y + 0.2, 0.22, 0.13, 0.03, 0.13, pick(['#c83030', '#2a7a4a', '#e8e4da']), undefined, true]); } }, wood, 5);
  const spool = () => rack((P, y) => { for (let x = -0.6; x < 0.7; x += 0.27) if (rnd() < 0.5) P.push([x, y, 0.22, 0.22, 0.1, 0.22, pick(['#c83030', '#2a2a2c', '#e0b030', '#2a7a4a', '#2a5ab0']), undefined, true]); else P.push([x, y, 0.22, 0.22, range(0.14, 0.3), 0.26, pick(['#e8e4da', '#f0c030', '#2a5ab0', '#d8dce0'])]); });
  const CAKE = ['#f4e4c0', '#6a3a20', '#e8b0a8', '#d89a50', '#f8f4ec', '#c8783a'], cakes = () => glass((P, x, y) => { const c = pick(CAKE); P.push([x, y, 0.28, 0.14, range(0.05, 0.11), 0.24, c]); if (rnd() < 0.4) P.push([x, y + 0.1, 0.28, 0.03, 0.03, 0.03, '#c02030']); });
  const gold = () => glass((P, x, y) => { P.push([x, y, 0.28, 0.17, 0.02, 0.32, '#6a1020'], [x, y + 0.02, 0.24, 0.1, 0.02, 0.1, '#e8b830', undefined, true], [x, y + 0.02, 0.38, 0.12, 0.015, 0.03, '#f0c848']); }, '#5a3018');
  const phones = () => glass((P, x, y) => { P.push([x, y, 0.28, 0.08, 0.13, 0.02, '#14161a'], [x, y + 0.01, 0.292, 0.07, 0.11, 0.004, pick(['#3a7ac8', '#c84a8a', '#4aa87a', '#e0a030'])]); }, '#d8dce0');
  const frames = () => glass((P, x, y) => { const c = pick(['#1a1a1c', '#7a3a1a', '#b08a30', '#3a4a7a']); for (const q of [-0.035, 0.035]) P.push([x + q, y + 0.02, 0.3, 0.05, 0.035, 0.01, c]); P.push([x, y + 0.045, 0.3, 0.12, 0.01, 0.012, c]); }, '#e8e8e4');
  const Q = [], put = (it, n = 1, where = 'wall') => { for (let k = 0; k < n; k++) Q.push([it, where]); }, sit = (n) => put(() => chair(pick(['#f2f2ee', '#c83030', '#2a5ab0', '#3a8a4a'])), n);
  const key = type === 'Opticals' ? 'optic' : type === 'Travels' || type === 'Printers' || type === 'Agencies' ? 'office' : type === 'Cool Bar' ? 'cool' : type === 'Chips' ? 'chips' : front;
  switch (key) {
    case 'bakery': put(cakes, 2); put(jars, 2); put(fridge); put(cakes); put(() => shelf(true)); break;
    case 'cool': put(fridge, 2); put(jars, 2); put(eat, 2); put(() => heap(['#e8902a', '#d83a2a', '#a8c030', '#f0c840'])); break;
    case 'chips': put(cakes); put(jars, 4); put(() => open(['#e8c040', '#d8a030'])); put(eat); break;
    case 'medical': put(medicine, 6); put(fridge); put(() => board(0.6, 0.8, 1.2, ['#f4f8f6', '#2a9a5a'])); sit(1); break;
    case 'cloth': put(cloth, 6); put(rail, 2); put(mirror, 1); sit(2); break;
    case 'hotel': put(eat, 6); put(basin); put(fridge); put(cakes); put(menu); break;
    case 'tea': put(eat, 3); put(jars, 2); put(cakes); put(menu); break;
    case 'gold': put(gold, 4); put(mirror, 2); put(almirah); sit(3); break;
    case 'mobile': if (type === 'Computers') { put(pc, 3); sit(2); put(() => box(['#e8e8e4', '#d8dce0', '#2a3a5a', '#c8b48a']), 2); } else { put(phones, 3); put(() => box(['#f0f0f0', '#2a2a2c', '#3a7ac8', '#e8e0d0', '#c83a2a']), 2); sit(2); } put(() => board(0.6, 0.85, 1.1, ['#2a5ab0', '#ffffff'])); break;
    case 'hardware': if (type === 'Auto Spares') { put(() => box(['#c8a040', '#2a4a8a', '#c83030', '#e8e4da']), 4); put(tyres, 2); put(tins, 2); } else { put(tins, 4); put(spool, 2); put(crates); put(sacks); } break;
    case 'office': put(pc, 2); put(cabinet, 2); sit(3); if (type === 'Agencies') { put(crates, 2); put(() => box(['#c8a878', '#b89868', '#d8b888']), 2); } else put(() => board(0.9, 0.65, 1.2, [type === 'Travels' ? '#3a8ac0' : '#f0e4d0', type === 'Travels' ? '#f0e8c0' : '#a02a4a'])); break;
    case 'fancy': if (type === 'Umbrella Mart') { put(rail, 2); put(() => box(['#1c1c20', '#2a3a6a', '#7a2030', '#2a5a4a']), 4); } else { put(() => box(['#e84a8a', '#4ac0d8', '#f0d040', '#8a4ad0', '#f08030', '#60c860']), 5); put(phones); put(mirror); } break;
    case 'sacks': put(() => open(['#f4ecd8', '#b03020', '#d8a020', '#5a3a20', '#e8d8b0', '#2a2420']), 3); put(sacks, 3); put(jars, 2); break;
    case 'veg': put(() => heap(['#3a8a3a', '#d83a2a', '#e8902a', '#7a3a7a', '#e8d080', '#8ab040']), 5); put(crates, 2); put(sacks); break;
    case 'fish': put(() => heap(['#a8b8c0', '#c0ccd4', '#d8a8a0', '#8a9aa8'], '#d8e4e8'), 4); put(crates, 2); put(basin); break;
    case 'tailor': put(machine, 2); put(rail, 2); put(cloth, 2); put(mirror); sit(1); break;
    case 'studio': put(screen); put(pc); put(() => board(0.7, 0.55, 1.35, ['#6a4a2a', '#c8a878']), 3); put(mirror); sit(2); break;
    case 'optic': put(frames, 3); put(() => board(0.55, 0.9, 1.05, ['#f8f8f4', '#1a1a1c'])); put(mirror, 2); sit(2); put(cabinet); break;
    case 'electric': put(spool, 4); put(() => box(['#e8e4da', '#f0c030', '#2a5ab0', '#d8dce0']), 2); break;
    case 'shoes': put(shoes, 6); sit(2); put(() => mirror(0.5)); break;
    case 'books': put(books, 6); put(() => heap(['#e8e4da', '#d8c8a0', '#c0d0e0'], wood)); break;
    case 'wood': put(() => sofa(hex(pick(['#7a3a2a', '#3a4a6a', '#6a6a4a'])))); put(bed); put(almirah, 2); put(showcase, 2); put(desk); sit(2); break;
    case 'tyres': put(tyres, 6); put(tins); put(crates); break;
    case 'saloon': put(barber, 3); put(mirror, 3); put(basin); sit(2); break;
    default: put(() => shelf(true), 7); put(sacks); sit(1);
  }
  return Q;
}
