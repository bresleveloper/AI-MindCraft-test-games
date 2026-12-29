// SPEECH (docs/visual-comm/plan-b.md, 5.3 and 5.4). pages() cuts what is said into pages; a bubble is a dark panel edged in
// the speaker's colour (or white, for the other one), with a tail that follows the speaker while the bubble holds still.
import { STRENGTH, refKey } from './place.js';

export const countWords = text => text.split(/\s+/).filter(Boolean).length;

// ---- pages: cut between sentences ----
const LETTER = /\p{L}/u;
// a " inside a Hebrew word (before its last letter) is part of the word, not a quotation mark
const gershayim = (text, i) => LETTER.test(text[i - 1] ?? '') && LETTER.test(text[i + 1] ?? '') && !LETTER.test(text[i + 2] ?? '');

function quotations(text) { // → [[from, to]] of every quotation
  const spans = [];
  let open = -1;
  for (let i = 0; i < text.length; i++) {
    const c = text[i], straight = c === '"' && !gershayim(text, i);
    if (open < 0 && (c === '“' || c === '«' || straight)) open = i;
    else if (open >= 0 && (c === '”' || c === '»' || straight)) { spans.push([open, i]); open = -1; }
  }
  return spans;
}

// → the sentences of a text. A quotation of up to `quote` words is never cut
export function sentences(text, quote = 25) {
  const kept = quotations(text).filter(([a, b]) => countWords(text.slice(a, b + 1)) <= quote);
  const out = [];
  let from = 0;
  for (const m of text.matchAll(/[.!?…]+["”»’')\]]*(?=\s+\S)/g)) {
    const end = m.index + m[0].length;
    if (kept.some(([a, b]) => end > a && end <= b)) continue;
    if (/^\s+\p{Ll}/u.test(text.slice(end))) continue; // “Why?” she asked.
    out.push(text.slice(from, end).trim());
    from = end;
  }
  const rest = text.slice(from).trim();
  if (rest) out.push(rest);
  return out;
}

// talk: [{ kind: 'told|speech|slip', text, how? }] → pages, each a list of the same, of at most `max` words. A last page
// under `min` words joins the one before
export function pages(talk, { max = 45, min = 12, quote = 25 } = {}) {
  const units = talk.flatMap((piece, i) => sentences(piece.text, quote).map(text => ({ i, piece, text, n: countWords(text) })));
  const out = [];
  let page = [], n = 0;
  for (const unit of units) {
    if (page.length && n + unit.n > max) { out.push(page); page = []; n = 0; }
    page.push(unit);
    n += unit.n;
  }
  if (page.length) out.push(page);
  if (out.length > 1 && out.at(-1).reduce((sum, u) => sum + u.n, 0) < min) out.at(-2).push(...out.pop());
  return out.map(list => list.reduce((joined, u) => { // the sentences of one piece flow on together
    const last = joined.at(-1);
    if (last?.i === u.i) last.text += ` ${u.text}`;
    else joined.push({ i: u.i, ...u.piece, text: u.text });
    return joined;
  }, []).map(({ i, ...piece }) => piece));
}

// ---- the bubble ----
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// → { bubble(spec) → handle, refs(), frame(points), probe(), end() }
export function createBubbles({ layer, kit, sizes }) {
  const live = new Set();
  let ids = 0;

  // spec: { id, kind: 'speech|other|aloud|self|told|phone|radio|real', name, tint, sub, who, from: ref, talk: [{ kind, text }]
  //         (one page of it), page: [i, n], real: 'IN REAL AI', before: [nodes], after: [nodes], width: px, max: px }
  function bubble(spec = {}) {
    const tail = kit.el('canvas', 'b-tail');
    tail.setAttribute('aria-hidden', 'true');
    tail.dataset.tail = ''; // check/b.mjs: a drawn shape, not a panel
    const node = kit.el('div', 'b-bubble');
    const inner = kit.el('div', 'b-bubble__box');
    node.append(inner);
    layer.append(tail, node);
    let current = { id: `bubble${++ids}` }, box = null, aim = null, measured = null, ink = null; // ink: the tail as it is drawn

    const draw = () => {
      const s = current, kind = s.kind ?? 'speech';
      measured = null;
      node.className = `b-bubble b-bubble--${kind}${box ? '' : ' b-off'}`;
      tail.setAttribute('class', `b-tail${kind === 'other' || kind === 'aloud' ? ' b-tail--white' : kind === 'self' ? ' b-tail--calm' : ''}${box ? '' : ' b-off'}`);
      const tint = s.tint || 'var(--b-white)';
      node.style.setProperty('--b-tint', tint);
      tail.style.setProperty('--b-tint', tint);
      const pic = kind === 'phone' ? kit.icon('phone') : kind === 'radio' ? kit.icon('speaker') : null;
      const name = (s.name || pic) && kit.el('div', 'b-bubble__name', pic, s.name ?? '', s.sub && kit.el('span', 'b-bubble__sub', s.sub));
      const text = s.talk?.length && kit.el('div', 'b-bubble__text', ...s.talk.map(t => kit.el('p', t.kind === 'told' ? 'b-bubble__told' : 'b-bubble__say', t.text)));
      const away = s.away && kit.el('div', 'b-bubble__where', arrowTo(s.away), s.name ?? '');
      inner.replaceChildren(...[s.real && kit.el('span', 'b-bubble__real', s.real), name, ...(s.before ?? []), text, ...(s.after ?? []), away].filter(Boolean));
      Object.assign(inner.style, { width: s.width ? `${s.width}px` : '', maxWidth: s.width ? '' : `${s.max ?? Math.round(560 * sizes().u)}px` });
    };
    const arrowTo = side => { const a = kit.icon('arrow'); a.style.rotate = side === 'left' ? '180deg' : '0deg'; return a; };

    // the tail: a canvas that the processor draws. An SVG path would take 30 MB of the card while it is up, one as large
    // as the window a hundred MB and more (check/speed.mjs). It keeps its size while the drawing fits it: each new size is
    // one more picture on the card, and a tail that follows its speaker had 256 MB of old ones kept there. The stylesheet
    // gives the colours: color is its inside, outline-color its line
    let drawn = ''; // what is on it: a tail that only moves is not drawn again
    const held = (have, need) => (need <= have && need > have / 2 ? have : Math.ceil(need / 128) * 128);
    const clear = () => {
      if (!tail.width) return;
      drawn = '';
      tail.width = tail.height = 0;
      Object.assign(tail.style, { width: '0', height: '0' });
    };
    const paint = (corners, path, line) => {
      const room = Math.ceil(4 * sizes().u) + 2, xs = corners.map(p => p[0]), ys = corners.map(p => p[1]); // half the line, and the soft edge
      const x = Math.floor(Math.min(...xs) - room), y = Math.floor(Math.min(...ys) - room), dpr = devicePixelRatio || 1;
      const wide = held(tail.width, Math.ceil((Math.ceil(Math.max(...xs) + room) - x) * dpr)), high = held(tail.height, Math.ceil((Math.ceil(Math.max(...ys) + room) - y) * dpr));
      if (wide !== tail.width || high !== tail.height) { tail.width = wide; tail.height = high; drawn = ''; }
      Object.assign(tail.style, { left: `${x}px`, top: `${y}px`, width: `${wide / dpr}px`, height: `${high / dpr}px` });
      const style = getComputedStyle(tail), now = `${corners.map(p => `${Math.round((p[0] - x) * 2)},${Math.round((p[1] - y) * 2)}`).join(' ')} ${style.color} ${style.outlineColor} ${line} ${dpr}`;
      if (now === drawn) return;
      drawn = now;
      const g = tail.getContext('2d', { willReadFrequently: true });
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, wide, high);
      g.setTransform(dpr, 0, 0, dpr, -x * dpr, -y * dpr);
      g.beginPath();
      path(g);
      g.fillStyle = style.color;
      g.fill();
      g.lineJoin = 'round';
      g.lineWidth = line;
      g.strokeStyle = style.outlineColor;
      g.stroke();
    };

    const drawTail = () => {
      ink = null;
      const kind = current.kind ?? 'speech';
      if (!box || !aim || current.away || aim.out || aim.ahead === false || kind === 'told' || kind === 'real') return clear();
      const u = sizes().u, [x, y, w, h] = box, cx = x + w / 2, cy = y + h / 2;
      const sideways = Math.abs(aim.x - cx) / w > Math.abs(aim.y - cy) / h;
      const inset = kind === 'other' || kind === 'aloud' ? 1 : 3 * u; // under the edge, so the border crosses the tail's base
      const base = sideways
        ? [aim.x < cx ? x + inset : x + w - inset, clamp(aim.y, y + h * .2, y + h * .8)]
        : [clamp(aim.x + (cx - aim.x) * .35, x + Math.min(w / 2, 48 * u), x + w - Math.min(w / 2, 48 * u)), aim.y < cy ? y + inset : y + h - inset];
      const dx = aim.x - base[0], dy = aim.y - base[1], far = Math.hypot(dx, dy);
      const length = far - Math.max(aim.r ?? 0, 6 * u) - 6 * u; // it stops short of the speaker
      if (length < 12 * u) return clear();
      const tip = [base[0] + dx / far * length, base[1] + dy / far * length];
      if (kind === 'self') { // three dots down to you
        const dots = ink = [[.25, 11], [.6, 8], [.92, 5]].map(([share, r]) => [base[0] + (tip[0] - base[0]) * share, base[1] + (tip[1] - base[1]) * share, r * u]);
        paint(dots.flatMap(([cx, cy, r]) => [[cx - r, cy - r], [cx + r, cy + r]]), g => { for (const [cx, cy, r] of dots) { g.moveTo(cx + r, cy); g.arc(cx, cy, r, 0, 2 * Math.PI); } }, 1);
        return;
      }
      const half = Math.min((kind === 'other' || kind === 'aloud' ? 23 : 28) * u, Math.max(10 * u, length * .42));
      const [a, b] = sideways ? [[base[0], base[1] - half], [base[0], base[1] + half]] : [[base[0] - half, base[1]], [base[0] + half, base[1]]];
      ink = [a, tip, b];
      paint(ink, g => { g.moveTo(...a); g.lineTo(...tip); g.lineTo(...b); g.closePath(); }, 4 * u);
    };

    const handle = {
      el: node,
      box: inner,
      spec: () => current,
      set(next) { current = { ...current, ...next }; draw(); drawTail(); return handle; },
      // the want for place.js: measured when its words or the window changed. more: { side: 'start', y, swap } for the bubble
      // of a talk; without it the bubble hangs near its speaker (from) in the world
      want(more = {}) {
        const S = sizes();
        if (measured?.S !== S) { // every piece on its own line, unless that is taller than a bubble may be: then they run on
          node.classList.remove('b-bubble--flow');
          let size = kit.measure(node);
          if (size[1] > S.bubble.h) { node.classList.add('b-bubble--flow'); size = kit.measure(node); }
          measured = { S, size };
        }
        const [w, h] = measured.size;
        return { id: current.id, w, h, side: 'world', how: 'bubble', ref: current.from, strength: STRENGTH.bubble, ...more };
      },
      refresh() { measured = null; },
      put(to) {
        box = to;
        kit.at(node, to);
        tail.classList.toggle('b-off', !to);
        drawTail();
      },
      tail(point) { aim = point; drawTail(); },
      frame(points) {
        const p = current.from === undefined ? null : points[refKey(current.from)];
        if (!p) return;
        const away = p.out || p.ahead === false ? (Math.cos(p.angle ?? 0) >= 0 ? 'right' : 'left') : null;
        const changed = !aim || Math.abs(aim.x - p.x) + Math.abs(aim.y - p.y) > .5;
        aim = p;
        if (away !== (current.away ?? null)) handle.set({ away });
        else if (changed) drawTail();
      },
      probe: () => (box ? { who: current.who ?? current.name ?? null, from: current.from ?? null, text: (current.talk ?? []).map(t => t.text).join(' '), page: current.page ?? [1, 1], box: [...box], tail: ink } : null),
      end() { node.remove(); tail.remove(); live.delete(handle); },
    };
    live.add(handle);
    return handle.set(spec);
  }

  return {
    bubble,
    refs: () => [...live].map(b => b.spec().from).filter(ref => ref !== undefined && ref !== null),
    frame(points) { for (const b of live) b.frame(points); },
    refresh() { for (const b of live) b.refresh(); },
    probe: () => [...live].map(b => b.probe()).filter(Boolean),
    end() { for (const b of [...live]) b.end(); },
  };
}
