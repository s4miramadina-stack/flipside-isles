// What survives a flip. The islands are old rock and never move; anything the diver placed is only as
// good as its anchor. On a flip, every placed cell that cannot be walked through six faces back to an
// Anchor Stone comes loose and falls toward the new down, dropping for 0.4 s on its way.
import { BLOCK, WORLD } from './config.js';

export const CONNECT_CAP = 400;

function indexOf(x, y, z) {
  return ((y - WORLD.yMin) * WORLD.sz + z) * WORLD.sx + x;
}

/**
 * The placed cells still tied to an anchor, by a 6-neighbour flood fill bounded to CONNECT_CAP cells.
 * Returns { held, count }: a byte map and how many placed cells it covers.
 */
export function anchoredCells(world) {
  const { sx, sy, sz, yMin } = WORLD;
  const held = new Uint8Array(sx * sy * sz);
  const queue = [];
  let count = 0;

  for (let y = yMin; y < yMin + sy; y += 1) {
    for (let z = 0; z < sz; z += 1) {
      for (let x = 0; x < sx; x += 1) {
        if (world.get(x, y, z) !== BLOCK.ANCHOR || !world.isPlaced(x, y, z)) continue;
        const at = indexOf(x, y, z);
        if (!held[at]) {
          held[at] = 1;
          count += 1;
          queue.push(x, y, z);
        }
      }
    }
  }

  const around = [
    [1, 0, 0],
    [-1, 0, 0],
    [0, 1, 0],
    [0, -1, 0],
    [0, 0, 1],
    [0, 0, -1],
  ];
  let head = 0;
  while (head < queue.length && count < CONNECT_CAP) {
    const x = queue[head];
    const y = queue[head + 1];
    const z = queue[head + 2];
    head += 3;
    for (const [dx, dy, dz] of around) {
      const nx = x + dx;
      const ny = y + dy;
      const nz = z + dz;
      if (!world.isPlaced(nx, ny, nz)) continue;
      const at = indexOf(nx, ny, nz);
      if (held[at]) continue;
      held[at] = 1;
      count += 1;
      queue.push(nx, ny, nz);
      if (count >= CONNECT_CAP) break;
    }
  }
  return { held, count };
}

/**
 * Flip the built world over: loose placed blocks fall toward the new down (-sign), anchored ones stay.
 * Returns the drop animations (origin and landing cell for each moved block), the loose count and how
 * many placed blocks held on.
 */
export function settlePlaced(world, sign) {
  const { sx, sy, sz, yMin } = WORLD;
  const { held, count } = anchoredCells(world);
  const down = -sign;
  const loose = [];

  for (let y = yMin; y < yMin + sy; y += 1) {
    for (let z = 0; z < sz; z += 1) {
      for (let x = 0; x < sx; x += 1) {
        if (!world.isPlaced(x, y, z)) continue;
        if (held[indexOf(x, y, z)]) continue;
        loose.push([x, y, z]);
      }
    }
  }

  loose.sort((a, b) => (down > 0 ? b[1] - a[1] : a[1] - b[1]));

  const drops = [];
  let gone = 0;
  for (const [x, y, z] of loose) {
    const id = world.get(x, y, z);
    if (id === BLOCK.AIR) continue;
    world.set(x, y, z, BLOCK.AIR);
    let ny = y;
    while (ny + down >= yMin && ny + down < yMin + sy && !world.solid(x, ny + down, z)) ny += down;
    // One step past the last free cell: if that is outside the world, the block is gone.
    if (ny + down < yMin || ny + down >= yMin + sy) {
      gone += 1;
      continue;
    }
    world.place(x, ny, z, id);
    if (ny !== y) drops.push({ id, x0: x + 0.5, y0: y + 0.5, z0: z + 0.5, x1: x + 0.5, y1: ny + 0.5, z1: z + 0.5 });
  }

  return { drops, fallen: loose.length, gone, held: count };
}
