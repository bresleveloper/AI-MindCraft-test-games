// door: what stands there, without a picture, for the feet, the brains and the tests. DRESS's file.
// The two sides of the Door and the wall behind its slats (openUp('doorWall') lets you through). Roni's small window
// (view/places/door.js) stands round her spot and is no solid: you stand before it, and the way on goes past it.
export const RONI = { x: 18, z: -530, yaw: Math.atan2(18, -30) }; // she looks down the stairs, a little west

// the Long Stair's three landings, where her questions are asked (game/rules.js: landings): the middle of the flat tread
// nearest each of them
export const LANDINGS = [[0, -418.8], [0, -448.3], [0, -478.5]];

export const SOLIDS = [
  ...[-93, 93].map(x => ({ id: 'door side', x, z: -560, w: 16, d: 18, bottom: 40, top: 230 })),
  { id: 'doorWall', x: 0, z: -562, w: 170, d: 2, bottom: 50, top: 230, stand: false },
];
export const TOYS = [], POSTS = [], SPOTS = {};
