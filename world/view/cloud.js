// The Cloud (docs/plan-babylon-digital.md, 2.4): a sheer cliff of 84 glass pipes full of machines, five servers on its
// top with lights that run, and sheets of cloud round it. Where you stand: the pipes stand in flanges, with collars at
// their joints, cables run along the foot of the cliff with light flowing to the gate, and here and there is a hatch. The
// gate (drawn by view/home/machines.js) is let into the cliff: a portal, a way in behind it, and a trunk of light up to a server.
// North of the gate and out to the way lies an apron of the same machines: conduits, low boxes, grilles, cases.
// High on the side towards the jetty is a window for the copy that you may leave there: it waves when you sail.
//   createCloud(stage, kit, { calm }) → { copy(there, waving), update(state, dt) }
import { v3 } from './shade.js';
import { CLOUD, cloudRadius, SERVERS } from '../world/places.js';
import { shown } from '../world/net.js';

const TAU = Math.PI * 2, PIPES = 84;
const dice = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ---- the gate's own frame: where view/home/machines.js draws it, x along the cliff, z out from it ----
export const GATE = [93.4, -20.8]; // view/home/machines.js hangs the gate's leaves here too
const OUT = (() => { const dx = GATE[0] - CLOUD.x, dz = GATE[1] - CLOUD.z, l = Math.hypot(dx, dz); return [dx / l, dz / l]; })();
const ALONG = [OUT[1], -OUT[0]];
const AG = Math.atan2(OUT[1], OUT[0]); // its angle round the Cloud
const local = (px, pz) => { const dx = px - GATE[0], dz = pz - GATE[1]; return [dx * ALONG[0] + dz * ALONG[1], dx * OUT[0] + dz * OUT[1]]; };
// the cliff is cut back round the gate, up to NICHE metres high, deeper still behind the doorway. The portal's front stands
// at z = front(x), on a slant, as the cliff runs
const NICHE = 13.4, SLANT = .217, front = x => -1.05 - .22 * x;
function niche(p, y) {
  if (y > NICHE) return p;
  const [lx, lz] = local(p[0], p[2]), ax = Math.abs(lx);
  if (ax > 4.4 || lz < -8) return p;
  const most = front(lx) - (ax < 2.2 ? 2.4 : .45);
  if (lz <= most) return p;
  const back = (lz - most) * Math.min(1, (4.4 - ax) / 1.1);
  return [p[0] - OUT[0] * back, p[1], p[2] - OUT[1] * back];
}

