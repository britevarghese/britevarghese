// Where to drive: each world's photograph, colours and what it asks of a truck, and the page they are chosen on: every world
// as a picture of it (public/assets/ui/regions, taken in the game: tools/regionpics.cjs), and under the one picked a picture
// of each of its maps.
import { WORLDS, WORLD_DEFS } from '../world/maps/world.js';
import { GRADES } from '../world/Obstacles.js';

/** What a world is like at a glance: the kind of ground there, what to fit, and (kaadu, the plains) who lives there. */
export const LOOK = {
  wilds: { kind: 'Bog, forest, slickrock, fell', chips: ['Mud', 'Rock', 'Fords', 'Snow on top'], fit: 'Mud-terrain or all-terrain' },
  ultra: { kind: 'Hill forest in the rains', chips: ['Bottomless mud', 'Clay', 'Always raining'], fit: 'Mud tyres, a lift and a winch' },
  frost: { kind: 'Ice and deep snow', chips: ['Ice', 'Powder', 'Glacier', 'Blizzards'], fit: 'Winter tyres, studs or chains' },
  dunes: { kind: 'Dunes, salt and stone', chips: ['Dunes', 'Salt flat', 'Wadi', 'Sandstorms'], fit: 'Sand tyres, let down to 12 psi' },
  kaadu_forest: { kind: 'Living rainforest', chips: ['Wild animals', 'River', 'Clay', 'Bamboo'], fit: 'All-terrain or mud-terrain',
    sights: [['elephants', 'Elephants', 'Two herds and an old tusker. They cross where they always have.'], ['tigers', 'Tigers', 'The tigress at Tiger Rock has two cubs this year.'], ['chital', 'Chital', 'In the glades at first light, one of them always looking up.'], ['gaur', 'Gaur', 'A tonne of wild cattle that is in no hurry.'], ['langurs', 'Langurs', 'They see the leopard first, and tell everyone.']] },
  himal: { short: 'Norbu La', kind: 'Himalayan high pass', chips: ['Cliff roads', 'Hairpins', 'Landslides', 'Thin air'], fit: 'All-terrain, and a turbo if you have one' },
  volcano: { short: 'Cinderback', kind: 'Live volcano', chips: ['Running ash', 'Lava', 'Hot springs', 'Ashfall'], fit: 'All-terrain, let down to 15 psi' },
  tidal: { short: 'Slackwater', kind: 'Mangroves and the tide', chips: ['Tide in and out', 'Grey mud', 'Plank bridges', 'Crocodiles'], fit: 'Mud-terrain, a snorkel, and a watch' },
  mine: { short: 'Goliath', kind: 'Working open-pit mine', chips: ['Haul trucks', 'Ten steps down', 'Dust', 'Floodlit nights'], fit: 'All-terrain or rock tyres' },
  savanna: { short: 'Ngurumo', kind: 'Plains and a dry river', chips: ['Herds and lions', 'Tall grass', 'Black cotton soil', 'Thunderstorms'], fit: 'All-terrain; mud tyres when it rains',
    sights: [['lions', 'Lions', 'The Kopje pride: three cubs, and their father asleep on the warm side of the rock.'], ['giraffes', 'Giraffes', 'They see you from two kilometres off and go on chewing.'], ['zebras', 'Zebras', 'With the gnu, for the company: more eyes, more ears.'], ['gnu', 'Gnu', 'They go where it has rained, and they all go at once.'], ['buffalo', 'Buffalo', 'The old bulls do not run from anything. Nor for anything.']] },
  crawl: { short: 'Inchworm', kind: 'Granite, at walking pace', chips: ['Boulders', 'Ledges', 'Seven painted lines', 'Low range'], fit: 'Rock tyres at 10 psi, lockers, a lift' },
  highway: { short: 'Cape Meridian', kind: 'Highways, coast to desert', chips: ['Four-lane ring', 'Traffic', 'Police pursuits', 'Mountain pass'], fit: 'A sports car; the presets Track day or Flat out' },
  world: { short: 'Coast to Snow', kind: 'Coast, hills and passes', chips: ['Roads', 'Towns', 'Ghats', 'Every kind of trail'], fit: 'Anything with wheels' },
};
const PICS = 'assets/ui/regions/';
/** The photograph of a world (large), or of one of its maps. */
export const worldPicture = (id) => `${PICS}${id}.webp`;
export const mapPicture = (id) => `${PICS}map-${id}.webp`;

const stats = new Map();
/** What there is in a world: { maps, tracks, km, races, hard (its hardest grade) }. */
export function worldStats(id) {
  if (stats.has(id)) return stats.get(id);
  const s = { maps: WORLDS[id].length, tracks: 0, km: 0, races: (WORLD_DEFS[id].races || []).length, hard: 1 };
  for (const { map: M } of WORLDS[id]) {
    s.races += (M.races || []).length;
    for (const t of M.trails || []) { s.tracks++; s.hard = Math.max(s.hard, t.hard || 1); for (let i = 1; i < t.points.length; i++) s.km += Math.hypot(t.points[i][0] - t.points[i - 1][0], t.points[i][1] - t.points[i - 1][1]) / 1000; }
  }
  stats.set(id, s); return s;
}
/** The pages in a world's shades (css :root[data-world]). */
export function wear(id) { document.documentElement.dataset.world = id; }

