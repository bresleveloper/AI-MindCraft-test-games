// The land of the big island on the card: streamed chunks cut by a worker, one far mesh, and their glass. The ground keeps
// its teal, lightness 43 to 52, at every hour (art direction, 3); land you have not been to is black glass with dashed
// lines; the ledge of the Sill wears your long shadow; before the first ping all is black. The gangs' turf lines lie on
// it (turf.js). LAND's file, from the prototype.
//   createBigLand(stage, { near, mid, midCell, midStep, grass, onChunk }) → { update(x, z), ready(), nearReady(), count(),
//     handle(e),                        // a `ping` event of the feet (move/verbs.js): a ring runs out
//     dark(lit), ping(x, z, colour, sight),    // all black but the ledge (and what stands within lit m of you), until the
//                                         // next ping; a ring from (x, z)
//     reveal(x, z, r), knownAt(x, z), seen(), see(saved) }     // where you have been (isle/land.js, createKnown)
// Each near chunk handed to onChunk carries `known`, the texture of where you have been (the grass grows there).
import { f, lin, material, v3 } from '../../view/shade.js';
import { CHUNK, createKnown, HALF, heightAt, PLACE_IDS, SEEN_N, sm } from '../land.js';
import { LEDGE, PADS, STAIR, TINT, WAYS } from '../map.js';
import { TURF_GLSL, TURF_UNIFORMS, turfCells, turfSay } from './turf.js';

const TINTS = PLACE_IDS.map(id => TINT[id]);

const offset = (w, n, i) => (n === 1 ? 0 : (i / (n - 1) - .5) * 2 * (w - .42));
const strands = WAYS.map(({ w, to }) => to.map((id, i) => [...lin(TINTS[PLACE_IDS.indexOf(id)]), offset(w, to.length, i)]));
const SPAN = HALF * CHUNK, PAD_CELL = 8, PAD_N = SPAN * 2 / PAD_CELL, MOST = 6; // strands a way
const WALK = 40, NEAR_PING = 70, FAR_PING = 140, FAR_SIGHT = 1400; // m of colour round you, and of a ping
// the brightness (linear) that a flat, lit patch of ground is held in, and how firmly. With grain, steps, shadow and the
// picture's own shading it comes out in 43 to 52 L* at every hour (art direction, 3; measured at five hours)
const EVEN = { lo: .21, hi: .226, hold: .9 };

