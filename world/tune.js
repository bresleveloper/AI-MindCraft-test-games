// Every number that shapes the feel. The sliders at ?tune=1 edit this object while you walk.
export const TUNE = {
  // running
  run: 8.5,          // m/s
  sprint: 10.5,      // after `sprintAfter` seconds without a stop
  sprintAfter: 2,
  maxSpeed: 14.5,
  downBoost: 1.1,    // x (1 + downBoost x slope) downhill
  upDrag: 0.55,      // x (1 - upDrag x slope) uphill
  accel: 48,         // m/s2 speeding up
  brake: 26,         // m/s2 stopping
  airSteer: 22,      // m/s2 steering in the air
  turnDamp: 14,      // how fast the body turns
  // jumping
  jumpSpeed: 11.4,
  gravity: 27.2,
  fallGravity: 1.35, // x gravity while falling
  cutGravity: 2.2,   // x gravity while rising if Space is let go
  slopeJump: 0.6,    // share of your upward speed added to the jump
  maxFall: 18,
  coyote: 0.12,      // jump still works this long after an edge
  buffer: 0.15,      // an early press counts this long
  stepUp: 0.45,
  // sea
  wadeDepth: 0.35,
  wadeSpeed: 3.8,
  pushFrom: 0.6,     // water depth where the swell starts pushing
  pushFull: 1.2,
  pushSpeed: 6,
  maxDepth: 1.1,     // you float
  // the new verbs (move/verbs.js)
  dashDist: 14,      // m
  dashStrays: 17,    // m: the strays' legs
  dashDrift: 9,      // degrees they drift to the left
  dashTime: 0.2,     // s
  dashCool: 0.45,    // s before the next one
  dashExit: 4,       // m/s after it if no key is held
  firstDash: 0.05,   // s the first one ever holds back
  socksJump: 1.1,    // x jumpSpeed with the socks' legs
  verbWish: 0.2,     // s a press a moment too early still counts (a ping: twice that)
  pingCool: 3,
  callCool: 1.5,     // s between two calls (CALL, with a voice)
  callFar: 40,       // m: every head this near turns
  pingNear: 25,      // m
  pingFar: 1600,     // m, from high up
  pingLook: 90,      // m: high up is where the land this far off is
  pingDrop: 10,      // m: this much lower, in three of eight directions
  // classic (C) mode
  classicTurn: 180,  // degrees a second
  classicBack: 4.5,
  // HOVER (with a heart: hold Space as you fall)
  hoverFall: 2.4,    // m/s you come down at
  hoverEase: 9,      // how fast a fall slows to that
  hoverOver: 1.9,    // m: however high you are, what stands taller than this over its ground stops you
  // camera
  camDist: 16, camMin: 8, camMax: 28,
  camCard: 11,       // m: while a card is about something low
  camPast: 20,       // degrees: and the view looks this far to the right of it
  camUp: 2.4,        // aim point above the feet
  camPitch: 18,      // degrees down
  camPitchMin: 2, camPitchMax: 55,
  camSide: 12,       // damping sideways
  camVert: 7,        // damping up and down
  camAir: 4,         // damping up and down in the air
  swing: 1.6,        // rad/s at a right angle
  swingWait: 1.2,    // seconds after the mouse
  fovSlow: 58, fovFast: 66,
  idleAfter: 10, idleSpin: 2, // degrees a second
};

// key, min, max, step: the sliders
export const SLIDERS = [
  ['run', 4, 16, 0.1], ['sprint', 4, 18, 0.1], ['sprintAfter', 0, 6, 0.1], ['maxSpeed', 8, 22, 0.5],
  ['downBoost', 0, 3, 0.05], ['upDrag', 0, 1.5, 0.05], ['accel', 10, 120, 1], ['brake', 10, 120, 1],
  ['airSteer', 0, 60, 1], ['turnDamp', 4, 30, 1],
  ['jumpSpeed', 6, 18, 0.1], ['gravity', 10, 45, 0.2], ['fallGravity', 1, 2.5, 0.05], ['cutGravity', 1, 4, 0.1],
  ['slopeJump', 0, 1.5, 0.05], ['maxFall', 8, 30, 0.5], ['coyote', 0, 0.3, 0.01], ['buffer', 0, 0.4, 0.01],
  ['stepUp', 0.1, 0.8, 0.05],
  ['wadeSpeed', 1, 8, 0.1], ['pushSpeed', 2, 12, 0.5],
  ['dashDist', 8, 22, 0.5], ['dashTime', 0.08, 0.4, 0.01], ['dashCool', 0, 1.5, 0.05], ['socksJump', 1, 1.4, 0.02],
  ['pingCool', 0, 6, 0.1], ['pingNear', 10, 60, 1],
  ['classicTurn', 60, 300, 5], ['classicBack', 2, 8, 0.1], ['hoverFall', 0.5, 8, 0.1],
  ['camDist', 8, 28, 0.5], ['camCard', 8, 16, 0.5], ['camPast', 0, 35, 1], ['camUp', 1, 4, 0.1], ['camPitch', 2, 45, 0.5], ['camSide', 3, 30, 0.5],
  ['camVert', 2, 20, 0.5], ['camAir', 1, 12, 0.5], ['swing', 0, 4, 0.05], ['swingWait', 0, 4, 0.1],
  ['fovSlow', 45, 70, 1], ['fovFast', 45, 85, 1], ['idleAfter', 3, 40, 1], ['idleSpin', 0, 10, 0.5],
];
