// Stormlume Wardens — original sky-island tactics. Four lighthouse
// wardens hold three storm-beaten isles against the wraiths that ride
// the Tempest. Every name, class, map and number here is invented
// for this game; all art is drawn shapes, all sound is synthesised.

export const VIEW = { w: 1280, h: 720 };
export const GRID = { cols: 10, rows: 8, tile: 72, x: 24, y: 84 };
export const PANEL = { x: 764, y: 84, w: 492, h: 576 };

// Terrain codes in the map strings below.
//  .  open deck        C  lumen crystal — cover, -3 damage taken
//  H  high perch       +2 damage and +5% hit when attacking from it
//  ~  sky-void         impassable, the island simply ends
//  !  storm rift       3 damage to any unit that ends a move on it
export const TERRAIN = {
  '.': { name: 'Open deck', passable: true },
  C: { name: 'Lumen crystal · cover −3 dmg', passable: true, cover: 3 },
  H: { name: 'High perch · +2 dmg, +5% hit', passable: true, high: true },
  '~': { name: 'Sky-void · impassable', passable: false },
  '!': { name: 'Storm rift · 3 dmg on entry', passable: true, hazard: 3 },
};

export const HEROES = [
  { id: 'kael', name: 'Kael', cls: 'Bladewarden', icon: '⚔', hp: 34, move: 4,
    minR: 1, maxR: 1, dmg: 11, spd: 7, color: '#22d3ee', dark: '#0e7490',
    ability: { name: 'Cleave', cd: 3, desc: 'Hit every adjacent wraith for 8.' },
    blurb: 'Front-line duellist of the lower lamp.' },
  { id: 'sera', name: 'Sera', cls: 'Gale Archer', icon: '➶', hp: 24, move: 4,
    minR: 2, maxR: 3, dmg: 9, spd: 10, color: '#fbbf24', dark: '#b45309',
    ability: { name: 'Piercing Gale', cd: 3, desc: 'Range 4 shot for 14, ignores cover.' },
    blurb: 'Counts wind the way sailors count bells.' },
  { id: 'ivo', name: 'Ivo', cls: 'Stormcaller', icon: '✦', hp: 22, move: 3,
    minR: 1, maxR: 3, dmg: 8, spd: 6, color: '#a78bfa', dark: '#6d28d9', aoe: true,
    ability: { name: 'Tempest Nova', cd: 4, desc: 'Blast radius 1 for 12, anywhere in range 3.' },
    blurb: 'Bottles lightning, uncorks it rudely.' },
  { id: 'mira', name: 'Mira', cls: 'Lumen Mender', icon: '✚', hp: 26, move: 4,
    minR: 1, maxR: 2, dmg: 6, spd: 8, color: '#34d399', dark: '#047857', healer: true,
    ability: { name: 'Dawn Chorus', cd: 4, desc: 'Heal every warden for 9.' },
    blurb: 'Her lamp-light knits wounds shut.' },
];

export const ENEMY_TYPES = {
  wraith: { name: 'Storm Wraith', cls: 'Wraith', icon: '☁', hp: 18, move: 4,
    minR: 1, maxR: 1, dmg: 7, spd: 6, color: '#f43f5e', dark: '#881337' },
  spitter: { name: 'Hail Spitter', cls: 'Spitter', icon: '❄', hp: 15, move: 3,
    minR: 2, maxR: 3, dmg: 7, spd: 8, color: '#e879f9', dark: '#86198f' },
  brute: { name: 'Gale Brute', cls: 'Brute', icon: '♜', hp: 36, move: 3,
    minR: 1, maxR: 1, dmg: 12, spd: 3, color: '#fb7185', dark: '#9f1239', big: true },
  boss: { name: 'Vex, Tempest Revenant', cls: 'Revenant', icon: '♛', hp: 58, move: 3,
    minR: 1, maxR: 2, dmg: 13, spd: 5, color: '#ff2d78', dark: '#500724', big: true, boss: true },
};

// Three isles, west heroes vs east wraiths. Spawns are [col,row].
export const MAPS = [
  {
    name: 'Isle I — Lantern Shallows',
    objective: 'Rout the wraiths before they snuff the lamp.',
    rows: [
      '....C.....',
      '..H....!..',
      '....~~....',
      '.C..~~..C.',
      '....~~....',
      '..!....H..',
      '.....C....',
      '....C..!..',
    ],
    heroes: [[1, 2], [0, 4], [1, 5], [0, 3]],
    enemies: [
      ['wraith', 8, 2], ['wraith', 7, 5], ['spitter', 9, 4],
      ['wraith', 8, 6], ['spitter', 9, 1],
    ],
  },
  {
    name: 'Isle II — The Broken Causeway',
    objective: 'Cross the causeway. Hold the high perches.',
    rows: [
      '..~~..~~..',
      '.H~~..~~C.',
      '....!!....',
      '.C.H..H.C.',
      '....!!....',
      '..H....H..',
      '.C..~~..C.',
      '....~~....',
    ],
    heroes: [[1, 3], [0, 2], [1, 5], [0, 4]],
    enemies: [
      ['wraith', 8, 3], ['brute', 7, 4], ['spitter', 9, 2],
      ['wraith', 8, 6], ['spitter', 9, 5], ['wraith', 7, 1],
    ],
  },
  {
    name: 'Isle III — Eye of the Tempest',
    objective: 'Destroy Vex, the Tempest Revenant.',
    rows: [
      '.C..!!..C.',
      '...H..H...',
      '..!....!..',
      '.H..CC..H.',
      '....!!....',
      '.C......C.',
      '...H..H...',
      '..!....!..',
    ],
    heroes: [[1, 3], [0, 2], [1, 5], [0, 4]],
    enemies: [
      ['boss', 8, 3], ['brute', 7, 5], ['spitter', 9, 1],
      ['wraith', 7, 2], ['wraith', 8, 6], ['spitter', 9, 6],
      ['wraith', 6, 4],
    ],
  },
];
