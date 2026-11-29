// Flipside Isles' tuning and palette, all in one place: the voxel world's size, what each block is
// made of, how the diver moves, and how much flip charge a body can hold.

export const WORLD = { sx: 64, sy: 48, sz: 64, yMin: -8 };
export const Y_TOP = WORLD.yMin + WORLD.sy;
export const CEILING = 22;
export const STEP = 1 / 60;

export const MODE = {
  TITLE: 'title',
  PLAY: 'play',
  PAUSE: 'pause',
  LOST: 'lost',
  WON: 'won',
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
};

// colour is the base instance tint; jitter is how much each block's shade may drift, so a wall of
// stone reads as many stones rather than one flat colour.
export const BLOCKS = [
  null,
  { name: 'turf', color: 0x63c98f, jitter: 0.09, solid: true, breakable: true },
  { name: 'soil', color: 0x7a5b46, jitter: 0.1, solid: true, breakable: true },
  { name: 'stone', color: 0x6b7385, jitter: 0.12, solid: true, breakable: true },
  { name: 'grit', color: 0xdbab63, jitter: 0.1, solid: true, breakable: true },
  { name: 'wood', color: 0x9a6039, jitter: 0.08, solid: true, breakable: true },
  { name: 'moss', color: 0x4fd8c4, jitter: 0.14, solid: true, breakable: true },
  { name: 'brick', color: 0x9b74d8, jitter: 0.1, solid: true, breakable: true },
  { name: 'ore', color: 0xffc857, jitter: 0.05, solid: true, breakable: true, givesFlip: true },
];

export const HOTBAR = [BLOCK.TURF, BLOCK.GRIT, BLOCK.STONE, BLOCK.MOSS];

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
export const CORE_COUNT = 8;
export const REACH = 6.5;
export const VOID_LOW = WORLD.yMin - 1.5;
export const VOID_HIGH = Y_TOP + 1.5;

export const SUN_COLOR = 0xfff0c9;
export const SKY_TOP = 0x1b2f5c;
export const SKY_BOTTOM = 0x8fd7d2;
export const FOG_COLOR = 0x8fc7cf;
