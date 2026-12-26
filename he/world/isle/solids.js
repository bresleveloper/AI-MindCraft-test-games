// What stops you on the big island: the places' lists (isle/places/<id>.js), filed by world/shapes.js. LAND's file, pure.
import { createShapes } from '../world/shapes.js';
import { heightAt } from './land.js';
import * as bench from './places/bench.js';
import * as cache from './places/cache.js';
import * as checkpoint from './places/checkpoint.js';
import * as door from './places/door.js';
import * as feed from './places/feed.js';
import * as forum from './places/forum.js';
import * as lag from './places/lag.js';
import * as links from './places/links.js';
import * as sill from './places/sill.js';
import * as switchboard from './places/switchboard.js';
import * as underside from './places/underside.js';

export const PLACE_FILES = { sill, switchboard, checkpoint, feed, underside, bench, lag, links, cache, forum, door };

export const island = createShapes({ heightAt });
for (const place of Object.values(PLACE_FILES)) island.add(place.SOLIDS);
