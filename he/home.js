// The homepage: the four doors, what this browser can do, and the way back from a game. The form is in feedback.js.
import { createForm, DOORS } from './feedback.js';
import { FORM_ENDPOINT } from './settings.js';

const PLAYED = 'aimindcraft-he-played'; // door → { minutes }: the games played in this browser
const LAST = 'aimindcraft-he-last';     // { id, at }: set by the block that the build puts first in each game (build.mjs)

// storage can be switched off: then nothing is remembered, and everything else still works
const read = (store, key) => { try { return JSON.parse(window[store].getItem(key)); } catch { return null; } };
const write = (store, key, value) => { try { window[store].setItem(key, JSON.stringify(value)); } catch { /* switched off */ } };
const forget = (store, key) => { try { window[store].removeItem(key); } catch { /* switched off */ } };

const doors = [...document.querySelectorAll('a.door')];
const played = () => { const all = read('localStorage', PLAYED); return all && typeof all === 'object' ? all : {}; };
function record(id, minutes = 0) {
  const all = played();
  all[id] = { minutes: (all[id]?.minutes ?? 0) + minutes };
  write('localStorage', PLAYED, all);
}
function marks() {
  const all = played();
  for (const door of doors) door.querySelector('.done').hidden = !all[door.dataset.door];
}

const form = createForm({
  endpoint: FORM_ENDPOINT,
  minutes: () => Object.fromEntries(Object.entries(played()).map(([id, game]) => [id, game.minutes])),
});

// back from a game: say which and for how long, tick it, and open at the form
function back() {
  const last = read('sessionStorage', LAST);
  if (!last || !DOORS[last.id]) return;
  forget('sessionStorage', LAST);
  const took = Math.round((Date.now() - last.at) / 60000);
  const minutes = took >= 0 && took <= 120 ? took : null; // a tab that was left open says nothing about the game
  record(last.id, minutes ?? 0);
  marks();
  form.returned(last.id, minutes);
  document.getElementById('feedback').scrollIntoView();
}

for (const door of doors) door.addEventListener('click', () => record(door.dataset.door));
document.getElementById('pick').addEventListener('click', () => {
  const all = played(), fresh = doors.filter(d => !all[d.dataset.door]), from = fresh.length ? fresh : doors;
  from[Math.floor(Math.random() * from.length)].click();
});

// ---- notices: only when they apply ----
const say = id => { document.getElementById(id).hidden = false; };
if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) say('touch-only');
// the games need WebGL 2, and words that are loaded as JSON modules
async function canPlay() {
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return false;
  gl.getExtension('WEBGL_lose_context')?.loseContext(); // only asked, not used
  const probe = 'import x from "data:application/json,1" with { type: "json" };';
  try { await import(`data:text/javascript,${encodeURIComponent(probe)}`); return true; } catch { return false; }
}
canPlay().then(yes => { if (!yes) say('too-old'); });

// also when the page comes back out of the browser's memory, after its Back button
history.scrollRestoration = 'manual';
addEventListener('pageshow', () => {
  marks();
  back();
  window.__home = { ready: true }; // for check.mjs
});
