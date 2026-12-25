import test from 'node:test';
import assert from 'node:assert/strict';
import { createAuth } from '../lib/auth.js';
import { openDatabase } from '../lib/db.js';

test('codes, internet addresses and old sessions are deleted on time, as the privacy page says', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1e12 });
  t.mock.method(console, 'log', () => {});
  const db = openDatabase({ file: ':memory:' }), HOUR = 3_600_000;
  await db.exec("CREATE TABLE learners (id TEXT PRIMARY KEY); INSERT INTO learners VALUES ('a')");
  const auth = await createAuth(db, { env: { GOOGLE_CLIENT_ID: 'x', GOOGLE_CLIENT_SECRET: 'x' }, baseUrl: 'http://x', newLearner: () => 'a', merge() {}, discard() {} });
  const rows = () => Promise.all(['codes', 'google_logins', 'sessions', 'accounts'].map(async (name) => (await db.prepare(`SELECT count(*) n FROM ${name}`).get()).n));
  await auth.sendCode('a@example.com', '1.2.3.4', true);
  await auth.googleStart(null, true);
  await auth.enter({ email: 'a@example.com' }, null);
  assert.equal((await db.prepare('SELECT agreed FROM accounts').get()).agreed, 1e12);
  await auth.tidy();
  assert.deepEqual(await rows(), [1, 1, 1, 1]);
  t.mock.timers.tick(HOUR + 1);
  await auth.tidy();
  assert.deepEqual(await rows(), [0, 0, 1, 1]);
  t.mock.timers.tick(90 * 24 * HOUR);
  await auth.tidy();
  assert.deepEqual(await rows(), [0, 0, 0, 1]);
});
