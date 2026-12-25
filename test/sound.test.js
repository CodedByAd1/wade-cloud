import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

const dir = new URL('../public/js/', import.meta.url), read = (f) => readFileSync(new URL(f, dir), 'utf8');

test('every sound that is used exists and plays, and late ones are skipped', async () => {
  let started = 0, clock = 0, stuck = 0, later = null, away;
  const node = new Proxy(function () {}, { get: (_, key) => (key === 'start' ? () => { started++; } : key === Symbol.toPrimitive ? () => 1 : node), set: () => true, apply: () => node }); // stands in for any audio part
  const parent = {}, document = { hidden: false, addEventListener: (_, f) => { away = f; } }, setTimeout = (f) => (later = f, 1), clearTimeout = (id) => { if (id) later = null; };
  const page = vm.createContext({ parent, Date, Math, performance, document, setTimeout, clearTimeout, AudioContext: class { sampleRate = 8; async resume() {} getOutputTimestamp() { return { performanceTime: performance.now() - stuck }; } destination = node; get currentTime() { return clock; } createConstantSource() { return node; } createOscillator() { return node; } createGain() { return node; } createDelay() { return node; } createBiquadFilter() { return node; } createBufferSource() { return node; } createBuffer() { return { getChannelData: () => [] }; } } });
  vm.runInContext(read('synth.js'), page);
  const hear = async (name, sent = Date.now(), source = parent) => { clock++; started = 0; await page.onmessage({ source, data: [name, 0.5, sent] }); return started; };
  const used = new Set(readdirSync(dir).flatMap((f) => [...read(f).matchAll(/\bplay\(([^;]*?)\)/g)].flatMap((m) => [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1]))));
  used.delete('trade'); // a page address in the same line, not a sound
  assert.deepEqual([...used].sort(), [...vm.runInContext('Object.keys(SOUNDS)', page)].sort());
  await hear('tap'); // opens the speakers, which starts a part of its own
  for (const name of used) assert.ok(await hear(name), name);
  assert.equal(await hear('tap', Date.now() - 1000), 0);
  assert.equal(await hear('tap', Date.now(), {}), 0);
  stuck = 1000; // the speakers are still opening
  assert.equal(await hear('tap'), 0);

  // The sea and the music
  const around = async (place) => { started = 0; await page.onmessage({ source: parent, data: ['around', place, 0] }); return started; };
  assert.equal(await around('off'), 0);
  assert.ok(await around('above') > 8); // a chord, a wave and the sea
  assert.equal(await around('under'), 0); // goes on, and does not start a second time
  started = 0; clock += 8; later();
  assert.ok(started > 8, 'the next eight seconds');
  document.hidden = true; await away(); await null; await null;
  assert.equal(later, null, 'silent while the page is out of sight');
  document.hidden = false; clock += 8; started = 0; await away(); await null; await null;
  assert.ok(later && started > 8, 'and back again');
  await around('off');
  assert.equal(later, null);
});

test('the off switch silences sounds and is remembered', async () => {
  const sent = [], stored = {}, first = {};
  globalThis.document = { addEventListener: (type, f) => { first[type] = f; }, createElement: () => ({ setAttribute() {}, contentWindow: { postMessage: (m) => sent.push(m[0] === 'around' ? m[1] : m[0]) } }), body: { append() {} } };
  globalThis.fetch = async () => ({ text: async () => '' });
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k) => stored[k] ?? null, setItem: (k, v) => { stored[k] = v; } }, configurable: true });
  const { play, setMusic, setSound, setUnder } = await import('../public/js/sound.js');
  play('tap'); setSound(false); play('tap');
  assert.deepEqual([sent, stored], [['tap'], { sound: 'off', music: 'on' }]);
  sent.length = 0;
  first.click(); setUnder(true); setUnder(true); setMusic(false); setUnder(false);
  assert.deepEqual([sent, stored.music], [['above', 'under', 'off', 'off'], 'off']);
});
