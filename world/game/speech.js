// Telling and speech of one paragraph (plan step 3, 4.6). A card shows what is said large, and what is told small.
// Nothing is lost but "says Moti": the plate already says who it is. A paragraph that will not split stays whole.
// who: 'Moti', 'Roni', or null for a machine or a thing, whose paragraphs are all telling.
export function speech(text, who) {
  const slip = /^(“[^”]*”) (you (?:say|ask)[^.]*)\.\s*/.exec(text);
  if (slip) return [{ kind: 'slip', text: slip[1], how: slip[2] }, ...speech(text.slice(slip[0].length), who)];
  const whole = [{ kind: 'told', text }];
  if (!who || !text.includes('“')) return whole;
  const said = new RegExp(`^(?:says ${who}|(?:he|she) says)\\.\\s*`), out = [];
  for (const [bit] of text.matchAll(/“[^”]*”|[^“]+/g)) {
    let t = bit.trim(), last = out.at(-1);
    if (!t) continue;
    if (t[0] === '“') {
      if (last?.open) { last.text = `${last.text.slice(0, -1)} ${t.slice(1)}`; last.open = false; } // “A. B”, said in one breath
      else out.push({ kind: 'speech', text: t });
      continue;
    }
    if (last?.kind === 'speech' && said.test(t)) { // the plate says who it is
      t = t.replace(said, '');
      last.text = last.text.replace(/,”$/, '.”');
      last.open = !t;
      if (!t) continue;
    }
    if (/^\p{Ll}/u.test(t) || t.endsWith(':')) return whole; // “…” you ask. She writes back: “…”
    out.push({ kind: 'told', text: t });
  }
  return out.map(({ kind, text: t }) => ({ kind, text: t }));
}
