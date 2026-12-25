// Eight more exhibits, in the same format as exhibits.js: { controls, start, build(k) -> { set, act, draw } }
import * as THREE from 'three';
import * as m from './math.js';
import { C, GEO, to } from './kit.js';
import { act, check, clamp, coins, num, pct, pick, range } from './format.js';
import { AGE, CONTROLS, YEARS } from './life.js';
import { layStacks } from './parts.js';
import { booth, bowl, house, jar, lampPost, leafy, people, roof, sack } from './props.js';

const ring = (n, r, x = 0, z = 0) => Array.from({ length: n }, (_, i) => ({ x: x + Math.cos((i / n) * 6.283) * r, z: z + Math.sin((i / n) * 6.283) * r }));
const mostly = (n) => (n === 1 ? 'is' : 'are');

export const MORE = {
  years: {
    controls: CONTROLS,
    build(k) {
      house(k, -3, -2.8, { s: 0.9 });
      house(k, 3.2, -2.7, { s: 0.8, tiles: '#5b6b8c' });
      lampPost(k, 0.2, -2.6);
      for (const x of [-1.2, 1.5]) k.prop('plant', x, 0, -2.7, 0.9);
      k.box(9.2, 0.1, 1.1, C.wood, 0, 0, 0.6);
      const at = (i) => (i / YEARS - 0.5) * 8.4, KEYS = ['debt', 'savings', 'bonds', 'fund'], colors = [C.down, C.blue, C.up, C.gold];
      const pile = k.many(GEO.coin, 1200, 'metal'), h = Array.from({ length: YEARS + 1 }, () => [0, 0, 0, 0]), walk = { x: at(0) }, you = people(k, 1);
      const sum = k.sign('', 0, 1, 0.6), keys = [['Savings', C.blue, C.white], ['Bonds', C.up, C.white], ['Fund', C.gold, C.ink]];
      for (const i of [0, YEARS]) k.sign(`Age ${AGE + i}`, at(i), 0.3, 1.9, { h: 0.34 });
      keys.forEach(([name, bg, color], i) => k.sign(name, (i - 1) * 1.7, 0.3, 3.3, { h: 0.38, bg, color }));
      let rows = [];
      pile.userData.tip = (_, p) => { const i = clamp(Math.round((p.x / 8.4 + 0.5) * YEARS), 0, rows.length - 1), r = rows[i]; return `Age ${AGE + i}: ${coins(r.savings + r.bonds + r.fund - r.debt)}`; };
      return {
        set({ rows: next = [{ savings: 2000, bonds: 0, fund: 0, debt: 0 }] }) {
          rows = next;
          const all = (r) => KEYS.reduce((n, key) => n + r[key], 0), full = Math.max(12000, ...rows.map(all)), now = rows.at(-1);
          h.forEach((col, i) => KEYS.forEach((key, j) => to(col, j, rows[i] ? (rows[i][key] / full) * 3.4 : 0)));
          to(walk, 'x', at(rows.length - 1));
          sum.write(coins(now.savings + now.bonds + now.fund - now.debt));
        },
        draw() {
          const last = h[Math.max(0, rows.length - 1)];
          pile.position.y = 0.1;
          layStacks(pile, h.map((col, i) => ({ x: at(i), z: 0.6, layers: col.map((v, j) => [v, colors[j]]) })), 0.17);
          sum.position.set(clamp(walk.x, -3.4, 3.4), last.reduce((a, b) => a + b, 0) + 0.6, 0.6);
          you.lay([[walk.x, 0, 1.9, 0.95, 0.6, C.blue, 0]]);
        },
      };
    },
  },

  budget: {
    controls: [range('income', 'Money in each month', 1000, 4000, 2000, 100), range('needs', 'Rent, food and bills', 400, 3000, 1000, 50), range('wants', 'Fun and treats', 0, 2000, 800, 50)],
    build(k) {
      house(k, -2.6, -2.7);
      lampPost(k, 4.2, -2);
      k.prop('plant', -0.9, 0, -2.3, 0.8);
      k.prop('barrel', 3, 0, -2.6, 0.9);
      k.box(8.4, 0.12, 2, C.wood, 0, 0.56, 0.5);
      for (const x of [-3.9, 0, 3.9]) k.box(0.16, 0.56, 1.7, C.bark, x, 0, 0.5);
      const spots = [-2.7, 0, 2.7], colors = [C.blue, C.down, C.gold], names = ['Needs', 'Treats', 'Kept'];
      const pile = k.many(GEO.coin, 500, 'metal'), h = [0, 0, 0, 0];
      const tags = spots.map((x, i) => {
        const glass = k.add(new THREE.Mesh(jar, k.colorMat('#d9f1f0', { look: 'glass' })), x, 0.68, 0.5);
        glass.scale.set(0.86, 1.95, 0.86); glass.castShadow = false;
        return k.sign(names[i], x, 3.05, 0.5);
      });
      const debt = k.sign('', 0, 1.6, 3.2, { color: C.white, bg: C.down });
      return {
        set({ income, needs, wants }) {
          const left = income - needs - wants, part = (n) => Math.round((100 * n) / income), over = Math.max(0, -left);
          [needs, wants, Math.max(0, left), over].forEach((v, i) => to(h, i, Math.min(i === 3 ? 1.2 : 1.5, (v / income) * 1.5)));
          tags.forEach((t, i) => t.write(`${names[i]} ${part([needs, wants, Math.max(0, left)][i])}%`));
          debt.write(`Owed ${num(over)}`); debt.userData.off = !over;
          return {
            stats: [['Left over each month', coins(left)], ['Three months of needs', coins(needs * 3)], ['Time to save that', left > 0 ? `${Math.ceil((needs * 3) / left)} months` : 'Never']],
            say: left < 0 ? `You spend ${coins(over)} more than you earn. Every month the gap turns into debt.`
              : left === 0 ? 'Every coin is gone by the end of the month. One broken phone and you must borrow.'
              : left / income >= 0.2 ? `You keep ${part(left)}% of what you earn. A common rule of thumb is 20%.` : `You keep ${part(left)}% of what you earn. Which slider would you move to keep more?`,
          };
        },
        draw() {
          const rows = spots.flatMap((x, i) => ring(5, 0.44, x, 0.5).map((p) => ({ ...p, layers: [[h[i], colors[i]]] })));
          pile.position.y = 0.76;
          layStacks(pile, [...rows, ...ring(3, 0.4, 0, 3.2).map((p) => ({ ...p, layers: [[h[3], C.down]] }))].map((r, i) => (i < 15 ? r : { ...r, low: true })), 0.27);
        },
      };
    },
  },

  insurance: {
    controls: [check('join', 'Share the risk with the village', false), range('risk', 'Fires per 100 houses each year', 1, 10, 3), act('year', 'Let a year pass', true), act('ten', 'Let ten years pass'), act('again', 'Start over')],
    build(k) {
      const N = 40, MINE = 20, COST = 1000, rand = m.rng(3);
      const walls = k.many(GEO.box, N, 'stone'), tops = k.many(roof, N, 'cloth'), doors = k.many(GEO.box, N, 'cloth'), stacks = k.many(GEO.box, N, 'stone');
      const at = (i) => [(i % 8 - 3.5) * 1.08, (Math.floor(i / 8) - 2) * 1.06 - 0.75], up = Array(N).fill(1);
      k.prop('barrel', 1.5, 0, 3.1, 0.8);
      const dish = k.add(new THREE.Mesh(bowl, k.colorMat(C.wood)), 0, 0, 3.1);
      dish.scale.set(1, 0.32, 1);
      const gold = k.many(GEO.coin, 160, 'metal'), pool = [0], potTag = k.sign('', 0, 1.9, 3.1), mineTag = k.sign('Yours', ...[at(MINE)[0], 1.55, at(MINE)[1]], { h: 0.36, bg: C.gold });
      let years, alone, together, burnt, saved, joined = false;
      const reset = () => { years = alone = together = 0; saved = 6000; burnt = new Set(); };
      reset();
      const fee = (risk) => COST * (risk / 100) * 1.25;
      const pass = ({ risk, join }) => {
        burnt = new Set(Array.from({ length: N }, (_, i) => i).filter(() => rand() < risk / 100));
        years++;
        alone += burnt.has(MINE) ? COST : 0;
        together += fee(risk);
        if (join) saved += N * fee(risk) - burnt.size * COST;
      };
      mineTag.renderOrder = 11;
      return {
        act: { year: pass, ten: (v) => { for (let i = 0; i < 10; i++) pass(v); }, again: reset },
        set({ join, risk }) {
          joined = join;
          up.forEach((_, i) => to(up, i, burnt.has(i) ? 0 : 1));
          to(pool, 0, join ? clamp(saved / 12000, 0.03, 1.3) : 0);
          potTag.write(`The village pot: ${num(saved)}`); potTag.userData.off = !join;
          const hit = burnt.has(MINE);
          return {
            stats: [['Years passed', num(years)], ['Your cost with no pot', coins(alone)], [`Your cost with the pot${join ? `, ${num(fee(risk), 1)} a year` : ''}`, coins(together)]],
            say: !years ? `Each house costs 1,000 coins to rebuild. ${risk} in 100 burn each year. Yours has the gold roof.`
              : `This year ${burnt.size} of 40 houses burned. ${hit ? (join ? 'Yours did too, and the pot paid for it.' : 'Yours did too, and you paid all 1,000 coins.') : join ? 'Yours was safe, and you still paid the fee.' : 'Yours was safe, and you paid nothing.'}`,
          };
        },
        draw() {
          const ash = '#3d3835';
          walls.lay(up.map((u, i) => { const [x, z] = at(i); return [x, 0, z, 0.66, 0.24 + 0.24 * u, 0.56, u > 0.5 ? '#f3e6cf' : ash]; }));
          tops.lay(up.map((u, i) => { const [x, z] = at(i); return [x, 0.24 + 0.24 * u, z, 0.8, 0.06 + 0.3 * u, 0.68, u < 0.5 ? ash : i === MINE ? C.gold : joined ? C.blue : '#b9583c']; }));
          doors.lay(up.map((u, i) => { const [x, z] = at(i); return [x, 0, z + 0.28, 0.16, 0.28 * u, 0.03, C.bark]; }));
          stacks.lay(up.map((u, i) => { const [x, z] = at(i); return [x + 0.2, 0.3, z - 0.12, 0.1, 0.44, 0.1, u > 0.5 ? '#a85c45' : ash]; }));
          gold.position.y = 0.1;
          layStacks(gold, ring(6, 0.5, 0, 3.1).map((p) => ({ ...p, layers: [[pool[0], C.gold]] })), 0.24);
        },
      };
    },
  },

  mind: {
    controls: [act('next', 'Next three months', true), act('sell', 'Sell everything'), act('buy', 'Buy back in'), act('end', 'Skip to the end'), act('again', 'Start a new ride')],
    start: { board: false },
    build(k) {
      const X = (i) => (i / 60 - 0.5) * 9.4, Y = (p) => 0.45 + Math.min(4.4, p * 0.0175), Z = -0.8;
      const posts = k.many(GEO.box, 130, 'wood'), ties = k.many(GEO.box, 61, 'wood'), marks = k.many(GEO.cone, 60, 'paint');
      const rails = [-0.22, 0.22].map(() => k.add(new THREE.Mesh(new THREE.BufferGeometry(), k.colorMat(C.down, { look: 'metal' }))));
      const cart = k.sub(X(0), Y(100), Z);
      cart.box(0.72, 0.34, 0.5, C.blue, 0, 0.12, 0);
      cart.box(0.12, 0.62, 0.5, C.blue, -0.34, 0.12, 0);
      for (const x of [-0.24, 0.24]) for (const z of [-0.22, 0.22]) cart.tube(0.09, 0.05, C.grey, x, 0.08, z).rotation.x = Math.PI / 2;
      people(cart, 1).lay([[0, 0.02, 0, 0.82, Math.PI / 2, C.gold, 1]]);
      const tag = cart.sign('100', 0, 1.6, 0, { h: 0.5 });
      booth(k, -3.2, 2.3, C.down).group.scale.setScalar(0.62);
      k.prop('bench', 2.8, 0, 2.4, 1.1);
      let seed = 71, path, month, own, cash, units, trades;
      const start = () => { path = m.ride(m.rng(seed)); month = 0; own = true; cash = 0; units = 1; trades = []; };
      start();
      month = 60; // the map shows a finished ride until someone climbs in
      let boarded = false;
      const step = (n) => { month = Math.min(60, month + n); };
      return {
        act: {
          next: () => step(3), end: () => step(60),
          sell() { if (own) { cash = units * path[month]; own = false; trades.push([month, false]); } },
          buy() { if (!own) { units = cash / path[month]; own = true; trades.push([month, true]); } },
          again() { seed = Math.floor(Math.random() * 1e9); start(); },
          first() { seed = 71; start(); }, // the ride that the opening guess is about
        },
        set(v) {
          if (v.board && !boarded) { boarded = true; start(); }
          const now = path[month], top = Math.max(...path.slice(0, month + 1)), mine = own ? units * now : cash, fall = (now / top - 1) * 100;
          const spots = path.slice(0, Math.max(2, month + 1)).map((p, i) => new THREE.Vector3(X(i), month || !i ? Y(p) : Y(100), 0));
          rails.forEach((r, j) => { r.geometry.dispose(); r.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spots), spots.length * 3, 0.045, 6); r.position.set(0, 0, Z + (j ? 0.22 : -0.22)); });
          const seen = path.slice(0, month + 1);
          posts.lay(seen.flatMap((p, i) => (i % 2 ? [] : [-0.24, 0.24].map((z) => [X(i), 0, Z + z, 0.07, Y(p), 0.07, '#a9794b']))));
          ties.lay(seen.map((p, i) => [X(i), Y(p) - 0.08, Z, 0.08, 0.05, 0.62, '#a9794b']));
          marks.lay(trades.map(([i, buy]) => [X(i), Y(path[i]) + 0.9, Z, 0.13, 0.32, 0.13, buy ? C.up : C.down]));
          to(cart.group.position, 'x', X(month)); to(cart.group.position, 'y', Y(now));
          tag.write(own ? num(mine) : `Out: ${num(mine)}`);
          const gap = mine - now;
          return {
            stats: [['Your money', coins(mine)], ['If you never touched it', coins(now)], ['Below the highest point', pct(fall)]],
            say: month === 0 ? 'You put 100 coins in a fund that owns hundreds of companies. Off you go.'
              : month === 60 ? (Math.abs(gap) < 0.5 ? 'Five years are up. You sat through all of it, so you got all of it.' : gap < 0 ? `Five years are up. Getting out and in cost you ${coins(-gap)}.` : `Five years are up. You beat sitting still by ${coins(gap)}. Ride a few more and count how often that happens.`)
              : !own ? 'You are out. It feels calm. But when would it feel safe to get back in?'
              : fall < -15 ? 'It hurts, and the news says worse is coming. What do you do?' : 'All good so far. This is the easy part.',
          };
        },
        draw() {},
      };
    },
  },

  costs: {
    controls: [range('years', 'Years', 1, 30, 20), range('fee', 'Fee each year', 0, 3, 0, 0.1, '%'), range('tax', 'Tax on what you gain', 0, 40, 0, 1, '%'), check('yearly', 'Sell and buy again every year', false)],
    build(k) {
      const pile = k.many(GEO.coin, 1700, 'metal'), a = Array(30).fill(0), b = Array(30).fill(0), c = Array(30).fill(0), x = (i) => (i - 14.5) * 0.31;
      k.box(9.6, 0.1, 0.9, C.wood, 0, 0, 0.4);
      house(k, -3.4, -2.6, { s: 0.95 }); lampPost(k, 4.3, -2.1); k.prop('plant', -1.7, 0, -2.2, 0.8); k.prop('barrel', 2.6, 0, -2.6, 0.9);
      people(k, 1).lay([[-2.2, 0, -1.4, 1, 0.5, C.up, 2]]);
      const last = k.sign('', 0, 0, 0.4), names = [['Yours', C.gold, C.ink], ['Tax', C.down, C.white], ['Fees', '#5f7078', C.white]].map(([t, bg, color], i) => k.sign(t, -1.2 + i * 1.3, 0.5, 2.1, { bg, color, h: 0.4 }));
      names[0].position.x = -1.35;
      return {
        set(v) {
          const rows = m.afterCosts(v), s = 3.8 / (1000 * 1.08 ** Math.max(v.years, 5)), end = rows.at(-1), all = end.kept + end.tax + end.fees;
          for (let i = 0; i < 30; i++) { to(a, i, (rows[i]?.kept ?? 0) * s); to(b, i, (rows[i]?.tax ?? 0) * s); to(c, i, (rows[i]?.fees ?? 0) * s); }
          last.position.set(x(v.years - 1), all * s + 0.55, 0.4);
          last.write(`Year ${v.years}`);
          return {
            stats: [['You keep', coins(end.kept)], ['Gone to fees', coins(end.fees)], ['Gone to tax', coins(end.tax)]],
            say: all - end.kept < 1 ? `With no costs, 1,000 coins growing 8% a year become ${coins(all)}.` : `Costs took ${num((100 * (all - end.kept)) / (all - 1000))}% of everything your money earned.`,
          };
        },
        draw: () => layStacks(pile, a.map((h, i) => ({ x: x(i), z: 0.4, layers: [[h, C.gold], [b[i], C.down], [c[i], C.grey]] })), 0.14),
      };
    },
  },

  books: {
    controls: [range('cups', 'Cups sold a month', 0, 3000, 1500, 50), range('price', 'Price of a cup', 2, 10, 5, 0.5), range('loan', 'Bank loan', 0, 14000, 5000, 500), range('fall', 'The shop loses value', 0, 100, 0, 5, '%')],
    start: { page: 'profit' },
    build(k) {
      const bars = k.many(GEO.box, 8, 'paint'), from = Array(6).fill(0), tall = Array(6).fill(0);
      k.box(9.4, 0.12, 1.5, C.wood, 0, 0, 0);
      const line = k.box(9.2, 0.03, 0.05, C.ink, 0, 0, 0.7);
      k.plaque('Mira’s books', 2.6, 0.55, 0, 0.5, 2.35).rotation.x = -0.5;
      k.box(2.8, 0.42, 0.6, C.bark, 0, 0, 2.1);
      lampPost(k, -4.7, -1.8); k.prop('plant', 4.6, 0, -1.8, 0.9); k.prop('teaset', 2.2, 0.12, 2.2, 0.9);
      k.box(1.1, 0.12, 0.8, C.wood, 2.2, 0, 2.2);
      const tags = Array.from({ length: 6 }, () => k.sign('', 0, 0, 0.5, { h: 0.36 }));
      const X = { profit: [-3.75, -2.25, -0.75, 0.75, 2.25, 3.75], owns: [-1.9, -1.9, -1.9, 1.9, 1.9, 0] };
      let page = 'profit', tint = [];
      return {
        set(v) {
          page = v.page;
          let list, out;
          if (page === 'profit') {
            const sales = v.cups * v.price, tea = v.cups * 1.5, wages = 3500, interest = (v.loan * 0.09) / 12, before = sales - tea - wages - interest, tax = Math.max(0, before * 0.25), profit = before - tax;
            let level = sales;
            list = [['Sales', 0, sales, C.up], ...[['Tea', tea], ['Wages, rent', wages], ['Interest', interest], ['Tax', tax]].map(([t, n]) => { level -= n; return [t, level, n, C.down]; }), ['Profit', Math.min(0, profit), Math.abs(profit), profit >= 0 ? C.gold : C.down]];
            list.forEach((l, i) => { l[4] = i === 5 ? profit : i ? -l[2] : l[2]; });
            const need = Math.ceil((wages + interest) / (v.price - 1.5));
            out = { stats: [['Sales', coins(sales)], ['Profit', coins(profit)], ['Profit from each 100 of sales', sales ? num((100 * profit) / sales) : 'None']],
              say: profit < 0 ? `Mira loses money. At this price she must sell ${num(need)} cups just to break even.` : `Mira breaks even at ${num(need)} cups. Every cup after that is mostly profit.` };
          } else {
            const shop = 10000 * (1 - v.fall / 100), stock = 2000, cash = 3000, total = shop + stock + cash, own = total - v.loan;
            list = [['Shop', stock + cash, shop, C.blue], ['Tea in stock', cash, stock, '#6fa3d6'], ['Cash', 0, cash, '#a9cbe8'], ['Loan', 0, v.loan, C.down], [own >= 0 ? 'Mira’s part' : 'Missing', own >= 0 ? v.loan : total, Math.abs(own), own >= 0 ? C.gold : '#7d2d20'], ['', 0, 0, C.gold]];
            list.forEach((l) => { l[4] = l[2]; });
            out = { stats: [['Everything she owns', coins(total)], ['What she owes', coins(v.loan)], ['Mira’s part', coins(own)]],
              say: own < 0 ? 'She owes more than everything is worth. If the bank wants its money now, the business is finished.' : v.fall ? `The shop is worth less, but the loan has not changed. Mira’s part takes the whole hit.` : 'Both towers are always the same height. Whatever the bank did not pay for belongs to Mira.' };
          }
          const low = Math.min(0, ...list.map((l) => l[1])), high = Math.max(1, ...list.map((l) => l[1] + l[2])), s = 3.5 / (high - low), y0 = 0.12 - low * s;
          line.position.y = y0; line.visible = page === 'profit';
          tint = list.map((l) => l[3]);
          list.forEach(([t, lo, n], i) => {
            to(from, i, y0 + lo * s); to(tall, i, n * s);
            tags[i].write(t ? `${t} ${num(list[i][4])}` : ' '); tags[i].userData.off = !t || (page === 'owns' && n < 1);
          });
          return out;
        },
        draw() {
          const owns = page === 'owns', wide = owns ? 2.1 : 1.05;
          bars.lay(tall.map((h, i) => [X[page][i], from[i], 0, h > 0.004 ? wide : 0.001, h, owns ? 1.3 : 0.9, tint[i]]));
          tags.forEach((t, i) => { t.position.set(owns ? X.owns[i] + (i < 3 ? -2.3 : 2.4) : X.profit[i], owns ? from[i] + tall[i] / 2 : from[i] + tall[i] + 0.32, owns ? 0 : 0.5); });
        },
      };
    },
  },

  forex: {
    controls: [range('now', 'Shells for one coin today', 50, 150, 100), range('later', 'Shells for one coin later', 50, 150, 100), range('cut', 'The money changer keeps', 0, 6, 0, 0.5, '%')],
    build(k) {
      booth(k, 0, -2, C.blue, '#8a4f7d');
      k.box(3, 0.9, 0.1, C.bark, 0, 3.05, -2.25);
      const board = k.sign('', 0, 3.5, -2, { h: 0.6, color: C.white, bg: C.ink });
      const spots = [-3.1, 0, 3.1], SHELL = '#f0b9a6', h = [0, 0, 0];
      spots.forEach((x) => { k.box(2.2, 0.12, 2, C.stone, x, 0, 1.1); });
      for (const x of [-1.55, 1.55]) { const a = k.cone(0.24, 0.5, C.white, x - 0.2, 0.42, 1.1); a.rotation.z = -Math.PI / 2; k.box(0.5, 0.12, 0.12, C.white, x - 0.4, 0.36, 1.1); }
      const pile = k.many(GEO.coin, 500, 'metal'), tags = spots.map((x) => k.sign('', x, 0, 1.1));
      k.prop('shell', -2.4, 1.08, -1.9, 0.5, 1); k.prop('crate', 3, 0, -2.2, 0.9, 0.3); k.prop('barrel', -3, 0, -2.4, 0.9);
      people(k, 2).lay([[-1.1, 0, -0.5, 1, Math.PI, C.down, 0], [1.2, 0, -0.55, 1, Math.PI - 0.3, C.up, 2]]);
      return {
        set({ now, later, cut }) {
          const keep = 1 - cut / 100, shells = 1000 * now * keep, back = (shells / later) * keep, move = (later / now - 1) * 100;
          board.write(`1 coin = ${later} shells`);
          to(h, 0, 1.4); to(h, 1, clamp(shells / 100000, 0, 1.6) * 1.4); to(h, 2, clamp(back / 1000, 0, 2.1) * 1.4);
          tags[0].write('You had 1,000 coins'); tags[1].write(`You hold ${num(shells)} shells`); tags[2].write(`You get ${num(back)} coins`);
          return {
            stats: [['Your trip in and out', pct(back / 10 - 100, 1)], ['The coin against the shell', pct(move, 1)], ['A 40,000-shell phone costs', coins(40000 / later)]],
            say: Math.abs(move) < 0.5 ? (cut ? `The rate did not move, and you still lost ${coins(1000 - back)} to the money changer.` : 'The rate did not move, so you get back exactly what you had.')
              : move > 0 ? 'The coin grew stronger. Each coin buys more shells, so your shells turn into fewer coins.' : 'The coin grew weaker. Each shell buys more coins, so you gain, but foreign phones cost you more.',
          };
        },
        draw() {
          pile.position.y = 0.12;
          layStacks(pile, spots.flatMap((x, i) => ring(6, 0.62, x, 1.1).map((p) => ({ ...p, layers: [[h[i], i === 1 ? SHELL : C.gold]] }))), 0.26);
          tags.forEach((t, i) => { t.position.y = h[i] + 0.65; });
        },
      };
    },
  },

  crypto: {
    controls: [range('block', 'Block', 1, 6, 2), act('change', 'Change this old payment', true), act('redo', 'Redo the work on this block'), act('undo', 'Put everything back'), range('fall', 'The price falls by', 0, 95, 50, 5, '%')],
    start: { view: 'chain' },
    build(k) {
      const PAID = ['Mira pays Omar 5', 'Omar pays Lena 3', 'Lena pays Mira 9', 'Sam pays Omar 2', 'Mira pays Sam 7', 'Lena pays Sam 4'];
      const fresh = () => { let prev = '00000000'; return PAID.map((text) => { const b = { prev, text, n: m.mine(prev, text) }; prev = m.blockPrint(b); return b; }); };
      let blocks = fresh(), ok = m.checkChain(blocks), picked = 1;
      const chain = k.sub(), swing = k.sub(), x = (i) => (i - 2.5) * 1.62, lift = Array(6).fill(0);
      chain.box(10, 0.1, 1.9, C.stone, 0, 0, 0);
      const cubes = chain.many(GEO.box, 6, 'metal'), faces = chain.many(GEO.box, 6, 'window');
      const link = new THREE.TorusGeometry(0.17, 0.05, 8, 18), links = Array.from({ length: 5 }, (_, i) => [0, 1].map((j) => { const l = chain.add(new THREE.Mesh(link, k.colorMat(C.grey)), (x(i) + x(i + 1)) / 2 + (j - 0.5) * 0.2, 0.75, 0); l.rotation.x = j ? Math.PI / 2 : 0; return l; }));
      const tags = PAID.map((_, i) => chain.sign('', x(i), 1.75, 0, { h: 0.36 })), note = chain.sign('', 0, 2.75, 0, { h: 0.46, color: C.white, bg: C.ink });
      cubes.userData.onClick = (i) => k.put('block', i + 1);
      cubes.userData.tip = (i) => `Block ${i + 1}: ${blocks[i].text}`;
      const bars = [-2.4, 0, 2.4].map((bx, i) => swing.box(1.2, 1, 1.2, [C.gold, C.down, C.up][i], bx, 0.1, 0)), names = bars.map((b) => swing.sign('', b.position.x, 0, 0.4));
      swing.box(7.4, 0.1, 2, C.stone, 0, 0, 0);
      k.prop('chest', -3.7, 0, 2.7, 1.2, 0.5); k.prop('lantern', 3.9, 0, 2.4, 0.7); k.prop('stump', 4.2, 0, -2.6, 0.9);
      let view = 'chain';
      return {
        act: {
          change({ block }) { const b = blocks[block - 1]; b.text = PAID[block - 1].replace(/\d+$/, (n) => n + '00'); },
          redo({ block }) { const b = blocks[block - 1]; b.prev = block > 1 ? m.blockPrint(blocks[block - 2]) : '00000000'; b.n = m.mine(b.prev, b.text); },
          undo() { blocks = fresh(); },
        },
        set(v) {
          view = v.view;
          chain.group.visible = view === 'chain'; swing.group.visible = view === 'swing';
          for (const t of [...tags, note]) t.userData.off = view !== 'chain';
          for (const t of names) t.userData.off = view !== 'swing';
          if (view === 'swing') {
            const left = 100 - v.fall, rise = (100 / left - 1) * 100;
            [100, left, 100].forEach((n, i) => { to(bars[i].scale, 'y', Math.max(0.02, n * 0.028)); names[i].position.y = 0.55 + n * 0.028; });
            names[0].write('Bought at 100'); names[1].write(`Fell to ${num(left)}`); names[2].write(`Needs ${pct(rise)}`);
            return { stats: [['100 coins become', num(left)], ['Rise needed to get back', pct(rise)]], say: v.fall >= 50 ? `After a ${v.fall}% fall, a ${v.fall}% rise is nowhere near enough. The bottom is a long way down.` : 'Falls hurt more than rises help, because the rise starts from a smaller pile.' };
          }
          picked = v.block - 1;
          ok = m.checkChain(blocks);
          lift.forEach((_, i) => to(lift, i, i === picked ? 0.16 : 0));
          tags.forEach((t, i) => t.write(m.blockPrint(blocks[i]).slice(0, 6)));
          note.write(blocks[picked].text);
          const bad = ok.filter((o) => !o).length, changed = blocks.some((b, i) => b.text !== PAID[i]);
          return { stats: [['Payment in this block', blocks[picked].text], ['Fingerprint', m.blockPrint(blocks[picked])], ['Broken blocks', num(bad)]],
            say: !changed ? 'Every block carries the fingerprint of the one before it. All six fit together.'
              : bad ? `The fingerprint changed, so ${bad} ${bad === 1 ? 'block no longer fits' : 'blocks no longer fit'}. Everyone with a copy can see it.` : 'You rebuilt the whole chain. On a real network, thousands of computers add new blocks faster than you can redo old ones.' };
        },
        draw() {
          if (view !== 'chain') return;
          cubes.lay(lift.map((l, i) => [x(i), 0.1 + l, 0, 1.12, 1.12, 1.12, ok[i] ? C.up : C.down]));
          faces.lay(lift.map((l, i) => [x(i), 0.3 + l, 0.56, 0.8, 0.72, 0.03, ok[i] ? '#0d4634' : '#6d1f12']));
          tags.forEach((t, i) => { t.position.y = 1.55 + lift[i]; });
          links.forEach((pair, i) => pair.forEach((l, j) => { l.material = k.colorMat(ok[i + 1] ? C.grey : C.down); l.position.x = (x(i) + x(i + 1)) / 2 + (j - 0.5) * (ok[i + 1] ? 0.2 : 0.42); l.position.y = ok[i + 1] ? 0.68 : 0.2; }));
        },
      };
    },
  },

  futures: {
    controls: [range('price', 'Price of tea at harvest', 40, 160, 100), check('deal', 'Shake hands on 100 today', false), range('size', 'Contracts', 1, 5, 2), range('move', 'The price moves', -20, 20, 0, 1, '%')],
    start: { view: 'farm' },
    build(k) {
      const bushes = k.many(leafy, 40, 'leaf');
      bushes.lay(Array.from({ length: 40 }, (_, i) => [(i % 10 - 4.5) * 0.86, 0, -3.3 + Math.floor(i / 10) * 0.62, 0.62, 0.62, 0.62, i % 3 ? '#4f8a3f' : '#639b46', i]));
      const farm = k.sub(), bet = k.sub(), spots = [-2.7, 2.7], h = [0, 0], g = [0, 0];
      const sacks = farm.many(sack, 10, 'cloth');
      sacks.lay(Array.from({ length: 10 }, (_, i) => { const row = i < 4 ? 0 : i < 7 ? 1 : i < 9 ? 2 : 3, at = [i, i - 4, i - 7, 0][row] - (3 - row) / 2; return [at * 0.62, row * 0.44, 0.1, 0.32, 0.5, 0.32, row % 2 ? '#d6b98a' : '#c9a873', i]; }));
      farm.box(2.9, 0.08, 1.2, C.wood, 0, -0.02, 0.1);
      people(farm, 2).lay([[-1.75, 0, 1.4, 1.15, 0.9, '#8a6b3a', 2], [1.75, 0, 1.4, 1.15, -0.9, C.up, 0]]);
      const paper = farm.plaque('100 coins a sack', 1.5, 0.5, 0, 0.62, 1.75, { color: C.ink, bg: '#fff6e2' });
      paper.rotation.x = -0.45;
      const desk = farm.box(1.5, 0.42, 0.6, C.bark, 0, 0, 1.65);
      const pile = k.many(GEO.coin, 400, 'metal'), tags = spots.map((x) => farm.sign('', x, 0, 2.7)), betTags = spots.map((x) => bet.sign('', x, 0, 1));
      spots.forEach((x) => { farm.box(1.7, 0.1, 1.5, C.stone, x, -0.02, 2.7); bet.box(2, 0.1, 1.9, C.stone, x, -0.02, 1); });
      const need = bet.box(1.9, 0.05, 1.8, C.down, spots[0], 0, 1, { look: 'glass', opacity: 0.7 }), needTag = bet.sign('', spots[0] + 2.3, 0, 1, { h: 0.34, color: C.white, bg: C.down });
      let view = 'farm';
      return {
        set(v) {
          view = v.view;
          farm.group.visible = view === 'farm'; bet.group.visible = view === 'bet';
          for (const t of tags) t.userData.off = view !== 'farm';
          for (const t of [...betTags, needTag]) t.userData.off = view !== 'bet';
          if (view === 'farm') {
            const paid = v.deal ? 100 : v.price, earns = (paid - 70) * 100, saves = (130 - paid) * 100;
            paper.visible = desk.visible = v.deal;
            to(h, 0, clamp(Math.abs(earns) / 6000, 0, 1.4)); to(h, 1, clamp(Math.abs(saves) / 6000, 0, 1.4)); g[0] = earns; g[1] = saves;
            tags[0].write(`Farmer ${pct(earns).replace('%', '')}`); tags[1].write(`Mira ${pct(saves).replace('%', '')}`);
            tags.forEach((t, i) => { t.position.y = clamp(Math.abs(i ? saves : earns) / 6000, 0, 1.4) + 0.6; });
            return { stats: [['Tea costs at harvest', coins(v.price)], ['They trade at', coins(paid)], ['Farmer’s profit', coins(earns)], ['Mira’s profit', coins(saves)]],
              say: v.deal ? (v.price === 100 ? 'The deal is done. Now move the harvest price and watch nothing happen to either of them.' : v.price > 100 ? 'Tea got dearer, and Mira still pays 100. The farmer missed out, but he slept well.' : 'Tea got cheaper, and the farmer still gets 100. Mira overpaid, but her plans held.')
                : earns < 0 ? 'The farmer grew tea all year and lost money on it.' : saves < 0 ? 'Mira’s tea costs more than she can charge for it.' : 'Without a deal, both of them are at the mercy of the harvest price.' };
          }
          const worth = v.size * 1000, change = (worth * v.move) / 100, account = 500 + change, needed = v.size * 75;
          g[0] = account; g[1] = worth;
          to(h, 0, clamp(account / 1000, 0, 1.55) * 2); to(h, 1, (worth / 5000) * 2.4);
          betTags[0].write(`Your account ${num(account)}`); betTags[1].write(`Tea you control ${num(worth)}`);
          betTags[0].position.y = clamp(account / 1000, 0, 1.55) * 2 + 0.65; betTags[1].position.y = (worth / 5000) * 2.4 + 0.65;
          need.position.y = 0.08 + (needed / 1000) * 2; needTag.position.y = need.position.y; needTag.write(`Must stay above ${num(needed)}`);
          return { stats: [['Your result', coins(change)], ['Your own 500 coins changed by', pct(change / 5)], ['Move that empties the account', pct((-500 / worth) * 100)]],
            say: account <= 0 ? 'The account is empty, and you may owe the broker the rest.' : account < needed ? 'Margin call. Pay in more today or the broker closes your bet.'
              : v.move === 0 ? `You put down 500 coins and control tea worth ${num(worth)}.` : `Tea moved ${pct(v.move)}. Your account moved ${pct(change / 5)}.` };
        },
        draw() {
          pile.position.y = 0.08;
          layStacks(pile, spots.flatMap((x, i) => ring(5, 0.44, x, view === 'farm' ? 2.7 : 1).map((p) => ({ ...p, layers: [[h[i], view === 'farm' && g[i] < 0 ? C.down : i && view === 'bet' ? C.blue : C.gold]] }))), 0.25);
        },
      };
    },
  },
};
