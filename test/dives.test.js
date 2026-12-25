import test from 'node:test';
import assert from 'node:assert/strict';
import { DIVES } from '../public/js/dives.js';
import { LESSONS } from '../public/js/lessons.js';
import { WORDS } from '../public/js/words.js';

const steps = (c) => Array.from({ length: Math.round((c.max - c.min) / c.step) + 1 }, (_, i) => +(c.min + i * c.step).toFixed(6));

test('every lesson has three dives, and every dive can be solved but is not solved at the start', () => {
  assert.deepEqual(Object.keys(DIVES).sort(), LESSONS.map((l) => l.id).sort());
  for (const [id, dives] of Object.entries(DIVES)) {
    assert.equal(dives.length, 3, id);
    for (const d of dives) {
      const name = `${id}: ${d.title}`;
      for (const c of d.controls ?? []) assert.ok(steps(c).includes(c.value), `${name}: ${c.key} starts on a step`);
      if (d.type === 'calc') {
        const start = Object.fromEntries(d.controls.map((c) => [c.key, c.value]));
        assert.equal(d.run(start).ok, false, `${name}: already solved`);
        const all = d.controls.reduce((list, c) => list.flatMap((v) => steps(c).map((n) => ({ ...v, [c.key]: n }))), [{}]).map((v) => d.run(v));
        assert.ok(all.some((r) => r.ok), `${name}: cannot be solved`);
        for (const r of all) for (const [, height, shown] of r.bars) assert.ok(Number.isFinite(height) && !/NaN|undefined|Infinity/.test(shown + r.say), name);
      } else if (d.type === 'guess') {
        const [c] = d.controls;
        assert.ok(d.answer.every((a) => a >= c.min && a <= c.max) && !(c.value >= d.answer[0] && c.value <= d.answer.at(-1)), name);
      } else {
        assert.ok(d.items.length >= 4 && [0, 1].every((bin) => d.items.some((i) => i[1] === bin)), name);
      }
    }
  }
});

test('every linked word is in the word list', () => {
  const known = new Set(Object.keys(WORDS).map((w) => w.toLowerCase())), text = JSON.stringify(LESSONS) + JSON.stringify(DIVES);
  for (const [, shown, word = shown] of text.matchAll(/\{([^{}|"]+)(?:\|([^{}"]+))?\}/g)) assert.ok(known.has(word.toLowerCase()), word);
});
