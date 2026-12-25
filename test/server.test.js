import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import http from 'node:http';

let proc, base, log = '', google, claims;
before(async () => {
  // Stands in for Google: gives back whatever identity a test puts in `claims`
  google = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    google.asked = new URLSearchParams(body);
    res.end(JSON.stringify({ id_token: `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.x` }));
  }).listen(0, '127.0.0.1');
  await new Promise((ok) => google.once('listening', ok));
  proc = spawn(process.execPath, ['server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PORT: 0, DB: ':memory:', SMTP_URL: '',
    TURSO_DATABASE_URL: process.env.TEST_DATABASE_URL ?? '', TURSO_AUTH_TOKEN: '', NODE_ENV: 'test', // TEST_DATABASE_URL is an empty Turso test server, see the README
    GOOGLE_CLIENT_ID: 'wade-test', GOOGLE_CLIENT_SECRET: 'test-only', GOOGLE_AUTH_URL: 'http://google.test/auth', GOOGLE_TOKEN_URL: `http://127.0.0.1:${google.address().port}/token` } });
  await new Promise((ok, fail) => {
    proc.stdout.on('data', (d) => { log += d; if (log.includes('running at')) ok(); });
    proc.stderr.on('data', (d) => { log += d; });
    proc.once('exit', () => fail(new Error(log)));
  });
  base = /http\S+/.exec(log)[0];
});
after(() => { proc.kill(); google.close(); });

const newLearner = () => {
  const jar = new Map(), call = async (path, body) => {
    const cookie = [...jar].map((c) => c.join('=')).join('; ');
    const res = await fetch(base + path, { redirect: 'manual', ...(body ? { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify(body) } : { headers: { cookie } }) });
    for (const line of res.headers.getSetCookie()) { const [, name, value] = /^(\w+)=([^;]*)/.exec(line); value ? jar.set(name, value) : jar.delete(name); }
    return res.status === 302 ? { status: 302, to: res.headers.get('location') } : { status: res.status, ...(await res.json()) };
  };
  return Object.assign(call, { jar });
};

test('buying, selling and fees add up', async () => {
  const call = newLearner();
  const first = await call('/api/me');
  const price = first.stocks[1].candles.at(-1)[3], fee = Math.ceil(price * 10 * 0.002);
  const bought = await call('/api/trade', { ticker: 'MIRA', side: 'buy', qty: 10 });
  assert.equal(bought.cash, 1_000_000 - price * 10 - fee);
  assert.equal(bought.worth, 1_000_000 - fee);
  const sold = await call('/api/trade', { ticker: 'MIRA', side: 'sell', qty: 10 });
  assert.equal(sold.cash, 1_000_000 - 2 * fee);
  assert.equal(sold.stocks[1].qty, 0);
});

test('requests at the same moment do not lose or invent anything', async () => {
  const call = newLearner(), first = await call('/api/me'), price = first.stocks[1].candles.at(-1)[3], fee = Math.ceil(price * 0.002);
  await Promise.all(Array.from({ length: 8 }, () => call('/api/trade', { ticker: 'MIRA', side: 'buy', qty: 1 })));
  const me = await call('/api/me');
  assert.deepEqual([me.stocks[1].qty, me.cash], [8, 1_000_000 - 8 * (price + fee)]);

  // Two tabs with the same progress sign in together, then one code is used twice
  const email = 'tabs@example.com', other = newLearner();
  for (const [name, value] of call.jar) other.jar.set(name, value);
  const one = await call('/api/code', { email, agree: true }), oneCode = codeFor(email), two = await other('/api/code', { email, agree: true }), twoCode = codeFor(email);
  const tabs = await Promise.all([call('/api/signin', { pending: one.pending, code: oneCode }), other('/api/signin', { pending: two.pending, code: twoCode })]);
  assert.deepEqual(tabs.map((t) => [t.status, t.account?.email, t.stocks?.[1].qty]), [[200, email, 8], [200, email, 8]]);
  const { pending } = await call('/api/code', { email, agree: true }), code = codeFor(email);
  assert.deepEqual((await Promise.all([1, 2, 3].map(() => newLearner()('/api/signin', { pending, code })))).map((r) => r.status).sort(), [200, 400, 400]);

  const flood = await Promise.all(Array.from({ length: 9 }, () => newLearner()('/api/code', { email: 'flood@example.com', agree: true })));
  assert.equal(flood.filter((r) => r.status === 200).length, 5);
  assert.equal(flood.filter((r) => r.status === 429).length, 4);
});

