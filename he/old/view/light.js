// The one block of shader code every material shares (sky, haze, lines, trail, rings, your pool of light),
// the uniforms it reads, and the two things that write to it: the trail map and the rings.
import * as THREE from 'three';
import { HOLLOW } from '../world/land.js';

export const col = hex => new THREE.Color(hex);
export const v3 = hex => { const k = new THREE.Color(hex); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; };

// ---- the trail: 1 m a texel, one byte, brightness left of your visit ----
const N = 512;
const data = new Uint8Array(N * N), rowUsed = new Uint8Array(N);
const trailTex = new THREE.DataTexture(data, N, N, THREE.RedFormat, THREE.UnsignedByteType);
trailTex.unpackAlignment = 1;
trailTex.minFilter = trailTex.magFilter = THREE.LinearFilter;
trailTex.needsUpdate = true;

export const U = {
  uTime: { value: 0 }, uPlayer: { value: new THREE.Vector3() }, uTrail: { value: trailTex },
  uHeight: { value: null }, uGloom: { value: 0 },
  uDawn: { value: 0 },                            // the finale: the Window's side of the sky grows warm
  uPoint: { value: new THREE.Vector2(0, -1) }, // the tick on your ground ring points this way
  uMine: { value: 1 }, uNear: { value: 1 },       // your light: dimmed or flickering, and softened when the view is close
  uRipple: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)) },
};

let debt = 0;
export const trail = {
  paint(x, z, r = 2.6, value = 255) {
    const c = x + N / 2, l = z + N / 2;
    for (let j = Math.max(0, Math.ceil(l - r)); j <= Math.min(N - 1, Math.floor(l + r)); j++) {
      for (let i = Math.max(0, Math.ceil(c - r)); i <= Math.min(N - 1, Math.floor(c + r)); i++) {
        const d = Math.hypot(i - c, j - l) / r;
        if (d >= 1) continue;
        const t = Math.max(0, (d - 0.3) / 0.7); // a soft edge, or the 1 m texels show as teeth
        const k = j * N + i, v = Math.round(value * (1 - t * t * (3 - 2 * t)));
        if (v > data[k]) { data[k] = v; rowUsed[j] = 1; trailTex.needsUpdate = true; }
      }
    }
  },
  // take 1 off every second: gone in about four minutes
  fade(dt) {
    debt += dt;
    if (debt < 1) return;
    const n = Math.floor(debt);
    debt -= n;
    for (let j = 0; j < N; j++) {
      if (!rowUsed[j]) continue;
      let left = 0;
      for (let k = j * N; k < j * N + N; k++) {
        if (data[k]) { data[k] = Math.max(0, data[k] - n); left |= data[k]; }
      }
      rowUsed[j] = left ? 1 : 0;
      trailTex.needsUpdate = true;
    }
  },
};

// ---- rings through the ground: small ones for footfalls, wide ones for landings ----
const life = size => (size > 100 ? 4 : Math.min(4, Math.max(0.8, 0.5 + size * 0.2))); // same sum as in the shader; over 100 is the bell
export function ring(x, z, size, now = U.uTime.value) {
  let pick = null, worst = Infinity;
  for (const r of U.uRipple.value) {
    const left = r.w > 0 ? r.z + life(r.w) - now : 0;
    const keep = left > 0 ? left * (1 + r.w) : 0; // a wide ring is not cut short by a footfall
    if (keep < worst) { worst = keep; pick = r; }
  }
  pick.set(x, z, now, size);
}

export const LIGHT = /* glsl */`
uniform float uTime, uGloom, uDawn, uMine, uNear; uniform vec3 uPlayer; uniform vec2 uPoint; uniform sampler2D uTrail, uHeight; uniform vec4 uRipple[8];
const vec3 GOLD=${v3('#FFB84D')}, MINT=${v3('#8FF5E1')}, LILAC=${v3('#F0FFF0')}, SUN=vec3(0.,.2425,-.9701);
float darkAt(vec2 p){ return 1.-smoothstep(24.,60.,distance(p,vec2(${HOLLOW[0].toFixed(1)},${HOLLOW[1].toFixed(1)}))); }
vec3 sky(vec3 d){
  float y=max(d.y,0.), north=-d.z/max(length(d.xz),1e-4);
  vec3 low=mix(${v3('#1C3266')},${v3('#74A9D2')},smoothstep(-1.,.6,north));
  vec3 c=mix(low,${v3('#1E4C8E')},smoothstep(0.,.34,y)); c=mix(c,${v3('#0A1A44')},smoothstep(.16,.8,y));
  float w=max(north,0.);
  c=mix(c,${v3('#FFCBA0')},w*w*w*exp(-y*7.)*.75);
  c=mix(c,${v3('#FFF0CC')},pow(w,14.)*exp(-y*9.)*.95);
  c=mix(c,${v3('#FFD9A8')},uDawn*smoothstep(-.3,1.,north)*exp(-y*3.2)*.55);
  return mix(c,${v3('#07060F')},uGloom*.86);
}
vec3 haze(vec3 c, vec3 V, float dist){ float k=1.-exp(-pow(max(dist,0.)/430.,1.4)); k=max(k,uGloom*(1.-exp(-dist/60.))*.92); return mix(c,sky(normalize(vec3(V.x,max(V.y,.0)+.015,V.z))),k); }
float rings(vec2 p){ float s=0.; for(int i=0;i<8;i++){ vec4 r=uRipple[i]; float big=step(100.,r.w), a=uTime-r.z, life=mix(clamp(.5+r.w*.2,.8,4.),4.,big); if(a<0.||a>life||r.w<=0.) continue;
  float R=mix(r.w*(1.-exp(-a*2.2)),90.*a,big), q=(distance(p,r.xy)-R)/mix(.35+R*.05,5.,big); s+=exp(-q*q)*(1.-a/life)*smoothstep(0.,.2,a); } return s; }
// four taps on a turned square: plain bilinear shows the 1 m texels along a slanted edge
float trailAt(vec2 p){ vec2 uv=(p+256.5)/512., a=vec2(.62,.26)/512., b=vec2(-.26,.62)/512.;
  float v=(texture2D(uTrail,uv+a).r+texture2D(uTrail,uv-a).r+texture2D(uTrail,uv+b).r+texture2D(uTrail,uv-b).r)*.25; return v*(2.-v); }
// the ring straight below the wisp, with a tick towards the next place to go. R is .42, wider round a floating wisp
float mark(vec2 p,float R){ vec2 o=p-uPlayer.xz; float d=length(o), w=fwidth(d), along=dot(o,uPoint)-R+.42, off=abs(o.x*uPoint.y-o.y*uPoint.x);
  return max(1.-smoothstep(.018,.018+1.5*w,abs(d-R)), (1.-smoothstep(.2,.2+1.5*w,off+(along-.54)*.4))*step(.54,along)*step(along,1.04)); }
float under(vec3 p){ return mark(p.xz,.42)*step(p.y,uPlayer.y+.3); }
// your pool of light on whatever is near: 1 at your feet
float pool(vec3 p, float spread){ vec3 o=p-uPlayer; return exp(-dot(o,o)/spread)*uMine*uNear; }
// thin light lines at every step of height, plus a glow that bleeds uphill from each edge
vec2 strata(float h,float slope,float stepH){ float f=h/stepH, w=fwidth(f), fr=fract(f), n=min(fr,1.-fr), half_=.03*slope/stepH;
  float line=(1.-smoothstep(half_,half_+1.5*w,n))*(1.-smoothstep(.22,.55,w));
  float glow=exp(-fr*stepH/max(slope,.02)/.9)*(1.-smoothstep(.15,.45,w)); return vec2(line,glow); }
`;

