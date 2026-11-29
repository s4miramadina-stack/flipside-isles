// Which way is down. Gravity is the whole twist: one sign on the y axis that the diver, loose grit and
// the camera all read instead of assuming -y.
import { BLOCK, WORLD } from './config.js';

export function createGravity() {
  return { sign: 1 };
}

export function flipGravity(gravity) {
  gravity.sign *= -1;
  return gravity.sign;
}

/**
 * After a flip, loose grit falls toward the new floor. Blocks are dropped from the far side first
 * (the side the pull comes from) so a stack settles in order instead of overtaking itself. Grit that
 * leaves the world falls into the rift and is gone.
 */
export function settleGrit(world, sign) {
  const pull = -sign;
  const all = [];
  const yMax = WORLD.yMin + WORLD.sy;

  for (let y = WORLD.yMin; y < yMax; y += 1) {
    for (let z = 0; z < WORLD.sz; z += 1) {
      for (let x = 0; x < WORLD.sx; x += 1) {
        if (world.get(x, y, z) === BLOCK.GRIT) all.push([x, y, z]);
      }
    }
  }
  all.sort((a, b) => (pull > 0 ? b[1] - a[1] : a[1] - b[1]));

  let moved = 0;
  for (const [x, y, z] of all) {
    if (world.get(x, y, z) !== BLOCK.GRIT) continue;
    world.set(x, y, z, BLOCK.AIR);
    let ny = y;
    while (ny + pull >= WORLD.yMin && ny + pull < yMax && !world.solid(x, ny + pull, z)) ny += pull;
    const nextY = ny + pull;
    if (nextY < WORLD.yMin || nextY >= yMax) {
      moved += 1;
      continue;
    }
    world.set(x, ny, z, BLOCK.GRIT);
    if (ny !== y) moved += 1;
  }
  return moved;
}
