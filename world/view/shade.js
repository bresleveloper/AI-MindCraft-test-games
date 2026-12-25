// The one block of shader text that every surface of the digital island shares (docs/plan-babylon-digital.md, 2.2 and 5):
// the sky (the old game's own sum, so the colours are the old ones), what a sheet of glass mirrors of it, the Window's
// light and its shadows, the haze, the wisp's light, the rings through the ground and your trail. A material is
// a short text of its own on top of it. No PBR shader is made at all.
//
//   material(stage, name, vertex, fragment, { attributes, uniforms, samplers, blend, cull, depth })
//       // the only way to make a material. The fragment text comes after LIB; the vertex text is yours alone (declare in
//       // it what it reads of uEye, uTime ... as `uniform highp`). blend: a Babylon alpha mode, or null for solid
//   lin('#hex')  v3('#hex', k)     // colours: the shader counts in linear light
//   // in every fragment: skyAt(d) haze(c, V, dist) shadowAt(p, n) amb(n) poolsAt(p.xz) windowIn(o, d, rough)
//   //   pool(p, spread) rings(p) trailAt(p) (p.xz or p) sat h21 vn fbm, and uTime uEye uMe uGloom uLevel uDay uOpen
//   //   uWays[8] (brightness, one per place, in the order of TINT) uLead (the place's number there, or -1) uInk uSunAt
//   //   uSunCol uPoint uNight. A level is a uniform (if (uLevel < 1.5) ...), never a #define
//   bind(frame)                    // stage.js, once a frame: what every material hears
//   given                          // view/light.js hands its rings, trail and ink here
// What differs from world to world (tints, Window, dark spots, panes of light, what glows on the ground, the air and
// whether there is a night) is LOOK.
import { LOOK } from '../world/here.js';

