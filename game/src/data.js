// SULUH — Lanterns of the Ninth Reef. All names, maps and numbers are original to this game.
//
// Terrain legend for the map strings below:
//   .  sand flat      cost 1, no bonus
//   ,  shallow tide   cost 2, -10 evade (you are wading, easy to hit)
//   r  coral reef     cost 2, +2 defence, +15 evade (cover)
//   ^  basalt shelf   cost 2, +1 attack and +10 hit when you strike from it (high ground)
//   ~  deep channel   impassable to everyone except fliers
//   L  lantern post   cost 1, heals the unit standing on it by 4 at the start of its side's turn
//   #  wreck mast     impassable, blocks line of sight for ranged attacks

export const COLS = 13;
export const ROWS = 9;

export const TERRAIN = {
  '.': { name: 'Sand flat', cost: 1, def: 0, evade: 0, atk: 0, hit: 0, color: '#d8c096', dark: '#c6ab7d' },
  ',': { name: 'Shallow tide', cost: 2, def: 0, evade: -10, atk: 0, hit: 0, color: '#4d8fa8', dark: '#3d7590' },
  r: { name: 'Coral reef', cost: 2, def: 2, evade: 15, atk: 0, hit: 0, color: '#d98a7e', dark: '#bf6f63' },
  '^': { name: 'Basalt shelf', cost: 2, def: 1, evade: 5, atk: 1, hit: 10, color: '#6b6f7d', dark: '#555965' },
  '~': { name: 'Deep channel', cost: 99, def: 0, evade: 0, atk: 0, hit: 0, color: '#16425e', dark: '#0f3249' },
  L: { name: 'Lantern post', cost: 1, def: 1, evade: 10, atk: 0, hit: 0, color: '#e8d9a8', dark: '#cdbb7e' },
  '#': { name: 'Wreck mast', cost: 99, def: 0, evade: 0, atk: 0, hit: 0, color: '#5a4632', dark: '#463625' },
};

// Weapon triangle, read as "beats": flame > brine > gale > flame. Winning the triangle
// grants +2 attack and +15 hit; losing it costs the same. 'none' never wins or loses.
export const BEATS = { flame: 'brine', brine: 'gale', gale: 'flame' };

