// The Hebrew view/text.js of babylon: hebrew/make.mjs puts it where poc-babylon/view/text.js stands, with SAY filled in: the
// English SAY string for string, in the Hebrew of words/code.json. It offers what the English one offers, with three
// differences: Rubik; a name keeps the isolates round it; and a line runs from the right.

export const FONT = 'Rubik, "Segoe UI", sans-serif';
export const MONO = 'Consolas, monospace';

export const SAY = {
  "agent": "סוכן ה־AI",
  "nobody": "אף אחד",
  "hello": "שלום,",
  "helloAlone": "שלום?",
  "yes": [
    "כן?"
  ],
  "never": [
    "רוני לא",
    "פותחת."
  ],
  "help": [
    "לך. קפוץ.",
    "תרים מבט."
  ],
  "like": [
    "יפה אתה",
    "מקליד."
  ],
  "enter": "ENTER",
  "password": "סיסמה:",
  "stolen": [
    "> לסרוק",
    "נמצאו 5 דלתות",
    "> לדפוק",
    "אין תשובה",
    "> לדפוק חזק יותר",
    "> _"
  ],
  "theirs": "סיסמה",
  "learn": [
    "רוצה ללמוד",
    "משהו?"
  ],
  "notYet": "עוד לא.",
  "battery": "סוללה {n}%",
  "oneCall": "שיחה אחת",
  "askTirza": "לשאול את תרצה",
  "newToday": "חדש היום",
  "onto": [
    "להכניס את {name}",
    "לטלפון",
    "שלך?"
  ],
  "boxes": {
    "LAMP": "מנורה",
    "CUP": "ספל",
    "PERSON": "אדם",
    "FISH": "דג",
    "TREE": "עץ",
    "CAR": "מכונית",
    "RAIN": "גשם",
    "TIE": "עניבה",
    "GATE": "שער",
    "BELL": "פעמון",
    "FINGER": "אצבע",
    "TOOTHBRUSH": "מברשת שיניים",
    "BUS": "אוטובוס"
  }
};

const HEBREW = /[\u0590-\u05FF]/;

export function write(g, text, x, y, { size = 32, weight = 600, colour = '#FFFFFF', align = 'start', mono = false, most } = {}) {
  const words = String(text); // a name stays between its isolates, or the "!" or "." of a Latin one jumps to its other side
  // every line is a Hebrew one, also a Latin name with its "." after it. Only a dump of digits, which has no Hebrew word
  // and is no prompt, runs from the left, in the letters of a machine
  const rtl = !mono || HEBREW.test(words) || words.startsWith('>');
  g.font = `${weight} ${size}px ${rtl ? FONT : MONO}`;
  g.fillStyle = colour;
  g.direction = rtl ? 'rtl' : 'ltr';
  // x and align are as in the English: 'start' is the left edge, 'end' the right one. A caller that knows nothing of right to
  // left gives the left edge of a box and `most`, its width: there the Hebrew starts at the right of the box
  const boxed = rtl && align === 'start' && most !== undefined;
  g.textAlign = align === 'center' ? 'center' : align === 'end' || boxed ? 'right' : 'left';
  g.textBaseline = 'alphabetic';
  g.fillText(words, boxed ? x + most : x, y, most);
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
