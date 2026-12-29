// A CONTEST, AND A CHANCE (docs/visual-comm/plan-b.md 5.11). Over the lock a bar (beside it when there is no room
// there, as when you stand higher) in three colours with their words in it (in, out unseen, seen), your skill and the
// lock's strength at its ends, the pink diamond at yours; under it the name of a part too narrow for it, what being seen
// would cost, in one line, and on your first such try what the third red light does (J2, F1-3: no more words than that).
// The needle runs over it, a tick at each border (Space hurries it: the frame). One word over the lock, which springs
// open when you are in; seen: the edges flash red and a red lamp flies to its place under the map. A chance behind one
// answer (roll.kind 'risk') has the same bar under the row that was pressed. Packet B2.
import { STRENGTH } from '../place.js';

const TONE = { good: 'var(--b-green)', dull: 'var(--b-blue)', bad: 'var(--b-red)' };
const TICK = .045, SPRING = .25; // s: between two ticks; before the lock springs under its word
const WIDE = 800, BESIDE = 700; // the bar over the lock; beside it, when it would take both sides from the bubble

export function create(glass) {
  const { kit, link } = glass;
  let card = null, block = null, bar = null, size = [0, 0], sizes = null, stale = false, aside = false, tight = false;
  let run = null, risk = null, shout = null, flash = null, lamp = null, springs = null;

  const identity = m => JSON.stringify([m.kind, m.id, m.title, m.who, m.body]);
  const row = (kids, how = {}) => {
    const node = kit.el('div', '', ...kids);
    Object.assign(node.style, { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 10px)', ...how });
    return node;
  };

  // the bar: its parts as wide as their chance, and the needle over it
  function makeBar(high) {
    const node = kit.el('div'), track = kit.el('div'), needle = kit.el('div'), parts = new Map();
    node.style.position = 'relative';
    Object.assign(track.style, { position: 'relative', display: 'flex', height: high, borderRadius: 'calc(var(--b-u) * 8px)', overflow: 'hidden' });
    Object.assign(needle.style, {
      position: 'absolute', top: 'calc(var(--b-u) * -8px)', bottom: 'calc(var(--b-u) * -8px)', left: '0', width: 'calc(var(--b-u) * 6px)', marginLeft: 'calc(var(--b-u) * -3px)',
      borderRadius: '99px', background: 'var(--b-white)', boxShadow: '0 0 calc(var(--b-u) * 12px) var(--b-white), 0 0 0 1px var(--b-night)', display: 'none',
    });
    node.append(track, needle);
    return {
      node, track, needle,
      part: id => parts.get(id),
      fill(rows) { // the same parts again, so that they grow and shrink before your eyes ("think first")
        for (const r of rows) {
          let part = parts.get(r.id);
          if (!part) {
            part = kit.el('div', 'b-S', kit.el('span'));
            part.dataset.row = r.id;
            Object.assign(part.style, {
              minWidth: '0', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', whiteSpace: 'nowrap',
              color: 'var(--b-ink)', fontWeight: '700', transition: glass.calm ? '' : 'flex-grow .5s ease-out',
            });
            parts.set(r.id, part);
            track.append(part);
          }
          Object.assign(part.style, { flex: `${r.p} 1 0px`, background: TONE[r.tone] ?? TONE.dull });
          Object.assign(part.dataset, { name: r.name, p: String(r.p) });
        }
        for (const [id, part] of parts) if (!rows.some(r => r.id === id)) { part.remove(); parts.delete(id); }
      },
      // "IN 74%", or only "74%" where the words do not fit
      label() {
        const all = [...parts.values()].reduce((sum, part) => sum + Number(part.dataset.p), 0) || 1;
        for (const part of parts.values()) {
          const room = track.offsetWidth * Number(part.dataset.p) / all - 6, words = part.firstChild;
          for (const text of [`${part.dataset.name} ${part.dataset.p}%`, `${part.dataset.p}%`, '']) {
            words.textContent = text;
            if (!text || words.offsetWidth <= room) break;
          }
        }
      },
    };
  }

  // ---- the block over the lock ----
  function fillBlock() {
    const duel = card.duel, S = glass.sizes();
    const end = ({ label, n }, yours) => row([yours && kit.icon('diamond'), kit.el('b', 'b-M', String(n)), kit.el('span', 'b-S b-dim', label)]);
    block.ends.replaceChildren(end(duel.you, true), end(duel.them, false));
    bar.fill(duel.rows);
    block.note.textContent = card.note ?? '';
    block.note.hidden = !card.note;
    block.first.textContent = card.first ?? '';
    block.first.hidden = !card.first;
    stale = true;
  }
  // a part too narrow for its name (the bar is measured first): its colour and its name under the bar
  function names() {
    const narrow = card.duel.rows.filter(r => !bar.part(r.id)?.firstChild.textContent.startsWith(r.name));
    block.legend.replaceChildren(...narrow.map(r => {
      const dot = kit.el('i');
      Object.assign(dot.style, { flex: 'none', width: 'calc(var(--b-u) * 12px)', height: 'calc(var(--b-u) * 12px)', borderRadius: '50%', background: TONE[r.tone] ?? TONE.dull });
      return row([dot, kit.el('span', 'b-S b-dim', r.name)]);
    }));
    block.legend.style.display = narrow.length ? 'flex' : 'none';
  }
  function panel(...kids) {
    const node = glass.root.appendChild(kit.panel());
    node.classList.add('b-at', 'b-off');
    node.style.padding = 'calc(var(--b-u) * 10px) calc(var(--b-u) * 20px) calc(var(--b-u) * 12px)';
    // on a red sky a see-through panel does not stand off (20 to 22 of 25): solid and dark, with a soft light round it
    Object.assign(node.style, { background: '#03060F', boxShadow: '0 0 calc(var(--b-u) * 44px) calc(var(--b-u) * 10px) rgba(170, 150, 255, .5)' });
    node.inner = kit.el('div', '', ...kids);
    node.append(node.inner);
    return node;
  }
  function build() {
    bar = makeBar('calc(var(--b-u) * 40px)');
    const ends = row([], { justifyContent: 'space-between', marginBottom: 'calc(var(--b-u) * 8px)' }), legend = kit.el('div'), note = kit.el('p', 'b-S'), first = kit.el('p', 'b-S b-dim');
    Object.assign(legend.style, { justifyContent: 'center', gap: 'calc(var(--b-u) * 24px)', marginTop: 'calc(var(--b-u) * 12px)' });
    note.style.marginTop = first.style.marginTop = 'calc(var(--b-u) * 6px)';
    block = panel(ends, bar.node, legend, note, first);
    Object.assign(block, { ends, legend, note, first });
    fillBlock();
  }
  function drop() {
    block?.remove();
    block = bar = shout = null;
    aside = tight = false;
  }
  function measure() {
    stale = false;
    bar?.label();
    if (card && block.legend) names();
    size = kit.measure(block);
    sizes = glass.sizes();
  }

  // has the bubble a place in its own column, above or under the thing that may stand there?
  function leaves(S, thing, bubble, rows) {
    if (!bubble) return true;
    const { w, h } = bubble, r = .75 * (thing.r ?? 0), x = glass.dir === 'rtl' ? S.W - S.left - w : S.left;
    return thing.x + r <= x || thing.x - r >= x + w || S.bubble.under + h + S.gap <= thing.y - r || thing.y + r + S.gap + h <= rows;
  }

  function hearCard() {
    const m = link.now('card'), next = m?.duel && m.kind !== 'end' ? m : null;
    if (!next) {
      card = null;
      if (!link.now('roll')) drop(); // the needle may still run over it
      return;
    }
    if (card && block && identity(next) === identity(card)) { card = next; fillBlock(); return; }
    drop();
    card = next;
    build();
  }

  // ---- the needle ----
  function start(r) {
    endRoll();
    let over = bar;
    if (r.kind === 'risk') { // under the row that was pressed
      risk = makeBar('calc(var(--b-u) * 28px)');
      risk.fill(r.rows);
      risk.node.style.margin = 'calc(var(--b-u) * 10px) 0';
      const rows = glass.get('answers'), id = rows?.pressed();
      if (id) rows.under(id, risk.node);
      else { drop(); block = panel(risk.node); block.inner.style.width = `${Math.round(WIDE * glass.sizes().u)}px`; size = kit.measure(block); sizes = glass.sizes(); }
      over = risk;
    } else if (!bar) { // the card went before its needle: the bar of the roll
      bar = makeBar('calc(var(--b-u) * 40px)');
      bar.fill(r.rows);
      block = panel(bar.node);
      block.inner.style.width = `${Math.round(WIDE * glass.sizes().u)}px`;
      size = kit.measure(block);
      sizes = glass.sizes();
      over = bar;
    }
    over.needle.style.display = '';
    run = { key: `${r.kind} ${r.id} ${r.luck}`, kind: r.kind, bar: over, rows: r.rows, luck: r.luck, secs: r.secs || 1.5, from: null, x: null, ticked: 0, stopped: false, labelled: false };
  }
  function move(t) {
    const { track, needle } = run.bar, width = track.offsetWidth;
    if (!width) return; // not laid out yet
    if (!run.labelled) { run.bar.label(); run.labelled = true; }
    const rtl = glass.dir === 'rtl', fromStart = x => (rtl ? width - x : x);
    let sum = 0, rest = width / 2;
    for (const [i, r] of run.rows.entries()) { // where it comes to rest: as far into its part as the number fell into it
      if (run.luck * 100 < sum + r.p || i === run.rows.length - 1) {
        const part = run.bar.part(r.id), share = Math.max(0, Math.min(1, (run.luck * 100 - sum) / (r.p || 1)));
        rest = fromStart(part.offsetLeft + Math.max(2, Math.min(part.offsetWidth - 2, (rtl ? 1 - share : share) * part.offsetWidth)));
        break;
      }
      sum += r.p;
    }
    let x = rest;
    if (!run.stopped && !glass.calm) { // there and back, slower and slower
      run.from ??= t;
      const k = Math.min(1, (t - run.from) / run.secs), way = (2 * width + rest) * (1 - (1 - k) ** 3), there = way % (2 * width);
      x = there <= width ? there : 2 * width - there;
      if (k >= 1) run.stopped = true;
    }
    const at = fromStart(x);
    const borders = [...track.children].map(p => p.offsetLeft).sort((a, b) => a - b).slice(1);
    if (run.x !== null && t - run.ticked > TICK && borders.some(b => (run.x - b) * (at - b) < 0)) {
      link.sound('key', { step: -5 });
      run.ticked = t;
    }
    run.x = at;
    needle.style.left = `${at}px`;
  }

  // ---- the verdict ----
  function verdict(r) {
    const tone = r.rows.find(x => x.id === r.id)?.tone ?? 'dull';
    const lock = kit.icon('lockShut'), word = kit.el('div', 'b-XXL', r.name), said = r.text ? kit.el('div', 'b-M', r.text) : null;
    Object.assign(lock.style, { width: 'calc(var(--b-u) * 72px)', height: 'calc(var(--b-u) * 72px)', color: TONE[tone] });
    word.style.color = TONE[tone];
    shout = kit.el('div', 'b-c', lock, word, said);
    Object.assign(shout.style, { position: 'absolute', inset: '0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'rgba(7, 14, 40, .98)', borderRadius: 'inherit' }); // the word alone: nothing shows through
    block.append(shout);
    if (!glass.calm) shout.animate([{ scale: .7, opacity: 0 }, { scale: 1, opacity: 1 }], { duration: 200, easing: 'ease-out' });
    if (tone === 'good') springs = { lock, at: null };
    if (tone === 'bad') seen();
  }
  function open(lock) {
    const opened = kit.icon('lockOpen');
    opened.style.cssText = lock.style.cssText;
    lock.replaceWith(opened);
    link.sound('chord');
    if (!glass.calm) opened.animate([{ rotate: '-30deg', scale: 1.5 }, { rotate: '10deg', scale: .95, offset: .7 }, { rotate: '0deg', scale: 1 }], { duration: 500, easing: 'ease-out' });
  }
  function seen() { // they saw you: the edges flash, and a red lamp goes to its place under the map
    const S = glass.sizes(), edge = kit.el('div');
    Object.assign(edge.style, {
      position: 'absolute', inset: '0', pointerEvents: 'none',
      boxShadow: glass.calm ? 'inset 0 0 0 calc(var(--b-u) * 6px) var(--b-red)' : 'inset 0 0 calc(var(--b-u) * 130px) calc(var(--b-u) * 34px) var(--b-red)',
    });
    flash = glass.root.appendChild(edge);
    if (!glass.calm) flash.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: .3 }, { opacity: 1 }, { opacity: .45 }], { duration: 1200, fill: 'forwards' });
    lamp = glass.root.appendChild(kit.icon('lamp'));
    const side = S.px(56, 36), x = S.right - S.map.d / 2 - side / 2, to = [Math.round(glass.dir === 'rtl' ? S.W - x - side : x), S.rows.y + S.px(16)];
    Object.assign(lamp.style, { position: 'absolute', left: '0', top: '0', width: `${side}px`, height: `${side}px`, translate: `${to[0]}px ${to[1]}px`, filter: 'drop-shadow(0 0 12px var(--b-red))' });
    const from = block.getBoundingClientRect();
    if (!glass.calm) lamp.animate([{ translate: `${from.x + from.width / 2 - side / 2}px ${from.y + from.height / 2 - side / 2}px`, scale: 2 }, { translate: `${to[0]}px ${to[1]}px`, scale: 1 }], { duration: 700, delay: 250, easing: 'ease-in-out', fill: 'backwards' });
  }
  function endRoll() {
    if (bar) bar.needle.style.display = 'none';
    for (const node of [shout, flash, lamp]) node?.remove();
    shout = flash = lamp = run = springs = null;
    if (risk) {
      glass.get('answers')?.under(null, null);
      risk.node.remove();
      risk = null;
      if (!card) drop();
    }
  }
  function hearRoll() {
    const r = link.now('roll');
    if (!r) {
      endRoll();
      if (!card) drop();
      return;
    }
    if (run?.key !== `${r.kind} ${r.id} ${r.luck}`) start(r);
    if (r.phase !== 'run') run.stopped = true; // the frame puts the needle on its mark
    if (r.phase === 'verdict' && r.kind === 'contest' && r.name && !shout && block) verdict(r);
  }
  link.on('card', hearCard);
  link.on('roll', hearRoll);

  return {
    wants() {
      if (!block) return [];
      const S = glass.sizes();
      if (sizes && sizes !== S && card) {
        drop();
        build();
        if (run?.kind === 'contest') { run.bar = bar; bar.needle.style.display = ''; }
      }
      // over the lock (the bubble is narrow enough for that: talk.js). No room above it, as when you stand higher: it would
      // lie on the thing itself. Then beside it, under the map and the lamp's place, and narrower, so that your own words
      // still have room over you. But never at the bubble's cost: where the thing leaves it no place in its own column (a
      // small window, a thing far to that side) it needs the other one, and the bar lies over the thing
      const at = card?.about ? link.where(card.about) : null;
      const lock = at && !at.out && at.ahead !== false ? at : null;
      const talk = glass.get('talk'), rows = Math.min(S.answers.y, S.foot - (glass.get('answers')?.height() ?? 0)); // the rows' top
      const spare = !lock || leaves(S, lock, talk?.size(), rows); // the other column: the bubble can do without it
      let over = Boolean(lock) && !aside && !(spare && (tight || talk?.raised())); // raised: at once, not when the view has got there
      const fit = () => {
        const width = `${Math.round((card && !over ? BESIDE : WIDE) * S.u)}px`;
        if (block.inner.style.width !== width) { block.inner.style.width = width; stale = true; }
        if (stale) measure();
      };
      fit();
      // no room over the thing: beside it until there is room to spare, so that it does not jump to and fro
      if (lock) tight = lock.y - (lock.r ?? 0) - S.gap - size[1] < S.top + (tight ? S.px(60) : 0);
      if (over && tight && spare) {
        over = false;
        fit();
      }
      let beside = Math.max(S.other.y, Math.min(S.rows.y + S.px(90), rows - size[1] - S.gap));
      if (lock) { // the column does not know faces at this strength: under the thing, as far as the rows let it
        const r = .75 * (lock.r ?? 0), x = glass.dir === 'rtl' ? S.left : S.right - size[0];
        if (lock.x + r > x && lock.x - r < x + size[0] && lock.y + r > beside && lock.y - r < beside + size[1]) {
          beside = Math.max(beside, Math.min(Math.ceil(lock.y + r + S.gap), rows - size[1]));
        }
      }
      return [{ id: 'contest', w: size[0], h: size[1], strength: STRENGTH.answers, ...(over ? { side: 'world', how: 'over', ref: card.about } : { side: 'end', y: beside }) }];
    },
    put(boxes) {
      if (!block || !('contest' in boxes)) return;
      if (!boxes.contest && card?.about) aside = true; // no place over the lock: beside it from now on
      kit.at(block, boxes.contest);
    },
    frame(t) {
      if (run) move(t);
      if (springs) {
        springs.at ??= t + (glass.calm ? 0 : SPRING);
        if (t >= springs.at) { open(springs.lock); springs = null; }
      }
    },
    probe: () => ({}),
    size() { if (block && !card) size = kit.measure(block); },
    end() {
      endRoll();
      drop();
    },
  };
}
