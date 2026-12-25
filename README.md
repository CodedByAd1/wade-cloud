# Wade

A 3D website that teaches money from zero, from "why money shrinks" to options and futures. You can use all of it without an account. The companies and the money are made up, and nothing in it is financial advice.

**Try it: https://wade-cloud.vercel.app**

![A lesson island with stacks of red and green coins that show how one company's year could go](docs/wade.jpg)

- **22 lesson islands.** Each one opens with a guess, which you then check on a 3D model that you can move.
- **A dive under every island,** with three puzzles that open treasure chests.
- **A practice trading floor** with six made-up companies and pretend money.
- **A 20-year money game** that uses every island.
- **Short reviews** of the questions you missed, a word list, and learning paths for everyday money, investing and trading.

## Run it on your computer

```
npm install
npm start      # http://127.0.0.1:4180
npm test
```

Needs Node 24. `PORT` and `DB` (path of the database file) can be set as environment variables. The rest of the settings are listed in `.env.example`.

## Outside database

Wade saves in a file, `data/wade.db`, until you give it a database at [Turso](https://turso.tech). Then nothing important is left on the computer that runs Wade, so it can also run on hosts that throw files away, like Vercel.

1. Sign up at https://app.turso.tech/signup. The free plan needs no card.
2. Create a database near the computer that runs Wade, for example in Mumbai (`aws-ap-south-1`). Take the standard kind, not the beta one called "Turso Database".
3. Copy its URL, which starts with `libsql://`, and create a token that may read and write.
4. Put them in `.env` as `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`, and restart. The window then says "saves to Turso".

The token opens the whole database, so keep it as safe as a password. The database starts empty: what is in `data/wade.db` stays there and is not copied.

The free plan holds 5 GB, and allows 500 million rows read and 10 million rows written a month (checked in December 2026). Past a limit Turso blocks the database until the next month or a paid plan. It does not send a bill. It can go back one day, so save a copy of your own now and then.

`npm test` uses a file in memory. To run the server tests against Turso's own program, start an empty [libSQL server](https://github.com/tursodatabase/libsql/releases) and run `node --test test/server.test.js` with `TEST_DATABASE_URL` set to its address. Never point it at your real database.

## Put it on Vercel

`vercel.json` and `api/index.js` hold everything that is special about Vercel. Vercel serves the pages, three.js and the fonts from `dist/`, which `build.js` fills, and runs `server.js` in Mumbai for every address under `/api`. Change `regions` when your Turso database is somewhere else.

1. Sign in at https://vercel.com with GitHub, choose to add a new project and import this repository. Leave the build settings as they are.
2. Before you deploy, choose "Import .env" under Environment Variables and pick your `.env`. Then remove `PORT` and `BASE_URL`, which are only for your own computer. `HOSTED_BY` may stay empty: the privacy page then says "Vercel in India and other countries".
3. Deploy. Then check in the project's settings, under Environment Variables, that access to System Environment Variables is on. Wade reads its own web address from them. If you turned it on just now, deploy again.
4. In the Google console, add `https://<your address>/api/google/callback` as an authorised redirect URI.
5. Put your address in the `og:url` and `og:image` tags in `public/index.html`, for the picture that WhatsApp and other apps show with a shared link.

Every push to `main` then goes online by itself. Preview releases of other branches use the same database when their environment has the same variables, and Google sign-in only works on the main address.

Vercel asks for `/api` once a day, and Wade then deletes what has run out. When something changes in `public/index.html` or `synth.js`, `npm test` may ask you to copy the new security policy into `vercel.json`.

## Sign-in

Everything works without an account. Signing in lets people keep their progress on any device. Copy `.env.example` to `.env`, fill in the parts below and restart.

**Emailed codes.** Set `SMTP_URL` and `MAIL_FROM`. With Gmail, turn on 2-step verification, make an app password at https://myaccount.google.com/apppasswords and use `smtps://you%40gmail.com:app-password@smtp.gmail.com:465`. Without `SMTP_URL`, codes are printed in the server window, which is enough for trying it out.

**Google.** At https://console.cloud.google.com/apis/credentials create an OAuth client of type "Web application". Add `<BASE_URL>/api/google/callback` as an authorised redirect URI, which is `http://127.0.0.1:4180/api/google/callback` on your own computer. Put the client ID and secret in `.env`. Until then the Google button is switched off.

**On a public server** use HTTPS and set `BASE_URL`, `NODE_ENV=production`, `HOST=0.0.0.0`, and `TRUST_PROXY=1` if a proxy sits in front.

## Privacy and terms

The text is in `public/js/pages.js`. It describes what the code does today, so change both together. Before you put the site online:

- Set `OWNER_NAME`, `OWNER_COUNTRY`, `CONTACT_EMAIL` and `HOSTED_BY` in `.env`. Until then the pages say that they are not set up.
- Have someone who knows the law in your country read all three pages. They are plain-language drafts. Ask about progress saved for visitors under 18, and whether you need a representative in the European Union.
- If you keep backups or logs, say so on the privacy page. Deleted people must disappear from backups too.
- Read the contact mailbox. The pages promise an answer within 30 days, and an email to account holders if their data ever leaks.
- Use HTTPS and `NODE_ENV=production`. That protects the cookies and makes browsers refuse an unsafe connection for a year.

What the server does by itself:

- Accounts need a ticked box that says "18 or older" and accepts the terms. The date is saved with the account.
- Every hour, or once a day on Vercel, it deletes old codes, internet addresses and sessions, and progress without an account after a year without a visit.
- The account page has a button that deletes everything about a learner.
- Browsers only run Wade's own code, and no other site can show Wade inside its pages.

A new real number in a lesson also needs a source in `public/js/pages.js`.

## Files

| Where | What |
|---|---|
| `server.js` | Web server and API |
| `api/index.js`, `build.js`, `vercel.json` | Only for Vercel: the start of the API, the files it serves and its settings |
| `lib/db.js` | Opens the database: a file, or Turso |
| `lib/auth.js` | Emailed codes, Google sign-in and sessions |
| `lib/market.js` | The made-up companies and their price generator |
| `lib/review.js` | Missed questions and the day each one comes back |
| `public/js/lessons.js` | All lesson text, opening guesses, quizzes, island positions and learning paths |
| `public/js/dives.js` | The three puzzles under each island |
| `public/js/pages.js` | The privacy, terms and credits pages, and the sources of real numbers |
| `public/js/words.js` | The word list |
| `public/js/life.js` | The 20-year game: every year's decision, the luck and the sums |
| `public/js/math.js` | Finance formulas, used by the exhibits and tests |
| `public/js/exhibits.js`, `exhibits2.js` | The 3D model and controls on each island |
| `public/js/kit.js`, `parts.js`, `props.js` | Shapes, materials and objects the exhibits are built from |
| `public/js/land.js`, `deep.js` | The islands and plants, and the seabed |
| `public/js/world.js` | Sea, sky, camera and clicking |
| `public/js/sound.js`, `synth.js` | Sound effects, sea and music, all made in code |
| `public/js/main.js` | Panels, quizzes, dives, reviews, sign-in, the trading screen and the game |

To add a lesson, add an entry to `lessons.js`, an exhibit with the same id to `exhibits2.js` and three puzzles to `dives.js`. Every lesson opens with a `guess`, which the learner checks on the 3D model before reading on. It also needs a decision in `life.js`, and `YEARS` there must match the number of decisions. `npm test` checks that the model shows the answer to every guess and that every puzzle can be solved.

The scanned models, ground textures and sky are from [Poly Haven](https://polyhaven.com) (CC0).
