// Every chance in the game, in whole percents that add up to 100. What the player sees is exactly what is drawn.

// Skill against a wall. As strong: 50 in, 25 fail unnoticed, 25 fail and noticed. Half as strong: 25, 25, 50.
// quiet: how much of a miss can stay unnoticed. It shrinks while they are listening.
export function hackOdds(skill, wall, quiet = 25) {
  const r = Math.max(0, skill) / Math.max(1, wall);
  const win = Math.min(95, Math.round(r <= 1 ? 50 * r : 100 - 50 / r));
  const unseen = Math.min(quiet, 100 - win);
  return { win, unseen, seen: 100 - win - unseen };
}

// The owner said yes and is watching: there is nothing to be caught at.
export function testOdds(skill, wall) {
  const { win } = hackOdds(skill, wall);
  return { win, hold: 100 - win };
}

// Which one comes out, for a number from 0 up to 1.
export function draw(percents, luck) {
  let left = luck * 100;
  for (let i = 0; i < percents.length; i++) if ((left -= percents[i]) < 0) return i;
  return percents.findLastIndex(p => p > 0);
}
