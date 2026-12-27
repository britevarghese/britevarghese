// The logbook's page (I, or the pause menu): today's three challenges, how far and in what, the best of everything, the speed cameras and the badges.
import { BADGES, recordText, ALL_THREE } from '../game/Logbook.js';
import { recordName } from '../core/Feats.js';
import { truckBase } from '../physics/trucks.js';
import { escapeHtml as esc } from './HUD.js';

const icon = (n) => `<svg class="ic"><use href="#i-${n}"/></svg>`, km = (m) => (m < 9950 ? (m / 1000).toFixed(1) : Math.round(m / 1000).toLocaleString('en-US')), money = (n) => `$${n.toLocaleString('en-US')}`;
const name = (id) => { try { return truckBase(id).name; } catch { return id; } };
const num = (v, u) => (u === 'km' ? `${v < 10 ? v.toFixed(1) : Math.round(v)}` : Math.round(v * 10) / 10);

/** The page's contents (feats: core/Feats.js). */
export function logbookHtml(feats, career) {
  const B = feats.book, d = B.d, cars = Object.entries(d.km).sort((a, b) => b[1] - a[1]), day = B.day(), had = BADGES.filter((b) => d.badges[b.id]), T = feats.tally, h = Math.floor(d.secs / 3600), min = Math.floor(d.secs / 60) % 60;
  const n = (k) => d.count[k] || 0, cell = (v, l) => `<div><b>${v}</b><span>${l}</span></div>`;
  return `<section class="lb-day"><h3>${icon('sun')}Today's challenges <small>all three: ${money(ALL_THREE)} more. New ones at midnight</small></h3>${day.map((a) => { const k = Math.min(1, a.n / a.goal), far = a.goal >= 1000 && a.count !== 'bankbest'; return `<div class="lb-ask${a.paid ? ' done' : ''}"><div><b>${esc(a.text)}</b><i>${a.paid ? `${icon('trophy')}Done` : `${far ? (a.n / 1000).toFixed(1) : Math.floor(a.n)} / ${far ? a.goal / 1000 : a.goal}`}</i><em>${money(a.pay)}</em></div><p><u style="width:${(a.paid ? 1 : k) * 100}%"></u></p></div>`; }).join('')}</section>
  <section class="lb-sum">${cell(`${km(B.total)} km`, 'driven')}${cell(h ? `${h} h ${min} min` : `${min} min`, 'at the wheel')}${cell(cars.filter(([, m]) => m > 200).length, 'cars driven')}${cell(n('race'), 'races finished')}${cell(n('gold'), 'gold medals')}${cell(n('job'), 'loads brought in')}${cell(n('rescue'), 'people pulled out')}${cell(career ? `Lv. ${career.level.level}` : '-', 'driver level')}</section>
  <section class="lb-best"><h3>${icon('trophy')}Your best</h3><div>${['speed', 'jump', 'drift', 'tilt', 'climb', 'ford', 'close', 'bank'].map((k) => { const q = d.best[k]; return `<div class="${q ? '' : 'none'}"><span>${recordName(k)}</span><b>${q ? (k === 'bank' ? `${Math.round(q.v)} points` : recordText(k, q.v)) : '–'}</b><i>${q ? `${esc(name(q.truck))}${q.map ? `, ${esc(q.map)}` : ''}` : 'Not yet'}</i></div>`; }).join('')}</div></section>
  <section class="lb-cars"><h3>${icon('car')}Your cars</h3>${cars.length ? cars.slice(0, 6).map(([id, m]) => `<div><span>${esc(name(id))}</span><p><u style="width:${Math.max(2, m / cars[0][1] * 100)}%"></u></p><b>${km(m)} km</b></div>`).join('') : '<p class="dim">Drive one, and it is written here.</p>'}</section>
  <section class="lb-cams"><h3>${icon('camera')}Speed cameras here <small>${T.have} of ${T.of} stars</small></h3>${feats.cams.list.length ? feats.cams.list.map((c) => { const K = feats.kept[c.key]; return `<div><span>${esc(c.on)}</span><b class="st">${'★★★'.slice(0, K?.stars || 0)}<s>${'★★★'.slice(K?.stars || 0)}</s></b><i>${K ? `${K.v} km/h` : '–'}</i><em>${c.stars.join(' · ')}</em></div>`; }).join('') : '<p class="dim">None on this map.</p>'}</section>
  <section class="lb-badges"><h3>${icon('shield')}Badges <small>${had.length} of ${BADGES.length}</small></h3><div>${BADGES.map((b) => { const got = d.badges[b.id], [have, of, u] = b.of(d); return `<div class="${got ? 'got' : ''}" title="${esc(b.text)}">${icon(b.icon)}<b>${esc(b.name)}</b><span>${esc(b.text)}</span>${got ? '' : `<p><u style="width:${Math.min(100, have / of * 100)}%"></u></p><i>${num(Math.min(have, of), u)} / ${of}${u ? ` ${u}` : ''}</i>`}</div>`; }).join('')}</div></section>`;
}
