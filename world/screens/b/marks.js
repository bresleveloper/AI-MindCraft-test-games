// What the big island's two maps draw alike (parts/map.js, the round one; parts/island.js, [Tab]): a quest, a guest and
// what a friend's gift shows. at(x, z) → [X, Y] on the canvas, s: px a metre, k: the size of the marks (1 at 1080p).
import { COLOURS } from './kit.js';

const TAU = Math.PI * 2;

// a quest: a white diamond; done: a mint tick
export function drawQuest(g, [X, Y], r, done) {
  g.beginPath();
  if (done) { g.moveTo(X - r, Y); g.lineTo(X - r / 3, Y + r * 0.7); g.lineTo(X + r, Y - r * 0.7); } else { g.moveTo(X, Y - r); g.lineTo(X + r, Y); g.lineTo(X, Y + r); g.lineTo(X - r, Y); g.closePath(); }
  g.lineWidth = 5;
  g.strokeStyle = COLOURS.night;
  g.stroke();
  g.lineWidth = 2.5;
  g.strokeStyle = done ? COLOURS.mint : COLOURS.white;
  g.stroke();
}

// a guest: a little face; one still to find is dark, in a dashed ring
export function drawGuest(g, [X, Y], r, found) {
  g.beginPath();
  g.arc(X, Y, r, 0, TAU);
  g.fillStyle = found ? COLOURS.white : COLOURS.night;
  g.fill();
  g.lineWidth = Math.max(1.2, r * 0.25);
  g.strokeStyle = found ? COLOURS.night : COLOURS.white;
  g.setLineDash(found ? [] : [r * 0.5, r * 0.4]);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = found ? COLOURS.night : COLOURS.white;
  for (const eye of [-1, 1]) {
    g.beginPath();
    g.arc(X + eye * r * 0.35, Y - r * 0.15, Math.max(1, r * 0.14), 0, TAU);
    g.fill();
  }
}

// the guests still to find, once a guest gave you the map. map: the state `map`; all: the game's list of guests; gave:
// the rules say that you have their map (hud.map), which the state `map` does not tell
export function toFind(map, all, gave) {
  const met = map.met ?? [];
  return map.guests ?? (map.all || gave ? (all ?? []).filter(q => !q.if && !met.some(m => m.id === q.id || m.name === q.name)) : []);
}

// what a friend's gift shows: the fast lanes, the tunnels (hole: half the side of their ends, px; numbered: with their
// numbers) and, with the badge, where each Warden eye looks
export function drawToys(g, { powers, eyes, atlas, at, s, hole, numbered = true }) {
  const line = (a, b, colour, width, dash) => {
    g.beginPath();
    g.moveTo(...at(...a));
    g.lineTo(...at(...b));
    g.setLineDash(dash);
    g.lineCap = 'round';
    g.lineWidth = width + 3;
    g.strokeStyle = '#06101F';
    g.stroke();
    g.lineWidth = width;
    g.strokeStyle = colour;
    g.stroke();
    g.setLineDash([]);
  };
  if (powers?.express) for (const l of atlas.lanes) line(l.a, l.b, COLOURS.socks, Math.max(3, l.width * s), [8, 6]);
  if (powers?.tunnels) for (const h of atlas.holes) {
    line(h.a, h.b, COLOURS.strays, 1.8, [6, 5]);
    for (const mouth of [h.a, h.b]) {
      const [X, Y] = at(...mouth), r = hole;
      g.beginPath();
      g.rect(X - r + 1, Y - r + 1, 2 * r - 2, 2 * r - 2);
      g.fillStyle = '#06101F';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = COLOURS.strays;
      g.stroke();
      if (!numbered) continue;
      g.font = `700 ${Math.max(13, r * 1.2)}px Bahnschrift, 'Segoe UI', sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = COLOURS.white;
      g.fillText(String(h.n), X, Y + 1);
    }
  }
  if (powers?.badge) for (const eye of atlas.eyes) {
    const live = eyes?.find(e => e.id === eye.id), [X, Y] = at(live?.x ?? eye.x, live?.z ?? eye.z), yaw = live?.yaw ?? eye.yaw;
    const middle = Math.atan2(-Math.cos(yaw), -Math.sin(yaw));
    g.beginPath();
    g.moveTo(X, Y);
    g.arc(X, Y, eye.r * s, middle - eye.half, middle + eye.half);
    g.closePath();
    g.fillStyle = 'rgba(238,242,255,.34)';
    g.fill();
    g.lineWidth = 1.2;
    g.strokeStyle = COLOURS.wardens;
    g.stroke();
  }
}
