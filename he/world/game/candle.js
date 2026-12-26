// One more job on the long walk to the Door (the judge, milestone 1): the sixtieth candle. A small Zip has it beside the
// path. You take it on your back, or pay the Zip to run it up, or leave it. On your back it falls off if you touch the
// broken glass across the way: jump it, or go back for the candle. Roni takes it at the Door (the scene doorAsk).
// Words and places: data/island/road.json ("candle", the spot candleZip, the scene candleZip).
import { heightAt } from '../world/here.js';

const WIDE = 20, BAND = .55, CLEAR = .8, PICK = 1.7; // m: half the glass, half its depth, how high a leap clears it, reach

// what stands where, by what you have chosen: '' | 'zip' | 'back' | 'down' | 'run' | 'left'
const stageOf = s => {
  const f = s.flags;
  if (!s.voice || f.doorDone || f.candleCame) return '';
  return f.candleCarried ? 'back' : f.candleDropped ? 'down' : f.candleSent ? 'run' : f.candleLeft ? 'left' : 'zip';
};

export function createCandle({ data, kit, cast, fx, you, state, apply, say, sound, changed }) {
  const [zx, zz] = data.zip, faces = Math.atan2(6, -10); // the Zip looks down the path, where you come from
  let stage = '', glass = null, strips = [], candle = null, zip = null, mark = [], lies = null, at = null, run = 0, time = 0, prevZ = you.z;

  function glassMesh() {
    const b = kit.build();
    let n = 7;
    const r = () => ((n = (n * 16807) % 2147483647) / 2147483647);
    b.paint('#7FDCEF', '#FFFFFF', { glow: .9, power: 1.2 });
    for (const z of data.glass) {
      for (let x = -WIDE; x <= WIDE; x += 1.05) {
        const cx = x + r() * .7, cz = z + (r() - .5) * .8, y = heightAt(cx, cz), h = .42 + r() * .5;
        b.tube([[cx, y, cz], [cx + (r() - .5) * .45, y + h, cz + (r() - .5) * .45]], [.12 + r() * .1, .004], 4);
        if (r() < .45) b.tube([[cx + .4, y, cz + .2], [cx + .4 + (r() - .5) * .7, y + h * .55, cz + .2]], [.08, .004], 3);
      }
    }
    return b.done('broken glass', { cast: false });
  }
  function candleMeshes() {
    const b = kit.build();
    b.paint('#F4EFE2', '#FFFFFF', { glow: .45 }).tube([[0, 0, 0], [0, .95, 0]], [.14, .14], 10);
    b.paint('#E0557A', '#FF9AB5', { glow: .4 });
    for (const y of [.16, .44, .72]) b.tube([[0, y, 0], [0, y + .09, 0]], [.153, .153], 10);
    b.paint('#2A1A10', '#8A6A4A').tube([[0, .95, 0], [0, 1.06, 0]], [.022, .016], 6);
    const body = b.done('the sixtieth candle', { cast: false });
    const f = kit.build();
    f.paint('#FFB84D', '#FFF1C4', { glow: 1.6, power: 1.2 }).tube([[0, 1.04, 0], [0, 1.19, 0], [0, 1.47, 0]], [.035, .13, .004], 10);
    return { body, flame: f.done('candle flame', { cast: false }) };
  }
  function place(x, y, z, lit = true, tilt = 0) {
    at = { x, y, z };
    candle.body.position.set(x, y, z);
    candle.body.rotation.z = tilt;
    candle.flame.position.set(x, y, z);
    candle.flame.setEnabled(lit);
  }
  const noCandle = () => { candle?.body.dispose(); candle?.flame.dispose(); candle = at = null; };
  const noZip = () => { zip?.dispose(); zip = null; };
  const unmark = () => { mark.forEach(m => m.off()); mark = []; };
  const hugged = () => place(zx + Math.sin(faces + Math.PI) * .55, heightAt(zx, zz) + .25, zz + Math.cos(faces + Math.PI) * .55);

  function enter(next) {
    const was = stage;
    stage = next === 'run' && was !== 'zip' ? '' : next; // paid before this page was opened: it is long gone
    unmark();
    const sharp = stage === 'back' || stage === 'down';
    if (sharp && !glass) {
      glass = glassMesh();
      strips = data.glass.map(z => fx.strip([[-WIDE, z], [WIDE, z]], 1.5, { colour: '#FF5A6E', alpha: .3 }));
    } else if (!sharp && glass) {
      glass.dispose(); glass = null;
      strips.forEach(m => m.off()); strips = [];
    }
    if (stage === 'zip' || stage === 'left' || stage === 'run') zip ??= cast?.make?.('zip', { at: data.zip, yaw: faces }) ?? null;
    else if (was === 'zip' && stage === 'back') { const gone = zip; zip = null; gone?.mood('yes'); setTimeout(() => gone?.dispose(), 1800); }
    else noZip();
    if (!stage) { noCandle(); changed(); return; }
    candle ??= candleMeshes();
    if (stage === 'zip') {
      hugged();
      mark = [fx.beam({ at: [zx, heightAt(zx, zz), zz], height: 16, width: .7, colour: '#FFE3B0', alpha: .3 })];
    } else if (stage === 'left') hugged();
    else if (stage === 'run') run = 0;
    else if (stage === 'back') { if (!at) place(you.x, you.y + 1.4, you.z); }
    else if (stage === 'down') {
      lies ??= { x: you.x, z: you.z + 3 };
      const y = heightAt(lies.x, lies.z);
      place(lies.x, y + .2, lies.z, false, 1.35);
      mark = [fx.hoop(lies.x, lies.z, 1.2, { colour: '#FFB84D', thick: .14, dashes: 10 }), fx.beam({ at: [lies.x, y, lies.z], height: 12, width: .6, colour: '#FFB84D', alpha: .3 })];
    }
    changed();
  }

  function follow(dt) { // over your right shoulder, a little behind, on a soft spring
    const h = you.heading ?? 0, rx = Math.cos(h), rz = -Math.sin(h), fwx = -Math.sin(h), fwz = -Math.cos(h), k = 1 - Math.exp(-14 * dt);
    const tx = you.x + rx * .7 - fwx * .3, ty = you.y + 1.35 + .05 * Math.sin(time * 3), tz = you.z + rz * .7 - fwz * .3;
    if (!at || Math.hypot(tx - at.x, tz - at.z) > 8) return place(tx, ty, tz); // you were set down elsewhere (R)
    place(at.x + (tx - at.x) * k, at.y + (ty - at.y) * k, at.z + (tz - at.z) * k);
  }
  function cross() {
    for (const z of data.glass) {
      if (Math.abs(you.z - z) >= BAND || Math.abs(you.x) >= WIDE || you.y - heightAt(you.x, z) >= CLEAR) continue;
      lies = { x: you.x, z: z + (prevZ >= z ? 2.6 : -2.6) }; // on the side you came from
      fx.burst({ at: [you.x, you.y + 1.2, you.z], n: 30, colour: '#FFB84D', speed: 4, up: 4, gravity: 14, length: .7 });
      sound('shove');
      apply({ unset: 'candleCarried', set: 'candleDropped' });
      say(data.dropped);
      return;
    }
  }

  return {
    get panel() { return stage === 'back' ? { title: data.title, text: data.carry } : stage === 'down' ? { title: data.title, text: data.fell } : null; },
    get at() { return at && { ...at, stage }; },
    update(dt) {
      time += dt;
      const next = stageOf(state());
      if (next !== stage && !(next === 'run' && stage === '')) enter(next);
      if (stage === 'back') { follow(dt); cross(); } else if (stage === 'down') {
        if (Math.hypot(you.x - lies.x, you.z - lies.z) < PICK && Math.abs(you.y - heightAt(lies.x, lies.z)) < 2) {
          sound('spark', { step: 3 });
          fx.ring({ at: [lies.x, heightAt(lies.x, lies.z), lies.z], size: 2.4, colour: '#FFB84D', length: .4 });
          apply({ unset: 'candleDropped', set: 'candleCarried' });
        }
      } else if (stage === 'run') { // the Zip runs it up the path, the candle out in front
        run += dt;
        const z = zz - run * 13, y = heightAt(zx, z);
        zip?.place(zx, null, z, 0);
        zip?.clip('walk', 2.5);
        place(zx, y + .9, z - .6);
        if (run > 3.2) { noZip(); noCandle(); stage = ''; }
      }
      if (candle && stage !== 'down') candle.flame.scaling.set(1 + .14 * Math.sin(time * 13), 1, 1 + .14 * Math.cos(time * 11));
      prevZ = you.z;
    },
  };
}
