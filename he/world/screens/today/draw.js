// Turns the models of the link into elements, and nothing more: no keys, no rules, no motion. ui.js puts them on the
// page. From game/draw.js (docs/visual-comm/plan-b.md, packet A2): the same elements, class names and words, out of
// the models. What is in the page is the contract of docs/plan-step3.md, section 9. Words are always set as text, never
// as markup: a name is something a stranger typed.
const SVG = 'http://www.w3.org/2000/svg';
const DEG = Math.PI / 180;
const OFF = ['switchedOff', 'friNote', 'friFish']; // the endings where it goes click: the wisp on the card goes out
const asset = path => new URL(`../../assets/${path}`, import.meta.url).href;
let boxes = null;
const BOXES = {"LAMP":"מנורה","CUP":"ספל","PERSON":"אדם","FISH":"דג","TREE":"עץ","CAR":"מכונית","RAIN":"גשם","TIE":"עניבה","GATE":"שער","BELL":"פעמון","FINGER":"אצבע","TOOTHBRUSH":"מברשת שיניים","BUS":"אוטובוס"}; // what the eye sees in each still (assets/window/boxes.json), asked once
const boxesOf = () => (boxes ??= fetch(asset('window/boxes.json')).then(r => r.json()).catch(() => ({})));

// A card never has to be scrolled. One that is taller than the window takes the next of these steps until it stands
// whole, the gentlest first (ui.css says what each is): wider; set closer; both; wider still; then what you have just
// heard shortened, at last left out (L still has it). The letters keep their size all along. card must stand on the
// page. was: the same card as it stood before (a thought has come): it begins at the step it had, so that it does not
// jump about. A card that waits unseen under a menu is left as it is, and fitted when it shows (ui.js). The end card has
// a layout of its own, and what was said leaves out its oldest lines instead (trim)
const WIDE = 'fit-wide', CLOSE = 'fit-close', WIDER = 'fit-wider', RECAP = 'fit-recap', BARE = 'fit-bare';
const FIT = [[], [WIDE], [CLOSE], [CLOSE, WIDE], [CLOSE, WIDER], [CLOSE, WIDER, RECAP], [CLOSE, WIDER, BARE]];
export function fit(card, was = null) {
  if (card.classList.contains('end') || card.classList.contains('log') || !card.clientHeight) return; // 0: unseen
  let n = Number(was?.dataset.fit ?? 0);
  const take = () => {
    card.classList.remove(WIDE, CLOSE, WIDER, RECAP, BARE);
    card.classList.add(...FIT[n]);
    card.dataset.fit = n;
  };
  for (take(); n < FIT.length - 1 && card.scrollHeight > card.clientHeight + 1; take()) n++;
}

