// The sea: dark, moving, no lines, no gold. A road of light on it always leads to you from the Window.
import * as THREE from 'three';
import { mat, v3, VS } from './light.js';
import { BOAT, JETTY } from '../world/places.js';

// is the wisp over something that has a ring of its own (the deck, the boat)? Then none on the water under it.
const over = (x, hw, z, hd) => `step(abs(uPlayer.x-${x.toFixed(2)}),${hw.toFixed(2)})*step(abs(uPlayer.z-(${z.toFixed(2)})),${hd.toFixed(2)})`;

export function createSea(scene) {
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), mat(VS, `varying vec3 vP;
    float coast(vec2 p){ float a=atan(p.y-24.,p.x); return 168.+34.*sin(a)+10.*sin(3.*a+1.)+6.*sin(5.*a+2.)-length(p-vec2(0.,24.)); }
    void main(){ vec3 V=vP-cameraPosition; float dist=length(V); V/=dist; vec2 p=vP.xz; float t=uTime, fade=exp(-dist/260.);
      float waves=1.-smoothstep(90.,250.,dist); // gone by 250 m, or the far sea turns stripy
      vec2 g=vec2(0.), k;
      k=vec2(.05,.16); g+=k*1.1*cos(dot(k,p)+t*1.); k=vec2(-.11,.21); g+=k*.55*cos(dot(k,p)+t*1.35); k=vec2(.43,.35); g+=k*.16*cos(dot(k,p)-t*1.9)*fade; k=vec2(-.8,1.1); g+=k*.05*cos(dot(k,p)+t*2.7)*fade;
      g*=waves;
      // far away: slow uneven patches instead of waves, faded out before they can turn into stripes
      float swell=sin(p.x*.021+p.y*.063+sin(p.x*.013)*3.)*sin(p.y*.029-p.x*.011+t*.05), calm=1.-smoothstep(.6,1.8,fwidth(p.y*.063));
      vec3 n=normalize(vec3(-g.x,1.,-g.y)*vec3(mix(.06,1.,fade),1.,mix(.06,1.,fade))); vec3 R=reflect(V,n); R.y=abs(R.y);
      float f=.05+.95*pow(clamp(1.-max(dot(-V,n),0.),0.,1.),4.);
      // with the waves gone, far water would mirror the horizon and vanish into the sky: it stays darker instead
      vec3 c=mix(${v3('#0A1C46')},sky(R),f*mix(.8,.26,smoothstep(70.,280.,dist))*(1.+.35*swell*calm*(1.-waves)));
      vec2 wd=normalize(vec2(0.,-1300.)-cameraPosition.xz), rd=normalize(R.xz); float az=acos(clamp(dot(wd,rd),-1.,1.));
      float q=az/.07, road=exp(-q*q)*smoothstep(.32,.0,R.y);
      float glitter=smoothstep(.35,.9,.5+.5*sin(dot(p,vec2(.9,1.7))+t*2.+sin(p.x*.6)*2.)*sin(p.y*.8-t*1.3))*fade*waves;
      c+=${v3('#FFD9A0')}*road*(.7+2.4*glitter+.5*(1.-fade))*(1.-uGloom);
      float s=coast(p), foam=0.; for(int i=0;i<3;i++){ float u=fract(t*.09+float(i)/3.); float e=(s-(2.-14.*(1.-u))+sin(p.x*.13+p.y*.09)*.8)/.3; foam+=exp(-e*e)*smoothstep(0.,.3,u)*(1.-smoothstep(.85,1.,u)); }
      c+=${v3('#BFF4FF')}*(foam*.9+exp(-abs(s-1.)*1.2)*.35);
      // your ring on the water: below you in a leap, and wider round the floating wisp, whose glass would hide it
      float dry=max(${over(JETTY.x, JETTY.w / 2, JETTY.from - (JETTY.planks - 1) / 2, JETTY.planks / 2)},${over(BOAT.x, BOAT.a, BOAT.z, BOAT.b)}*step(.5,uPlayer.y));
      c+=GOLD*mark(p,mix(.95,.42,smoothstep(-.9,-.3,uPlayer.y)))*(1.-dry)*1.3;
      gl_FragColor=vec4(haze(c,V,dist*.42),1.); }`));
  sea.matrixAutoUpdate = false;
  scene.add(sea);
  return sea;
}
