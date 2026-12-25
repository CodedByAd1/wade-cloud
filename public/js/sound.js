// Plays the sound effects, the sea and the music in synth.js. They run in a sandboxed frame because browsers give it a process of its own:
// on a computer that is slow to open its speakers, starting sound would otherwise freeze the whole page for seconds.
const frame = Object.assign(document.createElement('iframe'), { hidden: true, allow: 'autoplay' });
frame.setAttribute('sandbox', 'allow-scripts');
frame.setAttribute('aria-hidden', 'true');
// The code goes in as text, because browsers can refuse to load files into such a frame
fetch('/js/synth.js').then((res) => res.text()).then((code) => { frame.srcdoc = `<script>${code}</script>`; document.body.append(frame); })
  .catch((err) => console.warn('The sounds did not load.', err));

let on = true, music = true, under = false;
// Someone who turned the sound off before there was music does not want music either
try { on = localStorage.getItem('sound') !== 'off'; music = (localStorage.getItem('music') ?? localStorage.getItem('sound')) !== 'off'; } catch { /* storage is blocked, so the choice lasts until the page closes */ }

// Browsers only allow sound once the visitor has clicked or pressed something
const send = (name, place) => { if (navigator.userActivation?.hasBeenActive ?? true) frame.contentWindow?.postMessage([name, place, Date.now()], '*'); };
export const play = (name, place) => { if (on) send(name, place); };

const around = () => send('around', !music ? 'off' : under ? 'under' : 'above');
frame.onload = around; // for a visitor who clicked before the sounds had loaded
for (const type of ['click', 'keydown']) document.addEventListener(type, around, { once: true });
export function setUnder(next) {
  if (next === under) return;
  under = next;
  around();
}

function remember() {
  try { localStorage.setItem('sound', on ? 'on' : 'off'); localStorage.setItem('music', music ? 'on' : 'off'); } catch { /* see above */ }
}
export const soundOn = () => on;
export function setSound(next) {
  on = next;
  remember();
}
export const musicOn = () => music;
export function setMusic(next) {
  music = next;
  around();
  remember();
}
