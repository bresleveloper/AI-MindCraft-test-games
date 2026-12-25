// Every word that is painted in the world, its font and its direction of writing. The Hebrew build swaps this one file:
// no other module of view/ or game/ has a painted word or a font name of its own.
//   SAY.yes[0], SAY.battery.replace('{n}', 4) …
//   const s = sign(stage, w, h);           // a canvas of w x h px as a texture: s.texture; s.draw(g => …) paints it anew
//   write(g, text, x, y, { size, weight, colour, align, mono, most })   // y: the baseline. align: 'start' | 'center' |
//                                          // 'end'; most: the widest it may be, else it is squeezed. Returns the width
// A sign is upright and reads the right way round on a BABYLON.MeshBuilder.CreatePlane seen from its local +Z side,
// with no mirroring (the scene is right-handed): rotation.y = Math.atan2(toReader.x, toReader.z). From behind it is
// mirrored, if its material has no backFaceCulling.

export const FONT = 'Bahnschrift, "Segoe UI", sans-serif';
export const MONO = 'Consolas, monospace';

export const SAY = {
  agent: 'the AI Agent',      // the line under the name in the wisp
  nobody: 'Nobody',           // painted where no name is known yet
  hello: 'hello,',            // Moti's screen: "hello," and the name under it
  helloAlone: 'hello?',
  yes: ['yes?'],
  never: ['roni never', 'opens.'],
  help: ['go. leap.', 'look up.'],
  like: ['i like how', 'you type.'],
  enter: 'ENTER',             // on the big keyboard
  password: 'password:',      // Roni's screen
  stolen: ['> scan', '5 doors found', '> knock', 'no answer', '> knock harder', '> _'], // a screen of the dark web
  theirs: 'password',         // another of those screens
  learn: ['WANT TO LEARN', 'SOMETHING?'], // the hackers' tower, under your name
  notYet: 'NOT YET.',
  battery: 'BATTERY {n}%',    // the display of Tirza, the old phone
  oneCall: '1 CALL',          // and the last thing on it, when nothing is left of her battery
  askTirza: 'ASK TIRZA',      // the stick that is left of the heap
  newToday: 'NEW TODAY',      // the slot of the spare-parts machine that blinks
  onto: ['LET {name}', 'ONTO YOUR', 'PHONE?'], // on the glass at the end of the crossing, painted the wrong way round
};

const RTL = /^[^\p{L}]*[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/u;
const bare = text => String(text).replace(/[\u2066-\u2069]/g, ''); // a name comes wrapped in isolates: a canvas needs none

export function write(g, text, x, y, { size = 32, weight = 600, colour = '#FFFFFF', align = 'start', mono = false, most } = {}) {
  const words = bare(text);
  g.font = `${weight} ${size}px ${mono ? MONO : FONT}`;
  g.fillStyle = colour;
  g.direction = RTL.test(words) ? 'rtl' : 'ltr'; // so that a ? or . lands at the end of a name
  g.textAlign = align === 'center' ? 'center' : align === 'end' ? 'right' : 'left';
  g.textBaseline = 'alphabetic';
  g.fillText(words, x, y, most);
  return Math.min(g.measureText(words).width, most ?? Infinity);
}

export function sign(stage, w = 512, h = 256) {
  const B = globalThis.BABYLON;
  const texture = new B.DynamicTexture('sign', { width: w, height: h }, stage.scene, true);
  texture.hasAlpha = true;
  texture.anisotropicFilteringLevel = 8;
  const g = texture.getContext();
  return {
    texture,
    draw(paint) {
      g.save();
      g.clearRect(0, 0, w, h);
      paint(g);
      g.restore();
      texture.update(true);
    },
  };
}
