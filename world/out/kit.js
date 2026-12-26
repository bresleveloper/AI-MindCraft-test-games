// The things of the world outside (architecture.md, section 12): nothing is glass and nothing is a line. Matt paint, one
// low sun, round light from the sky and from the warm ground, a soft shade baked into uv.y, and at dusk paper lanterns.
// OUT's file. The look is the one of the artist's viewer (art-src\world\view) and of art-src\mockups\outside.
//   const kit = createKit(stage)
//   kit.air({ sun, col, dusk, wet })     the light as it is now, for every material of this kit
//   kit.lamps([[x, y, z, strength, [r, g, b]] x10])      the lanterns, the cake, the ring of your head (dusk)
//   kit.paint(mesh) · kit.robot() · kit.people() · kit.sky() · kit.rain() · kit.confetti() · kit.shadows() · kit.crowd(box, things)
import { material } from '../view/shade.js';
import { skinned } from '../view/digital.js';

const LIGHT = `
uniform vec3 uOSun, uOCol; uniform float uDusk, uWet; uniform vec4 uOLamp[10]; uniform vec3 uOLampC[10];
vec3 skyDay(vec3 d){ float y=sat(d.y); vec3 c=mix(vec3(1.,.74,.46),vec3(.86,.80,.74),smoothstep(0.,.13,y)); c=mix(c,vec3(.36,.56,.82),smoothstep(.08,.62,y));
  float s=max(dot(d,uOSun),0.); c+=vec3(1.,.62,.25)*(.35*pow(s,6.)+.5*pow(s,60.));
  return mix(c,vec3(dot(c,vec3(.2126,.7152,.0722)))*vec3(.90,.97,1.10),uWet*.32); }
vec3 skyDusk(vec3 d){ float y=sat(d.y), s=.5+.5*dot(normalize(d.xz+1e-5),normalize(uOSun.xz)); vec3 c=mix(vec3(.40,.27,.40),vec3(1.05,.46,.24),s*s);
  c=mix(c,vec3(.27,.25,.47),smoothstep(0.,.26,y)); return mix(c,vec3(.075,.125,.31),smoothstep(.16,.75,y)); }
vec3 skyOut(vec3 d){ vec3 c=skyDay(d); if(uDusk>0.) c=mix(c,skyDusk(d),uDusk); return c; }
vec3 lit(vec3 body, vec3 n, float ao, float sh){
  vec3 r=mix(mix(vec3(.60,.40,.24),vec3(.56,.66,.90),n.y*.5+.5)*.86,mix(vec3(.20,.15,.17),vec3(.24,.27,.47),n.y*.5+.5)*.95,uDusk);
  return body*(uOCol*max(dot(n,uOSun),0.)*sh+r*mix(.16,1.,ao)); }
vec3 lamps(vec3 p, vec3 n){ vec3 s=vec3(0.); if(uDusk<=0.) return s;
  for(int i=0;i<10;i++){ vec4 L=uOLamp[i]; vec3 d=L.xyz-p; float q=dot(d,d); s+=uOLampC[i]*L.w*(max(dot(n,d)/sqrt(q+1e-4),0.)*.8+.2)/(.25+q*.55); }
  return s*uDusk; }
vec3 airy(vec3 c, vec3 V, float dist){ return mix(c,skyOut(vec3(V.x,.02,V.z)),(1.-exp(-pow(dist/115.,1.5)))*.85); }
`;
const MINE = ['uOSun', 'uOCol', 'uDusk', 'uWet', 'uOLamp', 'uOLampC'];

