import { rng, gauss } from '../public/js/math.js';

export const START_DAY = 60; // days of history a new learner can already see
export const FUND = 'TOWN';

export const STOCKS = {
  MIRA: { name: "Mira's Tea", about: 'Tea shops. Steady customers, modest growth.', start: 40, beta: 0.7, vol: 0.011, news: 0.035,
    good: ['opens three new tea shops', 'says cold tea is selling out', 'signs a deal with the railway'],
    bad: ['pays more for tea leaves', 'closes a shop after a leak', 'loses customers to a rival'] },
  HARV: { name: 'Harvest Grain', about: 'Food. People eat in good years and bad, so it moves slowly.', start: 85, beta: 0.4, vol: 0.007, news: 0.02,
    good: ['reports a record harvest', 'wins the school meals contract', 'cuts its transport costs'],
    bad: ['loses part of its crop to floods', 'recalls a batch of flour', 'warns of a dry season'] },
  BRIK: { name: 'Brik & Beam', about: 'Building work. Booms and slumps with the whole economy.', start: 60, beta: 1.4, vol: 0.013, news: 0.03,
    good: ['wins the new harbour project', 'finishes the bridge early', 'sees home orders jump'],
    bad: ['delays the new harbour', 'warns that builders are hard to find', 'loses a big customer'] },
  VOLT: { name: 'Voltbay Scooters', about: 'Electric scooters. Growing fast, not yet reliable.', start: 120, beta: 1.6, vol: 0.022, news: 0.05,
    good: ['doubles its scooter orders', 'shows a battery that lasts a week', 'enters four new cities'],
    bad: ['recalls 9,000 scooters', 'misses its sales target', 'says its factory is running late'] },
  PILL: { name: 'Pillbox Labs', about: 'Medicines. One trial result can change everything.', start: 95, beta: 0.6, vol: 0.016, news: 0.06,
    good: ['gets approval for its sleep pill', 'reports a strong trial result', 'sells a patent for a high price'],
    bad: ['stops a trial early', 'is told to redo its safety tests', 'loses a patent case'] },
  WAVE: { name: 'Wavelight Games', about: 'Video games. Lives from one hit to the next.', start: 30, beta: 1.2, vol: 0.02, news: 0.05,
    good: ['has the best-selling game of the month', 'signs a film deal', 'breaks its player record'],
    bad: ['delays its big game', 'loses its lead designer', 'gets poor reviews for its new game'] },
};

/**
 * Every price from day 0 to `lastDay`, in cents. The same seed always gives the same market, and
 * later days never change earlier ones, so only a learner's seed and current day need storing.
 * The seed must stay on the server: it reveals the future.
 */
export function market(seed, lastDay) {
  const rand = rng(seed);
  const tickers = Object.keys(STOCKS);
  const last = Object.fromEntries(tickers.map((t) => [t, STOCKS[t].start]));
  const candles = Object.fromEntries([...tickers, FUND].map((t) => [t, []]));
  const news = [];

  for (let day = 0; day <= lastDay; day++) {
    const mood = 0.0004 + 0.008 * gauss(rand);
    const fund = [0, 0, 0, 0];
    for (const t of tickers) {
      const s = STOCKS[t];
      // Draw every number every day, even unused ones, so the sequence never shifts.
      const [own, up, down, hit, good, size, pick] = [gauss(rand), rand(), rand(), rand(), rand(), rand(), rand()];
      const isNews = hit < s.news, isGood = good < 0.52;
      const jump = isNews ? (isGood ? 1 : -1) * (0.03 + 0.09 * size) : 0;
      const open = last[t] * Math.exp(jump);
      const close = open * Math.exp(s.beta * mood + s.vol * own);
      const high = Math.max(open, close) * (1 + up * s.vol * 0.8);
      const low = Math.min(open, close) * (1 - down * s.vol * 0.8);
      const bar = [open, high, low, close];
      candles[t].push(bar.map((p) => Math.max(1, Math.round(p * 100))));
      bar.forEach((p, i) => { fund[i] += (p / s.start) * (100 / tickers.length); });
      last[t] = close;
      if (isNews) news.push({ day, ticker: t, good: isGood, text: `${s.name} ${(isGood ? s.good : s.bad)[Math.floor(pick * 3)]}` });
    }
    // shortcut: fund highs and lows are averages of its parts, slightly too wide; fine for a teaching chart
    candles[FUND].push(fund.map((p) => Math.round(p * 100)));
  }
  return { candles, news };
}
