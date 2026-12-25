// Finance maths shared by the 3D exhibits, the server's market and the tests. No DOM, no Three.js.

export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Always draws exactly two numbers, so a seeded sequence stays aligned.
export const gauss = (rand) => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());

const sum = (list) => list.reduce((a, b) => a + b, 0);

/** Year-end balances when paying in `monthly`, with interest added monthly. */
export function savings(monthly, ratePct, years) {
  const out = [];
  let total = 0;
  for (let m = 1; m <= years * 12; m++) {
    total = total * (1 + ratePct / 1200) + monthly;
    if (m % 12 === 0) out.push({ paid: monthly * m, total });
  }
  return out;
}

/** Year-end balances of a debt. `months` is Infinity when the payment never clears it. */
/** Plain sums on someone's own monthly numbers. `real` is the total in today's money when prices rise 3% a year. */
export function ownSums({ pay, needs, treats, saved, years, growth }) {
  const left = pay - needs - treats, monthly = Math.max(0, left);
  const total = saved * (1 + growth / 1200) ** (years * 12) + savings(monthly, growth, years).at(-1).total;
  return { left, part: pay ? (100 * left) / pay : 0, lasts: needs ? saved / needs : 0, short: needs * 3 - saved, paid: saved + monthly * 12 * years, total, real: total / 1.03 ** years };
}

export function debt(owed, payment, ratePct, maxYears = 40) {
  const balances = [];
  let left = owed, paid = 0, months = Infinity;
  for (let m = 1; m <= maxYears * 12; m++) {
    left *= 1 + ratePct / 1200;
    const now = Math.min(payment, left);
    left -= now;
    paid += now;
    if (m % 12 === 0 || left < 0.005) balances.push(left);
    if (left < 0.005) { months = m; break; }
  }
  return { balances, months, interest: months === Infinity ? Infinity : paid - owed };
}

/** What a bond is worth today: every future payment, discounted at the market rate. */
export function bondPrice(coupon, ratePct, years, face = 100) {
  const d = 1 + ratePct / 100;
  let price = face / d ** years;
  for (let y = 1; y <= years; y++) price += coupon / d ** y;
  return price;
}

/** Discounted yearly profits for `years`, then slow growth forever. Needs discountPct > foreverPct. */
export function valuation(profit, growthPct, discountPct, years = 10, foreverPct = 2) {
  const g = 1 + growthPct / 100, d = 1 + discountPct / 100, f = 1 + foreverPct / 100;
  const parts = Array.from({ length: years }, (_, i) => {
    const raw = profit * g ** (i + 1);
    return { raw, today: raw / d ** (i + 1) };
  });
  const after = (parts[years - 1].raw * f) / (d - f) / d ** years;
  return { parts, after, total: sum(parts.map((p) => p.today)) + after };
}

/** 100 of your own money, bet `times` over. `callAt` is the price move that triggers a margin call. */
export function leverage(times, movePct, short = false, keep = 0.1) {
  const stake = 100 * times, now = stake * (1 + movePct / 100);
  const owed = short ? now : stake - 100;
  const held = short ? stake + 100 : now;
  const callAt = short
    ? (1 - keep * times) / (times * (1 + keep))
    : (keep * times - 1) / (times * (1 - keep));
  return { owed, held, yours: held - owed, callAt: callAt * 100, called: held - owed < keep * now };
}

const bell = (x) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI);
function bellArea(x) { // Zelen & Severo approximation, error below 7.5e-8
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const tail = bell(x) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - tail : tail;
}

/** Black-Scholes. Time in days, volatility and interest in percent. `perDay` is value lost per day. */
export function option({ spot, strike, days, vol, call = true, rate = 3 }) {
  const side = call ? 1 : -1;
  if (days <= 0) {
    const value = Math.max(0, side * (spot - strike));
    return { value, delta: value > 0 ? side : 0, perDay: 0 };
  }
  const t = days / 365, s = vol / 100, r = rate / 100, root = Math.sqrt(t);
  const d1 = (Math.log(spot / strike) + (r + (s * s) / 2) * t) / (s * root), d2 = d1 - s * root;
  const later = strike * Math.exp(-r * t);
  const value = side * (spot * bellArea(side * d1) - later * bellArea(side * d2));
  const yearly = (spot * bell(d1) * s) / (2 * root) + side * r * later * bellArea(side * d2);
  return { value, delta: side * bellArea(side * d1), perDay: yearly / 365 };
}

