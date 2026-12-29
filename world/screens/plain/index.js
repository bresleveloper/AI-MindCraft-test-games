// A SET FOR A CONTROLLER (docs/visual-comm/plan-b.md, packet X1): a second, small design for the first island, and the proof that a set needs nothing but
// api/ and its own folder. Text at the edges; the stick and buttons of a "standard" controller (navigator.getGamepads); its own names for caps, own words.
import { API } from '../../api/link.js';
import own from './words/plain.json' with { type: 'json' };

export const WORLDS = ['home']; // in any other world today's set takes its place
// the buttons of a standard controller, by number. 4 to 7: LB RB LT RT. 12 to 15: the d-pad
const A = 0, B = 1, X = 2, Y = 3, BACK = 8, START = 9, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15, VERBS = [[4, 'ping'], [5, 'dash'], [6, 'grab'], [7, 'call']];
const DEAD = 0.25; // a stick at rest is never quite at 0
const STATES = 'title warning failed curtain ask first hud goal near line card roll over job desk film rule sprint dark'.split(' ');
const NEWS = { // the moments it shows, and what each has to say
  place: m => [m.name, m.sub], touch: m => [m.text], banner: m => [m.title, m.lead, ...m.lines],
  radio: m => [m.name ?? m.who, m.text], cannot: m => [m.text], trait: m => [m.text],
};
const CSS = `
.pl { position: fixed; inset: 0; pointer-events: none; color: #F4FBFF; font: clamp(16px, 2.4vh, 26px)/1.35 Bahnschrift, system-ui, sans-serif; }
.pl > div { position: absolute; max-width: 30vw; } .pl > div > div { width: fit-content; margin: .15em 0; padding: .1em .6em; border-radius: .3em; background: rgba(5, 12, 34, .82); }
.pl-left { top: 2vh; inset-inline-start: 2vw; } .pl-low { bottom: 2vh; inset-inline-start: 2vw; } .pl > .pl-shade { inset: 0; max-width: none; opacity: 0; }
.pl-top, .pl-foot { left: 50%; transform: translateX(-50%); width: max-content; } .pl-top { top: 2vh; } .pl-foot { bottom: 2vh; }
.pl > .pl-side { top: 50%; inset-inline-end: 2vw; transform: translateY(-50%); max-width: min(28em, 42vw); max-height: 94vh; overflow: auto; }
.pl > .pl-sheet { inset: 0; max-width: none; display: flex; flex-direction: column; justify-content: safe center; overflow: auto; background: rgba(5, 12, 34, .88); pointer-events: auto; }
.pl > .pl-sheet:empty { display: none; } .pl .pl-top > div, .pl .pl-foot > div, .pl .pl-sheet > div { margin-inline: auto; }
.pl .pl-head { font-size: 1.25em; font-weight: 700; color: #FFD48A; } .pl .pl-dim { opacity: .8; }
.pl .pl-pick { border: 2px solid #4A5B88; cursor: pointer; pointer-events: auto; } .pl .pl-on { border-color: #FFC46B; background: #3A2A10; } .pl .pl-shut { opacity: .55; }`;