// ---- the sets and the props: matt, gloss, own light, paper, and leaves that move in the wind ----
const SET_VERTEX = `precision highp float; attribute vec3 position, normal; attribute vec2 uv; attribute vec4 color;
uniform mat4 world, viewProjection; uniform highp float uTime; varying vec3 vP, vN, vC; varying float vA, vK;
void main(){
  vec4 p=world*vec4(position,1.);
  if(uv.x>5.5){ p.x+=sin(uTime*1.6+p.x*.9+p.z*1.3)*.022; p.y+=sin(uTime*2.3+p.x*2.+p.z)*.01; }
  vP=p.xyz; vN=mat3(world)*normal; vC=color.rgb; vA=uv.y; vK=uv.x; gl_Position=viewProjection*p;
}`;
const SET_FRAGMENT = `varying vec3 vP, vN, vC; varying float vA, vK; ${LIGHT}
void main(){
  vec3 V=vP-uEye; float dist=length(V); V/=dist; vec3 n=normalize(vN); if(dot(n,V)>0.) n=-n; int k=int(vK+.5);
  vec3 body=vC*(.94+.12*vn(vP.xz*3.1+vP.y*2.3));
  float sh=shadowAt(vP,n);
  vec3 c=lit(body,n,vA,sh)+body*lamps(vP,n)*mix(.4,1.,vA);
  if(k==2){ vec3 R=reflect(V,n); R.y=abs(R.y); float F=.08+.9*pow(1.-max(dot(-V,n),0.),4.); c=mix(c,skyOut(R),F*.75); }
  if(k==4) c=body*1.5;
  if(k==5) c=mix(c,body*vec3(1.75,1.35,.95)*(.80+.35*n.y),uDusk);
  // rain: the road and the paths are dark and wet, and puddles hold the sky, with rings (the kitchen and the garage stay dry)
  if(uWet>0.&&vP.z<-.05&&!(vP.x>3.8&&vP.x<12.3&&vP.z>-70.5&&vP.z<-62.)){
    float up=step(.92,n.y), road=up*(1.-step(.10,vP.y))*step(abs(vP.x+.4),3.2);
    float wet=max(road*.35,up*.12)*uWet, pool_=road*uWet*smoothstep(.50,.60,fbm(vP.xz*vec2(.42,.30)+7.));
    vec2 ri=vP.xz*2.6, ci=floor(ri); float hr=h21(ci), rr=length(fract(ri)-.5), grow=fract(hr*7.+uTime*(.9+hr*.6));
    float ring=(1.-smoothstep(.0,.07,abs(rr-.46*grow)))*step(.45,hr)*(1.-grow);
    vec3 nn=normalize(vec3((fract(ri)-.5)*ring*.8,1.).xzy+vec3(vn(vP.xz*3.)-.5,0.,vn(vP.zx*3.)-.5)*.05);
    vec3 R=reflect(V,nn); R.y=abs(R.y); c*=1.-wet; float F=.06+.94*pow(1.-max(dot(-V,nn),0.),4.);
    c=mix(c,skyOut(R)*.93,max(pool_*mix(.4,.95,F),road*F*.55*uWet));
    c+=uOCol*pow(max(dot(R,uOSun),0.),90.)*(pool_+road*.18*uWet)*sh;
  }
  gl_FragColor=vec4(airy(c,V,dist),1.);
}`;

// ---- bodies with bones: the robot (satin, with what the makers left on it) and the people ----
const BODY_VERTEX = `precision highp float; precision highp int;
attribute vec3 position, normal; attribute vec2 uv; attribute vec4 color;
#include<bonesDeclaration>
uniform mat4 world, viewProjection; uniform vec4 uHideA, uHideB; varying vec3 vP, vN, vC, vO; varying vec2 vK;
bool hidden(float part){ return any(lessThan(abs(uHideA-part),vec4(.5)))||any(lessThan(abs(uHideB-part),vec4(.5))); }
void main(){
  mat4 finalWorld=world;
  #include<bonesVertex>
  vec4 p=finalWorld*vec4(position,1.); vP=p.xyz; vN=mat3(finalWorld)*normal; vC=color.rgb; vO=position;
  float part=floor(1.5-uv.y); vK=vec2(uv.x,part);
  gl_Position=hidden(part)?vec4(0.,0.,2.,1.):viewProjection*p;
}`;
const BODY_FRAGMENT = `varying vec3 vP, vN, vC, vO; varying vec2 vK; uniform vec4 uRim, uFlash; uniform float uSelf;
uniform float uPattern[6]; uniform vec4 uMaker[6]; uniform float uGhost; ${LIGHT}
void main(){
  // a bit see-through (HAT, when it lost the race up the stair): every other pixel of it is not there
  if(uGhost>.5&&mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.)<.5) discard;
  vec3 V=vP-uEye; float dist=length(V); V/=dist; vec3 n=normalize(vN); if(dot(n,V)>0.) n=-n; int k=int(vK.x+.5), part=int(vK.y+.5);
  vec3 body=vC, c;
  int i=part<6?part:0; int m=int(uPattern[i]+.5); vec4 maker=uMaker[i]; float y=vO.y;
  if(maker.w>0.&&k<3){
    body=mix(body,maker.rgb*.8,.30*maker.w);
    if(m==1&&y<.62) body=mix(vec3(1.,.46,.76),vec3(.87,.06,.35),step(.5,fract(y*8.5)));
    else if(m==2){ if(vO.x>0.){ float z=abs(fract(y*9.)-.5)*.1-.025; body=mix(vec3(.075,.02,.21),vec3(.62,1.,.1),1.-smoothstep(.006,.012,abs(vO.x-.112-z))); } else body=vec3(.95,.55,.62); }
    else if(m==3) body=mix(vec3(.86,.89,1.),vec3(.013,.159,1.),1.-smoothstep(.006,.010,abs(fract(y*9.)-.5)/9.));
    else if(m==4) body=vec3(.95,.30,.56);
    else if(m==5){ float z=abs(fract(y*7.)-.5)*.12-.03; body=mix(vec3(.075,.02,.21),vec3(.62,1.,.1),1.-smoothstep(.008,.016,abs(vO.x-z))); }
    else if(m==6) body=mix(vec3(.86,.89,1.),vec3(.013,.159,1.),(1.-smoothstep(.004,.009,abs(y-1.21)))*step(abs(vO.x),.1));
  }
  float f=sat(dot(n,-V));
  if(k==3||k==4) c=body*(1.25+.2*sin(uTime*2.1));
  else {
    float sh=shadowAt(vP,n);
    c=lit(body,n,.85,sh)+body*lamps(vP,n);
    if(k==1||k==2){ vec3 R=reflect(V,n); c=mix(c,skyOut(vec3(R.x,abs(R.y),R.z)),(k==2?.10:.04)+(k==2?.6:.4)*pow(1.-f,5.)); }
    vec3 H=normalize(uOSun-V); c+=uOCol*pow(max(dot(n,H),0.),k==2?120.:40.)*(k==2?.35:.08)*sh;
    c+=uOCol*pow(1.-f,3.)*.10*sat(dot(n,uOSun)+.4); // the low sun catches the edge
    c+=body*uSelf*.35;
  }
  c=mix(c,uFlash.rgb*1.3,uFlash.w*(.3+.7*pow(1.-f,1.4)));
  c=mix(c,vec3(.62,.82,1.),uGhost*(.3+.4*pow(1.-f,2.)));
  gl_FragColor=vec4(airy(c,V,dist),1.);
}`;

