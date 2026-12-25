import test from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../lib/db.js';
import { createReview } from '../lib/review.js';

const DAY = 86_400_000;
const open = async () => {
  const db = openDatabase({ file: ':memory:' });
  await db.exec("CREATE TABLE learners (id TEXT PRIMARY KEY); INSERT INTO learners VALUES ('a'), ('b')");
  return createReview(db, (question) => question !== 'gone.0');
};

test('a missed question comes back later each time, until it has been right three times in a row', async () => {
  const r = await open(), ask = async (now) => (await r.list('a', now)).review;
  await r.answer('a', 'saving.0', true, 0);
  assert.deepEqual(await r.list('a', 0), { review: [], later: 0 }, 'only misses are kept');
  await r.answer('a', 'saving.0', false, 0);
  assert.deepEqual(await ask(0), ['saving.0']);
  await r.answer('a', 'saving.0', true, 0);
  assert.deepEqual([await ask(2 * DAY - 1), (await r.list('a', 0)).later, await ask(2 * DAY)], [[], 1, ['saving.0']]);
  await r.answer('a', 'saving.0', true, 1);
  assert.deepEqual(await ask(2 * DAY), ['saving.0'], 'answering early does not count');
  await r.answer('a', 'saving.0', true, 2 * DAY);
  assert.deepEqual([await ask(9 * DAY - 1), await ask(9 * DAY)], [[], ['saving.0']]);
  await r.answer('a', 'saving.0', false, 9 * DAY);
  assert.deepEqual([await ask(9 * DAY), await ask(10 * DAY)], [[], ['saving.0']], 'a new miss starts again tomorrow');
  for (const day of [10, 12, 19]) await r.answer('a', 'saving.0', true, day * DAY);
  assert.deepEqual(await r.list('a', 999 * DAY), { review: [], later: 0 });
});

test('missed questions are separate and can move to another learner', async () => {
  const r = await open();
  await r.answer('a', 'saving.0', false, 0);
  await r.answer('a', 'bonds.1', false, 0);
  await r.answer('a', 'gone.0', false, 0); // a question that is no longer in the lessons
  await r.answer('b', 'saving.0', false, 0);
  await r.answer('b', 'saving.0', true, 0);
  await r.move('b', 'a');
  await r.discard('a');
  assert.deepEqual([await r.list('a', 0), await r.list('b', 0)], [{ review: [], later: 0 }, { review: ['bonds.1'], later: 1 }]);
});
