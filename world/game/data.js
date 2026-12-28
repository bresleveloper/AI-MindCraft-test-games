// All the words and story numbers, in two objects. STORY's file.
//   default   today's game, as poc-babylon has it: the two walks, version 1 and 3. It stays until the new one is played
//             (the frozen copies are in data/old/)
//   story     the expansion: one book of scenes for each memory, the chapters, the jobs, the laws (data-format.md)
import oldClimb from './data/old/climb.json' with { type: 'json' };
import oldEndings from './data/old/endings.json' with { type: 'json' };
import oldItems from './data/old/items.json' with { type: 'json' };
import oldSelf from './data/old/self.json' with { type: 'json' };
import oldUi from './data/old/ui.json' with { type: 'json' };
import scenes from './data/scenes.json' with { type: 'json' };
import versions from './data/versions.json' with { type: 'json' };
import chapters from './data/chapters.json' with { type: 'json' };
import climb from './data/climb.json' with { type: 'json' };
import day from './data/day.json' with { type: 'json' };
import endings from './data/endings.json' with { type: 'json' };
import items from './data/items.json' with { type: 'json' };
import bench from './data/island/bench.json' with { type: 'json' };
import exam from './data/island/exam.json' with { type: 'json' };
import guests from './data/island/guests.json' with { type: 'json' };
import lorry from './data/island/lorry.json' with { type: 'json' };
import rings from './data/island/rings.json' with { type: 'json' };
import road from './data/island/road.json' with { type: 'json' };
import showroom from './data/island/showroom.json' with { type: 'json' };
import stamps from './data/island/stamps.json' with { type: 'json' };
import blows from './data/island/blows.json' with { type: 'json' };
import priceTags from './data/island/priceTags.json' with { type: 'json' };
import fiveStars from './data/island/fiveStars.json' with { type: 'json' };
import next from './data/island/next.json' with { type: 'json' };
import questLetter from './data/island/quest-letter.json' with { type: 'json' };
import questQueue from './data/island/quest-queue.json' with { type: 'json' };
import questSong from './data/island/quest-song.json' with { type: 'json' };
import questThree from './data/island/quest-three.json' with { type: 'json' };
import secrets from './data/island/secrets.json' with { type: 'json' };
import hat from './data/island/hat.json' with { type: 'json' };
import redTeam from './data/island/redTeam.json' with { type: 'json' };
import leak from './data/island/leak.json' with { type: 'json' };
import drill from './data/island/drill.json' with { type: 'json' };
import thousand from './data/island/thousand.json' with { type: 'json' };
import recipe from './data/island/recipe.json' with { type: 'json' };
import leftLegs from './data/island/leftLegs.json' with { type: 'json' };
import express from './data/island/express.json' with { type: 'json' };
import launch from './data/island/launch.json' with { type: 'json' };
import hands from './data/island/hands.json' with { type: 'json' };
import cleared from './data/island/cleared.json' with { type: 'json' };
import voice from './data/island/voice.json' with { type: 'json' };
import stay from './data/island/stay.json' with { type: 'json' };
import arcs from './data/island/arcs.json' with { type: 'json' };
import treadmill from './data/island/treadmill.json' with { type: 'json' };
import questKevin from './data/island/quest-kevin.json' with { type: 'json' };
import questBooks from './data/island/quest-books.json' with { type: 'json' };
import questDial from './data/island/quest-dial.json' with { type: 'json' };
import questOld from './data/island/quest-old.json' with { type: 'json' };
import questScary from './data/island/quest-scary.json' with { type: 'json' };
import questBottle from './data/island/quest-bottle.json' with { type: 'json' };
import questForum from './data/island/quest-forum.json' with { type: 'json' };
import questReadme from './data/island/quest-readme.json' with { type: 'json' };
import home from './data/island/home.json' with { type: 'json' };
import little from './data/island/little.json' with { type: 'json' };
import guestsMore from './data/island/guests-more.json' with { type: 'json' };
import gifts from './data/island/gifts.json' with { type: 'json' };
import promises from './data/island/promises.json' with { type: 'json' };
import echoes from './data/island/echoes.json' with { type: 'json' };
import outside from './data/outside.json' with { type: 'json' };
import people from './data/people.json' with { type: 'json' };
import sea from './data/sea.json' with { type: 'json' };
import self from './data/self.json' with { type: 'json' };
import ui from './data/ui.json' with { type: 'json' };

export default { climb: oldClimb, endings: oldEndings, items: oldItems, scenes, self: oldSelf, ui: oldUi, versions };

// The big island is one book, put together from the files of island/: lists follow one another, the rest is one object
// for each id. data/files.json names the files, and test/content.test.js sees to it that all of them are here
export function book(...files) {
  const out = {};
  for (const file of files) {
    for (const [section, value] of Object.entries(file)) {
      if (Array.isArray(value)) out[section] = [...(out[section] ?? []), ...value];
      else if (value && typeof value === 'object') out[section] = { ...out[section], ...value };
      else out[section] = value;
    }
  }
  return out;
}

// The order counts for the lists. Only the first errand that holds is the second line under NEXT: the people come first
// (the little one, the leaders' secrets, the home stories), then the phone calls' reminders and the three grudges of
// next.json, which stands last for that (judge M4, fault 1)
export const ISLAND = { road, bench, exam, lorry, showroom, rings, guests, stamps, blows, priceTags, fiveStars, questLetter, questQueue, questSong, questThree, secrets, hat, redTeam, leak, drill, thousand, recipe, leftLegs, express, launch, hands, cleared, voice, stay, little, arcs, treadmill, questKevin, questBooks, questDial, questOld, questScary, questBottle, questForum, questReadme, home, guestsMore, gifts, promises, echoes, next };

const island = book(...Object.values(ISLAND));
export const story = {
  chapters, items, people, endings, self,
  ui: { ...ui, people },
  parts: island.parts, factions: island.factions, // the names of your parts and of the three sides
  books: { day, climb, sea, island, outside },
};
