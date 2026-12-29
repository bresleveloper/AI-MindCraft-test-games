// The island as a model cut from sheets of glass .6 m thick (docs/plan-babylon-digital.md, 2.3): the old game's lit height
// lines are real steps now. A tread lies in the middle between two lines, so it is never more than .3 m from heightAt(), and
// feet, tests and the notes at each line stay as they are. Built by cutting the triangles of a grid along the height lines,
// in tiles of about 60 m so that only those in view are drawn. The bay round Tirza is the beach: smooth sand as heightAt()
// has it, the height lines on it as thin tide marks, and a cut edge wherever the sheets begin.
// The light-ways are in its shader: a strand of light for each place a way leads to, dim until you have been there, gold
// pulses on the one that leads to what is next, and where a strand leaves a pad, the little sign of its place.
//
//   createLand(stage, kit, { calm }) → { update(drawn, dt) }   // update: the pulse that runs beside you on a way
import { sign as mapSign } from './home/chart.js';
import { heightAt, HOLLOW, sm } from '../world/land.js';
import { along, PADS, STEP, TINT, WAYS, wayAt } from '../world/net.js';
import { f, lin, material, PLACE_IDS, v3 } from './shade.js';

const BEVEL = .055, TILE = 60;
const DEEP = -2.5; // m: no land is drawn below this. The sea hides it there, so its ragged edge never shows
const BAY = { x0: 18, x1: 56, z1: -60, line: 6 }; // beach() of world/net.js: sand below height line 6 (3.6 m)
const SIGN = { w: 1.2, l: 1.9 };                  // m: a sign lies long, so that it reads from behind the wisp

