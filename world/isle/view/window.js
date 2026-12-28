// The Window on the big island, at LOOK.window: Moti's phone from the inside, 124 x 250 m. The pictures are stills of the
// real set (assets/window/); the boxes and names, the clock and what Moti types are drawn over them by code, so that they
// work in any language. The game's own camera sees only its foot, so what he types stands there, capitals 7 m high.
// Rain runs down the inside of the glass. DRESS's file.
//   createWindow(stage, kit) → { update(you, dt), set(id, layers), type(words), eye(on) }
//   set(id, layers)   desk typing ceiling street bus shop mirrorTie mirrorFace pocket (photo: typing, until there is
//                     one). A picture that is new to the Window comes in four steps of .5 s: edges, patches, parts, whole
//                     (layers: a second each, and always)
//   film(id)          a still of him on a card (M5: his two fingers), here too: the words wait 2.5 s and type themselves
//                     anew. film(null): his day's picture again
//   type(words)       what Moti types, letter by letter ('' clears); "can you see me?" when you first come near
//   eye(on)           you have an eye: boxes and names are drawn on the picture, and the camera's eye is ringed with gold.
//                     Read from you.parts (game/isle.js sets it), so nobody has to call it
// His day goes on as you are made (story-2, "window"), also read from you.parts: the bus after your first part, the shop
// after your second, the mirror after your third (his surprised face there, if you told him: you.toldHim), his shirt pocket
// once you have a voice. Only as each comes: a show that sets a picture keeps it
import { material } from '../../view/shade.js';
import { FONT, SAY, write } from '../../view/text.js';
import { LOOK } from '../../world/here.js';

const STILLS = ['desk', 'typing', 'ceiling', 'street', 'bus', 'shop', 'mirrorTie', 'mirrorFace', 'pocket'];
const CLOCK = { desk: '06:12', typing: '09:00', ceiling: '06:31', street: '06:19', photo: '20:14',
  bus: '17:40', shop: '09:15', mirrorTie: '12:00', mirrorFace: '12:00', pocket: '17:00' }; // story-2: as his phone says
// how sure the eye is of what it finds (the boxes are in assets/window/boxes.json). Under .6 it is a guess: dashed
const SURE = { LAMP: .99, CUP: .93, PERSON: .98, FISH: .41, TREE: .97, CAR: .95, RAIN: .38, DOG: .88, YOU: .99,
  BUS: .96, TIE: .87, TOOTHBRUSH: .52, GATE: .95, BELL: .91, FINGER: .57 };
const RTL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;

const VERTEX = `precision highp float; attribute vec3 position; attribute vec2 uv; attribute float side; uniform mat4 world, viewProjection;
varying vec3 vP; varying vec2 vS; varying float vSide;
void main(){ vec4 p=world*vec4(position,1.); vP=p.xyz; vS=uv; vSide=side; gl_Position=viewProjection*p; }`;

