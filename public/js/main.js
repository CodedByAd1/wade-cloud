import { LESSONS, FLOOR, LIFE, PATHS, reached } from './lessons.js';
import { PAGES } from './pages.js';
import { ownSums } from './math.js';
import { AGE, CONTROLS, JO, SAM, START, YEARS, card, fate, follow, live, replay, total } from './life.js';
import { WORDS } from './words.js';
import { EXHIBITS } from './exhibits.js';
import { DIVES } from './dives.js';
import { coins, num, pct, range, shuffle } from './format.js';
import { musicOn, play, setMusic, setSound, setUnder, soundOn } from './sound.js';
import { createWorld } from './world.js';

const $ = (sel, root = document) => root.querySelector(sel);
const main = $('#main'), tip = $('#tip'), wordBox = $('#word');
const PLACES = [...LESSONS, FLOOR, LIFE].sort((a, b) => a.depth - b.depth);
const wordKeys = new Map(Object.keys(WORDS).map((w) => [w.toLowerCase(), w]));

// Lesson text marks words as {word} or {shown|word}
const rich = (text) => text.replace(/\{([^|}]+)(?:\|([^}]+))?\}/g, (_, shown, word = shown) => `<button type="button" class="term" data-word="${wordKeys.get(word.toLowerCase())}">${shown}</button>`);

async function api(path, body) {
  let res, data;
  try {
    res = await fetch(`/api/${path}`, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    data = await res.json();
  } catch {
    throw new Error('Cannot reach Wade. Check your connection, then try again.');
  }
  if (!res.ok) throw new Error(data.error);
  me = data;
  world.done(me.done);
  if (view?.id !== 'floor') world.set('floor', { stocks: me.stocks, ticker: 'MIRA' }); // so the island is busy on the map
  drawLabels();
  $('#account').textContent = me.account ? 'Account' : 'Sign in';
  $('#contact').hidden = !me.site.contact;
  $('#contact').href = `mailto:${me.site.contact}`;
  return data;
}

// Things that stay in this browser. When storage is blocked they last until the page closes.
const recall = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const remember = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* see above */ } };
const NOBODY = { name: '', goal: 'all', sign: '', pay: 0, needs: 0, treats: 0, saved: 0, years: 10, growth: 3 };
// shortcut: personal settings do not follow an account to other devices, send name and goal to the server when people ask for it
let you = { ...NOBODY, ...recall('you') };
if (!Object.hasOwn(PATHS, you.goal)) you.goal = 'all';

let me = null; // everything the server knows about this learner
let view = null; // the open screen: { id, put(key, value) }