/** Two pictures one over the other, the new one coming up over the old: el holds two <img>. */
export function crossfade(el, src) {
  if (el.dataset.src === src) return; el.dataset.src = src; const [a, b] = el.children, up = a.classList.contains('up') ? b : a, down = up === a ? b : a;
  const show = () => { if (el.dataset.src !== src) return; up.classList.add('up'); down.classList.remove('up'); };
  up.onload = show; up.onerror = () => up.classList.remove('up'); up.src = src; if (up.complete && up.naturalWidth) show();
}

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

export class RegionsPage {
  /** el: the page's element (index.html #regions); onPick(id): one was picked; onDrive(): off to it. */
  constructor(el, { onPick, onDrive, onClose }) {
    this.el = el; this.onPick = onPick; this.open = false;
    el.innerHTML = `<div class="page-photo rg-photo"><img alt=""><img alt=""></div><div class="page-shade"></div>
      <header class="page-top"><button class="page-back" data-close aria-label="Back"><svg class="ic"><use href="#i-chevl"/></svg></button><h2>Choose where to drive</h2><span class="page-sub">${Object.keys(WORLDS).length} worlds, ${Object.values(WORLDS).reduce((n, w) => n + w.length, 0)} maps</span></header>
      <div class="rg-tiles" role="radiogroup" aria-label="World"></div>
      <section class="rg-detail"><div class="rg-about"></div><div class="rg-maps"></div></section>`;
    this.tiles = el.querySelector('.rg-tiles'); this.photo = el.querySelector('.rg-photo'); this.about = el.querySelector('.rg-about'); this.maps = el.querySelector('.rg-maps');
    for (const id of Object.keys(WORLD_DEFS)) {
      const M = WORLD_DEFS[id], b = document.createElement('button'); b.className = 'rg-tile'; b.dataset.id = id; b.setAttribute('role', 'radio');
      b.innerHTML = `<img src="${worldPicture(id)}" alt="" loading="lazy" draggable="false"><span class="rg-cap"><small>${esc(LOOK[id]?.kind || '')}</small><b>${esc(M.name)}</b></span>${M.level ? `<em class="map-level">${esc(M.level)}</em>` : ''}`;
      b.onclick = () => { if (this.id === id) return; this.onPick(id); this.show(id); }; b.ondblclick = () => onDrive?.(); this.tiles.append(b);
    }
    el.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) { this.hide(); onClose?.(); } if (e.target.closest('[data-drive]')) { this.hide(); onClose?.(); } });
    // (up and down: the one nearest above or below, whatever width they are)
    const beside = (dy) => {
      const B = [...this.tiles.children], a = B.find((b) => b.dataset.id === this.id), mid = (b) => b.offsetLeft + b.offsetWidth / 2, there = B.filter((b) => (b.offsetTop - a.offsetTop) * dy > 4); if (!there.length) return null;
      const top = dy * Math.min(...there.map((b) => b.offsetTop * dy)); return there.filter((b) => Math.abs(b.offsetTop - top) < 4).sort((x, y) => Math.abs(mid(x) - mid(a)) - Math.abs(mid(y) - mid(a)))[0].dataset.id;
    };
    this.key = (e) => {
      if (!this.open) return; if (e.key === 'Escape') { e.preventDefault(); this.hide(); onClose?.(); return; }
      const L = Object.keys(WORLD_DEFS), i = L.indexOf(this.id), to = { ArrowRight: () => L[i + 1], ArrowLeft: () => L[i - 1], ArrowDown: () => beside(1), ArrowUp: () => beside(-1) }[e.key]?.();
      if (to) { e.preventDefault(); this.onPick(to); this.show(to); this.tiles.children[L.indexOf(to)].focus(); }
    };
    addEventListener('keydown', this.key);
  }

  show(id) {
    const M = WORLD_DEFS[id], L = LOOK[id] || {}, s = worldStats(id); this.id = id; this.open = true; this.el.classList.remove('hidden');
    for (const b of this.tiles.children) { const on = b.dataset.id === id; b.classList.toggle('sel', on); b.setAttribute('aria-checked', on); }
    crossfade(this.photo, worldPicture(id));
    this.about.innerHTML = `<h3>${esc(M.name)}</h3><p>${esc(M.blurb)}</p>
      <dl><div><dt>Maps</dt><dd>${s.maps}</dd></div><div><dt>Track</dt><dd>${Math.round(s.km)} km</dd></div><div><dt>Races</dt><dd>${s.races}</dd></div><div><dt>Hardest</dt><dd>${esc(GRADES[s.hard]?.name || 'Easy')}</dd></div></dl>
      ${L.fit ? `<p class="rg-fit"><svg class="ic"><use href="#i-tyre"/></svg><span><small>What to fit</small>${esc(L.fit)}</span></p>` : ''}
      <button class="primary big" data-drive>Choose ${esc(M.name)}</button>`;
    this.maps.innerHTML = WORLDS[id].map(({ id: m, map }) => `<figure class="rg-map"><img src="${mapPicture(m)}" alt="" loading="lazy" draggable="false"><figcaption><b>${esc(map.name)}</b><span>${esc(map.blurb || '')}</span></figcaption></figure>`).join('')
      + (L.sights || []).map(([pic, name, text]) => `<figure class="rg-map"><img src="${PICS}sight-${pic}.webp" alt="" loading="lazy" draggable="false"><figcaption><b>${esc(name)}</b><span>${esc(text)}</span></figcaption></figure>`).join('');
    this.maps.scrollLeft = 0;
  }
  hide() { this.open = false; this.el.classList.add('hidden'); }
  dispose() { removeEventListener('keydown', this.key); this.el.innerHTML = ''; }
}