// ---- the guests: six outlines of npc_guests, drawn many at once, each in its own clothes; and what the new ones hold
// (prop_things, one mesh of all ten, built in the space of the guest that holds it) ----
const CROWD_VERTEX = `precision highp float; precision highp int;
attribute vec3 position, normal; attribute vec2 uv, uv2; attribute vec4 color;
attribute vec4 gShirt, gTrou, gHair, gPose;
uniform mat4 viewProjection; uniform highp float uTime;
#include<instancesDeclaration>
varying vec3 vP, vN, vC; varying float vK;
void main(){
  #include<instancesVertex>
  float part=floor(1.5-uv.y), guest=floor((part+.5)/100.), code=part-100.*guest;
  int limb=int(uv2.x+.5); float hinge=1.-uv2.y;
  // gShirt.w: phase · gTrou.w: on the mesh of the things, the one that this copy holds · gPose: x arms raised, y legs
  // swinging, z mouth code, w hat
  float t=uTime*1.7+gShirt.w;
  float a=0.;
  if(limb==1) a=sin(t*1.9)*.05+sin(t*.7)*.04;
  else if(limb==2) a=sin(t*6.)*gPose.y;
  else if(limb==3) a=-sin(t*6.)*gPose.y;
  else if(limb==4) a=-gPose.x*(2.5+.25*sin(t*7.))-sin(t*6.)*gPose.y*.8+sin(t*1.1)*.05;
  else if(limb==5) a=-gPose.x*(2.5+.25*sin(t*7.+1.7))+sin(t*6.)*gPose.y*.8-sin(t*1.3)*.05;
  float s=sin(a), co=cos(a);
  vec3 q=position, n=normal; q.y-=hinge; q=vec3(q.x,q.y*co-q.z*s,q.y*s+q.z*co); q.y+=hinge; n=vec3(n.x,n.y*co-n.z*s,n.y*s+n.z*co);
  q.x+=sin(t*.9)*.012*q.y; // a little sway
  vec4 p=finalWorld*vec4(q,1.); vP=p.xyz; vN=mat3(finalWorld)*n;
  int c_=int(code+.5); float mouth=gPose.z;
  vC=c_==7?gShirt.rgb:c_==8?gTrou.rgb:c_==9?gHair.rgb:color.rgb; vK=uv.x;
  bool off=c_==45||(c_>=41&&c_<=43&&abs(code-mouth)>.5)||(c_==50&&gPose.w<.5)||(gTrou.w>.5&&abs(guest-gTrou.w)>.5);
  gl_Position=off?vec4(0.,0.,2.,1.):viewProjection*p;
}`;
const CROWD_FRAGMENT = `varying vec3 vP, vN, vC; varying float vK; ${LIGHT}
void main(){
  vec3 V=vP-uEye; float dist=length(V); V/=dist; vec3 n=normalize(vN); if(dot(n,V)>0.) n=-n; int k=int(vK+.5);
  float f=sat(dot(n,-V)), sh=shadowAt(vP,n);
  vec3 c=lit(vC,n,.85,sh)+vC*lamps(vP,n);
  c+=uOCol*pow(1.-f,3.)*.08*sat(dot(n,uOSun)+.4);
  if(k==4) c=vC*1.4;
  gl_FragColor=vec4(airy(c,V,dist),1.);
}`;

