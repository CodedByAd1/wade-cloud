import http from 'node:http';
import { createHash, randomInt, randomUUID } from 'node:crypto';
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { extname, join, sep } from 'node:path';
import { createGzip } from 'node:zlib';
import { createAuth, Refused, SESSION_DAYS } from './lib/auth.js';
import { openDatabase } from './lib/db.js';
import { market, STOCKS, FUND, START_DAY } from './lib/market.js';
import { createReview } from './lib/review.js';
import { LESSONS, LIFE } from './public/js/lessons.js';

const PORT = process.env.PORT ?? 4180;
const HOST = process.env.HOST ?? '127.0.0.1';
const BASE_URL = (process.env.BASE_URL ?? `http://127.0.0.1:${PORT}`).replace(/\/$/, ''); // where visitors reach this server
const DB = process.env.DB ?? join(import.meta.dirname, 'data', 'wade.db'); // only used without TURSO_DATABASE_URL
const TURSO = process.env.TURSO_DATABASE_URL || null;
const PRODUCTION = process.env.NODE_ENV === 'production';
// Shown on the privacy and terms pages
const SITE = { owner: process.env.OWNER_NAME || null, country: process.env.OWNER_COUNTRY || null, contact: process.env.CONTACT_EMAIL || null, host: process.env.HOSTED_BY || null, turso: Boolean(TURSO) };
if (PRODUCTION && Object.values(SITE).includes(null)) console.warn('Fill in OWNER_NAME, OWNER_COUNTRY, CONTACT_EMAIL and HOSTED_BY in .env. The privacy and terms pages need them.');

const START_CASH = 1_000_000; // cents, so 10,000 coins
const FEE = 0.002;
const MAX_DAY = START_DAY + 2500; // about ten market years; keeps rebuilding the market quick
const HOUR = 3_600_000, DAY = 24 * HOUR;
const GUEST_DAYS = 365; // how long progress without an account is kept after the last visit

const db = await openDatabase({ url: TURSO, token: process.env.TURSO_AUTH_TOKEN, file: DB });
await db.exec(`
  CREATE TABLE IF NOT EXISTS learners (
    id TEXT PRIMARY KEY, seed INTEGER NOT NULL, day INTEGER NOT NULL,
    cash INTEGER NOT NULL CHECK (cash >= 0), fees INTEGER NOT NULL DEFAULT 0);
  CREATE TABLE IF NOT EXISTS done (
    learner TEXT NOT NULL REFERENCES learners(id), lesson TEXT NOT NULL, PRIMARY KEY (learner, lesson));
  CREATE TABLE IF NOT EXISTS holdings (
    learner TEXT NOT NULL REFERENCES learners(id), ticker TEXT NOT NULL,
    qty INTEGER NOT NULL CHECK (qty > 0), cost INTEGER NOT NULL, PRIMARY KEY (learner, ticker));
`);
// The day of the last visit. Learners from before this column count as seen today, or they would all be deleted at once.
if (!(await db.prepare("SELECT 1 FROM pragma_table_info('learners') WHERE name = 'seen'").get())) await db.exec(`ALTER TABLE learners ADD COLUMN seen INTEGER NOT NULL DEFAULT ${Date.now()}`);
const q = {
  learner: db.prepare('SELECT * FROM learners WHERE id = ?'),
  create: db.prepare('INSERT INTO learners (id, seed, day, cash, seen) VALUES (?, ?, ?, ?, ?)'),
  seen: db.prepare('UPDATE learners SET seen = ? WHERE id = ?'),
  // Only when the learner is still as it was read. Every trade raises the fees, so an older copy never matches.
  update: db.prepare('UPDATE learners SET seed = ?, day = ?, cash = ?, fees = ? WHERE id = ? AND seed = ? AND day = ? AND cash = ? AND fees = ?'),
  done: db.prepare('SELECT lesson FROM done WHERE learner = ?'),
  addDone: db.prepare('INSERT OR IGNORE INTO done VALUES (?, ?)'),
  holdings: db.prepare('SELECT ticker, qty, cost FROM holdings WHERE learner = ?'),
  // These three go right after `update` in a batch and do nothing when it changed nothing
  hold: db.prepare('INSERT INTO holdings SELECT ?, ?, ?, ? WHERE changes() = 1 ON CONFLICT DO UPDATE SET qty = excluded.qty, cost = excluded.cost'),
  drop: db.prepare('DELETE FROM holdings WHERE learner = ? AND ticker = ? AND changes() = 1'),
  restart: db.prepare('DELETE FROM holdings WHERE learner = ? AND changes() = 1'),
  dropAll: db.prepare('DELETE FROM holdings WHERE learner = ?'),
  moveDone: db.prepare('INSERT OR IGNORE INTO done SELECT ?, lesson FROM done WHERE learner = ?'),
  dropDone: db.prepare('DELETE FROM done WHERE learner = ?'),
  dropLearner: db.prepare('DELETE FROM learners WHERE id = ?'),
};
const isQuestion = (id) => LESSONS.some((l) => l.quiz.some((_, n) => id === `${l.id}.${n}`));
const review = await createReview(db, isQuestion);
async function newLearner() {
  const id = randomUUID();
  await q.create.run(id, randomInt(2 ** 32), START_DAY, START_CASH, Date.now());
  return id;
}
async function discard(id) {
  await q.dropDone.run(id);
  await review.discard(id);
  await q.dropAll.run(id);
  await q.dropLearner.run(id);
}

