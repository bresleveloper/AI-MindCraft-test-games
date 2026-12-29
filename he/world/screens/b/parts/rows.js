// THE ROWS UNDER THE MAP (docs/visual-comm/plan-b.md 5.13, 5.15): the red lamps, from the first light on; the day; the
// guests; behind the climb's door "2 of 7 doors". Flat, on calm panels: they are only read. While the radio, an advert,
// the rule of HAT's race or a long line stands there, only the lamps stay, so that a walk shows no more than 25 words.
// Also here, since this part is on the big island from its first frame: a thing you had wrong (6 s at your side, the old
// belief struck out) and, in a film that can be hurried, the small "[Space] go on" low in the middle. Packet B5.
import { STRENGTH } from '../place.js';

const WRONG = 6, OUT = 4; // s a thing you had wrong stands · the lamps stay, dark, after a new day has put them out

export function create(glass) {
  const { kit, link } = glass, el = kit.el;
  const say = () => glass.words('isle').rows ?? {};
  const fill = (text = '', values = {}) => text.replace(/\{(\w+)\}/g, (all, k) => values[k] ?? all);
  const measure = node => { const [w, h] = kit.measure(node); return [w + 1, h]; }; // whole pixels: one less would wrap it

  const box = glass.root.appendChild(el('div', 'b-at b-off'));
  Object.assign(box.style, { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 'calc(var(--b-u) * 8px)' });
  const row = () => {
    const node = kit.panel();
    node.classList.add('b-S');
    Object.assign(node.style, { padding: 'calc(var(--b-u) * 4px) calc(var(--b-u) * 14px)', textAlign: 'end' });
    return node;
  };
  const lamps = row(), day = row(), guests = row(), doors = row(), out = el('span', '');
  Object.assign(lamps.style, { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 10px)' });

  const wrong = glass.root.appendChild(row());
  wrong.classList.add('b-at', 'b-off');
  wrong.style.textAlign = 'start';
  const was = el('s', 'b-dim'), is = el('div');
  was.style.display = 'block';
  wrong.append(was, is);

  const onward = glass.root.appendChild(el('div', 'b-at b-off b-shade'));
  Object.assign(onward.style, { display: 'flex', alignItems: 'center', gap: 'calc(var(--b-u) * 10px)' });

  let hud = null, card = null, film = null, title = null, curtain = null, dark = null, settings = null, map = null;
  let known = null, waiting = [], news = 0, outLeft = 0; // the ids you had wrong, seen · those not yet shown · s left
  let drawn = '', size = [0, 0], newsSize = [0, 0], goSize = [0, 0];

  const hidden = () => title || curtain || card || (glass.quiet && !film)
    || (dark?.to > 0 && (dark.why === 'drill' || dark.why === 'blackout'));

  link.on('hud', () => {
    const before = hud, m = link.now('hud'); // not the old one that a part which comes late hears once more
    hud = m;
    if (!m) return;
    const list = m.wrong ?? [];
    if (known) waiting.push(...list.filter(w => !known.has(w.id)));
    known = new Set(list.map(w => w.id));
    if (!before) return;
    const n = m.red?.n ?? 0, had = before.red?.n ?? 0;
    if (n > had) {
      link.sound('sting');
      if (!had) glass.born(lamps, 'you');
    }
    if (!n && had && m.red && before.day !== m.day) outLeft = OUT;
    if (!before.guests && m.guests) glass.born(guests, 'you');
  });
  link.on('card', m => { card = m; });
  link.on('film', m => { film = m; });
  link.on('title', m => { title = m; if (m) { known = null; waiting = []; news = outLeft = 0; } });
  link.on('curtain', m => { curtain = m; });
  link.on('dark', m => { dark = m; });
  link.on('settings', m => { settings = m; });
  link.on('map', m => { map = m; });

  // behind the climb's door: how many of the doors are done, told from their marks on the map
  function doorsDone() {
    if (settings?.chapter !== 'climb') return '';
    const locks = (map?.marks ?? []).filter(m => m.lock), done = locks.filter(m => m.lock === 'over').length;
    return done ? fill(say().doors, { n: done, of: locks.length }) : '';
  }

  function draw() {
    const S = glass.sizes(), loud = Boolean(glass.get('radio')?.up || glass.get('stickers')?.up || glass.get('sprint')?.rule || glass.get('strip')?.words > 8);
    const n = hud?.red?.n ?? 0, of = hud?.red?.of ?? 3;
    const lit = n || outLeft > 0 ? `${n}/${of}` : '';
    const titled = glass.get('titles')?.up; // B1 says the new day big: not twice at once
    const dayText = !loud && !titled && hud?.day !== undefined ? say().day?.[hud.day] ?? '' : '';
    const guestText = !loud && hud?.guests?.n > 0 ? fill(say().guests, hud.guests) : '';
    const doorText = loud ? '' : doorsDone();
    const sum = JSON.stringify([lit, outLeft > 0, dayText, guestText, doorText, S.W, S.H]);
    if (sum === drawn) return;
    drawn = sum;
    if (lit) { // red with rays: lit. Faint: out
      lamps.setAttribute('aria-label', `${say().reds}: ${n}`);
      lamps.replaceChildren(...Array.from({ length: of }, (_, i) => {
        const bulb = kit.icon('lamp');
        Object.assign(bulb.style, { width: 'max(20px, calc(var(--b-u) * 32px))', height: 'max(20px, calc(var(--b-u) * 32px))' });
        if (i >= n) Object.assign(bulb.style, { color: 'var(--b-dim)', opacity: '.3' });
        return bulb;
      }));
      if (outLeft > 0) {
        out.textContent = say().out;
        lamps.append(out);
      }
    }
    day.textContent = dayText;
    guests.textContent = guestText;
    doors.textContent = doorText;
    Object.assign(day.style, { maxWidth: `${Math.round(S.rows.w * 1.6)}px`, textWrap: 'balance' });
    box.replaceChildren(...[lit && lamps, dayText && day, guestText && guests, doorText && doors].filter(Boolean));
    size = box.childElementCount ? measure(box) : [0, 0];
  }

  function tell(thing) {
    was.textContent = thing.was;
    is.textContent = thing.is;
    Object.assign(wrong.style, { maxWidth: `${Math.round(glass.sizes().traits.w * 1.2)}px`, textWrap: 'balance' });
    newsSize = measure(wrong);
    news = WRONG;
  }

  return {
    wants() {
      const S = glass.sizes(), wants = [];
      if (!hidden()) {
        if (size[0]) wants.push({ id: 'rows', side: 'end', y: S.rows.y, w: size[0], h: size[1], strength: STRENGTH.rows });
        if (news > 0) wants.push({ id: 'wrong', side: 'start', y: S.traits.y, w: newsSize[0], h: newsSize[1], strength: STRENGTH.rows + .5 });
      }
      if (film?.goOn && !card && !title && !curtain) wants.push({ id: 'goon', side: 'bottom', foot: S.foot, w: goSize[0], h: goSize[1], strength: STRENGTH.strip });
      return wants;
    },
    put(boxes) {
      kit.at(box, boxes.rows ?? null);
      kit.at(wrong, boxes.wrong ?? null);
      kit.at(onward, boxes.goon ?? null);
    },
    frame(t, dt) {
      outLeft = Math.max(0, outLeft - dt);
      if (news > 0) { if (!hidden()) news -= dt; }
      else if (waiting.length && !hidden()) tell(waiting.shift());
      if (film?.goOn && !onward.childElementCount) { // made when it is first needed: the words of the kit are in by then
        onward.append(kit.cap('jump', { size: 'small', state: 'now' }), el('span', 'b-S', kit.word('goOn')));
        goSize = measure(onward);
      }
      draw();
    },
    probe: () => ({}),
    size() {
      drawn = '';
      if (news > 0) newsSize = measure(wrong);
      if (onward.childElementCount) goSize = measure(onward);
    },
    end() {
      box.remove();
      wrong.remove();
      onward.remove();
    },
  };
}
