// The crossing as seen (design\architecture.md, section 7). Far out the Window becomes what it is close up: Moti's phone,
// leaning on his lamp, the question on its glass the wrong way round. Played (course.js: voyage.on), played.js draws the
// boat you sail; else, as in M1, the boat sails by itself to the glass and the camera goes with it (course.js says
// where), looks back once at all of the island, and behind its back the Window becomes the phone. HOME's file.
//   createSeaView(stage, kit, { calm, harbour }) → { name(called), update(state, dt) }
// It sails in the chapter 'sea' while nothing is over it: not the title, not the question of your name, not the menu and
// not a card. With the card of the glass open (a saved game), it is there at once. stage.aim is wrapped for the way: the camera of main.js still runs,
// and the shot lies over it.
import { SAIL, SWAP, shotAt, voyage } from './course.js';
import { createPlayed } from './played.js';
import { LOOK } from '../world/here.js';
import { SAY, sign, write } from '../view/text.js';

const CLOCK = '23:58';                      // the clock of the phone on Tuesday night
const PIC = 'assets/window/typing.jpg', ELSE = 'assets/window/desk.jpg'; // Moti, typing
const HIDE = ['window', 'window-sash', 'window-upper', 'window-light', 'window-lower']; // view/sky.js: the Window from afar
const LEAN = -.06;                          // radians: it leans back on the lamp
const BODY = { w: 144, h: 282, y: 129, r: 20, z: 8 }; // the phone: wide, high, its middle, its corners, half its depth
const W = 768, H = 1548, ROUND = 62;        // the canvas of the screen (124 x 250 m) and the corners of the screen, px
const BRIGHT = 'own+=body*.55; dist*=.16;'; // far off, and still clear (as view/sky.js has its frame)

// the outline of a rounded rectangle, w x h, round (0, 0): [x, z] in the order of kit's round()
function rounded(w, h, r, n = 6) {
  const out = [];
  for (const [cx, cz, from] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) {
    for (let i = 0; i <= n; i++) {
      const a = (from + i / n) * Math.PI / 2;
      out.push([cx * (w / 2 - r) + Math.cos(a) * r, cz * (h / 2 - r) + Math.sin(a) * r]);
    }
  }
  return out;
}

// the phone and its lamp, round a node at the foot of the Window: x and y as the world has them, z from the glass
function build(stage, kit, sheet) {
  const B = globalThis.BABYLON, { x, y, z, w, h } = LOOK.window;
  const node = new B.TransformNode('glass set', stage.scene);
  node.position.set(x, y, z);
  node.rotation.x = LEAN;
  const front = BODY.z, eye = BODY.y + BODY.h / 2 - 9;

  const p = kit.build();
  p.push([0, BODY.y, 0], [Math.PI / 2, 0, 0]); // the sheet lies flat: stood up, its thickness runs toward you
  p.paint('#111A2B', '#A8C8FF', { power: 1.4, glow: .03 }).sheet(rounded(BODY.w, BODY.h, BODY.r), -front, front, { bevel: 2.4 });
  p.pop();
  const rim = rounded(w + 3, h + 3, 9).map(([a, b]) => [a, h / 2 + b, front + .4]); // a line of light round the glass
  p.paint('#BFE0FF', '#FFFFFF', { glow: 1.1, power: 0 }).tube([...rim, rim[0]], .5, 5);
  p.push([0, eye, front], [Math.PI / 2, 0, 0]); // its eye at the top, and where it speaks
  p.paint('#05070D', '#6FA8FF', { power: 2 }).round(0, 0, 3.2, 0, .9, 20);
  p.paint('#05070D', '#6FA8FF', { power: 1 }).box(15, .4, 0, 17, .8, 1.8, { bevel: .2 });
  p.pop();
  const body = p.done('glass phone', { parent: node, cast: false, more: BRIGHT });

  // the lamp it leans on: a red shade over its far shoulder, and the foot going down into the sea
  const l = kit.build();
  l.paint('#B8402C', '#FFB27A', { glow: .12, power: 1.2 }).tube([[98, 284, -44], [86, 246, -34]], [13, 40], 24);
  l.paint('#FFD9A0', '#FFFFFF', { glow: 1.2, power: 0 }).tube([[86, 246, -34], [85.6, 244.6, -33.6]], [40, 39], 24);
  l.paint('#2A1A18', '#FF8A5A', { power: 1 }).tube([[100, 290, -48], [132, 240, -62], [126, 90, -66], [118, -8, -60]], 4.5, 8);
  const lamp = l.done('glass lamp', { parent: node, cast: false, more: BRIGHT });
  const glow = kit.lights('glass lamp glow', [[86, 244, -30, 6, 1, .72, .42, 1], [0, eye, front + 1.4, .5, .45, .7, 1, .6]], { parent: node });

  const a = w / 2, f = front + .6;
  const screen = kit.picture('glass screen', [{ p: [[-a, 0, f], [a, 0, f], [a, h, f], [-a, h, f]], n: [0, 0, 1] }], sheet.texture, { level: 1.1, parent: node });
  return [body, lamp, glow.mesh, screen];
}

