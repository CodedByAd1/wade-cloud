// Sign-in by emailed code or Google. Knows nothing about lessons or trading.
import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';

export class Refused extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}

const MINUTE = 60_000, CODE_LIFE = 10 * MINUTE, HOUR = 60 * MINUTE;
export const SESSION_DAYS = 90;
const hash = (text) => createHash('sha256').update(text).digest('base64url');
const secret = () => randomBytes(32).toString('base64url');
// Both ways to sign in start here, so nobody gets an account without it
function mustAgree(agree) {
  if (agree !== true) throw new Refused('Tick the box first. Accounts are for people aged 18 or older who accept the terms.');
}

/** `newLearner()` makes an empty learner and returns its id. `isVisitor(id)` says whether a learner exists and has no account. `merge(visitor, saved)` joins two and returns the id to keep; `discard(id)` then deletes the other. */
export async function createAuth(db, { env, baseUrl, newLearner, isVisitor, merge, discard }) {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS accounts (
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, google TEXT UNIQUE, learner TEXT NOT NULL UNIQUE REFERENCES learners(id));
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts(id), expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS codes (
      id TEXT PRIMARY KEY, email TEXT NOT NULL, code TEXT NOT NULL, ip TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, made INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS google_logins (
      state TEXT PRIMARY KEY, learner TEXT, nonce TEXT NOT NULL, verifier TEXT NOT NULL, made INTEGER NOT NULL);
  `);
  // When the terms were last accepted. Empty for accounts from before there were terms.
  if (!(await db.prepare("SELECT 1 FROM pragma_table_info('accounts') WHERE name = 'agreed'").get())) await db.exec('ALTER TABLE accounts ADD COLUMN agreed INTEGER');
  const q = {
    who: db.prepare('SELECT accounts.* FROM sessions JOIN accounts ON accounts.id = account WHERE token = ? AND expires > ?'),
    byEmail: db.prepare('SELECT * FROM accounts WHERE email = ?'),
    byGoogle: db.prepare('SELECT * FROM accounts WHERE google = ?'),
    create: db.prepare('INSERT INTO accounts (id, email, google, learner, agreed) VALUES (?, ?, ?, ?, ?)'),
    update: db.prepare('UPDATE accounts SET google = ?, learner = ?, agreed = ? WHERE id = ?'),
    open: db.prepare('INSERT INTO sessions VALUES (?, ?, ?)'),
    close: db.prepare('DELETE FROM sessions WHERE token = ? OR expires < ?'),
    dropSessions: db.prepare('DELETE FROM sessions WHERE account = ?'),
    dropCodes: db.prepare('DELETE FROM codes WHERE email = ?'),
    dropAccount: db.prepare('DELETE FROM accounts WHERE id = ? RETURNING learner'),
    oldCodes: db.prepare('DELETE FROM codes WHERE made < ?'),
    // Counts and adds in one step, so that many requests at once cannot get past the limit
    addCode: db.prepare(`INSERT INTO codes (id, email, code, ip, made) SELECT ?1, ?2, ?3, ?4, ?5
      WHERE (SELECT count(*) FROM codes WHERE email = ?2) < 5 AND (SELECT count(*) FROM codes WHERE ip = ?4) < 20`),
    tryCode: db.prepare('UPDATE codes SET tries = tries + 1 WHERE id = ? AND tries < 5 AND made > ? RETURNING *'),
    burnCode: db.prepare('UPDATE codes SET tries = 99 WHERE id = ? AND tries < 99'), // kept for an hour, so it still counts towards the limit
    oldLogins: db.prepare('DELETE FROM google_logins WHERE made < ?'),
    addLogin: db.prepare('INSERT INTO google_logins VALUES (?, ?, ?, ?, ?)'),
    takeLogin: db.prepare('DELETE FROM google_logins WHERE state = ? RETURNING *'),
  };
  const mail = env.SMTP_URL && nodemailer.createTransport(env.SMTP_URL);
  const google = env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && {
    page: env.GOOGLE_AUTH_URL ?? 'https://accounts.google.com/o/oauth2/v2/auth', // the two URLs are only changed by the tests
    token: env.GOOGLE_TOKEN_URL ?? 'https://oauth2.googleapis.com/token',
    back: `${baseUrl}/api/google/callback`,
  };

  return {
    google: Boolean(google),

    who: async (session) => (session ? q.who.get(hash(session), Date.now()) : undefined),
    signOut: (session) => q.close.run(hash(session ?? ''), Date.now()),

    /** Delete a learner and, when there is one, the account that goes with it. */
    forget: (account, learner) => db.transaction(async () => {
      if (account) {
        await q.dropSessions.run(account.id);
        await q.dropCodes.run(account.email);
        learner = (await q.dropAccount.get(account.id))?.learner ?? learner; // a sign-in elsewhere may just have changed it
      }
      await discard(learner);
    }),

    /** Delete what has run out. The privacy page promises that this runs every hour. */
    async tidy() {
      await q.close.run('', Date.now());
      await q.oldCodes.run(Date.now() - HOUR);
      await q.oldLogins.run(Date.now() - CODE_LIFE);
    },

    /** Open a session for this email, making the account if it is new. `learner` is the visitor's progress so far, or null. */
    enter: ({ email, sub = null, trusted = true }, learner) => db.transaction(async () => {
      if (learner && !(await isVisitor(learner))) learner = null; // another tab may just have signed in with it
      let account = sub && await q.byGoogle.get(sub);
      if (!account) {
        if (!trusted) throw new Refused('Google does not run that mailbox, so it cannot prove the address is yours. Use an emailed code instead.');
        account = await q.byEmail.get(email);
        if (account?.google && sub) throw new Refused('That email is linked to another Google account. Use an emailed code instead.', 409);
      }
      if (account) {
        const saved = account.learner, keep = learner ? await merge(learner, saved) : saved;
        await q.update.run(account.google ?? sub, keep, Date.now(), account.id);
        if (learner) await discard(keep === saved ? learner : saved);
      }
      else await q.create.run((account = { id: randomUUID() }).id, email, sub, learner ?? await newLearner(), Date.now());
      const session = secret();
      await q.close.run('', Date.now());
      await q.open.run(hash(session), account.id, Date.now() + SESSION_DAYS * 24 * HOUR);
      return session;
    }),

    /** Email a six-digit code. The returned `pending` id stays in the browser that asked, so nobody else can guess at this code. */
    async sendCode(rawEmail, ip, agree) {
      mustAgree(agree);
      const email = String(rawEmail ?? '').trim().toLowerCase();
      if (email.length > 254 || !/^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\.]+$/.test(email)) throw new Refused('Enter an email address, like mira@example.com.');
      if (!mail && env.NODE_ENV === 'production') throw new Refused('Email sign-in is not set up on this site yet.', 503);
      const pending = secret(), code = String(randomInt(1e6)).padStart(6, '0');
      await q.oldCodes.run(Date.now() - HOUR);
      const added = await q.addCode.run(hash(pending), email, hash(pending + code), ip, Date.now());
      if (!added.changes) throw new Refused('Too many codes were asked for. Wait an hour, then try again.', 429);
      if (!mail) console.log(`Sign-in code for ${email}: ${code}   (set SMTP_URL to send it by email)`);
      else {
        try {
          await mail.sendMail({ from: env.MAIL_FROM ?? 'Wade <no-reply@localhost>', to: { name: '', address: email }, subject: `${code} is your Wade sign-in code`,
            text: `Your Wade sign-in code is ${code}\n\nIt works once, for 10 minutes. If you did not ask for it, ignore this email. Nobody can sign in without the code.` });
        } catch (err) {
          await q.burnCode.run(hash(pending));
          console.error('Sign-in email failed:', err.message);
          throw new Refused('The email could not be sent. Check the address and try again.', 502);
        }
      }
      return { pending, email, emailed: Boolean(mail) };
    },

    /** Returns the email that a code belongs to. Each code allows five tries and works once. */
    async checkCode(pending, code) {
      const id = hash(String(pending ?? '')), row = await q.tryCode.get(id, Date.now() - CODE_LIFE);
      if (!row) throw new Refused('That code has run out. Ask for a new one.');
      if (row.code !== hash(pending + String(code ?? '').replace(/\s/g, ''))) throw new Refused(row.tries >= 5 ? 'That was the last try. Ask for a new code.' : 'That code is not right. Check the email and try again.');
      if (!(await q.burnCode.run(id)).changes) throw new Refused('That code has run out. Ask for a new one.'); // used by another request just now
      return { email: row.email };
    },

    async googleStart(learner, agree) {
      mustAgree(agree);
      if (!google) throw new Refused('Google sign-in is not set up on this site yet.', 503);
      const state = secret(), nonce = secret(), verifier = secret();
      await q.oldLogins.run(Date.now() - CODE_LIFE);
      await q.addLogin.run(hash(state), learner, nonce, verifier, Date.now());
      const url = `${google.page}?${new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: google.back, response_type: 'code', scope: 'openid email', state, nonce, code_challenge: hash(verifier), code_challenge_method: 'S256', prompt: 'select_account' })}`;
      return { url, state };
    },

    /** Trade Google's one-time code for the person's email. Returns { person, learner }. */
    async googleFinish(params, cookieState) {
      const state = params.get('state'), login = google && state && state === cookieState && await q.takeLogin.get(hash(state));
      if (!login || login.made < Date.now() - CODE_LIFE) throw new Refused('That sign-in expired. Try again.');
      if (!params.get('code')) throw new Refused('Google sign-in was cancelled.');
      const res = await fetch(google.token, { method: 'POST', signal: AbortSignal.timeout(10_000),
        body: new URLSearchParams({ grant_type: 'authorization_code', code: params.get('code'), redirect_uri: google.back, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, code_verifier: login.verifier }) });
      if (!res.ok) throw new Error(`Google refused the sign-in code: ${res.status} ${(await res.text()).slice(0, 300)}`);
      // The token comes straight from Google over HTTPS, so its claims are checked but not its signature (OpenID Connect Core 3.1.3.7)
      const claims = JSON.parse(Buffer.from((await res.json()).id_token.split('.')[1], 'base64url'));
      const ok = ['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss) && claims.aud === env.GOOGLE_CLIENT_ID && claims.exp * 1000 > Date.now() && claims.nonce === login.nonce && claims.sub;
      if (!ok) throw new Error('Google sent a token that does not match this sign-in');
      if (!claims.email || claims.email_verified !== true) throw new Refused('Google has not confirmed that email address. Use an emailed code instead.');
      const email = claims.email.toLowerCase();
      // Google only vouches for who owns an address today when it runs that mailbox
      return { person: { email, sub: claims.sub, trusted: email.endsWith('@gmail.com') || Boolean(claims.hd) }, learner: login.learner };
    },
  };
}
