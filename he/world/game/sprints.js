// HAT's three sprints (plan, M3-1; bible, 9): once you have met it, three lines of the island are marked in gold, with its
// time on a sign at the start. Run into the ring, along the line: SCREEN's clock runs (hud/sprint.js) and HAT runs the line
// in its own time, so you see whether you are ahead. HAT dashes as you do (as in its race, cast/hat.js): the sign says its
// time if you never dash, and each dash of yours brings the clock's HAT time down, so a dasher can lose it too. Beat it
// once: ten lights; after that, for pride. The lines, their times and what the sign says are STORY's (ui.json `sprints`,
// `sprint`). PLAY's file.
//   const sprints = createSprints({ hand, hud, you, audio, cast, stage, words: story.ui, sign, hang })
//     sprints.update(dt, { held: a card or a show, free: no job's game, no race, nothing of yours lies about })
//     sprints.running · sprints.lines (for checks) · sprints.stop() · sprints.keep() → kept · sprints.restore(kept)
import { TUNE as T } from '../tune.js';
import { heightAt } from '../world/here.js';

const START = 4.5, ARM = 11, END = 6, OFF = 22, AWAY = 2.5; // m, m, m, m, s
const PRIZE = 10, SEEN = 90, PIECE = 4;                     // lights · m: the sign shows from here · m: the gold, a piece
const GOLD = '#E8C15A';
const SHARE = .8, DASH = 50; // HAT takes this much of each of your dashes · m/s of its own dash
export const SAY = { sign: '{name} · VERSION 2: {time}', best: '{name} · VERSION 2: {time} · YOU {best}' };
Object.assign(SAY, {"sign":"{name} · גרסה 2: {time}","best":"{name} · גרסה 2: {time} · אתה {best}"});

const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const show = s => s.toFixed(1);
const fill = (text, values) => Object.entries(values).reduce((out, [k, v]) => out.replace(`{${k}}`, v), String(text ?? ''));

// the point d m along the line, and the way it goes there
export function along(points, d) {
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1], [bx, bz] = points[i], long = dist(ax, az, bx, bz);
    if (d <= long || i === points.length - 1) {
      const u = long ? Math.max(0, Math.min(1, d / long)) : 1;
      return { x: ax + (bx - ax) * u, z: az + (bz - az) * u, yaw: Math.atan2(-(bx - ax), -(bz - az)) };
    }
    d -= long;
  }
  return { x: points[0][0], z: points[0][1], yaw: 0 };
}
// a straight line from → to, in short pieces (the gold lies on the ground, over hills too)
export function pieces([ax, az], [bx, bz]) {
  const n = Math.max(1, Math.ceil(dist(ax, az, bx, bz) / PIECE));
  return Array.from({ length: n + 1 }, (_, i) => [ax + (bx - ax) * (i / n), az + (bz - az) * (i / n)]);
}
function off([ax, az], [bx, bz], x, z) {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz;
  const u = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)) : 0;
  return dist(x, z, ax + dx * u, az + dz * u);
}