// what both glasses share. GROUND and UNSEEN are what comes out of the tone curve as #2373A2 (46) and #070F28 (5)
const COMMON = `
varying vec3 vP, vN; uniform sampler2D uKnown; uniform vec4 uRing; uniform float uIsleDay, uIsleDark;
const vec3 GROUND=vec3(.061,.214,.378), UNSEEN=vec3(.022,.026,.048), HAZE=${v3('#5986B5')};
// the slab of the Sill: 1 on it, and how far inside its edge (negative) or outside
float ledgeOut(vec2 p){ vec2 q=abs(p-vec2(0.,${f((LEDGE.z0 + LEDGE.z1) / 2)}))-vec2(${f(LEDGE.x - LEDGE.r)},${f((LEDGE.z1 - LEDGE.z0) / 2 - LEDGE.r)}); return length(max(q,0.))+min(max(q.x,q.y),0.)-${f(LEDGE.r)}; }
float ledgeAt(vec3 p){ return step(ledgeOut(p.xz),0.)*step(${f(LEDGE.y - .7)},p.y); }
// where you have been: x, how far the colour is back; y, how far the lines have closed (.2 s later)
vec2 knownAt(vec2 p){ float s=texture(uKnown,p/${f(SPAN * 2)}+.5).r; s=sat(s+(vn(p*.19)-.5)*1.4*s*(1.-s)); return vec2(smoothstep(0.,.5,s),smoothstep(.55,.95,s)); }
// how light the ground stands: hardly more than its own colour, a shade off the sun and in shadow, so that it stays 43 to 52
float lightness(vec3 n, float sh){ return clamp(1.+.3*(max(dot(n,uSunAt),0.)*sh-.45)-.1*(1.-min(sh,1.)),.92,1.15); }
// the Window's warm lamp round the Sill at night, and the Door's pale fan before the stair as the day comes
vec3 lamps(vec3 c, vec3 p){
  vec3 o=p-vec3(0.,40.,612.);
  c*=mix(vec3(1.),vec3(1.14,1.02,.9),exp(-dot(o,o)/44100.)*(1.-.6*uIsleDay));
  float south=max(p.z+560.,0.), wide=85.+south*.42;
  float fan=(1.-smoothstep(wide*.72,wide*1.15,abs(p.x)))*exp(-south/(150.+420.*uIsleDay))*step(-566.,p.z)*smoothstep(0.,.25,uIsleDay);
  return c+vec3(.026,.023,.018)*fan;
}
// what the ground mirrors of the sky and the Window: a quarter of the whole, or the evening bleaches it (art direction, 3).
// rgb: what comes on; a: how much of its own colour gives way
vec4 mirrored(vec3 p, vec3 V, vec3 n, float base){
  vec3 R=reflect(V,n); R.y=abs(R.y); float F=base+.78*pow(clamp(1.-dot(-V,n),0.,1.),5.);
  return vec4(skyAt(R)*F*.145+windowIn(p,R,vec2(.03,.12))*F*.24,F*.145);
}
vec3 mirror(vec3 c, vec4 m){ return c*(1.-m.a)+m.rgb; }
// the ground keeps its lightness at every hour and from every side: what brings a flat, lit patch, with this mirror and
// these lamps, into the middle of 43 to 52 L*. All else (grain, steps, shadows, pools) stays in proportion to it
float keep(vec3 p, vec4 m){ float y=dot(mirror(lamps(GROUND,p),m),vec3(.2126,.7152,.0722)); return mix(y,clamp(y,${f(EVEN.lo)},${f(EVEN.hi)}),${f(EVEN.hold)})/max(y,.01); }
// height lines at exact heights: hc the height here, hpx how much of it a pixel spans, wide half a line in px
float level(float hc, float by, float hpx, float wide){ return 1.-smoothstep(wide-.5,wide+.5,abs(fract(hc/by+.5)-.5)*by/max(hpx,1e-5)); }
// a line where you have not been: dashed along its run, the dashes of each line starting somewhere else
float dashed(float run, float id, float dist){ return step(.34,fract(run/(2.*exp2(floor(log2(max(dist,60.)/60.))))+h21(vec2(id,7.31))*7.)); }
// the two rails of the longest stairs in the world: without them they look like one more hill
float rails(vec3 p){ return (1.-smoothstep(.3,.301+fwidth(p.x),abs(abs(p.x)-${f(STAIR.x - 1.8)})))*step(${f(STAIR.z1)},p.z)*step(p.z,${f(STAIR.z0)}); }
// lines gain light with distance: they lose width
float gain(float dist){ return 1.+.5*smoothstep(0.,40.,dist); }
// the air of the big island: 1 - exp(-(d/1500)^1.3), towards the sky mixed with blue (a quarter at night, .6 in the
// evening). Land not seen takes half of it: it stays black glass
vec3 air(vec3 c, vec3 V, float dist, float seen){
  float k=(1.-exp(-pow(max(dist,0.)/1500.,1.3)))*(.5+.5*seen);
  return mix(c,mix(skyAt(normalize(vec3(V.x,max(V.y,0.)+.015,V.z))),HAZE,.25+.35*uIsleDay),k)*(1.-.45*uHush);
}
// before the first ping all is black but the ledge; its ring lifts the dark as it runs, gold-white at its front
vec3 night(vec3 c, vec2 p, float ledge){
  float d=distance(p,uRing.xy);
  c*=1.-uIsleDark*(1.-ledge)*smoothstep(uRing.z-8.,uRing.z+8.,d);
  if(uRing.w>0.){ float a=(d-uRing.z)/(7.+uRing.z*.012); c+=mix(GOLD,vec3(1.),.35)*(exp(-a*a)*1.2+.18*exp(min(a,0.)*1.2)*step(a,0.))*uRing.w; } // min: exp of a far a is infinite, and the bloom makes black boxes of it
  return c;
}
${TURF_GLSL}
`;

const VERTEX = `precision highp float; attribute vec3 position, normal; attribute vec4 a; attribute vec2 l; uniform mat4 viewProjection; varying vec3 vP, vN, vL; varying vec3 vA;
    void main(){ vP=position; vN=normal; vA=a.xyz; vL=vec3(l,a.w); gl_Position=viewProjection*vec4(position,1.); }`;