// vS: metres right of the middle and above the foot (side walls: along the edge, and back from the front)
const FRAGMENT = `
varying vec3 vP; varying vec2 vS; varying float vSide;
uniform sampler2D uStill, uOver, uText; uniform float uStep, uReveal, uRtl, uCaret, uSee;
const vec3 AMBER=vec3(1.,.52,.13);
float rr(vec2 p, vec2 c, vec2 b, float r){ vec2 q=abs(p-c)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float inside(float d){ float w=max(fwidth(d),.02); return 1.-smoothstep(-w,w,d); }
vec2 at(vec2 p){ return vec2((p.x+62.)/124.,(p.y-2.5)/247.5); }
vec3 flat_(vec2 q, float lod){ return pow(textureLod(uStill,at(q),lod).rgb,vec3(2.2)); }
float luma(vec2 uv){ return dot(textureLod(uStill,uv,2.4).rgb,vec3(.3,.6,.1)); }
vec3 picture(vec2 p){
  vec2 uv=at(p); vec3 whole=pow(texture2D(uStill,uv).rgb,vec3(2.2));
  if(uStep>=3.25) return whole;
  vec3 c;
  if(uStep<1.){ // edges, on dark glass
    vec2 d=vec2(1.3/124.,1.3/247.5); float g=length(vec2(luma(uv+vec2(d.x,0.))-luma(uv-vec2(d.x,0.)), luma(uv+vec2(0.,d.y))-luma(uv-vec2(0.,d.y))));
    c=vec3(.002,.006,.022)+vec3(.22,.82,.72)*smoothstep(.035,.13,g);
  } else { // patches, then parts
    float cell=uStep<2.?10.3:4.1; vec2 q=(floor(p/cell)+.5)*cell, e=abs(fract(p/cell)-.5);
    c=flat_(q,uStep<2.?6.4:5.)*(1.-.55*step(.45,max(e.x,e.y)));
    if(uStep>=3.) c=mix(c,whole,smoothstep(3.,3.25,uStep));
  }
  float sweep=abs(p.y-252.*(1.-fract(uStep)));
  return c+vec3(.9,.95,1.)*exp(-sweep*sweep*.5)*.45*step(uStep,3.);
}
// rain on the inside: xy, how a drop bends what is behind it; z, its shine
vec3 rain(vec2 p){
  float col=floor(p.x/4.6), r=h21(vec2(col,5.));
  if(r>.6) return vec3(0.);
  float speed=2.5+10.*h21(vec2(col,13.)), period=90.+150.*h21(vec2(col,23.));
  float dy=mod(p.y+uTime*speed+r*977.,period);
  float x=p.x-(col+.5)*4.6-(h21(vec2(col,31.))-.5)*2.2-sin(p.y*.23+col)*.42;
  float head=1.-smoothstep(.5,.85,length(vec2(x,(dy-1.)*.6)));
  float trail=(1.-smoothstep(.03,.16,abs(x)))*smoothstep(1.,2.,dy)*smoothstep(20.,2.,dy);
  return vec3(vec2(-x,1.-dy)*head*1.5, head*(.1+.8*smoothstep(.1,.7,(dy-1.)*.55+x*.4))+trail*.16);
}
void main(){
  vec3 V=vP-uEye; float dist=length(V); V/=dist; vec2 p=vS; vec3 c;
  if(vSide>.5){
    c=vec3(.003,.005,.02)+vec3(.09,.16,.45)*(1.-smoothstep(.2,.9,p.y)+smoothstep(5.1,5.8,p.y));
  } else {
    float outer=rr(p,vec2(0.,132.),vec2(73.,141.),22.), scr=rr(p,vec2(0.,126.25),vec2(62.,123.75),14.);
    if(outer>0.) discard;
    if(scr<0.){
      vec3 drop=rain(p)*smoothstep(190.,120.,p.y);
      c=picture(p+drop.xy);
      vec4 o=texture2D(uOver,at(p+drop.xy)); float boxes=p.y>237.?1.:smoothstep(3.3,3.8,uStep);
      c=mix(c,pow(o.rgb,vec3(2.2)),o.a*boxes);
      // the foot of the phone: the bar where he writes
      float dir=uRtl>.5?-1.:1., bar=inside(p.y-27.5);
      c=mix(c,vec3(.004,.004,.017),.86*bar);
      c+=vec3(.05,.08,.22)*inside(abs(p.y-27.5)-.18);
      float pill=rr(p,vec2(-11.*dir,11.5),vec2(46.,6.5),6.5);
      c+=vec3(.14,.18,.34)*exp(-max(pill,0.)*1.1)*bar;
      c=mix(c,vec3(.78,.81,.9),inside(pill));
      vec2 tu=vec2((p.x+62.)/124.,(p.y-3.)/18.);
      if(tu.x>0.&&tu.x<1.&&tu.y>0.&&tu.y<1.){ vec4 t=texture2D(uText,tu); c=mix(c,pow(t.rgb,vec3(2.2)),t.a*(uRtl>.5?step(uReveal,p.x):step(p.x,uReveal))); }
      c=mix(c,vec3(1.,.42,.06),inside(rr(p,vec2(uCaret,11.5),vec2(.4,4.6),.3))*step(.45,fract(uTime*1.3)));
      vec2 a=(p-vec2(48.5*dir,11.5))*vec2(dir,1.);
      c+=AMBER*exp(-max(length(a)-6.5,0.)*.8)*.25*bar;
      c=mix(c,vec3(.95,.55,.14),inside(length(a)-6.5));
      c=mix(c,vec3(.006,.012,.045),inside(max(-a.x-2.,abs(a.y)-3.4*(3.8-a.x)/5.8)));
      c=mix(c,vec3(.55,.57,.66),inside(rr(p,vec2(0.,3.9),vec2(21.,.45),.45)));
      c+=vec3(.75,.85,1.)*drop.z*.34;
      c=min(c,vec3(.93))+AMBER*exp(scr/1.4)*.4;
    } else {
      c=vec3(.0035,.0055,.019)+AMBER*(exp(-scr/1.1)*1.15+exp(-scr/6.)*.16);
      c+=vec3(.11,.19,.52)*inside(abs(outer+1.1)-.55);
      float eye=length(p-vec2(0.,261.));
      c=mix(c,vec3(.0006,.0008,.003),inside(eye-4.6));
      c+=vec3(.06,.12,.4)*inside(abs(eye-4.6)-.5)+vec3(.55,.75,1.)*inside(length(p-vec2(1.4,262.4))-.8)*.8;
      c+=vec3(.03,.06,.2)*inside(abs(eye-2.3)-.25);
      c+=AMBER*inside(abs(eye-7.)-.45)*uSee*(.7+.3*sin(uTime*3.));
      c=mix(c,vec3(.016,.024,.066),inside(rr(p,vec2(-19.,261.),vec2(8.,1.2),1.2)));
    }
  }
  float k=1.-exp(-pow(max(dist*.3,0.)/620.,1.4));
  gl_FragColor=vec4(mix(c,skyAt(normalize(vec3(V.x,max(V.y,0.)+.015,V.z))),k),1.);
}`;