// ---------------------------------------------------------------------------------------------------- the mesh
function cut(B, scene, { cell = 1, x0 = -178, x1 = 178, z0 = -132, z1 = 212 } = {}) {
  const nx = Math.round((x1 - x0) / cell) + 1, nz = Math.round((z1 - z0) / cell) + 1, H = new Float32Array(nx * nz);
  const X = i => x0 + i * cell, Z = j => z0 + j * cell, SAND = BAY.line * STEP;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) H[j * nx + i] = heightAt(X(i), Z(j));
  const slopeAt = (x, z) => { const e = .3, gx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), gz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e); return [gx, gz, Math.hypot(gx, gz)]; };
  // a grid point, as { key, x, z, h }, and a point on a height line between two of them, moved on to the true line
  const nodes = new Map(), crossings = new Map();
  const node = k => { let n = nodes.get(k); if (!n) { const i = k % nx, j = (k - i) / nx, x = X(i), z = Z(j); nodes.set(k, n = { key: k, x, z, h: H[k], s: slopeAt(x, z)[2] }); } return n; };
  // on the bay's straight sides a crossing stays on its grid line, so that the sand and the sheets meet along it
  const side = (a, b) => (a.x === b.x && (a.x === BAY.x0 || a.x === BAY.x1) && Math.max(a.z, b.z) <= BAY.z1) || (a.z === b.z && a.z === BAY.z1 && Math.min(a.x, b.x) >= BAY.x0 && Math.max(a.x, b.x) <= BAY.x1);
  function crossing(a, b, level) {
    const lo = Math.min(a.key, b.key), hi = Math.max(a.key, b.key), d = hi - lo, key = (lo * 4 + (d === 1 ? 0 : d === nx ? 1 : d === nx + 1 ? 2 : 3)) * 64 + level + 16;
    let c = crossings.get(key);
    if (c) return c;
    const at = level * STEP, t = (at - a.h) / (b.h - a.h);
    let x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, g = slopeAt(x, z);
    if (g[2] > .02 && !side(a, b)) { const off = Math.max(-.3, Math.min(.3, (at - heightAt(x, z)) / g[2])) * cell; x += g[0] / g[2] * off; z += g[1] / g[2] * off; }
    const l = g[2] || 1;
    c = { key: nx * nz + crossings.size, x, z, h: at, s: g[2], n: [-g[0] / l, -g[1] / l], level };
    crossings.set(key, c);
    return c;
  }
  const yOf = (x, z, band) => { const d = Math.hypot(x - HOLLOW[0], z - HOLLOW[1]), y = (band + .5) * STEP; if (d > 16) return y; const t = Math.min(1, Math.max(0, (d - 11) / 5)); return 1.8 + (y - 1.8) * t * t * (3 - 2 * t); };

  // one tile: its own vertices and triangles
  function tile(i0, j0, i1, j1) {
    const P = [], N = [], A = [], L = [], I = [], tops = new Map(), sands = new Map(), walls = new Map(), shores = new Map();
    const put = (x, y, z, n, a, w) => { P.push(x, y, z); N.push(...n); A.push(...a); if (w < 0) L.push(99, 0, 0); else { const k = along(WAYS[w].way, x, z); L.push(k.u, k.v, w + 1); } return P.length / 3 - 1; };
    const vertex = (p, band, w) => {
      const key = p.key * 1000 + (band + 16) * 12 + w + 1;
      let v = tops.get(key);
      if (v === undefined) tops.set(key, v = put(p.x, yOf(p.x, p.z, band), p.z, [0, 1, 0], [p.h / STEP - band, p.s, 0], w));
      return v;
    };
    // the sand lies as heightAt() has it; a.x counts the height lines from the sea, a.z = .25 says sand
    const grain = (p, w) => {
      const key = p.key * 12 + w + 1;
      let v = sands.get(key);
      if (v === undefined) {
        const [gx, gz] = slopeAt(p.x, p.z), l = Math.hypot(gx, 1, gz);
        sands.set(key, v = put(p.x, p.h, p.z, [-gx / l, 1 / l, -gz / l], [p.h / STEP, p.s, .25], w));
      }
      return v;
    };
    // the cut edge at a point of a line: four corners, from the lip to the foot (on the sand: down to it)
    const wall = (p, w, shore) => {
      const seen = shore ? shores : walls, key = p.key * 12 + w + 1;
      let v = seen.get(key);
      if (v !== undefined) return v;
      const top = yOf(p.x, p.z, p.level), foot = shore ? SAND : yOf(p.x, p.z, p.level - 1), [a, b] = p.n, x = p.x + a * BEVEL, z = p.z + b * BEVEL, k = Math.SQRT1_2;
      v = put(p.x, top, p.z, [a * k, k, b * k], [1, p.s, 1], w);
      put(x, top - BEVEL, z, [a * k, k, b * k], [1, p.s, 1], w);
      put(x, top - BEVEL, z, [a, 0, b], [1, p.s, 2], w);
      put(x, foot - .03, z, [a, 0, b], [0, p.s, 2], w);
      seen.set(key, v);
      return v;
    };
    // where the sand meets the sheets along a straight side of the bay (p to q on it, `to`: towards the sand): an edge
    // between the two, whichever of them is the higher
    function edge(p, q, to, w) {
      if (Math.max(p.h, q.h) < DEEP || Math.min(p.h, q.h) >= SAND || p.h === q.h) return;
      const at = t => [p.x + (q.x - p.x) * t, p.h + (q.h - p.h) * t, p.z + (q.z - p.z) * t];
      const cuts = [0, 1], half = STEP / 2;
      for (let k = Math.floor(Math.min(p.h, q.h) / half) + 1; k * half < Math.max(p.h, q.h); k++) cuts.push((k * half - p.h) / (q.h - p.h));
      cuts.sort((a, b) => a - b);
      for (let n = 1; n < cuts.length; n++) {
        const [ax, ah, az] = at(cuts[n - 1]), [bx, bh, bz] = at(cuts[n]), mid = (ah + bh) / 2;
        if (mid >= SAND) continue;
        const sheet = yOf((ax + bx) / 2, (az + bz) / 2, Math.floor(mid / STEP)), up = sheet > mid; // the face looks to the lower side
        const n3 = up ? [to[0], 0, to[1]] : [-to[0], 0, -to[1]], v = P.length / 3;
        put(ax, sheet, az, n3, [up ? 1 : 0, p.s, 2], w);
        put(bx, sheet, bz, n3, [up ? 1 : 0, p.s, 2], w);
        put(bx, bh, bz, n3, [up ? 0 : 1, p.s, 2], w);
        put(ax, ah, az, n3, [up ? 0 : 1, p.s, 2], w);
        I.push(v, v + 1, v + 2, v, v + 2, v + 3);
      }
    }
    function slice(a, b, c, w, sand) {
      const low3 = Math.min(a.h, b.h, c.h), top3 = Math.max(a.h, b.h, c.h), tri = [a, b, c];
      let lo = Math.floor(low3 / STEP + 1e-6), shore = false;
      if (sand) {
        if (top3 <= SAND + 1e-6) { I.push(grain(a, w), grain(b, w), grain(c, w)); return; }
        if (low3 < SAND - 1e-6) { // the part below the line is sand, and the sheets begin with a cut edge on it
          const poly = [];
          for (let e = 0; e < 3; e++) {
            const p = tri[e], q = tri[(e + 1) % 3];
            if (p.h <= SAND) poly.push(p);
            if ((p.h - SAND) * (q.h - SAND) < 0) poly.push(crossing(p, q, BAY.line));
          }
          for (let i = 2; i < poly.length; i++) I.push(grain(poly[0], w), grain(poly[i - 1], w), grain(poly[i], w));
          lo = BAY.line;
          shore = true;
        }
      }
      const hi = Math.floor(top3 / STEP - 1e-6);
      if (hi <= lo && !shore) { I.push(vertex(a, lo, w), vertex(b, lo, w), vertex(c, lo, w)); return; }
      for (let band = lo; band <= Math.max(lo, hi); band++) {
        const low = band * STEP, high = low + STEP, poly = [];
        for (let e = 0; e < 3; e++) {
          const p = tri[e], q = tri[(e + 1) % 3];
          if (p.h >= low && p.h <= high) poly.push(p);
          const levels = [];
          if ((p.h < low) !== (q.h < low) && p.h !== low && q.h !== low) levels.push(band);
          if ((p.h > high) !== (q.h > high) && p.h !== high && q.h !== high) levels.push(band + 1);
          if (levels.length === 2 && p.h > q.h) levels.reverse();
          for (const level of levels) poly.push(crossing(p, q, level));
        }
        for (let i = 2; i < poly.length; i++) I.push(vertex(poly[0], band, w), vertex(poly[i - 1], band, w), vertex(poly[i], band, w));
        const foot = shore && band === lo;
        if (band === lo && !foot) continue;
        const line = []; // the lower edge of this band inside the triangle
        for (let e = 0; e < 3; e++) { const p = tri[e], q = tri[(e + 1) % 3]; if ((p.h < low) !== (q.h < low) && p.h !== low && q.h !== low) line.push(crossing(p, q, band)); }
        if (line.length !== 2) continue;
        let [p, q] = line;
        if ((q.x - p.x) * p.n[1] - (q.z - p.z) * p.n[0] > 0) [p, q] = [q, p];
        const s = wall(p, w, foot), t = wall(q, w, foot);
        I.push(s, s + 1, t, t, s + 1, t + 1, s + 2, s + 3, t + 2, t + 2, s + 3, t + 3);
      }
    }
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
      const k = j * nx + i, m = Math.max(H[k], H[k + 1], H[k + nx], H[k + nx + 1]);
      if (m < DEEP) continue;
      const a = node(k), b = node(k + 1), c = node(k + nx), d = node(k + nx + 1), w = m < 0 ? -1 : wayAt(X(i) + cell / 2, Z(j) + cell / 2).id;
      const sand = a.x >= BAY.x0 && b.x <= BAY.x1 && c.z <= BAY.z1;
      if (Math.abs(a.h - d.h) < Math.abs(b.h - c.h)) { slice(a, c, d, w, sand); slice(a, d, b, w, sand); } else { slice(a, c, b, w, sand); slice(b, c, d, w, sand); }
      if (sand) {
        if (a.x === BAY.x0) edge(a, c, [1, 0], w);
        if (b.x === BAY.x1) edge(b, d, [-1, 0], w);
        if (c.z === BAY.z1) edge(c, d, [0, -1], w);
      }
    }
    return I.length ? { P, N, A, L, I } : null;
  }

  const meshes = [], per = Math.round(TILE / cell);
  for (let j = 0; j < nz - 1; j += per) for (let i = 0; i < nx - 1; i += per) {
    const made = tile(i, j, Math.min(i + per, nx - 1), Math.min(j + per, nz - 1));
    if (!made) continue;
    const mesh = new B.Mesh(`land-${i / per}-${j / per}`, scene), data = new B.VertexData(), { P, N, A, L, I } = made;
    Object.assign(data, { positions: new Float32Array(P), normals: new Float32Array(N), indices: P.length / 3 <= 65535 ? new Uint16Array(I) : new Uint32Array(I) });
    data.applyToMesh(mesh);
    mesh.setVerticesData('a', new Float32Array(A), false, 3);
    mesh.setVerticesData('l', new Float32Array(L), false, 3);
    mesh.freezeWorldMatrix();
    mesh.isPickable = false;
    meshes.push(mesh);
  }
  return meshes;
}