export const CLASSES = {
  warden: {
    name: 'Lantern Warden', glyph: 'W', hp: 34, atk: 11, def: 6, spd: 6, mov: 5,
    range: [1, 1], weapon: 'flame', hit: 92, crit: 5, color: '#ffb454', dark: '#c97e2c',
    skill: { name: 'Kindle', desc: 'Heal an adjacent ally for 10 and cleanse root/burn.', kind: 'heal', power: 10, range: [1, 1], cooldown: 2 },
    blurb: 'Carries the ninth lantern. Sturdy, warm, hard to move.',
  },
  lancer: {
    name: 'Tide Lancer', glyph: 'L', hp: 26, atk: 12, def: 4, spd: 8, mov: 6,
    range: [1, 1], weapon: 'brine', hit: 90, crit: 10, color: '#4fc3d9', dark: '#2f93ab',
    skill: { name: 'Undertow', desc: 'Strike for +4 and drag the target 1 tile toward you.', kind: 'pull', power: 4, range: [1, 2], cooldown: 3 },
    blurb: 'A spear of compressed seawater. Fast on wet sand.',
  },
  archer: {
    name: 'Gull Archer', glyph: 'A', hp: 22, atk: 11, def: 3, spd: 9, mov: 5,
    range: [2, 3], weapon: 'gale', hit: 94, crit: 15, color: '#b7e07a', dark: '#86ad4e',
    skill: { name: 'Pinion', desc: 'A shot that roots: the target cannot move next turn.', kind: 'root', power: 0, range: [2, 3], cooldown: 3 },
    blurb: 'Fletches arrows with gull feathers. Deadly from the shelf.',
  },
  ember: {
    name: 'Ember Scribe', glyph: 'E', hp: 21, atk: 13, def: 2, spd: 7, mov: 5,
    range: [1, 2], weapon: 'flame', hit: 88, crit: 8, color: '#ff7a5c', dark: '#c74e36',
    skill: { name: 'Cinder Script', desc: 'Burn a 3x3 patch: everyone inside takes 5 and burns.', kind: 'aoe', power: 5, range: [1, 3], cooldown: 3 },
    blurb: 'Writes spells in ash on wet paper. They still burn.',
  },
  mender: {
    name: 'Reef Mender', glyph: 'M', hp: 23, atk: 8, def: 3, spd: 8, mov: 5,
    range: [1, 2], weapon: 'brine', hit: 90, crit: 0, color: '#8fe3c0', dark: '#57b18b',
    skill: { name: 'Low-Tide Mend', desc: 'Heal an ally within 3 for 14.', kind: 'heal', power: 14, range: [1, 3], cooldown: 2 },
    blurb: 'Sets bones and coral with the same patient hands.',
  },
  // --- the tide-wraiths ---
  husk: {
    name: 'Salt Husk', glyph: 'h', hp: 24, atk: 10, def: 4, spd: 4, mov: 4,
    range: [1, 1], weapon: 'brine', hit: 85, crit: 0, color: '#9db4c0', dark: '#718894',
    blurb: 'A drowned sailor, still holding a grudge and a gaff.',
  },
  skitter: {
    name: 'Reef Skitter', glyph: 's', hp: 18, atk: 9, def: 2, spd: 11, mov: 7,
    range: [1, 1], weapon: 'gale', hit: 90, crit: 12, color: '#c9a7eb', dark: '#9a76c4',
    blurb: 'Too many legs, all of them quick.',
  },
  spitter: {
    name: 'Brine Spitter', glyph: 'p', hp: 20, atk: 11, def: 2, spd: 6, mov: 4,
    range: [2, 2], weapon: 'brine', hit: 86, crit: 5, color: '#7ad9c2', dark: '#4da892',
    blurb: 'Spits harbour water at pressure no harbour should hold.',
  },
  pyre: {
    name: 'Pyre Jelly', glyph: 'j', hp: 19, atk: 12, def: 1, spd: 5, mov: 4, flies: true,
    range: [1, 2], weapon: 'flame', hit: 84, crit: 5, color: '#ff9d76', dark: '#cc6b47',
    blurb: 'A jellyfish that swallowed a coal. It drifts over deep water.',
  },
  keeper: {
    name: 'The Drowned Keeper', glyph: 'K', hp: 44, atk: 14, def: 6, spd: 7, mov: 4,
    range: [1, 2], weapon: 'gale', hit: 90, crit: 10, color: '#e8e3d5', dark: '#a49a83',
    boss: true,
    blurb: 'He kept the first lantern. Then the sea kept him.',
  },
};