// midStep: how thick the sheets of the chunks farther off are (cut.js adds 64 to their way number)
function fragment(midStep) {
  const PADLOOK = `float ring=(1.-smoothstep(.03,.03+1.2*w,abs(d-r)))+.5*(1.-smoothstep(.015,.015+1.2*w,abs(d-r+.38)))+.35*(1.-smoothstep(.1,.1+w,abs(d-r+.19)))*step(.55,fract(a*r*.9549));
    ring+=.30*(1.-smoothstep(.012,.012+1.2*w,abs(d-r*.55)))+.22*(1.-smoothstep(.0,.035/max(d,.3)+.5*fw,abs(fract(a*3.8197+.5)-.5)*.2618))*step(r*.62,d)*step(d,r-.5);
    float in_=1.-smoothstep(r-w,r+w,d); way=way*(1.-in_*.5)+lc*ring*.8*min(1.,.1/w); inlay=max(inlay,in_);`;
  return `
${COMMON}
varying vec3 vL, vA; uniform highp sampler2D uWayTab, uPadTab; uniform sampler2D uPadMap;
float board(vec2 p, out float hole){
  vec2 c=floor(p), q=fract(p)-.5; float r=h21(c), r2=h21(c+17.3); if(r<.5) q.x=-q.x;
  float d=min(abs(q.x+q.y-.5),abs(q.x+q.y+.5))*.7071; hole=9.;
  if(r2<.34){ d=min(abs(q.x),abs(q.y)); if(r2<.2){ float l=length(q); hole=abs(l-.17); d=l<.17?9.:d; } }
  return d;
}
void main(){
  vec3 V=vP-uEye; float dist=length(V); V/=dist; vec3 n=normalize(vN);
  float coarse=step(63.5,vL.z), thick=mix(.6,${f(midStep)},coarse);
  float hk=sat(vP.y/40.), slope=max(vA.y,.02)*thick/.6, sh=shadowAt(vP,n), ledge=ledgeAt(vP);
  vec2 known=max(knownAt(vP.xz),vec2(ledge));
  vec3 lc=mix(MINT,PALE,hk), light=poolsAt(vP.xz), c;
  float mine=pool(vP,11.), rg=sat(rings(vP.xz)), t=trailAt(vP.xz)*smoothstep(.78,.96,n.y); // no ink on risers: it made orange wedges on the stairs
  vec3 ink=mix(GOLD,uInk,smoothstep(0.,.3,t));
  int id=int(vL.z-64.*coarse+.5)-1; vec3 way=vec3(0.); float inlay=0.;
  float pxx=max(fwidth(vP.x)+fwidth(vP.z),.002);
  ivec4 near=ivec4(texelFetch(uPadMap,ivec2(clamp((vP.xz+${f(SPAN)})/${f(PAD_CELL)},0.,${f(PAD_N - 1)})),0)*255.+.5);
  if(id>=0){
    vec4 lane=texelFetch(uWayTab,ivec2(0,id),0);
    float u=vL.x, v=vL.y, px=max(length(vec2(dFdx(u),dFdy(u))),.001), hw=lane.z;
    inlay=1.-smoothstep(hw-.5*px,hw+.5*px,abs(u));
    float rim=1.-smoothstep(.02,.02+1.2*px,abs(abs(u)-hw));
    for(int i=0;i<3;i++){ if(near[i]==0) break; vec4 p=texelFetch(uPadTab,ivec2(near[i]-1,0),0); rim*=step(p.z,distance(vP.xz,p.xy)); }
    way+=lc*rim*.22*min(1.,.1/px);
    int s0=1, s1=s0+int(lane.y+.5);
    for(int i=s0;i<s1;i++){ vec4 s=texelFetch(uWayTab,ivec2(i,id),0); float d=abs(u-s.w), run=fract(v/17.-uTime*.32+h21(vec2(float(i),3.7)));
      float beat=pow(run,14.)*(1.-smoothstep(.985,1.,run)), line=(1.-smoothstep(.02,.02+1.2*px,d))*min(1.,.34/px), glow=exp(-d*d/.028);
      way+=s.rgb*(line*(.95+3.4*beat)+glow*(.20+beat)); }
  }
  for(int i=0;i<3;i++){ if(near[i]==0) break; vec3 p=texelFetch(uPadTab,ivec2(near[i]-1,0),0).xyz; float d=distance(vP.xz,p.xy), r=p.z; if(d<r+.6){ float w=pxx*.7, a=atan(vP.z-p.y,vP.x-p.x+1e-5), fw=pxx/max(d,.3); ${PADLOOK} } }
  // the height of the land here, on the sheets and between them, and which way the lines run
  float hc=(floor(vP.y/thick)+vA.x)*thick, hpx=fwidth(hc);
  vec2 gx=vec2(dFdx(vP.x),dFdy(vP.x)), gz=vec2(dFdx(vP.z),dFdy(vP.z)), gh=vec2(dFdx(hc),dFdy(hc));
  float run=abs(gh.x*gz.y-gh.y*gz.x)>abs(gx.x*gh.y-gx.y*gh.x)?vP.z:vP.x;
  if(vA.z<.5){
    float w=fwidth(vA.x), lod=1.-smoothstep(.18,.6,w), steep=smoothstep(.012,.03,slope);
    float dl=max(vA.x,0.)*thick/slope, df=max(1.-vA.x,0.)*thick/slope, px=max(fwidth(dl),.002);
    float grain=vn(vP.xz*1.7)*.6+vn(vP.xz*7.3)*.4;
    vec3 nn=normalize(n+vec3(vn(vP.xz*.9)-.5,0.,vn(vP.xz*.9+9.)-.5)*mix(.022,.006,inlay)*(1.-smoothstep(20.,90.,dist)));
    float tr=0.;
    if(uLevel<1.5){
      vec2 q=vP.xz+V.xz/max(-V.y,.3)*.25; float hole, d1=board(q/1.9,hole)*1.9, near_=id<0?0.:1.-smoothstep(2.5,8.5,abs(vL.x)), wq=max(fwidth(q.x)+fwidth(q.y),.004);
      tr=((1.-smoothstep(.02,.02+wq,d1))+(1.-smoothstep(.03,.03+wq,hole*1.9)))*near_*(1.-smoothstep(.05,.3,wq))*(1.-inlay)*(1.-ledge);
    }
    vec3 body=GROUND*mix(.97,1.04,hk)*(.94+.12*grain)*lightness(n,sh);
    body=mix(body,body*vec3(1.06,1.,.93),uIsleDay*min(sh,1.));
    body*=mix(vec3(1.),vec3(.84,.91,.95),inlay); // ways and pads are a tint, not a hole: rule 4 holds on them too
    body*=1.-(.12*exp(-df/.22)+.08*exp(-df/1.0))*lod*steep;
    vec3 cc=lamps(body+GROUND*light*1.2+light*.05,vP)+lc*tr*.10*(.5+sh);
    vec4 m=mirrored(vP,V,nn,mix(.045,.06,inlay));
    cc=mirror(cc,m)*keep(vP,m);
    vec3 H=normalize(uSunAt-V); cc+=uSunCol*pow(max(dot(nn,H),0.),28.)*.03*sh;
    cc=turfOver(cc,vP,gx,gz,dist,(1.-inlay)*(1.-ledge));
    // the lines: every .6 m near you, 3 m farther off, 15 m on the horizon; where you have not been, dashed
    float one=1.-smoothstep(.07,.16,hpx), most=(1.-one)*smoothstep(.45,.9,hpx), three=1.-one-most, thin=1.-smoothstep(.25,.6,w);
    float e=max(.035,px*1.2), edge=(1.-smoothstep(e-.5*px,e+.5*px,dl))*thin;
    float solid=edge*one+level(hc,3.,hpx,.75)*three+level(hc,15.,hpx,.75)*most;
    float f_=max(.07,px*2.5), broken=(1.-smoothstep(f_-.5*px,f_+.5*px,dl))*thin*one+level(hc,3.,hpx,1.25)*three+level(hc,15.,hpx,1.25)*most;
    broken*=dashed(run,floor(hc/.6+.5),dist);
    float into=exp(-dl/.75)*(1.-smoothstep(.12,.5,w))*one;
    float lines=mix(broken*.62,solid*.85,known.y)*steep*gain(dist);
    c=mix(UNSEEN*(.8+.4*max(dot(n,uSunAt),0.)),cc,known.x)+lc*(lines+into*.08*steep*known.x);
    lines=lines*1.5+into*.4*known.x;
    c=mix(c,c*.6+uInk*(.2+lines*steep),t);
    c+=GOLD*rg*(.22+1.6*lines*steep);
    if(uLevel<1.5){
      float per=1.3; vec2 cp=vP.xz*per, ci=floor(cp); float r1=h21(ci), r2=fract(r1*91.7); vec2 q2=fract(cp)-vec2(.2+.6*r1,.2+.6*r2);
      float gs=(.026+dist*.001), tw=pow(fract(r2*7.+dot(V.xz,vec2(3.1,2.3))+uTime*.05),3.);
      c+=mix(lc,ink,sat(t+rg+mine*2.))*(1.+3.*rg)*(1.-smoothstep(gs*.5,gs,length(q2)))*step(fract(r1*57.),1.)*(1.-smoothstep(18.,46.,dist))*(.2+1.2*tw)*(1.-inlay)*known.x*(1.-ledge);
    }
    if(ledge>.5){ // the slab of the Sill: squares of 8 m, a lit rim, the Window near, and your shadow, 17 m long
      vec2 g=abs(fract(vP.xz/8.)-.5)*8.; float w2=fwidth(vP.x)+fwidth(vP.z), cut=(1.-smoothstep(.03,.03+w2,min(4.-g.x,4.-g.y)))*(1.-smoothstep(.3,.8,w2));
      float sd=ledgeOut(vP.xz), pr=max(fwidth(sd),.002), rim=1.-smoothstep(.1,.1+pr,abs(sd+.5));
      vec3 o=vP-vec3(0.,30.,612.);
      c+=GROUND*exp(-dot(o,o)/9025.)*.08+lc*(cut*.12+rim*.45);
      vec2 s=vec2(vP.x-uMe.x,uMe.z-vP.z); s.x-=s.y*.34;
      float k=sat(s.y/17.), wd=mix(.72,1.7,k), shade=(1.-smoothstep(wd*(1.-.75*k)-.05,wd*(1.+.75*k)+.05,abs(s.x)))*smoothstep(-.4,.4,s.y)*(1.-smoothstep(.45,1.,k));
      c*=1.-.6*shade*(1.-.6*uIsleDay);
    }
    c+=way*mix(.2,1.,known.x);
    c=mix(c,c*vec3(1.05,.9,.66)+GOLD*.07,mine)+GOLD*mine*min(lines,1.)*.8;
  } else {
    float v=sat(vA.x), w=fwidth(vA.x), far_=smoothstep(.05,.5,w);
    float closed=mix(dashed(run,floor(vP.y/thick+.5),dist)*.7,1.,known.y);
    vec3 deep=mix(GROUND*.5,GROUND*1.1+lc*.04,v*v)*(.88+.24*max(dot(n,uSunAt),0.)*min(sh,1.));
    vec3 cc=deep+GROUND*light*.8+light*.02+lc*(.04+.08*v*v+.25*pow(v,8.)+.1*exp(-v/.07));
    cc=mirror(cc,mirrored(vP,V,n,.05));
    if(vA.z<1.5) cc=mix(cc,lc*1.1+uSunCol*max(dot(n,uSunAt),0.)*sh*.1,.75*closed);
    cc=lamps(mix(cc,lc*.55+deep*.45,far_*.5*closed),vP);
    vec3 uu=UNSEEN*.7+(vA.z<1.5?lc*.55*closed:vec3(0.));
    c=mix(uu,cc,known.x);
    c+=way*.8*mix(.2,1.,known.x)+uInk*t*.2+GOLD*rg*.3;
    c=mix(c,c*vec3(1.05,.9,.66)+GOLD*.08,mine);
  }
  c+=lc*rails(vP)*mix(dashed(vP.z,1.,dist)*.5,.8,known.y);
  gl_FragColor=vec4(night(air(c,V,dist,known.x),vP.xz,ledge),1.);
}`;
}

