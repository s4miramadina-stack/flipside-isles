// The four scenes behind ?shot=start|flip|build|lose. Each stages the real game state - a genuine
// world from the seed, the real inverted ceiling, blocks actually in the grid - so a screenshot is a
// render of the game's own code, and the same seed always frames the same shot.
import { BLOCK, MODE, WORLD } from './config.js';
import { ceilingSpawn, surfaceSpawn } from './player.js';

function topAt(state, x, z) {
  if (x < 0 || z < 0 || x >= WORLD.sx || z >= WORLD.sz) return -999;
  return state.gen.mainTop[z * WORLD.sx + x];
}

function aimAt(state, target) {
  const eye = state.eye;
  const dx = target.x - eye.x;
  const dy = target.y - eye.y;
  const dz = target.z - eye.z;
  const flat = Math.hypot(dx, dz) || 1;
  state.player.yaw = Math.atan2(dx, dz);
  state.player.pitch = Math.atan2(dy * state.gravity.sign, flat);
}

/** A small shelter the diver raised: stone walls, brick quoins, a doorway, a moss roof light and a path. */
function raiseShelter(world, x, z, top) {
  // Clear the building plot so the shelter stands alone on open turf.
  for (let dz = -5; dz <= 5; dz += 1) {
    for (let dx = -5; dx <= 5; dx += 1) {
      for (let y = top + 1; y <= top + 8; y += 1) world.set(x + dx, y, z + dz, BLOCK.AIR);
    }
  }
  // Floor.
  for (let dz = -2; dz <= 2; dz += 1) {
    for (let dx = -2; dx <= 2; dx += 1) world.set(x + dx, top + 1, z + dz, BLOCK.STONE);
  }
  // Walls with a doorway on the near side, brick at every corner.
  for (let y = top + 2; y <= top + 4; y += 1) {
    for (let dz = -2; dz <= 2; dz += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        if (Math.abs(dx) !== 2 && Math.abs(dz) !== 2) continue;
        const corner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
        const door = dz === -2 && dx === 0 && y <= top + 3;
        if (door) continue;
        world.set(x + dx, y, z + dz, corner ? BLOCK.BRICK : BLOCK.STONE);
      }
    }
  }
  // Roof, with a glowing centre.
  for (let dz = -2; dz <= 2; dz += 1) {
    for (let dx = -2; dx <= 2; dx += 1) {
      const edge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
      world.set(x + dx, top + 5, z + dz, edge ? BLOCK.BRICK : BLOCK.MOSS);
    }
  }
  // Path from the doorway toward whoever is looking.
  for (let i = 3; i <= 8; i += 1) world.set(x, top + 1, z - i, i % 2 === 0 ? BLOCK.GRIT : BLOCK.STONE);
  world.set(x - 3, top + 2, z - 2, BLOCK.MOSS);
  world.set(x + 3, top + 2, z - 2, BLOCK.GRIT);
  world.set(x + 3, top + 3, z - 2, BLOCK.GRIT);
}

export function stageShot(name, state) {
  state.mode = MODE.PLAY;
  state.gravity.sign = 1;
  state.flip.charge = 2;
  state.flip.timer = 0;
  state.health = 3;
  state.selected = BLOCK.STONE;
  state.player = surfaceSpawn(state.gen.spawn.x - 0.5, state.gen.spawn.z - 0.5, state.gen.spawn.y - 1.001);
  state.player.yaw = 0.6;
  state.player.pitch = 0.05;
  state.time = 84;
  state.hit = null;

  if (name === 'start') {
    state.mode = MODE.TITLE;
    state.time = 0;
    state.player.yaw = 0.9;
    state.player.pitch = 0.06;
    return;
  }

  // The sunlit face holds half the score in every staged scene past the title.
  for (let i = 0; i < 4 && i < state.cores.length; i += 1) state.cores[i].taken = true;

  if (name === 'lose') {
    state.health = 0;
    state.time = 143;
    state.mode = MODE.LOST;
    state.player.pitch = -0.35;
    return;
  }

  if (name === 'flip') {
    state.gravity.sign = -1;
    state.flip.charge = 1;
    state.health = 2;
    // Stand near the ceiling's rim, looking back across at the sunlit island, so the frame holds the
    // inverted floor underfoot and the island it mirrors overhead.
    let rimX = state.gen.ceilingSpawn.x - 0.5;
    let rimZ = state.gen.ceilingSpawn.z - 0.5;
    for (let step = 0; step < 40; step += 1) {
      const angle = (step / 40) * Math.PI * 2;
      const x = Math.floor(32 + Math.cos(angle) * 13);
      const z = Math.floor(32 + Math.sin(angle) * 13);
      if (state.gen.ceilBottom[z * WORLD.sx + x] > -900) {
        rimX = x;
        rimZ = z;
        break;
      }
    }
    const rimBottom = state.gen.ceilBottom[rimZ * WORLD.sx + rimX];
    state.player = ceilingSpawn(rimX, rimZ, rimBottom < -900 ? state.gen.ceilingSpawn.y + 1.752 : rimBottom);
    state.eye = { x: state.player.x, y: state.player.y + 0.25, z: state.player.z };
    aimAt(state, { x: 32, y: 3, z: 32 });
    state.player.pitch = Math.min(0.42, Math.max(0.16, state.player.pitch));
    state.time = 118;
    return;
  }

  // build: a lookout raised over the island's crown, seen from the rim.
  const bx = Math.floor(state.gen.spawn.x);
  const bz = Math.floor(state.gen.spawn.z);
  const top = topAt(state, bx, bz);
  raiseShelter(state.world, bx, bz, top);
  state.cores[4].taken = true;

  let px = bx - 3;
  let pz = bz - 12;
  let spot = topAt(state, px, pz);
  if (spot < -900) {
    px = bx + 7;
    pz = bz + 6;
    spot = topAt(state, px, pz);
  }
  state.player.x = px + 0.5;
  state.player.z = pz + 0.5;
  state.player.y = Math.max(top, spot) + 1.001;
  state.time = 96;
  state.eye = { x: state.player.x, y: state.player.y + 1.5, z: state.player.z };
  aimAt(state, { x: bx + 0.5, y: top + 3.2, z: bz + 0.5 });
  state.player.pitch = Math.max(state.player.pitch, -0.18);
}