// What a part is, is told by the alpha of its colour (vC.a): 1 to 84 a pipe (its number), 100 to 135 a server's lamp
// (100 + 8 * server + column), 200 to 204 a running strip on a server, 300 a cable, 400 the trunk and the portal's lights;
// 0 all else of this mesh (tops, flanges). uRun is 0 when you asked for a calm screen: nothing runs
const CLIFF = `
  float id=floor(vC.a+.5), t=uTime*uRun;
  if(id<99.5){
    float y=vP.y-3.; body*=.55+.80*smoothstep(0.,48.,y);
    if(id>.5){ own=vec3(0.); float u=vQ.x+99., fy=y/3.1, wy=fwidth(fy), seam=(1.-smoothstep(.012,.012+1.3*wy,abs(fract(fy)-.5)))*min(1.,.05/max(wy,1e-4)); body*=1.-.3*seam; own+=${v3('#7FB4FF')}*seam*(.05+.4*(1.-smoothstep(5.,17.,y))); // lit joints low down
      vec2 cs=vec2(.40,.62), cp=vec2(u,y)/cs, cc=floor(cp), cq=abs(fract(cp)-.5); float r=h21(cc+id*13.7), wc=max(fwidth(cp.x),fwidth(cp.y)); // small lights of machines behind the glass
      float on=step(.60,r)*step(.32,fract(r*17.+t*(.1+.4*r)))*step(.74,h21(vec2(id,5.3)));
      own+=mix(${v3('#5F9BFF')},${v3('#EAF2FF')},fract(r*31.))*on*(1.-smoothstep(.20,.20+max(wc,1e-4),cq.x))*(1.-smoothstep(.13,.13+max(wc,1e-4),cq.y))*.75*min(1.,.5/max(wc,1e-4));
      for(int i=0;i<2;i++){ float s=h21(vec2(id,float(i)*7.+3.)); if(s<.40){ float f=fract((y+s*300.)/(30.+40.*s)+t*(.03+.10*fract(s*53.))), len=.16+.22*fract(s*91.); // bars of light run down
        float bar=smoothstep(len,0.,f)*smoothstep(0.,.012,f), b=abs(vQ.x-.5); own+=${v3('#E6F4FF')}*bar*step(abs(vQ.x),20.)*(1.9*(1.-smoothstep(.12,.17+fwidth(vQ.x),b))+.4*exp(-b*b/.3)); } } }
  } else if(id<199.5){ // a lamp on a server: a wave runs up the rows, and here and there one blinks
    float s=floor((id-99.5)/8.), col=id-100.-8.*s, row=floor((vP.y-46.)/1.1+.5), r=h21(vec2(id,row));
    own=body*(.35+2.5*pow(max(0.,sin(t*2.6-row*1.05-col*.45-s*1.7)),8.))*(r>.86?step(.5,fract(t*(.6+r)+r*7.)):1.);
  } else if(id<299.5){ own=body*(.2+3.*pow(fract(vP.y/9.-t*.6+(id-200.)*.37),12.)); // up the edges of a server
  } else if(id<399.5){ float a=atan(vP.z-(${CLOUD.z.toFixed(1)}),vP.x-${CLOUD.x.toFixed(1)})-${AG.toFixed(4)}; a=abs(atan(sin(a),cos(a))); float away=length(vP.xz-vec2(${CLOUD.x.toFixed(1)},${CLOUD.z.toFixed(1)})); vec3 lit=body; body*=.24; own=lit*(.05+2.4*pow(max(0.,sin(a*28.+away+t*3.)),18.)); // along a cable, to the gate: dark glass, beads of light
  } else own=body*(.22+2.4*pow(fract(vP.y/8.-t*.5),14.)); // up the trunk, to the servers`;

// ---- the copy at its window: it faces the jetty, between the sheets of cloud ----
const COPY = { a: 4.16, y: 22 }; // its angle round the Cloud, and the height of the window's middle
function copyAtWindow(stage, kit, calm) {
  const B = globalThis.BABYLON, { x, z } = CLOUD, { a, y } = COPY, r = cloudRadius(a, y) + 1.7;
  const node = new B.TransformNode('copy window', stage.scene);
  node.position.set(x + Math.cos(a) * r, y, z + Math.sin(a) * r);
  node.rotation.y = Math.atan2(Math.cos(a), Math.sin(a)); // its +z points out of the cliff

  const w = kit.build();
  w.paint('#22386C', '#CFE1FF', { power: 1.3 }).box(0, 0, -.6, 10.4, 12.4, 1.2, { bevel: .25 }); // the frame
  w.paint('#0B1838', '#7FB4FF', { glow: .05, power: .8 }).box(0, 0, .04, 8.8, 10.8, .1, { bevel: 0 });
  w.paint('#FFD9A0', '#FFFFFF', { glow: .7, power: 0 }).box(0, -5.6, .3, 8.8, .3, .7, { bevel: .05 }); // the sill, lamp lit
  w.paint('#9FE8FF', '#FFFFFF', { glow: 1.3, power: .6 }).push([0, 1.3, .5], [Math.PI / 2, 0, 0]).round(0, 0, 2, 0, .3, 28).pop(); // you: a light
  w.paint('#FFC64A', '#FFF1C0', { glow: 1.6, power: 0 }).tube(Array.from({ length: 33 }, (_, i) => [2.6 * Math.cos(i / 32 * TAU), 1.3 + 2.6 * Math.sin(i / 32 * TAU) * .32, .8 + Math.sin(i / 32 * TAU) * .5]), .22, 6); // and its ring
  w.paint('#7FD4FF', '#FFFFFF', { glow: .8, power: .6 }).tube([[0, -1, .5], [0, -3, .6], [0, -5, .7]], [.5, 1.1, 1.5], 12);
  const frame = w.done('copy window', { parent: node, cast: false, more: 'dist*=.5;' });

  const shoulder = new B.TransformNode('copy arm', stage.scene);
  shoulder.parent = node;
  shoulder.position.set(1, -1.6, 1);
  const h = kit.build();
  h.paint('#BFF0FF', '#FFFFFF', { glow: 1.4, power: .5 }).tube([[0, 0, 0], [0, 2.1, 0], [0, 3.6, 0]], [.55, .4, .34], 10);
  h.push([0, 3.9, 0], [Math.PI / 2, 0, 0]).round(0, 0, .62, -.3, .3, 14).pop(); // its hand
  const arm = h.done('copy arm', { parent: shoulder, cast: false, more: 'dist*=.5;' });
  const glow = kit.lights('copy lamp', [[0, 1.3, 1.6, .9, 1, .85, .55, 1]], { parent: node });

  const meshes = [frame, arm, glow.mesh];
  let there = false, waving = false, time = 0;
  const show = on => { there = on; for (const mesh of meshes) mesh.setEnabled(on); };
  show(false);
  return {
    copy(on, wave) { if (Boolean(on) !== there) show(Boolean(on)); waving = wave; },
    update(state, dt) {
      if (!there) return;
      if (!calm) time += dt;
      shoulder.rotation.z = waving ? -.62 + .45 * Math.sin(time * 6) : -2.55; // up and waving, or down by its side
    },
  };
}

