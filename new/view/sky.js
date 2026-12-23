// The sky, and the Window: 300 m of real daylight far over the sea.
import * as THREE from 'three';
import { mat, v3, VS } from './light.js';

export function createSky(scene) {
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2500, 32, 20), mat(
    'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }',
    'varying vec3 vP; void main(){ gl_FragColor=vec4(sky(normalize(vP)),1.); }',
    {}, { side: THREE.BackSide, depthWrite: false }));
  dome.renderOrder = -2;
  dome.frustumCulled = false;
  scene.add(dome);

  // two panes wide, three high; after the finale the lower sash slides up and stays, with pure light under it
  const uSash = { value: 0 };
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(104, 300), mat(VS, `varying vec2 vUv; uniform float uSash; void main(){ vec2 p=vUv; float up=uSash*.28;
    float side=step(.5-.045,abs(p.x-.5)), frame=side+step(.5-.016,abs(p.y-.5));
    float bar=step(abs(p.x-.5),.03)*step(up,p.y)+step(abs(p.y-.34-up),.011)+step(abs(p.y-.67),.011)+step(abs(p.y-up),.013)*step(.002,uSash)+frame;
    float open=step(.016,p.y)*step(p.y,up-.013)*(1.-side);
    vec3 c=mix(${v3('#FFEFD2')},${v3('#D6ECFF')},smoothstep(.1,1.,p.y))*1.45; if(open>.5) c=${v3('#FFF6E4')}*2.6; else if(bar>.5) c=${v3('#C98F6A')}*.55; gl_FragColor=vec4(mix(c,vec3(.02,.02,.05),uGloom*.9),1.); }`, { uSash }));
  pane.position.set(0, 148, -1300);
  scene.add(pane);
  return { sash: v => { uSash.value = v; } };
}
