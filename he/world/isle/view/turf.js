// Whose ground it is (isle/map.js: HOMES, BLOCKS): each gang's lines on the ground, drawn by the land's own shaders
// (land.js takes TURF_GLSL and turfSay), and the change of hands. LAND's file.
//   createTurf(stage) → { set(held, { quiet }) → [{ id, from, to }], holders() → { id: gang }, update() }
//     held: who holds each block, { blockId: gang | null: nobody } (turfOf of isle/map.js; PLAY's hud().turf). The first call of a page
//     paints without a show; after it the border of a block that changes hands blinks twice, its old lines go out from the
//     middle and the new ones run after them (2 s). Calm: no blinking.
import { SEEN_CELL, SEEN_N } from '../land.js';
import { BLOCKS, CORNER, GANGS, HOMES, TURF_INK, turfOut } from '../map.js';

export const GROUNDS = [...HOMES, ...BLOCKS]; // the card counts the grounds in this order
const N = GROUNDS.length, SPAN = SEEN_N * SEEN_CELL / 2;
const code = gang => GANGS.indexOf(gang) + 1; // 0: nobody's

// what the card hears of the grounds, every frame: geo x, z, half width, turn (radians); now holder, the one before,
// the second of the game when it changed, calm
export const turfCard = { geo: new Float32Array(N * 4), now: new Float32Array(N * 4) };
GROUNDS.forEach((g, i) => {
  const who = code(g.holder ?? g.of);
  turfCard.geo.set([g.x, g.z, g.r, g.turn * Math.PI / 180], i * 4);
  turfCard.now.set([who, who, -99, 0], i * 4);
});

// which ground lies in each cell of 8 m, for the shader to look up: its number and 1, or 0 (no two grounds share a cell)
export function turfCells() {
  const cells = new Uint8Array(SEEN_N * SEEN_N), most = SEEN_CELL * Math.SQRT1_2 + .5;
  for (let j = 0; j < SEEN_N; j++) for (let i = 0; i < SEEN_N; i++) {
    const x = (i + .5) * SEEN_CELL - SPAN, z = (j + .5) * SEEN_CELL - SPAN, k = GROUNDS.findIndex(g => turfOut(g, x, z) < most);
    if (k >= 0) cells[j * SEEN_N + i] = k + 1;
  }
  return cells;
}

export const turfSay = material => { material.setArray4('uTurfGeo', turfCard.geo); material.setArray4('uTurfNow', turfCard.now); };
export const TURF_UNIFORMS = ['uTurfGeo', 'uTurfNow'];