export function createCloud(stage, kit, { calm = stage.calm } = {}) {
  const b = kit.build(), k = kit.build(), rnd = dice(7), { x, z, h } = CLOUD; // b: with the cliff's shader; k: all else
  const around = (a, r) => [x + Math.cos(a) * r, z + Math.sin(a) * r];
  const ground = (a, d) => shown(...around(a, cloudRadius(a, 2) + d));

  // ---- the pipes, their tops, and what holds their feet ----
  const lines = h2 => [[0, -h2, 99, h2], [0, -h2, 99, h2], [0, h2, 99, h2], [0, h2, 99, h2]]; // rims above and below only
  const facing = (A, C) => { const dx = C[0] - A[0], dz = C[2] - A[2], l = Math.hypot(dx, dz) || 1; return [dz / l, .04, -dx / l]; };
  for (let i = 0; i < PIPES; i++) {
    const a0 = i / PIPES * TAU, a1 = (i + 1) / PIPES * TAU, am = (a0 + a1) / 2, lift = rnd() < .3 ? -.7 - 2.2 * rnd() : 0, out = .55 + .8 * rnd();
    const face = ['#223A78', '#263F82', '#1D3269', '#2B4890'][Math.floor(rnd() * 4)];
    // round the pipe: it bulges to no more than .3 m past the edge of the cloud's solid (world/solids.js), so as not to
    // swallow you
    const round = [[a0, -1.3], [a0 + (a1 - a0) * .24, out * .8 - 1.05], [am, out - 1.05], [a1 - (a1 - a0) * .24, out * .8 - 1.05], [a1, -1.3]];
    const ring = (y, grow = 0) => round.map(([a, o]) => { const r = cloudRadius(a, y) + o + grow; return niche([x + Math.cos(a) * r, y, z + Math.sin(a) * r], y); });
    const [lx, lz] = local(...around(am, cloudRadius(am, 4)));
    const near = lz > -8 && Math.abs(lx) < 6;
    const rows = (near ? [0, NICHE, NICHE + .35, h * .5, h + lift] : [0, h * .5, h + lift]).map(y => ring(y));
    b.paint(face, '#BFD4FF', { glow: i + 1, power: .55 });
    for (let j = 0; j < rows.length - 1; j++) {
      for (let s = 0; s < 4; s++) {
        const A = rows[j][s], C = rows[j][s + 1], D = rows[j + 1][s + 1], E = rows[j + 1][s], w = Math.hypot(C[0] - A[0], C[2] - A[2]) / 2;
        const across = s === 0 ? [-99, -99 + 2 * w, -99 + 2 * w, -99] : s === 3 ? [99 - 2 * w, 99, 99, 99 - 2 * w] : [0, 2 * w, 2 * w, 0];
        b.quad(A, C, D, E, { n: facing(A, C), q: across.map(u => [u, 0, 99, 99]) });
      }
    }
    // its top: a wedge to the middle, lit along its outer edge only
    b.paint('#3C5CA8', '#E6F0FF', { power: .9 });
    const t = rows[rows.length - 1], mid = a => { const [px, pz] = around(a, 24); return [px, h + lift, pz]; };
    const m0 = mid(a0), m1 = mid(a1), edge = [[0, 0, .001, 99], [0, 0, .001, 99], [0, 0, 7, 99], [0, 0, 7, 99]], none = Array(4).fill([0, 0, 99, 99]);
    for (const [s, m] of [[0, m0], [1, m0], [2, m1], [3, m1]]) b.quad(t[s], t[s + 1], m, m, { n: [0, 1, 0], q: edge });
    b.quad(t[2], m1, m0, m0, { n: [0, 1, 0], q: none });

    // ---- at the foot: a flange in the ground, and a collar at the first joint above your head ----
    const g = ground(am, .6), portal = lz > -8 && Math.abs(lx) < 3.4;
    if (g < .8 || portal) continue;
    const collar = (y0, y1, grow) => {
      const A = ring(y0, grow), C = ring(y1, grow), inner = ring(y1, -.02);
      for (let s = 0; s < 4; s++) {
        const n = facing(A[s], A[s + 1]);
        b.quad(A[s], A[s + 1], C[s + 1], C[s], { n, q: lines((y1 - y0) / 2) });
        b.quad(inner[s], inner[s + 1], C[s + 1], C[s], { n: [0, 1, 0], q: lines(grow / 2 + .01) });
      }
    };
    const joint = 4.55 + 3.1 * Math.ceil((g + 1.2 - 4.55) / 3.1);
    b.paint('#3A64B4', '#CFE1FF', { power: .9 });
    collar(g - .5, g + .34, .17);
    b.paint('#4A76C8', '#E6F0FF', { power: .8 });
    collar(joint - .11, joint + .11, .11);
    if (i % 7 === 3 && Math.abs(Math.atan2(Math.sin(am - AG), Math.cos(am - AG))) > .24) { // a hatch, to get at the machines
      const r = cloudRadius(am, g + 1.2) + out - 1.03, [px, pz] = around(am, r);
      k.paint('#1D3468', '#CFE1FF', { power: 1.2 }).at(px, g, pz, Math.PI / 2 - am).box(0, 1.2, -.08, .9, 1.36, .3, { bevel: .03 });
      k.paint('#2B4F92', '#E6F0FF', { power: .9 }).box(0, 1.2, .07, .68, 1.12, .06, { bevel: .015 });
      k.paint('#5F9BFF', '#FFFFFF', { glow: .55, power: 0 });
      for (let s = 0; s < 4; s++) k.box(-.08, .84 + s * .1, .105, .34, .028, .01, { bevel: 0, rim: false });
      k.paint('#8FF5E1', '#FFFFFF', { glow: 1.6, power: 0 }).box(.2, 1.62, .11, .07, .07, .03, { bevel: 0, rim: false });
      k.paint('#BFD4FF', '#FFFFFF', { glow: .2, power: .6 }).box(.22, 1.12, .12, .06, .34, .05, { bevel: .012 });
      k.here();
    }
  }
  // the top is closed, under the servers
  k.paint('#2B4890', '#E6F0FF', { power: .5 }).round(x, z, 24.2, h - 3.3, h - .05, 64);

  // ---- the gate's portal ----
  const G = shown(...GATE), yaw = Math.atan2(OUT[0], OUT[1]) + SLANT, at = [GATE[0] + OUT[0] * front(0), GATE[1] + OUT[1] * front(0)];
  const port = (px, py, pz) => [at[0] + px * Math.cos(yaw) + pz * Math.sin(yaw), G + py, at[1] - px * Math.sin(yaw) + pz * Math.cos(yaw)];
  k.at(at[0], G, at[1], yaw);
  for (const s of [-1, 1]) {
    k.paint('#1D3468', '#E6ECFF', { power: 1.1 }).box(s * 2.36, 2.7, -.4, .96, 6.7, .7, { bevel: .09 }); // the jambs
    k.paint('#2B4890', '#E6ECFF', { power: 1.2 }).box(s * 1.94, 2.48, -.17, .22, 6.25, .5, { bevel: .04 });
    k.paint('#34609F', '#FFFFFF', { power: 1.1, glow: .06 }).box(s * 2.36, -.1, -.3, 1.2, .9, .78, { bevel: .07 }); // their feet
    for (const y of [1.55, 3.75]) k.paint('#34609F', '#FFFFFF', { power: 1 }).box(s * 2.36, y, -.37, 1.08, .16, .72, { bevel: .03 });
    k.paint('#11244F', '#7FB4FF', { power: .6 }).box(s * 1.81, 2.45, -1.02, .12, 4.9, 2, { bevel: 0 }); // the way in: its sides
  }
  k.paint('#1D3468', '#E6ECFF', { power: 1.1 }).box(0, 6.35, -.38, 6.2, .72, .82, { bevel: .1 }); // the lintel
  k.paint('#3E6FA8', '#FFFFFF', { power: 1, glow: .08 }).box(0, 6.83, -.3, 6.64, .2, .98, { bevel: .05 });
  k.paint('#16295A', '#9CC2FF', { power: .8 }).box(0, 5.45, -.32, 3.72, 1.14, .42, { bevel: .05 }); // over the doorway
  k.paint('#E6ECFF', '#FFFFFF', { glow: .9, power: 0 }).box(0, 6.35, .05, 5.3, .06, .03, { bevel: 0, rim: false });
  k.paint('#9CC2FF', '#FFFFFF', { glow: .7, power: 0 });
  for (let s = -4; s <= 4; s++) k.box(s * .36, 5.45, -.09, .09, .5 - .08 * Math.abs(s), .03, { bevel: 0, rim: false });
  k.paint('#11244F', '#7FB4FF', { power: .6 }).box(0, 4.93, -1.02, 3.74, .14, 2, { bevel: 0 }); // the way in: its ceiling,
  k.paint('#0C1A3C', '#5CA8FF', { power: .7 }).box(0, 2.45, -2.06, 3.74, 5.1, .12, { bevel: 0 }); // its end
  k.paint('#16295A', '#9CC2FF', { power: 1 }).box(0, -.3, -1.02, 3.74, .66, 2, { bevel: 0 }); // and floor
  for (let n = 1; n <= 3; n++) { // frames of light, one behind the other
    const wide = 1.75 - .2 * n, high = 4.85 - .34 * n, back = -.5 * n - .08;
    k.paint('#5F9BFF', '#E6ECFF', { glow: .2 + .2 * n, power: .9 });
    for (const s of [-1, 1]) k.box(s * wide, high / 2, back, .09, high, .09, { bevel: .012 });
    k.box(0, high, back, wide * 2 + .09, .09, .09, { bevel: .012 });
    for (const s of [-1, 1]) k.box(s * (wide * .5), .04, back + .2, .08, .02, .3, { bevel: 0, rim: false });
  }
  k.paint('#F4F8FF', '#FFFFFF', { glow: 1.4, power: 0 }).box(0, 1.75, -1.99, .06, 2.7, .03, { bevel: 0, rim: false }); // far in, a door ajar
  k.paint('#5F9BFF', '#FFFFFF', { glow: .7, power: 0 });
  for (const s of [-1, 1]) k.box(s * .26, 1.75, -1.99, .025, 3.1, .03, { bevel: 0, rim: false });
  k.here();
  // lights that run up the jambs
  b.paint('#BFD4FF', '#FFFFFF', { glow: 400, power: 0 }).at(at[0], G, at[1], yaw);
  for (const s of [-1, 1]) for (const dx of [-.19, .19]) b.box(s * 2.36 + dx, 2.95, -.045, .07, 5.3, .03, { bevel: 0, rim: false });
  b.here();

  // ---- cables: from the gate's posts into the jambs, and along the foot of the cliff both ways ----
  const clamp = (p, turn) => k.paint('#34609F', '#CFE1FF', { power: 1 }).at(p[0], p[1] - .02, p[2], turn).box(0, 0, 0, .44, .2, .2, { bevel: .03 }).here();
  for (const s of [-1, 1]) {
    const post = [GATE[0] + ALONG[0] * s * 1.7 - OUT[0] * .15, G + .1, GATE[1] + ALONG[1] * s * 1.7 - OUT[1] * .15];
    b.paint('#7FB4FF', '#FFFFFF', { glow: 300, power: 0 }).tube([port(s * 2.3, .14, -.1), port(s * 2.2, .1, .3), post], .09, 6);
    k.paint('#34609F', '#E6ECFF', { power: 1.1 }).at(post[0], G, post[2], Math.atan2(OUT[0], OUT[1])).box(0, .13, 0, .34, .26, .34, { bevel: .04 }).here(); // its plug
    // beside the cliff: south of the gate the angle falls, north of it the angle grows
    for (const [off, r, sides] of [[.55, .11, 7], [.86, .07, 6]]) {
      const way = [port(s * 2.75, .16, -.12)];
      let count = 0;
      for (let a = AG - s * .11; Math.abs(a - AG) < 1.15; a -= s * .045) {
        const [px, pz] = around(a, cloudRadius(a, 1) + off), y = shown(px, pz);
        if (y < 1.2) break;
        way.push([px, y + r, pz]);
        if (off < .6 && ++count % 5 === 0) clamp([px, y + r, pz], Math.PI / 2 - a);
      }
      const end = way[way.length - 1];
      way.push([end[0] - (end[0] - x) * .03, end[1] - .7, end[2] - (end[2] - z) * .03]); // and into the ground
      b.paint(off < .6 ? '#5F9BFF' : '#BFD4FF', '#FFFFFF', { glow: 300, power: 0 }).tube(way, r, sides);
    }
  }

  // ---- the apron, north of the gate and out towards the way: conduits to low boxes, grilles in the floor, a case or two ----
  const spot = (a, d) => around(a, cloudRadius(a, 1) + d);
  const run = points => { // along the ground through [x, z]
    const way = [];
    points.forEach(([px, pz], i) => {
      const [qx, qz] = points[i + 1] ?? [px, pz], n = i < points.length - 1 ? Math.ceil(Math.hypot(qx - px, qz - pz) / .6) : 1;
      for (let j = 0; j < n; j++) { const ux = px + (qx - px) * j / n, uz = pz + (qz - pz) * j / n; way.push([ux, shown(ux, uz) + .08, uz]); }
    });
    b.paint('#5F9BFF', '#FFFFFF', { glow: 300, power: 0 }).tube(way, .08, 6);
  };
  const hub = ([px, pz], swing) => {
    const g = shown(px, pz);
    k.paint('#1D3468', '#CFE1FF', { power: 1.2 }).round(px, pz, 1.05, g - .35, g + .08, 6, { bevel: .03 });
    k.paint('#2B4F92', '#E6F0FF', { power: 1.1 }).at(px, g, pz, swing).box(0, .2, 0, .9, .28, .62, { bevel: .05 });
    k.paint('#8FF5E1', '#FFFFFF', { glow: 1.1, power: 0 });
    for (const u of [-.26, 0, .26]) k.box(u, .35, 0, .08, .02, .4, { bevel: 0, rim: false });
    k.here();
  };
  const grille = ([px, pz], swing, wide, deep) => {
    k.paint('#16295A', '#BFD4FF', { power: 1.3 }).at(px, shown(px, pz), pz, swing).box(0, -.11, 0, wide, .26, deep, { bevel: .03 });
    k.paint('#5F9BFF', '#FFFFFF', { glow: .5, power: 0 });
    const slots = Math.floor((wide - .5) / .3);
    for (let i = 0; i <= slots; i++) k.box((i - slots / 2) * .3, .024, 0, .07, .01, deep - .4, { bevel: 0, rim: false });
    k.here();
  };
  const crate = ([px, pz], swing) => { // a machine lying ready: low, with its drive slots lit
    k.paint('#2B4890', '#E6F0FF', { power: 1.3 }).at(px, shown(px, pz), pz, swing).box(0, .2, 0, 1.7, .4, .85, { bevel: .06 });
    k.paint('#0E1C40', '#7FB4FF', { power: .9 }).box(0, .41, 0, 1.45, .05, .62, { bevel: .01 });
    k.paint('#7FB4FF', '#FFFFFF', { glow: .9, power: 0 });
    for (let i = 0; i < 5; i++) k.box(-.5 + i * .25, .442, 0, .1, .01, .42, { bevel: 0, rim: false });
    k.paint('#8FF5E1', '#FFFFFF', { glow: 1.5, power: 0 }).box(.72, .24, .43, .07, .07, .02, { bevel: 0, rim: false });
    k.here();
  };
  const hubs = [spot(2.89, 8.5), spot(2.93, 13), spot(3.29, 8), [68, -9], [63, -22]];
  run([spot(2.8, .5), spot(2.8, 5), hubs[0]]);
  run([spot(2.99, .5), spot(2.99, 9), hubs[1]]);
  run([spot(3.19, .5), spot(3.19, 4.5), hubs[2]]);
  run([hubs[0], hubs[1]]);
  run([hubs[1], [72, -20], [70, -11], hubs[3]]);
  run([hubs[3], [64, -16], hubs[4]]);
  run([hubs[3], [66, -4], [64.5, -2.5]]);
  [2.1, .4, 3.3, -.5, 1.2].forEach((swing, i) => hub(hubs[i], swing));
  for (const [p, swing, wide, deep] of [[spot(2.8, 10.5), .35, 2.6, 1.7], [spot(3.11, 5.5), -.5, 1.6, 1.6], [spot(3.11, 12), .1, 2.2, 1.2],
    [spot(2.92, 3.6), .25, 1.4, 1], [spot(3.33, 13), -.9, 2.6, 1.7], [[71, -17], .9, 1.8, 1.8], [[66, -15], .15, 2.4, 1.3],
    [[72, -3], -.4, 1.5, 1.1], [[65, -6], 1.3, 2.3, 1.5]]) grille(p, swing, wide, deep);
  crate([70, -4], -.75);
  crate([73.5, -22.5], .5);
  crate([64.5, -11.5], 1.9);

  // ---- the trunk: two pipes of light from the lintel up the cliff, and over its edge to a server ----
  const [tx, tz] = SERVERS[0];
  b.paint('#BFD4FF', '#FFFFFF', { glow: 400, power: 0 });
  for (const s of [-1, 1]) {
    const a = AG - s * .019, up = y => { const [px, pz] = around(a, cloudRadius(a, y) + .5); return [px, y, pz]; };
    const [ex, ez] = around(a, 23.5), end = [x + tx + OUT[0] * 2.6 + ALONG[0] * s * .6, h + .5, z + tz + OUT[1] * 2.6 + ALONG[1] * s * .6];
    b.tube([port(s * .6, 6.9, -.4), port(s * .6, 7.6, -.3), up(G + 9), up(23), up(34), up(h - .6), [ex, h + .45, ez], end], .15, 8);
  }

  // ---- the machines on its top, their fronts towards where you come from ----
  const turn = Math.atan2(OUT[0], OUT[1]), lamps = dice(23);
  SERVERS.forEach(([dx, dz, tall], s) => {
    k.at(x + dx, h, z + dz, turn).paint('#C9D8F6', '#FFFFFF', { glow: .12, power: 1.4 }).box(0, tall / 2, 0, 5, tall, 5, { bevel: .16 });
    k.paint('#2B4890', '#E6F0FF', { power: 1 }).box(0, tall + .18, 0, 3.6, .36, 3.6, { bevel: .08 });
    k.paint('#C9D8F6', '#FFFFFF', { glow: .12, power: 1 }).box(1.1, tall + 1.1, -1, .14, 1.9, .14, { bevel: .02 });
    for (let i = 1; i < tall / 1.1 - 1; i++) k.paint('#0E1C40', '#7FB4FF', { power: .8 }).box(0, i * 1.1, 0, 5.12, .5, 5.12, { bevel: 0 });
    k.here();
    b.at(x + dx, h, z + dz, turn);
    for (let i = 1; i < tall / 1.1 - 1; i++) {
      for (let col = 0; col < 4; col++) {
        const colour = ['#8FF5E1', '#FFFFFF', '#E6ECFF', '#7FB4FF'][Math.floor(lamps() * 4)], c = -1.65 + col * 1.1, y = i * 1.1;
        b.paint(colour, '#FFFFFF', { glow: 100 + 8 * s + col, power: 0 });
        b.quad([c - .2, y - .1, 2.57], [c + .2, y - .1, 2.57], [c + .2, y + .1, 2.57], [c - .2, y + .1, 2.57], { n: [0, 0, 1], rim: false });
        b.quad([2.57, y - .1, -c + .2], [2.57, y - .1, -c - .2], [2.57, y + .1, -c - .2], [2.57, y + .1, -c + .2], { n: [1, 0, 0], rim: false });
        b.quad([-2.57, y - .1, c - .2], [-2.57, y - .1, c + .2], [-2.57, y + .1, c + .2], [-2.57, y + .1, c - .2], { n: [-1, 0, 0], rim: false });
      }
    }
    b.paint('#FFFFFF', '#FFFFFF', { glow: 103 + 8 * s, power: 0 }).box(1.1, tall + 2.15, -1, .3, .3, .3, { bevel: 0, rim: false });
    b.paint('#E6ECFF', '#FFFFFF', { glow: 200 + s, power: 0 });
    for (const u of [-1, 1]) for (const v of [-1, 1]) b.box(u * 2.52, tall / 2, v * 2.52, .14, tall - .3, .14, { bevel: 0, rim: false });
    b.here();
  });

  // ---- sheets of cloud, one on the other, held to the cliff ----
  const puff = (y, a0, a1, reach, seed, layers) => {
    for (let layer = 0; layer < layers; layer++) {
      const points = [], n = 44, shrink = 1 - layer * .24;
      for (let i = 0; i <= n; i++) {
        const t = i / n, a = a0 + (a1 - a0) * (.5 + (t - .5) * (1 - layer * .1));
        const o = Math.max(Math.sin(Math.PI * t), 0) ** .45 * reach * shrink * (.72 + .28 * Math.sin(t * 17 + seed) * Math.sin(t * 7 + seed * 2));
        points.push(around(a, cloudRadius(a, y) + Math.max(.2, o) - .5));
      }
      for (let i = n; i >= 0; i -= 4) points.push(around(a0 + (a1 - a0) * i / n, 26));
      k.paint(['#A9C2EE', '#C4D6F7', '#E3ECFF'][Math.min(2, layer)], '#FFFFFF', { glow: .10, power: 1.1 }).sheet(points, y + layer * .95, y + layer * .95 + .55, { bevel: .1, bottom: true, foot: .75 });
    }
  };
  puff(17, 1.9, 3.5, 8, 1, 3);
  puff(31, 2.6, 4.3, 9.5, 5, 3);
  puff(39.5, 1.5, 2.5, 7, 9, 2);
  puff(9, 3.4, 4.5, 6, 3, 2);

  const cliff = b.done('cloud', { more: { heads: 'uniform float uRun;', body: CLIFF, uniforms: ['uRun'] } });
  cliff.material.setFloat('uRun', calm ? 0 : 1);
  k.done('cloud-things');
  return copyAtWindow(stage, kit, calm);
}