export const CHAPTERS = [
  {
    title: 'Chapter I — The Sandbar at Dusk',
    goal: 'Defeat every tide-wraith',
    intro: [
      ['Sari (Warden)', 'The ninth lantern went dark at dusk. That has never happened.'],
      ['Bimo (Lancer)', 'And the wraiths are already walking the sandbar. Coincidence?'],
      ['Sari (Warden)', 'No. Something is calling them up. Hold the reef line — and stay in the light.'],
    ],
    map: [
      '.....,,,.....',
      '..rr.,,,..r..',
      '..r..,,,...#.',
      '.....,,,.....',
      '.L...,,,..L..',
      '.....rr......',
      '..^......^...',
      '..^..r.......',
      '.............',
    ],
    player: [
      ['warden', 'Sari', 2, 4], ['lancer', 'Bimo', 3, 6], ['archer', 'Tika', 1, 7],
      ['ember', 'Raka', 2, 2], ['mender', 'Laras', 1, 4],
    ],
    enemy: [
      ['husk', 'Salt Husk', 10, 3], ['husk', 'Salt Husk', 11, 5], ['skitter', 'Reef Skitter', 9, 6],
      ['spitter', 'Brine Spitter', 11, 2], ['skitter', 'Reef Skitter', 10, 7],
    ],
    reinforcements: [
      { turn: 4, units: [['skitter', 'Reef Skitter', 12, 4], ['husk', 'Salt Husk', 12, 1]] },
    ],
  },
  {
    title: 'Chapter II — The Wreck of the Kelana',
    goal: 'Defeat every tide-wraith',
    intro: [
      ['Tika (Archer)', 'The Kelana went down here forty years ago. Her masts still block a shot.'],
      ['Raka (Scribe)', 'Pyre jellies over the channel. They do not care about deep water.'],
      ['Sari (Warden)', 'Then we make them care about us. Reef cover, high shelf, no heroics.'],
    ],
    map: [
      '....~~...r...',
      '.r..~~..#....',
      '....~~....r..',
      '..#.,,....^..',
      '.L..,....^^L.',
      '....,,...^...',
      '..r..~~......',
      '.....~~..r...',
      '....~~.......',
    ],
    player: [
      ['warden', 'Sari', 2, 4], ['lancer', 'Bimo', 3, 6], ['archer', 'Tika', 1, 2],
      ['ember', 'Raka', 2, 7], ['mender', 'Laras', 1, 5],
    ],
    enemy: [
      ['husk', 'Salt Husk', 10, 4], ['spitter', 'Brine Spitter', 11, 3], ['pyre', 'Pyre Jelly', 6, 2],
      ['pyre', 'Pyre Jelly', 6, 6], ['skitter', 'Reef Skitter', 9, 7], ['husk', 'Salt Husk', 11, 6],
    ],
    reinforcements: [
      { turn: 3, units: [['skitter', 'Reef Skitter', 12, 8]] },
      { turn: 5, units: [['spitter', 'Brine Spitter', 12, 0], ['husk', 'Salt Husk', 12, 4]] },
    ],
  },
  {
    title: 'Chapter III — The Ninth Lantern',
    goal: 'Defeat the Drowned Keeper',
    intro: [
      ['Laras (Mender)', 'The lantern post is cold. Whatever sits on it is wearing the Keeper’s coat.'],
      ['The Drowned Keeper', 'Nine lights. Eight drowned politely. Yours will be the ninth.'],
      ['Sari (Warden)', 'Then come and take it out of my hands. Everyone — triangle, terrain, together.'],
    ],
    map: [
      '..r....#...r.',
      '....,,....,..',
      '.^..,,..r....',
      '.^^.,,...,,..',
      '..L....L...L.',
      '....r....r...',
      '..,,....,,...',
      '.,,......,,..',
      '.....r.......',
    ],
    player: [
      ['warden', 'Sari', 2, 4], ['lancer', 'Bimo', 3, 6], ['archer', 'Tika', 1, 2],
      ['ember', 'Raka', 2, 7], ['mender', 'Laras', 1, 4],
    ],
    enemy: [
      ['keeper', 'The Drowned Keeper', 10, 4], ['husk', 'Salt Husk', 9, 3], ['husk', 'Salt Husk', 9, 5],
      ['spitter', 'Brine Spitter', 11, 2], ['pyre', 'Pyre Jelly', 8, 7], ['skitter', 'Reef Skitter', 8, 1],
    ],
    reinforcements: [
      { turn: 4, units: [['skitter', 'Reef Skitter', 12, 8], ['pyre', 'Pyre Jelly', 12, 0]] },
    ],
  },
];

export const DIFFICULTIES = {
  story: { label: 'Story', enemyHp: -4, enemyAtk: -2, note: 'A gentler tide. For the story.' },
  tide: { label: 'Tide', enemyHp: 0, enemyAtk: 0, note: 'The intended fight.' },
  storm: { label: 'Storm', enemyHp: 6, enemyAtk: 2, note: 'The sea is angry. Good luck.' },
};