export const mat = (vs, fs, extra = {}, opts = {}) =>
  new THREE.ShaderMaterial({ uniforms: { ...U, ...extra }, vertexShader: vs, fragmentShader: LIGHT + fs, ...opts });

export const VS = 'varying vec3 vP,vN; varying vec2 vUv; void main(){ vUv=uv; vec4 p=modelMatrix*vec4(position,1.); vP=p.xyz; vN=mat3(modelMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*p; }';
export const VSI = 'varying vec3 vP,vN; varying vec2 vUv; void main(){ vUv=uv; vec4 p=modelMatrix*instanceMatrix*vec4(position,1.); vP=p.xyz; vN=mat3(modelMatrix)*mat3(instanceMatrix)*normal; gl_Position=projectionMatrix*viewMatrix*p; }';

// glass solids: dark body, lit rim, level lines. `wake` is the shared glow of a place: .15 asleep, 1 awake
const asleep = { value: 0 };
export const glass = (glow, o = {}) => mat(o.vs ?? (o.inst ? VSI : VS), `varying vec3 vP,vN; varying vec2 vUv; uniform vec3 uGlow,uBody; uniform float uAwake,uLevel,uBase,uWake; void main(){
  vec3 V=vP-cameraPosition; float dist=length(V); V/=dist; vec3 n=normalize(vN); float lit=smoothstep(.2,1.,dot(n,SUN)*.5+.5), fr=pow(max(1.-abs(dot(V,n)),0.),3.);
  vec3 c=uBody*mix(.4,1.8,lit)+sky(reflect(V,n))*(.1+.5*fr); vec2 s=uLevel>0.?strata(vP.y-uBase,1.4*(1.-abs(n.y))+.001,uLevel):vec2(0.);
  s*=step(abs(n.y),.9); // level lines are for walls: a flat top that sits on a level would be one solid line, and white
  if(uLevel>0.) c+=uGlow*(1.-step(abs(n.y),.9))*.1; // the top keeps a little of the colour, or your gold on it looks like mud
  c+=uGlow*(fr*.35+s.x*(.35+uAwake)+s.y*.25*(.3+uAwake)+exp(-max(vP.y-uBase,0.)/2.5)*.22); vec2 e=min(vUv,1.-vUv);
  ${o.edge ? 'float ed=1.-smoothstep(0.,fwidth(min(e.x,e.y))*1.5+.012,min(e.x,e.y)); c+=uGlow*ed*(.4+uAwake+uWake*.9);' : ''}
  c+=uGlow*uWake*(s.x*.7+fr*.6+.07);
  c+=GOLD*rings(vP.xz)*.25; c+=GOLD*(pool(vP,12.)*.25+under(vP)*smoothstep(.6,.9,n.y)*1.3); gl_FragColor=vec4(haze(c,V,dist),1.); }`,
{ uGlow: { value: col(glow) }, uBody: { value: col(o.body || '#16305A') }, uAwake: { value: o.awake ?? 0.6 }, uLevel: { value: o.level || 0 }, uBase: { value: o.base || 0 }, uWake: o.wake ?? asleep, ...o.uniforms }, o.opts);

// lit dashes running round a line: the mark for "later"
export const dotted = (n, k = 1.25) => mat(VS, `varying vec2 vUv; uniform float uN; void main(){ if(fract(vUv.x*uN+uTime*.15)>.55) discard; gl_FragColor=vec4(${v3('#E8F6FF')}*${k.toFixed(2)},1.); }`, { uN: { value: n } });
