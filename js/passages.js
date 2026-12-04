// Phase 1 practice text. Later phases build sentences from each cycle's words.

// Real words typed with home-row keys only (a s d f g h j k l ;).
export const HOME_ROW_WORDS = [
  'a', 'as', 'ad', 'add', 'all', 'ask', 'dad', 'fad', 'gas', 'had', 'has', 'lad', 'sad',
  'glass', 'flask', 'salad', 'falls', 'halls', 'shall', 'alas', 'lass', 'hall', 'flag',
  'lag', 'sag', 'gal', 'gala', 'fall', 'flash', 'dash', 'sash', 'half', 'ash', 'hash',
  'adds', 'asks', 'flags', 'glad', 'salsa', 'alfalfa', 'shad', 'salads', 'flasks',
];

// Short, true bird facts. Written with capitals and punctuation;
// simplify() turns them into plain lowercase practice for beginners.
export const BIRD_SENTENCES = [
  'Owls can turn their heads about three quarters of the way around.',
  'A woodpecker taps on trees to find insects and to talk to other woodpeckers.',
  'Hummingbirds are the only birds that can fly backward.',
  'The peregrine falcon is the fastest animal on Earth when it dives.',
  'Arctic terns fly from the Arctic to the Antarctic and back every year.',
  'Penguins cannot fly, but they are fast and graceful swimmers.',
  'A group of owls is called a parliament.',
  'Flamingos are pink because of the food they eat.',
  'Blue jays can copy the call of a hawk.',
  'Bald eagles build some of the biggest nests in North America.',
  'Robins pull worms from the wet ground in the early morning.',
  'A barn owl can hunt in the dark by listening carefully.',
  'Chickadees hide seeds and remember where they put them.',
  'The lyrebird can copy almost any sound it hears.',
  'Geese fly in a V shape to save energy on long trips.',
  'Cardinals stay for the winter instead of flying south.',
  'An ostrich egg weighs about as much as two dozen chicken eggs.',
  'Puffins can carry many small fish in their beaks at once.',
  'Some crows can solve puzzles and use sticks as tools.',
  'Ducks have waterproof feathers that keep them warm and dry.',
  'A kiwi lays a very large egg for its size.',
];

/** Lowercase, letters and spaces only (for before capitals and punctuation unlock). */
export function simplify(text) {
  return text.toLowerCase().replace(/-/g, ' ').replace(/[^a-z ]/g, '').replace(/ +/g, ' ').trim();
}

function shuffled(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function homeRowDrill(count = 14, rng = Math.random) {
  const words = [];
  for (let i = 0; i < count; i++) {
    words.push(HOME_ROW_WORDS[Math.floor(rng() * HOME_ROW_WORDS.length)]);
  }
  return words.join(' ');
}

/** One or more bird sentences joined into a passage. */
export function birdPassage({ sentences = 2, capitals = false, rng = Math.random } = {}) {
  const picked = shuffled(BIRD_SENTENCES, rng).slice(0, sentences);
  const text = picked.join(' ');
  return capitals ? text : simplify(text);
}

/** Long enough that nobody runs out of text in one minute. */
export function testPassage({ capitals = false, rng = Math.random } = {}) {
  return birdPassage({ sentences: BIRD_SENTENCES.length, capitals, rng });
}
