import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, CONTROLS, JO, SAM, START, YEARS, card, fate, follow, live, replay, total } from '../public/js/life.js';
import { LESSONS } from '../public/js/lessons.js';
import { rng } from '../public/js/math.js';
import { WORDS } from '../public/js/words.js';

const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} is not ${b}`);
// A quiet world where every year brings the same card
const quiet = (id, year = {}) => ({ deck: Array(YEARS).fill(id), flood: -1, bills: [], years: Array(YEARS).fill({ luck: 0.5, prices: 0, fund: 0.1, bonds: 0.05, savings: 0.02, ...year }) });

test('the game uses every island', () => {
  // prices rise and the sliders mix a portfolio every year, so those two have no card
  assert.deepEqual([...Object.keys(CARDS), 'inflation', 'mixing'].sort(), LESSONS.map((l) => l.id).sort());
  assert.equal(Object.keys(CARDS).length, YEARS, 'one decision for each year');
  for (let seed = 1; seed < 50; seed++) assert.deepEqual([...fate(seed).deck].sort(), Object.keys(CARDS).sort());
});

test('one year adds up', () => {
  const s = live({ ...START, savings: 10000 }, { treats: 25, fund: 50, bonds: 20, choice: 1 }, quiet('charts'));
  near(s.fund, 5000 * 1.1 - 5); // the plain fund takes 0.1%
  near(s.bonds, 2000 * 1.05);
  near(s.savings, 3000 * 1.02 + 24000 - 15000 - 6000);
  near(s.salary, 24720);
  near(total(s), s.savings + s.bonds + s.fund);
});

test('paying for something comes out of your money once', () => {
  const move = { treats: 25, fund: 0, bonds: 0 }, world = quiet('saving', { savings: 0 });
  near(total(live(START, { ...move, choice: 1 }, world)), 2000 + 3000 - 1200);
  near(total(live(START, { ...move, choice: 0 }, world)), 2000 + 3000 - 36 * 60);
});

test('an empty savings account means credit card debt, which has a limit', () => {
  const s = live({ ...START, savings: 0, fund: 5000 }, { treats: 40, fund: 100, bonds: 0, choice: 1 }, quiet('charts'));
  near(s.debt, 600);
  near(live(s, { treats: 25, fund: 100, bonds: 0, choice: 1 }, quiet('charts')).lost.saving, 150);
  let t = START;
  while (t.year < YEARS) t = live(t, { treats: 40, fund: 0, bonds: 0, choice: 1 }, quiet('charts', { prices: 0.03 }));
  assert.ok(t.debt > 0 && t.debt <= t.salary / 4 + 0.01);
});

test('insurance pays when the pipe bursts, and staying out of the fund misses the climb', () => {
  const world = { ...quiet('insurance'), flood: 0 }, move = { treats: 25, fund: 0, bonds: 0 };
  assert.equal(live(START, { ...move, choice: 0 }, world).lost.insurance, undefined);
  near(live(START, { ...move, choice: 1 }, world).lost.insurance, 9000);
  const out = live(START, { ...move, fund: 100, choice: 0 }, quiet('mind'));
  assert.deepEqual([out.fund, out.out], [0, 1]);
  near(out.lost.mind, 200);
});

test('any way of playing makes sense, and the same moves always give the same life', () => {
  const said = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const world = fate(seed), rand = rng(seed), moves = [], step = (c) => c.min + Math.floor(rand() * ((c.max - c.min) / c.step + 1)) * c.step;
    let s = START;
    while (s.year < YEARS) {
      const c = card(s, world), move = Object.fromEntries(CONTROLS.map((x) => [x.key, step(x)]));
      move.bonds = Math.min(move.bonds, 100 - move.fund);
      moves.push({ ...move, choice: Math.floor(rand() * c.options.length) });
      s = live(s, moves.at(-1), world);
      [c.text, ...c.options, s.last.say, ...s.last.events].forEach((t) => said.add(t));
      assert.ok([s.savings, s.bonds, s.fund, s.debt, s.treats].every((n) => Number.isFinite(n) && n >= 0), `life ${seed}, year ${s.year}`);
    }
    assert.deepEqual(replay(fate(seed), JSON.parse(JSON.stringify(moves))), s);
  }
  for (const text of said) {
    assert.doesNotMatch(text, /NaN|undefined|Infinity|\$/);
    for (const [, shown, word = shown] of text.matchAll(/\{([^|}]+)(?:\|([^}]+))?\}/g)) assert.ok(Object.keys(WORDS).some((w) => w.toLowerCase() === word.toLowerCase()), word);
  }
});

test('the two rivals stay out of debt, and the fund usually beats the savings account', () => {
  let wins = 0;
  for (let seed = 1; seed <= 300; seed++) {
    const world = fate(seed), sam = follow(world, SAM), jo = follow(world, JO);
    assert.ok([...sam.past, ...jo.past].every((p) => p.debt === 0), `life ${seed}`);
    wins += total(sam) > total(jo);
  }
  assert.ok(wins > 225 && wins < 300, `Sam wins ${wins} of 300`);
});
