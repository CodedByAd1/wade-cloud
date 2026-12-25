import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../public/js/math.js';
import { market, STOCKS, FUND } from '../lib/market.js';

const near = (a, b, within = 0.01) => assert.ok(Math.abs(a - b) <= within, `${a} is not within ${within} of ${b}`);

test('savings and debt', () => {
  near(m.savings(50, 7, 20).at(-1).total, 26046, 1);
  near(m.savings(100, 7, 10).at(-1).total, 17308, 1);
  assert.equal(m.savings(50, 0, 1)[0].total, 600);
  assert.equal(m.debt(2000, 50, 30).months, Infinity); // 50 a month only covers the interest
  const d = m.debt(1000, 100, 12);
  assert.equal(d.months, 11);
  near(d.interest, 58.98, 0.5);
});

test('sums on your own numbers', () => {
  const s = m.ownSums({ pay: 3000, needs: 1500, treats: 900, saved: 3000, years: 1, growth: 0 });
  assert.deepEqual([s.left, s.part, s.lasts, s.short, s.paid, s.total], [600, 20, 2, 1500, 10200, 10200]);
  assert.equal(Math.round(s.real), 9903);
  assert.equal(m.ownSums({ pay: 1000, needs: 1200, treats: 0, saved: 100, years: 40, growth: 0 }).total, 100); // a gap is never saved
  assert.ok(Math.abs(m.ownSums({ pay: 0, needs: 0, treats: 0, saved: 1000, years: 2, growth: 12 }).total - 1000 * 1.01 ** 24) < 1e-6);
});

test('bond prices', () => {
  near(m.bondPrice(5, 5, 10), 100);
  near(m.bondPrice(5, 8, 10), 79.87);
  assert.ok(m.bondPrice(5, 8, 30) < m.bondPrice(5, 8, 1));
});

test('valuation matches a growing perpetuity when growth never changes', () => {
  near(m.valuation(5, 2, 10).total, (5 * 1.02) / 0.08);
});

test('leverage', () => {
  near(m.leverage(3, 10).yours, 130);
  near(m.leverage(3, -10).yours, 70);
  near(m.leverage(2, 20, true).yours, 60);
  for (const [times, short] of [[2, false], [5, false], [1, true], [4, true]]) {
    const { callAt } = m.leverage(times, 0, short), past = short ? 0.1 : -0.1;
    assert.equal(m.leverage(times, callAt + past, short).called, true);
    assert.equal(m.leverage(times, callAt - past, short).called, false);
  }
});

test('options: textbook price, put-call parity, last day', () => {
  const o = { spot: 100, strike: 100, days: 365, vol: 20, rate: 5 };
  near(m.option(o).value, 10.45);
  near(m.option({ ...o, call: false }).value, 5.57);
  near(m.option(o).delta, 0.637, 0.001);
  near(m.option(o).perDay, m.option(o).value - m.option({ ...o, days: 364 }).value, 0.001);
  assert.equal(m.option({ ...o, spot: 103, days: 0 }).value, 3);
  assert.equal(m.option({ ...o, spot: 103, days: 0, call: false }).value, 0);
});

test('order matching', () => {
  const book = { bids: [[99, 5], [98, 5]], asks: [[101, 4], [102, 6]] };
  const big = m.fillOrder(book, { side: 'buy', type: 'market', qty: 12 });
  assert.deepEqual([big.fills, big.left], [[[101, 4], [102, 6]], 2]);
  near(big.avg, 101.6);
  assert.equal(m.fillOrder(book, { side: 'buy', type: 'limit', qty: 5, limit: 101 }).filled, 4);
  assert.equal(m.fillOrder(book, { side: 'sell', type: 'limit', qty: 5, limit: 100 }).avg, null);
  assert.deepEqual(book.asks, [[101, 4], [102, 6]]);
});

test('diversification narrows results but keeps market risk', () => {
  const spread = (n) => {
    const r = m.yearOutcomes(n, 4000, m.rng(1)), mean = r.reduce((a, b) => a + b) / r.length;
    return Math.sqrt(r.reduce((a, b) => a + (b - mean) ** 2, 0) / r.length);
  };
  near(spread(1), 0.38, 0.02);
  near(spread(30), 0.163, 0.02);
});

test('mixing: a few shares make bonds steadier', () => {
  const assets = [{ growth: 8, risk: 16 }, { growth: 4, risk: 6 }], corr = [[1, 0.1], [0.1, 1]];
  assert.ok(m.mix([0.1, 0.9], assets, corr).risk < 6);
  near(m.mix([1, 0], assets, corr).risk, 16);
});

test('backtest', () => {
  const rising = Array.from({ length: 60 }, (_, i) => 100 + i);
  const r = m.backtest(rising, 5, 20, 0);
  near(r.mine, r.hold);
  assert.ok(m.backtest(rising, 5, 20, 1).mine < r.mine);
  near(m.backtest([...rising].reverse(), 5, 20, 0).mine, 100);
});

test('market is repeatable, never rewrites the past, and candles are valid', () => {
  const short = market(42, 80), long = market(42, 300);
  for (const t of [...Object.keys(STOCKS), FUND]) {
    assert.deepEqual(long.candles[t].slice(0, 81), short.candles[t]);
    for (const [o, h, l, c] of long.candles[t]) assert.ok(l >= 1 && l <= Math.min(o, c) && h >= Math.max(o, c));
  }
  assert.notDeepEqual(market(43, 80).candles, short.candles);
  assert.ok(long.news.length > 20);
});

test('costs: what you keep, tax and fees add up to the growth', () => {
  const free = m.afterCosts({ years: 10, fee: 0, tax: 0 }).at(-1);
  near(free.kept, 1000 * 1.08 ** 10);
  for (const yearly of [true, false]) {
    const r = m.afterCosts({ years: 10, fee: 1, tax: 20, yearly }).at(-1);
    near(r.kept + r.tax + r.fees, free.kept);
  }
  const late = m.afterCosts({ years: 10, fee: 0, tax: 20 }).at(-1), early = m.afterCosts({ years: 10, fee: 0, tax: 20, yearly: true }).at(-1);
  near(late.kept, 1000 + (free.kept - 1000) * 0.8);
  assert.ok(late.kept > early.kept); // paying tax later leaves more to grow
  near(m.afterCosts({ years: 3, growth: -10, fee: 0, tax: 20 }).at(-1).tax, 0); // no tax on a loss
});

test('a changed block breaks itself and every block after it', () => {
  const chain = [];
  for (const text of ['a', 'b', 'c', 'd']) { const prev = chain.length ? m.blockPrint(chain.at(-1)) : '00000000'; chain.push({ prev, text, n: m.mine(prev, text) }); }
  assert.deepEqual(m.checkChain(chain), [true, true, true, true]);
  chain[1].text = 'x';
  assert.deepEqual(m.checkChain(chain), [true, false, false, false]);
  chain[1].n = m.mine(chain[1].prev, 'x'); // redoing one block still leaves the next one pointing at the old print
  assert.deepEqual(m.checkChain(chain), [true, true, false, false]);
});