export function createSprints({ hand, hud, you, audio, cast, stage, words = {}, fx = hand.fx, sign, hang }) {
  const lines = (words.sprints ?? []).map(sp => ({ ...sp, points: pieces(sp.from, sp.to), len: dist(...sp.from, ...sp.to), armed: false, near: false, drawn: null }));
  const best = {}, paid = {};
  let run = null, ghost = null; // run: { line, t, away } · ghost: { line, t, rest, body }

  const label = line => fill(best[line.id] ? SAY.best : SAY.sign, { name: line.name, time: show(line.time), best: show(best[line.id] ?? 0) });

  // the marks of a line: gold along it, a ring and a light at its start, a ring at its end, the sign
  function draw(line) {
    const [sx, sz] = line.from, [ex, ez] = line.to, y = heightAt(sx, sz);
    line.drawn = {
      strip: fx.strip?.(line.points, 0.6, { colour: GOLD, alpha: 0.28 }),
      from: fx.hoop?.(sx, sz, START, { colour: GOLD, alpha: 0.9, dashes: 12 }),
      to: fx.hoop?.(ex, ez, END, { colour: GOLD, alpha: 0.5 }),
      beam: fx.beam?.({ at: [sx, y, sz], height: 11, width: 0.7, colour: GOLD, alpha: 0.35 }),
      sign: sign?.(label(line)), at: [sx, y + 5.5, sz],
    };
  }

  const clock = (state, more = {}) => hud.piece('sprint', { state, hat: run.hat, ...more });

  // HAT dashes `far` x SHARE metres: its time comes down by what that saves it
  function dashes(far) {
    if (run.t >= run.hat) return; // it is there already
    const m = SHARE * far, { line } = run;
    run.hat = Math.max(run.t, run.hat - m / (line.len / line.time));
    if (ghost?.line === line) ghost.owed += m;
  }

  function begin(line) {
    run = { line, t: 0, away: 0, hat: line.time, dashed: you.dashes ?? 0 };
    line.armed = false;
    ghost?.body?.dispose();
    const [x, z] = line.from, { yaw } = along(line.points, 1);
    ghost = { line, t: 0, rest: 0, owed: 0, extra: 0, body: cast.knows?.('hat') ? cast.make('hat', { at: [x, z], yaw }) : null };
    if (you.dash) dashes(you.dash.left); // you came into the ring on a dash
    fx.ring?.({ at: [x, heightAt(x, z) + 0.2, z], size: 9, colour: GOLD, length: 0.7 });
    audio.play('gate', { step: 2 });
    clock('run', { t: 0, best: best[line.id] });
  }

  function finish() {
    const { line, t } = run, won = t < run.hat, pay = won && !paid[line.id] ? PRIZE : 0;
    const was = best[line.id], mine = Math.round(t * 10) / 10;
    best[line.id] = Math.min(was ?? Infinity, mine);
    clock(won ? 'won' : 'lost', { t, ...(pay ? { pay } : {}) });
    run = null;
    if (pay) { paid[line.id] = true; hand.apply({ type: 'light', n: pay }); }
    audio.play(won ? 'passed' : 'lost', { step: 6 });
    if (won) fx.burst?.({ at: [you.x, you.y + 1.6, you.z], n: 40, colour: GOLD, speed: 6, up: 4, length: 1.1 });
    line.drawn?.sign?.say?.(label(line));
    const said = pay ? words.sprint?.won : !won ? words.sprint?.lost : was !== undefined && mine < was ? words.sprint?.again : null;
    if (said) hand.say(fill(said, { time: show(t) }));
  }

  function give(state) {
    clock(state);
    run = null;
    audio.play('lost');
    ghost?.body?.dispose();
    ghost = null;
  }
  // a red Saturday, or you wake somewhere else: the clock goes, with no result
  function stop() {
    if (run) hud.piece('sprint', null);
    run = null;
    ghost?.body?.dispose();
    ghost = null;
  }

  return {
    stop,
    update(dt, { held = false, free = true } = {}) {
      if (!hand.game.state.flags.hatMet) return; // HAT puts its times up once you have met it
      for (const line of lines) {
        if (!line.drawn) draw(line);
        const d = line.drawn, far = dist(you.x, you.z, ...line.from);
        if (d.sign && hang) { hang(d.sign, stage, ...d.at, far < SEEN && !held ? 1 : 0); d.sign.place?.(stage); }
        if (far > ARM) line.armed = true;
        if (far > ARM + 8) line.near = false;
        if (run || held || !free) continue;
        if (far < ARM && !line.near) { // you stop to read the sign
          line.near = true;
          if (words.sprint?.sign) hand.say([fill(words.sprint.sign, { time: show(line.time) }), line.note].filter(Boolean).join('\n'));
        }
        if (!line.armed || far > START) continue;
        const [bx, bz] = line.to, v = Math.hypot(you.vx ?? 0, you.vz ?? 0), dx = bx - you.x, dz = bz - you.z;
        if (v > 3 && (you.vx * dx + you.vz * dz) / (v * (Math.hypot(dx, dz) || 1)) > 0.5) begin(line); // into it, along the line
      }
      if (run && !held) { // each dash of yours since the last frame is one of HAT's too
        for (const n = you.dashes ?? 0; run.dashed < n; run.dashed++) dashes(you.parts?.legs === 'strays' ? T.dashStrays : T.dashDist);
      }
      if (ghost && !held) { // HAT runs the line in its own time, then waits a moment at its end
        const { line } = ghost, more = Math.min(ghost.owed, DASH * dt);
        ghost.owed -= more;
        ghost.extra += more;
        const d = (ghost.t += dt) * (line.len / line.time) + ghost.extra, p = along(line.points, d);
        ghost.body?.place(p.x, null, p.z, p.yaw);
        if (d >= line.len && (ghost.rest += dt) > 2.5) { ghost.body?.dispose(); ghost = null; }
      }
      if (!run || held) return; // a card holds the clock
      if (!free) return give('gone');
      run.t += dt;
      if (dist(you.x, you.z, ...run.line.to) < END) return finish();
      run.away = off(run.line.from, run.line.to, you.x, you.z) > OFF ? run.away + dt : 0;
      if (run.away > AWAY || run.t > run.line.time * 3) return give('gone');
      clock('run', { t: Math.round(run.t * 10) / 10, best: best[run.line.id] }); // a tenth, as it is shown: not every frame
    },
    get running() { return Boolean(run); },
    get lines() { return lines.map(line => ({ id: line.id, name: line.name, from: line.from, to: line.to, hat: line.time, best: best[line.id] ?? null })); },
    keep: () => ({ best: { ...best }, paid: { ...paid } }),
    restore(kept) {
      Object.assign(best, kept?.best);
      Object.assign(paid, kept?.paid);
      for (const line of lines) line.drawn?.sign?.say?.(label(line));
    },
  };
}