test('bad trades are refused and change nothing', async () => {
  const call = newLearner();
  await call('/api/me');
  for (const bad of [
    { ticker: 'MIRA', side: 'sell', qty: 1 }, { ticker: 'MIRA', side: 'buy', qty: 1e6 }, { ticker: 'MIRA', side: 'buy', qty: -5 },
    { ticker: 'MIRA', side: 'buy', qty: 1.5 }, { ticker: 'MIRA', side: 'buy', qty: '3' }, { ticker: 'constructor', side: 'buy', qty: 1 },
  ]) assert.equal((await call('/api/trade', bad)).status, 400, JSON.stringify(bad));
  assert.equal((await call('/api/me')).cash, 1_000_000);
});

test('time moves forward, progress is kept, reset clears only the market', async () => {
  const call = newLearner();
  const before = await call('/api/me');
  const next = await call('/api/advance', { days: 5 });
  assert.equal(next.day, 5);
  assert.deepEqual(next.stocks[2].candles[0], before.stocks[2].candles[5]);
  assert.equal((await call('/api/advance', { days: 500 })).status, 400);
  await call('/api/done', { lesson: 'shares' });
  for (const lesson of ['nope', 'shares.3', 'nope.0', 'floor.0', 'shares.0.0', ['shares.0']]) assert.equal((await call('/api/done', { lesson })).status, 400, String(lesson));
  const dived = await call('/api/done', { lesson: 'shares.2' });
  assert.deepEqual([dived.done, dived.dives], [['shares'], ['shares.2']]); // a chest is not a finished island
  await call('/api/trade', { ticker: 'TOWN', side: 'buy', qty: 3 });
  const reset = await call('/api/reset', {});
  assert.deepEqual([reset.day, reset.cash, reset.fees, reset.done, reset.dives], [0, 1_000_000, 0, ['shares'], ['shares.2']]);
});

test('a missed question is saved, and made-up ones are refused', async () => {
  const call = newLearner();
  assert.deepEqual((await call('/api/answer', { question: 'bonds.1', right: false })).review, ['bonds.1']);
  for (const bad of [{ question: 'bonds.2', right: false }, { question: 'nope.0', right: false }, { question: ['bonds.1'], right: false }, { question: 'bonds.0', right: 'no' }, {}]) assert.equal((await call('/api/answer', bad)).status, 400, JSON.stringify(bad));
  const known = await call('/api/answer', { question: 'bonds.1', right: true });
  assert.deepEqual([known.review, known.later], [[], 1]);
  assert.deepEqual((await call('/api/done', { lesson: 'years' })).done, ['years']); // the big game raises a flag too
});

test('learners are separate and the seed is never sent', async () => {
  const [a, b] = [newLearner(), newLearner()];
  await a('/api/me');
  await a('/api/advance', { days: 1 });
  const other = await b('/api/me');
  assert.equal(other.day, 0);
  assert.ok(!('seed' in other));
});

test('only public files are served', async () => {
  assert.equal((await fetch(base + '/')).status, 200);
  for (const path of ['/..%2fserver.js', '/%2e%2e/package.json', '/vendor/three/..%2f..%2fserver.js', '/server.js', '/data/wade.db', '/%E0%A4%A']) {
    assert.ok((await fetch(base + path)).status >= 400, path);
  }
  assert.match(await (await fetch(base + '/vendor/fonts/gabarito/LICENSE')).text(), /SIL Open Font License/);
  const form = await fetch(base + '/api/reset', { method: 'POST', body: 'x=1', headers: { 'content-type': 'application/x-www-form-urlencoded' } });
  assert.equal(form.status, 415);
});

test('the page may only run the scripts it came with', async () => {
  const text = async (path) => (await fetch(base + path)).text(), sha = (s) => `'sha256-${createHash('sha256').update(s.replaceAll('\r\n', '\n')).digest('base64')}'`;
  const policy = (await fetch(base + '/')).headers.get('content-security-policy'), page = await text('/');
  const inline = [...page.matchAll(/<script(?![^>]*src=)[^>]*>(.*?)<\/script>/gs)].map((m) => m[1]);
  assert.equal(inline.length, 1);
  for (const script of [...inline, await text('/js/synth.js')]) assert.ok(policy.includes(sha(script)));
  assert.match(policy, /frame-ancestors 'none'/);
  assert.doesNotMatch(policy, /unsafe/);
});

