// links: what stands there, without a picture, for the feet, the brains and the tests. DRESS's file.
// Dead Links (story.md, 8): the ground is cut by two deep gaps, and two cables of the old links still hang over them.
// With arms you ride them (move/toys.js, GRAB); each comes down on firm ground on the far side. The picture
// (isle/view/places/links.js) reads where everything stands from here.
import { heightAt } from '../land.js';

const ground = (x, z) => heightAt(x, z);
const HIGH = 1.1; // the string hangs this much over the ground at its posts: at your heart, as at the Switchboard

// each cable: its ends, and the two posts that stand on the gap's edges; all on one line
const RUNS = {
  D: [[312, -346], [321.6, -359.3], [340, -385], [348, -396]],
  E: [[360, -306], [376, -313.2], [402, -324.8], [418, -332]],
};
export const LINES = Object.entries(RUNS).map(([id, run]) => ({ id: `cable${id}`, posts: run.map(([x, z]) => [x, +(ground(x, z) + HIGH).toFixed(2), z]) }));
export const TOYS = LINES.flatMap(({ id, posts }) => posts.slice(1).map((b, i) => ({ kind: 'cable', id: `${id}${i + 1}`, a: posts[i], b })));
export const POSTS = [], SPOTS = {};

// the posts on the gaps' edges; the two ends stay open, you walk right up to take hold. And the two piers of the broken
// bridge (view/marks.js draws them), for the camera alone, or one fills half of the picture at cable D (J3, fault 15):
// from over your head up, since a way of ways.js runs through the foot of the west one
export const SOLIDS = LINES.flatMap(({ posts }) => posts.slice(1, -1).map(([x, , z]) =>
  ({ id: 'string post', x, z, r: .14, bottom: ground(x, z) - 1, top: ground(x, z) + HIGH + .2, cam: false, stand: false })))
  .concat([302, 398].map(x => ({ id: 'bridge pier', x, z: -340, w: 7, d: 7, bottom: ground(x, -340) + 2.5, top: ground(x, -340) + 90, stand: false })));