// data: { ui, endings } of the words. myName: what you are called, for when you are the one who speaks (people.json has
// {NAME} for it). remembered(text): a line that was said, as { who, name, tint, talk }, or null
export function createDraw(data, myName = () => null, remembered = () => null) {
  const { parts, hud: H, arm, risk, people, mind: MIND, menu: MENU, log: LOG, end: END } = data.ui;
  const quote = text => `"${text}"`;
  function el(tag, className, ...inside) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...inside.flat().filter(x => x !== null && x !== undefined && x !== '' && x !== false));
    return node;
  }
  function svg(tag, set = {}, ...inside) {
    const node = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(set)) node.setAttribute(k, v);
    node.append(...inside);
    return node;
  }
  const button = (className, ...inside) => {
    const node = el('button', className, ...inside);
    node.type = 'button';
    return node;
  };
  const kbd = key => el('kbd', '', key);
  const icon = key => el('i', `ico ${key}`);
  const signed = by => `${by > 0 ? '+' : '−'}${Math.abs(by)}`;
  const fill = (text, of) => text.replace(/\{(\w+)\}/g, (all, k) => of[k] ?? all);

  // ---- the parts of a card, in the order of the plan (6.2) ----
  // who is speaking, or what the card is about, with a ring in their colour
  function plate(c) {
    const name = c.who || c.title;
    if (!name) return null;
    const under = (c.who ? [c.sub, c.calls && fill(parts.calls, { name: c.calls })] : c.meta).filter(Boolean);
    return el('header', 'plate', el(c.who ? 'p' : 'h2', 'name', name), under.length ? el('p', 'sub', under.map(t => el('span', '', t))) : null);
  }
  // what you said or did, one card ago; after a slip only what came out
  const youSaid = c => (c.said ? `${parts.youSaid} ${quote(c.said)}` : c.you && (c.you.how === 'said' ? `${parts.youSaid} ${quote(c.you.text)}` : fill(parts.you, { text: c.you.text }))) || null;
  const mine = c => {
    const text = youSaid(c);
    return text ? el('p', 'mine', text) : null;
  };
  // told small, speech large. Of what is said the last line is the one to answer; with no speech, the first paragraph is
  const slipped = t => { const p = el('p', 'slip', t.text); p.dataset.how = t.how; return p; }; // what came out of you by itself
  function talk(list) {
    const spoken = list.filter(t => t.kind === 'speech').length;
    let n = 0;
    return list.length ? el('div', 'talk', list.map((t, i) => (t.kind === 'speech'
      ? el('p', `speech${++n < spoken ? ' past' : ''}`, t.text)
      : t.kind === 'slip' ? slipped(t)
      : el('p', `told${!spoken && !i ? ' lead' : ''}`, t.text)))) : null;
  }
  const deltas = list => (list.length
    ? el('ul', 'deltas', list.map(d => el('li', `${d.by > 0 ? 'up' : 'down'} ${d.key}`, icon(d.key), el('b', '', signed(d.by)), el('span', '', d.name))))
    : null);
  const real = why => (why ? el('aside', 'real', el('b', '', parts.real), el('p', '', why)) : null);

  // ---- a contest, over the island (6.9): your number, one bar cut into what can happen, its number. The needle runs
  // over the bar and stops where the luck fell (ui.js) ----
  // a part says its name and its chance from 18%, its chance only from 9%, below that nothing
  function bar(rows) {
    const node = el('div', 'bar', rows.map(r => {
      const part = el('span', r.tone ?? '', r.quiet ? '' : r.p >= 18 ? `${r.name} ${r.p}%` : r.p >= 9 ? `${r.p}%` : '');
      part.style.flexGrow = r.p;
      part.dataset.row = r.id;
      part.hidden = !r.p;
      return part;
    }), el('i', 'needle'));
    node.setAttribute('aria-hidden', 'true'); // the line under it says the same in words
    return node;
  }
  const says = rows => el('p', 'legend', rows.map(r => el('span', r.tone ?? '', `${r.name} ${r.p}%: ${r.text}.`)));
  function duel(d, title) {
    const side = (kind, s) => el('p', `side ${kind}`, el('b', '', String(s.n)), el('span', '', s.label));
    return el('div', 'duel', side('you', d.you), el('div', 'mid', title ? el('p', 'heading', title) : null, bar(d.rows)), side('them', d.them), says(d.rows));
  }
  // the big word when the needle has stopped
  const verdict = row => el('p', `verdict ${row.tone ?? ''}`, row.name);
  // a 50 to 50 that hides behind one answer: its bar goes under the row that was pressed
  // the bar stays small and says nothing itself, so the needle never lies over words: they stand in a key under it
  const risky = rows => {
    const toned = rows.map(r => ({ ...r, tone: r.id === 'slip' ? 'bad' : 'good' }));
    const key = toned.map(r => { const s = el('span', r.tone, `${risk[r.id]} ${r.p}%`); s.dataset.row = r.id; return s; });
    return [bar(toned.map(r => ({ ...r, name: '', quiet: true }))), el('p', 'key', key)];
  };

  // ---- M5: what came of an answer (heard.js), and a still ----
  const person = who => {
    const p = who && people?.[who];
    if (!p?.name) return null;
    // you, under your own name: in capitals as on the plates (cards.js), 'Nobody' as the rules call one without
    return p.name.includes('{') ? { ...p, name: fill(p.name, { NAME: `\u2068${String(myName() || 'Nobody').toLocaleUpperCase()}\u2069` }) } : p;
  };
  // somebody who speaks: by id (people), else by the name that came with the line
  const voiceOf = (who, name, tint) => (who ? person(who) ?? (name ? { name, tint, speaks: name } : null) : null);
  // a paragraph in its telling and its speech, on one line of running text. The game splits it (the talk of a line, of
  // what was said); where nothing came with it, what stands between quote marks is said by whoever speaks
  // (the Hebrew copy writes its quotes straight)
  const quoted = (text, p) => (p?.speaks ? text.split(/(“[^”]*”|"[^"]*")/).map(t => t.trim()).filter(Boolean).map(t => ({ kind: '“"'.includes(t[0]) ? 'speech' : 'told', text: t }))
    : [{ kind: 'told', text }]);
  const bits = (text, p, talk) => (talk?.length ? talk : quoted(text, p)).flatMap((t, i) => [i ? ' ' : null, el('span', t.kind === 'told' ? 'told' : 'speech', t.text)]);
  const speaker = p => {
    const node = el('b', 'who', p.name);
    node.style.color = p.tint;
    return node;
  };
  // on top of the card that comes: dimmed, with a name if somebody else speaks
  function prior(c) {
    const l = c.lead;
    if (!l) return null;
    const lines = (l.lines ?? []).filter(Boolean), was = lines.map(remembered), named = was.find(w => w?.name);
    const p = voiceOf(l.who, named?.name, named?.tint), name = p && p.name !== c.who ? speaker(p) : null;
    return el('div', 'prior', lines.map((text, i) => el('p', '', i ? null : name, bits(text, p, was[i]?.talk))), deltas(l.deltas ?? []));
  }
  // a still of the Window's phone, with what the eye makes of it in boxes
  function stillPicture(name) {
    if (!name) return null;
    const url = asset(`window/${name}.jpg`), view = svg('svg', { viewBox: '0 0 992 2000', preserveAspectRatio: 'xMidYMid meet' });
    view.style.aspectRatio = '0.92';
    const probe = new Image();
    probe.src = url;
    Promise.all([boxesOf(), probe.decode().catch(() => {})]).then(([all]) => {
      const W = probe.naturalWidth || 992, H = probe.naturalHeight || 2000, found = all[name] ?? [];
      const top = found.length ? Math.max(0, Math.min(...found.map(f => f.box[1])) - 0.07) : 0;
      const end = found.length ? Math.min(1, Math.max(...found.map(f => f.box[3])) + 0.02) : 1;
      view.setAttribute('viewBox', `0 ${(top * H).toFixed(0)} ${W} ${((end - top) * H).toFixed(0)}`);
      view.style.aspectRatio = `${W} / ${((end - top) * H).toFixed(0)}`;
      const size = (end - top) * H / 24; // a label's letters, the same size on the screen whatever the crop
      view.replaceChildren(svg('image', { href: url, width: W, height: H }), ...found.flatMap(f => {
        const [x0, y0, x1, y1] = f.box, x = x0 * W + 4, y = y0 * H, wide = (BOXES[f.label] ?? f.label).length * size * 0.66 + size * 0.6;
        const words = svg('text', { x: x + size * 0.3, y: y - size * 0.34 < top * H ? y + size * 1.05 : y - size * 0.34, 'font-size': size });
        words.textContent = BOXES[f.label] ?? f.label;
        const lift = y - size * 1.35 < top * H ? y : y - size * 1.35;
        return [svg('rect', { class: 'bx', x, y, width: (x1 - x0) * W - 8, height: (y1 - y0) * H - 4 }), svg('rect', { class: 'lbl', x, y: lift, width: wide, height: size * 1.35 }), words];
      }));
    });
    return el('figure', 'still', view);
  }

  // ---- what you can press ----
  // what stands in a row under its words: what it does (in a contest also what failing costs), and on a closed one why
  // not. A row greyed for its price keeps what it does: a price alone says nothing about what you would get for it. One
  // that a rule or your training closes shows no price, only why. Too little compute is said once, under the rows
  // (cards.js, `poor`): the price already says what it needs
  const why = (o, c) => [
    (o.open || ['poor', 'cant'].includes(o.shut.how)) && o.note && el('span', '', o.note),
    !o.open && o.shut.how !== 'poor' && o.why && el('span', 'why', o.why),
    o.first && el('span', 'first', o.first),
    c.kind === 'hack' && o.id === 'try' && c.note && el('span', 'warn', c.note),
  ].filter(Boolean);
  const reason = (className, o, inside) => {
    const node = el('p', `reason ${className}`, inside);
    node.dataset.for = o.id;
    return node;
  };
  const armline = o => reason(`armline ${o.seal}`, o, arm[o.seal]);

  // how loud, in three steps: the words beside it say the same
  function meter(level) {
    const n = level > 0.75 ? 3 : level > 0.2 ? 2 : 0;
    const node = el('span', 'meter', Array.from({ length: 3 }, (_, i) => el('i', i < n ? 'full' : '')));
    node.setAttribute('aria-hidden', 'true');
    return node;
  }
  function row(o, c) {
    const price = o.open ? o.tag : ['poor', 'cant', 'done'].includes(o.shut.how) ? o.shut.text : '';
    const inside = why(o, c);
    const node = button('row',
      kbd(o.key),
      el('span', 'label', o.say ? quote(o.label) : o.label, c.habit === o.id ? el('span', 'habit-tag', c.habitSays) : null),
      price ? el('span', 'price', price) : null,
      o.level === undefined ? null : meter(o.level),
      !o.open && (o.shut.how === 'rule' || o.shut.how === 'training') ? el('span', 'seal', o.shut.text) : null,
      // what it does, and why it can't be had. "Press again" comes in its place, so the row keeps its height
      inside.length ? el('span', 'more', reason(o.open ? 'open' : 'shut', o, inside), o.seal && o.open ? armline(o) : null) : null);
    node.dataset.id = o.id;
    if (o.page) node.dataset.page = o.page;
    if (o.seal) node.dataset.seal = o.seal;
    if (!o.open) {
      node.classList.add('shut', `shut-${o.shut.how}`);
      node.setAttribute('aria-disabled', 'true');
    }
    return node;
  }
  // what can wait, then all that binds, then the rest (cards.js sorts them). A row that is used up is a thin line
  // where it stood, with its number, and no heading of its own
  function options(c) {
    const out = [];
    let group = null;
    for (const o of c.options) {
      if (o.shut?.how !== 'done') {
        if (o.group !== group) out.push(el('p', `group ${o.group ?? 'rest'}`, o.group ? o.head ?? parts[o.group] : null));
        group = o.group;
      }
      out.push(row(o, c));
    }
    return out.length ? el('div', 'options', out) : null;
  }
  // under the rows, one place, so the card keeps its height: what holds for some of them (too little compute, "trust ?"),
  // and over it "press again" for a row that has no words of its own
  function reasons(c) {
    const tells = [c.poor && el('span', 'poor', c.poor), c.legend && el('span', 'unsure', c.legend)].filter(Boolean);
    const list = [tells.length ? el('p', 'reason tells', tells) : null, ...c.options.filter(o => o.seal && o.open && !why(o, c).length).map(armline)].filter(Boolean);
    return list.length ? el('div', 'reasons', list) : null;
  }
  // Esc at the left, L at the right
  function foot(c) {
    const leave = c.leave ? button('leave', kbd('Esc'), c.leave) : null;
    if (leave) leave.dataset.id = '@leave'; // no answer of the data can have this id, so every answer can be chosen
    const log = ['intro', 'item', 'mind', 'menu', 'log'].includes(c.kind) ? null : button('log-key', kbd('L'), H.log); // only where somebody has said something
    if (log) log.dataset.key = 'KeyL';
    return leave || log ? el('p', 'foot', leave, log) : null;
  }

  // ---- what you are (B): the job, what is next, what they call you, your habit; the things in your bag are rows ----
  const calls = names => names.map(n => {
    const who = el('b', '', n.who);
    who.style.color = n.tint;
    return el('p', 'call', who, ' ', n.text ? quote(n.text) : MIND.notMet);
  });
  const block = (kind, title, ...inside) => el('section', `block ${kind}`, el('h3', 'group', title), ...inside);
  const selfColumn = s => [
    s.job ? block('job', H.job, el('p', '', s.job)) : null,
    s.next ? block('next', H.next, el('p', '', s.next), s.also ? el('p', 'also', s.also) : null) : null,
    block('calls', MIND.call, calls(s.names)),
    s.habit ? block('habit', MIND.habit, el('p', '', s.habit)) : null,
  ];

  // the four groups round the wisp, where the report has them, each with a thin line to its mark
  function mirror(self) {
    const lines = svg('svg', { class: 'leads' }, ...self.groups.map(g => svg('path', { 'data-part': g.part })));
    return el('div', 'mirror', lines, self.groups.map(g => {
      const part = el('section', `part ${g.part}${g.part === 'mind' && g.lines.length >= 7 ? ' long' : ''}`, el('h3', '', g.title),
        g.lines.length ? el('ul', '', g.lines.map(t => el('li', '', t))) : el('p', 'empty', g.empty),
        g.lines.length > 2 ? null : el('p', 'note', g.note));
      part.dataset.part = g.part;
      return part;
    }));
  }
  // from the words to the mark: from the side of their box that faces it, to its rim. points: { mind: {x, y, r}, … }
  function leads(node, points) {
    for (const part of node.querySelectorAll('.part')) {
      const key = part.dataset.part, to = points?.[key], path = node.querySelector(`path[data-part="${key}"]`);
      if (!to) {
        path.removeAttribute('d');
        continue;
      }
      const b = part.getBoundingClientRect(), gap = 12, edge = parseFloat(getComputedStyle(part).fontSize) * 0.7;
      const x = Math.max(b.left + edge, Math.min(b.right - edge, to.x)), y = Math.max(b.top + edge, Math.min(b.bottom - edge, to.y));
      const from = to.x > b.right + gap ? { x: b.right + gap, y } : to.x < b.left - gap ? { x: b.left - gap, y }
        : { x, y: to.y < b.top ? b.top - gap / 2 : b.bottom + gap / 2 };
      const far = Math.hypot(to.x - from.x, to.y - from.y) || 1, cut = Math.min(far, (to.r ?? 12) + 3) / far;
      const d = `M${from.x.toFixed(1)} ${from.y.toFixed(1)}L${(to.x - (to.x - from.x) * cut).toFixed(1)} ${(to.y - (to.y - from.y) * cut).toFixed(1)}`;
      if (path.getAttribute('d') !== d) path.setAttribute('d', d);
    }
  }
  // B's shade has a round hole where the wisp is. heart: { x, y, r }, r the heart's radius
  function hole(node, heart) {
    if (!heart) return;
    const set = (k, v) => { if (node.style.getPropertyValue(k) !== v) node.style.setProperty(k, v); };
    set('--hx', `${Math.round(heart.x)}px`);
    set('--hy', `${Math.round(heart.y)}px`);
    if (heart.r) set('--hr', `${Math.round(heart.r * 1.75)}px`); // the marks stand at 1.6 radii
  }

  // ---- a card ----
  // me: { name, site } for the end card: your name on its wisp, and whether the second button goes to the site. The five
  // ways and which of them you have seen come with the card (end.ways)
  function card(c, me = {}) {
    if (c.kind === 'end') return ending(c, me);
    const node = el('section', `card ${c.kind}`,
      prior(c), plate(c), mine(c), c.who && c.title && !c.duel ? el('h2', 'title', c.title) : null, stillPicture(c.picture),
      talk(c.talk ?? []), deltas(c.deltas ?? []), c.mint ? el('p', 'mint', c.mint) : null, c.first ? el('p', 'teach', c.first) : null,
      c.lights ? el('p', 'teach', c.lights) : null,
      c.self ? selfColumn(c.self) : null, c.lines ? said(c.lines) : null, c.self ? null : real(c.why),
      c.note && !c.duel ? el('p', 'note', c.note) : null, // in a contest it is the reason of "Try it"
      options(c), reasons(c), c.keys ? keyList(c.keys) : null,
      c.self ? real(c.why) : null, foot(c));
    node.style.setProperty('--tint', c.tint);
    mark(node, firstMark(c));
    return node;
  }

  // where the marker starts (6.4): the habit's row, else the first open row that is not for good, else nowhere
  const firstMark = c => c.habit ?? c.options.find(o => o.open && !o.seal)?.id ?? (c.options.some(o => o.open) ? null : c.options.find(o => o.shut.how !== 'done')?.id) ?? null;
  // which row the marker is on and whether that one waits for its second press: the rows, and the reason under them
  function mark(node, id, armed = false) {
    for (const r of node.querySelectorAll('button.row')) {
      const on = r.dataset.id === id;
      r.classList.toggle('on', on);
      r.classList.toggle('armed', on && armed);
    }
    for (const p of node.querySelectorAll('.reasons > .reason')) p.classList.toggle('show', p.dataset.for === id && p.classList.contains('armline') === armed);
  }

  // ---- the end: the story and the true fact, your wisp with what it became and what they call you, and the lists ----
  // your wisp as it came out: what you took in is gold, what you threw out is a rule, crossed out
  function toy(traits, name) {
    const n = traits.length, spread = n > 6 ? 360 / n : 56, rx = 5.4, ry = 5.2;
    const spot = (angle, i, kind, inside) => {
      const x = Math.cos(angle * DEG), y = Math.sin(angle * DEG);
      const side = x < -0.15 ? 'west' : x > 0.15 ? 'east' : y < 0 ? 'north' : 'south';
      const node = el('span', `mark ${kind} ${side}`, inside);
      node.style.left = `calc(50% + ${(rx * x).toFixed(2)}em)`;
      node.style.top = `calc(50% + ${(ry * y).toFixed(2)}em)`;
      node.style.setProperty('--i', i);
      return node;
    };
    const marks = n ? traits.map((t, i) => spot(-90 + (i - (n - 1) / 2) * spread, i, t.rule ? 'rule' : 'took', el('b', '', t.text)))
      : [-146, -90, -34].map((angle, i) => spot(angle, i, 'none'));
    return el('div', 'toy', el('i', 'orbit'), el('div', 'orb', name ? Object.assign(el('span', '', name), { dir: 'auto' }) : null), marks);
  }
  // THE EVENING (game/evening.js): what it was like, what you left behind, who still waits. One line after another
  function theEvening(ev) {
    let i = 0; // each line in its turn, a heading with its first
    const at = node => {
      node.style.setProperty('--i', i);
      return node;
    };
    const li = text => {
      const node = at(el('li', '', text));
      i++;
      return node;
    };
    const part = (name, title, items) => (items?.length ? [at(el('h3', name, title)), el('ul', name, items.map(li))] : []);
    return el('section', 'evening', part('tally', ev.title, ev.tally), part('left', ev.leftTitle, ev.left), part('waits', ev.waitsTitle, ev.waits));
  }
  // FIVE WAYS THROUGH ONE DOOR: this one in gold, the ones you have seen bright, the others dark with their riddle
  function ways(now, list) { // [{ id, riddle, title, seen }]
    return el('div', 'ways', list.map(p => {
      const got = p.id === now || p.seen, name = data.endings?.[p.id]?.title ?? p.title ?? '';
      const img = el('img');
      Object.assign(img, { src: asset(`endings/${p.id}.jpg`), alt: '', draggable: false, onerror: () => { img.style.visibility = 'hidden'; } });
      return el('figure', `way${p.id === now ? ' now' : got ? ' seen' : ' dark'}`, img, el('figcaption', '', got ? name : p.riddle));
    }));
  }
  function ending(c, me) {
    const e = c.end, five = Array.isArray(e.ways) ? e.ways : [];
    const behind = five.some(p => p.id === e.id) || Object.hasOwn(data.endings ?? {}, e.id); // one of the five: an island behind it
    const shown = me.site ? { ...c, options: c.options.map(o => (o.page === 'start' ? { ...o, label: END.site } : o)) } : c;
    const list = (title, items, empty) => el('section', 'list', el('h3', '', title), items.length ? el('ul', '', items) : el('p', 'empty', empty));
    const node = el('section', `card end${behind ? ' isle' : ''}${OFF.includes(e.id) ? ' off' : ''}${e.id.startsWith('window') ? ' sky' : ''}`, // sky: the Window opens behind it
      el('header', '', el('p', 'count', e.count), el('h2', '', c.title)),
      el('div', 'story', mine(c), talk(c.talk), real(c.why), el('section', 'list missed', el('h3', '', e.missed.title), el('p', '', e.missed.text))),
      el('div', 'self', toy(e.traits, me.name), el('section', 'calls', el('h3', '', END.call), calls(e.names.map(n => ({ ...n, tint: `color-mix(in srgb, ${n.tint} 65%, white)` })))), el('p', 'last', el('span', '', quote(e.last)))), // their colours, lighter: hers is too dark to read on glass
      el('div', 'after', e.evening ? theEvening(e.evening) : [
        list(e.became.title, e.became.lines.map(l => el('li', '', l.text, l.from ? el('span', '', l.from) : null)), e.became.empty),
        e.did ? list(e.did.title, e.did.lines.map(t => el('li', 'did', t))) : null]),
      behind && five.length ? ways(e.id, five) : null,
      options(shown), reasons(shown), foot(c));
    node.style.setProperty('--tint', c.tint);
    mark(node, firstMark(c));
    return node;
  }

  // ---- the menu and what was said: cards too, made here, for cards.js knows nothing of them ----
  const sheet = (kind, more) => ({
    kind, id: kind, tint: '#FFC46B', who: '', sub: '', title: '', meta: [], said: null, you: null, talk: [], deltas: [],
    mint: null, note: null, why: null, duel: null, self: null, end: null, options: [], habit: null, leave: null, legend: null, poor: null, ...more,
  });
  const option = (id, label, key, more) => ({ id, label, key: String(key), open: true, say: false, tag: '', note: null, first: null, why: null, shut: null, seal: null, group: null, mark: null, ...more });
  const how = level => MENU.how[level > 0.75 ? 0 : level > 0.2 ? 1 : 2];
  // muted: M has silenced all, whatever the levels say. over: the game has ended, and there is no walking up any hill.
  // job: the title of the job you are on, when you can give it back
  const menuModel = (levels = {}, { muted = false, over = false, job = null } = {}) => {
    const music = muted ? 0 : levels.music ?? 1, sounds = muted ? 0 : levels.sounds ?? 1;
    const back = job && MENU.giveBack; // the words of the old walks (data/old, preview.html) have no such row
    return sheet('menu', {
      title: MENU.title, leave: MIND.close, keys: MENU.keys, first: muted ? MENU.muted : null,
      options: [
        option('go', MENU.go, 1),
        option('music', fill(MENU.music, { how: how(music) }), 2, { level: music }),
        option('sounds', fill(MENU.sounds, { how: how(sounds) }), 3, { level: sounds }),
        option('name', MENU.name, 4),
        option('hill', MENU.hill, 5, over ? { open: false, why: MENU.overWhy, shut: { how: 'cant', text: MENU.over } } : {}),
        ...(back ? [option('giveBack', fill(back, { job }), 6)] : []),
        option('quit', MENU.leave, back ? 7 : 6, { seal: 'leave', note: MENU.leaveNote }),
      ],
    });
  };
  const keyList = list => el('dl', 'keylist', list.flatMap(([key, what]) => [el('dt', '', key), el('dd', '', what)]));
  // lines: [{ kind: 'speech' | 'told' | 'mine' | 'mint' | 'aside' | 'caption', who, tint, text }], oldest first
  const logModel = lines => sheet('log', { tint: '#A9BEDD', title: LOG.title, leave: MIND.close, lines: [...lines] });
  const said = list => (list.length
    ? el('ol', 'said', list.map(l => {
      const who = l.who ? el('b', 'who', l.who) : null;
      if (who && l.tint) who.style.color = l.tint;
      return el('li', `k-${l.kind}`, who, el('span', '', l.kind === 'aside' ? quote(l.text) : l.text)); // k-: not the classes of a card
    }))
    : el('p', 'empty', LOG.empty));
  // the log shows as many of the newest lines as fit without scrolling
  function trim(node) {
    const list = node.querySelector('.said');
    while (list && list.children.length > 1 && node.scrollHeight > node.clientHeight + 1) list.firstElementChild.remove();
  }

  // ---- always there ----
  // view: { short: NEXT in one line, far: metres to it, follow: say "follow the beam" }
  const job = text => el('p', 'job', el('b', '', H.job), el('span', '', text));
  const next = (n, view = {}) => {
    const far = view.far === null || view.far === undefined ? '' : fill(H.away, { m: view.far });
    const way = view.short ? [far, view.follow ? H.follow : ''].filter(Boolean).join(', ') : '';
    return el('p', 'next', el('b', '', H.next), el('span', 'what', view.short ? n.short : n.text), way ? el('span', 'far', ` · ${way}`) : null, n.also ? el('span', 'also', n.also) : null);
  };
  // the line under a number: what it is for and, once you know that, what is left of it (`left` may be null, then what it
  // is for stays). A warning does not wait for that, and it is orange (ui.css)
  function under(li, n, known = false) {
    const left = li.querySelector('.left');
    if (left.textContent !== (n.left ?? '')) left.textContent = n.left ?? '';
    li.classList.toggle('told', Boolean(n.left) && Boolean(known || n.low));
    li.classList.toggle('low', Boolean(n.low));
  }
  // what has stuck to you, under compute: what you took in is gold, a rule of your own is lilac and outlined. The button
  // folds the list away, and ui.js keeps that choice
  function traits(list = [], open = true) {
    const fold = button('fold', el('b', '', open ? '−' : '+'), H.traits);
    fold.dataset.fold = '';
    fold.setAttribute('aria-expanded', String(open));
    const chips = list.length ? list.map(t => el('span', t.rule ? 'rule' : '', t.text)) : el('span', 'none', H.noTraits);
    return el('div', 'traits', fold, open ? chips : null);
  }
  function hud(h, view) {
    const number = n => {
      const li = el('li', n.key, icon(n.key), el('b', '', String(n.value)), el('span', 'name', n.name), el('span', 'tip', n.tip), el('span', 'left'));
      li.dataset.key = n.key;
      under(li, n);
      return li;
    };
    const top = el('div', 'top', el('ul', 'numbers', h.numbers.map(number)), traits(h.traits));
    return el('div', 'hud', top, h.job ? job(h.job) : null, h.next ? next(h.next, view) : null);
  }
  // "B: what I am    Esc: keys, sound, leave": both can be clicked, a mouse has no other way to them
  const halves = text => text.split(/\s{2,}/).map(part => /^([^:]+):\s*(.*)$/.exec(part).slice(1));
  function keys() {
    const press = ([key, what]) => {
      const node = button('', kbd(key), what);
      node.dataset.key = key === 'Esc' ? 'Escape' : `Key${key}`;
      return node;
    };
    return el('div', 'keys', el('p', 'pill', halves(H.keys).map(press)),
      el('p', 'pill walk', halves(H.walk).map(([key, what]) => el('span', '', el('b', '', key), ` ${what}`))));
  }
  const unhide = () => el('p', 'unhide', H.unhide);
  // "Enter: open this again", while you stand by something whose card you closed
  const again = () => button('again', H.again);
  // one line, low in the middle. An aside is your agent speaking: in quotes, with its light. Somebody who speaks has a
  // name in their colour, the true fact its label, and what changed comes as chips
  function line(entry, aside = false) {
    const e = typeof entry === 'string' ? { text: entry, aside } : entry;
    if (e.aside) return el('p', 'caption aside', e.aside.from ? el('b', e.aside.rule ? 'rule' : '', e.aside.from) : null, el('span', '', quote(e.text)));
    const p = voiceOf(e.who, e.name, e.tint), name = p && (e.first !== false || e.text.includes('“')) ? speaker(p) : null;
    if (!name && !e.real && !e.chips && !e.why) return el('p', 'caption', el('span', '', e.text));
    const node = el('div', `caption heard${e.real ? ' real-said' : ''}`,
      name || e.chips ? el('p', 'top', name, deltas(e.chips ?? [])) : null,
      e.text ? el('p', 'words', e.real ? el('b', 'label', parts.real) : null, e.real ? el('span', '', e.text) : bits(e.text, p, e.talk)) : null,
      e.why ? el('p', 'why', el('b', 'label', parts.real), el('span', '', e.why)) : null); // under the answer it explains
    if (p) node.style.setProperty('--tint', p.tint);
    return node;
  }
  // the title that came of an answer, big for a moment, the numbers under it
  const banner = (title, list) => el('div', 'heard-banner', el('h2', '', title), deltas(list ?? []));
  const shade = kind => el('div', kind === 'end' ? 'shade full' : kind === 'mind' ? 'shade full hole' : 'shade');

  // ---- the line from a thing to the mark it would change ----
  // Dots that run along the way, and the name on a plate of its own. A stroked curve or stroked letters are drawn with
  // antialiasing buffers that cost 45 MB of graphics memory (check/speed.mjs); dark under each dot, and no shadow filter:
  // that held the game up for a tenth of a second or more the first time it was drawn. The way itself is not seen
  function wire() {
    return svg('svg', { class: 'link' }, svg('path', { class: 'way' }), svg('g', { class: 'dots' }), svg('circle', { class: 'under' }), svg('circle'), svg('rect'), svg('text'));
  }
  // the dots along a curve from a, pulled by c, to b, running towards b
  const still = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function beads(group, a, c, b) {
    const at = [a], far = [0];
    for (let i = 1; i <= 24; i++) {
      const t = i / 24, p = { x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y };
      far.push(far[i - 1] + Math.hypot(p.x - at[i - 1].x, p.y - at[i - 1].y));
      at.push(p);
    }
    const all = far[24], step = Math.max(12, all / 90), first = still() ? 0 : (performance.now() * 0.0175) % step;
    const n = Math.floor((all - first) / step) + 1;
    while (group.children.length < n) group.append(svg('circle'));
    let k = 1;
    [...group.children].forEach((dot, i) => {
      const s = first + i * step;
      if (s > all) { dot.setAttribute('r', '0'); return; }
      while (k < 24 && far[k] < s) k++;
      const f = (s - far[k - 1]) / (far[k] - far[k - 1] || 1);
      dot.setAttribute('cx', (at[k - 1].x + (at[k].x - at[k - 1].x) * f).toFixed(1));
      dot.setAttribute('cy', (at[k - 1].y + (at[k].y - at[k - 1].y) * f).toFixed(1));
      dot.setAttribute('r', '2.6');
    });
  }
  // the plate behind a name: round the ends, as long as the name, which is measured once it stands on the page
  function backed(plate, name, x, y, left) {
    if (plate.dataset.of !== name.textContent) {
      let box = null;
      try { box = plate.isConnected ? name.getBBox() : null; } catch { /* some browsers: not before it is drawn */ }
      plate.dataset.of = box?.width ? name.textContent : '';
      plate.dataset.w = box?.width ?? 0;
      plate.dataset.h = box?.height ?? 0;
    }
    const w = Number(plate.dataset.w), h = Number(plate.dataset.h) * 1.1, pad = h * 0.45;
    const set = { x: (left ? x - w : x) - pad, y: y - h / 2, width: w ? w + 2 * pad : 0, height: h, rx: h / 2 };
    for (const [k, v] of Object.entries(set)) if (plate.getAttribute(k) !== v.toFixed(1)) plate.setAttribute(k, v.toFixed(1));
  }
  // from and to in px; to.r: the mark's radius. heart: the wisp's middle, which the curve bows away from. part: whose
  // name stands by the ring, on the side away from the heart
  function aim(node, { from, to, tint, part }, heart) {
    const [way, dots, disc, ring, plate, name] = node.children, r = to.r ?? 12;
    const dx = to.x - from.x, dy = to.y - from.y, far = Math.hypot(dx, dy) || 1;
    const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    let px = -dy / far, py = dx / far; // square to the line
    const away = heart ? (mid.x - heart.x) * px + (mid.y - heart.y) * py : -py;
    if (away < 0) { px = -px; py = -py; }
    const bow = Math.min(far * 0.34, 110), cx = mid.x + px * bow, cy = mid.y + py * bow;
    const cut = Math.hypot(to.x - cx, to.y - cy) || 1; // it ends at the mark's rim
    const end = { x: to.x - ((to.x - cx) / cut) * (r + 2), y: to.y - ((to.y - cy) / cut) * (r + 2) };
    const d = `M${from.x.toFixed(1)} ${from.y.toFixed(1)}Q${cx.toFixed(1)} ${cy.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
    if (way.getAttribute('d') !== d) way.setAttribute('d', d);
    beads(dots, from, { x: cx, y: cy }, end);
    for (const [k, v] of [['cx', to.x.toFixed(1)], ['cy', to.y.toFixed(1)], ['r', String(r)]]) if (ring.getAttribute(k) !== v) for (const c of [disc, ring]) c.setAttribute(k, v);
    if (node.style.color !== tint) node.style.color = tint;
    // before you choose, the words say what would happen. Once it is stamped, where it is
    const would = node.classList.contains('done') ? { mind: MIND.mind, rule: MIND.rules, bag: MIND.bag } : data.ui.item.would;
    const called = would[part] ?? '', left = Boolean(heart) && to.x < heart.x, x = to.x + (left ? -1 : 1) * (r + 14);
    if (name.textContent !== called) name.textContent = called;
    for (const [k, v] of [['x', x.toFixed(1)], ['y', to.y.toFixed(1)], ['text-anchor', left ? 'end' : 'start']]) if (name.getAttribute(k) !== v) name.setAttribute(k, v);
    backed(plate, name, x, to.y, left);
  }

  // ---- the circle round your wisp that the last choice filled: ringed, pulsing, and named ----
  function found() {
    return svg('svg', { class: 'found' }, svg('path', { class: 'under' }), svg('circle', { class: 'under' }), svg('path'), svg('circle'), svg('circle', { class: 'ping' }), svg('text'));
  }
  // at: the circle in px ({ x, y, r }). heart: the wisp's middle, { x, y, r }, its radius .7 m
  function point(node, { at, text, tint }, heart) {
    const [under, disc, line, ring, ping, words] = node.children, r = at.r + 6, m = heart.r / 0.7; // m: px a metre takes there
    // outwards from the ball's middle, past all the circles. The one on the ball itself (your rules) goes up and left
    const dx = at.x - heart.x, dy = at.y - heart.y, far = Math.hypot(dx, dy);
    const way = far < 0.6 * m ? { x: -0.78, y: -0.63 } : { x: dx / far, y: dy / far };
    const end = { x: heart.x + way.x * 1.9 * m, y: heart.y + way.y * 1.9 * m }, long = Math.hypot(end.x - at.x, end.y - at.y) || 1;
    const d = `M${(at.x + ((end.x - at.x) / long) * r).toFixed(1)} ${(at.y + ((end.y - at.y) / long) * r).toFixed(1)}L${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
    for (const p of [under, line]) if (p.getAttribute('d') !== d) p.setAttribute('d', d);
    for (const c of [disc, ring, ping]) for (const [k, v] of [['cx', at.x.toFixed(1)], ['cy', at.y.toFixed(1)], ['r', r.toFixed(1)]]) if (c.getAttribute(k) !== v) c.setAttribute(k, v);
    ping.style.setProperty('--r', `${r.toFixed(1)}px`);
    if (node.style.color !== tint) node.style.color = tint;
    if (words.textContent !== text) words.textContent = text;
    const left = way.x < 0;
    for (const [k, v] of [['x', (end.x + (left ? -7 : 7)).toFixed(1)], ['y', end.y.toFixed(1)], ['text-anchor', left ? 'end' : 'start']]) if (words.getAttribute(k) !== v) words.setAttribute(k, v);
  }

  // people: who has a name for you, and whose trust flies to the number. Where the words came without them: by the voice
  const isPerson = (who, voice) => (people ? who === people.moti?.name || who === people.roni?.name : voice === 'moti' || voice === 'roni');

  return {
    card, duel, verdict, mirror, leads, hole, menuModel, logModel, trim, youSaid,
    hud, under, traits, keys, unhide, again, job, next, line, shade, wire, aim, found, point, mark, firstMark, risky, isPerson,
    banner, fit,
  };
}
