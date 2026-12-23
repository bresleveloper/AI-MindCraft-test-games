// The ground: stacked glass with a lit edge every .6 m of height.
import * as THREE from 'three';
import { heightAt } from '../world/land.js';
import { mat, U, v3, VS } from './light.js';

const SIZE = 480, CELLS = 320, Z0 = 24;

// the lines are drawn from this, not from the mesh, so they never kink at a triangle
function heightTexture() {
  const n = 1024, data = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) data[j * n + i] = heightAt(((i + 0.5) / n) * SIZE - SIZE / 2, ((j + 0.5) / n) * SIZE - SIZE / 2 + Z0);
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RedFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

// a 1.5 m grid, without the cells that lie wholly under the sea
function geometry() {
  const n = CELLS + 1, cell = SIZE / CELLS, hs = new Float32Array(n * n);
  const xAt = i => i * cell - SIZE / 2, zAt = j => j * cell - SIZE / 2 + Z0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) hs[j * n + i] = heightAt(xAt(i), zAt(j));
  const vertex = new Int32Array(n * n).fill(-1), pos = [], normal = [], index = [];
  const use = (i, j) => {
    const k = j * n + i;
    if (vertex[k] < 0) {
      const x = xAt(i), z = zAt(j);
      const nx = heightAt(x - 0.6, z) - heightAt(x + 0.6, z), nz = heightAt(x, z - 0.6) - heightAt(x, z + 0.6), l = Math.hypot(nx, 1.2, nz);
      vertex[k] = pos.length / 3;
      pos.push(x, hs[k], z);
      normal.push(nx / l, 1.2 / l, nz / l);
    }
    return vertex[k];
  };
  for (let j = 0; j < CELLS; j++) {
    for (let i = 0; i < CELLS; i++) {
      const k = j * n + i;
      if (Math.max(hs[k], hs[k + 1], hs[k + n], hs[k + n + 1]) < -0.6) continue;
      const a = use(i, j), b = use(i + 1, j), c = use(i, j + 1), d = use(i + 1, j + 1);
      index.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

export function createLand(scene) {
  U.uHeight.value = heightTexture();
  const material = mat(VS, `varying vec3 vP,vN; void main(){
    vec3 V=vP-cameraPosition; float dist=length(V); V/=dist; vec3 n=normalize(vN); float slope=length(n.xz)/max(n.y,.05), dark=darkAt(vP.xz), hk=clamp(vP.y/17.,0.,1.);
    vec3 base=mix(${v3('#0F4C62')},${v3('#4C93BE')},hk); float lit=dot(n,SUN)*.5+.5; base*=mix(.32,1.7,smoothstep(.25,.95,lit));
    float h=texture2D(uHeight,(vP.xz-vec2(0.,24.))/480.+.5).r; vec2 s=strata(h,slope,.6)*smoothstep(.012,.03,slope); vec3 lc=mix(MINT,LILAC,hk); lc=mix(lc,${v3('#7A3CFF')},dark); base=mix(base,${v3('#0B0A1A')},dark*.93);
    float fr=fract(h/.6), lod=1.-smoothstep(.15,.45,fwidth(h/.6)); base*=1.-.42*exp(-(1.-fr)*.6/max(slope,.03)/.7)*lod*step(.02,slope);
    vec3 c=base+lc*(s.x*.8+s.y*.2)*mix(1.,.35,dark);
    float rg=rings(vP.xz), mine=pool(vP,mix(9.,24.,dark));
    // glints: without them you cannot see your own speed on the flat
    vec2 cp=vP.xz*1.3, ci=floor(cp); float r1=fract(sin(dot(ci,vec2(12.9898,78.233)))*43758.5453), r2=fract(r1*91.7); vec2 q2=fract(cp)-vec2(.2+.6*r1,.2+.6*r2); float gs=.028+dist*.0011;
    float t=trailAt(vP.xz); // on your path everything is in your colour; a ring or your pool of light elsewhere stays gold
    c+=mix(lc,mix(GOLD,uInk,smoothstep(0.,.3,t)),clamp(t+rg+mine*dark,0.,1.))*(1.+3.*rg+2.*mine*dark)*(1.-smoothstep(gs*.5,gs,length(q2)))*(1.-smoothstep(18.,46.,dist))*(.25+1.1*pow(fract(r2*7.+dot(V.xz,vec2(3.1,2.3))+uTime*.05),3.));
    c=mix(c,c*.6+uInk*(mix(.2,.05,dark)+1.5*s.x+.4*s.y),t);
    c+=GOLD*rg*(mix(.22,.07,dark)+1.6*s.x);
    c=mix(c,c*vec3(1.06,.93,.7)+GOLD*.12,mine*(1.-dark)); // warm, not white: the sheets and their edges stay
    c+=GOLD*mine*(.1*dark+.55*s.x);
    c+=sky(reflect(V,n))*pow(clamp(1.-max(dot(-V,n),0.),0.,1.),4.)*.45*(1.-dark)*(1.-.6*mine);
    c+=GOLD*under(vP)*1.5;
    gl_FragColor=vec4(haze(c,V,dist),1.); }`);
  const ground = new THREE.Mesh(geometry(), material);
  ground.matrixAutoUpdate = false;
  scene.add(ground);
  return ground;
}
