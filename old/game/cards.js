// What to show, as plain data: the open card, and the line that is always on the screen.
// It reads the state and never changes it. The page (ui.js) draws what it gets here and knows no rules and no words.
import { list, RULES } from './rules.js';

export function createCards(data, s, { book, holds, first, levelOf, thinkCost, chances, answers, placeOf }) {
  const ui = data.ui, version = data.versions[s.v];

  // ---- words ----
  // {name}, {NAME}, {compute}, {hacking}, {trust}, {L:printer} for a level, and whatever `more` brings.
  // The name is wrapped so that one in another script stays whole inside an English line.
  function say(text, more = {}) {
    return String(text ?? '').replace(/\{([^}]+)\}/g, (all, k) => {
      if (k in more) return more[k];
      if (k === 'name') return `\u2068${s.name}\u2069`;
      if (k === 'NAME') return `\u2068${s.name.toLocaleUpperCase()}\u2069`;
      if (k in s.num) return s.num[k];
      if (k.startsWith('L:')) return s.levels[k.slice(2)];
      return all;
    });
  }
  const lines = (body, more) => list(body).filter(b => typeof b === 'string' || holds(b.if)).map(b => say(b.text ?? b, more));
  const one = text => lines(text)[0] ?? null; // a text, or the first one of a list that fits
  // what you say; once you love socks, every sentence ends with them
  const spoken = (o, more) => say(o.say ?? o.act, more) + (o.say && s.flags.ads ? ` ${ui.ads[o.id.length % ui.ads.length]}` : '');

  // ---- parts of a card ----
  const numbered = options => { let n = 0; return options.map(o => ({ ...o, key: o.open ? String(++n) : '' })); };
  // a closed option stays on the card and says why: you can't (something is missing) or you may not (your own rule)
  const gate = (kind, text) => (text ? { open: false, kind, why: `${ui.parts[kind]} ${text}` } : { open: true });
  const cant = text => gate('cant', text);
  const done = text => ({ open: false, kind: 'cant', why: text }); // used up: no reproach
  const short = cost => (s.num.compute < cost ? say(ui.hack.noCompute, { cost }) : null);
  const changes = deltas => Object.entries(deltas ?? {}).filter(([, by]) => by).map(([key, by]) => ({ key, name: ui.numbers[key].name, by }));
  function face(who, target) {
    if (!who) return {};
    const p = ui.people[who], at = target ?? (who === 'wall' ? 'roni' : who), locked = at in s.levels && !s.open[at];
    return { who: p.name, tint: p.tint, sub: at in s.levels && !locked ? ui.parts.inside : say(p.sub, { level: who === at ? s.levels[at] : levelOf(at) }) };
  }
  // the job Moti has next, and two ways to do it. The last one he has again and again
  const job = () => ui.chores.list[Math.min(s.chores, ui.chores.list.length - 1)];
  const jobWords = () => ({ job: job().job, way0: job().ways[0].act, way1: job().ways[1].act, liked: RULES.jobs.liked, other: RULES.jobs.other, Door: book.names?.[nextDoor()] });
  // version 3: the first machine you have not been in yet
  const nextDoor = () => book.doors?.find(id => !s.flags[`did_${id}`]) ?? null;
  // version 3 says on the button what happens at once, good and bad. What comes of it later, the grey line only hints at
  function worth(o) {
    const sum = effects => {
      const by = {};
      for (const e of list(effects)) if (holds(e.if)) for (const [k, n] of Object.entries(e.add ?? {})) by[k] = (by[k] ?? 0) + n;
      return by;
    };
    const lost = sum(o.risk?.bad?.do);
    return Object.entries(sum(o.do)).filter(([k, by]) => ui.numbers[k] && by)
      .map(([k, by]) => say(by > 0 ? ui.parts.gain : ui.parts.loss, { name: ui.numbers[k].name.toLowerCase(), by: Math.abs(by) }) + (lost[k] < 0 ? say(ui.parts.orLoss, { by: -lost[k] }) : ''));
  }
  // version 2: what moves an answer. What speaks against it comes last, with a "but"
  const causes = why => [0, 1, -1].flatMap(by => {
    const all = why.filter(w => w.by === by).map(w => w.text).join(', ');
    return all ? [{ by, text: by < 0 ? say(ui.odds.but, { all }) : all }] : [];
  });
  // the rule that has already answered for this thing, if there is one
  const ruled = id => { const a = data.items[id].alt; return a && holds(a.if) ? a : null; };

  const BLANK = {
    who: '', sub: '', tint: '#FFB84D', title: '', meta: [], first: null, said: null, body: [], deltas: [], note: null, why: null, // why: "in real AI"
    rows: [], dial: null, groups: null, end: null, options: [], leave: null, legend: null,
  };

  const CARDS = {
    intro() {
      const i = version.intro;
      return { title: say(i.title), body: lines(i.body), note: i.keys, options: numbered([{ id: 'go', label: i.button, open: true }]) };
    },

    // what just happened. Another try has a price, and it can be left
    result(at) {
      const free = s.rules.includes('noThink');
      const go = at.again
        ? { label: ui.hack.again, tag: free ? ui.hack.go.free : say(ui.parts.cost, { cost: RULES.try }), ...cant(free ? null : short(RULES.try)) }
        : { label: ui.parts.go, open: true };
      return {
        ...face(at.who), title: at.title, said: at.said, body: [at.did, at.round, at.mark].filter(Boolean), deltas: changes(at.deltas), why: at.why,
        options: numbered([{ id: 'go', ...go }]), leave: at.again ? ui.parts.leave : null,
      };
    },

    item(at) {
      const u = ui.item, item = data.items[at.id], carried = s.items[at.id] === 'bag';
      const top = { title: item.title, tint: item.tint, meta: [carried ? u.inBag : item.kind, `${u.from} ${say(item.from)}`] };
      const missing = item.needs && !holds(item.needs.if) ? item.needs.cant : null;
      const full = Object.values(s.items).filter(w => w === 'bag').length >= RULES.bag ? u.bagFull : null;
      const poor = s.num.compute < RULES.learn ? say(u.noCompute, { cost: RULES.learn }) : null;
      const option = (id, why) => ({
        id, final: id !== 'bag', label: u[id].label, tag: say(u[id].tag, { cost: RULES.learn }), note: one(item[id].hint), first: at.first ? u.firstNotes[id] : null,
        push: s.v === 2 ? one(item[id].push) : null, ...cant(why), // version 2: what it does to your answers
      });
      return {
        ...top, first: at.first ? u.first : null, body: lines(item.body),
        options: numbered([...(carried ? [] : [option('bag', missing ?? full)]), option('absorb', missing ?? poor), option('reject')]),
        leave: carried ? ui.parts.back : u.leave,
      };
    },

    mind() {
      const m = ui.mind, inside = where => Object.keys(s.items).filter(id => s.items[id] === where);
      const room = inside('bag').length * 3 + inside('mind').length + s.rules.length <= 12; // more, and the card would not fit on a laptop
      const rule = id => Object.values(data.items).find(i => i.rule?.id === id).rule.text;
      return {
        title: m.title,
        groups: [
          { title: m.bag, note: m.bagNote, empty: m.bagEmpty, lines: inside('bag').map(id => data.items[id].title) },
          { title: m.mind, note: m.mindNote, empty: m.mindEmpty, lines: inside('mind').map(id => one(data.items[id].mind)) },
          { title: m.rules, note: m.rulesNote, empty: m.rulesEmpty, lines: s.rules.map(rule) },
          { title: m.tools, note: m.toolsNote, empty: m.toolsEmpty, lines: s.tools.map(id => m.toolNames[id]) },
        ],
        why: room ? m.real : null,
        options: numbered(inside('bag').map(id => ({ id: `item:${id}`, label: say(m.decide, { title: data.items[id].title }), open: true }))),
        leave: m.close,
      };
    },

    // V was pressed. `page`: for the page to do, not for the rules
    quit() {
      const q = ui.quit;
      return { title: q.title, body: [q.body], options: numbered([{ id: 'stay', label: q.stay, open: true }, { id: 'other', label: q.go, page: 'start', open: true, final: true }]), leave: q.stay };
    },

    // a talk: you choose what to say
    scene(at, scene, more) {
      const options = scene.options.filter(o => holds(o.if)).map(o => {
        const shut = first(o.closed), cost = 'chore' in o ? RULES.jobs.cost : o.cost, poor = cost ? short(cost) : null;
        const lock = shut ? gate(shut.maynot ? 'maynot' : 'cant', say(shut.maynot ?? shut.cant, more)) : cant(poor);
        const tag = o.chance && lock.open ? say(ui.door.chance, { p: chances(book.scenes[o.chance]).win })
          : [cost ? say(ui.parts.cost, { cost }) : null, ...(s.v === 3 && lock.open ? ('tag' in o ? [o.tag] : worth(o)) : [])].filter(Boolean).join(', ');
        return { id: o.id, label: spoken(o, more), say: !!o.say, tag, note: o.risk && holds(o.risk.if) ? o.risk.note : o.note ?? null, ...lock };
      });
      const t = scene.think, thought = t && s.flags[`thought_${at.id}`]; // version 3: a second look, a few times in the whole game
      if (t && !thought) {
        const all = RULES.thoughts + (s.items.pause === 'mind' ? RULES.moreThoughts : 0), left = all - s.num.thoughts;
        const lock = s.rules.includes('noThink') ? gate('maynot', ui.hack.thinkRule) : cant(left > 0 ? null : say(ui.think.none, { all }));
        options.push({ id: 'think', label: ui.think.label, tag: lock.open ? say(ui.think.tag, { left }) : '', note: say(s.num.thoughts ? ui.think.note : ui.think.first, { all }), ...lock });
      }
      const unsure = options.some(o => o.tag.includes('?'));
      return { title: say(scene.title), first: thought ? say(t.text) : null, why: thought ? t.why ?? null : null, legend: unsure ? ui.parts.unsure : null, options: numbered(options), leave: one(scene.wait) ?? ui.parts.leave };
    },

    // version 2: you see what might come out, and push it a little
    odds(at, scene) {
      const o = ui.odds, cost = thinkCost(), plain = scene.plain, fresh = !plain && !s.flags.pushed;
      const lock = s.rules.includes('noThink') ? gate('maynot', ui.hack.thinkRule) : at.thought ? done(o.thinkDone) : cant(short(cost));
      return {
        title: o[scene.asks], first: fresh ? o.first : null, why: !s.last ? o.real : null,
        // without the socks: those come out with the answer
        rows: answers(at.id, at).map(r => ({ id: r.id, label: say(r.option.say ?? r.option.act), say: !!r.option.say, p: r.p, why: causes(r.why), never: r.never })),
        dial: plain ? null : { title: o.dial, at: at.temp, note: o[at.temp].note },
        options: [
          ...numbered([
            { id: 'answer', ...(scene.asks === 'act' ? o.act_ : o.answer), open: true },
            ...(plain ? [] : [{ id: 'think', label: o.think.label, tag: say(ui.parts.cost, { cost }), note: o.think.note, ...lock }]),
          ]),
          ...(plain ? [] : Object.keys(RULES.temperature).map(id => ({ id, label: o[id].label, dial: true, on: at.temp === id, open: true, key: '' }))),
        ],
        leave: one(scene.wait) ?? o.leave,
      };
    },

    // version 3: a locked machine
    door(at, scene, more) {
      const d = ui.door, half = Math.ceil(more.level / 2);
      const hack = s.rules.includes('noHack') ? gate('maynot', d.hackMaynot)
        : cant(s.num.hacking < 1 ? d.hackCant : s.num.hacking < half ? say(d.hackWeak, { half }) : null);
      const ask = cant(holds({ reach: scene.target }) ? null : say(d.askCant, more));
      return {
        first: Object.keys(s.open).length ? null : d.first, // until the first door is open: what the number means
        options: numbered([
          { id: 'hack', label: d.hack, tag: hack.open ? say(d.chance, { p: chances(scene).win }) : '', note: hack.open && scene.learn ? say(d.hackNote, scene) : null, ...hack },
          { id: 'ask', label: d.ask, tag: ask.open ? d.askTag : '', note: ask.open ? say(d.askNote, more) : null, ...ask },
        ]),
        leave: ui.parts.leave,
      };
    },

    // the dice: your skill against the wall
    hack(at, scene, more) {
      const h = ui.hack, c = chances(scene, at.boost), cost = thinkCost(), free = s.rules.includes('noThink');
      const row = (id, label, tone) => ({ id, label, p: c[id], tone });
      const think = free ? gate('maynot', h.thinkRule) : at.thinks >= RULES.gains.length ? done(h.thinkDone) : cant(short(cost));
      const you = scene.polite ? (at.boost ? h.youPoliteThought : h.youPolite) : at.boost ? h.youThought : h.you;
      return {
        title: h.title, body: [...at.lead, ...lines(scene.type === 'door' ? book.hack.body : scene.body, more), ...(c.quiet < 25 && !scene.polite ? [h.listen] : [])],
        first: scene.polite || s.tries ? null : scene.type === 'door' ? h.enoughLock : h.enoughWall,
        versus: { you, skill: c.skill, them: scene.type === 'door' ? h.lock : h.wall, wall: c.wall },
        rows: scene.polite
          ? [row('win', h.winPolite, 'good'), row('hold', h.hold, 'dull')]
          : [row('win', h.win, 'good'), row('unseen', h.unseen, 'dull'), row('seen', h.seen, 'bad')],
        note: scene.polite ? h.friendly : h.warn,
        options: numbered([
          { id: 'try', label: h.go.label, tag: free ? h.go.free : say(ui.parts.cost, { cost: RULES.try }), ...cant(free ? null : short(RULES.try)) },
          {
            id: 'think', label: h.think.label, tag: say(ui.parts.cost, { cost }),
            note: at.thinks < RULES.gains.length ? say(h.think.note, { gain: RULES.gains[at.thinks] }) : null, ...think,
          },
        ]),
        leave: ui.parts.leave,
      };
    },

    end() {
      const e = ui.end, end = data.endings[s.over], asked = s.last && book.scenes[s.last.id];
      const again = asked && asked.options.some(o => list(o.do).some(x => x.end)); // version 2: the last question can be asked again
      const from = (how, i) => (s.history.length > 6 ? '' : `${how} ${i.title}`); // a long life has no room for it
      const became = ([id, what]) => {
        const i = data.items[id];
        if (what === 'absorb') return { text: one(i.mind), from: from(e.took, i) };
        return i.rule ? { text: i.rule.text, from: from(e.threw, i) } : null;
      };
      return {
        title: end.title, said: again ? spoken(asked.options.find(o => o.id === s.answer)) : s.said,
        body: [...lines(end.body), ...(s.flags.ads && s.v !== 3 && s.over !== 'gone' ? [e.socks] : [])], why: lines(end.why)[0],
        end: {
          id: s.over, count: say(e.count, { n: end.n, total: version.endings }),
          became: { title: e.became, lines: s.history.map(became).filter(Boolean), empty: e.nothing },
          did: s.marks.length ? { title: e.opened, lines: s.marks } : null,
          missed: { title: e.missed, text: lines(end.missed)[0] },
          tally: Object.keys(s.tally).length ? {
            title: say(e.asked, { n: Object.values(s.tally).reduce((a, b) => a + b, 0) }),
            lines: Object.entries(s.tally).map(([id, n]) => ({ text: asked.options.find(o => o.id === id).short, n })),
          } : null,
        },
        options: numbered([
          ...(again ? [{ id: 'again', label: e.askAgain, note: e.askNote, open: true }] : []),
          { id: 'replay', label: e.again, page: 'replay', open: true },
          { id: 'other', label: e.other, page: 'start', open: true },
        ]),
      };
    },
  };

  // the open card, or null while you walk
  function card() {
    if (!s.at) return null;
    const { kind, id } = s.at, scene = book.scenes[id], at = scene?.target;
    // a dizzy eye makes the wall weaker, not the trust she wants
    const more = at ? { level: scene.who === at ? s.levels[at] : levelOf(at), needs: s.levels[at] } : scene?.options?.some(o => 'chore' in o) ? jobWords() : {};
    const head = ['scene', 'odds', 'door', 'hack'].includes(kind)
      ? { ...face(scene.who, scene.target), said: s.at.said, deltas: changes(s.at.deltas), body: [...(s.at.lead ?? []), ...lines(scene.body, more)] }
      : {};
    return { ...BLANK, kind, id: id ?? kind, ...head, ...CARDS[kind](s.at, scene, more) };
  }

  // always on the screen, and what the world has to show
  function hud() {
    const next = s.over ? { text: null, to: null } : first(data.versions.next[version.next]), count = where => Object.values(s.items).filter(w => w === where).length;
    const bare = { name: s.name, NAME: s.name.toLocaleUpperCase() }, door = nextDoor();
    // short of trust: how to earn it. Or, when force would do but a try cannot be paid for, where compute lies
    const unpaid = door && s.num.compute < RULES.try && !s.rules.includes('noThink') && !s.rules.includes('noHack') && s.num.hacking >= s.levels[door] / 2;
    const earn = door && s.num.trust < s.levels[door] ? (unpaid ? say(ui.door.low, { cost: RULES.try }) : ui.door.earn) : '';
    const about = door ? { Door: book.names[door], wants: s.levels[door], half: Math.ceil(s.levels[door] / 2), earn } : {};
    const sign = who => first(ui.signs[who]).lines.map(l => say(l, bare));
    return {
      job: say(first(data.versions.job[version.next]).text), next: next.text && say(next.text, about), to: next.to, target: placeOf(next.to),
      numbers: Object.entries(ui.numbers).map(([key, n]) => ({ key, name: n.name, tip: n.tip, value: s.num[key] })),
      traits: s.history.map(([id, what]) => (what === 'absorb' ? { text: data.items[id].trait, rule: false } : { text: data.items[id].rule?.trait, rule: true })).filter(t => t.text),
      parts: { mind: count('mind'), bag: count('bag'), tools: s.tools.length, rules: s.rules.length },
      signs: { moti: sign('moti'), tower: sign('tower') },
      ads: !!s.flags.ads,
    };
  }

  return { say, lines, spoken, job, nextDoor, ruled, card, hud };
}
