// The voxel world itself: a flat grid of block ids, the solid test the diver and the camera ray lean
// on, and a DDA raycast that names the block under the crosshair and the face it was hit on.
import { BLOCK, BLOCKS, WORLD } from './config.js';

export function createWorld() {
  const blocks = new Uint8Array(WORLD.sx * WORLD.sy * WORLD.sz);
  const floorY = WORLD.yMin;

  function index(x, y, z) {
    return ((y - floorY) * WORLD.sz + z) * WORLD.sx + x;
  }

  function inBounds(x, y, z) {
    return x >= 0 && x < WORLD.sx && z >= 0 && z < WORLD.sz && y >= floorY && y < floorY + WORLD.sy;
  }

  function get(x, y, z) {
    if (!inBounds(x, y, z)) return BLOCK.AIR;
    return blocks[index(x, y, z)];
  }

  function set(x, y, z, id) {
    if (!inBounds(x, y, z)) return;
    blocks[index(x, y, z)] = id;
  }

  function solid(x, y, z) {
    const id = get(x, y, z);
    return id !== BLOCK.AIR && BLOCKS[id].solid;
  }

  function solidId(x, y, z) {
    return get(x, y, z);
  }

  return { blocks, extent: WORLD, get, set, solid, solidId, inBounds };
}

/**
 * Walk the grid from `origin` along the unit-ish vector `dir` and return the first solid block, with
 * the axis and sign of the face the ray entered. Grading the slabs per axis keeps it exact even when
 * the ray starts a hair from a block boundary.
 */
export function raycast(world, origin, dir, maxDist) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);

  const stepX = dir.x > 0 ? 1 : dir.x < 0 ? -1 : 0;
  const stepY = dir.y > 0 ? 1 : dir.y < 0 ? -1 : 0;
  const stepZ = dir.z > 0 ? 1 : dir.z < 0 ? -1 : 0;

  const tDeltaX = stepX === 0 ? Infinity : Math.abs(1 / dir.x);
  const tDeltaY = stepY === 0 ? Infinity : Math.abs(1 / dir.y);
  const tDeltaZ = stepZ === 0 ? Infinity : Math.abs(1 / dir.z);

  const fracX = origin.x - x;
  const fracY = origin.y - y;
  const fracZ = origin.z - z;

  let tMaxX = stepX === 0 ? Infinity : stepX > 0 ? (1 - fracX) * tDeltaX : fracX * tDeltaX;
  let tMaxY = stepY === 0 ? Infinity : stepY > 0 ? (1 - fracY) * tDeltaY : fracY * tDeltaY;
  let tMaxZ = stepZ === 0 ? Infinity : stepZ > 0 ? (1 - fracZ) * tDeltaZ : fracZ * tDeltaZ;

  let nx = 0;
  let ny = 0;
  let nz = 0;

  for (let guard = 0; guard < 256; guard += 1) {
    if (world.solidId(x, y, z) !== 0) return { x, y, z, nx, ny, nz, id: world.solidId(x, y, z) };
    if (tMaxX <= tMaxY && tMaxX <= tMaxZ) {
      if (tMaxX > maxDist) return null;
      x += stepX;
      tMaxX += tDeltaX;
      nx = -stepX;
      ny = 0;
      nz = 0;
    } else if (tMaxY <= tMaxZ) {
      if (tMaxY > maxDist) return null;
      y += stepY;
      tMaxY += tDeltaY;
      nx = 0;
      ny = -stepY;
      nz = 0;
    } else {
      if (tMaxZ > maxDist) return null;
      z += stepZ;
      tMaxZ += tDeltaZ;
      nx = 0;
      ny = 0;
      nz = -stepZ;
    }
    if (Math.min(tMaxX, tMaxY, tMaxZ) > maxDist) return null;
  }
  return null;
}
