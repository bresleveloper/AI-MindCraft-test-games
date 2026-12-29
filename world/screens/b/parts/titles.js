// TITLES (docs/visual-comm/plan-b.md 5.9): a place you come to for the first time, a new day, what came of an answer. White,
// 44 px, in the gold panel's place, 2 s each, one after the other; never during a talk, and the gold panel waits for them.
// During the race of the first minutes no place is named: the sign over ENTER has the glass. A day's news goes on into the
// strip. glass.get('titles').up, .el. Packet B1.
import { STRENGTH } from '../place.js';

const SECS = 2;

export function create(glass) {
  const { kit, link, turns } = glass;
  const node = glass.root.appendChild(kit.el('div', 'b-at b-off b-c'));
  const head = node.appendChild(kit.el('div', 'b-L b-shade')), lead = node.appendChild(kit.el('div', 'b-M b-shade'));
  const queue = [], seen = new Set();
  let cur = null, asked = false, card = null, film = null, title = null, curtain = null, dark = null, day = null, size = [0, 0], sizes = null, racing = false;

  function write() {
    const S = sizes = glass.sizes();
    head.textContent = cur.title;
    head.classList.toggle('b-red', cur.tone === 'red');
    lead.textContent = cur.lead ?? '';
    lead.hidden = !cur.lead;
    node.style.maxWidth = `${S.W - 2 * S.left}px`;
    const [w, h] = kit.measure(node);
    size = [w + 1, h]; // whole pixels: a part of one less would wrap it
  }

  // ---- what becomes a title ----
  link.on('place', m => { if (!racing && !seen.has(m.id)) { seen.add(m.id); queue.push({ title: m.name, lead: m.sub }); } });
  link.on('first', m => { racing = m?.phase === 'race'; });
  link.on('banner', m => queue.push({ title: m.title, lead: m.lead, news: m.lines, tone: m.tone, secs: m.secs }));
  link.on('hud', m => {
    if (m?.day === undefined) return;
    if (day !== null && m.day > day) { // a new day, and what it brings
      const names = glass.game.ui?.day ?? {}, say = glass.words('walk').day ?? {};
      const red = m.day === 2, news = red ? say.reds : m.day === 1 ? say.news1 : m.day === 3 ? say.news3 : null;
      queue.push({ title: [names.wednesday, names.night, names.thursday, names.noon][m.day] ?? '', lead: red ? say.redsLead : null, news, tone: red ? 'red' : null });
    }
    day = m.day;
  });
  link.on('card', m => { card = m; });
  link.on('film', m => { film = m; });
  link.on('title', m => { title = m; if (m) { queue.length = 0; cur = null; day = null; seen.clear(); } });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });

  const talking = () => card || film || title || curtain || glass.quiet || (dark?.why === 'drill' && dark.to > 0);

  glass.offer('titles', {
    get up() { return Boolean(cur) || queue.length > 0; },
    get el() { return node.classList.contains('b-off') ? null : node; },
  });

  return {
    wants() {
      if (!cur || talking()) return [];
      if (sizes !== glass.sizes()) write();
      const S = glass.sizes();
      return [{ id: 'title', side: 'bottom', y: Math.round(S.panel.y + (S.panel.h - size[1]) / 2), w: size[0], h: size[1], strength: STRENGTH.panel }];
    },
    put(boxes) { kit.at(node, boxes.title ?? null); },
    frame(t, dt) {
      if (talking()) return;
      if (cur && (cur.left -= dt) <= 0) cur = null;
      if (cur || asked || !queue.length) return;
      asked = true;
      turns.ask({ name: 'title', secs: .3, go: () => { // one thing moves at a time
        asked = false;
        const next = queue.shift();
        if (!next) return;
        cur = { ...next, left: Math.max(SECS, next.secs ?? 0) };
        write();
        if (cur.news?.length) glass.get('strip')?.news(cur.news);
      } });
    },
    probe: () => ({}),
    size() { sizes = null; },
    end() { node.remove(); },
  };
}
