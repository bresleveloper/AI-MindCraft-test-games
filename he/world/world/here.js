// The ground of this page. boot.js lays it down (globalThis.__ground) before main.js is loaded; a test imports
// './at-home.js' or './at-isle.js' first. move/, the shared view/, game/ and audio.js take the ground only from here,
// never from world/land.js or isle/land.js. The names are the contract of architecture.md section 5.
const ground = globalThis.__ground;
if (!ground) throw new Error('world/here.js: no ground yet. Import world/at-home.js (or at-isle.js) before this');

export const {
  heightAt, shown, coast, slopeAt, floorAt, ceilingAt, pushOut, clear, blocked, crowded, inside, addSolids, openUp, way,
  START, SPOTS, ARRIVE, TOUCH, LOOK,
} = ground;