await document.fonts.load('600 56px "Gabarito Variable"').catch(() => {}); // 3D signs are drawn once, so the font must be ready
const world = await createWorld($('#sea'), PLACES, {
  onOpen: (id) => { location.hash = `#/${id}`; },
  onPut: (id, key, value) => { if (view?.id === id) view.put?.(key, value); },
  onChest: (i) => view?.chest?.(i),
  onTip(text, x, y) {
    tip.hidden = !text;
    if (!text) return;
    tip.textContent = text;
    tip.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - tip.offsetWidth - 8))}px`;
    tip.style.top = `${Math.max(8, Math.min(y + 18, innerHeight - tip.offsetHeight - 8))}px`;
  },
});

$('#islands ol').innerHTML = PLACES.map((p) => `<li><a href="#/${p.id}"><small>${p.depth} m</small><b>${p.title}</b></a></li>`).join('');
$('#islands').querySelectorAll('a').forEach((a, i) => world.labels.set(PLACES[i].id, a));
const nextUp = () => PATHS[you.goal].ids.map((id) => LESSONS.find((l) => l.id === id)).find((l) => !me?.done.includes(l.id));
function drawLabels() {
  const next = nextUp()?.id, path = PATHS[you.goal].ids;
  for (const [id, a] of world.labels) {
    const done = me.done.includes(id);
    a.classList.toggle('done', done);
    a.classList.toggle('next', id === next);
    a.classList.toggle('off', !path.includes(id) && you.goal !== 'all');
    a.setAttribute('aria-label', `${$('b', a).textContent}, ${$('small', a).textContent} deep${done ? ', done' : id === next ? ', next for you' : ''}`);
  }
}

/** How much of the window the open panel covers, so the 3D view can centre itself in the rest. */
function space() {
  const box = main.firstElementChild.getBoundingClientRect();
  return innerWidth > 860 ? { left: box.right, top: 0, bottom: 40 } : { left: 0, top: $('.bar').getBoundingClientRect().bottom, bottom: innerHeight - box.top };
}

// Home
const islands = () => LESSONS.filter((l) => me?.done.includes(l.id)).length;
const questions = (n) => `${n} missed ${n === 1 ? 'question' : 'questions'}`;

function home() {
  const next = nextUp(), known = islands() || you.name, missed = me?.review.length, chests = me?.dives.length ?? 0, path = PATHS[you.goal], count = path.ids.filter((id) => me?.done.includes(id)).length;
  const lived = (game ??= savedGame()).moves.length;
  // What this learner left open comes first. Trading is always in the top bar.
  const more = [missed && `<a class="btn" href="#/review">Review ${questions(missed)}</a>`, lived && lived < YEARS && `<a class="btn" href="#/${LIFE.id}">Back to your 20-year game, age ${AGE + lived}</a>`, '<a class="btn" href="#/floor">Practise trading</a>'].filter(Boolean).slice(0, 2);
  main.innerHTML = `<section class="home">
    <h1 tabindex="-1">${known ? 'Where next?' : 'Learn money, from the shallows to the deep end'}</h1>
    ${known ? '' : '<p class="lead">Never bought a share? Start on the shore. Each island is one idea you can move with your hands.</p>'}
    <fieldset><legend>What do you want to learn?</legend><div class="pick">${Object.entries(PATHS).map(([id, p]) => `<label><input type="radio" name="goal" value="${id}" ${id === you.goal ? 'checked' : ''}><span>${p.name}</span></label>`).join('')}</div></fieldset>
    <p>${path.about} ${count ? `${count} of ${path.ids.length} islands done.` : `${path.ids.length} islands.`}${chests ? ` ${chests} of ${LESSONS.length * 3} chests open.` : ''}</p>
    <div class="row">
      ${next ? `<a class="btn main" href="#/${next.id}">${count ? 'Go on' : 'Start'}: ${next.title}</a>` : `<a class="btn main" href="#/${LIFE.id}">Play the 20-year game</a>`}
      ${more.join('')}
    </div>
    <p class="quiet"><a href="#/you">${you.pay ? 'Your own numbers' : 'Try it with your own numbers'}</a></p>
  </section>`;
  if (you.name) $('h1', main).textContent = `Where next, ${you.name}?`; // typed by a visitor, so never put into HTML
  $('fieldset', main).addEventListener('change', (e) => {
    you.goal = e.target.value;
    remember('you', you);
    if (me) drawLabels();
    home();
    world.room(space());
    $('input:checked', main).focus({ preventScroll: true });
  });
}

/** Where to go after this place: the next one on the chosen path, or simply the next one out. */
const after = (l) => (you.goal === 'all' ? PLACES[PLACES.indexOf(l) + 1] : nextUp() ?? LIFE);
const OWN = ['inflation', 'budget', 'saving', 'insurance']; // islands that make sense with real numbers

// Your own numbers
function own() {
  const asks = [['pay', 'Money in each month'], ['needs', 'Rent, food and bills each month'], ['treats', 'Fun and treats each month'], ['saved', 'Savings you have now']];
  const sliders = [range('years', 'Years of saving', 1, 40, 10, 1, ' years'), range('growth', 'Growth each year', 0, 10, 3, 0.5, '%')];
  main.innerHTML = `<section class="panel" aria-labelledby="title"><div class="scroll">
    <h1 id="title" tabindex="-1">Your own numbers</h1>
    <p>Type rough numbers and see what the first islands mean for you. They stay in this browser and are never sent to us.</p>
    <div class="own">
      <label>Your name<input class="search" name="name" maxlength="20" autocomplete="given-name"></label>
      <label>Money sign<input class="search" name="sign" maxlength="4" autocomplete="off" placeholder="like $"></label>
      ${asks.map(([key, label]) => `<label class="long">${label}<input class="search" name="${key}" type="number" inputmode="decimal" min="0" max="1000000000" step="any"></label>`).join('')}
    </div>
    <div class="sums block" aria-live="polite"></div>
    <div class="later block"><h2>If you keep saving</h2><div class="controls">${sliders.map(controlHtml).join('')}</div><div class="read"><dl class="stats"></dl><p class="say"></p></div>
      <p class="quiet">This is a plain sum in which every year is the same. Real years go up and down, and nobody can promise you a growth rate.</p></div></div></section>`;
  const panel = main.firstElementChild, sums = $('.sums', panel), later = $('.later', panel);
  const show = (n) => `${n < 0 ? '−' : ''}${you.sign}${num(Math.abs(n))}`;
  const put = (at, rows) => { // the sign is typed by a visitor, so never put into HTML
    at.innerHTML = rows.map(() => '<div><dt></dt><dd></dd></div>').join('');
    [...at.children].forEach((row, i) => { row.firstChild.textContent = rows[i][0]; row.lastChild.textContent = rows[i][1]; });
  };
  function draw() {
    const s = ownSums(you);
    sums.hidden = !you.pay;
    later.hidden = !you.pay || (s.left <= 0 && !you.saved);
    for (const c of sliders) {
      const input = $(`[data-key="${c.key}"] input`, later), out = $(`[data-key="${c.key}"] output`, later);
      input.value = you[c.key];
      out.textContent = num(you[c.key], you[c.key] % 1 ? 1 : 0) + c.unit;
      input.setAttribute('aria-valuetext', out.textContent);
    }
    if (sums.hidden) return;
    sums.innerHTML = `<div class="read"><dl class="stats"></dl><p class="say"></p></div><p class="quiet">See ${island('budget')} and ${island('insurance')}.</p>`;
    const months = (n) => (n > 600 ? 'more than 50 years' : `${num(n, n < 10 && n % 1 ? 1 : 0)} ${n === 1 ? 'month' : 'months'}`);
    put($('.stats', sums), [['Left over each month', show(s.left)], ['Part of your pay you keep', `${num(s.part)}%`], ['Your savings pay the bills for', you.needs ? months(s.lasts) : 'No bills yet'],
      ['Three months of bills', show(you.needs * 3)]]);
    $('.say', sums).textContent = s.left < 0 ? `You spend ${show(-s.left)} more than comes in each month.${you.saved ? ` Your savings would cover that for ${months(you.saved / -s.left)}.` : ' That gap turns into debt.'}`
      : s.short <= 0 ? 'Your savings already cover three months of bills, a common safety cushion.'
      : s.left > 0 ? `Many people aim for three months of bills as a safety cushion. At this pace you get there in ${months(Math.ceil(s.short / s.left))}.` : 'Nothing is left at the end of the month, so a surprise bill would mean borrowing.';
    put($('.stats', later), [['You put in', show(s.paid)], ['You would have', show(s.total)], ['What that buys in today’s money', show(s.real)]]);
    $('.say', later).textContent = `This starts with your savings and adds ${show(Math.max(0, s.left))} a month. The last line assumes that prices rise 3% a year.`;
  }
  panel.querySelectorAll('.own input').forEach((i) => { i.value = you[i.name] || ''; });
  panel.addEventListener('input', ({ target: t }) => {
    const key = t.name || t.closest('[data-key]').dataset.key;
    you[key] = t.type === 'text' ? t.value.trim() : Math.min(1e9, Math.max(0, Number(t.value) || 0));
    remember('you', you);
    draw();
  });
  view = { id: 'you', panel };
  draw();
}

// Privacy, terms and credits
const page = (id) => () => {
  const [title, text] = PAGES[id];
  main.innerHTML = '<section class="panel tall" aria-labelledby="title"><div class="scroll text"></div></section>';
  const panel = main.firstElementChild, draw = () => { $('.scroll', panel).innerHTML = `<h1 id="title" tabindex="-1">${title}</h1>${text(me?.site ?? {})}`; };
  view = { id, panel, retry: draw };
  draw();
};

// Lessons
function controlHtml(c) {
  if (c.type === 'range') return `<label class="range" data-key="${c.key}"><span>${c.label}</span><output></output><input type="range" min="${c.min}" max="${c.max}" step="${c.step}"></label>`;
  if (c.type === 'check') return `<label class="check" data-key="${c.key}"><input type="checkbox"><span>${c.label}</span></label>`;
  if (c.type === 'pick') return `<fieldset data-key="${c.key}"><legend>${c.label}</legend><div class="pick">${c.options.map(([v, t]) => `<label><input type="radio" name="${c.key}" value="${v}"><span>${t}</span></label>`).join('')}</div></fieldset>`;
  return `<button type="button" class="btn ${c.main ? 'main' : ''}" data-act="${c.key}">${c.label}</button>`;
}

/** A quiz question with its answers in a random order. `first` hears whether the first try was right. `then` runs once the right button is found. */
function question(body, q, top, first, then, end = '') {
  const options = shuffle(q.options.map((o, i) => [o, i === q.right]));
  body.innerHTML = `<div class="block"><p class="quiet">${top}</p>
    <h2 tabindex="-1">${q.q}</h2>
    <div class="answers">${options.map(([o]) => `<button type="button">${o}</button>`).join('')}</div>
    <p class="reply" aria-live="polite"></p><div class="row after"></div></div>${end}`;
  const buttons = [...body.querySelectorAll('.answers button')], reply = $('.reply', body);
  let tries = 0;
  buttons.forEach((b, i) => b.addEventListener('click', () => {
    const right = options[i][1];
    if (!tries++) first(right);
    if (!right) {
      b.disabled = true;
      b.className = 'wrong';
      reply.textContent = `Not quite. ${q.hint}`;
      play('wrong');
      return;
    }
    buttons.forEach((x) => { x.disabled = true; });
    b.className = 'right';
    reply.textContent = `Right. ${q.why}`;
    play('right');
    then(b);
  }));
}

const tried = new Set(); // islands whose model the learner has used since the page opened

function lesson(l) {
  const spec = EXHIBITS[l.id], values = world.start(l.id), last = l.steps.length, ask = l.guess;
  let step = 0, mine = null, told = false; // mine: the learner's guess, [its text, was it right]
  main.innerHTML = `<section class="panel fit" aria-labelledby="title">
    <div class="scroll">
      <div><p class="depth">${l.depth} m deep</p><h1 id="title" tabindex="-1">${l.title}</h1></div>
      <ol class="steps">${[...l.steps, 0].map((_, i) => `<li><button type="button" data-step="${i}" aria-label="${i === last ? 'Quick check' : `Step ${i + 1} of ${last}`}"></button></li>`).join('')}</ol>
      <div class="body block"></div>
      <div class="controls"></div>
      <div class="read"><dl class="stats"></dl><p class="say" aria-live="polite"></p></div>
    </div>
    <div class="foot"><button type="button" class="btn" data-go="-1">Back</button><button type="button" class="btn main" data-go="1">Next</button></div>
  </section>`;
  const panel = main.firstElementChild, body = $('.body', panel), controls = $('.controls', panel);

  function refresh() {
    const out = world.set(l.id, values);
    Object.assign(values, out.fix);
    for (const c of spec.controls) {
      const el = $(`[data-key="${c.key}"]`, controls);
      if (!el) continue;
      if (c.type === 'pick') el.querySelectorAll('input').forEach((i) => { i.checked = i.value === String(values[c.key]); });
      else if (c.type === 'check') $('input', el).checked = values[c.key];
      else {
        $('input', el).value = values[c.key];
        $('output', el).textContent = num(values[c.key], Number.isInteger(values[c.key]) ? 0 : 1) + c.unit;
        $('input', el).setAttribute('aria-valuetext', $('output', el).textContent);
      }
    }
    $('.stats', panel).innerHTML = out.stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
    const say = $('.say', panel);
    if (say.textContent !== out.say) say.textContent = out.say;
  }

  function show(next, focus) {
    // Jumping past steps still applies what they would have set up
    for (const s of l.steps.slice(next === step + 1 ? next : 0, next + 1)) Object.assign(values, s.set);
    step = next;
    const s = l.steps[step];
    panel.querySelectorAll('[data-step]').forEach((b, i) => {
      b.className = i <= step ? 'past' : '';
      b.toggleAttribute('aria-current', i === step);
    });
    $('[data-go="-1"]', panel).disabled = step === 0;
    $('[data-go="1"]', panel).hidden = step === last;
    lock();
    const asking = step === 0 && !mine, shown = s && !asking ? spec.controls.filter((c) => s.show.includes(c.key)) : [], acts = shown.filter((c) => c.type === 'act');
    controls.innerHTML = shown.filter((c) => c.type !== 'act').map(controlHtml).join('') + (acts.length ? `<div class="row acts">${acts.map(controlHtml).join('')}</div>` : '');
    $('.read', panel).hidden = !s || asking;
    if (s) {
      if (step) body.innerHTML = `<p class="lead" tabindex="-1">${rich(s.text)}</p>`; else guess();
      refresh();
    } else quiz(0);
    $('.scroll', panel).scrollTop = 0;
    if (focus) body.querySelector('[tabindex]')?.focus({ preventScroll: true });
  }

  // Reading on waits for one real try, except on islands the learner knows already
  const shut = () => !tried.has(l.id) && !me?.done.includes(l.id);
  function lock() {
    const next = $('[data-go="1"]', panel);
    next.classList.toggle('main', !shut());
    next.textContent = shut() ? (mine ? 'Try it first' : 'Guess first') : step === last - 1 ? 'Quick check' : 'Next';
    panel.querySelectorAll('[data-step]').forEach((b, i) => { b.disabled = shut() && i > 0; });
  }

  // The first step has three parts: pick an answer, check it on the model, see the real one
  function guess() {
    if (mine) {
      body.innerHTML = `<h2>${ask.q}</h2><div class="block told" aria-live="polite"><p class="quiet">Your guess: ${mine[0]}</p><p class="goal" tabindex="-1">${ask.go}</p></div>`;
      if (told) reveal();
      return;
    }
    const options = shuffle(ask.options.map((o, i) => [o, i === ask.right]));
    body.innerHTML = `<p class="lead" tabindex="-1">${rich(l.steps[0].text)}</p><h2>${ask.q}</h2>
      <div class="answers">${options.map(([o]) => `<button type="button">${o}</button>`).join('')}</div>
      <p class="quiet">Just guess. Nobody keeps score.</p>`;
    body.querySelectorAll('.answers button').forEach((b, i) => b.addEventListener('click', () => {
      mine = options[i];
      if (ask.clear) world.act(l.id, ask.clear, values);
      show(0, true);
    }));
  }
  const reveal = () => { $('.told', body).innerHTML = `<div class="hint block"><h3>${ask.options[ask.right]}</h3><p>${mine[1] ? 'Just as you guessed.' : `You guessed “${mine[0]}”.`} ${rich(ask.why)}</p></div>`; };
  function attempt(pressed) {
    if (step || !mine || told || !reached(l, values, pressed)) return;
    told = true;
    tried.add(l.id);
    Object.assign(values, ask.to); // a slider dragged past the target goes back to it, so the model shows the answer
    refresh();
    reveal();
    lock();
    play('right');
    $('.told', body).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function quiz(n) {
    const save = (right) => { if (!right) api('answer', { question: `${l.id}.${n}`, right }).catch(() => {}); }; // without the server the lesson goes on, and this miss is not reviewed
    question(body, l.quiz[n], `Question ${n + 1} of ${l.quiz.length}`, save, async (b) => {
      if (n < l.quiz.length - 1) {
        $('.after', body).innerHTML = '<button type="button" class="btn main">Next question</button>';
        $('.after button', body).addEventListener('click', () => { quiz(n + 1); $('h2', body).focus(); });
        $('.after button', body).focus();
        return;
      }
      try {
        await api('done', { lesson: l.id });
        play('win');
        if (view?.panel === panel) finished();
      } catch (err) {
        $('.after', body).innerHTML = `<p class="error">Your progress was not saved. ${err.message}</p><button type="button" class="btn">Try again</button>`;
        $('.after button', body).addEventListener('click', () => { b.disabled = false; b.click(); });
      }
    }, deeper());
  }

  const deeper = () => { const open = opened(l).filter(Boolean).length; return `<a class="dive-in" href="#/${l.id}/deep"><b>Go deeper</b><span>${open ? `${open} of 3 chests open` : 'Three puzzles on the seabed below'}</span></a>`; };

  function finished() {
    const next = after(l);
    $('.after', body).innerHTML = (next
      ? `<a class="btn main" href="#/${next.id}">${next === FLOOR ? 'Try the trading floor' : next === LIFE ? 'Play the 20-year game' : `Next: ${next.title}`}</a>`
      : '<a class="btn main" href="#/floor">Back to the trading floor</a>') + (OWN.includes(l.id) ? '<a class="btn" href="#/you">Try your own numbers</a>' : '');
    $('.after a', body).focus({ preventScroll: true });
  }

  controls.addEventListener('input', (e) => {
    const key = e.target.closest('[data-key]').dataset.key, c = spec.controls.find((x) => x.key === key);
    values[key] = c.type === 'check' ? e.target.checked : c.type === 'range' || typeof c.value === 'number' ? Number(e.target.value) : e.target.value;
    refresh();
  });
  controls.addEventListener('change', () => attempt()); // only once a slider is let go, so nothing moves under the finger
  panel.addEventListener('click', (e) => {
    const { act, go, step: jump } = e.target.dataset;
    if (act) { world.act(l.id, act, values); refresh(); attempt(act); }
    if (go > 0 && shut()) $('input, button', mine ? controls : $('.answers', body)).focus(); // on a phone they can be out of sight
    else if (go) show(step + Number(go), true);
    if (jump) show(Number(jump), true);
  });
  view = { id: l.id, panel, retry: lock, put(key, value) {
    if (key) values[key] = value;
    if (l.steps[step]) refresh(); else world.set(l.id, values);
    queueMicrotask(attempt); // one click in the 3D world can put several values
  } };
  show(0);
}

// Dives
const opened = (l) => DIVES[l.id].map((_, i) => me?.dives.includes(`${l.id}.${i}`) ?? false);

function dive(l) {
  const list = DIVES[l.id], open = opened(l);
  let n = Math.max(0, open.indexOf(false)), values, queue, sorted, told;
  main.innerHTML = `<section class="panel fit dive" aria-labelledby="title">
    <div class="scroll">
      <div><p class="depth">Under “${l.title}”</p><h1 id="title" tabindex="-1"></h1></div>
      <ol class="chests">${list.map((d, i) => `<li><button type="button" data-chest="${i}">${d.title}</button></li>`).join('')}</ol>
      <div class="body block"></div>
    </div>
    <div class="foot"><a class="btn" href="#/${l.id}">Swim up</a><span class="row"></span></div>
  </section>`;
  const panel = main.firstElementChild, body = $('.body', panel), d = () => list[n];
  const left = () => open.findIndex((o, i) => !o && i !== n);

  function marks() {
    panel.querySelectorAll('.chests button').forEach((b, i) => {
      b.toggleAttribute('aria-current', i === n);
      b.classList.toggle('open', open[i]);
      b.setAttribute('aria-label', `${list[i].title}${open[i] ? ', open' : ''}`);
    });
    const next = left(), then = after(l);
    $('.foot .row', panel).innerHTML = !open[n] ? '' : next >= 0 ? `<button type="button" class="btn main" data-chest="${next}">Next chest</button>`
      : then ? `<a class="btn main" href="#/${then.id}">${then === FLOOR ? 'Trading floor' : then === LIFE ? 'The 20-year game' : 'Next island'}</a>` : '<a class="btn main" href="#/">Back to the map</a>';
    world.chests(n, open);
  }
  const stats = (bars) => { $('.stats', body).innerHTML = bars.map(([name, , shown]) => `<div><dt>${name}</dt><dd>${shown}</dd></div>`).join(''); world.bars(bars); };
  const show = (v) => `${num(v, d().controls[0].step % 1 ? 1 : 0)}${d().unit}`;

  function refresh() {
    if (d().type === 'sort') { world.bars(d().bins.map((b, i) => [b, sorted[i], String(sorted[i]), i ? 'blue' : 'gold']), 4); return; }
    for (const c of d().controls) {
      const el = $(`[data-key="${c.key}"]`, body), text = num(values[c.key], c.step % 1 ? (c.step * 10) % 1 ? 2 : 1 : 0) + c.unit;
      $('input', el).value = values[c.key];
      $('output', el).textContent = text;
      $('input', el).setAttribute('aria-valuetext', text);
    }
    if (d().type === 'guess') { if (!told) stats([['Your guess', values.guess, show(values.guess), 'blue']]); return; }
    const out = d().run(values);
    stats(out.bars);
    $('.say', body).textContent = out.say;
  }

  function start(i, focus) {
    n = i; told = false; queue = [...(d().items ?? [])]; sorted = [0, 0];
    values = Object.fromEntries((d().controls ?? []).map((c) => [c.key, c.value]));
    $('h1', panel).textContent = d().title;
    body.innerHTML = `<p class="lead">${rich(d().text)}</p>
      ${d().type === 'calc' ? `<p class="goal">${d().task}</p>` : ''}
      ${d().type === 'sort' ? `<div class="sorter"><p class="item" aria-live="polite"></p><div class="row">${d().bins.map((b, j) => `<button type="button" class="btn" data-bin="${j}">${b}</button>`).join('')}</div></div>` : `<div class="controls">${d().controls.map(controlHtml).join('')}<button type="button" class="btn main" data-try>Open the chest</button></div>`}
      ${d().type === 'sort' ? '' : '<div class="read"><dl class="stats"></dl><p class="say"></p></div>'}
      <p class="reply" aria-live="polite"></p><div class="won" tabindex="-1"></div>`;
    refresh();
    if (d().type === 'sort') deal();
    if (open[n]) prize();
    marks();
    $('.scroll', panel).scrollTop = 0;
    if (focus) $('h1', panel).focus({ preventScroll: true });
  }
  const deal = () => { $('.item', body).textContent = queue[0]?.[0] ?? 'Everything is in its place.'; body.querySelectorAll('[data-bin]').forEach((b) => { b.disabled = !queue.length; }); };
  const reply = (text) => { $('.reply', body).innerHTML = rich(text); };
  const prize = () => { $('.won', body).innerHTML = `<div class="hint">${rich(d().gem)}</div>`; };

  async function solved() {
    const was = n;
    open[n] = true;
    play('chest');
    if ($('[data-try]', body)) $('[data-try]', body).hidden = true;
    prize();
    marks();
    $('.won', body).focus({ preventScroll: true }); // the button that had the focus is gone
    $('.won', body).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    try { await api('done', { lesson: `${l.id}.${was}` }); } catch (err) {
      if (view?.panel === panel && n === was) $('.won', body).insertAdjacentHTML('beforeend', `<p class="error">This chest was not saved. ${err.message}</p>`);
    }
  }
  function attempt() {
    if (d().type === 'calc') { if (!d().run(values).ok) { play('shut'); return reply('It stays shut. Keep moving the numbers until you reach the goal.'); } reply('That is it. The chest is open.'); return solved(); }
    const { answer } = d(), [from, till = from] = answer, near = values.guess >= from && values.guess <= till, real = answer.length > 1 ? `${show(from).replace(d().unit, '')} to ${show(till)}` : show(from);
    told = true;
    stats([['Your guess', values.guess, show(values.guess), 'blue'], ['The real answer', Math.abs(from) > Math.abs(till) ? from : till, real, 'gold']]);
    $('[data-try]', body).disabled = $('input', body).disabled = true;
    reply(near ? 'Spot on.' : Math.min(Math.abs(values.guess - from), Math.abs(values.guess - till)) <= (d().controls[0].max - d().controls[0].min) * 0.1 ? 'Very close.' : 'Surprising, isn’t it?');
    solved();
  }
  function drop(bin) {
    const item = queue.shift(), right = item[1] === bin;
    if (right) sorted[bin]++; else queue.push(item);
    reply(`${right ? 'Yes.' : 'Not quite.'} ${item[2]}`);
    if (queue.length) play(right ? 'right' : 'wrong');
    refresh();
    deal();
    if (!queue.length) solved();
  }
  panel.addEventListener('input', (e) => { values[e.target.closest('[data-key]').dataset.key] = Number(e.target.value); reply(''); refresh(); });
  panel.addEventListener('click', (e) => {
    const { chest, bin } = e.target.dataset;
    if (chest) start(Number(chest), true);
    if (bin) drop(Number(bin));
    if ('try' in e.target.dataset) attempt();
  });
  view = { id: l.id, panel, chest: (i) => start(i, true), retry() { opened(l).forEach((o, i) => { open[i] ||= o; }); if (open[n]) prize(); marks(); } };
  start(n);
}

// Review
const ONE_REVIEW = 5; // questions

function review() {
  main.innerHTML = '<section class="panel fit" aria-labelledby="title"><div class="scroll"><h1 id="title" tabindex="-1">Bring back your misses</h1><div class="body block"></div></div></section>';
  const panel = main.firstElementChild, body = $('.body', panel);
  let queue, n, right;

  function start(message) {
    n = right = 0;
    queue = me ? shuffle(me.review).slice(0, ONE_REVIEW) : [];
    if (queue.length) return ask();
    body.innerHTML = !me ? `<p class="error">${message ?? 'Looking for your missed questions'}</p>`
      : `<p>${me.later ? `Nothing to review today. ${questions(me.later)} ${me.later === 1 ? 'comes' : 'come'} back in the next few days.` : 'Nothing to review. When you miss a question on an island, it comes back here.'}</p><div class="row"><a class="btn main" href="#/">Back to the map</a></div>`;
  }
  function ask() {
    const [id, i] = queue[n].split('.'), last = n === queue.length - 1;
    question(body, LESSONS.find((l) => l.id === id).quiz[i], `Question ${n + 1} of ${queue.length}`, async (ok) => {
      right += ok;
      const after = $('.after', body);
      try { await api('answer', { question: queue[n], right: ok }); } catch (err) { after.insertAdjacentHTML('beforebegin', `<p class="error">This answer was not saved. ${err.message}</p>`); }
    }, () => {
      $('.after', body).innerHTML = `<button type="button" class="btn main">${last ? 'Finish' : 'Next question'}</button><a class="btn" href="#/${id}">See the island</a>`;
      $('.after button', body).addEventListener('click', () => { if (last) return finish(); n++; ask(); $('h2', body).focus(); });
      $('.after button', body).focus();
    });
  }
  function finish() {
    const more = me.review.length;
    body.innerHTML = `<h2 tabindex="-1">${right} of ${queue.length} right on the first try</h2>
      <p>What you got right comes back in a few days, to check that it stuck. What you missed comes back tomorrow. After three reviews in a row without a miss, a question is gone for good.</p>
      <div class="row">${more ? `<button type="button" class="btn main">Review ${Math.min(more, ONE_REVIEW)} more</button>` : '<a class="btn main" href="#/">Back to the map</a>'}</div>`;
    $('button', body)?.addEventListener('click', () => { start(); $('h2', body).focus(); });
    $('h2', body).focus();
    play('win');
  }
  view = { id: 'review', panel, retry: start };
  start();
}

// The 20-year game
let game = null; // { seed, moves }: life.js can replay everything from these two
// shortcut: a game is kept in this browser only, move it to the server when people want to carry on on another device
function savedGame() {
  try {
    const saved = recall(LIFE.id);
    replay(fate(saved.seed), saved.moves); // fails when there is no game, or when it no longer fits the rules
    return saved;
  } catch { return newGame(); }
}
const newGame = () => ({ seed: Math.floor(Math.random() * 2 ** 31), moves: [] });
const island = (id) => `<a href="#/${id}">${LESSONS.find((l) => l.id === id).title}</a>`;

function life() {
  game ??= savedGame();
  let luck = fate(game.seed), s = replay(luck, game.moves), choice = null, plan;
  main.innerHTML = '<section class="panel" aria-labelledby="title"><div class="scroll"></div><div class="foot"><button type="button" class="btn" data-new></button><button type="button" class="btn main" data-live>Live this year</button></div></section>';
  const panel = main.firstElementChild, box = $('.scroll', panel);

  function draw(focus) {
    const over = s.year === YEARS;
    choice = null;
    plan = { ...(game.moves.at(-1) ?? Object.fromEntries(CONTROLS.map((c) => [c.key, c.value]))) };
    box.innerHTML = `<div><p class="depth">${over ? `Age ${AGE + YEARS}` : `Age ${AGE + s.year}, year ${s.year + 1} of ${YEARS}`}</p><h1 id="title" tabindex="-1">${LIFE.title}</h1></div>${s.last ? report() : ''}${over ? ending() : year()}`;
    $('[data-live]', panel).hidden = over;
    const again = $('[data-new]', panel);
    again.hidden = !s.year;
    again.textContent = over ? 'Play again' : 'Start over';
    again.classList.toggle('main', over);
    if (over) { show([START, ...s.past]); finished(); } else refresh();
    box.scrollTop = 0;
    if (focus) ($('.hint', box) ?? $('h1', box)).focus({ preventScroll: true });
  }
  const show = (rows) => world.set(LIFE.id, { rows }); // one column for each birthday

  const report = () => `<div class="hint block" tabindex="-1"><h3>You had ${coins(s.last.before)}. Now you have ${coins(s.last.after)}.</h3>
    <p>${rich(s.last.say)}</p>${s.last.events.map((e) => `<p>${rich(e)}</p>`).join('')}
    <p>That year the fund went ${pct(s.last.f.fund * 100)}, bonds ${pct(s.last.f.bonds * 100)} and the savings account ${pct(s.last.f.savings * 100, 1)}. Prices rose ${num(s.last.f.prices * 100, 1)}%.</p></div>`;

  function year() {
    const now = card(s, luck);
    return `${s.last ? '' : `<p class="lead">You are ${AGE}, with a first job and ${coins(total(s))}. Live ${YEARS} years in a few minutes and see where your choices take you.</p>
        <p>Every year brings one decision. The sliders set how much you spend on fun and where your money waits. Whatever is not in the fund or in bonds sits in your savings account, which also pays for surprises. ${island('mixing')} explains the mix.</p>`}
      <div class="block"><h2>This year</h2><p>${rich(now.text)}</p>
        <div class="answers">${now.options.map((o, i) => `<button type="button" data-choice="${i}" aria-pressed="false">${o}</button>`).join('')}</div>
        <p class="quiet">Not sure? Look at ${island(now.id)}. Your game waits here.</p></div>
      <div class="controls">${CONTROLS.map(controlHtml).join('')}</div>
      <div class="read"><dl class="stats"></dl><p class="say"></p></div>`;
  }

  function refresh() {
    for (const c of CONTROLS) {
      const input = $(`[data-key="${c.key}"] input`, box), out = $(`[data-key="${c.key}"] output`, box);
      input.value = plan[c.key];
      input.disabled = c.key === 'fund' && s.out > 0;
      out.textContent = plan[c.key] + c.unit;
      input.setAttribute('aria-valuetext', out.textContent);
    }
    const all = s.savings + s.bonds + s.fund, fund = s.out ? 0 : (all * plan.fund) / 100, bonds = (all * plan.bonds) / 100;
    const treats = (s.salary * plan.treats) / 100, left = s.salary - s.needs - treats;
    $('.stats', box).innerHTML = [['You earn', s.salary], ['Rent, food and bills', s.needs], ['Fun and treats', treats], ['Left to save', left]].map(([k, v]) => `<div><dt>${k}</dt><dd>${coins(v)}</dd></div>`).join('');
    $('.say', box).textContent = (left < 0 ? 'You plan to spend more than you earn, so your savings account must pay the rest. ' : '')
      + `${coins(all - fund - bonds)} in the savings account, ${coins(bonds)} in bonds, ${coins(fund)} in the fund.` + (s.debt ? ` You owe ${coins(s.debt)} on a credit card.` : '') + (s.out ? ' You sold the fund, so you sit out this year.' : '');
    show([START, ...s.past].with(-1, { savings: all - fund - bonds, bonds, fund, debt: s.debt }));
  }

  function ending() {
    const lives = [['You', s], ['Sam', follow(luck, SAM)], ['Jo', follow(luck, JO)]], real = (n) => n / s.prices;
    const table = (value) => `<div class="read"><dl class="stats">${lives.map(([name, x]) => `<div><dt>${name}</dt><dd>${coins(value(x))}</dd></div>`).join('')}</dl></div>`;
    const lost = Object.entries(s.lost).sort((a, b) => b[1] - a[1]).filter(([, n]) => n >= 100).slice(0, 4);
    const chose = (id) => { const y = luck.deck.indexOf(id); return id === 'saving' ? 'Interest on borrowed money' : card(replay(luck, game.moves.slice(0, y)), luck).options[game.moves[y].choice]; };
    return `<div class="block"><h2>What it is worth</h2><p>Prices rose ${num((s.prices - 1) * 100)}% in ${YEARS} years. So your ${coins(total(s))} buy what ${coins(real(total(s)))} bought when you were ${AGE}. ${island('inflation')} shows how that happens.</p></div>
      <div class="block"><h2>Three people, the same ${YEARS} years</h2><p>Sam and Jo turned down every risky offer and spent 25% on fun. Sam kept four months of costs in the savings account and the rest in the fund, even in the crash. Jo kept everything in the savings account.</p>
        <h3>Money at ${AGE + YEARS}</h3>${table((x) => real(total(x)))}<h3>Spent on fun along the way</h3>${table((x) => x.treats)}<p class="quiet">All in coins from when you were ${AGE}. Money and fun both count, so there is no single right answer.</p></div>
      <div class="block"><h2>What cost you most</h2>${lost.length ? `<div class="read"><dl class="stats">${lost.map(([id, n]) => `<div><dt>${chose(id)}<br>${island(id)}</dt><dd>${coins(n)}</dd></div>`).join('')}</dl></div><p>Visit those islands, then play again. The next ${YEARS} years will be different ones.</p>` : '<p>You walked past every expensive mistake. Play again and the years will be different ones.</p>'}</div>`;
  }
  async function finished() {
    if (!me || me.done.includes(LIFE.id)) return;
    try { await api('done', { lesson: LIFE.id }); } catch (err) { box.insertAdjacentHTML('beforeend', `<p class="error">Your flag was not saved. ${err.message}</p>`); }
  }

  box.addEventListener('input', (e) => {
    const key = e.target.closest('[data-key]').dataset.key, other = { fund: 'bonds', bonds: 'fund' }[key];
    plan[key] = Number(e.target.value);
    if (other) plan[other] = Math.min(plan[other], 100 - plan[key]);
    refresh();
  });
  panel.addEventListener('click', (e) => {
    const b = e.target;
    if ('choice' in b.dataset) {
      choice = Number(b.dataset.choice);
      box.querySelectorAll('[data-choice]').forEach((x, i) => x.setAttribute('aria-pressed', i === choice));
      $('.read', box).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); // the sliders come next
    }
    if ('live' in b.dataset) {
      if (choice === null) return $('[data-choice]', box).focus(); // the decision may be out of sight
      game.moves.push({ ...plan, choice });
    } else if ('new' in b.dataset && (s.year === YEARS || confirm('Start over? This life is wiped and a new one begins.'))) {
      game = newGame();
      luck = fate(game.seed);
    } else return;
    remember(LIFE.id, game);
    s = replay(luck, game.moves);
    draw(true);
    play(s.year === YEARS ? 'win' : 'day');
  });
  view = { id: LIFE.id, panel, retry() { if (s.year === YEARS) finished(); } };
  draw();
}

// Trading floor
const money = (cents, digits = 2) => num(cents / 100, digits);
const change = (now, then) => {
  const p = (now / then - 1) * 100;
  if (Math.abs(p) < 0.05) return '0.0%';
  const word = p >= 0 ? 'up' : 'down';
  return `<span class="${word}">${p >= 0 ? '▲' : '▼'} ${num(Math.abs(p), 1)}%</span>`;
};

function advice() {
  const held = me.stocks.filter((s) => s.qty), size = (s) => (s.qty * s.candles.at(-1)[3]) / me.worth;
  const heavy = held.find((s) => s.ticker !== 'TOWN' && size(s) > 0.5), mine = (me.worth / me.start - 1) * 100;
  if (!held.length && me.day === 0) return 'Pick a building and read what the company does. Buy a few shares, then press Next day and see what happens.';
  if (heavy) return `More than half of your money is in ${heavy.name}. One bad headline could hurt a lot. <a href="#/baskets">See why spreading out helps</a>`;
  if (me.fees > me.start / 100) return `You have paid ${money(me.fees, 0)} coins in fees. Every trade costs ${me.feeRate * 100}%, so trading less often helps.`;
  if (me.day >= 20) return `Since you started, the Town Fund went ${pct(me.fundGrowth * 100, 1)} and you went ${pct(mine, 1)}. Beating the fund is hard, even for professionals.`;
  return 'A headline moves the price the moment it appears. If you buy after reading it, the jump has already happened.';
}

function floor() {
  let ticker = 'MIRA', error = '', qty = 10, busy = false;
  main.innerHTML = '<section class="panel" aria-labelledby="title"><div class="scroll"></div><div class="foot"><button type="button" class="btn" data-days="5">Next week</button><button type="button" class="btn main" data-days="1">Next day</button></div></section>';
  const panel = main.firstElementChild, box = $('.scroll', panel);

  function draw() {
    if (!me) { box.innerHTML = `<h1 id="title" tabindex="-1">Trading floor</h1><p class="error">${error || 'Opening the market'}</p>`; return; }
    const s = me.stocks.find((x) => x.ticker === ticker), price = s.candles.at(-1)[3], profit = s.qty * price - s.cost;
    const most = Math.floor(me.cash / (price * (1 + me.feeRate)));
    const at = box.scrollTop, focused = document.activeElement?.dataset?.id;
    box.innerHTML = `<div><p class="depth">${FLOOR.depth} m deep</p><h1 id="title" tabindex="-1">Trading floor</h1></div>
      ${me.day ? '' : '<p>You have pretend money and a small made-up market. Time only moves when you press a button.</p>'}
      <div class="read"><dl class="stats">
        <div><dt>Day</dt><dd>${me.day}</dd></div>
        <div><dt>Cash</dt><dd>${money(me.cash)}</dd></div>
        <div><dt>Cash and shares</dt><dd>${money(me.worth)}</dd></div>
        <div><dt>Your result</dt><dd>${change(me.worth, me.start)}</dd></div>
        <div><dt>Town Fund, for comparison</dt><dd>${change(1 + me.fundGrowth, 1)}</dd></div></dl></div>
      <p class="hint">${advice()}</p>
      <div class="block"><h2>${s.name}</h2><p>${s.about}</p>
        <p>${s.qty ? `You own ${num(s.qty)}, worth ${money(s.qty * price)} coins. ${profit >= 0 ? 'Up' : 'Down'} ${money(Math.abs(profit))} since you bought.` : 'You do not own any yet.'}</p>
        <form class="trade"><label>How many<input data-id="qty" name="qty" type="number" inputmode="numeric" min="1" step="1" required value="${qty}"></label>
          <button class="btn main" data-id="buy" value="buy">Buy</button><button class="btn" data-id="sell" value="sell" ${s.qty ? '' : 'disabled'}>Sell</button>
          <p class="quiet cost"></p><p class="error" role="alert">${error}</p></form></div>
      <div class="block"><h2>Today’s prices</h2><ul class="shares">${me.stocks.map((x) => `<li><button type="button" data-id="${x.ticker}" data-ticker="${x.ticker}" aria-pressed="${x === s}">
        <span><b>${x.name}</b><small>${x.ticker}${x.qty ? `, you own ${num(x.qty)}` : ''}</small></span><span class="num">${money(x.candles.at(-1)[3])}</span><span class="num">${change(x.candles.at(-1)[3], x.candles.at(-2)[3])}</span></button></li>`).join('')}</ul></div>
      <div class="block"><h2>News</h2>${me.news.length ? `<ul class="news">${me.news.map((n) => `<li><span>${n.day === me.day ? 'Today' : `Day ${num(n.day)}`}</span>${n.text}</li>`).join('')}</ul>` : '<p>Nothing has happened in the last ten days.</p>'}</div>
      <button type="button" class="plain" data-id="reset">Start over with a new market</button>`;
    box.scrollTop = at;
    if (focused) $(`[data-id="${focused}"]`, box)?.focus({ preventScroll: true });
    const cost = () => {
      const n = Number($('[name=qty]', box).value), total = n * price;
      $('.cost', box).textContent = Number.isInteger(n) && n > 0
        ? `${num(n)} × ${money(price)} is ${money(total)} coins, plus a fee of ${money(Math.ceil(total * me.feeRate))}. You can afford ${num(most)}.` : 'Enter a whole number, 1 or more.';
    };
    cost();
    $('[name=qty]', box).addEventListener('input', (e) => { qty = e.target.value; error = $('[role=alert]', box).textContent = ''; cost(); });
    panel.querySelectorAll('[data-days]').forEach((b) => { b.disabled = me.lastDay; });
    world.set('floor', { stocks: me.stocks, ticker });
  }

  async function send(path, body) {
    if (busy) return;
    busy = true;
    error = '';
    try { await api(path, body); play(path === 'trade' ? 'cash' : 'day'); } catch (err) { error = err.message; play('wrong'); }
    busy = false;
    if (view?.panel === panel) draw();
  }

  panel.addEventListener('submit', (e) => {
    e.preventDefault();
    send('trade', { ticker, side: e.submitter?.value ?? 'buy', qty: Number(qty) });
  });
  panel.addEventListener('click', (e) => {
    const pickOne = e.target.closest('[data-ticker]')?.dataset.ticker, days = e.target.dataset.days;
    if (pickOne) { ticker = pickOne; error = ''; draw(); }
    if (days) send('advance', { days: Number(days) });
    if (e.target.dataset.id === 'reset' && confirm('Start over? Your shares and cash on the trading floor are wiped. Finished lessons stay.')) send('reset', {});
  });
  view = { id: 'floor', panel, put(key, value) { ticker = value; error = ''; draw(); }, retry(message) { error = message ?? ''; draw(); } };
  draw();
}

// Sign in
const GOOGLE_MARK = '<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>';
let asked = null; // the code we are waiting for: { pending, email, emailed }

function account() {
  let error = me?.notice ?? '', busy = false, gone = false, email = '', agree = false; // the form is drawn again after an error, so keep what was filled in
  if (me) me.notice = '';
  main.innerHTML = '<section class="panel fit" aria-labelledby="title"><div class="scroll"></div></section>';
  const panel = main.firstElementChild, box = $('.scroll', panel);

  function draw(focus) {
    const count = islands(), sofar = count ? `${count} finished ${count === 1 ? 'island' : 'islands'}` : 'your progress';
    const oops = `<p class="error" role="alert">${error}</p>${gone ? '<p role="status">Everything is deleted. You start fresh.</p>' : ''}`;
    if (me?.account) box.innerHTML = `<h1 id="title" tabindex="-1">Your account</h1>
      <p>You are signed in as <b class="email"></b>.</p>
      <p>${count ? `${count} of ${LESSONS.length} islands done. ` : ''}Your lessons, missed questions and trading floor are saved here. Sign in on another device to carry on.</p>${oops}
      <div class="row"><button type="button" class="btn" data-out>Sign out</button></div>
      <button type="button" class="plain" data-forget>Delete my account and progress</button>`;
    else if (asked) box.innerHTML = `<h1 id="title" tabindex="-1">Enter your code</h1>
      <p>${asked.emailed ? 'We sent six digits to' : 'Email sending is not set up, so the code is printed in the server window. It is for'} <b class="email"></b>. The code works for 10 minutes.</p>
      <form class="block" data-form="signin"><label class="block">Six-digit code<input class="search code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required></label>${oops}
        <div class="row"><button class="btn main">Sign in</button><button type="button" class="btn" data-back>Use another email</button></div></form>`;
    else box.innerHTML = `<h1 id="title" tabindex="-1">Keep your progress</h1>
      <p>Sign in to save ${sofar} and carry on from any device. No password needed, and you can keep learning without an account.</p>
      <form class="block" data-form="code" novalidate>
        <label class="check"><input type="checkbox" name="agree" required><span>I am 18 or older and I accept the <a href="#/terms">terms</a>.</span></label>
        <label class="block">Email<input class="search" name="email" type="email" autocomplete="email" required></label>${oops}
        <button class="btn main">Email me a code</button></form>
      <p class="or"><span>or</span></p>
      ${me?.google ? `<a class="btn google" href="/api/google?agree=yes">${GOOGLE_MARK}Continue with Google</a>` : `<button type="button" class="btn google" disabled>${GOOGLE_MARK}Continue with Google</button><p class="quiet">${me ? 'Google sign-in needs a client ID. The README shows how to add one.' : ''}</p>`}
      <p class="quiet">We store your email and your progress. <a href="#/privacy">See exactly what we keep</a>.</p>
      <button type="button" class="plain" data-forget>Delete my progress</button>`;
    const shown = $('.email', box);
    if (shown) shown.textContent = me.account?.email ?? asked.email; // typed by a visitor, so never put into HTML
    if ($('[name=agree]', box)) {
      $('[name=agree]', box).checked = agree;
      $('[name=email]', box).value = email;
    }
    if (focus) ($('input:not([type=checkbox])', box) ?? $('h1', box)).focus({ preventScroll: true });
    world.room(space());
  }
  async function send(path, body, then) {
    if (busy) return;
    busy = true;
    error = '';
    gone = false;
    try { const got = await api(path, body); then?.(got); } catch (err) { error = err.message; }
    busy = false;
    if (view?.panel === panel) draw(true);
  }
  const agreed = () => (agree = $('[name=agree]', box).reportValidity()); // the browser points at the box when it is not ticked
  panel.addEventListener('submit', (e) => {
    e.preventDefault();
    const typed = new FormData(e.target);
    if (e.target.dataset.form === 'code') {
      if (!agreed()) return;
      email = typed.get('email');
      send('code', { email, agree }, (got) => { asked = { pending: got.pending, email: got.email, emailed: got.emailed }; });
    } else send('signin', { pending: asked.pending, code: typed.get('code') }, () => { asked = null; });
  });
  panel.addEventListener('click', (e) => {
    if (e.target.closest('a.google') && !agreed()) e.preventDefault();
    if ('out' in e.target.dataset) send('signout', {});
    if ('forget' in e.target.dataset && confirm(`Delete ${me?.account ? 'your account and ' : ''}all your progress, on our server and in this browser? This cannot be undone.`)) send('forget', {}, () => {
      gone = true;
      you = { ...NOBODY };
      game = newGame();
      for (const key of ['you', LIFE.id]) try { localStorage.removeItem(key); } catch { /* nothing was stored */ }
      drawLabels();
    });
    if ('back' in e.target.dataset) { asked = null; error = ''; draw(true); }
  });
  view = { id: 'account', panel, retry(message) { error = message ?? me?.notice ?? ''; if (me) me.notice = ''; draw(); } };
  draw();
}

// Word list
function words() {
  main.innerHTML = `<section class="panel tall" aria-labelledby="title"><div class="scroll">
    <h1 id="title" tabindex="-1">Word list</h1>
    <label class="block">Find a word<input class="search" type="search" autocomplete="off"></label>
    <dl class="words"></dl><p class="none quiet" role="status"></p></div></section>`;
  const input = $('.search', main), keys = Object.keys(WORDS).sort((a, b) => a.localeCompare(b, 'en', { sensitivity: 'base' }));
  const draw = () => {
    const q = input.value.trim().toLowerCase(), hits = keys.filter((w) => `${w} ${WORDS[w]}`.toLowerCase().includes(q));
    hits.sort((a, b) => b.toLowerCase().includes(q) - a.toLowerCase().includes(q)); // matches in the word itself come first
    $('.words', main).innerHTML = hits.map((w) => `<div><dt>${w[0].toUpperCase() + w.slice(1)}</dt><dd>${WORDS[w]}</dd></div>`).join('');
    $('.none', main).textContent = hits.length ? '' : 'No word here matches that. Try a shorter one.';
  };
  input.addEventListener('input', draw);
  draw();
}

// Sounds for everything that can be pressed or dragged
const showSound = () => { $('#effects').checked = soundOn(); $('#music').checked = musicOn(); $('#sound').classList.toggle('silent', !soundOn() && !musicOn()); };
document.addEventListener('click', (e) => { if (e.target.closest?.('button, a, input[type=radio], input[type=checkbox]')) play('tap'); }, true);
document.addEventListener('input', ({ target: t }) => { if (t.type === 'range') play('tick', (t.value - t.min) / (t.max - t.min)); }, true);
$('#effects').addEventListener('change', (e) => { setSound(e.target.checked); showSound(); play('tap'); });
$('#music').addEventListener('change', (e) => { setMusic(e.target.checked); showSound(); });
showSound();

// Definitions pop up next to the word
document.addEventListener('click', (e) => {
  const term = e.target.closest('.term');
  if (!term) return;
  const word = term.dataset.word, box = term.getBoundingClientRect();
  wordBox.innerHTML = `<strong>${word[0].toUpperCase() + word.slice(1)}</strong>${WORDS[word]}`;
  wordBox.showPopover({ source: term });
  const below = box.bottom + 8 + wordBox.offsetHeight < innerHeight;
  wordBox.style.left = `${Math.max(12, Math.min(box.left, innerWidth - wordBox.offsetWidth - 12))}px`;
  wordBox.style.top = `${below ? box.bottom + 8 : box.top - 8 - wordBox.offsetHeight}px`;
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !wordBox.matches(':popover-open') && location.hash.length > 2) location.hash = location.hash.endsWith('/deep') ? location.hash.slice(0, -5) : '#/';
});

function route(first) {
  const [id, sub] = location.hash.replace(/^#\/?/, '').split('/'), l = LESSONS.find((x) => x.id === id), under = Boolean(l && sub === 'deep');
  view = null;
  tip.hidden = true;
  if (wordBox.matches(':popover-open')) wordBox.hidePopover();
  const [screen, name] = { floor: [floor, 'Trading floor'], [LIFE.id]: [life, LIFE.title], review: [review, 'Review'], words: [words, 'Word list'], account: [account, 'Your account'], you: [own, 'Your own numbers'], privacy: [page('privacy'), 'Privacy'], terms: [page('terms'), 'Terms'], credits: [page('credits'), 'Credits and sources'] }[id] ?? [];
  const map = !l && !screen, at = PLACES.some((p) => p.id === id) ? id : null;
  document.body.classList.toggle('map', map);
  setUnder(under);
  world.goTo(at, { left: 0, top: 0, bottom: 0 }, false, under); // signs belong to the open island, so open it before filling it
  if (under) dive(l); else if (l) lesson(l); else (screen ?? home)();
  world.goTo(at, space(), first === true, under);
  document.title = `${l?.title ?? name ?? 'Learn money from zero'} | Wade`;
  document.querySelectorAll('.bar nav a').forEach((a) => a.toggleAttribute('aria-current', a.hash === (map ? '#/' : location.hash)));
  if (first !== true) $('h1', main)?.focus({ preventScroll: true });
}
addEventListener('hashchange', route);
addEventListener('resize', () => world.room(space()));
route(true);

const again = () => new Promise((ok) => setTimeout(ok, 1000)).then(() => api('me')); // one lost request would leave the visitor without sign-in and trading
api('me').catch(again).then(() => { if (view?.retry) view.retry(); else if (document.body.classList.contains('map')) { home(); world.room(space()); } },
  (err) => view?.retry?.(err.message));