/** Match an order against [price, quantity] levels sorted best first. The input book is not changed. */
export function fillOrder(book, { side, type, qty, limit }) {
  const levels = (side === 'buy' ? book.asks : book.bids).map((l) => [...l]);
  const fills = [];
  let left = qty;
  for (const level of levels) {
    const priceOk = type === 'market' || (side === 'buy' ? level[0] <= limit : level[0] >= limit);
    if (!left || !priceOk) break;
    const n = Math.min(left, level[1]);
    level[1] -= n;
    left -= n;
    fills.push([level[0], n]);
  }
  const filled = qty - left;
  return { fills, filled, left, avg: filled ? sum(fills.map(([p, n]) => p * n)) / filled : null, levels: levels.filter((l) => l[1]) };
}

/** Growth and bumpiness of a mix. `assets` are { growth, risk }, `corr` is the full matrix. */
export function mix(weights, assets, corr) {
  let variance = 0;
  weights.forEach((a, i) => weights.forEach((b, j) => { variance += a * b * assets[i].risk * assets[j].risk * corr[i][j]; }));
  return { growth: sum(weights.map((w, i) => w * assets[i].growth)), risk: Math.sqrt(variance) };
}

/** 100 coins spread over n companies for one year, repeated `lives` times. Returns yearly results as fractions. */
export function yearOutcomes(n, lives, rand) {
  return Array.from({ length: lives }, () => {
    const market = 0.08 + 0.15 * gauss(rand);
    return sum(Array.from({ length: n }, () => Math.max(-1, market + 0.35 * gauss(rand)))) / n;
  });
}

export function randomPrices(days, rand, yearlyGrowth = 0.07, yearlyVol = 0.18) {
  const out = [100];
  const drift = (yearlyGrowth - yearlyVol ** 2 / 2) / 252, step = yearlyVol / Math.sqrt(252);
  while (out.length < days) out.push(out[out.length - 1] * Math.exp(drift + step * gauss(rand)));
  return out;
}

export const average = (prices, n, i) => sum(prices.slice(i - n + 1, i + 1)) / n;

/** Own shares only while the fast average is above the slow one. Decides on day i, earns from day i + 1. */
export function backtest(prices, fast, slow, feePct) {
  let mine = 100, hold = 100, own = false;
  const signals = [];
  for (let i = slow - 1; i < prices.length - 1; i++) {
    const want = average(prices, fast, i) > average(prices, slow, i);
    if (want !== own) {
      own = want;
      mine *= 1 - feePct / 100;
      signals.push([i, want]);
    }
    const step = prices[i + 1] / prices[i];
    if (own) mine *= step;
    hold *= step;
  }
  return { mine, hold, signals };
}

/** What `start` coins become after costs. Losses include the growth that the missing money would have earned. */
export function afterCosts({ start = 1000, growth = 8, years, fee, tax, yearly = false }) {
  const up = 1 + growth / 100, keep = 1 - fee / 100;
  let mine = start;
  return Array.from({ length: years }, (_, i) => {
    const before = mine, y = i + 1;
    mine *= up * keep;
    if (yearly) mine -= Math.max(0, mine - before) * (tax / 100);
    const kept = yearly ? mine : mine - Math.max(0, mine - start) * (tax / 100), noTax = start * (up * keep) ** y, noCosts = start * up ** y;
    return { kept, tax: noTax - kept, fees: noCosts - noTax };
  });
}

/** Sixty months of a fund that rises, crashes hard somewhere in the middle, and climbs back. */
export function ride(rand) {
  const out = [100], crash = 14 + Math.floor(rand() * 20), long = 4 + Math.floor(rand() * 4), deep = 0.32 + rand() * 0.16, climb = 14 + Math.floor(rand() * 10);
  for (let i = 1; i <= 60; i++) {
    const drift = i < crash ? 0.011 : i < crash + long ? Math.log(1 - deep) / long : i < crash + long + climb ? 0.024 : 0.008;
    out.push(out[i - 1] * Math.exp(drift + 0.022 * gauss(rand)));
  }
  return out;
}

/** A tiny stand-in for the fingerprints that blockchains use. Real ones are far longer. */
export function fingerprint(text) {
  let h = 0x811c9dc5;
  for (let round = 0; round < 3; round++) for (const c of text) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193); h ^= h >>> 15; }
  return (h >>> 0).toString(16).padStart(8, '0');
}
/** Search for a number that makes a block's fingerprint start with 00. */
export function mine(prev, text) {
  for (let n = 0; ; n++) if (fingerprint(`${prev}|${text}|${n}`).startsWith('00')) return n;
}
export const blockPrint = (b) => fingerprint(`${b.prev}|${b.text}|${b.n}`);
/** A block holds only when its own fingerprint is good and it points at the real fingerprint of the block before it, all the way back. */
export function checkChain(blocks) {
  let ok = true, last = '00000000';
  return blocks.map((b) => { const print = blockPrint(b); ok = ok && b.prev === last && print.startsWith('00'); last = print; return ok; });
}