// far off: one mesh over the whole island, smooth, its height lines drawn by the shader; nothing where a chunk stands
const FAR_VERTEX = `precision highp float; attribute vec3 position, normal; uniform mat4 viewProjection; varying vec3 vP, vN; void main(){ vP=position; vN=normal; gl_Position=viewProjection*vec4(position,1.); }`;
const FAR = `
${COMMON}
uniform sampler2D uHave;
void main(){
  if(texelFetch(uHave,ivec2(clamp((vP.xz+${f(SPAN)})/${f(CHUNK)},0.,${f(HALF * 2 - 1)})),0).r>.5) discard;
  vec3 V=vP-uEye; float dist=length(V); V/=dist; vec3 n=normalize(vN); float hk=sat(vP.y/40.), slope=length(n.xz)/max(n.y,.1);
  vec3 lc=mix(MINT,PALE,hk), light=poolsAt(vP.xz);
  float ledge=ledgeAt(vP+vec3(0.,.3,0.)), sh=panes(vP);
  vec2 known=max(knownAt(vP.xz),vec2(ledge));
  float hc=vP.y+.3, hpx=fwidth(hc), most=smoothstep(.45,.9,hpx), steep=smoothstep(.02,.06,slope);
  vec2 gx=vec2(dFdx(vP.x),dFdy(vP.x)), gz=vec2(dFdx(vP.z),dFdy(vP.z)), gh=vec2(dFdx(hc),dFdy(hc));
  float run=abs(gh.x*gz.y-gh.y*gz.x)>abs(gx.x*gh.y-gx.y*gh.x)?vP.z:vP.x;
  vec3 cc=GROUND*mix(.97,1.04,hk)*(.94+.12*vn(vP.xz*.2))*lightness(n,sh);
  vec4 m=mirrored(vP,V,n,.045);
  cc=turfOver(mirror(lamps(cc+GROUND*light*1.2+light*.05,vP),m)*keep(vP,m),vP,gx,gz,dist,1.-ledge);
  float solid=mix(level(hc,3.,hpx,.75),level(hc,15.,hpx,.75),most);
  float broken=mix(level(hc,3.,hpx,1.25),level(hc,15.,hpx,1.25),most)*dashed(run,floor(hc/.6+.5),dist);
  vec3 c=mix(UNSEEN*(.8+.4*max(dot(n,uSunAt),0.)),cc,known.x);
  c+=lc*(mix(broken*.62,solid*.85,known.y)*steep*gain(dist)+rails(vP)*mix(dashed(vP.z,1.,dist)*.5,.8,known.y));
  gl_FragColor=vec4(night(air(c,V,dist,known.x),vP.xz,ledge),1.);
}`;

