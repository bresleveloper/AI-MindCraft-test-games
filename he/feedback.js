// The short form: what a tester answers, the exact text that comes of it, and the ways to hand it over: copy it, post
// it as a GitHub issue, or send it (when settings.js names a form service). composeText, issueLink, browserName and
// sentence are pure, and check.mjs also uses them in Node: nothing here touches the page before createForm().
// hebrew/site.mjs builds the Hebrew one from this file: it names what no longer fits.
export const DOORS = { world: 'ההרחבה: הדרך החוצה', 'babylon-story': 'הסיפור באי הדיגיטלי', 'babylon-climb': 'הדרך למעלה (באי הדיגיטלי)', 'old-story': 'הסיפור הישן', 'new-story': 'הסיפור החדש', 'old-climb': 'הדרך למעלה (הישנה)', 'new-climb': 'הדרך למעלה (החדשה)' };
export const COPIED = 'הועתק. עכשיו שולחים למי ששלח לך את הקישור.';
const REFUSED = 'הדפדפן לא הסכים להעתיק. הטקסט למעלה מסומן: לוחצים Ctrl+C (ב־Mac זה Cmd+C), ושולחים למי ששלח לך את הקישור.';
const DRAFT = 'aimindcraft-he-draft';
const LIMIT = 6000; // encoded characters of the text of a GitHub issue that a link carries
export const CUT = '(נחתך פה: ארוך מדי לקישור.)';
const TEXTS = ['stopped', 'best', 'lost', 'again', 'learned'];
const empty = () => ({ played: [], ending: '', stopped: '', best: '', lost: '', again: '', learned: '', last: null });

export function composeText(a, { minutes = {}, browser, size }) {
  const answer = (label, text) => (text.trim() ? `${label}: ${text.trim().replace(/\r?\n/g, '\n   ')}` : null);
  const answers = [
    a.played.length ? `1. שיחקתי: ${a.played.map(id => DOORS[id]).join('; ')}` : null,
    a.ending ? `2. הגעתי לסוף: ${a.ending === 'yes' ? 'כן' : 'לא'}` : null,
    a.ending === 'no' ? answer('   הפסקתי כי', a.stopped) : null,
    answer('3. הכי זכור לי', a.best),
    answer('4. לא ברור או משעמם', a.lost),
    answer('5. לשחק שוב', a.again),
    answer('6. גיליתי על AI', a.learned),
  ].filter(Boolean);
  const times = Object.entries(DOORS).filter(([id]) => minutes[id] > 0).map(([id, name]) => `${name} ${minutes[id]}`);
  return [
    'משוב על AI MindCraft בעברית', '',
    ...(answers.length ? [...answers, ''] : []),
    ...(times.length ? [`דקות משחק: ${times.join('; ')}`] : []),
    `דפדפן: ${browser}`, `חלון: ${size}`,
    'המשחקים מ־25 בדצמבר', // which games these answers are about
  ].join('\n');
}

// "Chrome 159, Windows": short enough that a tester can read what is added
export function browserName(agent, hints) {
  const system = hints?.platform || (/Windows|Android|iPhone|iPad|CrOS|Mac OS X|Linux/.exec(agent)?.[0] ?? 'מערכת לא ידועה').replace('Mac OS X', 'macOS');
  const known = [[/Edg\/(\d+)/, 'Edge'], [/OPR\/(\d+)/, 'Opera'], [/Firefox\/(\d+)/, 'Firefox'], [/(?:Chrome|CriOS)\/(\d+)/, 'Chrome'], [/Version\/(\d+).*Safari/, 'Safari']];
  const [pattern, name] = known.find(([p]) => p.test(agent)) ?? [];
  return name ? `${name} ${pattern.exec(agent)[1]}, ${system}` : agent;
}