const auth = await createAuth(db, {
  env: process.env, baseUrl: BASE_URL, newLearner,
  isVisitor: async (id) => Boolean(await visitor.get(id)),
  // Finished lessons and missed questions are added together. The account's market is kept, unless it was never used.
  async merge(visitor, saved) {
    const { day, fees } = await q.learner.get(saved), [keep, drop] = day === START_DAY && !fees ? [visitor, saved] : [saved, visitor];
    await q.moveDone.run(keep, drop);
    await review.move(keep, drop);
    return keep;
  },
  discard,
});
const visitor = db.prepare('SELECT * FROM learners WHERE id = ? AND id NOT IN (SELECT learner FROM accounts)'); // a signed-in learner needs a session
const oldGuest = db.prepare('SELECT id FROM learners WHERE seen < ? AND id NOT IN (SELECT learner FROM accounts) LIMIT 1');
const dropOldGuest = () => db.transaction(async () => {
  const guest = await oldGuest.get(Date.now() - (GUEST_DAYS + 1) * DAY); // a day extra, because `seen` is written once a day
  if (guest) await discard(guest.id);
  return guest;
});
let tidied = 0;
/** Delete what has run out. The privacy page promises that this happens within two days. */
async function tidy() {
  await auth.tidy();
  while (await dropOldGuest()); // one at a time, so that no transaction takes long
  tidied = Date.now();
}
await tidy();

/** Save changes to a learner, with at most one more statement. False when another request changed the learner first. */
async function save(me, changes, also) {
  const now = { ...me, ...changes };
  const [saved] = await db.batch([[q.update, now.seed, now.day, now.cash, now.fees, me.id, me.seed, me.day, me.cash, me.fees], ...(also ? [also] : [])]);
  if (saved) Object.assign(me, now);
  return Boolean(saved);
}

async function state(me, account) {
  const { candles, news } = market(me.seed, me.day);
  const price = (t) => candles[t][me.day][3];
  const [holdings, finished, reviews] = await Promise.all([q.holdings.all(me.id), q.done.all(me.id), review.list(me.id)]);
  const done = finished.map((r) => r.lesson); // a dive is saved as 'lesson.0' to 'lesson.2'
  return {
    account: account ? { email: account.email, google: Boolean(account.google) } : null,
    google: auth.google,
    site: SITE,
    done: done.filter((id) => !id.includes('.')),
    dives: done.filter((id) => id.includes('.')),
    ...reviews,
    day: me.day - START_DAY,
    lastDay: me.day === MAX_DAY,
    cash: me.cash,
    fees: me.fees,
    feeRate: FEE,
    start: START_CASH,
    worth: me.cash + holdings.reduce((sum, h) => sum + h.qty * price(h.ticker), 0),
    fundGrowth: price(FUND) / candles[FUND][START_DAY][3] - 1,
    stocks: [FUND, ...Object.keys(STOCKS)].map((ticker) => ({
      ticker,
      name: STOCKS[ticker]?.name ?? 'Town Fund',
      about: STOCKS[ticker]?.about ?? 'A small, equal piece of all six companies in one purchase.',
      candles: candles[ticker].slice(-40),
      ...(holdings.find((h) => h.ticker === ticker) ?? { qty: 0, cost: 0 }),
    })),
    news: news.filter((n) => n.day > me.day - 10).reverse().slice(0, 6).map((n) => ({ ...n, day: n.day - START_DAY })),
  };
}