const codeFor = (email) => [...log.matchAll(new RegExp(`code for ${email}: (\\d{6})`, 'g'))].at(-1)[1];
async function signIn(call, email) {
  const { pending } = await call('/api/code', { email, agree: true });
  return call('/api/signin', { pending, code: codeFor(email.toLowerCase()) });
}

test('an emailed code carries progress to a second browser', async () => {
  const [phone, laptop] = [newLearner(), newLearner()];
  await phone('/api/done', { lesson: 'inflation' });
  await phone('/api/trade', { ticker: 'MIRA', side: 'buy', qty: 5 });
  const before = phone.jar.get('learner'), first = await signIn(phone, 'Mira@Example.com');
  assert.equal(first.account.email, 'mira@example.com');
  assert.deepEqual([first.done, first.stocks[1].qty], [['inflation'], 5]);

  await laptop('/api/done', { lesson: 'saving' });
  await laptop('/api/done', { lesson: 'saving.0' });
  await laptop('/api/answer', { question: 'saving.1', right: false });
  await laptop('/api/advance', { days: 5 });
  const second = await signIn(laptop, 'mira@example.com');
  assert.deepEqual([second.done.sort(), second.dives, second.review, second.stocks[1].qty, second.day], [['inflation', 'saving'], ['saving.0'], ['saving.1'], 5, 0]); // lessons add up, the saved market wins

  const out = await laptop('/api/signout', {});
  assert.deepEqual([out.account, out.done], [null, []]);
  assert.equal((await phone('/api/me')).account.email, 'mira@example.com'); // the other browser stays signed in
  const thief = newLearner();
  thief.jar.set('learner', before); // the old visitor cookie must not open the account
  assert.deepEqual((await thief('/api/me')).done, []);
});

test('nobody gets an account without saying they are 18 and accept the terms', async () => {
  const call = newLearner(), email = 'young@example.com';
  for (const agree of [undefined, false, 'yes', 1]) assert.equal((await call('/api/code', { email, agree })).status, 400, String(agree));
  assert.ok(!log.includes(email));
  for (const path of ['/api/google', '/api/google?agree=no']) assert.equal((await call(path)).to, '/#/account', path);
  assert.match((await call('/api/me')).notice, /18 or older/);
});

test('an unused account takes over the visitor\u2019s market', async () => {
  const [a, b] = [newLearner(), newLearner()];
  await signIn(a, 'new@example.com');
  await b('/api/trade', { ticker: 'TOWN', side: 'buy', qty: 4 });
  assert.equal((await signIn(b, 'new@example.com')).stocks[0].qty, 4);
  assert.equal((await a('/api/me')).stocks[0].qty, 4);
});

test('deleting removes the account, its sessions and its progress, and nobody else’s', async () => {
  const [call, other, guest] = [newLearner(), newLearner(), newLearner()], email = 'leaving@example.com';
  await call('/api/done', { lesson: 'saving' });
  await call('/api/answer', { question: 'saving.0', right: false });
  await call('/api/trade', { ticker: 'MIRA', side: 'buy', qty: 1 });
  assert.equal((await signIn(call, email)).account.email, email);
  await other('/api/done', { lesson: 'saving' });
  const stolen = newLearner(); // another device that is signed in to the same account
  stolen.jar.set('session', call.jar.get('session'));
  const gone = await call('/api/forget', {});
  assert.deepEqual([gone.status, gone.account, gone.done, gone.review, gone.stocks[1].qty], [200, null, [], [], 0]);
  assert.equal((await stolen('/api/me')).account, null);
  assert.deepEqual((await other('/api/me')).done, ['saving']);
  const back = await signIn(newLearner(), email);
  assert.deepEqual([back.account.email, back.done, back.review], [email, [], []]);
  await guest('/api/done', { lesson: 'budget' });
  const old = guest.jar.get('learner');
  assert.deepEqual((await guest('/api/forget', {})).done, []);
  assert.notEqual(guest.jar.get('learner'), old);
  assert.equal((await newLearner()('/api/forget', {})).status, 200, 'nothing to delete is fine');
});

