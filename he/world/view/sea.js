// The sea (docs/plan-babylon-digital.md, 2.3): soft waves, the sky and the Window in them, the Window's road of gold that
// always leads to you, three height lines of light that come ashore, and clear shallows over the sand. It reaches 5 km
// and melts into the sky, so that no bright line stands at the horizon.
//   createSea(stage)
import { f, material, v3 } from './shade.js';
import { LOOK } from '../world/here.js';

const { x: WX, z: WZ } = LOOK.window, SIDE = WZ < 0 ? -1 : 1, [MX, MZ] = LOOK.shore.middle; // where the Window lies, and the land's middle

const VERTEX = `precision highp float; attribute vec3 position; uniform mat4 viewProjection; varying vec3 vP;
void main(){ vP=vec3(position.x,0.,position.z); gl_Position=viewProjection*vec4(vP,1.); }`;

const FRAGMENT = `
varying vec3 vP;
// metres inland from the water line, as the land of this world has it
${LOOK.shore.glsl}
vec2 slopeOf(vec2 p, float k, vec2 go, float s){ // a train of soft waves: noise, and its slope by differences
  vec2 q=p*k+go*uTime; float e=.35, a=vn(q); return vec2(vn(q+vec2(e,0.))-a,vn(q+vec2(0.,e))-a)*s; }
void main(){
  vec3 V=vP-uEye; float dist=length(V); V/=dist; float s=-coast(vP.xz), depth=max(s-2.,0.); // metres out from the water line
  float lod=1./(1.+dist*.004), far=smoothstep(60.,700.,dist);
  vec2 g=slopeOf(vP.xz*vec2(1.,1.7),.055,vec2(.05,.16),.34)+slopeOf(vP.xz*vec2(1.,1.6)+31.,.19,vec2(-.10,.30),.26)
    +slopeOf(vP.xz*vec2(1.,1.4)-7.,.62,vec2(.22,.5),.20)*lod+slopeOf(vP.xz,1.9,vec2(-.4,.7),.10)*lod*lod;
  vec3 n=normalize(vec3(-g.x,1.,-g.y));
  float F=.03+.97*pow(1.-max(dot(-V,n),0.),5.); F=mix(F,min(F,.50),.85);
  vec3 R=reflect(V,n); R.y=abs(R.y);
  vec3 deep=mix(${v3('#0E4A78')},${v3('#0A1C46')},smoothstep(4.,60.,s)), shore=${v3('#2FB7C4')};
  vec3 c=mix(deep,shore*.55,exp(-depth/5.)); float sh=shadowAt(vP,vec3(0.,1.,0.)); c*=.45+.55*sh*uSunCol.g*.35+.25;
  c=mix(c,skyAt(R),F);
  c+=windowIn(vP,R,vec2(.045+.05*far,.10+.06*far))*(.10+F)*1.15;
  // the road of light: it lies on the line from your eye to the foot of the Window, wherever you stand, and is as wide on
  // the screen far off as near (a little wider close by). Half as wide again at dawn
  float off=max(1.-dot(normalize(vec2(${f(WX)}-uEye.x,${f(WZ)}-uEye.z)),normalize(V.xz+vec2(0.,${SIDE < 0 ? '-1e-5' : '1e-5'}))),0.);
  float wide=(.058+3.5/max(dist,30.))*(1.+.5*uOpen), road=exp(-2.*off/(wide*wide))*step(0.,vP.z*${f(SIDE)});
  float glit=vn(vP.xz*vec2(.13,.62)*mix(1.,.25,far)+vec2(0.,uTime*.5))*vn(vP.xz*vec2(.05,.24)*mix(1.,.3,far)-vec2(uTime*.1,0.));
  c+=${v3('#FFC878')}*road*(.42+3.4*smoothstep(.20,.52,glit))*(1.-uGloom);
  vec3 H=normalize(uSunAt-V); c+=uSunCol*pow(max(dot(n,H),0.),260.)*.5*sh;
  // three height lines come in to the shore: light on the water
  float line=0.; for(int i=0;i<3;i++){ float t=fract(uTime*.05+float(i)/3.), at=(1.-t)*15.+1.2*vn(vP.xz*.09+float(i)*9.)-1.5, d=abs(s-at), w=max(fwidth(s),.01);
    line+=(1.-smoothstep(.10,.10+1.4*w,d))*smoothstep(0.,.25,t)*(1.-smoothstep(.86,1.,t))+.25*exp(-d/.8)*smoothstep(0.,.3,t); }
  c+=${v3('#BFF4FF')}*line*.42;
  c+=GOLD*(rings(vP.xz)*.10+pool(vP,9.)*.05); // your light and your rings lie on the water too
  float alpha=mix(.35,1.,smoothstep(0.,5.5,depth+max(F-.1,0.)*4.));
  // what shows through is the floor where your line of sight meets it (it falls 1 m in 3.8 from the water line), and
  // view/land.js draws none below 2.5 m: the water has closed before that, or you would look through it at the sky
  float under=(.42+.263*max(s,0.))*-V.y/max(-V.y-.263*dot(V.xz,normalize(vP.xz-vec2(${f(MX)},${f(MZ)}))),.08);
  alpha=max(alpha,smoothstep(1.1,2.2,under));
  c=mix(min(c,vec3(3.)),skyAt(vec3(V.x,.004,V.z)),smoothstep(1200.,4200.,dist));
  gl_FragColor=vec4(haze(c,V,dist),alpha);
}`;

export function createSea(stage) {
  const B = globalThis.BABYLON, S = 5000;
  const mesh = B.MeshBuilder.CreateGround('sea', { width: S * 2, height: S * 2, subdivisions: 1 }, stage.scene);
  mesh.alwaysSelectAsActiveMesh = true;
  mesh.isPickable = false;
  mesh.material = material(stage, 'sea', VERTEX, FRAGMENT, { blend: B.Constants.ALPHA_COMBINE });
  mesh.alphaIndex = 1;
  return {};
}
