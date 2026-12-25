import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

const dir = new URL('../public/js/', import.meta.url), read = (f) => readFileSync(new URL(f, dir), 'utf8');

test('every sound that is used exists and plays, and late ones are skipped', async () => {
  let started = 0, clock = 0, stuck = 0;
  const node = new Proxy(function () {}, { get: (_, key) => (key === 'start' ? () => { started++; } : key === Symbol.toPrimitive ? () => 1 : node), set: () => true, apply: () => node }); // stands in for any audio part
  const parent = {}, page = vm.createContext({ parent, Date, Math, performance, document: { addEventListener() {} }, AudioContext: class { sampleRate = 8; async resume() {} getOutputTimestamp() { return { performanceTime: performance.now() - stuck }; } destination = node; get currentTime() { return clock; } createConstantSource() { return node; } createOscillator() { return node; } createGain() { return node; } createBiquadFilter() { return node; } createBufferSource() { return node; } createBuffer() { return { getChannelData: () => [] }; } } });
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
});

test('the off switch silences sounds and is remembered', async () => {
  const sent = [], stored = {};
  globalThis.document = { createElement: () => ({ setAttribute() {}, contentWindow: { postMessage: (m) => sent.push(m[0]) } }), body: { append() {} } };
  globalThis.fetch = async () => ({ text: async () => '' });
  Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k) => stored[k] ?? null, setItem: (k, v) => { stored[k] = v; } }, configurable: true });
  const { play, setSound } = await import('../public/js/sound.js');
  play('tap'); setSound(false); play('tap');
  assert.deepEqual([sent, stored.sound], [['tap'], 'off']);
});
