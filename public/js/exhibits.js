import * as THREE from 'three';
import * as m from './math.js';
import { C, GEO, to } from './kit.js';
import { act, check, clamp, coins, num, pct, pick, range } from './format.js';
import { candleChart, layStacks } from './parts.js';
import { MORE } from './exhibits2.js';
import { balloon as balloonModel, bank, bowl as bowlShape, jar as jarShape, lampPost, leafy, people, teaStall } from './props.js';

export const EXHIBITS = {
  ...MORE,

  inflation: {
    controls: [range('years', 'Years from now', 0, 30, 0), range('rate', 'Prices rise each year by', 0, 12, 6, 0.5, '%')],
    build(k) {
      teaStall(k, -1, -2.1);
      k.box(5.4, 0.1, 2.9, C.wood, -0.6, 0.84, 1.2);
      k.box(5, 0.14, 2.5, C.bark, -0.6, 0.7, 1.2);
      for (const x of [-2.5, -0.6, 1.3]) k.prop('barrel', x, 0, 3.25, 0.55, x);
      for (const [x, z] of [[-3, 0], [1.8, 0], [-3, 2.4], [1.8, 2.4]]) k.box(0.16, 0.8, 0.16, C.bark, x, 0, z);
      const cups = k.many(GEO.cup, 20, 'china'), tea = k.many(GEO.tube, 20, 'china'), saucers = k.many(GEO.coin, 20, 'china'), size = Array(20).fill(1);
      k.prop('barrel', 3.4, 0, 0.9, 0.98);
      k.tube(0.78, 0.07, C.wood, 3.4, 0.92, 0.9);
      const jar = k.many(GEO.coin, 60, 'metal');
      jar.position.y = 1.01;
      layStacks(jar, [[3.13, 0.7], [3.62, 0.72], [3.38, 1.14]].map(([x, z]) => ({ x, z, layers: [[0.8, C.gold]] })), 0.2);
      const glass = k.add(new THREE.Mesh(jarShape, k.colorMat('#d9f1f0', { look: 'glass' })), 3.4, 1, 0.9);
      glass.scale.set(0.66, 1.45, 0.66); glass.castShadow = false;
      k.tube(0.56, 0.12, C.wood, 3.4, 2.42, 0.9);
      k.sign('100 coins', 3.4, 2.95, 0.9);
      const tag = k.sign('5 coins a cup', -1, 3.45, -1.5);
      return {
        set({ years, rate }) {
          const price = 5 * (1 + rate / 100) ** years, n = Math.min(20, Math.floor(100 / price + 1e-9));
          size.forEach((_, i) => to(size, i, i < n ? 1 : 0));
          tag.write(`${num(price, price % 1 ? 2 : 0)} coins a cup`);
          return {
            stats: [['One cup of tea', coins(price, 2)], ['Your jar buys', `${n} cups`]],
            say: years === 0 ? 'Today, 100 coins buys all 20 cups.' : `After ${years} ${years === 1 ? 'year' : 'years'}, the same 100 coins buys ${n} cups instead of 20.`,
          };
        },
        draw() {
          const at = (i) => [-2.6 + (i % 5) * 1, 0.94, 0.25 + Math.floor(i / 5) * 0.63];
          cups.lay(size.map((s, i) => { const [x, y, z] = at(i); return [x, y + 0.02, z, 0.2 * s, 0.3 * s, 0.2 * s, '#f7faf9', 0.5]; }));
          saucers.lay(size.map((s, i) => { const [x, y, z] = at(i); return [x, y - 0.012, z, 0.29 * s, 0.035, 0.29 * s, '#f3f6f5']; }));
          tea.lay(size.map((s, i) => { const [x, y, z] = at(i); return [x, y + 0.24 * s, z, 0.175 * s, 0.025, 0.175 * s, '#a4531d']; }));
        },
      };
    },
  },

  saving: {
    controls: [range('monthly', 'Paid in each month', 10, 200, 50, 10), range('years', 'Years', 1, 40, 5), range('rate', 'Yearly interest', 0, 12, 7, 0.5, '%'),
      range('pay', 'Paid back each month', 40, 200, 55, 5), range('cardRate', 'Yearly interest on the debt', 5, 40, 30, 1, '%')],
    start: { owe: false },
    build(k) {
      bank(k);
      const mesh = k.many(GEO.coin, 2400, 'metal'), paid = Array(40).fill(0), grown = Array(40).fill(0);
      const spot = (i) => { const a = Math.PI * 0.8 + (i / 40) * Math.PI * 1.86; return { x: Math.cos(a) * 3.9, z: Math.sin(a) * 3.9 }; };
      const last = k.sign('', 0, 0, 0);
      let owe = false;
      return {
        set(v) {
          owe = v.owe;
          let rows, out;
          if (owe) {
            const d = m.debt(2000, v.pay, v.cardRate);
            rows = d.balances.map((b) => [b, 0]);
            const years = Math.floor(d.months / 12), months = d.months % 12;
            const time = [years && `${years} ${years === 1 ? 'year' : 'years'}`, months && `${months} ${months === 1 ? 'month' : 'months'}`].filter(Boolean).join(' ');
            out = d.months === Infinity
              ? { stats: [['Time to clear', 'Never'], ['Interest paid', 'No end']], say: `The interest alone is ${coins(2000 * v.cardRate / 1200)} a month, so ${coins(v.pay)} never shrinks the debt.` }
              : { stats: [['Time to clear', time], ['Interest paid', coins(d.interest)]], say: `You borrowed 2,000 coins and pay back ${coins(2000 + d.interest)}.` };
          } else {
            const s = m.savings(v.monthly, v.rate, v.years), end = s.at(-1);
            rows = s.map((y) => [y.paid, y.total - y.paid]);
            out = { stats: [['You paid in', coins(end.paid)], ['Growth', coins(end.total - end.paid)], ['Total', coins(end.total)]],
              say: end.total > 2 * end.paid ? 'More than half of this pile is growth, not money you paid in.' : `Growth is ${num((100 * (end.total - end.paid)) / end.total)}% of the pile so far.` };
          }
          const top = Math.max(2000, ...rows.map(([a, b]) => a + b)), s = 4 / top;
          for (let i = 0; i < 40; i++) {
            to(paid, i, (rows[i]?.[0] ?? 0) * s);
            to(grown, i, (rows[i]?.[1] ?? 0) * s);
          }
          const end = Math.min(rows.length, 40) - 1, { x, z } = spot(end);
          last.position.set(x, (rows[end][0] + rows[end][1]) * s + 0.55, z);
          last.write(`Year ${end + 1}`);
          return out;
        },
        draw: () => layStacks(mesh, paid.map((p, i) => ({ ...spot(i), layers: [[p, owe ? C.down : C.blue], [grown[i], C.gold]] })), 0.23),
      };
    },
  },

  shares: {
    controls: [range('own', 'Shares you own', 0, 100, 0), range('profit', 'Profit this year', -100, 300, 100, 10)],
    build(k) {
      const mesh = k.many(GEO.box, 100), owned = new Set(), out = Array(100).fill(0), B = 0.62;
      const order = [...Array(100).keys()].sort((a, b) => m.rng(a + 7)() - m.rng(b + 7)());
      const face = (i) => {
        const col = i % 10, row = Math.floor((i % 50) / 10), front = i < 50;
        if (row === 4) return col % 2 ? C.white : C.down;
        if (front && row < 3 && (col === 4 || col === 5)) return C.bark;
        if (front && (row === 1 || row === 2) && [1, 2, 7, 8].includes(col)) return '#a9dce4';
        return C.cream;
      };
      mesh.userData.onClick = (i) => { owned.has(i) ? owned.delete(i) : owned.add(i); k.put('own', owned.size); };
      mesh.userData.tip = (i) => (owned.has(i) ? 'Your share. Click to sell it.' : 'One share, 10 coins. Click to buy it.');
      k.box(7.6, 0.12, 3.3, C.stone, 0, 0, -0.35);
      k.box(3.3, 0.86, 0.12, C.bark, 0, 3.32, 0.02);
      k.plaque('Mira’s Tea', 3.14, 0.72, 0, 3.75, 0.09);
      for (const x of [-1.2, 1.2]) k.box(0.08, 0.3, 0.08, C.bark, x, 3.1, 0.02);
      for (const x of [-3.55, 3.55]) k.prop('plant', x, 0.12, 0.75, 1);
      lampPost(k, -4.4, 1.2);
      k.prop('bench', -2.6, 0, 2.4, 1.15, 0.2);
      const bowl = k.many(GEO.coin, 60, 'metal'), pay = [0];
      k.prop('barrel', 2.6, 0, 2.5, 0.72);
      const dish = k.add(new THREE.Mesh(bowlShape, k.colorMat(C.wood)), 2.6, 0.7, 2.5);
      dish.scale.set(0.82, 0.24, 0.82);
      const payTag = k.sign('Dividend', 2.6, 2.4, 2.5);
      return {
        set({ own, profit }) {
          for (const i of order) { if (owned.size >= own) break; owned.add(i); }
          for (const i of [...order].reverse()) { if (owned.size <= own) break; owned.delete(i); }
          out.forEach((_, i) => to(out, i, owned.has(i) ? 1 : 0));
          const each = Math.max(0, profit) / 2 / 100, price = Math.max(1, profit / 10);
          to(pay, 0, each * own);
          payTag.write(`Dividend: ${coins(each * own, each * own % 1 ? 1 : 0)}`);
          return {
            stats: [['Your part', `${own}%`], ['Your dividend', coins(each * own, 1)], ['A buyer might pay', `${coins(price)} a share`]],
            say: own > 50 ? 'You own more than half, so you can outvote everyone else.'
              : own === 0 ? 'You do not own any of Mira’s Tea yet.'
              : profit <= 0 ? 'No profit, so there is no dividend this year.'
              : `You paid ${coins(own * 10)}. Mira hands out half her profit and keeps the rest to grow.`,
          };
        },
        draw() {
          mesh.lay(out.map((o, i) => {
            const col = i % 10, row = Math.floor((i % 50) / 10), back = i >= 50 ? 1 : 0, s = B * 0.95;
            return [(col - 4.5) * B, 0.12 + row * B, -back * B + (back ? -0.35 : 0.35) * o, s, s, s, o > 0.5 ? C.gold : face(i)];
          }));
          layStacks(bowl, [0, 1, 2].map((i) => ({ x: 2.6 + Math.cos(i * 2.1) * 0.36, z: 2.5 + Math.sin(i * 2.1) * 0.36, layers: [[Math.min(1.5, pay[0] / 90), C.gold]] })), 0.28);
          bowl.position.y = 0.78;
        },
      };
    },
  },

  prices: {
    controls: [check('known', 'Everyone already expected this', false), act('good', 'Good news: record sales'), act('bad', 'Bad news: a rival opens'), act('quiet', 'Let a quiet day pass')],
    build(k) {
      const N = 24, crowd = people(k, N * 2);
      k.tube(3.95, 0.05, '#cfc8b8', 0, 0, 0.55, { look: 'stone' });
      k.tube(1.02, 0.08, C.stone, 0, 0, 0.4);
      for (const x of [-4.4, 4.4]) lampPost(k, x, -0.9);
      const here = Array.from({ length: N * 2 }, (_, i) => (i % N < 12 ? 1 : 0));
      const spot = (i) => { const j = i % N, side = i < N ? -1 : 1; return [side * (1.5 + Math.floor(j / 6) * 0.72), (j % 6) * 0.68 - 0.9 + (Math.floor(j / 6) % 2) * 0.3]; };
      const balloon = k.sub(0, 2.4, 0.4);
      balloonModel(balloon);
      const tag = balloon.sign('100', 0, 1.6, 1, { h: 0.6 });
      const rope = k.tube(0.018, 2.1, C.bark, 0, 0.05, 0.4, { look: 'plain' });
      k.box(7.2, 0.12, 0.7, C.wood, 0, 0, -3.1);
      const past = [94, 95, 93, 96, 98, 97, 99, 102, 101, 103, 101, 99, 100, 98, 99, 100], bars = k.many(GEO.box, 16), shown = [...past];
      k.sign('Buyers', -2.6, 1.7, 1.4, { color: C.white, bg: C.up });
      k.sign('Sellers', 2.6, 1.7, 1.4, { color: C.white, bg: C.down });
      k.sign('Price, last 16 days', 2.6, 1.7, -3, { h: 0.34 });
      let push = 0, last = 0;
      const day = (p) => {
        push = p;
        last = p * 14 + (Math.random() - 0.5) * 1.6;
        past.push(clamp(past.at(-1) * (1 + last / 100), 20, 260));
        past.shift();
      };
      return {
        act: { good: ({ known }) => day(known ? 0.05 : 0.75), bad: ({ known }) => day(known ? -0.05 : -0.75), quiet: () => day((Math.random() - 0.5) * 0.2) },
        set() {
          const buyers = Math.round(12 + push * 12), sellers = 24 - buyers, price = past.at(-1);
          here.forEach((_, i) => to(here, i, i % N < (i < N ? buyers : sellers) ? 1 : 0));
          const y = clamp(2.4 + (price - 100) * 0.022, 0.9, 4.6);
          to(balloon.group.position, 'y', y);
          to(rope.scale, 'y', y - 0.45);
          tag.write(num(price));
          past.forEach((p, i) => to(shown, i, p));
          return {
            stats: [['Buyers', num(buyers)], ['Sellers', num(sellers)], ['Price', `${num(price, 1)} (${pct(last, 1)})`]],
            say: push > 0.5 ? 'Buyers crowd in and have to offer more to get a share.' : push < -0.5 ? 'Sellers crowd in and have to accept less to get out.'
              : Math.abs(push) === 0.05 ? 'Nobody is surprised, so hardly anybody rushes to trade.' : 'About as many people want to buy as sell, so the price drifts.',
          };
        },
        draw() {
          crowd.lay(here.map((s, i) => { const [x, z] = spot(i); return [x, 0.05, z, s, (i < N ? 1 : -1) * 1.35 + Math.sin(i * 5) * 0.35, i < N ? C.up : C.down, i]; }));
          bars.lay(shown.map((p, i) => [(i - 7.5) * 0.42, 0.12, -3.1, 0.3, Math.max(0.1, (p - 50) * 0.022), 0.3, i === 15 ? C.gold : C.stone]));
        },
      };
    },
  },

  orders: {
    controls: [pick('side', 'I want to', [['buy', 'Buy'], ['sell', 'Sell']], 'buy'), pick('type', 'Order type', [['market', 'Market'], ['limit', 'Limit']], 'market'),
      range('qty', 'How many shares', 1, 40, 6), range('limit', 'My limit price', 95, 105, 101), act('place', 'Place the order', true), act('refill', 'Refill the book')],
    build(k) {
      const fresh = () => ({ bids: [[99, 4], [98, 8], [97, 10], [96, 14], [95, 18]], asks: [[101, 4], [102, 8], [103, 10], [104, 14], [105, 18]] });
      let book = fresh(), mine = new Map(), result = null, order = null;
      const crates = k.many(GEO.crate, 260, 'crate'), S = 0.34, x = (p) => (p - 100) * 0.78;
      k.box(9.2, 0.1, 1.7, C.wood, 0, 0, 0);
      for (const x of [-4.75, 4.75]) { k.box(0.16, 3.9, 0.16, C.bark, x, 0, -0.75); k.box(0.12, 0.12, 1.5, C.bark, x, 3.6, -0.1); k.prop('lantern', x, 2.9, 0.45, 0.7); }
      k.box(9.8, 0.16, 0.16, C.bark, 0, 3.74, -0.75);
      k.box(9.1, 0.5, 0.04, C.cream, 0, 3.2, -0.72, { look: 'cloth' });
      k.prop('barrel', -4.1, 0, 2.1, 0.8);
      k.prop('bucket', 4, 0, 2.1, 0.6);
      for (let p = 95; p <= 105; p++) k.sign(String(p), x(p), 0.35, 1.3, { h: 0.38 });
      k.sign('Waiting to buy', -2.4, 4.25, 0, { color: C.white, bg: C.up });
      k.sign('Waiting to sell', 2.4, 4.25, 0, { color: C.white, bg: C.down });
      const gapTag = k.sign('Spread', 0, 1.6, 0, { h: 0.36 });
      crates.userData.tip = () => (order ? 'One crate is one share' : null);
      const lift = [0];
      return {
        act: {
          place(v) {
            const r = m.fillOrder(book, v);
            book[v.side === 'buy' ? 'asks' : 'bids'] = r.levels;
            if (r.left && v.type === 'limit') mine.set(v.limit, (mine.get(v.limit) ?? 0) + r.left);
            result = { ...r, ...v };
          },
          refill() { book = fresh(); mine = new Map(); result = null; },
        },
        set(v) {
          order = v.qty ? v : null;
          if (result && (result.qty !== v.qty || result.type !== v.type || result.side !== v.side || result.limit !== v.limit)) result = null;
          const bid = book.bids[0]?.[0], ask = book.asks[0]?.[0];
          gapTag.write(bid && ask ? `Spread ${ask - bid}` : 'Nobody left');
          lift[0] = 0; to(lift, 0, 1);
          const stats = [['Best buyer', bid ? num(bid) : 'None'], ['Best seller', ask ? num(ask) : 'None']];
          if (!order) return { stats, say: bid && ask ? `If you bought and sold one share right now, you would lose ${coins(ask - bid)}.` : '' };
          const r = result ?? m.fillOrder(book, v), verb = v.side === 'buy' ? 'pay' : 'get';
          stats.push([result ? 'Your average price' : `You would ${verb}, on average`, r.avg ? num(r.avg, 2) : 'Nothing filled']);
          const rest = r.left ? (v.type === 'limit' ? ` ${num(r.left)} would wait in the queue at ${v.limit}.` : ` ${num(r.left)} cannot be filled, because nobody is left.`) : '';
          return { stats, say: result
            ? `Done. ${num(r.filled)} of ${v.qty} filled.${rest.replace('would wait', r.left === 1 ? 'waits' : 'wait')}`
            : `${num(r.filled)} of ${v.qty} would fill now.${rest}` };
        },
        draw() {
          const list = [];
          const take = new Map(order && !result ? m.fillOrder(book, order).fills : []);
          const stack = (p, from, n, color, up = 0) => {
            for (let i = from; i < from + n; i++) list.push([x(p), 0.1 + Math.floor(i / 2) * S + up, (i % 2 ? 0.2 : -0.2), S * 1.25, S * 0.92, S * 1.05, color]);
          };
          for (const [levels, color] of [[book.bids, C.up], [book.asks, C.down]]) {
            for (const [p, n] of levels) {
              const t = take.get(p) ?? 0;
              stack(p, 0, n - t, color);
              stack(p, n - t, t, C.gold, 0.14 * lift[0]);
            }
          }
          for (const [p, n] of mine) stack(p, [...book.bids, ...book.asks].find((l) => l[0] === p)?.[1] ?? 0, n, C.gold);
          crates.lay(list);
        },
      };
    },
  },

  charts: {
    controls: [range('open', 'Open', 80, 120, 95), range('close', 'Close', 80, 120, 110), range('high', 'Highest', 80, 120, 114), range('low', 'Lowest', 80, 120, 90), act('redraw', 'Redraw with new random numbers')],
    start: { view: 'many' },
    build(k) {
      const many = k.sub(), one = k.sub();
      let bars, chosen = -1, seed = 11, view = 'many';
      const make = () => {
        const rand = m.rng(seed), path = m.randomPrices(40 * 8 + 1, rand, 0.1, 0.55);
        bars = Array.from({ length: 40 }, (_, d) => { const day = path.slice(d * 8, d * 8 + 9); return [day[0], Math.max(...day), Math.min(...day), day[8]]; });
        chosen = -1;
      };
      make();
      const words = ([o, h, l, c]) => `Opened at ${num(o, 1)}, went as low as ${num(l, 1)} and as high as ${num(h, 1)}, closed at ${num(c, 1)}.`;
      const chart = candleChart(many, { onClick: (i) => { chosen = i; k.put(); }, tip: (i) => `Day ${i + 1}: ${words(bars[i])}` });
      const body = one.box(1.5, 1, 0.8, C.up), wick = one.box(0.16, 1, 0.16, C.up);
      const tags = ['open', 'high', 'low', 'close'].map((t, i) => one.sign(t, [-1.9, 0, 0, 1.9][i], 0, 0.3));
      const y = (p) => 0.4 + (p - 80) * 0.095, cur = [y(95), y(114), y(90), y(110)];
      let up = true;
      return {
        act: { redraw() { seed = Math.floor(Math.random() * 1e9); make(); } },
        set(v) {
          view = v.view;
          many.group.visible = view === 'many';
          one.group.visible = view === 'one';
          if (view === 'many') {
            chart.show(bars, chosen);
            const b = bars[chosen];
            return b
              ? { stats: [['Open', num(b[0], 1)], ['High', num(b[1], 1)], ['Low', num(b[2], 1)], ['Close', num(b[3], 1)]], say: `Day ${chosen + 1}. ${words(b)} ${b[3] >= b[0] ? 'Buyers won the day.' : 'Sellers won the day.'}` }
              : { stats: [['First price', num(bars[0][0], 1)], ['Last price', num(bars[39][3], 1)]], say: 'Click a candle to read its day.' };
          }
          const high = Math.max(v.high, v.open, v.close), low = Math.min(v.low, v.open, v.close);
          up = v.close >= v.open;
          [v.open, high, low, v.close].forEach((p, i) => { to(cur, i, y(p)); tags[i].write(`${['Open', 'Highest', 'Lowest', 'Close'][i]} ${p}`); });
          return { fix: { high, low }, stats: [['Change', pct((v.close / v.open - 1) * 100, 1)], ['Swing', coins(high - low)]],
            say: v.close === v.open ? 'It ended exactly where it started.' : up ? 'It closed higher than it opened, so the candle is green.' : 'It closed lower than it opened, so the candle is red.' };
        },
        draw() {
          chart.draw();
          const [o, h, l, c] = cur;
          body.position.y = Math.min(o, c); body.scale.y = Math.max(0.04, Math.abs(c - o));
          wick.position.y = l; wick.scale.y = Math.max(0.04, h - l);
          body.material = wick.material = k.colorMat(up ? C.up : C.down);
          tags.forEach((t, i) => { t.position.y = cur[i] + [0, 0.36, -0.36, 0][i]; });
        },
      };
    },
  },

  baskets: {
    controls: [range('n', 'Companies you own', 1, 30, 1), act('again', 'Run another 200 years')],
    build(k) {
      for (let i = 0; i < 3; i++) { k.box(8, 0.07, 0.62, C.wood, 0, 0.12, 1 + i * 0.95); for (const x of [-3.6, 0, 3.6]) k.box(0.14, 0.12, 0.56, C.bark, x, 0, 1 + i * 0.95); }
      k.prop('bucket', 4.5, 0, 2.2, 0.6);
      k.prop('barrel', -4.6, 0, 0.9, 0.85);
      const pots = k.many(GEO.pot, 30, 'stone'), leaves = k.many(leafy, 30, 'leaf'), grow = Array(30).fill(0);
      const pile = k.many(GEO.coin, 200, 'metal'), stack = Array(26).fill(0);
      const bin = (r) => clamp(Math.floor(r * 10 + 1e-9) + 10, 0, 25), x = (b) => (b - 11) * 0.33;
      for (const [r, t] of [[-0.5, '−50%'], [0, '0%'], [0.5, '+50%'], [1, '+100%']]) k.sign(t, x(bin(r)) - 0.16, 0.28, -0.6, { h: 0.34 });
      k.box(0.03, 3.6, 0.03, C.ink, x(10) - 0.165, 0, -1.6);
      let seed = 17, year = [];
      return {
        act: { again() { seed = Math.floor(Math.random() * 1e9); } },
        set({ n }) {
          const lives = m.yearOutcomes(n, 200, m.rng(seed)).sort((a, b) => a - b), counts = Array(26).fill(0);
          lives.forEach((r) => counts[bin(r)]++);
          counts.forEach((c, i) => to(stack, i, c));
          const rand = m.rng(seed + 1), mood = 0.08 + 0.1 * m.gauss(rand);
          year = Array.from({ length: 30 }, () => Math.max(-1, mood + 0.35 * m.gauss(rand)));
          grow.forEach((_, i) => to(grow, i, i < n ? clamp(1 + year[i], 0.08, 2.2) : 0));
          const lost = lives.filter((r) => r < 0).length;
          return { stats: [['Worst year', pct(lives[0] * 100)], ['Middle year', pct(lives[100] * 100)], ['Best year', pct(lives[199] * 100)]],
            say: `You lost money in ${lost} of 200 years with ${n} ${n === 1 ? 'company' : 'companies'}.` };
        },
        draw() {
          const at = (i) => [(i % 10 - 4.5) * 0.78, 1 + Math.floor(i / 10) * 0.95];
          pots.lay(grow.map((g, i) => { const [px, z] = at(i), s = Math.min(1, g * 20); return [px, 0.19, z, 0.22 * s, 0.3 * s, 0.22 * s, '#b8633c']; }));
          leaves.lay(grow.map((g, i) => { const [px, z] = at(i), wide = 0.62 * Math.min(1, g * 1.4); return [px, 0.42, z, wide, 0.62 * g, wide, year[i] < 0 ? '#a5783a' : i % 2 ? '#4f9a4a' : '#5fa83f', i]; }));
          pile.lay(stack.flatMap((c, b) => Array.from({ length: Math.round(c) }, (_, i) => [x(b), i * 0.072, -1.6, 0.155, 0.06, 0.155, b < 10 ? C.down : C.up])));
        },
      };
    },
  },

  bonds: {
    controls: [range('rate', 'Interest rate on new bonds', 1, 12, 5, 0.5, '%'), range('years', 'Years your bond has left', 1, 30, 10)],
    build(k) {
      k.box(2.2, 0.2, 1.7, C.stone, 0, 0, -0.8);
      k.box(1.7, 0.18, 1.3, C.stone, 0, 0.2, -0.8);
      k.cone(0.62, 1.42, C.grey, 0, 0.34, -0.8);
      const pin = k.tube(0.12, 1, C.gold, 0, 1.72, -1.3); pin.rotation.x = Math.PI / 2;
      const beam = k.sub(0, 1.75, -0.8);
      beam.box(7.4, 0.16, 0.7, C.wood, 0, -0.08, 0);
      beam.tube(0.55, 0.62, C.gold, -3, 0.08, 0);
      beam.tube(0.2, 0.16, C.gold, -3, 0.7, 0);
      beam.ball(0.24, C.gold, -3, 1, 0);
      for (const x of [-3.7, 3.7]) beam.box(0.08, 0.24, 0.78, C.bark, x, -0.12, 0);
      const paper = beam.box(1.2, 1.4, 0.08, C.cream, 3, 0.08, 0);
      beam.box(1, 0.07, 0.1, C.blue, 3, 1.15, 0);
      for (const y of [0.85, 0.65, 0.45]) beam.box(0.8, 0.04, 0.1, C.grey, 3, y, 0);
      const left = beam.sign('', -3, 1.55, 0), right = beam.sign('', 3, 2.1, 0);
      k.box(8.8, 0.1, 0.7, C.wood, 0, 0, 2.6);
      const pile = k.many(GEO.coin, 300, 'metal'), h = Array(30).fill(0);
      const cap = k.sign('', 0, 0.95, 2.6, { h: 0.34 });
      const x = (i) => (i - 14.5) * 0.28;
      paper.userData.tip = () => 'Your bond: 5 coins a year, then 100 back';
      return {
        set({ rate, years }) {
          const price = m.bondPrice(5, rate, years);
          to(beam.group.rotation, 'z', clamp((price - 100) * 0.0085, -0.42, 0.42));
          left.write(`New bonds pay ${num(rate, rate % 1 ? 1 : 0)}%`);
          right.write(`Yours sells for ${num(price)}`);
          h.forEach((_, i) => to(h, i, i < years - 1 ? 0.17 : i === years - 1 ? 1.4 : 0));
          cap.position.x = x(years - 1);
          cap.position.y = 1.8;
          cap.write(`Year ${years}: 105 coins back`);
          return { stats: [['Your bond pays', '5 coins a year'], ['It sells today for', coins(price, 1)]],
            say: Math.abs(price - 100) < 0.05 ? 'Your bond pays the same as new ones, so it sells for the full 100.'
              : price < 100 ? 'New bonds pay more than yours, so buyers want a discount.' : 'Yours pays more than new bonds, so buyers pay extra for it.' };
        },
        draw: () => layStacks(pile, h.map((v, i) => ({ x: x(i), z: 2.6, layers: [[v, C.gold]] })), 0.125),
      };
    },
  },

  traps: {
    controls: [pick('offer', 'Which crate?', [1, 2, 3, 4, 5, 6].map((i) => [i, String(i)]), 1), act('trust', 'Trust it'), act('walk', 'Walk away')],
    build(k) {
      const OFFERS = [
        { text: '“Guaranteed 5% profit every month. No risk. Ask anyone in our group.”', trap: true, why: 'That is 80% a year. Nobody can guarantee it. The happy members are paid with your money until it stops.' },
        { text: '“Fund that owns 500 companies. Costs 0.1% a year. Could fall by a third in a bad year.”', trap: false, why: 'It is spread out, cheap and honest about the risk. That is what a real offer sounds like.' },
        { text: '“Secret tip: this tiny share explodes on Friday. Buy now, tell nobody.”', trap: true, why: 'The people sending the tip already own it. They need you to buy so that they can sell.' },
        { text: '“Government savings bond. 4% a year. Money locked in for five years.”', trap: false, why: 'A modest return with a clear catch. The real risk is prices rising faster than 4%.' },
        { text: '“Your account is locked. Reply with your login code to unlock it.”', trap: true, why: 'Codes are keys. No bank or broker asks for one. Call them on a number you already have.' },
        { text: '“My course turns 100 coins into 10,000 in 30 days. Only 3 places left.”', trap: true, why: 'If it worked, they would not need your fee. The countdown is there to stop you thinking.' },
      ];
      const answers = Array(6).fill(null), open = Array(6).fill(0);
      const crates = OFFERS.map((o, i) => {
        const a = Math.PI * (1.02 - (i / 5) * 1.04), c = k.sub(Math.cos(a) * 3.3, 0, -Math.sin(a) * 2.6 + 1.1);
        c.group.rotation.y = a - Math.PI / 2;
        const base = c.add(new THREE.Mesh(GEO.crate, k.colorMat('#b98550', { look: 'crate' })));
        base.scale.set(1.25, 0.9, 1);
        for (const x of [-0.6, 0.6]) for (const z of [-0.48, 0.48]) c.box(0.09, 0.92, 0.09, C.grey, x, 0, z);
        const lid = c.sub(0, 0.9, -0.5);
        const top = lid.box(1.3, 0.12, 1.05, C.bark, 0, 0, 0.5);
        const prize = c.sub(0, 0.1, 0);
        if (o.trap) for (const [x, z, s] of [[0, 0, 1], [-0.34, 0.12, 0.7], [0.34, -0.1, 0.75]]) prize.cone(0.2 * s, 1.1 * s, C.down, x, 0, z);
        else { const coin = prize.tube(0.42, 0.12, C.gold, 0, 0.5, 0); coin.rotation.x = Math.PI / 2; }
        for (const mesh of [base, top]) { mesh.userData.onClick = () => k.put('offer', i + 1); mesh.userData.tip = () => `Crate ${i + 1}`; }
        return { lid: lid.group, prize: prize.group, tag: c.sign(String(i + 1), 0, 1.9, 0, { h: 0.5 }), group: c.group };
      });
      const arrow = k.cone(0.2, 0.45, C.gold, 0, 0, 0);
      arrow.rotation.x = Math.PI;
      const judge = (trusted) => ({ offer }) => { answers[offer - 1] ??= trusted; };
      return {
        act: { trust: judge(true), walk: judge(false) },
        set({ offer }) {
          answers.forEach((a, i) => to(open, i, a === null ? 0 : 1));
          const at = crates[offer - 1].group.position;
          to(arrow.position, 'x', at.x); to(arrow.position, 'z', at.z); arrow.position.y = 3;
          const o = OFFERS[offer - 1], a = answers[offer - 1], right = answers.filter((x, i) => x !== null && x !== OFFERS[i].trap).length;
          return { stats: [['Judged right', `${right} of 6`]],
            say: a === null ? o.text : `${a !== o.trap ? 'Right.' : 'Not this time.'} ${o.trap ? 'It was a trap.' : 'It was a fair offer.'} ${o.why}` };
        },
        draw() {
          crates.forEach((c, i) => {
            c.lid.rotation.x = -1.9 * open[i];
            c.prize.position.y = 0.1 + 0.75 * open[i];
            c.prize.visible = open[i] > 0.02;
            c.tag.position.y = 1.5 + 0.9 * open[i];
          });
        },
      };
    },
  },

  worth: {
    controls: [range('price', 'Share price', 20, 300, 100, 5), range('profit', 'Yearly profit per share', 1, 20, 5), range('growth', 'Profit grows each year by', -5, 15, 6, 1, '%'), range('discount', 'Return you want for waiting', 5, 15, 9, 1, '%')],
    build(k) {
      const today = k.many(GEO.box, 10), waiting = k.many(GEO.box, 10), a = Array(10).fill(0), b = Array(10).fill(0);
      waiting.material = k.colorMat(C.white, { transparent: true, opacity: 0.55 });
      const x = (i) => -4 + i * 0.55;
      k.box(5.9, 0.12, 1.1, C.wood, x(4.5), -0.02, 0);
      k.box(2.5, 0.12, 1.3, C.stone, 3.3, -0.02, 0);
      k.prop('plant', 4.9, 0, -0.9, 0.9);
      k.sign('Year 1', x(0), 0.25, 1.3, { h: 0.32 });
      k.sign('Year 10', x(9), 0.25, 1.3, { h: 0.32 });
      const cost = k.box(0.8, 1, 0.8, C.blue, 2.7, 0, 0), mine = k.box(0.8, 1, 0.8, C.gold, 3.9, 0, 0);
      const costTag = k.sign('', 2.5, 0, 0.2, { h: 0.36 }), mineTag = k.sign('', 4, 0, 0.2, { h: 0.36 });
      let v;
      today.userData.tip = waiting.userData.tip = (i) => `Year ${i + 1}: ${coins(v.parts[i].raw, 1)} of profit, worth ${num(v.parts[i].today, 1)} today`;
      return {
        set({ price, profit, growth, discount }) {
          v = m.valuation(profit, growth, discount);
          const s = Math.min(0.28, 3.2 / Math.max(...v.parts.map((p) => p.raw))), t = 3.4 / Math.max(price, v.total);
          v.parts.forEach((p, i) => { to(a, i, p.today * s); to(b, i, p.raw * s); });
          to(cost.scale, 'y', price * t); to(mine.scale, 'y', v.total * t);
          costTag.write(`Price ${num(price)}`); mineTag.write(`Estimate ${num(v.total)}`);
          const gap = (v.total / price - 1) * 100;
          return { stats: [['P/E ratio', num(price / profit, 1)], ['Your estimate', coins(v.total)], ['From after year 10', `${num((100 * v.after) / v.total)}%`]],
            say: Math.abs(gap) < 10 ? 'If your guesses are right, the price is about fair.'
              : gap > 0 ? `If your guesses are right, the share is worth ${num(gap)}% more than its price.` : `If your guesses are right, the share is worth ${num(-gap)}% less than its price.` };
        },
        draw() {
          today.lay(a.map((h, i) => [x(i), 0, 0, 0.4, h, 0.4, C.gold]));
          waiting.lay(a.map((h, i) => [x(i), h, 0, 0.4, Math.max(0, b[i] - h), 0.4, C.white]));
          costTag.position.y = cost.scale.y + 0.4; mineTag.position.y = mine.scale.y + (Math.abs(mine.scale.y - cost.scale.y) < 0.5 ? 0.85 : 0.4);
        },
      };
    },
  },

  leverage: {
    controls: [range('times', 'Leverage', 1, 5, 3, 1, ' times'), range('move', 'Price moves', -60, 60, 0, 1, '%')],
    start: { side: 'long' },
    build(k) {
      const S = 0.0062, W = 2.2;
      const owed = k.box(W, 1, W, C.grey, -1.2, 0, 0), yours = k.box(W, 1, W, C.gold, -1.2, 0, 0), hole = k.box(W * 0.8, 0.001, W * 0.8, C.down, 1.2, 0, 0.6);
      k.box(3, 0.1, 3, C.stone, -1.2, -0.03, 0);
      k.box(2.3, 0.1, 2.3, C.stone, 1.2, -0.05, 0.6);
      for (let i = 0; i <= 12; i++) k.box(i % 3 ? 0.22 : 0.4, 0.03, 0.03, C.white, 3.4, 0.22 + i * 0.33, 0.06);
      k.box(0.9, 0.14, 0.9, C.stone, 3.4, 0, 0);
      const owedTag = k.sign('', -3.4, 0, 0.6), yoursTag = k.sign('', -3.4, 0, 0.6), holeTag = k.sign('', 1.2, 0, 1);
      k.box(0.08, 4.4, 0.08, C.bark, 3.4, 0, 0);
      k.box(0.6, 0.05, 0.1, C.bark, 3.4, 2.2, 0);
      const mark = k.ball(0.26, C.gold, 3.4, 2.2, 0), line = k.box(0.9, 0.06, 0.3, C.down, 3.4, 0, 0);
      const markTag = k.sign('', 3.4, 0, 0.4, { h: 0.36 }), lineTag = k.sign('Margin call', 3.4, 0, 0.4, { h: 0.32, color: C.white, bg: C.down });
      const y = (p) => 2.2 + p * 0.033;
      return {
        set({ times, move, side }) {
          const r = m.leverage(times, move, side === 'short'), left = Math.max(0, r.yours);
          to(owed.scale, 'y', Math.max(0.001, Math.min(r.owed, r.held) * S)); to(yours.scale, 'y', Math.max(0.001, left * S)); to(hole.scale, 'y', Math.max(0.001, -r.yours * S));
          to(mark.position, 'y', y(move));
          const shown = Math.abs(r.callAt) <= 62;
          line.visible = shown; lineTag.userData.off = !shown;
          line.position.y = y(r.callAt); lineTag.position.y = y(r.callAt) - 0.32;
          owedTag.write(`Owed ${num(r.owed)}`); yoursTag.write(`Yours ${num(left)}`); holeTag.write(`Still owed ${num(-r.yours)}`);
          owedTag.userData.off = r.owed < 1; holeTag.userData.off = r.yours >= -0.5;
          markTag.write(move ? pct(move) : 'Start price');
          return { stats: [['Your 100 coins became', num(r.yours)], ['Your result', pct(r.yours - 100)], ['Margin call at', pct(r.callAt)]],
            say: r.yours < -0.5 ? 'You have lost everything and still owe the broker money.'
              : r.yours < 0.5 ? 'You have lost everything you put in.'
              : r.called ? 'Margin call. The broker wants more money now, or it sells.'
              : side === 'short' ? 'You earn when the price falls and lose when it rises.' : `Every 1% the price moves changes your money by ${times}%.` };
        },
        draw() {
          yours.position.y = owed.scale.y;
          hole.visible = hole.scale.y > 0.01;
          owedTag.position.y = owed.scale.y / 2; yoursTag.position.y = owed.scale.y + Math.max(0.25, yours.scale.y / 2); holeTag.position.y = hole.scale.y + 0.35;
          markTag.position.y = mark.position.y + 0.5;
        },
      };
    },
  },

  options: {
    controls: [pick('type', 'The right to', [['call', 'Buy (call)'], ['put', 'Sell (put)']], 'call'), range('spot', 'Share price', 50, 150, 100), range('days', 'Days left', 0, 180, 0), range('vol', 'Jumpiness', 10, 80, 30, 5, '%')],
    build(k) {
      const NX = 40, NZ = 24, geo = new THREE.PlaneGeometry(8, 6, NX, NZ).rotateX(-Math.PI / 2);
      geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3), 3));
      const sheet = k.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
      const lineGeo = new THREE.BufferGeometry(), index = [];
      for (let z = 0; z <= NZ; z += 4) for (let x = 0; x < NX; x++) index.push(z * (NX + 1) + x, z * (NX + 1) + x + 1);
      for (let x = 0; x <= NX; x += 5) for (let z = 0; z < NZ; z++) index.push(z * (NX + 1) + x, (z + 1) * (NX + 1) + x);
      lineGeo.setAttribute('position', geo.attributes.position);
      lineGeo.setIndex(index);
      const lines = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: C.deep, transparent: true, opacity: 0.45 }));
      lines.position.y = 0.015;
      k.group.add(lines);
      k.box(8.3, 0.08, 6.3, C.cream, 0, 0, 0);
      for (const s of [-1, 1]) { k.box(8.7, 0.16, 0.2, C.wood, 0, 0, s * 3.24); k.box(0.2, 0.16, 6.6, C.wood, s * 4.24, 0, 0); }
      k.box(0.06, 0.1, 6.3, C.down, 0, 0, 0);
      for (const p of [50, 100, 150]) k.sign(p === 100 ? 'Strike 100' : String(p), (p - 100) * 0.08, 0.15, 3.5, { h: 0.36 });
      k.sign('Last day', -4.6, 0.2, 2.7, { h: 0.34 });
      k.sign('180 days left', -4.6, 0.2, -2.9, { h: 0.34 });
      const ball = k.ball(0.2, C.gold, 0, 0, 0), stem = k.box(0.04, 1, 0.04, C.ink, 0, 0.08, 0), tag = k.sign('', 0, 0, 0, { h: 0.44 });
      const s = { vol: 30, put: 0, spot: 100, days: 0 }, light = new THREE.Color(C.pale), dark = new THREE.Color(C.deep), tone = new THREE.Color();
      const value = (spot, days) => { const o = { spot, strike: 100, days, vol: s.vol }; return (s.put < 1 ? (1 - s.put) * m.option(o).value : 0) + (s.put > 0 ? s.put * m.option({ ...o, call: false }).value : 0); };
      const height = (v) => 0.1 + v * 0.062;
      sheet.userData.tip = (_, p) => { const spot = 100 + p.x / 0.08, days = Math.max(0, (3 - p.z) * 30); return `Share at ${num(spot)}, ${num(days)} days left: worth ${num(value(spot, days), 1)}`; };
      sheet.userData.onClick = (_, p) => { k.put('spot', clamp(Math.round(100 + p.x / 0.08), 50, 150)); k.put('days', clamp(Math.round((3 - p.z) * 30), 0, 180)); };
      return {
        set({ type, spot, days, vol }) {
          to(s, 'vol', vol); to(s, 'put', type === 'put' ? 1 : 0); to(s, 'spot', spot); to(s, 'days', days);
          const o = m.option({ spot, strike: 100, days, vol, call: type === 'call' }), end = Math.max(0, type === 'call' ? spot - 100 : 100 - spot);
          tag.write(`Worth ${num(o.value, 1)}`);
          return { stats: [['Option is worth', coins(o.value, 2)], ['If today were the last day', coins(end, 2)], ['Lost each day', coins(o.perDay, 2)]],
            say: days === 0 ? (end ? `On the last day it is worth exactly the difference, ${coins(end)}.` : `On the last day, a right to ${type === 'call' ? 'buy' : 'sell'} at 100 is worth nothing here.`)
              : `If the share moves up by 1, this option ${o.delta >= 0 ? 'gains' : 'loses'} about ${num(Math.abs(o.delta), 2)}.` };
        },
        draw() {
          const pos = geo.attributes.position, col = geo.attributes.color;
          for (let i = 0; i < pos.count; i++) {
            const v = value(100 + pos.getX(i) / 0.08, Math.max(0, (3 - pos.getZ(i)) * 30));
            pos.setY(i, height(v));
            tone.lerpColors(light, dark, Math.min(1, v / 50));
            col.setXYZ(i, tone.r, tone.g, tone.b);
          }
          pos.needsUpdate = col.needsUpdate = true;
          geo.computeVertexNormals();
          geo.computeBoundingSphere();
          const h = height(value(s.spot, s.days));
          ball.position.set((s.spot - 100) * 0.08, h + 0.12, 3 - s.days / 30);
          stem.position.set(ball.position.x, 0.08, ball.position.z); stem.scale.y = h;
          tag.position.set(ball.position.x, h + 0.75, ball.position.z);
        },
      };
    },
  },

  mixing: {
    controls: [range('shares', 'Shares', 0, 100, 60, 1, '%'), range('bonds', 'Bonds', 0, 100, 30, 1, '%')],
    build(k) {
      const assets = [{ growth: 8, risk: 16 }, { growth: 4, risk: 6 }, { growth: 5, risk: 15 }], corr = [[1, 0.1, 0.05], [0.1, 1, 0.2], [0.05, 0.2, 1]];
      const at = (w) => { const r = m.mix(w, assets, corr); return { ...r, w, x: (r.risk - 10.5) * 0.68, y: 0.35 + (r.growth - 4) * 0.9, z: (0.35 - w[2]) * 4.4 }; };
      const rand = m.rng(5), dots = Array.from({ length: 460 }, () => {
        const s = Math.round(rand() * 100), b = Math.round((100 - s) * rand());
        return at([s / 100, b / 100, (100 - s - b) / 100]);
      });
      const shade = ['#d9f2ec', '#a3dbd1', '#5fb8b2', '#2a8d8f', C.deep];
      const cloud = k.many(new THREE.IcosahedronGeometry(1, 2), dots.length, 'china');
      cloud.lay(dots.map((d) => [d.x, d.y, d.z, 0.085, 0.085, 0.085, shade[clamp(Math.floor((d.growth / d.risk - 0.33) * 9), 0, 4)]]));
      cloud.castShadow = false;
      cloud.userData.tip = (i) => { const [s, b, g] = dots[i].w; return `${num(s * 100)}% shares, ${num(b * 100)}% bonds, ${num(g * 100)}% gold`; };
      cloud.userData.onClick = (i) => { k.put('bonds', 0); k.put('shares', Math.round(dots[i].w[0] * 100)); k.put('bonds', Math.round(dots[i].w[1] * 100)); };
      k.box(9, 0.06, 6, C.cream, 0, 0, 0);
      for (const s of [-1, 1]) { k.box(9.4, 0.14, 0.2, C.wood, 0, 0, s * 3.1); k.box(0.2, 0.14, 6.3, C.wood, s * 4.6, 0, 0); }
      for (let i = 0; i <= 4; i++) k.box(9, 0.02, 0.02, C.grey, 0, 0.35 + i * 0.9, -3);
      k.box(0.05, 4.2, 0.05, C.ink, -4.5, 0, -3);
      k.sign('More growth', -4.4, 4.5, -3, { h: 0.36 });
      k.sign('Bumpier ride', 3.8, 0.3, 3.2, { h: 0.36 });
      [['All shares', 0], ['All bonds', 1], ['All gold', 2]].forEach(([t, i]) => { const p = at([0, 0, 0].map((_, j) => +(i === j))); k.sign(t, p.x, p.y + 0.4, p.z, { h: 0.32 }); });
      const me = k.ball(0.24, C.gold, 0, 0, 0), stem = k.box(0.04, 1, 0.04, C.ink, 0, 0, 0), tag = k.sign('Your mix', 0, 0, 0, { h: 0.4, color: C.ink, bg: C.gold });
      return {
        set({ shares, bonds }) {
          const b = Math.min(bonds, 100 - shares), gold = 100 - shares - b, p = at([shares / 100, b / 100, gold / 100]);
          for (const c of ['x', 'y', 'z']) to(me.position, c, p[c]);
          return { fix: { bonds: b }, stats: [['Gold', `${gold}%`], ['Expected growth', `${num(p.growth, 1)}% a year`], ['Bumpiness', `${num(p.risk, 1)}%`]],
            say: `In a typical bad year, the model puts this mix near ${pct(p.growth - 1.65 * p.risk)}. About 1 year in 20 is worse.` };
        },
        draw() {
          stem.position.set(me.position.x, 0, me.position.z); stem.scale.y = me.position.y;
          tag.position.set(me.position.x, me.position.y + 0.55, me.position.z);
        },
      };
    },
  },

  testing: {
    controls: [range('fast', 'Short average, days', 2, 40, 10), range('slow', 'Long average, days', 20, 120, 50, 5), range('fee', 'Cost of each trade', 0, 2, 0, 0.1, '%'), act('newMarket', 'New random market'), act('many', 'Test on 200 markets', true)],
    build(k) {
      const D = 400, wall = k.many(GEO.box, 200), signs = k.many(GEO.cone, 80), dots = k.many(GEO.coin, 200, 'metal');
      k.box(9, 0.1, 0.8, C.wood, 0, -0.02, -1.4);
      k.box(3.4, 0.1, 1.3, C.stone, 0, -0.03, 2);
      k.prop('stump', -4.3, 0, 1.6, 0.9);
      const x = (i) => (i / (D - 1) - 0.5) * 8.6, Z = -1.4;
      const rule = k.box(0.9, 1, 0.9, C.gold, -1, 0, 2), hold = k.box(0.9, 1, 0.9, C.blue, 1, 0, 2);
      const ruleTag = k.sign('', -1.1, 0, 2.2, { h: 0.38 }), holdTag = k.sign('', 1.1, 0, 2.2, { h: 0.38 });
      const lines = [C.gold, C.blue].map((c) => k.add(new THREE.Mesh(new THREE.BufferGeometry(), k.colorMat(c))));
      let seed = 21, prices, tests = null, key = '';
      const load = () => { prices = m.randomPrices(D, m.rng(seed)); };
      load();
      const settings = (v) => [v.fast, v.slow, v.fee].join();
      return {
        act: {
          newMarket() { seed = Math.floor(Math.random() * 1e9); load(); tests = null; },
          many(v) { tests = Array.from({ length: 200 }, (_, i) => { const r = m.backtest(m.randomPrices(D, m.rng(seed + i + 1)), Math.min(v.fast, v.slow - 5), v.slow, v.fee); return [r.mine, r.hold]; }); key = settings(v); },
        },
        set(v) {
          const fast = Math.min(v.fast, v.slow - 5), r = m.backtest(prices, fast, v.slow, v.fee);
          if (key !== settings(v)) tests = null;
          const lo = Math.min(...prices), s = 2.6 / (Math.max(...prices) - lo), y = (p) => 0.6 + (p - lo) * s;
          wall.lay(Array.from({ length: 200 }, (_, i) => [x(i * 2), 0, Z, 0.044, y(prices[i * 2]), 0.2, C.stone]));
          [fast, v.slow].forEach((n, j) => {
            const pts = [];
            for (let i = n - 1; i < D; i += 4) pts.push(new THREE.Vector3(x(i), y(m.average(prices, n, i)), Z + 0.2));
            lines[j].geometry.dispose();
            lines[j].geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.035, 5);
          });
          signs.lay(r.signals.map(([i, buy]) => [x(i), y(prices[i]) + 0.12, Z + 0.1, 0.1, 0.3, 0.1, buy ? C.up : C.down]));
          const t = 1.6 / Math.max(r.mine, r.hold);
          to(rule.scale, 'y', r.mine * t); to(hold.scale, 'y', r.hold * t);
          ruleTag.write(`Rule ${num(r.mine)}`); holdTag.write(`Hold ${num(r.hold)}`);
          const wins = tests?.filter(([a, b]) => a > b).length, mean = (i) => tests.reduce((q, l) => q + l[i], 0) / 200;
          dots.lay(tests ? tests.map(([a, b], i) => [(i % 40 - 19.5) * 0.21, 0.02, 3.2 + Math.floor(i / 40) * 0.21, 0.085, 0.06, 0.085, a > b ? C.up : C.down]) : []);
          return { fix: { fast }, stats: [['100 coins with the rule', num(r.mine)], ['100 coins just holding', num(r.hold)], ['Trades made', num(r.signals.length)]],
            say: tests ? `The rule beat holding in ${wins} of 200 markets. On average it ended with ${num(mean(0))} coins, holding with ${num(mean(1))}.`
              : r.mine > r.hold ? 'The rule won on this chart. Is that skill or luck?' : 'Simply holding did better on this chart.' };
        },
        draw() { ruleTag.position.y = rule.scale.y + 0.35; holdTag.position.y = hold.scale.y + 0.35; },
      };
    },
  },

  floor: {
    controls: [],
    build(k) {
      let stocks = [], chosen = 0;
      const chart = candleChart(k, { width: 10, height: 3, z: 2.8, signH: 0.44, decimals: 2,
        tip: (i) => { const s = stocks[chosen], [o, h, l, c] = s.candles[i].map((p) => num(p / 100, 2)); return `${s.ticker}: open ${o}, high ${h}, low ${l}, close ${c}`; } });
      const spot = (i) => { const a = Math.PI * (0.96 - (i / 6) * 0.92); return [Math.cos(a) * 6, -Math.sin(a) * 4 - 1]; };
      k.tube(1, 0.05, '#c9c4b6', 0, 0, -1.6, { look: 'stone' }).scale.set(7.3, 0.05, 5.1);
      for (const x of [-5.9, 5.9]) lampPost(k, x, 1.6);
      for (const x of [-2.2, 2.2]) k.prop('bench', x, 0.05, 0.6, 1.1);
      for (const x of [-3.4, 3.4]) k.prop('plant', x, 0.05, -0.4, 1.1);
      people(k, 9).lay(Array.from({ length: 9 }, (_, i) => [Math.sin(i * 2.4) * 2.6, 0.05, -1.4 + Math.cos(i * 1.7) * 1.1, 0.95, i * 2.2, [C.blue, C.up, '#c98d5e', C.down, '#5b6b8c'][i % 5], i]));
      const towers = Array.from({ length: 7 }, (_, i) => {
        const [x, z] = spot(i), t = k.box(1.15, 1, 1.15, C.stone, x, 0, z);
        t.userData.onClick = () => k.put('ticker', stocks[i].ticker);
        t.userData.tip = () => `${stocks[i].name}: ${num(stocks[i].candles.at(-1)[3] / 100, 2)}`;
        return { t, sign: k.sign('', x, 0, z, { h: 0.5 }) };
      });
      const windows = k.many(GEO.box, 900, 'window'), trims = k.many(GEO.box, 60, 'stone'), owned = k.many(GEO.coin, 70, 'metal');
      return {
        set({ stocks: next, ticker }) {
          if (!next) return;
          stocks = next;
          chosen = Math.max(0, stocks.findIndex((s) => s.ticker === ticker));
          stocks.forEach((s, i) => {
            to(towers[i].t.scale, 'y', clamp(3 * (s.candles.at(-1)[3] / s.candles[0][0]) ** 1.5, 0.8, 7));
            towers[i].t.material = k.colorMat(i === chosen ? C.gold : C.stone);
            towers[i].sign.write(s.ticker);
          });
          chart.show(stocks[chosen].candles.map((c) => c.map((p) => p / 100)));
        },
        draw() {
          if (!stocks.length) return;
          chart.draw();
          const panes = [], trim = [];
          towers.forEach(({ t, sign }, i) => {
            const { x, z } = t.position, h = t.scale.y;
            sign.position.y = h + (stocks[i].qty ? 1.25 : 0.8);
            for (let r = 0; r < Math.floor((h - 0.55) / 0.42); r++) for (const d of [-0.36, -0.12, 0.12, 0.36]) {
              const y = 0.5 + r * 0.42, lit = (r * 5 + i * 3 + Math.round(d * 9)) % 7 === 0 ? '#ffd98a' : '#5b8aa6';
              panes.push([x + d, y, z + 0.58, 0.18, 0.3, 0.02, lit], [x + 0.58, y, z + d, 0.02, 0.3, 0.18, lit], [x - 0.58, y, z + d, 0.02, 0.3, 0.18, lit]);
            }
            trim.push([x, h, z, 1.27, 0.1, 1.27, C.stone], [x + 0.2, h + 0.1, z - 0.24, 0.42, 0.26, 0.36, '#9aa7ab'], [x, 0.05, z, 1.3, 0.14, 1.3, '#a8a598'], [x, 0.05, z + 0.6, 0.34, 0.4, 0.08, '#3a4a52']);
          });
          windows.lay(panes);
          trims.lay(trim);
          // coins on a roof mark what you own
          owned.lay(towers.flatMap(({ t }, i) => (stocks[i].qty ? [0, 1, 2].map((j) => [t.position.x - 0.14, t.scale.y + 0.1 + j * 0.13, t.position.z + 0.12, 0.34, 0.12, 0.34, C.gold]) : [])));
        },
      };
    },
  },
};