function raw(scene, data, w, h, { kind = 'byte4', smooth = false } = {}) {
  const B = globalThis.BABYLON, float = kind === 'float4', one = kind === 'byte1';
  const t = new B.RawTexture(data, w, h, one ? B.Engine.TEXTUREFORMAT_R : B.Constants.TEXTUREFORMAT_RGBA, scene, false, false, smooth ? B.Texture.BILINEAR_SAMPLINGMODE : B.Texture.NEAREST_SAMPLINGMODE, float ? B.Constants.TEXTURETYPE_FLOAT : B.Constants.TEXTURETYPE_UNSIGNED_BYTE);
  t.wrapU = t.wrapV = B.Texture.CLAMP_ADDRESSMODE;
  return t;
}

export function createBigLand(stage, { near = 1, mid = 3, midCell = 2, onChunk = () => {}, grass = true, midStep = 1.2 } = {}) {
  const B = globalThis.BABYLON, { scene, engine } = stage;
  const own = ['uRing', 'uIsleDay', 'uIsleDark', ...TURF_UNIFORMS];
  const glass = material(stage, 'bigland', VERTEX, fragment(midStep), { attributes: ['position', 'normal', 'a', 'l'], uniforms: own, samplers: ['uWayTab', 'uPadTab', 'uPadMap', 'uKnown', 'uTurf'] });
  const known = createKnown(), knownMap = raw(scene, known.data, SEEN_N, SEEN_N, { kind: 'byte1', smooth: true });
  glass.setTexture('uKnown', knownMap);
  const turfMap = raw(scene, turfCells(), SEEN_N, SEEN_N, { kind: 'byte1' }); // which ground lies in which 8 m cell
  glass.setTexture('uTurf', turfMap);
  {
    const ways = new Float32Array((MOST + 1) * WAYS.length * 4);
    WAYS.forEach(({ w }, i) => { ways.set([0, strands[i].length, w, 0], i * (MOST + 1) * 4); strands[i].forEach((s, n) => ways.set(s, (i * (MOST + 1) + 1 + n) * 4)); });
    const pads = new Float32Array(PADS.length * 4), map = new Uint8Array(PAD_N * PAD_N * 4);
    PADS.forEach((p, i) => {
      pads.set(p, i * 4);
      for (let cz = 0; cz < PAD_N; cz++) for (let cx = 0; cx < PAD_N; cx++) {
        const x0 = cx * PAD_CELL - SPAN, z0 = cz * PAD_CELL - SPAN, d = Math.hypot(Math.max(x0 - p[0], p[0] - x0 - PAD_CELL, 0), Math.max(z0 - p[1], p[1] - z0 - PAD_CELL, 0));
        if (d < p[2] + .7) for (let k = 0; k < 4; k++) if (!map[(cz * PAD_N + cx) * 4 + k]) { map[(cz * PAD_N + cx) * 4 + k] = i + 1; break; }
      }
    });
    glass.setTexture('uWayTab', raw(scene, ways, MOST + 1, WAYS.length, { kind: 'float4' }));
    glass.setTexture('uPadTab', raw(scene, pads, PADS.length, 1, { kind: 'float4' }));
    glass.setTexture('uPadMap', raw(scene, map, PAD_N, PAD_N));
  }

  // the near land's shader takes the card the longest of all, seconds on Windows. No chunk is here yet, so a piece of
  // nothing with the same vertex data asks for it now, and it is compiled beside everything that is built after. It stays,
  // switched off: put away, it would take the compiled shader with it
  {
    const none = new B.Mesh('shader of the near land', scene);
    for (const [kind, size] of [['position', 3], ['normal', 3], ['a', 4], ['l', 2]]) none.setVerticesData(kind, new Float32Array(3 * size), false, size);
    none.setIndices([0, 1, 2]);
    Object.assign(none, { material: glass, isPickable: false });
    none.setEnabled(false);
  }

  // ---- the far mesh ----
  const FC = 8, fn = SPAN * 2 / FC + 1, FP = new Float32Array(fn * fn * 3), FN = new Float32Array(fn * fn * 3), FI = [];
  for (let j = 0; j < fn; j++) for (let i = 0; i < fn; i++) {
    const x = i * FC - SPAN, z = j * FC - SPAN, k = (j * fn + i) * 3, h = heightAt(x, z), gx = (heightAt(x + 3, z) - heightAt(x - 3, z)) / 6, gz = (heightAt(x, z + 3) - heightAt(x, z - 3)) / 6, l = Math.hypot(gx, 1, gz);
    FP.set([x, h - .3, z], k); FN.set([-gx / l, 1 / l, -gz / l], k);
  }
  for (let j = 0; j < fn - 1; j++) for (let i = 0; i < fn - 1; i++) { const k = j * fn + i; if (Math.max(FP[k * 3 + 1], FP[k * 3 + 4], FP[(k + fn) * 3 + 1], FP[(k + fn) * 3 + 4]) < -2.5) continue; FI.push(k, k + fn, k + fn + 1, k, k + fn + 1, k + 1); }
  const farMesh = new B.Mesh('far', scene), fd = new B.VertexData(); Object.assign(fd, { positions: FP, normals: FN, indices: new Uint32Array(FI) }); fd.applyToMesh(farMesh);
  const haveData = new Uint8Array(HALF * 2 * HALF * 2), haveMap = raw(scene, haveData, HALF * 2, HALF * 2, { kind: 'byte1' });
  farMesh.material = material(stage, 'far', FAR_VERTEX, FAR, { attributes: ['position', 'normal'], uniforms: own, samplers: ['uHave', 'uKnown', 'uTurf'] });
  farMesh.material.setTexture('uHave', haveMap); farMesh.material.setTexture('uKnown', knownMap); farMesh.material.setTexture('uTurf', turfMap);
  farMesh.freezeWorldMatrix(); farMesh.isPickable = false; farMesh.alwaysSelectAsActiveMesh = true;

  // ---- where you have been, the dark before the first ping, and the ring of a ping ----
  const ringAt = new B.Vector4(0, 0, 0, 0); // x, z, radius, brightness of its front
  let ring = null, isleDark = 0, around = 0, day = null, walked = [1e9, 1e9], clock = 0;
  let held = false, here = [0, 0]; // THE BLACKOUT: a ping shows round you while its ring runs, and the dark stays
  const say = () => { for (const m of [glass, farMesh.material]) { m.setVector4('uRing', ringAt); m.setFloat('uIsleDay', day ?? 0); m.setFloat('uIsleDark', isleDark); turfSay(m); } };
  say();
  function runRing(dt) {
    if (!ring) { ringAt.w = 0; return; }
    ring.t += dt * (ring.rate ?? 1);
    // out slowly, then very fast when it has far to go (art direction, 8); a near ping at a steady 70 m/s
    const R = Math.min(ring.sight, ring.sight > 200 ? 8.7 * (Math.exp(ring.t) - 1) : 70 * ring.t);
    known.reveal(ring.x, ring.z, Math.min(R, ring.colour));
    ringAt.set(ring.x, ring.z, held ? Math.max(around, R) : R, (ring.dark ? 1 : .3) * (1 - sm(.7, 1, R / ring.sight)));
    if (ring.dark || held) stage.now.ping = [ring.x, ring.z, Math.max(around, R)]; // what is not land
    if (ring.dark) stage.now.dark = 1 - sm(150, 900, R);
    if (R >= ring.sight) { if (ring.dark) { isleDark = 0; stage.now.dark = 0; } ring = null; }
  }
  function ping(x, z, colour = NEAR_PING, sight = colour) {
    if (ring?.dark) { known.reveal(x, z, colour); return; } // the first ring is on its way: nothing goes dark again
    const dark = isleDark > 0 && !held;
    ring = { x, z, t: 0, colour, sight: dark ? Math.max(sight, FAR_SIGHT) : held ? Math.min(sight, FAR_PING) : sight, dark };
  }
  // what is not land goes black beyond `lit` m of you, so that who and what is on the ledge stays in sight. keep: it
  // stays so, whatever rings (the effects then send no first ping of their own: stage.now.held)
  function dark(lit = 120, keep = false) { ring = null; isleDark = 1; around = lit; held = keep; stage.now.dark = 1; stage.now.held = keep; }
  // a kept dark ends: the light comes back from your feet outwards, in about 2 s, for the line on screen says it is back
  function lit() { if (held) { held = stage.now.held = false; ring = null; ping(...here); ring.rate = 2.5; } }

  // ---- the chunks ----
  const worker = new Worker(new URL('../worker.js', import.meta.url), { type: 'module' });
  const have = new Map(), asked = new Map(), done = []; // have: key → { cell, mesh, blades }
  const report = { built: 0, workerMs: [], uploadMs: [], waits: [], bytes: 0, chunks: 0, triangles: 0 };
  let busy = 0, at = [1e9, 1e9], dirty = false, recast = false, lastCast = 0;
  worker.onmessage = ({ data }) => { if (data.hello) return; busy--; done.push(data); report.workerMs.push(data.ms); ask(); };
  const want = new Map();
  function plan(px, pz) {
    const cx = Math.floor(px / CHUNK), cz = Math.floor(pz / CHUNK);
    if (cx === at[0] && cz === at[1]) return;
    at = [cx, cz];
    want.clear();
    for (let j = -mid; j <= mid; j++) for (let i = -mid; i <= mid; i++) {
      const x = cx + i, z = cz + j; if (x < -HALF || z < -HALF || x >= HALF || z >= HALF) continue;
      const far = Math.max(Math.abs(i), Math.abs(j));
      want.set(`${x},${z}`, { x, z, cell: far <= near ? 1 : midCell, far: Math.hypot((x + .5) * CHUNK - px, (z + .5) * CHUNK - pz), when: performance.now() });
    }
    for (const [key, one] of have) { // drop one chunk later than it was loaded
      const [x, z] = key.split(',').map(Number), far = Math.max(Math.abs(x - cx), Math.abs(z - cz));
      if (far > mid + 1) { drop(one); have.delete(key); haveData[(z + HALF) * HALF * 2 + x + HALF] = 0; dirty = true; }
      else if (one.cell === 1 && far === near + 1) want.delete(key); // keep the fine one a chunk longer
    }
    ask();
  }
  function ask(most = 2) { // two jobs in the worker's hands at most, so that the order can still change
    while (busy < most) {
      let best = null;
      for (const [key, w] of want) { if (have.get(key)?.cell === w.cell || have.get(key)?.empty || asked.get(key) === w.cell) continue; const rank = (w.cell === 1 ? 0 : 1e4) + w.far; if (!best || rank < best.rank) best = { key, w, rank }; }
      if (!best) return;
      asked.set(best.key, best.w.cell); busy++;
      worker.postMessage({ key: best.key, cx: best.w.x, cz: best.w.z, cell: best.w.cell, grass: grass && best.w.cell === 1, step: best.w.cell === 1 ? .6 : midStep });
    }
  }
  function drop(one) { one.mesh?.dispose(); onChunk('drop', one); }
  const buffer = (data, kind, size, type, normalized) => new B.VertexBuffer(engine, data, kind, false, false, size === 3 && type === B.VertexBuffer.BYTE ? 4 : size, false, 0, size, type, normalized);
  function upload({ key, cell, made, blades }) {
    asked.delete(key);
    const [x, z] = key.split(',').map(Number), w = want.get(key), old = have.get(key);
    if (!w && !old) return false; // you have left again
    if (!made) { have.set(key, { cell, empty: true }); return false; }
    const t = performance.now(), mesh = new B.Mesh(`land ${key}`, scene);
    mesh.setVerticesBuffer(buffer(made.positions, 'position', 3, B.VertexBuffer.FLOAT, false));
    mesh.setVerticesBuffer(buffer(made.normals, 'normal', 3, B.VertexBuffer.BYTE, true));
    mesh.setVerticesBuffer(buffer(made.a, 'a', 4, B.VertexBuffer.HALF_FLOAT, false));
    mesh.setVerticesBuffer(buffer(made.l, 'l', 2, B.VertexBuffer.FLOAT, false));
    mesh.setIndices(made.indices, made.positions.length / 3);
    mesh.freezeWorldMatrix(); mesh.isPickable = false; mesh.material = glass;
    const one = { cell, mesh, blades, x, z, known: knownMap, triangles: made.indices.length / 3, bytes: Object.values(made).reduce((s, a) => s + a.byteLength, 0) };
    if (old) drop(old);
    have.set(key, one); haveData[(z + HALF) * HALF * 2 + x + HALF] = 255; dirty = true;
    if (cell === 1) { stage.castNow(mesh); recast = true; } // the near land throws shadows
    onChunk('new', one);
    report.uploadMs.push(performance.now() - t); report.built++; if (w) report.waits.push(performance.now() - w.when);
    return true;
  }
  return {
    glass, farMesh, have, report, knownMap,
    // behind the loading picture: the near chunks of where you start are asked for at once, all of them, so that the
    // worker cuts them while the rest is built. update() puts them up, one a frame, as ever
    prefetch(x, z) { plan(x, z); ask([...want.values()].filter(w => w.cell === 1).length); },
    ready: () => [...want].every(([k, w]) => have.get(k)?.cell === w.cell || have.get(k)?.empty),
    nearReady: () => [...want].every(([k, w]) => w.cell !== 1 || have.get(k)?.cell === 1 || have.get(k)?.empty),
    update(x, z) {
      const t = performance.now(), dt = clock ? Math.min(.05, (t - clock) / 1000) : 1 / 60;
      clock = t;
      here = [x, z];
      plan(x, z);
      while (done.length && !upload(done.shift())); // one a frame
      if (dirty) { haveMap.update(haveData); dirty = false; }
      if (recast && t - lastCast > 250) { stage.again(); recast = false; lastCast = t; }
      // where you have been fills with colour as you come
      if (Math.hypot(x - walked[0], z - walked[1]) > 2) { known.reveal(x, z, WALK); walked = [x, z]; }
      // in the dark the land keeps 12 m of ground round you (in a kept one, `lit` m); the rest goes black but the ledge
      if (isleDark && !ring) { ringAt.set(x, z, held ? around : 12, 0); stage.now.ping = [x, z, around]; }
      runRing(dt);
      if (known.step(dt)) knownMap.update(known.data);
      // the day comes a quarter in 4 s, when a slat goes up (art direction, 3)
      const to = stage.now.day ?? 0;
      day = day === null ? to : day + Math.max(-dt / 16, Math.min(dt / 16, to - day));
      say();
    },
    // a ping of the feet: round you, and from high up as far as you can see
    handle(e) { if (e.type === 'ping') ping(e.x, e.z, e.far ? FAR_PING : NEAR_PING, e.far ? FAR_SIGHT : NEAR_PING); },
    ping, dark, lit,
    reveal: (x, z, r) => known.reveal(x, z, r),
    knownAt: (x, z) => known.at(x, z),
    seen: () => known.save(),
    see(saved) { known.load(saved); knownMap.update(known.data); },
    count: () => { let tri = 0, bytes = 0, n = 0; for (const one of have.values()) if (one.mesh) { tri += one.triangles; bytes += one.bytes + (one.blades?.byteLength ?? 0); n++; } return { chunks: n, triangles: tri, MB: bytes / 1e6, waiting: done.length + busy }; },
  };
}
