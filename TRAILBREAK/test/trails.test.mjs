// The graded trails: the obstacles planned along them (world/Obstacles.js) and the log of those driven (game/TrailLog.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, liftOf, obstacleAt, stonesOf, KINDS, GRADES, REACH_OUT } from '../src/world/Obstacles.js';
import { TrailLog, trailPay, trailKey, gradeOf, GRADE_NOTES } from '../src/game/TrailLog.js';
import { TRAIL_HARD } from '../src/world/maps/grades.js';
import { WORLDS } from '../src/world/maps/world.js';

const REGIONS = Object.values(WORLDS).flat();

const line = (hard, seed = 4021, len = 1500) => ({ hard, seed, len, width: 2.4 });
const ground = (o = {}) => () => ({ ok: true, ground: 'earth', grade: 0.04, fall: 0, woods: true, rocky: false, ...o });

test('every trail that is graded is on its map, and every map\'s grades are ones there are', () => {
  let n = 0;
  for (const [id, list] of Object.entries(TRAIL_HARD)) {
    const R = REGIONS.find((r) => r.id === id);
    assert.ok(R, id);
    for (const [name, hard] of Object.entries(list)) {
      const t = R.map.trails.find((q) => q.name === name);
      assert.ok(t && t.kind === 'trail', `${name} is a trail of ${id}`);
      assert.equal(t.hard, hard, `${name} is graded on its map`);
      assert.ok(GRADES[hard] && GRADE_NOTES[hard], `${name}: grade ${hard}`);
      n++;
    }
  }
  assert.ok(n >= 40 && Object.values(TRAIL_HARD).flatMap((l) => Object.values(l)).filter((h) => h === 5).length >= 3, `${n} graded`);
});

test('the harder a trail, the more its obstacles and the bigger; an easy one has none', () => {
  assert.equal(plan(line(1), ground()).length, 0);
  const all = [2, 3, 4, 5].map((h) => [4021, 77, 912].flatMap((s) => plan(line(h, s), ground())));
  const mean = (l) => l.reduce((a, o) => a + o.h, 0) / l.length;
  for (let i = 1; i < 4; i++) {
    assert.ok(all[i].length > all[i - 1].length, `grade ${i + 2}: ${all[i].length}, against ${all[i - 1].length}`);
    assert.ok(mean(all[i]) > mean(all[i - 1]) * 1.1, `grade ${i + 2}: ${mean(all[i]).toFixed(2)} m, against ${mean(all[i - 1]).toFixed(2)}`);
  }
  assert.ok(new Set(all[2].map((o) => o.k)).size >= 7, 'and all sorts of them');
  assert.ok(Math.max(...all[3].filter((o) => o.k === 'ledges').map((o) => o.h)) < 0.5, 'no ledge a truck on big tyres can\'t climb');
});

test('each is on ground fit for it, clear of the next, with easy going between them', () => {
  // (nothing between 400 and 520 m: a junction there; mud past 900)
  const at = (s) => ({ ok: s < 400 || s > 520, ground: s > 900 ? 'mud' : 'earth', grade: 0.02, fall: 0, woods: false, rocky: false });
  const l = plan(line(4), at);
  for (let i = 0; i < l.length; i++) {
    const o = l[i];
    assert.ok(KINDS.includes(o.k) && o.b > o.a && o.a >= 0 && o.b < 1500);
    assert.ok(o.b <= 400 || o.a >= 519, `${o.k} at ${o.a.toFixed(0)} to ${o.b.toFixed(0)} m, in the junction`);
    if (i) assert.ok(o.a - l[i - 1].b >= 9.9, 'room to line up for it');
    if (o.a > 900) assert.ok(!['ledges', 'camber', 'washout', 'twist'].includes(o.k), `${o.k} in mud`);
    assert.equal(obstacleAt(l, (o.a + o.b) / 2), o);
  }
  assert.ok(!l.some((o) => o.k === 'log' || o.k === 'corduroy'), 'no trunks where there are no woods');
  assert.equal(obstacleAt(l, 450), null);
  // the same every time it is made: the game and the map's builder each work it out
  assert.deepEqual(plan(line(4), at), l);
});