export function create(root, link, { dir = 'ltr' } = {}) {
  const make = (inside, className) => Object.assign(inside.appendChild(document.createElement('div')), { className });
  const page = Object.assign(make(root, 'pl'), { dir });
  page.appendChild(document.createElement('style')).textContent = CSS;
  const place = Object.fromEntries(['shade', 'left', 'top', 'low', 'foot', 'side', 'sheet'].map(name => [name, make(page, `pl-${name}`)]));
  const s = {}, news = [], shown = {}, made = {}; // s: the states as they stand. made: what stands in each place, [row, element]
  let list = [], listed = '', sel = 0, now = 0, menu = false, connected = false, held = [], pushed = 0;
  let walked = '0,0', leaping = false, looking = false, pointed = null, aside = false, covered = '', answering = false;
  // the game's words and this set's own: {jump} and the like become the name of the button
  const say = (text, data = {}) => String(text ?? '').replace(/\{(\w+)\}/g, (all, key) => data[key] ?? own.caps[key] ?? all);
  const row = (text, cls = '', more = {}) => ({ t: say(text), cls, ...more });
  const boxOf = el => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); };
  // → what can be chosen just now: { id or go, label, more, key, open, does, act(by) }
  function choices() {
    const { warning, title, ask, card } = s, start = (go, label, more, door, resume) => ({ go, label, more, does: 'start', act: () => link.send('start', { door, resume }) });
    if (warning) return warning.anyway ? [{ go: 'anyway', label: own.anyway, does: 'warning', act: () => link.send('warning', { go: true }) }] : [];
    if (menu) return [];
    const again = title?.again;
    if (title) return [...(again ? [start('again', `${own.again}: ${again.title}`, [again.when, again.name, ...again.tell].filter(Boolean).join(' · '), again.door, true)] : []),
      ...title.doors.map(d => start(d.id, [d.name, d.tag, d.time].filter(Boolean).join(' · '), d.what, d.id, false))];
    if (ask) return [...new Set([ask.kept, ...own.names])].filter(Boolean).map(name => ({ id: name, label: name, does: 'name', act: () => link.send('name', { text: name }) }));
    return (card?.options ?? []).map(o => ({ // by 'key': the game holds back a press that was meant for what was there before
      id: o.id, key: o.key, label: say([o.label, o.tag, o.shut?.text].filter(Boolean).join(' · ')), more: o.note, open: o.open, does: 'pick',
      act: by => link.send('pick', by ? { id: o.id, by } : { id: o.id }),
    }));
  }
  const walk = (x, y) => { if (`${x},${y}` !== walked) { walked = `${x},${y}`; link.send('move', { x, y }); } };
  function mark() { // the marked one is told: an answer lights its circle round you, a name is typed as it stands
    if (s.ask && list[sel]) link.send('typing', { text: list[sel].id });
    const id = s.card ? list[sel]?.id ?? null : null;
    if (id !== pointed) link.send('point', { id: (pointed = id) });
  }
  function follow() { // a new list of choices: the first open one is marked, and the stick chooses instead of walking
    list = choices();
    const key = list.length ? `${s.card?.id}|${list.map(c => c.go ?? c.id).join('|')}` : '';
    if (key === listed) return;
    [listed, sel] = [key, Math.max(0, list.findIndex(c => c.open !== false))];
    if (key) walk(0, 0);
    mark();
  }
  // what stands in one place, drawn anew only when it changes: so a card told again with ready or thinking stays as it is. Words go in as text
  function put(name, rows) {
    const full = rows.filter(r => r && r.t), key = JSON.stringify(full);
    if (shown[name] === key) return;
    shown[name] = key;
    made[name] = full.map(r => {
      const el = Object.assign(document.createElement('div'), { textContent: r.t, className: r.cls });
      for (const k of ['id', 'go']) if (r[k] !== undefined) el.dataset[k] = r[k];
      return [r, el];
    });
    place[name].replaceChildren(...made[name].map(([, el]) => el));
  }
  function draw() {
    follow();
    const { title, warning, failed, curtain, ask, card, roll, hud, goal, first, line, near, job, desk, film, rule, sprint, dark, over } = s;
    answering ||= Boolean(card); // until the first card, the foot says how to get about: the game's own words for it name keys
    const picks = list.map((c, i) => ({ id: c.id, go: c.go, label: c.label, key: c.key, open: c.open !== false, does: c.does, on: i === sel,
      t: `${i === sel ? '› ' : ''}${c.label}`, cls: `pl-pick${i === sel ? ' pl-on' : ''}${c.open === false ? ' pl-shut' : ''}` }));
    const more = row(list[sel]?.more, 'pl-dim'), noPad = !connected && row(own.noPad, 'pl-head'), sheet = warning || failed || curtain || menu || title || ask;
    put('sheet', !sheet ? []
      : warning ? [row(warning.text, 'pl-head'), ...warning.fix.map(t => row(t)), ...picks, noPad]
      : failed ? [row(failed.text, 'pl-head')]
      : curtain ? [row(curtain.title, 'pl-head'), row(curtain.when, 'pl-dim'), ...curtain.lines.map(t => row(t))]
      : menu ? [row(own.paused, 'pl-head'), ...own.help.map(t => row(t))]
      : title ? [...title.notes.map(n => row(n.text, 'pl-dim')), ...picks, more, !title.ready && row(say(own.loading, { n: Math.round(title.share * 100) }), 'pl-dim'), row(own.start, 'pl-dim'), noPad]
      : [row(own.ask, 'pl-head'), ...picks, row(own.pick, 'pl-dim'), noPad]);
    put('side', sheet || !card ? [] : [ // the card, at the far edge
      row(card.title || card.who, 'pl-head'), row(card.sub, 'pl-dim'), ...(card.lead?.lines ?? []).map(t => row(t, 'pl-dim')), row(card.you?.text, 'pl-dim'),
      ...(card.talk.length ? card.talk.map(one => one.text) : card.body).map(t => row(t)), ...[card.note, card.why, card.mint].map(t => row(t, 'pl-dim')), // talk is body, split
      ...(card.duel?.rows ?? []).map(d => row(`${d.name}: ${d.text}`)), ...picks, more,
      card.leave && row(say(own.leave, { label: say(card.leave) }), 'pl-dim', { leave: card.leave }),
    ]);
    const next = hud?.next, aim = goal ? row(goal.go, 'pl-head', { sign: true }) : next && row(
      [next.short ?? next.text, next.far != null && `${Math.round(next.far)} m`, next.follow && own.follow].filter(Boolean).join(' · '), 'pl-head', { sign: true, metres: next.far });
    put('top', sheet ? [] : [aim, first?.phase === 'race' && row(say(first.ahead > 0 ? own.behind : own.lead, { n: Math.abs(Math.round(first.ahead)) })),
      first?.phase === 'over' && first.won !== null && row(first.won ? own.won : own.lost), row(over?.title, 'pl-head'),
      roll && row([roll.name, roll.text, own.goOn].filter(Boolean).map(t => say(t)).join(' · '))]);
    put('left', sheet ? [] : [
      row(hud?.numbers.filter(n => !n.hide).map(n => `${n.name} ${n.value}`).join(' · ')),
      job ? row([job.title, job.text, job.time].filter(v => v != null && v !== '').join(' · '), 'pl-head') : row(typeof hud?.job === 'string' ? hud.job : hud?.job?.text),
      desk && row([desk.paper, `${desk.n}/${desk.of}`, desk.yes, desk.no].filter(Boolean).join(' · ')), sprint?.t !== undefined && row(`${sprint.t.toFixed(1)} s`), row(rule),
    ]);
    put('low', sheet ? [] : [...news.map(n => row(n.text, 'pl-dim')), line && row([line.name, line.text].filter(Boolean).join(': '), '', { bubble: true, who: line.who, from: line.from }),
      row(line?.why, 'pl-dim')]);
    put('foot', sheet || card ? [] : [near && row(say(!near.name ? own.open : near.opens === 'talk' ? own.talk : own.look, { name: near.name })), // a thing may have no name
      film?.goOn && row(own.goOn), row(film?.hint), !answering && row(own.walk, 'pl-dim'), noPad]);
    Object.assign(place.shade.style, { transition: `opacity ${dark?.secs ?? 0.5}s`, opacity: String(dark?.to ?? 0), background: dark?.white ? '#fff' : '#000' });
    const open = Boolean(card && !sheet); // you stand aside from the card, and the names in the world step out from under the text
    if (open !== aside) link.send('frame', { x: !(aside = open) ? 0.5 : dir === 'rtl' ? 0.64 : 0.36, y: 0.565, far: 1, secs: 0.45 });
    const boxes = sheet ? [] : ['left', 'top', 'low', 'foot', 'side'].filter(n => made[n].length).map(n => boxOf(place[n])); // [x, y, w, h]: the contract does not say which
    const names = sheet ? 'none' : card ? 'one' : 'all', key = JSON.stringify([boxes, names]);
    if (key !== covered) { covered = key; link.send('cover', { boxes, names }); }
  }

  function frame(t, dt) {
    const pad = [...(navigator.getGamepads?.() ?? [])].find(p => p?.connected), down = pad?.buttons.map(b => b.pressed) ?? [];
    const hit = i => down[i] && !held[i], axis = i => (Math.abs(pad?.axes[i] ?? 0) > DEAD ? Math.round(pad.axes[i] * 10) / 10 : 0);
    const x = axis(0) || (down[RIGHT] ? 1 : 0) - (down[LEFT] ? 1 : 0), y = -axis(1) || (down[UP] ? 1 : 0) - (down[DOWN] ? 1 : 0);
    const push = y > 0.5 ? -1 : y < -0.5 ? 1 : 0, was = menu; now = t; // push: one step of the choice for each push, up is the one before
    if (connected !== Boolean(pad)) { connected = Boolean(pad); held = down; draw(); } // the press that wakes a controller does nothing else
    if (hit(START) && !s.title && !s.warning) menu = !menu;
    else if (menu && hit(B)) menu = false;
    if (menu !== was) { walk(0, 0); link.send('pause', { on: menu, why: 'menu' }); draw(); }
    else if (menu) { if (hit(X)) link.send('mute'); }
    else if (list.length && !s.roll) {
      walk(0, 0); if (push && push !== pushed) { sel = (sel + push + list.length) % list.length; mark(); draw(); }
      if (hit(A)) list[sel]?.act('key');
      if (hit(B) && s.card?.leave) link.send('leave');
    } else {
      walk(x, y);
      if (hit(A)) { link.send('goOn'); link.send('jump', { down: (leaping = true) }); } // goOn: a film, a needle, an end card on its way
      if (hit(B) && s.card?.leave) link.send('leave');
      for (const [i, intent] of [[X, 'open'], [Y, 'mind'], [BACK, 'home']]) if (hit(i)) link.send(intent);
      for (const [i, what] of VERBS) if (hit(i)) link.send('press', { what });
    }
    if (leaping && !down[A]) link.send('jump', { down: (leaping = false) });
    const lx = axis(2), ly = axis(3), peek = Boolean(lx || ly);
    if (peek || looking) link.send('look', { dx: lx * 700 * dt, dy: ly * 500 * dt, held: (looking = peek) });
    const left = news.filter(n => n.until > now);
    if (left.length !== news.length) { news.splice(0, news.length, ...left); draw(); }
    pushed = push;
    held = down;
  }

  function probe() { // what is on the glass, as plain data (plan-b.md, 3.7)
    const all = Object.values(made).flat(), of = test => all.filter(([r]) => test(r)).map(([r, el]) => ({ ...r, box: boxOf(el) }));
    const [sign] = of(r => r.sign), [leave] = of(r => r.leave);
    return {
      set: 'plain', size: [innerWidth, innerHeight], sheet: menu ? 'menu' : null, traits: null, map: null, locks: [], caps: [], moving: [],
      gold: of(r => r.on).map(r => ({ text: r.label, intents: [r.does], box: r.box })),
      answers: of(r => r.does === 'pick').map(({ id, key, label, open, box }) => ({ id, key, label, open, box })),
      leave: leave ? { label: leave.leave, box: leave.box } : null,
      bubbles: of(r => r.bubble).map(r => ({ who: r.who, from: r.from, text: r.t, page: [1, 1], box: r.box })),
      numbers: Object.fromEntries((s.hud?.numbers ?? []).map(n => [n.key, n.value])),
      sign: sign ? { text: sign.t, metres: sign.metres ?? null, edge: false, box: sign.box } : null,
      texts: all.map(([r, el]) => ({ text: r.t, px: parseFloat(getComputedStyle(el).fontSize), box: boxOf(el) })),
    };
  }
  function end() { // take everything away, and leave nothing held
    for (const stop of off) stop();
    walk(0, 0);
    if (leaping) link.send('jump', { down: false });
    if (looking) link.send('look', { dx: 0, dy: 0, held: false });
    if (menu) link.send('pause', { on: false, why: 'menu' });
    if (pointed !== null) link.send('point', { id: null });
    if (aside) link.send('frame', { x: 0.5, y: 0.565, far: 1, secs: 0.45 });
    link.send('cover', { boxes: [], names: 'all' }); page.remove();
  }

  page.addEventListener('click', e => { // the mouse, for a check and for whoever has one: a door and an answer can be pressed
    const el = e.target.closest('[data-id], [data-go]');
    if (el) list.find(c => (c.go !== undefined ? c.go === el.dataset.go : c.id === el.dataset.id))?.act();
  });
  const off = [
    ...STATES.map(name => link.on(name, model => { s[name] = model; draw(); })),
    ...Object.entries(NEWS).map(([name, words]) => link.on(name, m => {
      news.push({ text: words(m).filter(Boolean).join(' · '), until: now + (m.secs ?? 3) });
      news.splice(0, news.length - 3);
      draw();
    })),
  ];
  link.send('hello', { set: 'plain', api: API, teach: false, hear: [] });
  return { frame, size: draw, probe, end };
}
