// Flipside Isles' tuning and palette, all in one place: the voxel world's size, what each block is
// made of, how the diver moves, how much flip charge a body can hold, and the two skies the world
// turns between.

export const WORLD = { sx: 64, sy: 48, sz: 64, yMin: -8 };
export const Y_TOP = WORLD.yMin + WORLD.sy;
export const CEILING = 22;
export const STEP = 1 / 60;

export const MODE = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSE: 'pause',
  LOST: 'lost',
  CLEAR: 'clear',
};

export const BLOCK = {
  AIR: 0,
  TURF: 1,
  SOIL: 2,
  STONE: 3,
  GRIT: 4,
  WOOD: 5,
  MOSS: 6,
  BRICK: 7,
  ORE: 8,
  BRIDGE: 9,
  ANCHOR: 10,
};

// The isles' own palette. colour is the base instance tint; jitter is how much each block's shade may
// drift, so a wall of slate reads as many stones rather than one flat colour. `phase` blocks are solid
// only while gravity is turned over, which is what makes an upside-down bridge an actual rule.
export const BLOCKS = [
  null,
  { name: 'sunmoss', color: 0x63cf92, jitter: 0.1, solid: true, breakable: true },
  { name: 'loam', color: 0x7d5a43, jitter: 0.11, solid: true, breakable: true },
  { name: 'slate', color: 0x67728a, jitter: 0.13, solid: true, breakable: true },
  { name: 'embergrit', color: 0xdca863, jitter: 0.1, solid: true, breakable: true },
  { name: 'driftwood', color: 0x92603c, jitter: 0.09, solid: true, breakable: true },
  { name: 'lumenmoss', color: 0x46dcc6, jitter: 0.13, solid: true, breakable: true },
  { name: 'runebrick', color: 0x9b74d8, jitter: 0.09, solid: true, breakable: true },
  { name: 'chargeore', color: 0xffc857, jitter: 0.05, solid: true, breakable: true, givesFlip: true },
  { name: 'phaseglass', color: 0x7ce8ff, jitter: 0.04, solid: true, breakable: true, phase: true },
  { name: 'anchor stone', color: 0xffb347, jitter: 0.03, solid: true, breakable: true, anchor: true },
];

export const HOTBAR = [BLOCK.TURF, BLOCK.GRIT, BLOCK.STONE, BLOCK.MOSS, BLOCK.ANCHOR];
export const ANCHOR_START = 6;
export const ANCHOR_PER_CORE = 2;

export const PLAYER = {
  half: 0.34,
  height: 1.75,
  eye: 1.5,
  walk: 6.4,
  sprint: 9.6,
  jump: 8.8,
  gravity: 27,
  maxFall: 42,
};

export const HEALTH_MAX = 3;
export const FLIP_MAX = 3;
export const FLIP_COOLDOWN = 0.35;
export const FLIP_RECHARGE = 4.5;
export const REACH = 6.5;
export const VOID_LOW = WORLD.yMin - 1.5;
export const VOID_HIGH = Y_TOP + 1.5;

// Two skies, one for the sunlit face and one for the underside: warm and open above, deep indigo and
// ember below, so a flip is a change of place and not only of direction.
export const SKY = {
  top: { top: 0x2a5c8f, bottom: 0xc2e8e8, fog: 0xa9d5d8, sun: 0xfff1cc, under: 0x8cd8ff },
  under: { top: 0x141b3d, bottom: 0xe39a68, fog: 0xc0927f, sun: 0xffc48a, under: 0x9a7cff },
};