// ---------------------------------------------------------------------------------------------------- what the ways carry
const offset = (w, n, i) => (n === 1 ? 0 : (i / (n - 1) - .5) * 2 * (w - .42)); // a strand, m beside the middle of its way

// where a way leaves a pad lies the sign of each place its strands lead to: [u, v, place], and for each way its range.
// Where more than two share a way they lie side by side in the order of the strands, wider than the way if need be, and
// further out: just past the pad the land steps down out of sight, and the wisp on the pad hides what lies behind it
function emblems() {
  const list = [], ranges = [];
  for (const { w, to, way } of WAYS) {
    const [[x, z]] = way, pad = PADS.find(p => Math.hypot(x - p[0], z - p[1]) < .5), first = list.length;
    if (pad) to.forEach((id, i) => {
      const many = to.length > 2;
      list.push([many ? (i - (to.length - 1) / 2) * 1.25 : offset(w, to.length, i), pad[2] + 1.1 + SIGN.l / 2 + (many ? 1.75 : 0), PLACE_IDS.indexOf(id)]);
    });
    ranges.push([first, list.length - first]);
  }
  return { list, ranges };
}

// the gold pulses of the next place run all the way from the hill, so a way on that road that has no strand of the place
// carries them too, beside the strands that go on there: for each way [the places (bits), u]
function roads() {
  const meets = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < .5;
  const before = WAYS.map(({ way }) => WAYS.findIndex(o => o.way.some((p, n) => n > 0 && meets(p, way[0]))));
  const road = k => (k < 0 ? [] : [...road(before[k]), k]); // the ways from the hill, this one last
  const via = WAYS.map(() => [0, 0]);
  PLACE_IDS.forEach((id, place) => {
    const far = WAYS.map((w, k) => (w.to.includes(id) ? road(k) : [])).reduce((a, b) => (b.length > a.length ? b : a), []);
    far.forEach((k, n) => {
      const { w, to } = WAYS[k];
      if (to.includes(id) || n + 1 >= far.length) return;
      const along_ = to.map((t, i) => (WAYS[far[n + 1]].to.includes(t) ? offset(w, to.length, i) : null)).filter(u => u !== null);
      via[k] = [via[k][0] | (1 << place), along_.reduce((a, b) => a + b, 0) / (along_.length || 1)];
    });
  });
  return via;
}

