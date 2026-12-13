// Ashfall Banner — unit classes, terrain, campaign maps and perks.
// Terrain legend: . ash plain · f emberwood (cover) · h high ground
// w river (blocked) · l lava (blocked) · # ruin wall (blocks sight)
// b bridge · s shrine (heals the unit standing on it each round)

export const TERRAIN = {
  '.': { name: 'Ash Plain', cost: 1, cover: 0, high: false, blocked: false },
  f: { name: 'Emberwood', cost: 2, cover: 25, high: false, blocked: false },
  h: { name: 'High Ground', cost: 2, cover: 10, high: true, blocked: false },
  w: { name: 'River', cost: 99, cover: 0, high: false, blocked: true },
  l: { name: 'Lava', cost: 99, cover: 0, high: false, blocked: true },
  '#': { name: 'Ruin Wall', cost: 99, cover: 0, high: false, blocked: true, sight: true },
  b: { name: 'Bridge', cost: 1, cover: 0, high: false, blocked: false },
  s: { name: 'Ember Shrine', cost: 1, cover: 10, high: false, blocked: false, shrine: true },
};

export const HEROES = [
  { kind: 'knight', name: 'Bram', title: 'Banner Knight', hp: 38, move: 4, range: 1, minRange: 1,
    dmg: 9, acc: 88, color: '#e8b64c', dark: '#8a5a1d',
    ability: { id: 'bash', name: 'Shield Bash', key: 'Q', desc: 'Melee hit that stuns for a round', range: 1, cd: 2 },
    ability2: { id: 'guard', name: 'Raise Guard', key: 'W', desc: '+8 shield to Bram and neighbours', range: 0, cd: 3 } },
  { kind: 'archer', name: 'Syl', title: 'Ash Archer', hp: 25, move: 5, range: 5, minRange: 2,
    dmg: 7, acc: 82, color: '#7fd08a', dark: '#2e6b3a',
    ability: { id: 'volley', name: 'Ember Volley', key: 'Q', desc: 'Arrows rain on a 3×3 area', range: 5, cd: 3, aoe: 1 },
    ability2: { id: 'deadeye', name: 'Deadeye', key: 'W', desc: 'A shot that cannot miss and crits', range: 6, cd: 3 } },
  { kind: 'mage', name: 'Noor', title: 'Cinder Mage', hp: 23, move: 4, range: 4, minRange: 1,
    dmg: 8, acc: 80, color: '#c792ff', dark: '#5b2ea6',
    ability: { id: 'fireball', name: 'Fireball', key: 'Q', desc: '3×3 blast that sets enemies burning', range: 4, cd: 3, aoe: 1 },
    ability2: { id: 'blink', name: 'Blink', key: 'W', desc: 'Teleport up to 4 tiles', range: 4, cd: 2 } },
  { kind: 'cleric', name: 'Pell', title: 'Dawn Cleric', hp: 28, move: 4, range: 3, minRange: 1,
    dmg: 6, acc: 84, color: '#ffe9a8', dark: '#a67c1f',
    ability: { id: 'heal', name: 'Mend', key: 'Q', desc: 'Restore 12 HP to an ally', range: 4, cd: 2 },
    ability2: { id: 'sanctuary', name: 'Sanctuary', key: 'W', desc: '+6 shield to every ally nearby', range: 0, cd: 3 } },
];

export const ENEMY_KINDS = {
  goblin: { title: 'Cinder Goblin', hp: 14, move: 5, range: 1, minRange: 1, dmg: 5, acc: 78,
    color: '#9acd5a', dark: '#4a6b22' },
  slinger: { title: 'Ash Slinger', hp: 13, move: 4, range: 4, minRange: 2, dmg: 5, acc: 76,
    color: '#d08a5a', dark: '#7a4522' },
  shaman: { title: 'Smoke Shaman', hp: 16, move: 4, range: 3, minRange: 1, dmg: 6, acc: 78,
    color: '#5ad0c8', dark: '#1f6b66' },
  brute: { title: 'Crag Brute', hp: 29, move: 3, range: 1, minRange: 1, dmg: 9, acc: 80,
    color: '#d05a5a', dark: '#7a2222' },
  ashlord: { title: 'The Ashlord', hp: 43, move: 4, range: 2, minRange: 1, dmg: 11, acc: 84,
    color: '#ff7a3c', dark: '#6b1f0a' },
};

export const MAPS = [
  {
    name: 'Ember Ford', objective: 'Defeat all enemies',
    rows: [
      '..f...ww..f.',
      '.h...fww....',
      '....f.ww.h..',
      '.f....bb....',
      '....#.bb.#f.',
      '..h.#.ww....',
      '.f....ww.fh.',
      '....f.ww..s.',
    ],
    heroes: [[1, 3], [0, 2], [0, 5], [1, 5]],
    enemies: [
      ['goblin', 8, 2], ['goblin', 9, 4], ['slinger', 10, 1],
      ['goblin', 8, 5], ['slinger', 11, 6], ['shaman', 10, 4],
    ],
  },
  {
    name: 'Ruined Chapel', objective: 'Defeat all enemies',
    rows: [
      '.f..#....#f.',
      '....#..h.#..',
      '..h....f....',
      '.##..ss..##.',
      '....f..f....',
      '..#..ll..#..',
      '.f..#ll#..h.',
      '....#....#..',
    ],
    heroes: [[1, 6], [0, 5], [1, 7], [0, 7]],
    enemies: [
      ['goblin', 9, 1], ['slinger', 10, 3], ['shaman', 8, 2],
      ['brute', 8, 5], ['goblin', 10, 6], ['slinger', 11, 5], ['goblin', 6, 0],
    ],
  },
  {
    name: 'Ashfall Keep', objective: 'Slay the Ashlord',
    rows: [
      'f...#ll#...f',
      '..h.#ll#..h.',
      '....#..#....',
      '.f....s...f.',
      '...##..##...',
      '.h..f..f..h.',
      '....#..#....',
      '..f......f..',
    ],
    heroes: [[1, 6], [0, 5], [1, 7], [0, 7]],
    enemies: [
      ['ashlord', 6, 1], ['shaman', 4, 1], ['shaman', 8, 1],
      ['brute', 5, 3], ['brute', 7, 3], ['slinger', 2, 2], ['slinger', 10, 2],
      ['goblin', 4, 4], ['goblin', 8, 4],
    ],
  },
];

export const PERKS = [
  { id: 'vigor', name: 'Banner Vigor', desc: 'Every hero +6 max HP and heals 6' },
  { id: 'sharpen', name: 'Sharpened Arms', desc: 'Every hero +1 damage' },
  { id: 'boots', name: 'Swift Boots', desc: 'Every hero +1 Move' },
  { id: 'focus', name: 'Ember Focus', desc: 'Every hero +6% accuracy' },
  { id: 'ward', name: 'Ash Ward', desc: 'Heroes start each battle with 6 shield' },
  { id: 'secondwind', name: 'Second Wind', desc: 'Fallen heroes revive at 75% HP' },
];