// Each one returns false when another request changed the learner first. It then runs again with the new values.
const api = {
  'GET /api/me': () => true,

  'POST /api/done': async (me, { lesson }) => {
    if (lesson !== LIFE.id && !LESSONS.some((l) => l.id === lesson || [0, 1, 2].some((n) => lesson === `${l.id}.${n}`))) throw new Refused('There is no such lesson.');
    await q.addDone.run(me.id, lesson);
    return true;
  },

  'POST /api/answer': async (me, { question, right }) => {
    if (!isQuestion(question) || typeof right !== 'boolean') throw new Refused('There is no such question.');
    await review.answer(me.id, question, right);
    return true;
  },

  'POST /api/trade': async (me, { ticker, side, qty }) => {
    if (ticker !== FUND && !Object.hasOwn(STOCKS, ticker)) throw new Refused('There is no such share.');
    if (side !== 'buy' && side !== 'sell') throw new Refused('Choose buy or sell.');
    if (!Number.isInteger(qty) || qty < 1 || qty > 1_000_000) throw new Refused('Enter a whole number of shares, 1 or more.');
    const price = market(me.seed, me.day).candles[ticker][me.day][3];
    const total = price * qty, fee = Math.ceil(total * FEE);
    const held = (await q.holdings.all(me.id)).find((h) => h.ticker === ticker) ?? { qty: 0, cost: 0 };
    if (side === 'buy') {
      if (total + fee > me.cash) throw new Refused('That costs more cash than you have.');
      return save(me, { cash: me.cash - total - fee, fees: me.fees + fee }, [q.hold, me.id, ticker, held.qty + qty, held.cost + total]);
    }
    if (qty > held.qty) throw new Refused(`You only own ${held.qty} of these.`);
    const left = held.qty - qty;
    return save(me, { cash: me.cash + total - fee, fees: me.fees + fee }, left ? [q.hold, me.id, ticker, left, Math.round((held.cost * left) / held.qty)] : [q.drop, me.id, ticker]);
  },

  'POST /api/advance': async (me, { days }) => {
    if (days !== 1 && days !== 5) throw new Refused('Move forward by 1 day or 5.');
    if (me.day >= MAX_DAY) throw new Refused('This market has run its ten years. Start over for a new one.');
    return save(me, { day: Math.min(MAX_DAY, me.day + days) });
  },

  'POST /api/reset': (me) => save(me, { seed: randomInt(2 ** 32), day: START_DAY, cash: START_CASH, fees: 0 }, [q.restart, me.id]),
};

async function readJson(req) {
  // A JSON content type cannot be sent by another site's plain form, which with SameSite blocks forged requests.
  if (!req.headers['content-type']?.startsWith('application/json')) throw new Refused('Send JSON.', 415);
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 1000) throw new Refused('That request is too large.', 413);
  }
  try {
    const data = JSON.parse(body);
    if (data && typeof data === 'object') return data;
  } catch { /* falls through to the refusal */ }
  throw new Refused('That is not valid JSON.');
}