// ---- the shade under bodies: the sun is low, so it lies long behind them ----
const CAST_VERTEX = `precision highp float; attribute vec3 position; attribute vec2 uv; attribute vec3 aCast; uniform mat4 viewProjection;
varying vec2 vQ; varying vec3 vCast; varying vec3 vP;
void main(){ vQ=uv; vCast=aCast; vP=position; gl_Position=viewProjection*vec4(position,1.); }`;
const CAST_FRAGMENT = `varying vec2 vQ; varying vec3 vCast; varying vec3 vP; ${LIGHT}
void main(){
  float r=vCast.x, len=vCast.y;
  float contact=1.-smoothstep(r*.35,r*1.15,length(vQ));
  float tail=(1.-smoothstep(r*.35,r*1.05,abs(vQ.x)))*smoothstep(0.,r*.8,vQ.y)*(1.-smoothstep(len*.45,len,vQ.y));
  float a=max(contact*.55,tail*.42*(1.-uDusk*.8))*vCast.z;
  if(a<.004) discard;
  gl_FragColor=vec4(vec3(.035,.028,.06),a);
}`;

// ---- the rain (art-src\mockups\outside\rain.js): streaks that shine towards the low sun, round the eye ----
const RAIN_VERTEX = `precision highp float; attribute vec3 position; attribute vec4 aDrop; attribute vec2 uv;
uniform mat4 viewProjection; uniform highp float uTime; uniform highp vec3 uEye; uniform highp float uWet;
varying vec3 vP; varying vec2 vU;
void main(){
  float len=.30+.22*aDrop.w;
  vec3 o;
  o.x=uEye.x+mod(aDrop.x-uEye.x,44.)-22.;
  o.z=uEye.z+mod(aDrop.z-uEye.z,44.)-22.;
  o.y=mod(aDrop.y-uTime*(6.5+2.*aDrop.w),9.)-.3+max(0.,uEye.y-4.);
  vec3 toEye=normalize(vec3(uEye.x-o.x,0.,uEye.z-o.z)), side=vec3(-toEye.z,0.,toEye.x);
  float s=position.x, t=position.y;
  vec3 p=o+side*(s*(.004+.0006*length(o.xz-uEye.xz))+t*len*.10)+vec3(0.,t*len,0.);
  vP=p; vU=uv;
  bool dry=(p.z>-.1&&abs(p.x)<3.7&&p.y<3.9)||(p.x>3.8&&p.x<12.3&&p.z>-70.5&&p.z<-62.&&p.y<3.2);
  gl_Position=dry||aDrop.w>uWet?vec4(0.,0.,2.,1.):viewProjection*vec4(p,1.);
}`;
const RAIN_FRAGMENT = `varying vec3 vP; varying vec2 vU; ${LIGHT}
void main(){ vec3 V=normalize(vP-uEye); float s=max(dot(V,uOSun),0.); vec3 c=vec3(.62,.68,.80)*.16+uOCol*(.07+.75*pow(s,5.));
  float a=(1.-vU.x*vU.x)*smoothstep(0.,.25,vU.y)*(1.-smoothstep(.55,1.,vU.y))*.85; gl_FragColor=vec4(c,a); }`;

// ---- the sky, with its clouds and, while it rains in the sun, a rainbow ----
const SKY_VERTEX = `precision highp float; attribute vec3 position; uniform mat4 world, viewProjection; varying vec3 vP;
void main(){ vP=position; gl_Position=viewProjection*world*vec4(position,1.); }`;
const SKY_FRAGMENT = `varying vec3 vP; ${LIGHT}
void main(){
  vec3 d=normalize(vP); vec3 c=skyOut(d);
  vec2 q=d.xz/max(d.y+.12,.05)+vec2(uTime*.004,0.);
  float cloud=smoothstep(.56,.80,fbm(q*1.5+3.))*smoothstep(.02,.2,d.y);
  c=mix(c,mix(vec3(1.,.90,.80),vec3(.66,.40,.46),uDusk),cloud*.55);
  if(uWet>0.&&d.y>0.){ float ang=degrees(acos(clamp(dot(d,-uOSun),-1.,1.))), h=(ang-39.8)/3.;
    if(h>0.&&h<1.){ vec3 bow=clamp(vec3(1.5-abs(h*4.-3.),1.5-abs(h*4.-2.),1.5-abs(h*4.-1.)),0.,1.);
      c=mix(c,c+bow*.55,uWet*smoothstep(0.,.2,h)*smoothstep(0.,.2,1.-h)*smoothstep(0.,.06,d.y)); } }
  gl_FragColor=vec4(c,1.);
}`;

