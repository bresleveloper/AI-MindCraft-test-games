// What the set shows now, worked out from what the story says and never written back (the rules and the show are
// PLAY's and RULES'). OUT's file. Pure: no page, no engine.
//   cueOf({ card, beat, flags, read, prev }) → 'dark' 'boot' 'door' 'wish' 'lane' 'kitchen' 'carry' 'cake' 'toGate'
//                                              'gate' 'toGarden' 'surprise' 'party' 'levi' 'photo' 'wave' 'window' 'end'
//   progress(cue) → 0..17, the order of the day: who is where follows from it, so a reload finds the same world
// Between two cards the feet have their turn (never more than three cards in a row): 'carry' is you with the cake, on
// your way to the step; 'wave' is Moti going off with his phone, in which something small waves

export const CUES = ['dark', 'boot', 'door', 'wish', 'lane', 'kitchen', 'carry', 'cake', 'toGate', 'gate', 'toGarden', 'surprise', 'party', 'levi', 'photo', 'wave', 'window', 'end'];
export const progress = cue => CUES.indexOf(cue);

const BY_CARD = {
  outBoot: 'boot', outWish: 'wish', outKitchen: 'kitchen', outCake: 'cake', outGate: 'gate',
  outSurprise: 'surprise', outLevi: 'levi', outPhoto: 'photo', outLittle: 'window',
  outKevin: 'party', outTirza: 'party', // the two promises that are kept or broken at the party (M4-6)
};
const BY_WAIT = {
  'go:threshold': 'door', 'go:kitchen': 'lane', 'go:kitchenStep': 'carry', 'go:gate62': 'toGate', 'go:garden': 'toGarden',
  'go:leviGate': 'party', 'go:photoSpot': 'party', 'go:phone': 'wave',
};

// how far the day has come, by what was answered (read: the cards) and what was set. A flag is set as its card opens,
// so until the card is answered it says one step less
export function reached(flags = {}, read = {}) {
  if (read.outLittle) return 'window';
  if (read.outPhoto) return 'wave';
  if (flags.photoTaken || read.outSurprise) return 'party';
  if (flags.surprised || read.outGate) return 'toGarden';
  if (flags.metMoti || read.outCake) return 'toGate';
  if (flags.outRain || read.outWish) return 'lane';
  if (read.outBoot) return 'door';
  return 'dark';
}

// what a beat of the party show is about, or null
export function ofBeat(beat) {
  if (!beat) return null;
  if (beat.card && BY_CARD[beat.card]) return BY_CARD[beat.card];
  if (beat.picture === 'photo') return 'window';
  if (beat.look === 'garden') return 'surprise';
  if (BY_WAIT[beat.wait]) return BY_WAIT[beat.wait];
  if (beat.sound === 'rain') return 'door';
  return beat.look === 'eyes' ? 'dark' : null;
}

// card: the open card or null · beat: the beat of the party show now, or null · prev: the cue of the frame before
export function cueOf({ card = null, beat = null, flags = {}, read = {}, prev = null }) {
  if (card?.kind === 'end') return 'end';
  if (card && BY_CARD[card.id]) return BY_CARD[card.id];
  if (card?.kind === 'result' && prev) return prev; // what came of the choice is still the same scene
  // never earlier than what was done: after a reload the show tells its first lines again, over a day that went on
  const known = reached(flags, read), told = ofBeat(beat);
  if (told) return progress(told) < progress(known) ? known : told;
  return prev && progress(prev) > progress(known) ? prev : known;
}
