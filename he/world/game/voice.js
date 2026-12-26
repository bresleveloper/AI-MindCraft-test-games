// The voice that you make (plan, M3-5; story-5): five sounds lie on the island (island/voice.json) and any three make your
// own. Here a sound is heard as you come near, marked with a light that rings as it sounds, counted when you take it, and
// the voice is played at the bench, at the photo and on the last card. PLAY's file.
//   const sounds = createVoice({ hand, you, audio })    sounds.update(dt)   sounds.refresh() (after each card)
//   heard(flags) → the sounds that you took, as audio.js names them
import { heightAt } from '../world/here.js';

export const SOUND_OF = { heardRain: 'rain', heardSqueak: 'squeak', heardPrint: 'printer', heardRing: 'ringtone', heardBell: 'doorbell' };
const SPOTS = { soundRain: 'rain', soundSqueak: 'squeak', soundPrint: 'printer', soundRing: 'ringtone', soundBell: 'doorbell' };
export const heard = flags => Object.entries(SOUND_OF).filter(([flag]) => flags[flag]).map(([, sound]) => sound);

const FROM = 45;    // m: it is heard from here
const EVERY = 2.6;  // s between two soundings
const MINT = '#8FF5E1';
export const SAY = {
  one: 'You have the first sound. Three make a voice.',
  two: 'Two sounds. One more, and there is a voice.',
  three: 'Three sounds: enough for a voice of your own. Shula makes it, at her bench.',
};
Object.assign(SAY, {"one":"יש לך את הצליל הראשון. שלושה עושים קול.","two":"שני צלילים. עוד אחד, ויש קול.","three":"שלושה צלילים: מספיק לקול משלך. שולה תרכיב אותו, על שולחן העבודה שלה."});

export function createVoice({ hand, you, audio }) {
  const marks = new Map(); // thing id → { beam, wait }
  let had = null;          // how many sounds you had at the last look

  const here = () => hand.things.filter(t => SPOTS[t.id]);
  function mark() {
    const now = new Set(here().map(t => t.id));
    for (const [id, m] of marks) if (!now.has(id)) { m.beam?.off(); marks.delete(id); }
    for (const t of here()) {
      if (marks.has(t.id)) continue;
      const y = t.y ?? heightAt(t.at[0], t.at[1]);
      marks.set(t.id, { wait: 0.4, at: [t.at[0], y, t.at[1]], beam: hand.fx.beam?.({ at: [t.at[0], y, t.at[1]], height: 14, width: 0.8, colour: MINT, alpha: 0.3 }) });
    }
  }

  return {
    refresh() {
      mark();
      const took = heard(hand.game.state.flags), n = took.length, more = had !== null && n > had;
      had = n; // before it says anything: a line of yours is a beat too, and comes back here
      if (more) { // one more: it is yours, and you hear it once more
        audio.play(took.at(-1));
        const line = [SAY.one, SAY.two, SAY.three][n - 1];
        if (line && !hand.game.state.voice) hand.say(line);
      }
    },
    update(dt) {
      if (hand.card) return;
      for (const [id, m] of marks) {
        const d = Math.hypot(you.x - m.at[0], you.z - m.at[2]);
        if (d > FROM || (m.wait -= dt) > 0) continue;
        m.wait = EVERY;
        audio.play(SPOTS[id], { loud: Math.max(0.15, 1 - d / FROM) });
        hand.fx.ring?.({ at: [m.at[0], m.at[1] + 1.2, m.at[2]], size: 5, colour: MINT, length: 1.2 });
      }
    },
  };
}
