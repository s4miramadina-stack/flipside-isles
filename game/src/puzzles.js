// The three puzzles only a flip can solve. Underside cores hang where no floor reaches; a phaseglass
// bridge is solid only while gravity is turned over; and an embergrit plug falls away when the world
// turns, opening a vault in the ceiling's underside. Each one carries the one-line hint shown the first
// time a player meets it.
import { BLOCK, WORLD } from './config.js';

export const HINTS = {
  underside: 'Some cores hang under the ceiling · press F and fall upward to them',
  void: 'Two cores float between the isles · anchor a bridge out to them or it falls',
  bridge: 'Phaseglass is solid only upside down · flip to walk the span',
  grit: 'Embergrit plugs the vault · flip and it falls away, opening the way',
};

/** The first hint a player has not seen yet, in the order the puzzles are introduced. */
export function hintFor(type) {
  return HINTS[type] ?? '';
}

/**
 * Replace a patch of the ceiling with a deliberate ruin: a flat slab, a moat ring, and a 3x3 pillar in
 * the middle holding a core. Phaseglass planks are the only way across, and they are solid only while
 * gravity is turned over. The patch is 9x9 (reach 4) when the rock allows it, else 7x7 (reach 3).
 * Returns the core point, or null when there is no room here.
 */
export function buildBridgePuzzle(world, gen, ax, az, reach = 4) {
  const sx = WORLD.sx;
  const bottom = gen.ceilBottom[az * sx + ax];
  if (bottom < -900 || reach < 3) return null;
  const ringMin = reach - 2;
  const ringMax = reach - 1;

  // The ruin may bridge a skylight: cells outside the island are simply built into the slab, so every
  // seed can carry a bridge even when its ceiling is full of holes.
  for (let dz = -reach; dz <= reach; dz += 1) {
    for (let dx = -reach; dx <= reach; dx += 1) {
      const x = ax + dx;
      const z = az + dz;
      if (x < 1 || z < 1 || x >= WORLD.sx - 1 || z >= WORLD.sz - 1) return null;
      const cheb = Math.max(Math.abs(dx), Math.abs(dz));
      for (let y = bottom - 3; y <= bottom + 6; y += 1) world.set(x, y, z, BLOCK.AIR);
      if (cheb >= ringMin && cheb <= ringMax) {
        gen.ceilBottom[z * sx + x] = -900;
        continue;
      }
      // A flat slab, its underside turf, with runebrick at the outer corners.
      const corner = cheb === reach && Math.abs(dx) === reach && Math.abs(dz) === reach;
      for (let y = bottom; y <= bottom + 3; y += 1) {
        const id = y === bottom ? BLOCK.TURF : y === bottom + 1 ? BLOCK.SOIL : corner ? BLOCK.BRICK : BLOCK.STONE;
        world.set(x, y, z, id);
      }
      gen.ceilBottom[z * sx + x] = bottom;
      gen.ceilTop[z * sx + x] = Math.max(gen.ceilTop[z * sx + x] ?? bottom, bottom + 3);
    }
  }

  // The span: phaseglass planks laid across the northern moat.
  for (let dz = -ringMax; dz <= -ringMin; dz += 1) world.set(ax, bottom, az + dz, BLOCK.BRIDGE);

  return { x: ax + 0.5, y: bottom - 1.8, z: az + 0.5, kind: 'bridge' };
}

/**
 * Carve a sealed vault into the ceiling's underside, its mouth plugged with two blocks of embergrit
 * under a vent through the slab. Flipping drops the grit up and out through the vent, so the vault is
 * open only after a turn of gravity. Returns the core point, or null when the rock is too thin here.
 */
export function buildVaultPuzzle(world, gen, ax, az) {
  const sx = WORLD.sx;
  const bottom = gen.ceilBottom[az * sx + ax];
  if (bottom < -900) return null;

  // Mouth, one-cell corridor, and a 3x3 room, all carved at the same two layers.
  const cells = [];
  for (let x = ax; x <= ax + 4; x += 1) {
    const zs = x <= ax + 1 ? [az] : [az - 1, az, az + 1];
    for (const z of zs) cells.push([x, z]);
  }
  for (const [x, z] of cells) {
    if (x < 1 || z < 1 || x >= WORLD.sx - 1 || z >= WORLD.sz - 1) return null;
    const floor = gen.ceilBottom[z * sx + x];
    const roof = gen.ceilTop[z * sx + x];
    if (floor < -900 || floor > bottom || roof < bottom + 2) return null;
  }

  for (const [x, z] of cells) {
    world.set(x, bottom, z, BLOCK.AIR);
    world.set(x, bottom + 1, z, BLOCK.AIR);
  }

  // Runebrick frames the mouth so the vault reads as made, not mined.
  for (let y = bottom; y <= bottom + 1; y += 1) {
    world.set(ax, y, az - 1, BLOCK.BRICK);
    world.set(ax, y, az + 1, BLOCK.BRICK);
  }

  // The vent above the mouth: open to the sky, so grit released upward leaves the world.
  const roofY = gen.ceilTop[az * sx + ax];
  for (let y = bottom + 2; y <= roofY; y += 1) world.set(ax, y, az, BLOCK.AIR);

  // The plug.
  world.set(ax, bottom, az, BLOCK.GRIT);
  world.set(ax, bottom + 1, az, BLOCK.GRIT);

  return { x: ax + 3 + 0.5, y: bottom + 0.7, z: az + 0.5, kind: 'grit' };
}