test('codes cannot be guessed, reused, or used from another browser', async () => {
  const call = newLearner(), email = 'guess@example.com', { pending } = await call('/api/code', { email, agree: true }), code = codeFor(email), wrong = code === '000000' ? '111111' : '000000';
  assert.ok(!JSON.stringify(await call('/api/code', { email: 'other@example.com', agree: true })).includes(codeFor('other@example.com')));
  assert.equal((await call('/api/signin', { pending: 'someone-else', code })).status, 400);
  for (let i = 0; i < 5; i++) assert.equal((await call('/api/signin', { pending, code: wrong })).status, 400);
  assert.equal((await call('/api/signin', { pending, code })).status, 400, 'locked after five tries');
  const again = (await call('/api/code', { email, agree: true })).pending, good = codeFor(email);
  assert.equal((await call('/api/signin', { pending: again, code: good })).status, 200);
  assert.equal((await newLearner()('/api/signin', { pending: again, code: good })).status, 400, 'works once');
  for (const bad of ['', 'x', 'a@b', 'a@b.c\nBcc: d@e.f', null, 5]) assert.equal((await call('/api/code', { email: bad, agree: true })).status, 400);
  for (let i = 0; i < 3; i++) await call('/api/code', { email, agree: true });
  assert.equal((await call('/api/code', { email, agree: true })).status, 429);
});

test('Google sign-in checks who it is talking about', async () => {
  const start = async (call) => { const { to } = await call('/api/google?agree=yes'); return new URL(to).searchParams; };
  const back = (call, q) => call(`/api/google/callback?code=abc&state=${q.get('state')}`);
  const identity = (q, more) => { claims = { iss: 'https://accounts.google.com', aud: 'wade-test', exp: Date.now() / 1000 + 60, nonce: q.get('nonce'), sub: 'g-1', email: 'Learner@gmail.com', email_verified: true, ...more }; };

  const call = newLearner();
  await call('/api/done', { lesson: 'shares' });
  let q = await start(call);
  assert.equal(q.get('redirect_uri').endsWith('/api/google/callback'), true);
  identity(q);
  call.jar.delete('learner'); // Google's redirect is cross-site, so the strict cookie is not sent
  assert.equal((await back(call, q)).to, '/#/account');
  assert.ok(google.asked.get('code_verifier').length > 40);
  let me = await call('/api/me');
  assert.deepEqual([me.account, me.done], [{ email: 'learner@gmail.com', google: true }, ['shares']]);

  // The same person by emailed code reaches the same account
  assert.deepEqual((await signIn(newLearner(), 'learner@gmail.com')).done, ['shares']);

  for (const [name, more] of Object.entries({ nonce: { nonce: 'old' }, audience: { aud: 'another-site' }, issuer: { iss: 'https://evil.example' }, expiry: { exp: 1 }, unverified: { email_verified: false }, mailbox: { sub: 'g-2', email: 'mira@example.com' }, 'second Google account': { sub: 'g-3' } })) {
    const other = newLearner();
    await other('/api/me');
    q = await start(other);
    identity(q, more);
    await back(other, q);
    me = await other('/api/me');
    assert.equal(me.account, null, name);
    assert.ok(me.notice, name);
    assert.equal((await other('/api/me')).notice, undefined);
  }
  const victim = newLearner();
  await victim('/api/me');
  q = await start(newLearner()); // a link started in someone else's browser
  identity(q);
  await back(victim, q);
  assert.equal((await victim('/api/me')).account, null);
});

test('a shared link has a picture that WhatsApp accepts', async () => {
  const picture = /og:image" content="([^"]+)"/.exec(await (await fetch(base + '/')).text())[1], res = await fetch(base + new URL(picture).pathname);
  assert.equal(res.headers.get('content-type'), 'image/jpeg');
  assert.ok((await res.arrayBuffer()).byteLength < 300_000); // WhatsApp leaves out pictures that are too heavy
});

test('Vercel gets the same files and the same protection', async () => {
  const cwd = new URL('..', import.meta.url), read = (file) => readFileSync(new URL(file, cwd)), policy = (await fetch(base + '/')).headers.get('content-security-policy');
  const sent = JSON.parse(read('vercel.json')).headers.find((h) => h.source === '/(.*)').headers;
  assert.equal(sent.find((h) => h.key === 'Content-Security-Policy').value, policy, 'copy the policy that server.js sends into vercel.json');
  execFileSync(process.execPath, ['build.js'], { cwd });
  const linked = [...(read('public/style.css') + read('public/js/pages.js')).matchAll(/\/vendor\/[\w./-]+/g)].map((m) => m[0]);
  for (const path of ['/index.html', '/js/main.js', '/vendor/three/build/three.module.js', '/vendor/three/build/three.core.js', '/vendor/three/examples/jsm/loaders/GLTFLoader.js', ...linked]) {
    assert.ok(Buffer.from(await (await fetch(base + path)).arrayBuffer()).equals(read('dist' + path)), path);
  }
});
