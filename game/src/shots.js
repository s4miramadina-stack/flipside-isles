// The scenes behind ?shot=start|cover|build|win|lose. Each stages the real game state — a genuine
// world from the seed, real placed blocks with provenance, real drops, the real rift — so a screenshot
// is a render of the game's own code, and the same seed always frames the same shot.
import { BLOCK, BLOCKS, MODE, WORLD } from './config.js';
import { surfaceSpawn } from './player.js';

const sx = WORLD.sx;

function topAt(state, x, z) {
  if (x < 0 || z < 0 || x >= WORLD.sx || z >= WORLD.sz) return -999;
  return state.gen.mainTop[z * sx + x];
}

function eyeHeight(state) {
  return state.gravity.sign > 0 ? 1.5 : 0.25;
}

function aimAt(state, target) {
  const player = state.player;
  const eyeY = player.y + eyeHeight(state);
  const dx = target.x - player.x;
  const dy = target.y - eyeY;
  const dz = target.z - player.z;
  const flat = Math.hypot(dx, dz) || 1;
  player.yaw = Math.atan2(dx, dz);
  player.pitch = Math.atan2(dy * state.gravity.sign, flat);
}

function base(state) {
  state.mode = MODE.PLAY;
  state.gravity.sign = 1;
  state.world.setGravity(1);
  state.flip.charge = 2;
  state.flip.timer = 0;
  state.health = 3;
  state.selected = BLOCK.STONE;
  state.player = surfaceSpawn(state.gen.spawn.x - 0.5, state.gen.spawn.z - 0.5, state.gen.spawn.y - 1.001);
  state.player.yaw = 0.6;
  state.player.pitch = 0.05;
  state.time = 0;
  state.remaining = state.plan.timeLimit;
  state.hit = null;
  state.found = 0;
  state.anchors = 6;
  state.fixedEye = false;
  state.rollHold = null;
  state.drops = [];
  state.rift = { amount: 0, sign: 1, rate: 0.4, danger: 0 };
  state.caption = '';
  state.shotToast = '';
  state.score.total = 0;
}

function markTaken(state, count) {
  for (let i = 0; i < count && i < state.cores.length; i += 1) state.cores[i].taken = true;
  state.found = count;
}

/** A placed run of blocks, marked as the player's work so the anchor rules would apply to it. */
function placeRun(state, points, id) {
  for (const [x, y, z] of points) {
    if (!state.world.inBounds(x, y, z)) continue;
    state.world.place(x, y, z, id);
  }
}

/** Stage a loose block frozen mid-fall from `y0` toward `y1` (0.4 s after the flip). */
function stageDrop(state, x, y0, z, y1, id, age) {
  state.drops.push({
    id,
    x0: x + 0.5,
    y0: y0 + 0.5,
    z0: z + 0.5,
    x1: x + 0.5,
    y1: y1 + 0.5,
    z1: z + 0.5,
    age,
    color: BLOCKS[id].color,
  });
}

