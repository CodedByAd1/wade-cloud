// Pieces several exhibits use: charts and coin stacks.
import { num } from './format.js';
import { C, GEO, to } from './kit.js';
import { play } from './sound.js';

/** A row of candles for [open, high, low, close] bars, with a price scale. Used here and on the trading floor. */
export function candleChart(k, { width = 8, height = 3.2, y = 0.5, z = 0, cap = 40, signH = 0.36, decimals = 0, onClick, tip } = {}) {
  k.box(width + 0.7, height + 0.7, 0.08, '#f6efe0', 0, y - 0.35, z - 0.36, { look: 'cloth' });
  for (const [w, h, px, py] of [[width + 0.96, 0.14, 0, y - 0.45], [width + 0.96, 0.14, 0, y + height + 0.32], [0.14, height + 0.9, -width / 2 - 0.41, y - 0.45], [0.14, height + 0.9, width / 2 + 0.41, y - 0.45]]) k.box(w, h, 0.16, C.wood, px, py, z - 0.35);
  for (const s of [-1, 1]) k.box(0.14, y + 0.1, 0.14, C.bark, s * (width / 2 - 0.6), 0, z - 0.36);
  const bodies = k.many(GEO.box, cap), wicks = k.many(GEO.box, cap);
  const lines = [0, 0.5, 1].map((t) => k.box(width + 0.3, 0.02, 0.02, '#a9b9bd', 0, y + t * height, z - 0.31, { look: 'cloth' }));
  const marks = lines.map((l) => k.sign('0', -width / 2 - 0.85, l.position.y, z, { h: signH }));
  const arrow = k.cone(0.13, 0.32, C.ink, 0, 0, z);
  arrow.rotation.x = Math.PI;
  arrow.visible = false;
  for (const mesh of [bodies, wicks]) Object.assign(mesh.userData, { onClick, tip });
  const gap = width / cap, cur = Array.from({ length: cap }, () => [0, 0, 0, 0]);
  let bars = [], chosen = -1;
  return {
    show(next, pickIndex = -1) {
      bars = next;
      chosen = pickIndex;
      const lo = Math.min(...bars.map((b) => b[2])), hi = Math.max(...bars.map((b) => b[1])), s = height / (hi - lo || 1);
      bars.forEach((b, i) => b.forEach((p, j) => to(cur[i], j, y + (p - lo) * s)));
      [lo, (lo + hi) / 2, hi].forEach((p, i) => marks[i].write(num(p, decimals)));
    },
    draw() {
      const x = (i) => (i - (bars.length - 1) / 2) * gap;
      const color = (i) => (bars[i][3] >= bars[i][0] ? C.up : C.down);
      bodies.lay(bars.map((_, i) => { const [o, , , c] = cur[i]; return [x(i), Math.min(o, c), z, gap * 0.72, Math.max(0.03, Math.abs(c - o)), 0.24, color(i)]; }));
      wicks.lay(bars.map((_, i) => { const [, h, l] = cur[i]; return [x(i), l, z, gap * 0.16, h - l, 0.06, color(i)]; }));
      arrow.visible = chosen >= 0;
      if (arrow.visible) arrow.position.set(x(chosen), cur[chosen][1] + 0.5, z);
    },
  };
}

/** Coin stacks that grow. rows: [{ x, z, layers: [[height, color], ...] }] */
const COIN = 0.085;
export function layStacks(mesh, rows, r) {
  const list = [];
  for (const { x, z, layers } of rows) {
    let i = 0;
    let top = 0;
    for (const [h, color] of layers) {
      top += h;
      for (; (i + 0.5) * COIN < top; i++) {
        const wob = Math.sin(i * 12.9 + x * 7) * r * 0.09; // a stack made by hand is never perfectly straight
        list.push([x + wob, i * COIN, z + wob * 0.7, r, COIN * 0.82, r, color]);
      }
    }
  }
  if (list.length !== (mesh.userData.coins ?? list.length)) play('coin');
  mesh.userData.coins = list.length;
  mesh.lay(list);
}