// what stands on its screen: the man, the clock, and the question, seen from behind. Returns named(called)
function painter(sheet) {
  let picture = null, who = '';
  const paint = () => sheet.draw(g => {
    g.beginPath();
    g.roundRect(0, 0, W, H, ROUND);
    g.clip();
    const room = g.createLinearGradient(0, 0, 0, H);
    room.addColorStop(0, '#6E5C48');
    room.addColorStop(1, '#2A2420');
    g.fillStyle = room;
    g.fillRect(0, 0, W, H);
    if (picture) g.drawImage(picture, 0, 0, W, H);
    const shade = g.createLinearGradient(0, 0, 0, 280);
    shade.addColorStop(0, 'rgba(8,12,24,.62)');
    shade.addColorStop(1, 'rgba(8,12,24,0)');
    g.fillStyle = shade;
    g.fillRect(0, 0, W, 280);
    // the status line, with the hour and the battery, and the clock under it
    write(g, CLOCK, 56, 66, { size: 40 });
    g.strokeStyle = g.fillStyle = '#FFFFFF';
    g.lineWidth = 4;
    g.strokeRect(W - 132, 36, 68, 32);
    g.fillRect(W - 64, 45, 8, 14);
    g.fillRect(W - 126, 42, 38, 20);
    write(g, CLOCK, W / 2, 236, { size: 150, weight: 300, align: 'center' });
    // the question, as it stands for the man who must answer it: from out here it is the wrong way round
    if (!SAY.onto) return;
    g.save();
    g.translate(W, 0);
    g.scale(-1, 1);
    g.beginPath();
    g.roundRect(44, 292, W - 88, 372, 36);
    g.fillStyle = 'rgba(244,248,255,.93)';
    g.fill();
    SAY.onto.forEach((line, i) => write(g, line.replace('{name}', who), W / 2, 386 + i * 82, { size: 74, weight: 700, colour: '#14213A', align: 'center', most: W - 150 }));
    for (const [at, colour] of [[96, '#AEB9CC'], [W / 2 + 24, '#2F7BFF']]) { // and its two answers, too small to read
      g.beginPath();
      g.roundRect(at, 580, W / 2 - 120, 58, 29);
      g.fillStyle = colour;
      g.fill();
    }
    g.restore();
  });
  const image = new Image();
  image.onload = () => { picture = image; paint(); };
  image.onerror = () => { if (!image.src.endsWith(ELSE)) image.src = ELSE; };
  image.src = PIC;
  paint();
  return called => { who = called; paint(); };
}

// the keys of the boat, held in voyage.keys: main.js hands none to the feet of somebody who stands in one
const HELM = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'lean', KeyW: 'lean', ArrowDown: 'letGo', KeyS: 'letGo', Space: 'letGo' };
function helm() {
  const down = new Set();
  const tell = () => { for (const key in voyage.keys) voyage.keys[key] = [...down].some(code => HELM[code] === key); };
  addEventListener('keydown', e => {
    if (!HELM[e.code] || e.ctrlKey || e.metaKey || e.altKey || e.target?.type === 'text') return;
    down.add(e.code);
    tell();
  });
  addEventListener('keyup', e => { if (down.delete(e.code)) tell(); });
  addEventListener('blur', () => { down.clear(); tell(); });
}

export function createSeaView(stage, kit, { calm = false, harbour } = {}) {
  const sheet = sign(stage, W, H), named = painter(sheet);
  const phone = build(stage, kit, sheet);
  for (const mesh of phone) mesh.setEnabled(false); // each by itself: stage.warm() still compiles their shaders

  let t = null, shot = null, swapped = false;
  const aim = stage.aim;
  stage.aim = next => {
    if (!shot) return aim(next);
    const seen = { ...next };
    for (const key of ['x', 'y', 'z', 'tx', 'ty', 'tz', 'fov']) seen[key] = next[key] + (shot[key] - next[key]) * shot.k;
    return aim(seen);
  };
  const swap = () => {
    swapped = true;
    for (const name of HIDE) stage.scene.getMeshByName(name)?.setEnabled(false);
    for (const mesh of phone) mesh.setEnabled(true);
  };
  let played = null; // the crossing sailed by you: made only in its chapter, before the shaders are compiled
  if (globalThis.__game?.begin?.chapter === 'sea') {
    helm();
    try {
      played = createPlayed(stage, kit, { calm, harbour, swap: () => { if (!swapped) swap(); } });
    } catch (e) {
      console.error(`sea/played.js: ${e?.stack ?? e}`);
    }
  }
  const covered = () => {
    const game = document.getElementById('game');
    return Boolean(document.querySelector('.start.night:not(.leaving)')) || game?.classList.contains('asking') || game?.classList.contains('sheeted') ||
      Boolean(globalThis.__game?.play?.card?.()); // the first card is read at the jetty, not on the way
  };

  return {
    name(called) { named(called); },
    update(state, dt) {
      if (globalThis.__game?.begin?.chapter !== 'sea') return;
      if (voyage.on && played) {
        try {
          shot = played.update(dt);
        } catch (e) { // said once; then the boat sails by itself
          console.error(`sea/played.js update: ${e?.stack ?? e}`);
          played = null;
        }
        return;
      }
      if (stage.now.card === 'glass' || stage.now.card === 'glassHack') t = SAIL;
      else if (dt > 0 && !covered()) t = t === null ? 0 : t + dt;
      if (t === null) return;
      harbour.voyage(t);
      shot = shotAt(t, { calm, aspect: stage.engine.getAspectRatio(stage.camera) });
      if (!swapped && t >= SWAP) swap();
    },
  };
}