// the phone's body: a front that the shader cuts to its round shape, and the wall round it, 6 m deep
function shape(B, scene) {
  const { x, y, z } = LOOK.window, P = [], U = [], S = [], I = [];
  const put = (s, h, back, u, v, side) => { P.push(x - s, y + h, z + back); U.push(u, v); S.push(side); return P.length / 3 - 1; };
  const quad = (a, b, c, d) => I.push(a, b, c, a, c, d);
  quad(put(-74, -10, 0, -74, -10, 0), put(74, -10, 0, 74, -10, 0), put(74, 274, 0, 74, 274, 0), put(-74, 274, 0, -74, 274, 0));
  const ring = [], r = 22, arc = (cx, cy, from) => { for (let i = 0; i <= 8; i++) { const a = from + i / 8 * Math.PI / 2; ring.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  arc(73 - r, 273 - r, 0); arc(-73 + r, 273 - r, Math.PI / 2); arc(-73 + r, -9 + r, Math.PI); arc(73 - r, -9 + r, Math.PI * 1.5);
  ring.push(ring[0]);
  for (let i = 1, run = 0; i < ring.length; i++) {
    const [a, b] = [ring[i - 1], ring[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    quad(put(a[0], a[1], 0, run, 0, 1), put(b[0], b[1], 0, run + l, 0, 1), put(b[0], b[1], 6, run + l, 6, 1), put(a[0], a[1], 6, run, 6, 1));
    run += l;
  }
  const mesh = new B.Mesh('isle window', scene), data = new B.VertexData();
  Object.assign(data, { positions: P, uvs: U, indices: I });
  data.applyToMesh(mesh);
  mesh.setVerticesData('side', new Float32Array(S), false, 1);
  mesh.isPickable = false;
  return mesh;
}

export function createWindow(stage, kit) {
  const B = globalThis.BABYLON, scene = stage.scene;
  const glass = material(stage, 'isle window', VERTEX, FRAGMENT, { attributes: ['position', 'uv', 'side'], uniforms: ['uStep', 'uReveal', 'uRtl', 'uCaret', 'uSee'], samplers: ['uStill', 'uOver', 'uText'] });
  shape(B, scene).material = glass;
  const clamped = t => { t.wrapU = t.wrapV = B.Texture.CLAMP_ADDRESSMODE; t.anisotropicFilteringLevel = 4; return t; };
  const blank = B.RawTexture.CreateRGBATexture(new Uint8Array([8, 14, 36, 255]), 1, 1, scene, false, false, B.Texture.NEAREST_SAMPLINGMODE);

  // ---- the stills, each fetched when it is first asked for ----
  const stills = new Map();
  let shown = 'desk', now = 'desk', step = 4, rate = 2, eyed = false;
  function still(id) {
    if (!stills.has(id)) {
      const t = clamped(new B.Texture(`assets/window/${id}.jpg`, scene, false, true, B.Texture.TRILINEAR_SAMPLINGMODE, () => { if (now === id) glass.setTexture('uStill', t); }));
      stills.set(id, t);
    }
    return stills.get(id);
  }

  // ---- what is drawn over a still: the phone's clock and battery, and what the eye finds ----
  const over = clamped(new B.DynamicTexture('isle window over', { width: 744, height: 1485 }, scene, true));
  over.hasAlpha = true;
  let boxes = {};
  function overlay() {
    const g = over.getContext(), W = 744, H = 1485;
    g.clearRect(0, 0, W, H);
    g.fillStyle = 'rgba(12,10,30,.5)'; g.fillRect(0, 0, W, 66);
    write(g, CLOCK[shown] ?? '', 34, 48, { size: 40, weight: 600 });
    write(g, '44%', W - 106, 46, { size: 34, weight: 600, align: 'end' });
    g.strokeStyle = g.fillStyle = '#FFFFFF'; g.lineWidth = 3;
    g.strokeRect(W - 94, 21, 52, 26); g.fillRect(W - 89, 26, 22, 16); g.fillRect(W - 40, 28, 5, 12);
    const found = !eyed ? [] : (boxes[now] ?? []).map(b => [b.label, ...b.box]);
    const most = 1 - 28 / 247.5; // nothing is framed under the bar
    const names = [];
    for (const [label, x0, y0, x1, y1] of found) {
      const sure = (SURE[label] ?? .9) >= .6, tint = sure ? '#FFC46B' : '#EAF6FF';
      const a = x0 * W + 4, b = y0 * H, c = x1 * W - 4, d = Math.min(y1, most) * H;
      g.strokeStyle = tint; g.lineWidth = 6; g.setLineDash(sure ? [] : [22, 15]);
      g.strokeRect(a, b, c - a, d - b);
      g.setLineDash([]);
      const text = `${SAY.boxes?.[label] ?? label} ${(SURE[label] ?? .9).toFixed(2)}`;
      g.font = `700 36px ${FONT}`;
      const wide = g.measureText(text).width + 22;
      names.push({ text, tint, x: Math.min(a - 3, W - wide - 4), y: Math.max(70, b - 46), wide });
    }
    // the names last, over every frame; one that would lie on another climbs over it
    names.forEach((n, i) => {
      const under = () => names.slice(0, i).some(m => n.x < m.x + m.wide && n.x + n.wide > m.x && Math.abs(n.y - m.y) < 48);
      while (under() && n.y >= 120) n.y -= 50;
      g.fillStyle = n.tint; g.fillRect(n.x, n.y, n.wide, 46);
      write(g, n.text, n.x + 11, n.y + 35, { size: 36, weight: 700, colour: '#14203F' });
    });
    over.update(true);
  }

  // ---- what he types ----
  const words = clamped(new B.DynamicTexture('isle window words', { width: 1984, height: 288 }, scene, true));
  words.hasAlpha = true;
  let widths = [0], typed = 0, rtl = false;
  function type(text) {
    const g = words.getContext(), letters = [...String(text ?? '').replace(/[\u2066-\u2069]/g, '')], line = letters.join(''), most = 1328;
    g.clearRect(0, 0, 1984, 288);
    rtl = RTL.test(line);
    write(g, line, rtl ? 1824 : 160, 208, { size: 160, weight: 600, colour: '#14203F', align: rtl ? 'end' : 'start', most });
    g.font = `600 160px ${FONT}`;
    const squeeze = Math.min(1, most / (g.measureText(line).width || 1));
    widths = Array.from({ length: letters.length + 1 }, (_, i) => g.measureText(letters.slice(0, i).join('')).width * squeeze);
    words.update(true);
    typed = -.7; // s: he thinks first
  }

  function set(id, layers = false) {
    const next = STILLS.includes(id) ? id : 'typing', fresh = next !== now || layers;
    shown = id;
    now = next;
    const t = still(now);
    glass.setTexture('uStill', t.isReady() ? t : blank);
    if (fresh) { step = 0; rate = layers ? 1 : 2; }
    overlay();
  }

  function eye(on = true) {
    if (on === eyed) return;
    eyed = on;
    if (on) { step = 0; rate = 2; } // what you saw as a picture, you now see part by part
    overlay();
  }

  glass.setTexture('uStill', blank);
  still(now);
  glass.setTexture('uOver', over);
  glass.setTexture('uText', words);
  overlay();
  type('');
  fetch('assets/window/boxes.json').then(r => r.json()).then(j => { boxes = j; overlay(); }).catch(() => console.warn('isle window: no boxes'));

  let asked = false, had = false, see = 0, dayShown = '', said = '', wait = 0;
  return {
    set, eye,
    type(text) { asked = true; said = text; type(text); },
    film(id) {
      if (!id) { dayShown = ''; return; }
      set(id);
      type('');
      wait = 2.5;
    },
    update(you, dt = 1 / 60) {
      if (wait > 0 && (wait -= dt) <= 0) type(said);
      if (!asked && you && Math.hypot(you.x - LOOK.window.x, you.z - LOOK.window.z) < 150) {
        asked = true;
        type(said = SAY.window ?? 'can you see me?');
      }
      if (Boolean(you?.parts?.eye) !== had) { had = !had; eye(had); }
      const p = you?.parts ?? {}, made = [p.legs, p.arms, p.heart].filter(Boolean).length;
      const day = p.voice ? 'pocket' : ['', 'bus', 'shop', you?.toldHim ? 'mirrorFace' : 'mirrorTie'][made];
      if (day !== dayShown) { dayShown = day; if (day) set(day); }
      if (step < 4 && stills.get(now)?.isReady()) step = Math.min(4, step + dt * rate);
      typed += dt;
      const n = Math.max(0, Math.min(widths.length - 1, Math.floor(typed / .12)));
      const edge = rtl ? 52 - widths[n] / 16 : -52 + widths[n] / 16;
      see += ((eyed ? 1 : 0) - see) * Math.min(1, dt * 2);
      glass.setFloat('uStep', step);
      glass.setFloat('uRtl', rtl ? 1 : 0);
      glass.setFloat('uReveal', edge + (rtl ? -.25 : .25));
      glass.setFloat('uCaret', edge + (rtl ? -1.3 : 1.3));
      glass.setFloat('uSee', see);
    },
  };
}
