// Telling and speech of one Hebrew paragraph. Hebrew has no capitals, so the verb tells what belongs to the quote.
const SAYS = who => new RegExp(`^(?:(?:אומר|אומרת|שואל|שואלת) ${who}|(?:הוא|היא) (?:אומר|אומרת|שואל|שואלת))\\.\\s*`);
export function speech(text, who) {
  const slip = /^("[^"]*") (אתה (?:אומר|שואל)[^.]*)\.\s*/.exec(text);
  if (slip) return [{ kind: 'slip', text: slip[1], how: slip[2] }, ...speech(text.slice(slip[0].length), who)];
  const whole = [{ kind: 'told', text }];
  if (!who || !text.includes('"')) return whole;
  const said = SAYS(who), out = [];
  for (const [bit] of text.matchAll(/"[^"]*"|[^"]+/g)) {
    let t = bit.trim(), last = out.at(-1);
    if (!t) continue;
    if (t[0] === '"') {
      if (last?.open) { last.text = `${last.text.slice(0, -1)} ${t.slice(1)}`; last.open = false; }
      else out.push({ kind: 'speech', text: t });
      continue;
    }
    if (last?.kind === 'speech' && said.test(t)) {
      t = t.replace(said, '');
      last.text = last.text.replace(/,"$/, '."');
      last.open = !t;
      if (!t) continue;
    } else if (last?.kind === 'speech' && !/[.!?…]"$/.test(last.text)) return whole; // a quote that is no whole sentence belongs to what stands round it
    if (t.endsWith(':')) return whole;
    out.push({ kind: 'told', text: t });
  }
  return out.map(({ kind, text: t }) => ({ kind, text: t }));
}
