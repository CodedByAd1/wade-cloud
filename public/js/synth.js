// Makes the sound effects, the sea and the music, from tones and filtered noise. Runs in its own hidden frame, see sound.js.
let ctx, out, hiss;
const last = {};

function voice(source, { at = 0, len, vol, rise, hold = 0, into = out }) {
  const t = ctx.currentTime + at, amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(vol, t + rise);
  amp.gain.setValueAtTime(vol, t + rise + hold);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + len);
  source.connect(amp).connect(into);
  return t;
}
function tone(from, { to = from, type = 'sine', len = 0.12, ...rest }) {
  const osc = ctx.createOscillator(), t = voice(osc, { len, rise: 0.004, ...rest });
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + len);
  osc.start(t); osc.stop(t + len);
}
function wind(from, to, { q = 0.8, len, ...rest }) {
  const src = ctx.createBufferSource(), band = ctx.createBiquadFilter();
  src.buffer = hiss; src.loop = true;
  src.connect(band);
  const t = voice(band, { len, rise: len * 0.3, ...rest });
  band.type = 'bandpass'; band.Q.value = q;
  band.frequency.setValueAtTime(from, t);
  band.frequency.exponentialRampToValueAtTime(to, t + len);
  src.start(t, Math.random() * hiss.duration); src.stop(t + len);
}
const bell = (freq, at, vol = 0.12, len = 0.5) => { tone(freq, { at, vol, len }); tone(freq * 2.76, { at, vol: vol * 0.25, len: len * 0.4 }); };
const clink = (at = 0, vol = 0.05) => { const f = 2500 + Math.random() * 900; tone(f, { at, vol, len: 0.09 }); tone(f * 1.52, { at, vol: vol * 0.6, len: 0.06 }); };
const bubbles = (at, vol = 0.09, into = out) => { for (let i = 0; i < 7; i++) { const f = 260 + Math.random() * 420; tone(f, { to: f * 1.9, at: at + i * 0.09 + Math.random() * 0.05, len: 0.09, vol, into }); } };

const SOUNDS = {
  // Buttons
  tap() { tone(720, { to: 420, type: 'triangle', len: 0.09, vol: 0.45 }); },
  tick(place) { tone(420 + place * 540, { type: 'triangle', len: 0.05, vol: 0.2 }); }, // higher as a slider goes up
  right() { bell(659, 0); bell(988, 0.09); },
  wrong() { tone(247, { to: 220, type: 'triangle', len: 0.16, vol: 0.2 }); tone(196, { to: 165, type: 'triangle', at: 0.13, len: 0.24, vol: 0.2 }); },
  win() { [523, 659, 784, 1047].forEach((f, i) => bell(f, 0.16 + i * 0.1, 0.12, 0.7)); },
  cash() { clink(0, 0.16); clink(0.07, 0.16); clink(0.15, 0.16); bell(1319, 0.2, 0.06); },
  day() { bell(784, 0, 0.09); bell(1175, 0.12, 0.07, 0.7); },
  // Things that move
  move() { wind(500, 1100, { len: 0.25, vol: 0.2 }); },
  coin() { clink(0, 0.12); },
  sail() { wind(260, 900, { len: 1.1, vol: 0.4 }); },
  dive() { wind(2600, 260, { len: 0.8, vol: 0.4 }); tone(150, { to: 55, len: 0.35, vol: 0.3 }); bubbles(0.35); },
  rise() { bubbles(0); wind(300, 2600, { at: 0.35, len: 0.7, vol: 0.3 }); },
  shut() { tone(170, { to: 90, type: 'triangle', len: 0.09, vol: 0.35 }); tone(150, { to: 80, type: 'triangle', at: 0.12, len: 0.11, vol: 0.35 }); },
  chest() { wind(260, 720, { q: 9, len: 0.4, vol: 0.5 }); tone(120, { to: 60, at: 0.32, len: 0.16, vol: 0.35 }); [1047, 1319, 1568, 2093].forEach((f, i) => bell(f, 0.36 + i * 0.07, 0.07, 0.6)); },
};

// The sea and the music are made up as they go, eight seconds at a time, so they never repeat.
// The chords, the notes and the sound effects share one key, so whatever comes together fits.
const BAR = 8, CHORDS = [[48, 55, 64, 71], [45, 52, 60, 67], [41, 48, 57, 64], [43, 50, 59, 62]], NOTES = [67, 69, 72, 74, 76, 79, 81, 84];
const hz = (key) => 440 * 2 ** ((key - 69) / 12);
let bed, water, plucked, timer, wanted = 'off', due = 0, bars = 0, step = 3;

