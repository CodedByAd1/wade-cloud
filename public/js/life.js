// The 20-year money game. Nothing here needs a browser. The same seed and the same moves always give the same life,
// so those two are all that has to be saved.
import { gauss, rng } from './math.js';
import { clamp, coins, num, pct, range } from './format.js';

export const YEARS = 20, AGE = 25;
const CARD = 0.25, RAISE = 0.03, PREMIUM = 180, FLOOD = 9000; // yearly credit card interest and pay rise, and what the flat costs to insure or repair

export const CONTROLS = [
  range('treats', 'Fun and treats', 5, 40, 25, 1, '% of your pay'),
  range('fund', 'Your money in the fund', 0, 100, 0, 5, '%'),
  range('bonds', 'Your money in bonds', 0, 100, 0, 5, '%'),
];

/** A year's offer or problem, named after the island that teaches it. Every option is [label, what happens].
 *  c: { p: today's price of something, stake: a tenth of your money, luck: 0 to 1, f: how the markets do this year, fund: coins in the fund, s } */
const no = (label, say) => [label, () => ({ say })];
const bet = (label, rate, say) => [(c) => label.replace('X', coins(c.stake)), (c) => { const r = rate(c), gain = Math.round(c.stake * r); return { gain, say: say(r, gain) }; }];
const went = (gain) => (gain < 0 ? `You lost ${coins(-gain)}.` : `You made ${coins(gain)}.`);
export const CARDS = {
  costs: { calm: 1, text: () => 'You open an account to invest. Two funds own the same 500 companies. One comes with a friendly adviser and takes 1.5% a year. The other is a plain website and takes 0.1%.', options: [
    ['The friendly adviser', () => ({ fee: 0.015, say: 'Same companies, same growth. But 1.5% of everything you hold there goes to the fund, every single year.' })],
    ['The plain website', () => ({ fee: 0.001, say: 'Same companies, same growth, and you keep nearly all of it. That is the whole difference.' })]] },
  insurance: { calm: 0, text: (c) => `Insuring your flat costs ${coins(c.p(PREMIUM))} a year. A burst pipe could cost you ${coins(c.p(FLOOD))}.`, options: [
    ['Insure it', () => ({ insured: true, say: 'You pay a little every year, and a burst pipe can no longer ruin you.' })],
    ['Skip the insurance', () => ({ insured: false, say: 'You keep the fee and carry the risk yourself. Most years, nothing will happen.' })]] },
  budget: { calm: 1, text: (c) => `A better job! You earn ${coins(c.p(2400))} more a year. What do you do with it?`, options: [
    ['Move to a nicer flat', (c) => ({ salary: c.s.salary + c.p(2400), needs: c.s.needs + c.p(2400), extra: c.p(2400), say: 'The flat is lovely, and the whole raise is gone. You will pay for it every year from now on.' })],
    ['Spend half, keep half', (c) => ({ salary: c.s.salary + c.p(2400), needs: c.s.needs + c.p(1200), extra: c.p(1200), say: 'Life gets better today, and so does the future. Half of every raise is easy to keep, because you never got used to it.' })],
    ['Live as before', (c) => ({ salary: c.s.salary + c.p(2400), say: 'You never miss money you never got used to. The whole raise is yours to keep.' })]] },
  saving: { calm: 1, text: (c) => `Your bed breaks. A new one costs ${coins(c.p(1200))}, or you can pay “only” ${coins(c.p(60))} a month for three years.`, options: [
    ['Pay monthly', (c) => ({ gain: -36 * c.p(60), cost: 36 * c.p(60) - c.p(1200), say: `It sounded small. But 36 payments come to ${coins(36 * c.p(60))}, so borrowing cost you ${coins(36 * c.p(60) - c.p(1200))}.` })],
    ['Pay for it now', (c) => ({ gain: -c.p(1200), cost: 0, say: 'Paid once, and done. This is what a savings account is for.' })],
    ['Buy a used one', (c) => ({ gain: -c.p(400), cost: 0, say: `You sleep just as well, and ${coins(c.p(800))} stay in your pocket.` })]] },
  shares: { calm: 1, text: (c) => `Mira opens a third tea shop and offers you a part of it for ${coins(c.stake)}.`, options: [
    bet('Buy a part for X', (c) => (c.luck < 0.35 ? -0.7 : c.luck < 0.8 ? 0.2 : 0.9), (r, g) => `${went(g)} ${r < 0 ? 'The new shop closed within a year. One small business can always fail.' : 'The new shop did well. It could just as easily have closed, so it was good to risk only a part of your money.'}`),
    no('Not this time', 'You wish Mira luck. You already own hundreds of companies if you use the fund.')] },
  prices: { calm: 1, text: () => 'Voltbay Scooters reports record sales. Its price jumped 20% this morning, and everyone at work is talking about it.', options: [
    bet('Buy X of it now', (c) => 0.3 * (c.luck - 0.65), (r, g) => `${went(g)} The good news was already in the price when you bought. Nothing was left to surprise anyone.`),
    no('Leave it', 'By the time everyone talks about a price jump, it has already happened.')] },
  orders: { calm: 1, text: (c) => `An aunt leaves you shares in a tiny company, worth about ${coins(c.stake)}. Hardly anyone trades them. The best buyer offers 88 for each 100.`, options: [
    ['Sell right now, at any price', (c) => ({ gain: Math.round(c.stake * 0.88), cost: Math.round(c.stake * 0.1), say: `A market order takes whatever is there. The wide spread cost you ${coins(Math.round(c.stake * 0.12))}.` })],
    ['Ask for 98 and wait', (c) => ({ gain: Math.round(c.stake * 0.98), say: 'Your limit order waited three weeks, and then somebody paid 98. Patience was worth it.' })]] },
  charts: { calm: 1, text: () => 'A friend shows you a chart. The price has risen ten days in a row. “It has to keep going!”', options: [
    bet('Bet X that it does', (c) => (c.luck < 0.5 ? 0.11 : -0.13), (r, g) => `${went(g)} ${r > 0 ? 'It feels like skill, but it was a coin flip that landed your way.' : 'Ten days up said nothing about day eleven.'}`),
    no('Let it go', 'A chart shows what happened. It cannot tell you what comes next.')] },
  baskets: { calm: 0, text: (c) => `A bonus! Take ${coins(c.p(3000))}, or ${coins(c.p(3600))} in shares of the company you work for, which you must keep for a year.`, options: [
    ['Take the coins', (c) => ({ gain: c.p(3000), say: 'You can spread it out however you like. Your job already depends on that company.' })],
    ['Take the shares', (c) => { const worth = Math.round(c.p(3600) * (c.luck < 0.4 ? 0.3 : c.luck < 0.8 ? 1 : 1.5)); return { gain: worth, cost: Math.max(0, c.p(3000) - worth), say: `A year later they are worth ${coins(worth)}. Your pay and your savings now hang on the same company.` }; }]] },
  mind: { calm: 1, text: () => 'The fund crashed by more than a third last year. The news says the worst is still to come. How do you feel?', options: [
    ['Sell until it feels safe', (c) => ({ out: 2, say: c.fund < 100 ? 'You had nothing in the fund to sell. You stay out for two years, while the fund climbs back without you.' : 'It felt better at once. But the fund climbed back while you were out, and you will be out next year too.' })],
    ['Do nothing', () => ({ say: 'It was uncomfortable, and it was the right kind of boring. The fund started to climb back.' })],
    ['Halve my treats and buy more', (c) => ({ half: true, say: c.fund < 100 ? 'You saved more, but your fund slider was at zero. So none of it bought the fund while it was cheap.' : 'You bought while others were scared. That is hard to do, and it only works with money you will not need soon.' })]] },
  bonds: { calm: 0, text: (c) => `Two places want to borrow ${coins(c.stake)} from you for a year. Your town pays 4%. Voltbay Scooters pays 12%, because it has trouble finding lenders.`, options: [
    bet('Lend it to the town', () => 0.04, (r, g) => `${went(g)} Dull, and paid back on time.`),
    bet('Lend it to Voltbay', (c) => (c.luck < 0.35 ? -0.6 : 0.12), (r, g) => `${went(g)} ${r < 0 ? 'Voltbay could not pay you back. That is called a {default}, and it is why it had to offer 12%.' : 'Voltbay paid. The extra was your reward for a risk that did not come true this time.'}`),
    no('Lend to nobody', 'Fine too. Your money stays where your sliders put it.')] },
  traps: { calm: 2, text: () => '“5% every month, guaranteed. Ask anyone in our group.” You do ask, and three people really were paid last month.', options: [
    bet('Put in X', () => -1, (r, g) => `The group vanished in autumn. ${went(g)} The people who were paid had been paid with money from people like you.`),
    [(c) => `Try ${coins(Math.round(c.stake / 5))} first`, (c) => ({ gain: -Math.round(c.stake / 5), say: `The first “profit” even arrived. Then the group vanished with your ${coins(Math.round(c.stake / 5))}. Small early payouts are part of the trap.` })],
    no('Walk away', 'Good. A high return with no risk is the oldest trap there is.')] },
  forex: { calm: 1, text: (c) => `You are off to the shell islands and need ${coins(c.p(2000))} of spending money in shells.`, options: [
    ['Swap it at the airport', (c) => ({ gain: -c.p(200), say: `“No fee!” said the sign. The bad rate cost you ${coins(c.p(200))}.` })],
    ['Compare rates at home first', (c) => ({ gain: -c.p(30), say: `Ten minutes of comparing. The swap cost you only ${coins(c.p(30))}.` })]] },
  books: { calm: 1, text: (c) => `Two companies want your ${coins(c.stake)}. Brik & Beam: sales up 60%, no profit, large loans. Harvest Grain: slow sales, steady profit, small loans.`, options: [
    bet('Brik & Beam', (c) => (c.luck < 0.5 ? -0.75 : 0.35), (r, g) => `${went(g)} ${r < 0 ? 'Sales kept rising, but the loans came due and there was no profit to pay them.' : 'It got through the year. With loans that large, it was a close call.'}`),
    bet('Harvest Grain', (c) => 0.02 + 0.1 * c.luck, (r, g) => `${went(g)} Not exciting, but the profit was real.`),
    no('Neither', 'You kept your money where it was. Nobody has to pick companies.')] },
  crypto: { calm: 2, text: () => 'A coin with a dog on it is worth five times what it was in January. Your cousin has already bought a boat.', options: [
    bet('Put in X', (c) => (c.luck < 0.65 ? -0.8 : c.luck < 0.85 ? -0.2 : 2), (r, g) => `${went(g)} ${r < 0 ? 'The dog coin fell as fast as it had climbed. Your cousin is selling the boat.' : 'The dog coin kept running for one more year. Most people who tried this were not so lucky.'}`),
    [(c) => `Put in ${coins(Math.round(c.stake / 10))}, for fun`, (c) => { const gain = Math.round((c.stake / 10) * (c.luck < 0.65 ? -0.8 : c.luck < 0.85 ? -0.2 : 2)); return { gain, say: `${went(gain)} You only used money you could lose completely, so it never kept you awake.` }; }],
    no('Pass', 'It has no shop, no rent and no profit behind it. You could not say what it was worth, so you left it.')] },
  worth: { calm: 1, text: () => 'Everyone loves Wavelight Games. Its shares cost 60 times its yearly profit. To be worth that, the profit must grow 30% every year for ten years.', options: [
    bet('Buy X of it', (c) => (c.luck < 0.75 ? -0.45 : 0.4), (r, g) => `${went(g)} ${r < 0 ? 'The profit grew 15%, which is excellent, and the price still halved. People had paid for perfect.' : 'It managed a perfect year. It now has to do that nine more times.'}`),
    no('Too expensive for me', 'A great company can still be a bad buy. The price matters as much as the story.')] },
  leverage: { calm: 1, text: (c) => `Your broker will lend you twice what you put in, at 8% interest. Then ${coins(c.stake)} of yours becomes a bet of ${coins(3 * c.stake)} on the fund.`, options: [
    bet('Borrow and bet', (c) => Math.max(-1, 3 * c.f.fund - 0.16), (r, g) => `${went(g)} ${r <= -1 ? 'The broker sold everything when your part was gone.' : 'Three times the bet means three times the move, and the interest is due either way.'}`),
    no('No, thanks', 'Borrowing makes a good year better and a bad year fatal. You do not need it.')] },
  futures: { calm: 0, text: () => 'Your landlord offers a deal: your costs go up by exactly 3% a year for the next four years. Or you pay whatever prices do.', options: [
    ['Shake hands on 3%', () => ({ fixed: 4, say: 'You know your costs for four years. If prices jump you win, and if they do not, you still slept well. That is a {hedge}.' })],
    no('Take my chances', 'Some years you will pay less than 3% more, and some years a lot more. You find out as you go.')] },
  options: { calm: 1, text: (c) => `Nervous about the market? For 4% of what you hold in the fund, you can buy the right to sell it at today’s price for a year.`, options: [
    ['Buy the right', (c) => { const gain = Math.round(c.fund * (Math.max(0, -c.f.fund) - 0.04)); return { gain, say: c.fund < 100 ? 'You hold nothing in the fund, so there was nothing to protect.' : `The fund moved ${pct(c.f.fund * 100)}. ${c.f.fund < 0 ? `Your {put|put option} paid for the fall. After its price you were ${gain < 0 ? `${coins(-gain)} short` : `${coins(gain)} ahead`}.` : `So you did not need your {put|put option}, and it cost you ${coins(-gain)}.`}` }; }],
    no('Do without', 'You saved the 4% and carry the ups and downs yourself. With many years to go, most people can.')] },
  testing: { calm: 1, text: (c) => `An app sells a trading robot for ${coins(c.p(400))}. On last year’s prices it would have made 90%.`, options: [
    [(c) => `Buy it and give it ${coins(c.stake)}`, (c) => { const gain = -c.p(400) + Math.round(c.stake * (0.16 * c.luck - 0.14)); return { gain, say: `${went(gain)} Anyone can find a rule that fits last year. This year the prices were new.` }; }],
    no('Ask how it did on new prices', 'They never replied. A rule that was only tested on old prices has not been tested.')] },
};

