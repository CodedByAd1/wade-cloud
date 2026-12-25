// The one door to the database: a file on this computer, or Turso when it has an address in .env.
// Every call is awaited, because an outside database answers over the internet.
import { AsyncLocalStorage } from 'node:async_hooks';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { setImmediate as pause } from 'node:timers/promises';
import { connect } from '@tursodatabase/serverless';

/**
 * `prepare(sql)` gives { get, all, run }, like node:sqlite. Everything `work` changes in `transaction(work)` is saved together, or not at all.
 * `batch([[statement, ...args], ...])` does the same for a fixed list of changes and returns how many rows each one changed.
 * Prefer it: outside, it is one trip, while a transaction keeps every other change waiting for as long as it is open.
 */
export const openDatabase = ({ url, token, file }) => (url ? outside({ url, authToken: token, defaultQueryTimeout: 10_000 }) : inFile(file));

function inFile(file) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file), inside = new AsyncLocalStorage();
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON');
  let last = Promise.resolve();
  // There is one connection, so everything else waits while a transaction is open
  const turn = async (work) => {
    if (inside.getStore()) return work();
    await pause(); // lets other requests in between, as an outside database does, so that `npm test` notices when two of them clash
    return (last = last.then(() => work(), () => work()));
  };
  const transaction = (work) => turn(() => inside.run(true, async () => {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = await work();
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }));
  return {
    prepare(sql) {
      const statement = db.prepare(sql), call = (how) => (...args) => turn(() => statement[how](...args));
      return { sql, get: call('get'), all: call('all'), run: call('run') };
    },
    exec: (sql) => turn(() => db.exec(sql)),
    batch: (list) => transaction(async () => {
      const changed = [];
      for (const [statement, ...args] of list) changed.push((await statement.run(...args)).changes);
      return changed;
    }),
    transaction,
  };
}

async function outside(config) {
  const inside = new AsyncLocalStorage(); // the open transaction, which has a connection of its own
  const ask = async (how, ...args) => {
    const open = inside.getStore();
    if (open) return open[how](...args);
    const db = connect(config);
    try {
      return await db[how](...args);
    } finally {
      db.close(); // not awaited: it only tells Turso that this connection is free again
    }
  };
  try {
    await ask('get', 'SELECT 1');
  } catch (err) {
    throw new Error(`The outside database did not answer. Check TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in .env. (${err.cause?.message || err.message})`);
  }
  return {
    prepare(sql) {
      const call = (how) => (...args) => ask(how, sql, args);
      return { sql, get: call('get'), all: call('all'), run: call('run') };
    },
    exec: (sql) => ask('exec', sql),
    batch: async (list) => (await ask('batch', list.map(([statement, ...args]) => ({ sql: statement.sql, args })), 'immediate')).map((r) => r.rowsAffected),
    // shortcut: Turso ends a transaction after 5 seconds, so keep the server and the database near each other
    transaction: (work) => connect(config).transactionAsync((open) => inside.run(open, work)).immediate(),
  };
}