test('an obstacle meets the bed at its ends and sides, and is never a wall', () => {
  for (const o of plan(line(5, 77), ground({ rocky: true })).concat(plan(line(4, 912), ground()))) {
    for (let u = -REACH_OUT; u <= REACH_OUT; u += 0.8) {
      assert.ok(Math.abs(liftOf(o, o.a, u)) < 1e-9 && Math.abs(liftOf(o, o.b, u)) < 1e-9);
      let was = 0;
      for (let s = o.a; s <= o.b; s += 0.02) {
        const y = liftOf(o, s, u);
        assert.ok(Number.isFinite(y) && Math.abs(y) < 0.95, `${o.k}: ${y}`);
        // (a trunk's side is round: steep at its foot, no higher than the trunk)
        if (o.k !== 'log' && o.k !== 'corduroy') assert.ok(Math.abs(y - was) < 0.09, `${o.k} ${o.h.toFixed(2)} m: a step of ${Math.abs(y - was).toFixed(3)} m in 2 cm`);
        was = y;
      }
    }
    assert.ok(Math.abs(liftOf(o, (o.a + o.b) / 2, REACH_OUT)) < 1e-6, `${o.k} reaches no further than its track does`);
    if (o.k === 'rocks') {
      const st = stonesOf(o);
      assert.ok(st.length > 10 && st.every((q) => q.s >= o.a && q.s <= o.b && q.top < 1.1));
    }
  }
});

// a straight trail along z, as world/Worn.js has them
const worn = (len = 600, hard = 4) => ({ lines: [{ name: 'Old Test Trail', hard, len }, { name: 'Farm Lane', hard: 1, len }], pointAt: (L, s, p) => Object.assign(p, { x: 0, z: s }) });
const drive = (log, w, from, to, out = [], dt = 0.05, speed = 4) => {
  const d = Math.sign(to - from);
  for (let s = from; d > 0 ? s <= to : s >= to; s += d * speed * dt) { const e = log.step(dt, 'test', w, { t: 0, s, d: 1 }); if (e) out.push(e); }
  return out;
};

test('the trail log: names a trail as you turn onto it, and pays once when all of it has been driven, either way, in bits', () => {
  const kept = [], log = new TrailLog(kept), w = worn();
  log.add('test', w, 1024);
  assert.equal(log.trails.size, 1, 'an easy track is not in it');
  const a = drive(log, w, 0, 350);
  assert.equal(a.length, 1);
  assert.ok(a[0].enter?.name === 'Old Test Trail' && !kept.length);
  // off it, home for the night, and back the next day from the other end
  for (let t = 0; t < 120; t += 0.5) assert.equal(log.step(0.5, 'test', w, null), null);
  const b = drive(log, w, 600, 340), fin = b.filter((e) => e.finish);
  assert.equal(fin.length, 1);
  assert.equal(fin[0].pay, trailPay(600, 4));
  assert.deepEqual(kept, [trailKey('test', 'Old Test Trail')], 'kept with the career');
  assert.equal(drive(log, w, 0, 600).filter((e) => e.finish).length, 0, 'paid once');
  assert.deepEqual(log.tally, { n: 1, total: 1 });
  assert.equal(new TrailLog(kept).isDone(kept[0]), true, 'and still done the next time');
});

test('driving beside a trail, or over it on the way somewhere, is not driving it', () => {
  const log = new TrailLog(), w = worn();
  log.add('test', w, 1024);
  for (let s = 0; s < 600; s += 0.2) assert.equal(log.step(0.05, 'test', w, { t: 0, s, d: 5.5 }), null);
  assert.equal(log.step(0.3, 'test', w, { t: 0, s: 300, d: 0.5 }), null, 'crossed: not named');
  assert.ok(log.progress([...log.trails.values()][0]) < 0.05);
});

test('a trail pays by its length and grade', () => {
  assert.ok(trailPay(1000, 5) > trailPay(1000, 4) && trailPay(1000, 4) > trailPay(1000, 3) && trailPay(2000, 3) > trailPay(1000, 3));
  assert.equal(trailPay(1000, 4) % 50, 0);
  assert.ok(trailPay(100, 5) >= 1000, 'a short extreme one worth the trouble');
  assert.equal(gradeOf(4).name, 'Severe');
  assert.equal(gradeOf(0), null);
});
