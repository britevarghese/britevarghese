// A small trained network, unpacked from its text form ({ n: the layers, k: what 32767 stands for, w: weights, row by row, then biases, layer by layer, as base64 }): tanh inside, the last layer as it is.
export function net({ n, k, w }) {
  const b = atob(w), q = new Float32Array(b.length / 2); for (let i = 0; i < q.length; i++) { const v = b.charCodeAt(i * 2) | (b.charCodeAt(i * 2 + 1) << 8); q[i] = (v > 32767 ? v - 65536 : v) / 32767 * k; }
  const L = []; let o = 0; for (let l = 1; l < n.length; l++) { const I = n[l - 1], O = n[l], W = q.subarray(o, (o += I * O)), c = q.subarray(o, (o += O)); L.push({ I, O, W, c, y: new Float32Array(O), last: l === n.length - 1 }); }
  return (x) => { let y = x; for (const { I, O, W, c, y: z, last } of L) { for (let i = 0; i < O; i++) { let s = c[i]; const r = i * I; for (let j = 0; j < I; j++) s += W[r + j] * y[j]; z[i] = last ? s : Math.tanh(s); } y = z; } return y; };
}
