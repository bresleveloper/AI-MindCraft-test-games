// The sky and the Window (docs/plan-babylon-digital.md, 2.3). The dome: the sum of shade.js, clouds that are height lines
// stacked, square stars, and the Window's light in the air. In the big island's night (shade.js, nightAt) no clouds and
// more stars. The Window (124 x 250 m at z -1300): a real frame, two sashes with bars, a sill, and the real sky in its
// panes. sash(v), 0..1: the lower sash lifts, with pure light under it.
//   createSky(stage, kit) → { sash(v) }
// Where the Window stands is LOOK.window. Where its frame is someone else's (the big island), only the dome is built here.
import { f, material, v3 } from './shade.js';
import { LOOK } from '../world/here.js';

export const WINDOW = LOOK.window;
const SIDE = WINDOW.z < 0 ? -1 : 1; // which way it lies: north or south
const LIFT = .36; // of the Window's height: how far the lower sash goes up

const DOME_VERTEX = `precision highp float; attribute vec3 position; uniform mat4 viewProjection; uniform vec3 uEye; varying vec3 vD;
void main(){ vD=position; gl_Position=viewProjection*vec4(uEye+position*2600.,1.); }`;

const DOME = `
varying vec3 vD;
float gn(vec2 p){ vec2 i=floor(p), q=fract(p), u=q*q*q*(q*(q*6.-15.)+10.); // smooth noise with slopes: round height lines
  #define G(o) dot(normalize(vec2(h21(i+o),h21(i+o+57.))-.5),q-o)
  return mix(mix(G(vec2(0.,0.)),G(vec2(1.,0.)),u.x),mix(G(vec2(0.,1.)),G(vec2(1.,1.)),u.x),u.y); }
void main(){
  vec3 d=normalize(vD); vec3 c=skySum(vec3(d.x,max(d.y,.004),d.z));
  float north=max(-d.z/max(length(d.xz),1e-4),0.), up=max(d.y,0.);
  // clouds: sheets with a lit rim, one on the other, seen from below
  vec2 p=d.xz/(up+.16)*.60+vec2(uTime*.0035,0.); float m=gn(p*vec2(.8,1.)+4.)+.38*gn(p*1.9-7.)+.10*gn(p*3.9);
  float dark=nightAt(up,north);
  float band=(m-.12)/.10, w=max(fwidth(band),.0001), on=smoothstep(.02,.10,up)*(1.-smoothstep(.55,.95,up))*(1.-uGloom)*(1.-dark);
  float fill=0., rim=0.; for(int i=0;i<4;i++) fill+=smoothstep(-.5*w,.5*w,band-float(i))*(.62-.10*float(i));
  float near_=abs(fract(band+.5)-.5); rim=(1.-smoothstep(.02,.02+1.2*w,near_))*step(-.4,band)*step(band,3.5)*min(1.,.16/w);
  vec3 warm=mix(${v3('#6E95CC')},${v3('#FFDDB0')},pow(north,3.)*exp(-up*2.2));
  c=mix(c,c*1.10+reddened(mix(${v3('#7FA6E6')},${v3('#FFE3C0')},pow(north,4.)*exp(-up*2.)))*.26,min(1.,fill*.55)*on); c+=reddened(warm)*rim*.17*on;
  // stars: small squares on a lattice. In the big island's night more of them, brighter and down to the land
  vec2 a=vec2(atan(d.x,-d.z)*38.,d.y*52.), ci=floor(a), q=abs(fract(a)-.5); float r=h21(ci), tw=.55+.45*sin(uTime*(1.+r*3.)+r*40.), sz=.045+.05*fract(r*77.);
  c+=vec3(.75,.88,1.)*max(step(.90,r),step(.86,r)*dark)*(1.-smoothstep(sz,sz+min(fwidth(a.x),.2),max(q.x,q.y)))*tw*smoothstep(mix(.16,.02,dark),mix(.5,.2,dark),up)*mix(.7,1.,dark)*(1.-min(1.,fill)*(1.-dark))*(1.-uDay); // none in the morning
  // the light of the Window in the air round it, and falling from it to the sea
  float ahead=d.z*${f(SIDE)}, x=d.x/max(ahead,.05), y=d.y/max(ahead,.05), beam=exp(-pow(abs(x)/(.07+.42*max(.21-y,0.)),2.))*step(0.,ahead);
  c+=${v3('#FFDFB0')}*(beam*.13*exp(-max(y,0.)*4.)+.55*exp(-length(vec2(x*1.25,max(y-.17,0.)*1.1+max(-y,0.)))*9.)*step(0.,ahead))*(1.-uGloom)*(1.+.6*uOpen);
  gl_FragColor=vec4(c*(1.-.45*uHush)*(1.-uDark),1.);
}`;

