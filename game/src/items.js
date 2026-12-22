// The item table. Every item is a comeback tool with a tell: you can see a
// shield bubble, smell the chili flames, and a coconut on the road reads at
// a glance. Leaders mostly get defence; the back of the pack gets thunder.

export const ITEMS = {
  chili: {
    id: 'chili', name: 'Turbo Chili', icon: '🌶',
    blurb: 'A mouthful of fire: big boost for 2.5 seconds.',
    colour: '#e63946',
  },
  starfruit: {
    id: 'starfruit', name: 'Starfruit', icon: '★',
    blurb: 'Golden and untouchable: boost + invincible for 4 seconds.',
    colour: '#ffb703',
  },
  shield: {
    id: 'shield', name: 'Bubble Shield', icon: '◯',
    blurb: 'One free mistake: blocks a spin, then pops.',
    colour: '#4cc9f0',
  },
  coconut: {
    id: 'coconut', name: 'Coconut', icon: '●',
    blurb: 'Dropped behind you. Whoever clips it spins once.',
    colour: '#8a5a33',
  },
  monsoon: {
    id: 'monsoon', name: 'Monsoon Cloud', icon: '☁',
    blurb: 'A private raincloud parks over the kart ahead and slows it.',
    colour: '#5e60ce',
  },
};

// Weighted by race position (1 = leading). The leader defends; eighth place
// gets the weather. `rand` is injected so the table is testable headlessly.
export function rollItem(position, fieldSize, rand = Math.random) {
  const t = fieldSize <= 1 ? 0 : (position - 1) / (fieldSize - 1); // 0 lead, 1 last
  const weights = [
    ['shield', 34 - 18 * t],
    ['coconut', 30 - 14 * t],
    ['chili', 22 + 14 * t],
    ['starfruit', 4 + 16 * t],
    ['monsoon', 2 + 18 * t],
  ];
  let total = 0;
  for (const [, w] of weights) total += w;
  let pick = rand() * total;
  for (const [id, w] of weights) {
    pick -= w;
    if (pick <= 0) return ITEMS[id];
  }
  return ITEMS.chili;
}

// How long each timed effect lasts, in seconds.
export const EFFECT_SECONDS = {
  chili: 2.5,
  starfruit: 4,
  monsoon: 3.2,
  spin: 1.1,
  boostPad: 1.3,
  launch: 1.4,
};