function build() {
  const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), calm = ctx.createGain(), echo = ctx.createDelay(), back = ctx.createGain();
  bed = ctx.createGain(); water = ctx.createBiquadFilter(); plucked = ctx.createGain();
  bed.gain.value = 0;
  water.connect(bed).connect(out); // a low-pass filter, which closes under water
  echo.delayTime.value = 0.75; back.gain.value = 0.35;
  plucked.connect(water); plucked.connect(echo).connect(back).connect(echo); back.connect(water);
  src.buffer = hiss; src.loop = true; low.frequency.value = 320; calm.gain.value = 0.08; // the sea between two waves
  src.connect(low).connect(calm).connect(water);
  src.start();
}
function compose(at) {
  for (const key of CHORDS[bars++ % CHORDS.length]) for (const [drift, vol] of [[1, 0.02], [1.0012, 0.007]]) tone(hz(key) * drift, { type: 'triangle', at, rise: 3.5, hold: 4.5, len: 14, vol, into: water });
  for (let beat = 0; beat < BAR; beat++) {
    if (Math.random() > 0.42) continue;
    step = Math.min(NOTES.length - 1, Math.max(0, step + Math.round(Math.random() * 4 - 2)));
    const note = { at: at + beat + Math.random() * 0.04, rise: 0.012, into: plucked };
    tone(hz(NOTES[step]), { ...note, len: 2.4, vol: 0.045 }); tone(hz(NOTES[step]) * 2, { ...note, len: 0.9, vol: 0.01 });
  }
  const wave = at + Math.random() * 2.5;
  wind(160, 520, { at: wave, len: 6.5, vol: 0.28, into: water }); wind(700, 1900, { at: wave + 1.3, len: 4.6, q: 0.5, vol: 0.1, into: water });
  if (wanted === 'under') bubbles(at + Math.random() * 6, 0.02, bed);
  else if (Math.random() < 0.3) for (let i = 0, from = at + Math.random() * 6, f = 2700 + Math.random() * 900; i < 3; i++) tone(f, { to: f * 1.25, at: from + i * 0.17, rise: 0.02, len: 0.12, vol: 0.009, into: plucked }); // a bird far away
}
function bar() {
  const wait = due - ctx.currentTime;
  if (wait < 1) { compose(Math.max(0.1, wait)); due = ctx.currentTime + Math.max(0.1, wait) + BAR; }
  timer = setTimeout(bar, (due - ctx.currentTime - 0.5) * 1000);
}
/** What to hear around the visitor: 'above' or 'under' the water, or 'off'. Also off while the page is out of sight. */
async function around(place) {
  wanted = place;
  if (place === 'off' && !bed) return;
  if (!ctx) open();
  await ctx.resume();
  if (!bed) build();
  const quiet = wanted === 'off' || document.hidden;
  bed.gain.setTargetAtTime(quiet ? 0 : 1, ctx.currentTime, quiet ? 0.2 : 1.2);
  water.frequency.setTargetAtTime(wanted === 'under' ? 420 : 9000, ctx.currentTime, 0.3);
  if (quiet) { clearTimeout(timer); timer = 0; } else if (!timer) bar();
}

function open() {
  ctx = new AudioContext(); // stays open, because opening the speakers for every sound makes each one late
  out = ctx.destination;
  hiss = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate); // long enough that nobody hears it start again
  const data = hiss.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  // Browsers also let the speakers go after a long silence, so hold them with a signal far too quiet to hear
  const hold = ctx.createConstantSource();
  hold.offset.value = 0.00001;
  hold.connect(out);
  hold.start();
}
// Speakers in use can stop a computer from going to sleep, so let go of them once the page has been out of sight for a minute
let away;
document.addEventListener('visibilitychange', () => {
  clearTimeout(away);
  if (document.hidden) away = setTimeout(() => ctx?.suspend(), 60000);
  else ctx?.resume();
  around(wanted);
});

onmessage = async ({ source, data: [name, place, sent] }) => {
  if (source !== parent) return;
  if (name === 'around') return around(place);
  if (!ctx) open();
  await ctx.resume();
  // Better no sound than a late one. While the speakers are still opening the clock stands still, and a sound
  // started now would wait for them.
  if (Date.now() - sent > 250 || performance.now() - ctx.getOutputTimestamp().performanceTime > 250) return;
  if (ctx.currentTime - (last[name] ?? -1) < 0.05) return;
  last[name] = ctx.currentTime;
  SOUNDS[name](place);
};
