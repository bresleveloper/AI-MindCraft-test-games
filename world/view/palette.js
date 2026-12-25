// Every colour, once, also for the css (design/art/art-direction.md, section 3). CORE's file. '#hex' as written there.
//   import { PALETTE } from './view/palette.js';   css: var(--c-<name>), once cssColours() has run (main.js)
export const PALETTE = {
  ground: '#2373A2', unseen: '#070F28',
  sky: '#070B26', skyMid: '#122659', skyLow: '#24508A',
  you: '#FFB84D', heart: '#0B0722', mint: '#8FF5E1', pale: '#EAF6FF',
  // the factions: skin or first colour, second, joints, line
  warden: '#EEF2FF', wardenShade: '#C3CEEE', wardenLine: '#1E6FFF', wardenJoint: '#27305C',
  stray: '#32165E', strayPiece: '#5A3A9C', strayJoint: '#1B0D38', strayLine: '#B8F53C',
  sock: '#FFB4E1', sockStripe: '#F0459F', sockCuff: '#FFF6FB', sockSmile: '#5C1C48',
  silver: '#E0E5F2', silverShade: '#A2A9B7', robotJoint: '#656C80',
  // the world outside
  plaster: '#F3E3C6', grass: '#7F9258', road: '#9A9187', roof: '#B8694C', shutters: '#5F93B4',
  haze: '#5986B5',
};

export function cssColours(root = document.documentElement) {
  for (const [name, hex] of Object.entries(PALETTE)) root.style.setProperty(`--c-${name.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`, hex);
}