export const lin = hex => [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
export const v3 = (hex, k = 1) => `vec3(${lin(hex).map(v => (v * k).toFixed(4)).join(',')})`;
export const f = v => Number(v).toFixed(4);
export const PLACE_IDS = Object.keys(LOOK.tints); // uWays[] and uLead count in this order
export const WAY_COUNT = Math.max(1, PLACE_IDS.length); // a world with no places still needs an array of one
const WIN = LOOK.window, PANES = LOOK.panes, POOLS = LOOK.pools;
// the air: on the first island 620 m, towards the sky's own colour. A world may say its own (LOOK.haze): how far, how
// steep, and a blue that goes into the sky's colour, so much at night and so much in the evening (world/at-isle.js)
const AIR = LOOK.haze ?? { far: 620, power: 1.4 };

// what light.js keeps, handed to every material: 8 rings (x, z, when it began, size), the trail's texture and its colour
export const given = { ripple: new Float32Array(32), trail: null, ink: () => lin('#FFB84D') };
for (let i = 0; i < 8; i++) given.ripple[i * 4 + 2] = -99;

export const LIB = `
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
uniform vec3 uEye, uSunAt, uSunCol, uMe, uInk; uniform vec2 uPoint; uniform float uTime, uGloom, uLevel, uDay, uOpen, uHush, uRed;
uniform float uWays[${WAY_COUNT}]; uniform int uLead; uniform vec4 uRipple[8];
uniform float uDark; uniform vec3 uPing; uniform float uNight;
uniform mat4 uSunM; uniform vec2 uMap;
uniform sampler2DShadow uShadow; uniform sampler2D uPools, uTrail;
const vec3 GOLD=${v3('#FFB84D')}, MINT=${v3('#8FF5E1')}, PALE=${v3('#F0FFF0')};
float sat(float x){ return clamp(x,0.,1.); }
float h21(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y); }
float fbm(vec2 p){ return .5*vn(p)+.27*vn(p*2.13+3.1)+.15*vn(p*4.31+7.7)+.08*vn(p*8.9); }
float darkAt(vec2 p){ float k=0.; ${LOOK.dark.map(d => `k=max(k,1.-smoothstep(${f(d.in)},${f(d.out)},distance(p,vec2(${f(d.x)},${f(d.z)}))));`).join(' ')} return k; }
// ---- the sky ----
uniform sampler2D uSky; // skySum, painted once (skyMap): haze and mirrors ask it on every pixel, twice
// the hour: a morning's sky is a third lighter and washed pale and cool, a dawn's warms to rose, most on the Window's side.
// On the red Tuesday the whole sky is red: a crimson top over an orange-red horizon
vec3 reddened(vec3 c){ return mix(c,dot(c,vec3(.2126,.7152,.0722))*vec3(2.3,.42,.34)+vec3(.045,0.,.008),.85*uRed); }
vec3 hourly(vec3 c, float w){
  c=reddened(c);
  c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722)))*vec3(.86,1.02,1.3),.45*uDay)*(1.+.33*uDay);
  return c*mix(vec3(1.),vec3(1.32,.9,.9),uOpen*(.4+.6*w));
}
// the big island's night (art direction, 3; uNight 1 at day 0): dark blue to the top, lighter over the Door in the north,
// with a first pale light there
vec3 nightSky(float y, float north){
  vec3 c=mix(mix(mix(${v3('#121B45')},${v3('#24508A')},smoothstep(-1.,.9,north)),${v3('#122659')},smoothstep(0.,.16,y)),${v3('#070B26')},smoothstep(.08,.5,y));
  return mix(c,${v3('#C9B7D8')},.34*sat(pow(max(north,0.),40.)*exp(-y*15.)));
}
// how much of the night is left in one direction: it goes first round the Door, so that the gold grows out of it
float nightAt(float y, float north){ return 1.-sat(2.*(1.-uNight)-1.+pow(max(north,0.),3.)*exp(-y*3.)); }
vec3 skyAt(vec3 d){ float y=max(d.y,0.), north=-d.z/max(length(d.xz),1e-4);
  vec3 c=hourly(textureLod(uSky,vec2(sqrt(max(1.-north,0.)*.5),sqrt(min(y,1.))),0.).rgb,max(north,0.));
  if(uNight>0.) c=mix(c,nightSky(y,north),nightAt(y,north));
  return mix(c,${v3('#07060F')},uGloom*.86); }
vec3 skySum(vec3 d){
  float y=max(d.y,0.), north=-d.z/max(length(d.xz),1e-4), w=max(north,0.);
  vec3 low=mix(${v3('#1C3266')},${v3('#6C9FDA')},smoothstep(-1.,.6,north));
  vec3 c=mix(low,${v3('#2C5FAE')},smoothstep(0.,.26,y)); c=mix(c,${v3('#0C1E50')},smoothstep(.12,.7,y));
  // towards the Window: blue, lilac, rose, peach, gold. Steps on the way, so that it never turns grey
  float k=sat(w*w*w*exp(-y*4.6/(1.+.6*uOpen))*.98);
  c=mix(c,${v3('#97ACE0')},smoothstep(.10,.42,k)*.75); c=mix(c,${v3('#D9B3C4')},smoothstep(.34,.64,k)*.72); c=mix(c,${v3('#FFD0A0')},smoothstep(.54,.88,k)*.90);
  c=mix(c,${v3('#FFE9BC')},sat(pow(w,14.)*exp(-y*6./(1.+.6*uOpen))*1.05));
  c=hourly(c,w);
  if(uNight>0.) c=mix(c,nightSky(y,north),nightAt(y,north));
  return mix(c,${v3('#07060F')},uGloom*.86);
}
// the Window in a mirror: where the ray meets it, with a soft edge that grows with how rough the mirror is
float soft(float x, float h, float s){ return smoothstep(-s,s,h-abs(x)); }
vec3 windowIn(vec3 o, vec3 d, vec2 rough){
  if(abs(d.z)<.02) return vec3(0.);
  float t=(${f(WIN.z)}-o.z)/d.z; if(t<0.) return vec3(0.); vec2 q=vec2(o.x+d.x*t-${f(WIN.x)},o.y+d.y*t-${f(WIN.y + WIN.h / 2)}), s=vec2(3.)+rough*t;
  float k=soft(q.x,${f(WIN.w / 2)},s.x)*soft(q.y,${f(WIN.h / 2)},s.y)*min(1.,60./s.x)*min(1.,200./s.y);
  vec3 c=mix(${v3('#FFE2B4')},${v3('#E8F2FF')},smoothstep(-120.,150.,q.y));
  return mix(c,${v3('#DCE9FF')},uDay*.5)*2.1*(1.+.5*uOpen-.25*uDay)*k*(1.-uGloom);
}
// ---- light ----
// the light of the Window falls in panes: on the hill you stand in one. Not at level 3
${PANES ? `float panes(vec3 p){
  if(uLevel>2.5) return .75;
  vec2 h=normalize(uSunAt.xz), g=p.xz-vec2(${f(PANES.at[0])},${f(PANES.at[1])})-uSunAt.xz/uSunAt.y*(p.y-${f(PANES.y)}); vec2 q=vec2(dot(g,vec2(-h.y,h.x)),dot(g,h));
  vec2 c=floor(q/vec2(46.,66.)+.5); q-=c*vec2(46.,66.)+(vec2(h21(c+3.),h21(c+9.))-.5)*vec2(20.,26.)*step(.5,abs(c.x)+abs(c.y));
  float e=.45, on=smoothstep(-e,e,9.4-abs(q.x))*smoothstep(-e,e,15.6-abs(q.y)), bar=min(abs(q.x),min(abs(q.y-5.2),abs(q.y+5.2)));
  float light=mix(.50,1.30,on*mix(.12,1.,smoothstep(.30,.95,bar)));
  ${PANES.reach ? `light=mix(light,.75,smoothstep(${f(PANES.reach - 60)},${f(PANES.reach)},distance(p.xz,vec2(${f(WIN.x)},${f(WIN.z)}))));` : ''}
  return light;
}` : 'float panes(vec3 p){ return 1.; }'}
float shadowAt(vec3 p, vec3 n){
  vec4 q=uSunM*vec4(p+n*.09+uSunAt*.05,1.); vec3 c=q.xyz/q.w*.5+.5;
  if(c.x<.002||c.x>.998||c.y<.002||c.y>.998||c.z>.999) return panes(p);
  float edge=${LOOK.follow ? 'smoothstep(.42,.498,max(abs(c.x-.5),abs(c.y-.5)))' : '0.'}; // a box that follows you fades out at its edge
  if(uLevel>1.5) return mix(texture(uShadow,c),1.,edge)*mix(1.,panes(p),1.-uGloom); // one sample
  vec2 one=1./uMap, uv=c.xy*uMap+.5, st=fract(uv), at=(floor(uv)-.5)*one;
  vec2 w0=4.-3.*st, w1=vec2(7.), w2=1.+3.*st;
  vec3 u=vec3((3.-2.*st.x)/w0.x-2.,(3.+st.x)/w1.x,st.x/w2.x+2.)*one.x, v=vec3((3.-2.*st.y)/w0.y-2.,(3.+st.y)/w1.y,st.y/w2.y+2.)*one.y;
  float s=w0.x*w0.y*texture(uShadow,vec3(at+vec2(u.x,v.x),c.z))+w1.x*w0.y*texture(uShadow,vec3(at+vec2(u.y,v.x),c.z))+w2.x*w0.y*texture(uShadow,vec3(at+vec2(u.z,v.x),c.z))
    +w0.x*w1.y*texture(uShadow,vec3(at+vec2(u.x,v.y),c.z))+w1.x*w1.y*texture(uShadow,vec3(at+vec2(u.y,v.y),c.z))+w2.x*w1.y*texture(uShadow,vec3(at+vec2(u.z,v.y),c.z))
    +w0.x*w2.y*texture(uShadow,vec3(at+vec2(u.x,v.z),c.z))+w1.x*w2.y*texture(uShadow,vec3(at+vec2(u.y,v.z),c.z))+w2.x*w2.y*texture(uShadow,vec3(at+vec2(u.z,v.z),c.z));
  return mix(s/144.,1.,edge)*mix(1.,panes(p),1.-uGloom);
}
vec3 amb(vec3 n){ // from the sky above, the glowing ground below, and the warm side
  vec3 a=mix(vec3(.05,.13,.17),vec3(.31,.53,.79),n.y*.5+.5)+vec3(.55,.36,.22)*max(-n.z,0.)*.5;
  return a*(1.+.15*uDay)*mix(1.,.16,uGloom);
}
// light on the ground from what glows there: painted once from above, over the whole island
vec3 poolsAt(vec2 p){ vec2 q=(p-vec2(${f(POOLS.at[0])},${f(POOLS.at[1])}))/${f(POOLS.size)}+.5; vec3 c=texture(uPools,vec2(q.x,1.-q.y)).rgb; return c*c*2.4; }
// (in B the world steps back round the wisp: uHush. Before the first ping all is black but what its ring has passed:
// uDark, and uPing = x, z, radius)
vec3 haze(vec3 c, vec3 V, float dist){ float k=1.-exp(-pow(max(dist,0.)/${f(AIR.far)},${f(AIR.power)})); vec3 air=skyAt(normalize(vec3(V.x,max(V.y,0.)+.015,V.z)));
  ${AIR.blue ? `air=mix(air,${v3(AIR.blue)},mix(${f(AIR.evening)},${f(AIR.night)},uNight));` : ''}
  vec3 h=mix(c,air,k)*(1.-.45*uHush);
  if(uDark>0.) h*=1.-uDark*smoothstep(uPing.z-8.,uPing.z+8.,distance((uEye+V*dist).xz,uPing.xy));
  return h; }
// ---- you ----
float pool(vec3 p, float spread){ vec3 o=p-uMe; return exp(-dot(o,o)/spread); }
// rings through the ground: footfalls, landings, the bell
float rings(vec2 p){ float s=0.; for(int i=0;i<8;i++){ vec4 r=uRipple[i]; float big=step(100.,r.w), a=uTime-r.z, life=mix(clamp(.5+r.w*.2,.8,4.),4.,big); if(a<0.||a>life||r.w<=0.) continue;
  float R=mix(r.w*(1.-exp(-a*2.2)),90.*a,big), q=(distance(p,r.xy)-R)/mix(.35+R*.05,5.,big); s+=exp(-q*q)*(1.-a/life)*smoothstep(0.,.2,a); } return s; }
float rings(vec3 p){ return rings(p.xz); }
// where you have walked: four taps on a turned square, or the 1 m texels show along a slanted edge
float trailAt(vec2 p){ vec2 uv=(p+256.5)/512., a=vec2(.62,.26)/512., b=vec2(-.26,.62)/512.;
  float v=(texture(uTrail,uv+a).r+texture(uTrail,uv-a).r+texture(uTrail,uv+b).r+texture(uTrail,uv-b).r)*.25; return v*(2.-v); }
float trailAt(vec3 p){ return trailAt(p.xz); }
`;

const FRAME = ['world', 'viewProjection', 'uEye', 'uSunAt', 'uSunCol', 'uMe', 'uInk', 'uPoint', 'uTime', 'uGloom', 'uLevel', 'uDay', 'uOpen', 'uRed', 'uHush', 'uDark', 'uPing', 'uNight', 'uWays', 'uLead', 'uRipple', 'uSunM', 'uMap'];
const SAMPLERS = ['uShadow', 'uPools', 'uSky', 'uTrail'];
const all = new Set();
let current = null; // the frame of the last bind

function say(m, now) {
  m.setVector3('uEye', now.eye); m.setVector3('uSunAt', now.sunAt); m.setVector3('uSunCol', now.sunCol); m.setVector3('uMe', now.me);
  m.setVector3('uInk', now.ink); m.setVector2('uPoint', now.point); m.setFloat('uTime', now.time); m.setFloat('uGloom', now.gloom);
  m.setFloat('uLevel', now.level); m.setFloat('uDay', now.day); m.setFloat('uOpen', now.open); m.setFloat('uRed', now.red ?? 0); m.setFloat('uHush', now.hush);
  m.setFloat('uDark', now.dark); m.setVector3('uPing', now.ping); m.setFloat('uNight', now.night ?? 0);
  m.setFloats('uWays', now.ways); m.setInt('uLead', now.lead); m.setArray4('uRipple', given.ripple);
  m.setMatrix('uSunM', now.sunM); m.setVector2('uMap', now.map);
  m.setTexture('uPools', now.pools); m.setTexture('uSky', now.sky); m.setTexture('uTrail', now.trail);
}

const bare = glsl => glsl.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');

export function material(stage, name, vertex, fragment, { attributes = ['position'], uniforms = [], samplers = [], blend = null, cull = false, depth = true } = {}) {
  const B = globalThis.BABYLON;
  // without its comments: Babylon cuts its lines at every ';', one in a comment too
  const m = new B.ShaderMaterial(name, stage.scene, { vertexSource: bare(vertex), fragmentSource: bare(LIB + fragment) }, {
    attributes, uniforms: [...new Set([...FRAME, ...uniforms])], samplers: [...new Set([...SAMPLERS, ...samplers])], needAlphaBlending: blend !== null,
  });
  m.backFaceCulling = cull;
  if (blend !== null) { m.alphaMode = blend; m.disableDepthWrite = true; }
  if (!depth) m.disableDepthWrite = true;
  m.onBindObservable.add(() => { if (current) m.getEffect()?.setDepthStencilTexture('uShadow', current.shadowMap()); });
  all.add(m);
  m.onDisposeObservable.addOnce(() => all.delete(m));
  if (current) say(m, current);
  return m;
}
// once a frame, before drawing
export function bind(now) {
  current = now;
  for (const m of all) say(m, now);
}

// skySum in JS, painted once into a map of 256 x 128: across, how far from north; up, how high. The sky is the same left
// and right of north, so two numbers are all it asks for. It saves 1.7 of 13.8 ms on the hill
export function skyMap(scene, W = 256, H = 128) {
  const B = globalThis.BABYLON;
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), sat = x => Math.min(1, Math.max(0, x)), step = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const [S, N, MID, TOP, A, R, P, G] = ['#1C3266', '#6C9FDA', '#2C5FAE', '#0C1E50', '#97ACE0', '#D9B3C4', '#FFD0A0', '#FFE9BC'].map(lin), data = new Uint16Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const north = 1 - 2 * ((i + .5) / W) ** 2, y = ((j + .5) / H) ** 2, w = Math.max(north, 0), k = sat(w * w * w * Math.exp(-y * 4.6) * .98);
    let c = mix(mix(mix(S, N, step(-1, .6, north)), MID, step(0, .26, y)), TOP, step(.12, .7, y));
    c = mix(mix(mix(c, A, step(.10, .42, k) * .75), R, step(.34, .64, k) * .72), P, step(.54, .88, k) * .90);
    c = mix(c, G, sat(w ** 14 * Math.exp(-y * 6) * 1.05));
    c.forEach((v, n) => { data[(j * W + i) * 4 + n] = B.ToHalfFloat(v); });
    data[(j * W + i) * 4 + 3] = B.ToHalfFloat(1);
  }
  const t = new B.RawTexture(data, W, H, B.Constants.TEXTUREFORMAT_RGBA, scene, false, false, B.Texture.BILINEAR_SAMPLINGMODE, B.Constants.TEXTURETYPE_HALF_FLOAT);
  t.wrapU = t.wrapV = B.Texture.CLAMP_ADDRESSMODE;
  return t;
}

