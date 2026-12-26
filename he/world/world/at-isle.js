// Lays the big island down as the ground (boot.js; a test imports it first).
import ground from '../isle/ground.js';
// its air and its night (art direction, 3), which the shared picture draws (view/shade.js, stage.js): haze over 1500 m,
// towards the sky with blue in it, a quarter at night and .6 in the evening, and a sky that follows stage.now.day
Object.assign(ground.LOOK, { night: true, haze: { far: 1500, power: 1.3, blue: '#5986B5', night: .25, evening: .6 } });
globalThis.__ground = ground;