// the signs, painted once: 4 x 2 squares of 256 px in the order of PLACE_IDS. Red: the dark ground of a sign. Green: its rim
// and picture, the same little picture as on the minimap
function atlas(scene) {
  const B = globalThis.BABYLON, S = 256;
  const texture = new B.DynamicTexture('land-signs', { width: S * 4, height: S * 2 }, scene, true);
  const g = texture.getContext();
  g.fillStyle = '#000';
  g.fillRect(0, 0, S * 4, S * 2);
  g.globalCompositeOperation = 'lighter';
  PLACE_IDS.forEach((id, n) => {
    const x = (n % 4) * S + S / 2, y = Math.floor(n / 4) * S + S / 2;
    g.beginPath();
    if (id === 'market') g.rect(x - 110, y - 110, 220, 220); // the market's is a socket: square, and dashed
    else g.arc(x, y, 117, 0, Math.PI * 2);
    g.fillStyle = '#F00';
    g.fill();
    g.strokeStyle = '#0F0';
    g.lineWidth = 11;
    g.setLineDash(id === 'market' ? [34, 22] : []);
    g.stroke();
    g.setLineDash([]);
    mapSign(g, id, x, y, 164, '#0F0');
  });
  g.globalCompositeOperation = 'source-over';
  texture.update(true);
  texture.anisotropicFilteringLevel = 8;
  texture.wrapU = texture.wrapV = B.Texture.CLAMP_ADDRESSMODE;
  return texture;
}

