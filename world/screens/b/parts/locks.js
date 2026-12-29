// DOORS AND MACHINES THAT ARE SHUT (docs/visual-comm/plan-b.md 5.3, 5.11). Over each one near you a calm tag: a padlock,
// its number's shape and how much it asks, dotted while shut. When it opens, the padlock springs. While somebody talks
// they wait. Packet B2.
import { STRENGTH } from '../place.js';

export function create(glass) {
  const { kit, link } = glass;
  const tags = new Map(); // ref → { node, key, needs, open, size, spring, box }

  function hear() {
    const list = link.now('locks') ?? [], refs = new Set(list.map(l => l.ref));
    for (const [ref, t] of tags) if (!refs.has(ref)) { t.node.remove(); tags.delete(ref); }
    for (const l of list) {
      const t = tags.get(l.ref);
      if (t && t.open === l.open && t.needs === l.needs && t.key === l.key) continue;
      const opened = Boolean(t && !t.open && l.open);
      t?.node.remove();
      const node = glass.root.appendChild(kit.doorTag(l));
      kit.at(node, null);
      tags.set(l.ref, { node, key: l.key, needs: l.needs, open: l.open, size: null, spring: opened || Boolean(t?.spring), box: null });
      if (opened) link.sound('chord');
    }
  }
  link.on('locks', hear);

  function spring(node) {
    if (glass.calm) return;
    node.querySelector('.b-icon--lockOpen')?.animate([{ rotate: '-40deg', scale: 1.8 }, { rotate: '14deg', scale: .9, offset: .7 }, { rotate: '0deg', scale: 1 }], { duration: 600, easing: 'ease-out' });
  }

  return {
    wants() {
      if (glass.quiet) return [];
      return [...tags].map(([ref, t]) => {
        t.size ??= kit.measure(t.node);
        return { id: `door:${ref}`, side: 'world', how: 'over', ref, w: t.size[0], h: t.size[1], strength: STRENGTH.door };
      });
    },
    put(boxes) {
      for (const [ref, t] of tags) {
        t.box = boxes[`door:${ref}`] ?? null;
        kit.at(t.node, t.box);
        if (t.box && t.spring) { t.spring = false; spring(t.node); } // seen: it springs when you can see it
      }
    },
    probe: () => ({ locks: [...tags].filter(([, t]) => t.box).map(([ref, t]) => ({ ref, needs: t.needs, open: t.open, box: [...t.box] })) }),
    size() { for (const t of tags.values()) t.size = null; },
    end() { for (const t of tags.values()) t.node.remove(); },
  };
}