// Bills nobody plans for: [when it may start, during how many years, text, cost]
const BILLS = [
  [2, 5, (n) => `A toothache cost you ${n}.`, (s) => 900 * s.prices],
  [8, 5, (n) => `You were out of work for three months, which cost you ${n} of pay.`, (s) => s.salary / 4],
  [14, 5, (n) => `The boiler and the fridge gave up in the same week. That cost ${n}.`, (s) => 2500 * s.prices],
];

/** Everything that will happen, whatever the player does. */
export function fate(seed) {
  const rand = rng(seed), int = (from, n) => from + Math.floor(rand() * n);
  const crash = int(6, 6), jump = int(2, 3), flood = int(3, 28); // some lives never see the flood
  const bills = BILLS.map(([from, n]) => int(from, n));
  const years = Array.from({ length: YEARS }, (_, y) => {
    const [a, b, c, luck] = [gauss(rand), gauss(rand), gauss(rand), rand()];
    return {
      luck,
      prices: y === jump ? 0.08 : clamp(0.028 + 0.012 * a, 0.005, 0.06),
      fund: y === crash ? -0.36 : y === crash + 1 ? 0.26 : y === crash + 2 ? 0.16 : clamp(0.08 + 0.12 * b, -0.18, 0.3),
      bonds: y === jump ? -0.1 : (y < jump ? 0.035 : 0.05) + 0.02 * c,
      savings: y <= jump ? 0.015 : 0.03,
      jump: y === jump,
    };
  });
  const deck = Object.keys(CARDS).filter((id) => !['costs', 'insurance', 'mind'].includes(id));
  for (let i = deck.length - 1; i > 0; i--) { const j = int(0, i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  deck.unshift('costs', 'insurance');
  deck.splice(crash + 1, 0, 'mind'); // the year after the crash
  return { years, deck, flood, bills };
}

export const START = { year: 0, salary: 24000, needs: 15000, prices: 1, savings: 2000, bonds: 0, fund: 0, debt: 0, fee: 0.001, insured: false, extra: 0, out: 0, fixed: 0, treats: 0, lost: {}, past: [], last: null };
export const total = (s) => s.savings + s.bonds + s.fund - s.debt;
const held = (s) => s.savings + s.bonds + s.fund;

/** What a card can see. `move` is { treats, fund, bonds, choice }, the first three in percent. */
const view = (s, world, move) => ({
  s, f: world.years[s.year], luck: world.years[s.year].luck, stake: Math.max(100, Math.round(total(s) / 1000) * 100),
  p: (n) => Math.round((n * s.prices) / 10) * 10, fund: s.out ? 0 : (held(s) * (move?.fund ?? 0)) / 100,
});
/** This year's card in words: { id, text, options } */
export function card(s, world) {
  const id = world.deck[s.year], c = view(s, world);
  return { id, text: CARDS[id].text(c), options: CARDS[id].options.map(([label]) => (typeof label === 'function' ? label(c) : label)) };
}

/** Live one year. Returns the next state; `last` tells what happened. */
export function live(s, move, world) {
  const f = world.years[s.year], id = world.deck[s.year];
  const { gain = 0, cost = Math.max(0, -gain), say, half, extra, ...changes } = CARDS[id].options[move.choice][1](view(s, world, move));
  const now = { ...s, ...changes }, lost = { ...s.lost }, lose = (island, n) => { if (n > 0) lost[island] = (lost[island] ?? 0) + n; };
  lose(id, cost);
  if (extra) now.extra = extra;
  lose('budget', now.extra);

  // What you chose to pay comes out of all your money. Then the sliders say where the rest lives.
  const paid = Math.min(held(s), Math.max(0, -gain)), all = held(s) - paid, inFund = (all * move.fund) / 100;
  const fund = now.out ? 0 : inFund, bonds = (all * Math.min(move.bonds, 100 - move.fund)) / 100, savings = all - fund - bonds;
  if (now.out) lose('mind', inFund * f.fund);
  const fees = fund * now.fee;
  let treats = (now.salary * move.treats) / 100 / (half ? 2 : 1);
  lose('costs', fund * (now.fee - 0.001));
  lose('saving', s.debt * CARD);

  const events = [];
  let bills = now.insured ? PREMIUM * s.prices : 0;
  world.bills.forEach((year, i) => { if (year === s.year) { const n = BILLS[i][3](s); bills += n; events.push(BILLS[i][2](coins(n))); } });
  if (world.flood === s.year) {
    const n = FLOOD * s.prices;
    if (now.insured) events.push(`A pipe burst in your flat. The repair cost ${coins(n)}, and your insurance paid all of it.`);
    else { bills += n; lose('insurance', n); events.push(`A pipe burst in your flat. The repair cost ${coins(n)}, and you had no insurance.`); }
  }
  if (f.jump) events.push('Prices jumped, so interest rates went up. Older bonds fell in price, and savings accounts now pay more.');

  // Bills come out of the savings account. What it cannot pay goes on a credit card, which is cleared before anything is saved.
  let left = savings * (1 + f.savings) + now.salary - now.needs - treats - bills + gain + paid - s.debt * (1 + CARD);
  const cut = clamp(-left - now.salary / 4, 0, treats); // the card's limit is three months of pay
  if (cut > 0) {
    treats -= cut;
    left += cut;
    events.push(`Your {credit card} reached its limit, so ${coins(cut)} of treats had to go.`);
  }
  const next = {
    ...now, lost, year: s.year + 1, prices: s.prices * (1 + f.prices), treats: s.treats + treats / s.prices,
    fund: fund * (1 + f.fund) - fees, bonds: bonds * (1 + f.bonds), savings: Math.max(0, left), debt: Math.max(0, -left),
    salary: now.salary * (1 + RAISE), needs: now.needs * (1 + (now.fixed ? RAISE : f.prices)), fixed: Math.max(0, now.fixed - 1), out: Math.max(0, now.out - 1),
  };
  if (next.debt > 0 && !s.debt) events.push(`Your savings account could not pay for all of it, so ${coins(next.debt)} went on a {credit card} at 25% a year.`);
  next.past = [...s.past, { savings: next.savings, bonds: next.bonds, fund: next.fund, debt: next.debt }];
  next.last = { id, say, events, f, before: total(s), after: total(next) };
  return next;
}

export const replay = (world, moves) => moves.reduce((s, move) => live(s, move, world), START);

// Two people who live through the same twenty years. Both turn down risky offers. Sam keeps four months of costs in the
// savings account and the rest in the fund. Jo keeps everything in the savings account.
const steady = (invest) => (s, world) => ({
  treats: 25, bonds: 0, choice: CARDS[world.deck[s.year]].calm,
  fund: invest ? Math.floor(20 * clamp(1 - s.needs / 3 / Math.max(1, held(s)), 0, 1)) * 5 : 0,
});
export const SAM = steady(true), JO = steady(false);
export function follow(world, plan) {
  let s = START;
  while (s.year < YEARS) s = live(s, plan(s, world), world);
  return s;
}