// These wait for other servers, so they manage their own transactions. They get and may change `who`: { me, account }.
const authApi = {
  'POST /api/code': (who, { email, agree }, req) => auth.sendCode(email, ipOf(req), agree),
  'POST /api/signin': async (who, { pending, code }, req, res) => signIn(res, await auth.checkCode(pending, code), who),
  'POST /api/signout': async (who, body, req, res) => {
    await auth.signOut(cookies(req).session);
    setCookie(res, 'session', '', 0);
    who.account = undefined;
    who.me = undefined;
  },
  'POST /api/forget': async (who, body, req, res) => {
    if (who.me) await auth.forget(who.account, who.me.id);
    setCookie(res, 'session', '', 0);
    who.account = undefined;
    who.me = undefined;
  },
};
// shortcut: trusts one proxy in front when TRUST_PROXY is set, count the hops if there are ever more
const ipOf = (req) => (process.env.TRUST_PROXY && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;

const cookies = (req) => Object.fromEntries((req.headers.cookie ?? '').split('; ').map((c) => [c.slice(0, c.indexOf('=')), c.slice(c.indexOf('=') + 1)]));
function setCookie(res, name, value, seconds, sameSite = 'Strict') {
  const secure = PRODUCTION ? '; Secure' : '';
  res.appendHeader('set-cookie', `${name}=${value}; Path=/; HttpOnly; SameSite=${sameSite}; Max-Age=${seconds}${secure}`);
}

/** Who is asking: { me, account }. `me` is undefined for a first visit. */
async function whoIs(req) {
  const { session, learner } = cookies(req), account = await auth.who(session);
  return { account, me: account ? await q.learner.get(account.learner) : learner ? await visitor.get(learner) : undefined };
}

async function signIn(res, person, who, learner = who.account ? null : who.me?.id ?? null) {
  const session = await auth.enter(person, learner);
  who.account = await auth.who(session);
  who.me = await q.learner.get(who.account.learner);
  setCookie(res, 'session', session, SESSION_DAYS * 86400);
  setCookie(res, 'learner', '', 0);
}

async function handleApi(req, res, route) {
  const send = (status, data) => {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(data));
  };
  try {
    const body = req.method === 'POST' ? await readJson(req) : {}, who = await whoIs(req);
    const { notice } = cookies(req);
    let extra;
    if (notice) { // left by a sign-in that went through Google and failed
      extra = { notice: decodeURIComponent(notice) };
      setCookie(res, 'notice', '', 0);
    }
    if (authApi[route]) extra = await authApi[route](who, body, req, res);
    who.me ??= await q.learner.get(await newLearner());
    if (!who.account) {
      setCookie(res, 'learner', who.me.id, GUEST_DAYS * 86400);
      if (who.me.seen < Date.now() - DAY) await q.seen.run(Date.now(), who.me.id);
    }
    for (let tries = 1; api[route] && !(await api[route](who.me, body)); tries++) {
      if (tries === 10) throw new Refused('Too much happened at the same moment. Try again.', 409);
      who.me = await q.learner.get(who.me.id);
      if (!who.me) throw new Refused('This progress was just deleted or moved. Load the page again.', 409);
    }
    send(200, { ...(await state(who.me, who.account)), ...extra });
  } catch (err) {
    if (!(err instanceof Refused)) console.error(err);
    send(err.status ?? 500, { error: err instanceof Refused ? err.message : 'Something broke on our side. Try again.' });
  }
}

// Google sign-in leaves the page and comes back, so these two answer with a redirect
async function handleGoogle(req, res, path, params) {
  let to = '/#/account';
  try {
    if (path === '/api/google') {
      const { me, account } = await whoIs(req), { url, state } = await auth.googleStart(account ? null : me?.id ?? null, params.get('agree') === 'yes');
      setCookie(res, 'oauth', state, 600, 'Lax'); // Lax, because Google's page sends the visitor back
      to = url;
    } else {
      const { person, learner } = await auth.googleFinish(params, cookies(req).oauth);
      setCookie(res, 'oauth', '', 0, 'Lax');
      await signIn(res, person, {}, learner);
    }
  } catch (err) {
    if (!(err instanceof Refused)) console.error(err);
    setCookie(res, 'notice', encodeURIComponent(err instanceof Refused ? err.message : 'Google sign-in did not work. Try again, or use an emailed code.'), 60);
  }
  res.writeHead(302, { location: to, 'cache-control': 'no-store' });
  res.end();
}