// ---------------------------------------------------------------------------------------------------- the glass
function glassLand(stage) {
  const strands = WAYS.flatMap(({ w, to }) => to.map((id, i) => [...lin(TINT[id]), offset(w, to.length, i)]));
  const who = WAYS.flatMap(({ to }) => to.map(id => PLACE_IDS.indexOf(id)));
  let from = 0;
  const lanes = WAYS.map(({ w, to }) => { const s = `vec3(${f(from)},${f(to.length)},${f(w)})`; from += to.length; return s; });
  const { list, ranges } = emblems(), via = roads(), n = WAYS.length;
  return material(stage, 'land', `precision highp float; attribute vec3 position, normal, a, l; uniform mat4 viewProjection; varying vec3 vP, vN, vA, vL;
    void main(){ vP=position; vN=normal; vA=a; vL=l; gl_Position=viewProjection*vec4(position,1.); }`, `
varying vec3 vP, vN, vA, vL;
uniform sampler2D uSigns; uniform vec4 uRun;
const vec4 STRAND[${strands.length}]=vec4[${strands.length}](${strands.map(s => `vec4(${s.map(f).join(',')})`).join(',')});
const int WHO[${who.length}]=int[${who.length}](${who.join(',')});
const vec3 LANE[${n}]=vec3[${n}](${lanes.join(',')});
const vec3 PAD[${PADS.length}]=vec3[${PADS.length}](${PADS.map(p => `vec3(${p.map(f).join(',')})`).join(',')});
const vec3 EMBLEM[${list.length}]=vec3[${list.length}](${list.map(e => `vec3(${e.map(f).join(',')})`).join(',')});
const ivec2 BADGE[${n}]=ivec2[${n}](${ranges.map(r => `ivec2(${r.join(',')})`).join(',')});
const vec2 VIA[${n}]=vec2[${n}](${via.map(v => `vec2(${v.map(f).join(',')})`).join(',')});
const vec3 TINTS[${PLACE_IDS.length}]=vec3[${PLACE_IDS.length}](${PLACE_IDS.map(id => v3(TINT[id])).join(',')});
// tracks on a board: every cell joins the middles of its sides, by two slants or by a crossing; some have a hole in a ring
float board(vec2 p, out float hole){
  vec2 c=floor(p), q=fract(p)-.5; float r=h21(c), r2=h21(c+17.3); if(r<.5) q.x=-q.x;
  float d=min(abs(q.x+q.y-.5),abs(q.x+q.y+.5))*.7071; hole=9.;
  if(r2<.34){ d=min(abs(q.x),abs(q.y)); if(r2<.2){ float l=length(q); hole=abs(l-.17); d=l<.17?9.:d; } }
  return d;
}
void main(){
  vec3 V=vP-uEye; float dist=length(V); V/=dist; vec3 n=normalize(vN);
  vec2 wx=dFdx(vL.xy), wy=dFdy(vL.xy); // along and across a way, for a sign's mip level
  float dark=darkAt(vP.xz), hk=sat(vP.y/17.), slope=max(vA.y,.02), sh=shadowAt(vP,n);
  vec3 lc=mix(mix(MINT,PALE,hk),${v3('#7A3CFF')},dark), body=mix(mix(${v3('#11607C')},${v3('#3B8AB0')},hk),${v3('#0B0A1A')},dark*.93), light=poolsAt(vP.xz), c;
  float mine=pool(vP,11.), rg=sat(rings(vP.xz)), t=trailAt(vP.xz);
  vec3 ink=mix(GOLD,uInk,smoothstep(0.,.3,t)); // where you have walked things are in your colour; elsewhere gold
  int id=int(vL.z+.5)-1; vec3 way=vec3(0.), mark=vec3(0.); float inlay=0.; int place=0;
  if(id>=0){ // the light-way: a band of darker, smoother glass with strands of light in it
    vec3 lane=LANE[id]; float u=vL.x, v=vL.y, px=max(length(vec2(dFdx(u),dFdy(u))),.001), hw=lane.z;
    inlay=1.-smoothstep(hw-.5*px,hw+.5*px,abs(u));
    float rim=1.-smoothstep(.02,.02+1.2*px,abs(abs(u)-hw)); for(int i=0;i<${PADS.length};i++) rim*=step(PAD[i].z,distance(vP.xz,PAD[i].xy)); way+=lc*rim*.22*min(1.,.1/px);
    // a pulse that keeps beside you when you run along this way (the one from a chip is view/woods.js's)
    float by=0.;
    if(id==int(uRun.x)){ float a=(v-uRun.y)*uRun.w-2.2; by=uRun.z*(a<0.?exp(a/2.4):exp(-a*a*2.)); }
    int s0=int(lane.x+.5), s1=s0+int(lane.y+.5);
    for(int i=s0;i<s1;i++){ vec4 s=STRAND[i]; int who=WHO[i]; float d=abs(u-s.w), run=fract(v/17.-uTime*.32+h21(vec2(float(i),3.7)));
      float beat=pow(run,14.)*(1.-smoothstep(.985,1.,run)), line=(1.-smoothstep(.02,.02+1.2*px,d))*min(1.,.34/px), glow=exp(-d*d/.028);
      way+=s.rgb*(line*(.95+3.4*(beat+by))+glow*(.20+beat+by))*mix(uWays[who],1.,sat(by));
      if(who==uLead){ float g=fract(v/9.-uTime*.85), p=pow(g,5.)*(1.-smoothstep(.93,1.,g)); way+=GOLD*(line*3.2+glow*1.4)*p; } }
    if(uLead>=0 && ((int(VIA[id].x)>>uLead)&1)==1){ float d=abs(u-VIA[id].y), g=fract(v/9.-uTime*.85), p=pow(g,5.)*(1.-smoothstep(.93,1.,g));
      way+=GOLD*((1.-smoothstep(.02,.02+1.2*px,d))*min(1.,.34/px)*3.2+exp(-d*d/.028)*1.4)*p; }
    for(int i=BADGE[id].x;i<BADGE[id].x+BADGE[id].y;i++){ vec3 e=EMBLEM[i]; vec2 q=(vec2(u,v)-e.xy)/vec2(${f(SIGN.w)},${f(SIGN.l)})+.5;
      if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){ place=int(e.z+.5); vec2 cell=vec2(float(place%4),float(1-place/4)), k=vec2(.25/${f(SIGN.w)},.5/${f(SIGN.l)});
        mark=vec3(textureGrad(uSigns,(cell+q)*vec2(.25,.5),wx*k,wy*k).rg,1.); } }
  }
  for(int i=0;i<${PADS.length};i++){ float d=distance(vP.xz,PAD[i].xy), r=PAD[i].z; if(d<r+.6){ float w=max(fwidth(d),.002), a=atan(vP.z-PAD[i].y,vP.x-PAD[i].x);
    float ring=(1.-smoothstep(.03,.03+1.2*w,abs(d-r)))+.5*(1.-smoothstep(.015,.015+1.2*w,abs(d-r+.38)))+.35*(1.-smoothstep(.1,.1+w,abs(d-r+.19)))*step(.55,fract(a*r*.9549));
    ring+=.30*(1.-smoothstep(.012,.012+1.2*w,abs(d-r*.55)))+.22*(1.-smoothstep(.0,.035/max(d,.3)+.5*fwidth(a),abs(fract(a*3.8197+.5)-.5)*.2618))*step(r*.62,d)*step(d,r-.5); // a dial
    float in_=1.-smoothstep(r-w,r+w,d); way=way*(1.-in_*.5)+lc*ring*.8*min(1.,.1/w); inlay=max(inlay,in_); } }
  if(vA.z<.5){ // ---- the top of a sheet, or the sand of the bay ----
    float sand=step(.1,vA.z), w=fwidth(vA.x), lod=1.-smoothstep(.18,.6,w), steep=smoothstep(.012,.03,slope);
    // metres to the height line below you, and above (on the sand: to the nearest one)
    float dl=mix(max(vA.x,0.),abs(fract(vA.x+.5)-.5),sand)*${f(STEP)}/slope, df=max(1.-vA.x,0.)*${f(STEP)}/slope, px=max(fwidth(dl),.002);
    float grain=vn(vP.xz*1.7)*.6+vn(vP.xz*7.3)*.4;
    vec3 nn=normalize(n+vec3(vn(vP.xz*.9)-.5,0.,vn(vP.xz*.9+9.)-.5)*mix(.022,.006,inlay)*(1.-smoothstep(20.,90.,dist)));
    float wet=0., tr=0., lines=0.;
    if(sand<.5){
      // inside the glass, a hand's breadth down: the tracks of a board, near the ways, seen through the surface
      if(uLevel<1.5){
        vec2 q=vP.xz+V.xz/max(-V.y,.3)*.25; float hole, d1=board(q/1.9,hole)*1.9, near_=id<0?0.:1.-smoothstep(2.5,8.5,abs(vL.x)), wq=max(fwidth(q.x)+fwidth(q.y),.004);
        tr=((1.-smoothstep(.02,.02+wq,d1))+(1.-smoothstep(.03,.03+wq,hole*1.9)))*near_*(1.-smoothstep(.05,.3,wq))*(1.-inlay);
      }
      body*=.90+.20*grain; body=mix(body,mix(${v3('#0B2748')},${v3('#0C0A20')},dark),inlay*.9);
      body*=1.-(.34*exp(-df/.22)+.34*exp(-df/1.0))*lod*steep;
    } else { // fine pale grains, the ripples the water left along the shore, wet at its edge
      vec2 sea=normalize(vP.xz-vec2(0.,24.)); // the shore runs round (0,24), so its ripples do too
      float fine=vn(vP.xz*17.)-.5, k=length(vP.xz-vec2(0.,24.))*4.6+5.*vn(vP.xz*.3)+2.2*vn(vP.xz*1.1);
      // strong in patches, faint between: the same stripes all over would be a pattern
      float rip=cos(k+.6*sin(k))*(.25+.75*smoothstep(.3,.7,vn(vP.xz*.14+3.)))*(1.-smoothstep(1.2,2.6,fwidth(k)));
      wet=1.-smoothstep(.05,.7,vP.y);
      body=mix(${v3('#99917C')},${v3('#CCBE99')},smoothstep(.2,.8,vn(vP.xz*.13)*.65+vn(vP.xz*.47+5.)*.35));
      body*=(.88+.24*grain)*(1.+fine*.5*(1.-smoothstep(.2,.7,fwidth(vP.x*17.))))*(1.+.22*rip)*(1.-.36*wet);
      nn=normalize(nn+vec3(sea.x,0.,sea.y)*rip*.23*(1.-.6*wet));
      body=mix(body,${v3('#0B2748')},inlay*.9);
    }
    c=body*(uSunCol*max(dot(mix(n,nn,sand),uSunAt),0.)*sh+amb(n)+light*4.2)+light*.06;
    c+=lc*tr*.10*(.5+sh);
    // what the surface mirrors: the sky, and the Window as a long soft road of light
    vec3 R=reflect(V,nn); R.y=abs(R.y); float F=mix(mix(.045,.06,inlay),.20,wet)+.78*pow(1.-max(dot(-V,nn),0.),5.)*(1.-.55*sand*(1.-wet));
    c=mix(c,skyAt(R),F*.58)+windowIn(vP,R,mix(mix(vec2(.03,.12),vec2(.012,.05),inlay),vec2(.07,.2),sand*(1.-wet)))*F*.95;
    vec3 H=normalize(uSunAt-V); c+=uSunCol*pow(max(dot(nn,H),0.),28.)*.035*sh*(1.-sand*.6);
    if(sand<.5){ // the lit lip, and the light it lets into the sheet
      lines=(1.-smoothstep(.03,.03+1.3*px,dl))*(1.-smoothstep(.25,.6,w)); float into=exp(-dl/.75)*(1.-smoothstep(.12,.5,w));
      c+=lc*(lines*.85+into*.17)*steep*mix(1.,.45,dark);
      lines=lines*1.5+into*.4;
    } else { // the height lines as thin tide marks: the notes keep their lines
      lines=(1.-smoothstep(.018,.018+1.3*px,dl))*(1.-smoothstep(.2,.5,w))*step(.5,vA.x);
      c+=lc*(lines*.42+exp(-dl/.28)*.05*step(.5,vA.x))*steep;
    }
    // your trail, in the colour of your light, and the rings through the ground
    c=mix(c,c*.6+uInk*(mix(.2,.05,dark)+lines*steep),t);
    c+=GOLD*rg*(mix(.22,.07,dark)+1.6*lines*steep);
    // glints: without them you cannot see your own speed on the flat. Sand glitters all over
    if(uLevel<1.5){
      float per=mix(1.3,4.6,sand); vec2 cp=vP.xz*per, ci=floor(cp); float r1=h21(ci), r2=fract(r1*91.7); vec2 q2=fract(cp)-vec2(.2+.6*r1,.2+.6*r2);
      float gs=(.026+dist*.001)*mix(1.,2.4,sand), tw=pow(fract(r2*7.+dot(V.xz,mix(vec2(3.1,2.3),vec2(9.1,7.3),sand))+uTime*mix(.05,.16,sand)),mix(3.,6.,sand));
      c+=mix(mix(lc,PALE,sand),ink,sat(t+rg+mine*2.))*(1.+3.*rg)*(1.-smoothstep(gs*.5,gs,length(q2)))*step(fract(r1*57.),mix(1.,.6,sand))*(1.-smoothstep(18.,46.,dist))*(.2+mix(1.2,2.4,sand)*tw)*(1.-inlay);
    }
    c+=way;
    c=mix(c,c*vec3(1.05,.9,.66)+GOLD*.14,mine*(1.-dark))+GOLD*mine*(min(lines,1.)*.8*(1.-sand*.6)+.1*dark);
    // a place's sign on its way, and a slow gold beat on the one that is next. Over your light: it keeps its colour
    if(mark.z>.5){
      c=mix(c,${v3('#040A1C')}+light*.1,mark.x*.93);
      vec3 tint=TINTS[place]*(.75+.7*uWays[place]);
      if(place==uLead) tint=mix(tint,GOLD*2.,.5+.45*sin(uTime*3.5));
      c+=tint*mark.y;
    }
  } else { // ---- its cut edge: bright at the lip, darker down, and light comes through it from behind ----
    float v=sat(vA.x), w=fwidth(vA.x), far=smoothstep(.05,.5,w);
    vec3 deep=mix(body*.42,body*1.25+lc*.05,v*v);
    c=deep*(uSunCol*max(dot(n,uSunAt),0.)*sh+amb(n)*1.1+light*2.4)+light*.02;
    c+=(lc*.6+body)*uSunCol*max(dot(-n,uSunAt),0.)*.13*(.35+.65*v); // the light of the Window through the sheet
    c+=lc*(.055+.10*v*v+.34*pow(v,8.)+.13*exp(-v/.07))*mix(1.,.4,dark);
    vec3 R=reflect(V,n); float F=.05+.9*pow(1.-max(dot(-V,n),0.),5.); c=mix(c,skyAt(vec3(R.x,abs(R.y),R.z)),F*.32);
    if(vA.z<1.5) c=mix(c,lc*1.35,.8)+uSunCol*max(dot(n,uSunAt),0.)*sh*.25;
    c=mix(c,lc*mix(.62,.5,dark)+deep*.4,far*.55);
    c+=way*.8+uInk*t*.2+GOLD*rg*.3;
    c=mix(c,c*vec3(1.05,.9,.66)+GOLD*.16,mine*(1.-dark));
  }
  // a little more air round the bay (plan 6): the sea air takes the edge off the colours
  float air=1.-smoothstep(25.,70.,distance(vP.xz,vec2(37.,-82.)));
  c=mix(c,vec3(dot(c,vec3(.25,.65,.1)))*vec3(1.,1.05,1.16),.17*air);
  gl_FragColor=vec4(haze(c,V,dist),1.);
}`, { attributes: ['position', 'normal', 'a', 'l'], uniforms: ['uRun'], samplers: ['uSigns'] });
}

export function createLand(stage, kit, { calm = false } = {}) {
  const B = globalThis.BABYLON;
  const meshes = cut(B, stage.scene), glass = glassLand(stage);
  for (const mesh of meshes) {
    mesh.material = glass;
    stage.cast(mesh);
  }
  const run = new B.Vector4(-1, 0, 0, 1); // the pulse beside you: way, metres along it, strength, which way it runs
  glass.setTexture('uSigns', atlas(stage.scene));
  glass.setVector4('uRun', run);
  return {
    meshes,
    update(drawn, dt) {
      if (calm) return;
      const { id, d } = wayAt(drawn.x, drawn.z, 3);
      let pace = 0; // m/s along the way that you are on
      if (id >= 0 && d < WAYS[id].w + .8) {
        const { way } = WAYS[id], v = along(way, drawn.x, drawn.z).v;
        pace = (along(way, drawn.x + drawn.vx * .1, drawn.z + drawn.vz * .1).v - v) / .1;
        run.x = id;
        run.y = v;
        run.w = Math.sign(pace) || run.w;
      }
      run.z += (sm(1.5, 5, Math.abs(pace)) - run.z) * (1 - Math.exp(-6 * dt));
      glass.setVector4('uRun', run);
    },
  };
}