const lin = hex => [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
const vec = (hex, k) => `vec3(${lin(hex).map(v => (v * k).toFixed(4)).join(',')})`;
const hue = hex => { const c = lin(hex), y = .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; return `vec3(${c.map(v => (v / y).toFixed(4)).join(',')})`; }; // its colour at a brightness of 1
const [bx0, bz0, bx1, bz1] = HOMES.find(h => h.bare).bare; // a floor of its own: no pattern there

// after LIB (uTime, h21, vn). turfOver: the ground colour with its turf. turfInk: the ink at P (rgb, a), and far: the hue
// the ground takes from a distance (rgb at brightness 1, a: how much), so that a block is seen from the bench where its
// lines are too thin. gx, gz: how x and z of P run over the screen (dFdx, dFdy of the caller, outside every branch)
export const TURF_GLSL = `
uniform highp sampler2D uTurf; uniform vec4 uTurfGeo[${N}], uTurfNow[${N}];
// how much a line of half width hw (m) covers, d (m) from it, where a pixel spans px (m) across it: never under 1.5 px
float tl(float d, float hw, float px){ float w=max(hw,.75*px); return (1.-smoothstep(w-.5*px,w+.5*px,abs(d)))*pow(hw/w,.3); }
float tseg(vec2 p, vec2 a, vec2 b){ vec2 pa=p-a, ba=b-a; return length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.)); }
// white right angles, ruled like a form: long lines that stop, short ticks, a corner here and there. 3 m, so that at the
// Checkpoint every other line lies on one of the exam floor's
float wardenInk(vec2 q, vec2 fw, float s){
  float P=3.*s, px=max(fw.x,fw.y); vec2 g=q/P, c=floor(g), f=fract(g)-.5; float r=h21(c+3.);
  float a=tl((.5-abs(f.x))*P,.035,fw.x)*step(.18,r)+tl((.5-abs(f.y))*P,.035,fw.y)*step(r,.86);
  if(s<1.5) a+=.6*tl((.5-abs(fract(g.x*4.)-.5))*P*.25,.025,fw.x)*step(.40,f.y)*step(r,.55);
  if(h21(c+11.)>.66) a+=tl(min(tseg(f,vec2(.28,.05),vec2(.28,.28)),tseg(f,vec2(.05,.28),vec2(.28,.28)))*P,.09,px);
  return min(a,1.);
}
// lime cracks, jagged and broken: one that never closes
float strayInk(vec2 q, vec2 fw, float s){
  vec2 u=q/s; float row0=floor(u.y/2.7), to=fract(u.y/2.7)<.5?-1.:1., best=9.;
  for(int i=0;i<2;i++){ // the pixel's own row and the nearer of its neighbours: no other crack comes within 1.7 m
    float row=row0+float(i)*to, z0=(row+.5)*2.7, t=u.x/1.2+h21(vec2(row,5.))*9., i0=floor(t), f=fract(t);
    if(h21(vec2(i0,row+9.))<.3) continue;
    float a=(h21(vec2(i0,row))-.5)*1.9, b=(h21(vec2(i0+1.,row))-.5)*1.9, m=(b-a)/1.2;
    best=min(best,abs(u.y-z0-mix(a,b,f))/sqrt(1.+m*m));
  }
  return tl(best*s,.07,max(fw.x,fw.y));
}
// white rings with a pink dot, bubbles that all look the same: x the ring, y the dot
vec2 sockInk(vec2 q, vec2 fw, float s){
  float P=2.9*s, px=max(fw.x,fw.y); vec2 g=q/P; g.x+=.5*mod(floor(g.y),2.); vec2 f=(fract(g)-.5)*P; float r=length(f);
  return vec2(tl(r-.95*s,.07,px),1.-smoothstep(.27*s-.5*px,.27*s+.5*px,r));
}
vec2 gangInk(int gang, vec2 q, vec2 fw, float s){ return gang==0?vec2(0.):gang==1?vec2(wardenInk(q,fw,s),0.):gang==2?vec2(strayInk(q,fw,s),0.):sockInk(q,fw,s); }
// farther off the lines stand 2 and 4 times as wide, or they would run together
vec2 gangInkFar(int gang, vec2 q, vec2 fw){
  float l=clamp(log2(sqrt(fw.x*fw.y)/.1),0.,2.), s=exp2(floor(l)), k=smoothstep(.75,1.,fract(l)); // two sizes only where one passes into the next
  vec2 a=gangInk(gang,q,fw,s); if(k>0.&&l<2.) a=mix(a,gangInk(gang,q,fw,s*2.),k); return a;
}
// the edge of a ground: a ruled double line, a jagged broken one, a row of bubbles. x in the gang's ink, y pink
vec2 turfEdge(int gang, vec2 q, float sd, float px){
  if(gang==0||sd<-2.6-2.*px) return vec2(0.); // every edge lies within 2.2 m of the rim
  if(gang==1) return vec2(tl(sd+.6,.15,px)+.7*tl(sd+1.8,.07,px),0.);
  if(gang==2){ float j=sd+.9+1.1*(vn(q*.6)-.5); return vec2(tl(j,.16,px)*smoothstep(.3,.34,vn(q*.21+7.)),0.); }
  float along=atan(q.y,q.x)*30., d=length(vec2((fract(along/3.2)-.5)*3.2,sd+1.1));
  return vec2(tl(d-.62,.09,px),1.-smoothstep(.22-.5*px,.22+.5*px,d));
}
vec3 gangColour(int gang){ return gang==2?${vec(TURF_INK.strays, .86)}:${vec(TURF_INK.wardens, .74)}; }
// from far off: white ground stands paler, lime and pink keep the ground's lightness
vec4 gangFar(int gang){ return gang==0?vec4(0.):gang==1?vec4(1.28,1.3,1.36,.42):vec4(gang==2?${hue(TURF_INK.strays)}:${hue(TURF_INK.dot)},.34); }
vec4 turfInk(vec3 P, vec2 gx, vec2 gz, float dist, out vec4 far){
  far=vec4(0.);
  int k=int(texelFetch(uTurf,ivec2(clamp((P.xz+${SPAN.toFixed(1)})/${SEEN_CELL.toFixed(1)},vec2(0.),vec2(${(SEEN_N - 1).toFixed(1)}))),0).r*255.+.5)-1;
  if(k<0) return vec4(0.);
  vec4 g=uTurfGeo[k], n=uTurfNow[k];
  float c=cos(g.w), sn=sin(g.w); vec2 d=P.xz-g.xy, q=vec2(d.x*c+d.y*sn,d.y*c-d.x*sn), b=abs(q)-(g.z-${CORNER.toFixed(1)});
  float sd=length(max(b,0.))+min(max(b.x,b.y),0.)-${CORNER.toFixed(1)};
  if(sd>.3) return vec4(0.);
  vec2 dqx=c*gx+sn*gz, dqy=c*gz-sn*gx, fw=max(vec2(abs(dqx.x)+abs(dqx.y),abs(dqy.x)+abs(dqy.y)),vec2(.002));
  float px=max(fw.x,fw.y), r=length(q), age=uTime-n.z, flash=-1., fresh=1., front=0.;
  int now=int(n.x+.5), was=int(n.y+.5), who=now, edge=now;
  if(now!=was&&age<2.2){ // the border blinks twice, the old lines go out from the middle, the new ones run after them
    float wide=g.z*1.42, out_=max(0.,age-.55)*wide/1.05;
    if(r>out_) who=was; else if(r>out_-6.) fresh=0.;
    float e=(r-out_)/.9; front=exp(-e*e)*step(.55,age)*(1.-smoothstep(1.4,1.9,age));
    if(age<.8){ edge=was; flash=n.w>.5?1.:step(.5,fract(age*2.5+.5)); } // a whole bright outline, so that it reads
  }
  float open=1.-step(max(max((${bx0.toFixed(1)})-P.x,P.x-(${bx1.toFixed(1)})),max((${bz0.toFixed(1)})-P.z,P.z-(${bz1.toFixed(1)}))),.3);
  vec2 pat=gangInkFar(who,q,fw)*smoothstep(-.6,-2.8,sd)*fresh*open, rim=flash<0.?turfEdge(edge,q,sd,px):vec2(tl(sd+.8,.4,px)*flash,0.);
  vec3 col=mix(gangColour(who),gangColour(edge),sat(rim.x*4.));
  float a=max(pat.x*.64,rim.x*.82), dots=max(pat.y*.74,rim.y*.82);
  col=mix(col,${vec(TURF_INK.dot, .86)},sat(dots*4.)); a=max(a,dots);
  if(flash>=0.) col=mix(col,gangColour(edge)*1.3,sat(rim.x*4.));
  col=mix(col,gangColour(now)*1.25,front); a=max(a,front*.9);
  far=gangFar(who); far.a*=(1.-smoothstep(-2.5,-.5,sd))*smoothstep(35.,120.,dist);
  return vec4(col,min(1.,a*(1.+.5*smoothstep(0.,40.,dist))));
}
// the ground colour c with its turf; open: how much of it shows here (0 under a way, a pad or the ledge)
vec3 turfOver(vec3 c, vec3 P, vec2 gx, vec2 gz, float dist, float open){
  vec4 far, ink=turfInk(P,gx,gz,dist,far);
  c=mix(c,far.rgb*dot(c,vec3(.2126,.7152,.0722)),far.a*open);
  return mix(c,ink.rgb,ink.a*open);
}
`;

export function createTurf(stage) {
  let painted = false;
  const NOW = turfCard.now, at = i => (HOMES.length + i) * 4;
  return {
    set(held, { quiet = !painted } = {}) {
      painted = true;
      const changes = [];
      BLOCKS.forEach(({ id }, i) => {
        const to = held?.[id], was = NOW[at(i)], next = code(to);
        if (to === undefined || was === next) return;
        if (!quiet) changes.push({ id, from: GANGS[was - 1] ?? null, to });
        NOW.set([next, quiet ? next : was, quiet ? -99 : (stage?.now.time ?? 0), stage?.calm ? 1 : 0], at(i));
      });
      return changes;
    },
    holders: () => Object.fromEntries(BLOCKS.map((b, i) => [b.id, GANGS[NOW[at(i)] - 1] ?? null])),
    update() {},
  };
}
