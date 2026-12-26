// Building one map together (ui/Builder.js, in a room): what I changed since the map the room and I last agreed on, put onto what the
// room has now, so that two who build at the same time both keep what they did. A prop is told by what it is and where it stands.
const TAU = 2 * Math.PI;
const key = (p) => `${p.type}:${Math.round(p.x * 10)}:${Math.round(p.z * 10)}:${Math.round((((p.yaw || 0) % TAU) + TAU) % TAU * 100)}`;

/** Whether two layouts' props are the same, in the same order. */
export const same = (a, b) => a.length === b.length && a.every((p, i) => key(p) === key(b[i]));

/** What was done to `from` to make it `to`: { added: [prop], removed: [key], moved: [[key, prop]] } (turned or shifted where it stands in the list: a checkpoint keeps its place in the course). */
export function changes(from, to) {
  const n = new Map(); for (const p of from) { const k = key(p); n.set(k, (n.get(k) || 0) + 1); }
  const isNew = to.map((p) => { const k = key(p), c = n.get(k) || 0; if (c) n.set(k, c - 1); return !c; });
  const gone = from.map(() => false); for (let i = from.length - 1; i >= 0; i--) { const k = key(from[i]), c = n.get(k) || 0; if (c) { n.set(k, c - 1); gone[i] = true; } }
  const moved = [], taken = new Set();
  from.forEach((p, i) => { if (gone[i] && isNew[i] && to[i].type === p.type) { moved.push([key(p), to[i]]); taken.add(i); } });
  return { added: to.filter((p, i) => isNew[i] && !taken.has(i)), removed: from.filter((p, i) => gone[i] && !taken.has(i)).map(key), moved };
}

/**
 * Those changes made to `props` (a new list): no more than one start line in it, and at most `most`. What is there already isn't put there twice
 * (a change of ours the room had taken, and the line went before we heard).
 */
export function onto(props, { added, removed, moved }, most = 300) {
  const out = props.map((p) => ({ ...p })), at = (k) => out.findIndex((p) => key(p) === k);
  for (const [k, p] of moved) { const i = at(k); if (i >= 0) out[i] = { ...p }; else if (at(key(p)) < 0) out.push({ ...p }); }
  for (const k of removed) { const i = at(k); if (i >= 0) out.splice(i, 1); }
  for (const p of added) if (at(key(p)) < 0) out.push({ ...p });
  const starts = out.filter((p) => p.type === 'start'), keep = starts.at(-1);
  return out.filter((p) => p.type !== 'start' || p === keep).slice(0, most);
}

export const nothing = (c) => !c.added.length && !c.removed.length && !c.moved.length;
