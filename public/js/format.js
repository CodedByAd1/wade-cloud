// Number formats and control descriptions. Nothing here needs a browser.
// Anything that rounds to zero is shown as plain 0, never −0
export const num = (n, digits = 0) => (Math.abs(n) < 0.5 / 10 ** digits ? 0 : n).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }).replace('-', '−');
export const coins = (n, digits = 0) => `${num(n, digits)} ${Math.abs(n) === 1 ? 'coin' : 'coins'}`;
export const pct = (n, digits = 0) => `${n > 0 ? '+' : ''}${num(n, digits)}%`;
export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** The same list in a random order. */
export const shuffle = (list) => list.map((item) => [Math.random(), item]).sort((a, b) => a[0] - b[0]).map(([, item]) => item);

export const range = (key, label, min, max, value, step = 1, unit = '') => ({ type: 'range', key, label, min, max, value, step, unit });
export const pick = (key, label, options, value) => ({ type: 'pick', key, label, options, value });
export const check = (key, label, value) => ({ type: 'check', key, label, value });
export const act = (key, label, main) => ({ type: 'act', key, label, main });
