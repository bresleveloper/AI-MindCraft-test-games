// The few words that OUT paints or writes itself. STORY's out/say.js wins where it has one. OUT's file.
import { SAY } from './say.js';

export const W = {
  bread: 'BREAD', number: '62', grass: 'KEEP OFF\nTHE GRASS', pixel: 'PIXEL', bus: 'PARTY BUS',
  list: '{name}\nSAID SORRY', listEmpty: 'TO DO',
  person: 'PERSON', dog: 'DOG', hat: 'HAT', wrench: 'WRENCH', you: 'YOU', cake: 'CAKE',
  surprise: 'SURPRISE!', talk: 'talk', wrong: 'THINGS I HAD WRONG',
  emptyHands: 'In the picture stands a man with empty hands. He is very proud of them.', yes: 'THIS EVENING: YES', ...SAY,
};
// what people say at the party when you talk to them (out/beats/8-party.js). The first answers how much you are trusted
// (near, mid, far, loose); after that each body has its own: she, he, child, old
export const CHAT = {
  shula: '“You walked all the way,” says Shula. She counts your screws with her eyes. All there.',
  roni: '“Sixty candles,” says Roni. “I counted them twice. Do not sneeze.”',
  pixel: 'Pixel sits on your foot. He has decided that you are furniture. The good kind.',
  near: '“Sit here,” says somebody, and moves a bag. Nobody has moved a bag for you before.',
  mid: '“Good of you to come,” says somebody. It is said from a little way off, and it is meant.',
  far: 'Somebody says hello with one hand on their pocket. Their phone is in it.',
  loose: '“Stay where you are,” says somebody, kindly. “We can hear you very well from there.”',
  she: ['“Careful with the glasses,” says a woman with a plate. She is looking at your hands.', '“Mine only does the shopping,” says a woman. She does not sound happy about it.'],
  he: ['A man is explaining the internet to a tree. The tree is not convinced.', '“Are you the one from the phone?” a neighbour asks. “I thought you would be smaller.”', 'A man puts a paper hat on you. It slides off your head. You keep it.'],
  child: ['“I came for the cake,” says a child. “Nobody said there would be a robot.”', '“Do you dance?” asks a girl. You think about it for a whole second.'],
  old: ['A very old man asks you to print something. You have no printer. He waits all the same.', 'An old man says that in his day robots were made of tin. He seems to miss it.'],
};