// what the panes show: the real sky, a little of it (a clear morning and a far cloud); and behind the lower sash, pure light
const PANE_VERTEX = `precision highp float; attribute vec3 position; uniform mat4 world, viewProjection; varying vec3 vP;
void main(){ vec4 p=world*vec4(position,1.); vP=p.xyz; gl_Position=viewProjection*p; }`;
const PANE = `
varying vec3 vP;
void main(){
  vec2 u=vec2((vP.x-${f(WINDOW.x)})/${WINDOW.w.toFixed(1)}+.5, (vP.y-${f(WINDOW.y)})/${WINDOW.h.toFixed(1)});
  vec2 p=u*vec2(1.,2.); float cl=smoothstep(.46,.74,fbm(p*2.3+vec2(uTime*.01,3.)));
  vec3 c=mix(${v3('#FFE7B8')},${v3('#A9CFFF')},smoothstep(.12,.95,u.y)); c=mix(c,${v3('#FFFDF6')},cl*.75);
  c=mix(c*1.5*(1.-.25*uDay),vec3(2.3,2.1,1.8),step(vP.z,${(WINDOW.z - 7.5).toFixed(1)})); // the plane at the back is the light
  gl_FragColor=vec4(c*(1.-.5*uGloom)*(1.-.45*uHush),1.);
}`;

export function createSky(stage, kit) {
  const B = globalThis.BABYLON, { scene } = stage, { w, h, z } = WINDOW, W = w / 2;
  const dome = B.MeshBuilder.CreateSphere('sky', { diameter: 2, segments: 24 }, scene);
  dome.alwaysSelectAsActiveMesh = true;
  dome.isPickable = false;
  dome.material = material(stage, 'sky', DOME_VERTEX, DOME, { depth: false });
  if (!WINDOW.frame) return { sash() {} };

  // ---- the frame, the sill, and two sashes with their bars ----
  const bright = 'own+=body*.55; dist*=.16;'; // far off, and still clear
  const frame = kit.build();
  frame.paint('#D08A5E', '#FFE9C8', { k: .9, power: .8 });
  for (const s of [-1, 1]) frame.box(s * (W + 4), h / 2, z, 9, h + 10, 12, { bevel: 1.2, foot: .8 });
  frame.box(0, h + 5, z, w + 26, 10, 14, { bevel: 1.5, foot: .8 }).box(0, 3, z + 6, w + 34, 6, 26, { bevel: 1.5, foot: .8 });
  const sash = (b, y0, y1, dz) => {
    b.box(0, y0 + 2.6, z + dz, w, 5.2, 5, { bevel: .8, foot: .8 }).box(0, y1 - 2.2, z + dz, w, 4.4, 5, { bevel: .8, foot: .8 });
    for (const s of [-1, 1]) b.box(s * (W - 2.2), (y0 + y1) / 2, z + dz, 4.4, y1 - y0, 5, { bevel: .8, foot: .8 });
    b.box(0, (y0 + y1) / 2, z + dz, 2.6, y1 - y0, 3, { bevel: .5, foot: .8 }).box(0, (y0 + y1) / 2, z + dz, w, 2.6, 3, { bevel: .5, foot: .8 });
  };
  sash(frame, h * .5 - 3, h, -3); // the upper one stays
  frame.done('window', { cast: false, more: bright });
  const low = kit.build();
  low.paint('#D08A5E', '#FFE9C8', { k: .9, power: .8 });
  sash(low, 6, h * .5 + 3, 4);
  const lower = low.done('window-sash', { cast: false, more: bright });

  const glass = material(stage, 'panes', PANE_VERTEX, PANE);
  const pane = (name, y0, y1, dz) => {
    const mesh = B.MeshBuilder.CreatePlane(name, { width: w, height: y1 - y0 }, scene);
    mesh.position.set(0, (y0 + y1) / 2, z + dz);
    mesh.material = glass;
    mesh.isPickable = false;
    return mesh;
  };
  pane('window-upper', h * .5 - 3, h, -7);
  pane('window-light', 6, h * .5 + 3, -8);
  const slide = pane('window-lower', 6, h * .5 + 3, 1.6), at = slide.position.y;

  return {
    sash(v) { // 0..1: how far the Window has opened
      const up = Math.max(0, Math.min(1, v)) * LIFT * h;
      lower.position.y = up;
      slide.position.y = at + up;
    },
  };
}