const CONFETTI_VERTEX = `precision highp float; attribute vec3 position; attribute vec4 aFrom, aGo; attribute vec4 color;
uniform mat4 viewProjection; uniform highp float uTime, uBorn; uniform vec3 uAt; varying vec4 vC; varying vec3 vP;
void main(){
  float t=uTime-uBorn-aFrom.w;
  vec3 o=uAt+aFrom.xyz+aGo.xyz*min(t,1.1)/(1.+t*.35); o.y-=max(t-.35,0.)*.55+sin(t*5.+aGo.w*6.)*.05;
  o.y=max(o.y,.07);
  float a=t*(3.+aGo.w*5.)+aGo.w*9.; vec3 e1=vec3(cos(a),sin(a*.7),sin(a))*.045, e2=vec3(-sin(a),.3,cos(a))*.03;
  vec3 p=o+e1*position.x+e2*position.y; vP=p; vC=vec4(color.rgb,1.-smoothstep(6.,9.,t));
  gl_Position=t<0.||t>9.?vec4(0.,0.,2.,1.):viewProjection*vec4(p,1.);
}`;
const CONFETTI_FRAGMENT = `varying vec4 vC; varying vec3 vP; ${LIGHT}
void main(){ if(vC.a<.05) discard; gl_FragColor=vec4(vC.rgb*(.55+uOCol*.3),vC.a); }`;

// ---- painted signs and papers ----
const LABEL_VERTEX = `precision highp float; attribute vec3 position, normal; attribute vec2 uv; uniform mat4 world, viewProjection;
varying vec3 vP, vN; varying vec2 vU;
void main(){ vec4 p=world*vec4(position,1.); vP=p.xyz; vN=mat3(world)*normal; vU=uv; gl_Position=viewProjection*p; }`;
const LABEL_FRAGMENT = `varying vec3 vP, vN; varying vec2 vU; uniform sampler2D uTex; ${LIGHT}
void main(){
  vec3 V=vP-uEye; float dist=length(V); V/=dist; vec3 n=normalize(vN); if(dot(n,V)>0.) n=-n;
  vec4 t=texture2D(uTex,vU); if(t.a<.5) discard;
  vec3 body=pow(t.rgb,vec3(2.2));
  vec3 c=lit(body,n,1.,shadowAt(vP,n))+body*lamps(vP,n);
  gl_FragColor=vec4(airy(c,V,dist),1.);
}`;

const rnd = (() => { let s = 987654321; return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648); })();

// an array of [a, b, c, d] as one flat Float32Array
const flat = (list, n) => { const out = new Float32Array(list.length * n); list.forEach((v, i) => out.set(v, i * n)); return out; };

