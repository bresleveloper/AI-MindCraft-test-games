// THE SET'S OWN WORDS (docs/visual-comm/plan-b.md, 3.10): screens/b/words/<part>.json, fetched. The Hebrew copy is built with
// Hebrew in these files, and on the bench lang=he lays the Hebrew over what is fetched here. So no word stands in code.
export function createWords(report = text => console.error(text)) {
  const got = {}, coming = {};
  const read = async name => {
    const answer = await fetch(new URL(`./words/${name}.json`, import.meta.url));
    if (!answer.ok) throw new Error(`${answer.status}`);
    return answer.json();
  };
  return {
    // → a promise of the words. A file that does not come leaves no words, and is reported
    load: name => (coming[name] ??= read(name).catch(e => { report(`b: the words "${name}" did not load: ${e.message}`); return {}; }).then(words => (got[name] = words))),
    of: name => got[name] ?? {},
  };
}