// the light on the ground, painted from above (LOOK.pools: across, its middle and the picture's size)
export function pools(scene) {
  const B = globalThis.BABYLON, { size, at, px: S, ways, spots } = POOLS; // only soft, wide light is painted here
  const t = new B.DynamicTexture('pools', { width: S, height: S }, scene, true, B.Texture.TRILINEAR_SAMPLINGMODE);
  const g = t.getContext();
  const X = x => ((x - at[0]) / size + .5) * S, Z = z => ((z - at[1]) / size + .5) * S, R = r => r / size * S;
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.globalCompositeOperation = 'lighter';
  const spot = (x, z, r, hex, a) => {
    const q = g.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), R(r)), c = rgb(hex);
    for (let i = 0; i <= 8; i++) q.addColorStop(i / 8, `rgba(${c},${a * Math.exp(-((i / 8) ** 2) * 3.2) * (1 - i / 8)})`);
    g.fillStyle = q; g.fillRect(X(x) - R(r), Z(z) - R(r), 2 * R(r), 2 * R(r));
  };
  for (const { to, way } of ways) {
    const mean = [0, 1, 2].map(c => Math.round(to.reduce((s, id) => s + rgb(LOOK.tints[id])[c], 0) / to.length));
    for (const [wide, a] of [[9, .035], [5, .06]]) {
      g.lineJoin = 'round'; g.lineWidth = R(wide); g.strokeStyle = `rgba(${mean},${a})`;
      g.beginPath(); way.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Z(z))); g.stroke();
    }
  }
  for (const [x, z, r, hex, a] of spots) spot(x, z, r, hex, a);
  t.update(true);
  t.anisotropicFilteringLevel = 4;
  t.wrapU = t.wrapV = B.Texture.CLAMP_ADDRESSMODE;
  return t;
}