export function createKit(stage) {
  const B = globalThis.BABYLON, { scene } = stage, all = [];
  const now = { sun: [-.70, .40, .46], col: [2.35, 1.62, .88], dusk: 0, wet: 0, lamps: new Float32Array(40), lampC: new Float32Array(30) };
  const say = m => {
    m.setVector3('uOSun', new B.Vector3(...now.sun).normalize());
    m.setVector3('uOCol', new B.Vector3(...now.col));
    m.setFloat('uDusk', now.dusk);
    m.setFloat('uWet', now.wet);
    m.setArray4('uOLamp', now.lamps);
    m.setArray3('uOLampC', now.lampC);
  };
  const own = m => { all.push(m); say(m); return m; };
  const make = (name, vertex, fragment, { uniforms = [], ...more } = {}) => own(material(stage, name, vertex, fragment, { ...more, uniforms: [...MINE, ...uniforms] }));

  const set = make('out matt', SET_VERTEX, SET_FRAGMENT, { attributes: ['position', 'normal', 'uv', 'color'] });

  // cast: into the one shadow map, which is drawn once: only for what stands still
  function paint(mesh, cast = true) {
    mesh.material = set;
    mesh.isPickable = false;
    if (cast) stage.cast(mesh);
    return mesh;
  }

  // one shader for all the bodies, so Babylon compiles it once: each material names every uniform and says its own
  const bodies = (name, ghostly = 0) => {
    const m = own(skinned(stage, name, BODY_VERTEX, BODY_FRAGMENT, { uniforms: [...MINE, 'uPattern', 'uMaker', 'uGhost'] }));
    m.setFloat('uGhost', ghostly);
    return m;
  };
  // the robot: its own material, for what the makers left on it is only on the robot
  let robotMat = null;
  function robot() {
    if (robotMat) return robotMat;
    robotMat = bodies('out robot');
    wear(worn);
    return robotMat;
  }
  const PATTERNS = { legs: { socks: 1, strays: 2 }, arms: { wardens: 3, socks: 4 }, heart: { strays: 5, wardens: 6 } };
  const MAKER = { wardens: [.62, .78, 1], strays: [.62, 1, .10], socks: [1, .42, .72] };
  const PARTS = ['', 'legs', 'arms', 'heart', 'voice', 'switch'];
  let worn = {};
  function wear(made = {}) {
    worn = made;
    const pattern = PARTS.map(p => PATTERNS[p]?.[made[p]] ?? 0), maker = PARTS.map(p => (MAKER[made[p]] ? [...MAKER[made[p]], 1] : [0, 0, 0, 0]));
    for (const m of [robotMat, ghostMat]) {
      if (!m) continue;
      m.setFloats('uPattern', pattern);
      m.setArray4('uMaker', flat(maker, 4));
    }
  }
  // your copy, a bit see-through: the same paint as yours
  let ghostMat = null;
  function ghost() {
    if (ghostMat) return ghostMat;
    ghostMat = bodies('out ghost', 1);
    wear(worn);
    return ghostMat;
  }
  let peopleMat = null;
  function people() {
    if (peopleMat) return peopleMat;
    peopleMat = bodies('out people');
    peopleMat.setFloats('uPattern', [0, 0, 0, 0, 0, 0]);
    peopleMat.setArray4('uMaker', new Float32Array(24));
    return peopleMat;
  }

  function sky() {
    const dome = B.MeshBuilder.CreateSphere('out sky', { diameter: 3000, segments: 24, sideOrientation: B.Mesh.BACKSIDE }, scene);
    dome.material = make('out dome', SKY_VERTEX, SKY_FRAGMENT);
    dome.isPickable = false;
    dome.alwaysSelectAsActiveMesh = true;
    return dome;
  }

  function quads(name, count, extra, indicesOf = i => [i, i + 1, i + 2, i, i + 2, i + 3]) {
    const mesh = new B.Mesh(name, scene), indices = [];
    for (let i = 0; i < count; i++) indices.push(...indicesOf(i * 4));
    const data = new B.VertexData();
    data.positions = new Float32Array(count * 12);
    data.indices = indices;
    data.applyToMesh(mesh, true);
    for (const [kind, size] of extra) mesh.setVerticesData(kind, new Float32Array(count * 4 * size), true, size);
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    return mesh;
  }

  function rain(drops = 1600) {
    const mesh = quads('out rain', drops, [['aDrop', 4], ['uv', 2]]);
    const pos = new Float32Array(drops * 12), drop = new Float32Array(drops * 16), uv = new Float32Array(drops * 8);
    for (let i = 0; i < drops; i++) {
      const at = [rnd() * 44, rnd() * 9, rnd() * 44, rnd()];
      [[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(([s, t], k) => {
        pos.set([s, t, 0], i * 12 + k * 3);
        drop.set(at, i * 16 + k * 4);
        uv.set([s, t], i * 8 + k * 2);
      });
    }
    mesh.updateVerticesData('position', pos);
    mesh.updateVerticesData('aDrop', drop);
    mesh.updateVerticesData('uv', uv);
    mesh.material = make('out rain', RAIN_VERTEX, RAIN_FRAGMENT, { attributes: ['position', 'aDrop', 'uv'], blend: B.Constants.ALPHA_ADD });
    mesh.alphaIndex = 30;
    return mesh;
  }

  // confetti: kit.confetti().burst([x, y, z], time)
  function confetti(count = 500) {
    const mesh = quads('out confetti', count, [['aFrom', 4], ['aGo', 4], ['color', 4]]);
    const pos = new Float32Array(count * 12), from = new Float32Array(count * 16), go = new Float32Array(count * 16), col = new Float32Array(count * 16);
    const colours = [[1, .18, .26], [1, .62, .05], [1, .86, .2], [.18, .5, 1], [.42, .9, .35], [1, .45, .72], [.95, .95, .9]];
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2, up = 2.2 + rnd() * 3.4, out = .4 + rnd() * 2.6, c = colours[i % colours.length];
      const f = [Math.cos(a) * rnd() * .8, 1.9 + rnd() * .6, Math.sin(a) * rnd() * .8, rnd() * .25], g = [Math.cos(a) * out, up, Math.sin(a) * out, rnd()];
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([s, t], k) => {
        pos.set([s, t, 0], i * 12 + k * 3);
        from.set(f, i * 16 + k * 4);
        go.set(g, i * 16 + k * 4);
        col.set([...c, 1], i * 16 + k * 4);
      });
    }
    mesh.updateVerticesData('position', pos);
    mesh.updateVerticesData('aFrom', from);
    mesh.updateVerticesData('aGo', go);
    mesh.updateVerticesData('color', col);
    const m = make('out confetti', CONFETTI_VERTEX, CONFETTI_FRAGMENT, { attributes: ['position', 'aFrom', 'aGo', 'color'], uniforms: ['uBorn', 'uAt'], blend: B.Constants.ALPHA_COMBINE });
    m.setFloat('uBorn', -100);
    m.setVector3('uAt', new B.Vector3(0, 0, 0));
    mesh.material = m;
    mesh.alphaIndex = 20;
    mesh.hasVertexAlpha = true;
    return { mesh, burst(at, time) { m.setVector3('uAt', new B.Vector3(...at)); m.setFloat('uBorn', time); } };
  }

  // long soft shades: kit.shadows().put(i, x, y, z, radius, height, dim) and flush()
  function shadows(most = 72) {
    const mesh = quads('out shades', most, [['uv', 2], ['aCast', 3]]);
    const pos = new Float32Array(most * 12), q = new Float32Array(most * 8), cast = new Float32Array(most * 12);
    mesh.material = make('out shade', CAST_VERTEX, CAST_FRAGMENT, { attributes: ['position', 'uv', 'aCast'], blend: B.Constants.ALPHA_COMBINE });
    mesh.alphaIndex = 2;
    let used = 0;
    return {
      mesh,
      begin() { used = 0; },
      put(x, y, z, r, height, dim = 1) {
        if (used >= most) return;
        const i = used++, sun = now.sun, flatLen = Math.hypot(sun[0], sun[2]) || 1, dx = -sun[0] / flatLen, dz = -sun[2] / flatLen;
        const len = Math.min(5.5, Math.max(r, height / Math.max(.2, sun[1] / flatLen)));
        const sx = -dz, sz = dx;
        [[-r * 1.2, -r * 1.2], [r * 1.2, -r * 1.2], [r * 1.2, len], [-r * 1.2, len]].forEach(([a, b], k) => {
          pos.set([x + sx * a + dx * b, y + .018 + i * .00002, z + sz * a + dz * b], i * 12 + k * 3);
          q.set([a, b], i * 8 + k * 2);
          cast.set([r, len, dim], i * 12 + k * 3);
        });
      },
      flush() {
        for (let i = used * 12; i < most * 12; i++) pos[i] = 0;
        mesh.updateVerticesData('position', pos);
        mesh.updateVerticesData('uv', q);
        mesh.updateVerticesData('aCast', cast);
      },
    };
  }

  // the guests: one mesh for each of the six outlines, cut from npc_guests, drawn as many times as there are of it; and
  // two of the things (1..10 and 11..24: one drawing is then half as long), drawn once for each guest who holds one (the
  // shader folds the others away)
  function crowd(box, things, most = 44) {
    const mat = make('out crowd', CROWD_VERTEX, CROWD_FRAGMENT, { attributes: ['position', 'normal', 'uv', 'uv2', 'color', 'gShirt', 'gTrou', 'gHair', 'gPose'] });
    // the mesh of a file in the world's metres, or only the triangles of one guest (100 x guest + code, in uv.y = 1-v),
    // ready for so many copies
    function cut(from, name, only, count) {
      const source = from.meshes.find(m => m.getTotalVertices() > 0);
      source.computeWorldMatrix(true);
      const at = source.getWorldMatrix(), P = source.getVerticesData('position'), N = source.getVerticesData('normal');
      const U = source.getVerticesData('uv'), U2 = source.getVerticesData('uv2'), C = source.getVerticesData('color'), I = source.getIndices();
      const stride = C.length / (P.length / 3), v = new B.Vector3();
      const map = new Map(), positions = [], normals = [], uvs = [], uvs2 = [], colors = [], indices = [];
      const guestOf = i => Math.floor((Math.floor(1.5 - U[i * 2 + 1]) + .5) / 100);
      for (let t = 0; t < I.length; t += 3) {
        if (only && !only(guestOf(I[t]))) continue;
        for (let k = 0; k < 3; k++) {
          const i = I[t + k];
          let j = map.get(i);
          if (j === undefined) {
            map.set(i, (j = map.size));
            B.Vector3.TransformCoordinatesFromFloatsToRef(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], at, v);
            positions.push(v.x, v.y, v.z);
            B.Vector3.TransformNormalFromFloatsToRef(N[i * 3], N[i * 3 + 1], N[i * 3 + 2], at, v);
            normals.push(v.x, v.y, v.z);
            uvs.push(U[i * 2], U[i * 2 + 1]);
            uvs2.push(U2[i * 2], U2[i * 2 + 1]);
            colors.push(C[i * stride], C[i * stride + 1], C[i * stride + 2], 1);
          }
          indices.push(j);
        }
      }
      const mesh = new B.Mesh(name, scene);
      Object.assign(new B.VertexData(), { positions, normals, uvs, uvs2, colors, indices }).applyToMesh(mesh);
      mesh.material = mat;
      mesh.isPickable = false;
      mesh.alwaysSelectAsActiveMesh = true;
      const data = { matrix: new Float32Array(count * 16), gShirt: new Float32Array(count * 4), gTrou: new Float32Array(count * 4), gHair: new Float32Array(count * 4), gPose: new Float32Array(count * 4) };
      mesh.thinInstanceSetBuffer('matrix', data.matrix, 16, false);
      for (const key of ['gShirt', 'gTrou', 'gHair', 'gPose']) mesh.thinInstanceSetBuffer(key, data[key], 4, false);
      // one of no size stands in until a guest comes: so the shader for many is made behind the loading picture, and not
      // when the first one jumps out of the bushes
      mesh.thinInstanceCount = 1;
      mesh.isVisible = false;
      return { mesh, data, most: count, count: 0, height: Math.max(...positions.filter((_, i) => i % 3 === 1)) };
    }
    const outlines = [1, 2, 3, 4, 5, 6].map(g => cut(box, `out guests ${g}`, n => n === g, most));
    const hands = things ? [cut(things, 'out guests things', n => n <= 10, 12), cut(things, 'out guests things 2', n => n > 10, 24)] : [];
    const all = [...outlines, ...hands];
    const m = new B.Matrix(), q = new B.Quaternion(), s = new B.Vector3(), t = new B.Vector3();
    const add = (o, shirt, trousers, hair, pose) => {
      if (o.count >= o.most) return;
      const i = o.count++;
      m.copyToArray(o.data.matrix, i * 16);
      o.data.gShirt.set(shirt, i * 4);
      o.data.gTrou.set(trousers, i * 4);
      o.data.gHair.set(hair, i * 4);
      o.data.gPose.set(pose, i * 4);
    };
    return {
      outlines, hands,
      begin() { for (const o of all) o.count = 0; },
      // one guest, this frame: outline 1..6, where it stands, its clothes and what it does; held: its thing, 1..24
      put(outline, { x, y, z, yaw, size = 1, tilt = 0, shirt, trousers, hair, phase = 0, arms = 0, walk = 0, mouth = 43, hat = 0, held = 0 }) {
        B.Quaternion.RotationYawPitchRollToRef(yaw + Math.PI, tilt, 0, q); // the bodies face +z
        s.setAll(size);
        t.set(x, y, z);
        B.Matrix.ComposeToRef(s, q, t, m);
        add(outlines[outline - 1], [...shirt, phase], [...trousers, 0], [...hair, 1], [arms, walk, mouth, hat]);
        if (held && hands.length) add(hands[held > 10 ? 1 : 0], [...shirt, phase], [...trousers, held], [...hair, 1], [arms, walk, mouth, 0]); // it moves with the body
      },
      flush() {
        for (const o of all) {
          if (!o.count) o.data.matrix.fill(0, 0, 16);
          o.mesh.thinInstanceCount = o.count || 1;
          o.mesh.isVisible = o.count > 0;
          o.mesh.thinInstanceBufferUpdated('matrix');
          for (const key of ['gShirt', 'gTrou', 'gHair', 'gPose']) o.mesh.thinInstanceBufferUpdated(key);
        }
      },
    };
  }

  // a painted sign or a paper: what is on the canvas, lit like the rest. It shows where the canvas is not clear
  function label(texture, name) {
    const m = make('out label', LABEL_VERTEX, LABEL_FRAGMENT, { attributes: ['position', 'normal', 'uv'], samplers: ['uTex'] });
    m.name = name;
    m.setTexture('uTex', texture);
    return m;
  }

  return {
    paint, robot, ghost, wear, people, sky, rain, confetti, shadows, crowd, label,
    air({ sun = now.sun, col = now.col, dusk = now.dusk, wet = now.wet }) {
      Object.assign(now, { sun: [...sun], col: [...col], dusk, wet });
      for (const m of all) say(m);
    },
    lamps(list) {
      now.lamps.fill(0);
      list.slice(0, 10).forEach(([x, y, z, k, c], i) => {
        now.lamps.set([x, y, z, k], i * 4);
        now.lampC.set(c, i * 3);
      });
      for (const m of all) { m.setArray4('uOLamp', now.lamps); m.setArray3('uOLampC', now.lampC); }
    },
    get now() { return now; },
  };
}