// a filled-in new issue of the repository that serves this page: <owner>.github.io/<repo>/. null anywhere else
export function issueLink(address, title, body) {
  const url = new URL(address);
  const owner = /^([a-z\d-]+)\.github\.io$/i.exec(url.hostname)?.[1], repo = url.pathname.split('/')[1];
  if (!owner || !repo || /\.html?$/i.test(repo)) return null;
  const size = text => encodeURIComponent(text).length;
  let text = body.toWellFormed?.() ?? body;
  const cut = size(text) > LIMIT;
  if (cut) {
    const note = `\n\n${CUT}`, all = Array.from(text); // whole characters, never half of one
    let low = 0, high = all.length;
    while (low < high) {
      const half = Math.ceil((low + high) / 2);
      if (size(all.slice(0, half).join('') + note) <= LIMIT) low = half;
      else high = half - 1;
    }
    text = all.slice(0, low).join('') + note;
  }
  return { href: `https://github.com/${owner}/${repo}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(text)}`, cut };
}

const IN = { 'world': 'בהרחבה', 'babylon-story': 'בסיפור שבאי הדיגיטלי', 'babylon-climb': 'ב“הדרך למעלה” שבאי הדיגיטלי', 'old-story': 'בסיפור הישן', 'new-story': 'בסיפור החדש', 'old-climb': 'ב“הדרך למעלה” הישנה', 'new-climb': 'ב“הדרך למעלה” החדשה' };
export const sentence = ({ id, minutes }) => {
  const time = minutes === null ? '' : ` ${minutes < 1 ? 'רק רגע' : minutes === 1 ? 'דקה' : `${minutes} דקות`}`;
  return `שיחקת${time} ${IN[id]}. איך היה?`;
};

// wires the form of index.html. minutes(): how long each game was played. The draft stays in this browser
export function createForm({ endpoint, minutes }) {
  const $ = id => document.getElementById(id);
  const form = $('form'), preview = $('preview'), status = $('status'), issue = $('issue'), send = $('send');
  const boxes = [...form.elements.played];

  let draft = empty();
  try { draft = { ...draft, ...JSON.parse(localStorage.getItem(DRAFT)) }; } catch { /* storage can be switched off */ }
  for (const box of boxes) box.checked = draft.played.includes(box.value);
  form.elements.ending.value = draft.ending;
  for (const name of TEXTS) form.elements[name].value = draft[name];

  const answers = () => ({
    played: boxes.filter(b => b.checked).map(b => b.value),
    ending: form.elements.ending.value,
    ...Object.fromEntries(TEXTS.map(name => [name, form.elements[name].value])),
    last: draft.last,
  });
  const facts = () => ({ minutes: minutes(), browser: browserName(navigator.userAgent, navigator.userAgentData), size: `${innerWidth}x${innerHeight}` });
  const save = () => { try { localStorage.setItem(DRAFT, JSON.stringify(draft)); } catch { /* switched off */ } };

  function refresh() {
    draft = answers();
    $('stopped-row').hidden = draft.ending !== 'no';
    if (draft.last && DOORS[draft.last.id]) $('how-was').textContent = sentence(draft.last);
    const text = composeText(draft, facts());
    preview.textContent = text;
    const which = draft.played.map(id => DOORS[id]).join(', ');
    const link = issueLink(location.href, which ? `משוב בעברית: ${which}` : 'משוב בעברית', text);
    issue.hidden = $('issue-note').hidden = !link;
    if (link) issue.href = link.href;
    $('cut').hidden = !link?.cut;
  }
  function changed() {
    status.textContent = '';
    refresh();
    save();
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(preview.textContent);
      status.textContent = COPIED;
    } catch {
      getSelection().selectAllChildren(preview);
      status.textContent = REFUSED;
    }
  }
  async function post() {
    status.textContent = 'שולח…';
    try {
      const reply = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ ...draft, ...facts(), text: preview.textContent }),
      });
      if (!reply.ok) throw new Error(reply.status);
      status.textContent = 'נשלח. תודה.';
    } catch {
      await copy();
      status.textContent = `השליחה לא הצליחה. ${status.textContent}`;
    }
  }

  form.addEventListener('input', changed);
  form.addEventListener('change', changed);
  form.addEventListener('submit', e => e.preventDefault());
  addEventListener('resize', refresh);
  $('copy').addEventListener('click', copy);
  send.hidden = !endpoint;
  send.addEventListener('click', post);
  refresh();

  return {
    // back from a game: its box is ticked, and the heading says what you played
    returned(id, took) {
      draft.last = { id, minutes: took };
      form.querySelector(`input[name="played"][value="${id}"]`).checked = true;
      changed();
    },
  };
}