const FOLDERS = [
  ['/vendor/three/', 'node_modules/three'],
  ['/vendor/fonts/', 'node_modules/@fontsource-variable'],
  ['/', 'public'],
];
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.hdr': 'image/vnd.radiance', '.glb': 'model/gltf-binary' };
TYPES[''] = 'text/plain; charset=utf-8'; // the LICENSE files, which must travel with the fonts and three.js
const PACKED = new Set(['.woff2', '.jpg', '.glb']); // already compressed

/** Which code and data the page may load: only ours, plus its two inline scripts. No other site may show Wade in a frame. */
function policy() {
  const read = (file) => readFileSync(join(import.meta.dirname, 'public', file), 'utf8').replaceAll('\r\n', '\n'); // as browsers read it
  const scripts = [/<script type="importmap">(.*?)<\/script>/s.exec(read('index.html'))[1], read('js/synth.js')]; // sound.js puts synth.js into a frame
  return `default-src 'self'; script-src 'self' ${scripts.map((s) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`).join(' ')}; img-src 'self' blob: data:; connect-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`;
}

function handleFile(req, res, path) {
  const [prefix, folder] = FOLDERS.find(([p]) => path.startsWith(p));
  const root = join(import.meta.dirname, folder);
  const file = join(root, path === '/' ? 'index.html' : path.slice(prefix.length));
  const type = TYPES[extname(file)];
  if (!type || !file.startsWith(root + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain' });
    return res.end('Not found');
  }
  const zip = !PACKED.has(extname(file)) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '');
  res.writeHead(200, {
    'content-type': type,
    'cache-control': prefix === '/' ? 'no-cache' : 'public, max-age=86400',
    vary: 'accept-encoding',
    ...(type === TYPES['.html'] && { 'content-security-policy': policy() }),
    ...(zip && { 'content-encoding': 'gzip' }),
  });
  if (req.method === 'HEAD') return res.end();
  const stream = createReadStream(file).on('error', () => res.destroy());
  (zip ? stream.pipe(createGzip()) : stream).pipe(res);
}

/** Vercel has no clock of its own, so it asks for this once a day. Anyone may ask, because it does nothing when it ran less than an hour ago. */
async function handleTidy(res) {
  try {
    if (Date.now() - tidied > HOUR) await tidy();
    res.writeHead(204);
  } catch (err) {
    console.error(err);
    res.writeHead(500);
  }
  res.end();
}

export default function handle(req, res) {
  res.setHeader('x-content-type-options', 'nosniff');
  if (PRODUCTION) res.setHeader('strict-transport-security', 'max-age=31536000'); // browsers then refuse to visit without https
  let path, params;
  try {
    const url = new URL(req.url, 'http://x');
    path = decodeURIComponent(url.pathname);
    params = url.searchParams;
  } catch {
    res.writeHead(400);
    return res.end();
  }
  const route = `${req.method} ${path}`;
  if (Object.hasOwn(api, route) || Object.hasOwn(authApi, route)) return handleApi(req, res, route);
  if (route === 'GET /api/google' || route === 'GET /api/google/callback') return handleGoogle(req, res, path, params);
  if (route === 'GET /api') return handleTidy(res);
  if (path.startsWith('/api/') || !['GET', 'HEAD'].includes(req.method) || path.includes('\0')) {
    res.writeHead(404, { 'content-type': 'application/json' });
    return res.end('{"error":"Not found"}');
  }
  handleFile(req, res, path);
}

if (import.meta.main) { // on Vercel, api/index.js imports this file and nothing may listen
  const server = http.createServer(handle);
  server.listen(PORT, HOST, () => console.log(`Wade is running at http://${HOST}:${server.address().port} and saves to ${TURSO ? 'Turso' : DB}`));
  setInterval(() => tidy().catch((err) => console.error('The hourly clean-up failed and will run again in an hour:', err.message)), HOUR).unref();
}
