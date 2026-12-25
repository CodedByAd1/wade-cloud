import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DAY = 86_400_000;

async function startAndStop(file) {
  const proc = spawn(process.execPath, ['server.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PORT: 0, DB: file, TURSO_DATABASE_URL: '', SMTP_URL: '', NODE_ENV: 'test' } });
  let log = '';
  await new Promise((ok, fail) => {
    proc.stdout.on('data', (d) => { log += d; if (log.includes('running at')) ok(); });
    proc.stderr.on('data', (d) => { log += d; });
    proc.once('exit', () => fail(new Error(log)));
  });
  proc.removeAllListeners('exit');
  await new Promise((ok) => { proc.once('exit', ok); proc.kill(); });
}

test('progress from an older version is kept, and guests are deleted a year after their last visit', async () => {
  const folder = mkdtempSync(join(tmpdir(), 'wade-')), file = join(folder, 'old.db');
  try {
    let db = new DatabaseSync(file);
    db.exec(`
      CREATE TABLE learners (id TEXT PRIMARY KEY, seed INTEGER NOT NULL, day INTEGER NOT NULL, cash INTEGER NOT NULL CHECK (cash >= 0), fees INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE done (learner TEXT NOT NULL REFERENCES learners(id), lesson TEXT NOT NULL, PRIMARY KEY (learner, lesson));
      CREATE TABLE accounts (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, google TEXT UNIQUE, learner TEXT NOT NULL UNIQUE REFERENCES learners(id));
      INSERT INTO learners (id, seed, day, cash) VALUES ('gone', 1, 60, 5), ('recent', 1, 60, 5), ('member', 1, 60, 5);
      INSERT INTO done VALUES ('gone', 'saving'), ('recent', 'saving'), ('member', 'saving');
      INSERT INTO accounts VALUES ('a', 'a@example.com', NULL, 'member')`);
    db.close();
    const look = (change = '') => {
      db = new DatabaseSync(file);
      db.exec(change);
      const ids = db.prepare('SELECT id FROM learners ORDER BY id').all().map((r) => r.id), done = db.prepare('SELECT learner FROM done ORDER BY learner').all().map((r) => r.learner);
      db.close();
      assert.deepEqual(ids, done);
      return ids;
    };
    await startAndStop(file);
    assert.deepEqual(look(`UPDATE learners SET seen = seen - ${364 * DAY}; UPDATE learners SET seen = seen - ${3 * DAY} WHERE id <> 'recent'`), ['gone', 'member', 'recent']);
    await startAndStop(file);
    assert.deepEqual(look(), ['member', 'recent']);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