export function stageShot(name, state) {
  base(state);

  if (name === 'start') {
    state.mode = MODE.TITLE;
    state.player.yaw = 0.9;
    state.player.pitch = 0.06;
    state.score.total = 0;
    return;
  }

  if (name === 'cover') {
    // Caught halfway through the turn: an anchored walkway holds on one side, loose placements are
    // already flying toward the new ceiling on the other, and the rift glows below the island.
    markTaken(state, 5);
    state.score.total = 1200;
    state.score.cores = 5;
    state.best = Math.max(state.best, 980);
    state.health = 2;
    state.anchors = 4;
    state.flip.charge = 1;
    state.remaining = 108;
    state.time = state.plan.timeLimit - state.remaining;
    state.rollHold = Math.PI * 0.22;
    state.fixedEye = true;
    state.eye = { x: 32.5, y: 13, z: -10 };
    state.look = { x: 0, y: -0.02, z: 1 };
    state.player = surfaceSpawn(state.gen.spawn.x - 0.5, state.gen.spawn.z - 0.5, state.gen.spawn.y - 1.001);

    // An anchored amber span in the foreground's left, holding against the turn.
    const bz = 6;
    for (let i = 0; i <= 7; i += 1) {
      const x = 38 + i;
      const y = 10 + (i >= 5 ? 1 : 0);
      placeRun(state, [[x, y, bz]], BLOCK.ANCHOR);
    }

    // Seven loose placements falling UP toward the ceiling, off the camera's right.
    for (let i = 0; i < 7; i += 1) {
      const x = 24 + (i % 3);
      const z = 4 + Math.floor(i / 3) * 2;
      stageDrop(state, x, 7 + (i % 3), z, 14 + (i % 4), i % 2 === 0 ? BLOCK.STONE : BLOCK.MOSS, 0.1 + i * 0.035);
    }

    // The rift front just under the island, so the glow sits beneath the anchored span.
    state.rift = { amount: 10.5, sign: 1, rate: 0.4, danger: 0.82 };
    state.shotToast = 'GRAVITY FLIPPED - 7 loose blocks fell UP';
    state.caption = 'FLIPSIDE ISLES - flip gravity; only anchored builds survive';
    return;
  }

  if (name === 'build') {
    // The player is raising an anchored stair-bridge toward one of the floating void cores.
    state.selected = BLOCK.ANCHOR;
    state.anchors = 4;
    state.health = 3;
    state.flip.charge = 2;
    state.found = 2;
    markTaken(state, 2);
    state.score.total = 420;
    state.score.cores = 2;
    state.remaining = 97;
    state.time = state.plan.timeLimit - state.remaining;

    const core = state.cores.find((c) => c.kind === 'void') ?? state.cores[0];
    const spawnX = Math.floor(state.gen.spawn.x);
    const spawnZ = Math.floor(state.gen.spawn.z);
    const toward = Math.atan2(core.x - (spawnX + 0.5), core.z - (spawnZ + 0.5));
    const ux = Math.sin(toward);
    const uz = Math.cos(toward);
    // A floating anchored span reaching for the core: anchor pair at the near end, then stone.
    const startX = core.x - ux * 7;
    const startZ = core.z - uz * 7;
    const startY = core.y - 1;
    const pts = [];
    for (let i = 0; i < 6; i += 1) {
      pts.push([Math.floor(startX + ux * i), Math.floor(startY + Math.floor(i / 2)), Math.floor(startZ + uz * i)]);
    }
    placeRun(state, [pts[0], pts[1]], BLOCK.ANCHOR);
    for (let i = 2; i < pts.length; i += 1) placeRun(state, [pts[i]], i === 5 ? BLOCK.BRICK : BLOCK.STONE);
    const rimX = Math.floor(32 + ux * 15.5);
    const rimZ = Math.floor(32 + uz * 15.5);
    const rimTop = topAt(state, rimX, rimZ);
    state.player = surfaceSpawn(rimX, rimZ, rimTop > -900 ? rimTop : startY - 2);
    state.player.yaw = toward;
    aimAt(state, { x: core.x, y: core.y, z: core.z });
    // Watch the span from behind and off its flank, island far below.
    const sideX = -uz;
    const sideZ = ux;
    state.fixedEye = true;
    state.eye = {
      x: startX - ux * 5 + sideX * 4,
      y: startY + 3.5,
      z: startZ - uz * 5 + sideZ * 4,
    };
    state.look = { x: core.x - state.eye.x, y: core.y - 1 - state.eye.y, z: core.z - state.eye.z };
    state.hit = null;
    return;
  }

  if (name === 'win') {
    markTaken(state, state.cores.length);
    state.score.total = 1840;
    state.score.cores = state.total;
    state.score.held = 14;
    state.remaining = 48;
    state.time = state.plan.timeLimit - state.remaining;
    state.health = 3;
    state.best = Math.max(state.best, 2180);
    state.mode = MODE.CLEAR;
    state.lastClear = {
      level: state.level,
      score: 1840,
      best: 2180,
      found: state.total,
      total: state.total,
      remaining: 48,
      time: state.time,
      stars: 3,
      timeBonus: 240,
      held: 14,
      newBest: false,
    };
    // Look across the sunlit isle from a rim, so the panel stays translucent over the world.
    state.player.yaw = 2.2;
    state.player.pitch = 0.12;
    return;
  }

  // lose: the rift has climbed over the island.
  state.gravity.sign = 1;
  state.world.setGravity(1);
  markTaken(state, 4);
  state.score.total = 840;
  state.score.cores = 4;
  state.health = 0;
  state.remaining = 43;
  state.time = state.plan.timeLimit - state.remaining;
  state.best = Math.max(state.best, 2180);
  state.rift = { amount: 11.5, sign: 1, rate: 0.4, danger: 1 };
  state.mode = MODE.LOST;
  state.lostSummary = {
    reason: 'rift',
    found: 4,
    total: state.total,
    time: state.time,
    level: state.level,
    remaining: state.remaining,
    score: 840,
    best: state.best,
  };
  state.player = surfaceSpawn(state.gen.spawn.x - 0.5, state.gen.spawn.z - 0.5, state.gen.spawn.y - 1.001);
  state.player.pitch = -0.42;
  state.player.yaw = 0.9;
  // Watch the glow close over the isle from above.
  state.fixedEye = true;
  state.eye = { x: state.gen.spawn.x + 9, y: 17, z: state.gen.spawn.z + 13 };
  state.look = { x: state.gen.spawn.x - state.eye.x, y: 2 - state.eye.y, z: state.gen.spawn.z - state.eye.z };
}
