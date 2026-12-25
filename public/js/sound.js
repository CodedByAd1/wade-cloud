// Plays the sound effects in synth.js. They run in a sandboxed frame because browsers give it a process of its own:
// on a computer that is slow to open its speakers, starting sound would otherwise freeze the whole page for seconds.
const frame = Object.assign(document.createElement('iframe'), { hidden: true, allow: 'autoplay' });
frame.setAttribute('sandbox', 'allow-scripts');
frame.setAttribute('aria-hidden', 'true');
// The code goes in as text, because browsers can refuse to load files into such a frame
fetch('/js/synth.js').then((res) => res.text()).then((code) => { frame.srcdoc = `<script>${code}</script>`; document.body.append(frame); })
  .catch((err) => console.warn('The sound effects did not load.', err));

let on = true;
try { on = localStorage.getItem('sound') !== 'off'; } catch { /* storage is blocked, so the choice lasts until the page closes */ }

export function play(name, place) {
  // Browsers only allow sound once the visitor has clicked or pressed something
  if (on && (navigator.userActivation?.hasBeenActive ?? true)) frame.contentWindow?.postMessage([name, place, Date.now()], '*');
}
export const soundOn = () => on;
export function setSound(next) {
  on = next;
  try { localStorage.setItem('sound', on ? 'on' : 'off'); } catch { /* see above */ }
}
