import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, PATHS, reached } from '../public/js/lessons.js';
import { shuffle } from '../public/js/format.js';

// The 3D models only need something that answers every call, so their numbers can be checked without a browser
const any = new Proxy(function () {}, { get: (_, key) => (key === Symbol.toPrimitive ? () => 1 : any), set: () => true, apply: () => any });
Object.assign(globalThis, { document: any, addEventListener() {}, matchMedia: () => any, fetch: async () => ({ text: async () => '' }) });
const { EXHIBITS } = await import('../public/js/exhibits.js');

// What each model shows once its guess is tried. It must match the answer in lessons.js.
const SHOWN = {
  inflation: '6 cups', budget: '8 months', saving: '60,999 coins', insurance: '37.5 a year', shares: '5.0 coins', prices: 'hardly anybody rushes', orders: '102.20', charts: '',
  baskets: '−36%', mind: '131 coins', bonds: '79.9 coins', costs: '3,668 coins', traps: 'It was a trap', forex: '−20.0%', books: '−38 coins', crypto: '5 blocks no longer fit',
  worth: '132 coins', leverage: 'became","50"', futures: '−1,000 coins', options: 'worth","0.00 coins"', mixing: '5.8%', testing: 'beat holding in 66 of 200',
};

test('every lesson opens with a guess that its own model answers', () => {
  assert.deepEqual(Object.keys(SHOWN).sort(), LESSONS.map((l) => l.id).sort());
  for (const l of LESSONS) {
    const { id, guess: g, steps: [first] } = l, spec = EXHIBITS[id], model = spec.build(any);
    const start = { ...spec.start, ...Object.fromEntries(spec.controls.filter((c) => 'value' in c).map((c) => [c.key, c.value])), ...first.set };
    assert.ok(g.options.length === 3 && g.options[g.right] && g.q && g.go && g.why, id);
    for (const key of g.press ?? Object.keys(g.to).slice(0, 1)) assert.ok(first.show.includes(key) && spec.controls.some((c) => c.key === key), `${id}: the learner can reach ${key}`);
    for (const [key, target] of Object.entries(g.to ?? {})) {
      const c = spec.controls.find((x) => x.key === key);
      assert.ok(key in first.set && (c.type !== 'range' || (target >= c.min && target <= c.max && Number.isInteger(+((target - c.min) / c.step).toFixed(6)))), `${id}: ${key} can be set to ${target}`);
    }
    const read = (v) => { const { stats, say } = model.set(v); return JSON.stringify(stats) + say; };
    if (g.clear) model.act[g.clear](start);
    assert.equal(reached(l, start), false, `${id}: nothing tried yet`);
    if (SHOWN[id]) assert.ok(!read(start).includes(SHOWN[id]), `${id}: the answer is not shown before the try`);
    if (g.press) model.act[g.press[0]](start);
    assert.ok(reached(l, { ...start, ...g.to }, g.press?.[0]), `${id}: the try counts`);
    const after = read({ ...start, ...g.to });
    assert.ok(after.includes(SHOWN[id]), `${id}: the model shows ${after}`);
  }
});

test('every path is made of real islands, from shallow to deep', () => {
  const order = LESSONS.map((l) => l.id);
  for (const { name, about, ids } of Object.values(PATHS)) assert.ok(name && about && ids.length && ids.every((id, i) => order.includes(id) && (!i || order.indexOf(id) > order.indexOf(ids[i - 1]))), name);
});

test('a slider dragged past the target counts as a try, one that stops short does not', () => {
  const l = LESSONS.find((x) => x.id === 'inflation'), down = LESSONS.find((x) => x.id === 'leverage');
  assert.deepEqual([19, 20, 27].map((years) => reached(l, { years })), [false, true, true]);
  assert.deepEqual([-9, -10, -30, 10].map((move) => reached(down, { move })), [false, true, true, false]);
});

test('shuffling keeps every answer and puts the right one in every place', () => {
  const places = new Set(), list = ['a', 'b', 'c'];
  for (let i = 0; i < 200; i++) { const mixed = shuffle(list); assert.deepEqual([...mixed].sort(), list); places.add(mixed.indexOf('b')); }
  assert.equal(places.size, 3);
  assert.deepEqual(list, ['a', 'b', 'c']);
});
