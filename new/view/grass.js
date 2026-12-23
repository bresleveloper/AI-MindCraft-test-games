// Fibre grass, lifted from the look test: 26,000 blades in loose patches. They part round you, lie down under you,
// and turn gold where a ring passes. On your trail they take its colour (uInk: gold until you absorb something).
import * as THREE from 'three';
import { heightAt } from '../world/land.js';
import { mat, v3 } from './light.js';

const BLADES = 26000;

export function createGrass(scene) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.02, 0, 0, 0.02, 0, 0, 0, 1, 0], 3));
  const o = new Float32Array(BLADES * 4);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < BLADES;) { // the patches of the look test, clear of the two plots
    const x = -70 + rnd() * 130, z = -40 + rnd() * 92;
    const d = Math.sin(x * 0.07 + 1) * Math.cos(z * 0.09) + Math.sin(x * 0.03 - z * 0.05);
    if (d < 0.25 || Math.hypot(x - 50, z + 6) < 27 || Math.hypot(x + 72, z + 50) < 20) continue;
    o.set([x, heightAt(x, z) - 0.03, z, 0.55 + rnd() * 0.75], k * 4);
    k++;
  }
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4));
  g.instanceCount = BLADES;

  const mesh = new THREE.Mesh(g, mat(`attribute vec4 aO; varying vec3 vP; varying float vT,vH; uniform float uTime; uniform vec3 uPlayer; void main(){ vT=position.y; vH=fract(aO.x*7.3+aO.z*3.1); vec3 p=vec3(0.,position.y*aO.w,0.); vec3 toCam=normalize(cameraPosition-aO.xyz); vec3 side=normalize(vec3(toCam.z,0.,-toCam.x));
    p+=side*position.x*(1.+distance(cameraPosition,aO.xyz)*.03); float w=sin(uTime*1.3+aO.x*.16+aO.z*.21)*.22+sin(uTime*2.9+aO.x*.5)*.07; vec2 away=aO.xz-uPlayer.xz; float d=length(away), here=step(abs(uPlayer.y-aO.y),2.5);
    vec2 push=away/max(d,.1)*smoothstep(2.6,.3,d)*.9*here; p.xz+=(vec2(w,w*.4)+push)*vT*vT*aO.w; p.y*=1.-.35*smoothstep(2.2,.3,d)*here;
    vP=aO.xyz+p; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
  `varying vec3 vP; varying float vT,vH; void main(){ vec3 V=vP-cameraPosition; float dist=length(V); V/=dist; vec3 tip=mix(${v3('#5FE3D0')},${v3('#CFFFF2')},vH); float t=trailAt(vP.xz), rg=clamp(rings(vP.xz),0.,1.); tip=mix(tip,${v3('#FFC76B')}+(uInk-GOLD)*smoothstep(0.,.3,t),max(t,rg));
    vec3 c=mix(${v3('#1B7288')},tip*(1.3+t*.9+rg),pow(clamp(vT,0.,1.),2.6)); gl_FragColor=vec4(haze(c,V,dist),1.); }`, {}, { side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  scene.add(mesh);
  // the last step down for a slow machine: every other blade's worth
  return { half(on) { g.instanceCount = on ? BLADES / 2 : BLADES; } };
}
