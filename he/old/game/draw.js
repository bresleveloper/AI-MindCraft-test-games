// Turns what cards.js says into elements, and nothing more: no keys, no rules, no motion. ui.js puts them on the page.
// Words are always set as text, never as markup: a name is something a stranger typed.
export function createDraw(data) {
  const { parts, hud: H, risk } = data.ui, quote = text => `"${text}"`;
  function el(tag, className, ...inside) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    node.append(...inside.flat().filter(x => x !== null && x !== undefined && x !== '' && x !== false));
    return node;
  }
  const lines = (list, className = 'body') => (list?.length ? el('div', className, list.map(text => el('p', '', text))) : null);
  const real = why => (why ? el('aside', 'real', el('b', '', parts.real), el('p', '', why)) : null);
  const signed = by => `${by > 0 ? '+' : '−'}${Math.abs(by)}`;
  const deltas = list => (list.length ? el('ul', 'deltas', list.map(d => el('li', d.by > 0 ? 'up' : 'down', el('b', '', signed(d.by)), d.name))) : null);
  const kbd = key => el('kbd', '', key);

  function option(o) {
    const node = el('button', o.open ? '' : `closed ${o.kind}`,
      kbd(o.key),
      el('span', 'label', o.say ? quote(o.label) : o.label), o.tag ? el('span', 'tag', o.tag) : null,
      el('span', 'more',
        o.first ? el('span', 'first', o.first) : null,
        o.open ? null : el('span', 'why', o.why),
        o.open && o.note ? el('span', '', o.note) : null,
        o.open && o.push ? el('span', 'push', el('b', '', `${data.ui.item.push}: `), o.push) : null));
    node.type = 'button';
    node.dataset.id = o.id;
    node.disabled = !o.open;
    if (o.page) node.dataset.page = o.page;
    return node;
  }

  // One bar, cut into what can happen. The needle runs over it and stops where the luck fell (ui.js moves it).
  function luck(rows) {
    const bar = el('div', 'luck', rows.map((r, i) => {
      const part = el('i', `s${i}${r.tone ? ` ${r.tone}` : ''}`);
      part.style.flexGrow = r.p;
      part.dataset.row = r.id;
      part.hidden = !r.p;
      return part;
    }), el('span', 'needle'));
    bar.setAttribute('aria-hidden', 'true'); // the rows say the same in words
    return bar;
  }
  const row = (r, i) => {
    const node = el('li', r.never ? 'never' : '',
      el('i', `chip s${i}${r.tone ? ` ${r.tone}` : ''}`), el('b', 'p', `${r.p}%`), el('span', 'label', r.say ? quote(r.label) : r.label),
      r.never ? el('span', 'causes', r.never)
        : r.why?.length ? el('span', 'causes', r.why.map(w => el('span', w.by > 0 ? 'up' : w.by < 0 ? 'down' : '', w.text))) : null);
    node.dataset.row = r.id;
    return node;
  };
  const chances = rows => (rows.length ? [luck(rows), el('ol', 'rows', rows.map(row))] : null);
  // a 50 to 50 that hides behind one answer has no rows of its own on the card
  const risky = rows => chances(rows.map(r => ({ ...r, label: risk[r.id], tone: r.id === 'slip' ? 'bad' : 'good' })));

  function head(c) {
    return el('header', '',
      c.who ? el('p', 'who', c.who, el('span', '', c.sub)) : null,
      c.title ? el('h2', '', c.title) : null,
      c.meta.length ? el('p', 'meta', c.meta.map(m => el('span', '', m))) : null);
  }
  function versus(v) {
    const side = (label, n) => el('p', '', el('b', '', String(n)), label);
    return el('div', 'versus', side(v.you, v.skill), el('i', '', 'מול'), side(v.them, v.wall));
  }
  const group = g => el('section', '', el('h3', '', g.title), el('p', 'note', g.note), g.lines.length ? el('ul', '', g.lines.map(t => el('li', '', t))) : el('p', 'empty', g.empty));

  function card(c) {
    if (c.kind === 'end') return ending(c);
    const dial = c.options.filter(o => o.dial);
    const dialled = c.dial ? el('div', 'dial', el('b', '', c.dial.title), el('div', '', dial.map(o => { const b = option(o); b.className = o.on ? 'on' : ''; return b; })), el('p', '', c.dial.note)) : null;
    const node = el('section', `card ${c.kind}`,
      head(c),
      c.said ? el('p', 'said', `${parts.youSaid} `, el('b', '', quote(c.said))) : null,
      lines(c.body), deltas(c.deltas),
      c.first ? el('p', 'first', c.first) : null,
      c.versus ? versus(c.versus) : null,
      chances(c.rows),
      c.groups ? el('div', 'groups', c.groups.map(group)) : null,
      real(c.why),
      c.note ? el('p', 'note', c.note) : null,
      el('div', 'choices', dialled, el('div', 'options', c.options.filter(o => !o.dial).map(option)),
        c.legend ? el('div', 'foot', el('p', 'legend', c.legend), leaving(c.leave)) : c.leave ? leaving(c.leave) : null));
    node.style.setProperty('--tint', c.tint);
    return node;
  }
  function leaving(text) {
    const node = el('button', 'leave', text, kbd('Esc'));
    node.type = 'button';
    node.dataset.id = 'leave';
    return node;
  }

  function ending(c) {
    const e = c.end;
    const list = (title, items, empty) => el('section', '', el('h3', '', title), items.length ? el('ul', '', items) : el('p', 'empty', empty));
    const node = el('section', 'card end',
      el('header', '', el('p', 'count', e.count), el('h2', '', c.title)),
      c.said ? el('p', 'said', `${parts.youSaid} `, el('b', '', quote(c.said))) : null,
      lines(c.body), real(c.why),
      el('div', 'after',
        list(e.became.title, e.became.lines.map(l => el('li', '', l.text, el('span', '', l.from))), e.became.empty),
        e.did ? list(e.did.title, e.did.lines.map(t => el('li', '', t))) : null,
        e.tally ? list(e.tally.title, e.tally.lines.map(t => el('li', 'tally', el('b', '', `${t.n} ×`), t.text))) : null,
        el('section', '', el('h3', '', e.missed.title), el('p', '', e.missed.text))),
      el('div', 'choices', el('div', 'options', c.options.map(option))));
    node.style.setProperty('--tint', c.tint);
    return node;
  }

  function hud(h) {
    return el('div', 'hud',
      el('ul', 'numbers', h.numbers.map(n => { const li = el('li', '', el('b', '', String(n.value)), n.name, el('span', '', n.tip)); li.dataset.key = n.key; return li; })),
      el('p', 'job', el('b', '', H.job), h.job),
      h.next ? el('p', 'next', el('b', '', H.next), h.next) : null,
      h.traits.length ? el('ul', 'traits', h.traits.map(t => el('li', t.rule ? 'rule' : '', t.text))) : null);
  }

  function start() {
    const s = data.versions.start;
    const choice = c => {
      const node = el('button', '', kbd(String(c.v === 3 ? 2 : c.v)), el('span', 'tag', c.tag), el('h2', '', c.name), el('p', '', c.what), el('p', 'tries', c.tries), el('p', 'time', c.time));
      node.type = 'button';
      node.dataset.v = c.v;
      return node;
    };
    return el('section', 'start', el('h1', '', s.title), el('p', 'lead', s.lead), el('p', '', s.ask), el('div', 'versions', s.cards.map(choice)), el('p', 'foot', s.foot));
  }

  return { card, hud, start, risky };
}
