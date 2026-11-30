// World generation for Flipside Isles. Two landmasses share one seed: a main island floating in the
// open air, and above it a ceiling island grown upside down, its walkable face pointing at the main
// island. Skylights punched through the ceiling, ruins on both faces, wood on the top and glide
// crystals hanging under the ceiling give each seed its own shape and its own route. A level's plan
// adds more hanging cores, a phaseglass bridge only gravity can turn solid, and a grit-plugged vault.
import { BLOCK, CEILING, WORLD, Y_TOP } from './config.js';
import { createNoise, createRandom } from './random.js';
import { buildBridgePuzzle, buildVaultPuzzle } from './puzzles.js';

const CENTER_X = 32;
const CENTER_Z = 32;

function cheb(ax, az, bx, bz) {
  return Math.max(Math.abs(ax - bx), Math.abs(az - bz));
}

export function generateIsland(world, seed, plan = { cores: 8, bridge: false, vault: false }) {
  const noise = createNoise(seed ^ 0x517e2a);
  const random = createRandom(seed ^ 0x2f6b91);
  const sx = WORLD.sx;
  const sz = WORLD.sz;
  const yMax = WORLD.yMin + WORLD.sy;
  const mainTop = new Int16Array(sx * sz).fill(-999);
  const mainBottom = new Int16Array(sx * sz).fill(-999);
  const ceilBottom = new Int16Array(sx * sz).fill(-999);
  const ceilTop = new Int16Array(sx * sz).fill(-999);

  // --- Main island: a ragged disc with hills, a thin rim and a deep rock underside. ---
  for (let z = 0; z < sz; z += 1) {
    for (let x = 0; x < sx; x += 1) {
      const dx = x + 0.5 - CENTER_X;
      const dz = z + 0.5 - CENTER_Z;
      const dist = Math.hypot(dx, dz);
      const edge = 17.5 + (noise(x * 0.11, z * 0.11) - 0.5) * 8;
      if (dist > edge) continue;
      const shore = Math.max(0, 1 - dist / edge);
      const top = Math.round(1.4 + noise(x * 0.15 + 11, z * 0.15 - 4) * 3.6 + shore * 1.4);
      const depth = Math.round(2.5 + shore * 8.5 + noise(x * 0.21 + 31, z * 0.21 + 17) * 2.8);
      const bottom = Math.max(WORLD.yMin + 1, top - depth);
      for (let y = bottom; y <= top; y += 1) {
        let id = BLOCK.STONE;
        if (y === top) id = BLOCK.TURF;
        else if (y > top - 3) id = BLOCK.SOIL;
        else if (y === bottom && random() < 0.16) id = BLOCK.MOSS;
        else if (random() < 0.022) id = BLOCK.ORE;
        world.set(x, y, z, id);
      }
      mainTop[z * sx + x] = top;
      mainBottom[z * sx + x] = bottom;
      // Shoreline dunes of grit: these are the blocks that fall when the world is turned over.
      if (shore < 0.24 && random() < 0.5) {
        for (let y = top + 1; y <= top + 1 + Math.floor(random() * 3); y += 1) world.set(x, y, z, BLOCK.GRIT);
      }
    }
  }

  // --- Ceiling island: the same disc mirrored, its floor the bottom of the slab, with skylights. ---
  for (let z = 0; z < sz; z += 1) {
    for (let x = 0; x < sx; x += 1) {
      const dx = x + 0.5 - CENTER_X;
      const dz = z + 0.5 - CENTER_Z;
      const dist = Math.hypot(dx, dz);
      const edge = 15 + (noise(x * 0.13 + 57, z * 0.13 + 23) - 0.5) * 7;
      if (dist > edge) continue;
      const hole = noise(x * 0.22 + 70, z * 0.22 + 9) > 0.655 && dist > 3.5;
      if (hole) continue;
      const sag = Math.round(noise(x * 0.18 + 5, z * 0.18 + 61) * 3.2);
      const bottom = CEILING - sag;
      const thickness = 3 + Math.round(noise(x * 0.27 + 44, z * 0.27 + 88) * 3);
      const top = Math.min(yMax - 1, bottom + thickness);
      for (let y = bottom; y <= top; y += 1) {
        let id = BLOCK.STONE;
        if (y === bottom) id = random() < 0.2 ? BLOCK.MOSS : BLOCK.TURF;
        else if (y < bottom + 3) id = BLOCK.SOIL;
        else if (random() < 0.03) id = BLOCK.ORE;
        world.set(x, y, z, id);
      }
      ceilBottom[z * sx + x] = bottom;
      ceilTop[z * sx + x] = top;
    }
  }

  // --- Hanging rock spires under the main island, so its underside reads as torn rock with
  // glowmoss in the cracks rather than a smooth green cake. ---
  for (let z = 0; z < sz; z += 1) {
    for (let x = 0; x < sx; x += 1) {
      const bottom = mainBottom[z * sx + x];
      if (bottom < -900) continue;
      const reach = noise(x * 0.34 + 91, z * 0.34 + 13);
      if (reach < 0.68) continue;
      const length = 1 + Math.floor((reach - 0.68) * 14);
      for (let i = 1; i <= length; i += 1) {
        if (bottom - i <= WORLD.yMin) break;
        world.set(x, bottom - i, z, i === length && i > 1 ? BLOCK.MOSS : BLOCK.STONE);
      }
    }
  }

  // --- Driftwood on the main island: short trunks with a mossy crown. ---
  const woodSites = [];
  for (let i = 0; i < 7; i += 1) {
    const angle = random() * Math.PI * 2;
    const radius = 5 + random() * 9;
    const x = Math.floor(CENTER_X + Math.cos(angle) * radius);
    const z = Math.floor(CENTER_Z + Math.sin(angle) * radius);
    const top = mainTop[z * sx + x];
    if (top < -900) continue;
    let tall = false;
    for (const [wx, wz] of woodSites) if (Math.hypot(wx - x, wz - z) < 3) tall = true;
    if (tall) continue;
    woodSites.push([x, z]);
    const height = 3 + Math.floor(random() * 3);
    for (let y = top + 1; y <= top + height; y += 1) {
      world.set(x, y, z, y === top + height ? BLOCK.MOSS : BLOCK.WOOD);
    }
  }

  // --- Ruins: a brick arch on each face, a landmark worth walking to. ---
  const ruins = [];
  for (let i = 0; i < 3; i += 1) {
    const angle = 0.5 + (i * Math.PI * 2) / 3 + random() * 0.5;
    const radius = 7 + random() * 6;
    const x = Math.floor(CENTER_X + Math.cos(angle) * radius);
    const z = Math.floor(CENTER_Z + Math.sin(angle) * radius);
    const top = mainTop[z * sx + x];
    if (top < -900) continue;
    for (let dx = -1; dx <= 1; dx += 2) {
      world.set(x + dx, top + 1, z, BLOCK.BRICK);
      world.set(x + dx, top + 2, z, BLOCK.BRICK);
    }
    for (let dx = -2; dx <= 2; dx += 1) world.set(x + dx, top + 3, z, BLOCK.BRICK);
    ruins.push({ x: x + 0.5, y: top + 1, z: z + 0.5 });
  }

  // --- Spawn: a crowned column with ceiling overhead, so the first flip lands on the inverted isle. ---
  let spawnX = CENTER_X;
  let spawnZ = CENTER_Z;
  let bestTop = -999;
  let bestScore = -Infinity;
  for (let z = CENTER_Z - 5; z <= CENTER_Z + 5; z += 1) {
    for (let x = CENTER_X - 5; x <= CENTER_X + 5; x += 1) {
      const top = mainTop[z * sx + x];
      if (top < -900) continue;
      const sheltered = ceilBottom[z * sx + x] > -900;
      const score = top + (sheltered ? 1000 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestTop = top;
        spawnX = x;
        spawnZ = z;
      }
    }
  }

  // Clear a small stage above the spawn so the first view is the isles, not a ruin wall.
  for (let dz = -2; dz <= 2; dz += 1) {
    for (let dx = -2; dx <= 2; dx += 1) {
      for (let y = bestTop + 1; y <= bestTop + 6; y += 1) world.set(spawnX + dx, y, spawnZ + dz, BLOCK.AIR);
    }
  }

  // --- Puzzle set pieces. The bridge is placed first, then the vault in ceiling away from it. ---
  const puzzles = [];
  let bridgeCore = null;
  let vaultCore = null;
  let bridgeAnchor = null;

  function patchIsCeiling(ax, az, reach) {
    for (let dz = -reach; dz <= reach; dz += 1) {
      for (let dx = -reach; dx <= reach; dx += 1) {
        const x = ax + dx;
        const z = az + dz;
        if (x < reach || z < reach || x >= sx - reach || z >= sz - reach) return false;
        if (ceilBottom[z * sx + x] < -900) return false;
      }
    }
    return true;
  }

  if (plan.bridge) {
    // Prefer an intact 9x9 patch, then an intact 7x7, and finally any stretch of ceiling: every isle
    // from the second on carries a phaseglass span, even when seed's skylights leave no clean patch.
    for (let pass = 0; pass < 3 && !bridgeCore; pass += 1) {
      const reach = pass === 0 ? 4 : 3;
      const candidates = [];
      for (let z = reach + 2; z < sz - reach - 2; z += 1) {
        for (let x = reach + 2; x < sx - reach - 2; x += 1) {
          if (Math.hypot(x - spawnX, z - spawnZ) < 7) continue;
          if (pass < 2 ? !patchIsCeiling(x, z, reach) : ceilBottom[z * sx + x] < -900) continue;
          candidates.push([x, z]);
        }
      }
      if (candidates.length === 0) continue;
      const [ax, az] = candidates[Math.floor(random() * candidates.length)];
      bridgeCore = buildBridgePuzzle(world, { ceilBottom, ceilTop }, ax, az, reach);
      if (bridgeCore) {
        bridgeAnchor = { x: ax, z: az };
        puzzles.push({ type: 'bridge', x: ax + 0.5, y: bridgeCore.y, z: az + 0.5 });
        replantCeiling(ceilBottom, ceilTop, sx, world);
      }
    }
  }

  if (plan.vault) {
    const candidates = [];
    for (let z = 8; z < sz - 8; z += 1) {
      for (let x = 8; x < sx - 8; x += 1) {
        if (Math.hypot(x - spawnX, z - spawnZ) < 6) continue;
        if (bridgeAnchor && cheb(x, z, bridgeAnchor.x, bridgeAnchor.z) < 7) continue;
        const bottom = ceilBottom[z * sx + x];
        if (bottom < -900 || bottom + 3 > yMax) continue;
        let fits = true;
        for (let dx = 0; dx <= 4 && fits; dx += 1) {
          const zs = dx <= 1 ? [0] : [-1, 0, 1];
          for (const dz of zs) {
            const cx = x + dx;
            const cz = z + dz;
            if (cx < 1 || cz < 1 || cx >= sx - 1 || cz >= sz - 1) {
              fits = false;
              break;
            }
            const floor = ceilBottom[cz * sx + cx];
            const roof = ceilTop[cz * sx + cx];
            if (floor < -900 || floor > bottom || roof < bottom + 2) {
              fits = false;
              break;
            }
          }
        }
        if (fits) candidates.push([x, z]);
      }
    }
    if (candidates.length > 0) {
      const [ax, az] = candidates[Math.floor(random() * candidates.length)];
      vaultCore = buildVaultPuzzle(world, { ceilBottom, ceilTop }, ax, az);
      if (vaultCore) puzzles.push({ type: 'grit', x: vaultCore.x, y: vaultCore.y, z: vaultCore.z });
    }
  }

  const puzzleCores = [bridgeCore, vaultCore].filter(Boolean);

  // --- Cores: the island's own share on the sunlit face, the rest hanging under the ceiling. ---
  const avoid = puzzles.map((p) => ({ x: p.x, z: p.z, r: 3.2 }));
  function farEnough(list, x, z, radius = 2.6) {
    for (const core of list) if (Math.hypot(core.x - (x + 0.5), core.z - (z + 0.5)) < radius) return false;
    for (const spot of avoid) if (Math.hypot(spot.x - (x + 0.5), spot.z - (z + 0.5)) < spot.r) return false;
    return true;
  }

  const puzzleCount = puzzleCores.length;
  // Two cores float in the open air between the islands. There is no natural path to them: reaching one
  // means raising an anchored bridge out from a rim, or the whole span drops on the next flip.
  const voidGoal = 2;
  const sunGoal = Math.max(2, Math.round((plan.cores - puzzleCount - voidGoal) * 0.5));
  const skyGoal = Math.max(2, plan.cores - puzzleCount - voidGoal - sunGoal);

  const sunCores = [];
  for (let attempt = 0; sunCores.length < sunGoal && attempt < 500; attempt += 1) {
    const angle = attempt < sunGoal * 3 ? 0.8 + (attempt * Math.PI) / 2 + random() * 0.35 : random() * Math.PI * 2;
    const radius = 4 + random() * 11;
    const x = Math.floor(CENTER_X + Math.cos(angle) * radius);
    const z = Math.floor(CENTER_Z + Math.sin(angle) * radius);
    const top = mainTop[z * sx + x];
    if (top < -900) continue;
    if (Math.hypot(x - spawnX, z - spawnZ) < 2.2) continue;
    if (!farEnough(sunCores, x, z)) continue;
    sunCores.push({ x: x + 0.5, y: top + 1.9, z: z + 0.5, kind: 'sun' });
  }

  const skyCores = [];
  for (let attempt = 0; skyCores.length < skyGoal && attempt < 700; attempt += 1) {
    const angle = random() * Math.PI * 2;
    const radius = 3 + random() * 10;
    const x = Math.floor(CENTER_X + Math.cos(angle) * radius);
    const z = Math.floor(CENTER_Z + Math.sin(angle) * radius);
    const bottom = ceilBottom[z * sx + x];
    if (bottom < -900) continue;
    if (!farEnough(skyCores, x, z)) continue;
    if (!farEnough(puzzleCores.map((p) => ({ x: p.x - 0.5, z: p.z - 0.5 })), x, z, 3)) continue;
    skyCores.push({ x: x + 0.5, y: bottom - 1.8, z: z + 0.5, kind: 'underside' });
  }

  // Last resort: fill any still-open slots from the widest available ground, ignoring spacing.
  for (let z = 2; z < sz - 2 && sunCores.length < sunGoal; z += 3) {
    for (let x = 2; x < sx - 2 && sunCores.length < sunGoal; x += 3) {
      const top = mainTop[z * sx + x];
      if (top < -900) continue;
      sunCores.push({ x: x + 0.5, y: top + 1.9, z: z + 0.5, kind: 'sun' });
    }
  }
  for (let z = 2; z < sz - 2 && skyCores.length < skyGoal; z += 3) {
    for (let x = 2; x < sx - 2 && skyCores.length < skyGoal; x += 3) {
      const bottom = ceilBottom[z * sx + x];
      if (bottom < -900) continue;
      skyCores.push({ x: x + 0.5, y: bottom - 1.8, z: z + 0.5, kind: 'underside' });
    }
  }

  const voidCores = [];
  for (let attempt = 0; voidCores.length < voidGoal && attempt < 400; attempt += 1) {
    const angle = 0.6 + voidCores.length * Math.PI + random() * 1.4 + attempt * 0.11;
    const radius = 20 + random() * 2.6;
    const x = Math.floor(CENTER_X + Math.cos(angle) * radius);
    const z = Math.floor(CENTER_Z + Math.sin(angle) * radius);
    if (x < 2 || z < 2 || x >= sx - 2 || z >= sz - 2) continue;
    if (world.get(x, 10, z) !== BLOCK.AIR || world.get(x, 12, z) !== BLOCK.AIR) continue;
    if (!farEnough(sunCores, x, z, 4) || !farEnough(skyCores, x, z, 4)) continue;
    if (!farEnough(voidCores, x, z, 3)) continue;
    voidCores.push({ x: x + 0.5, y: 11 + random() * 2, z: z + 0.5, kind: 'void' });
  }

  for (let i = voidCores.length; i < voidGoal; i += 1) {
    const angle = 0.6 + i * Math.PI;
    const x = Math.floor(CENTER_X + Math.cos(angle) * 21);
    const z = Math.floor(CENTER_Z + Math.sin(angle) * 21);
    voidCores.push({ x: x + 0.5, y: 11.5, z: z + 0.5, kind: 'void' });
  }

  const cores = sunCores.concat(skyCores, voidCores, puzzleCores);

  let ceilX = spawnX;
  let ceilZ = spawnZ;
  let ceilY = ceilBottom[spawnZ * sx + spawnX];
  if (ceilY < -900) {
    for (let z = CENTER_Z - 6; z <= CENTER_Z + 6 && ceilY < -900; z += 1) {
      for (let x = CENTER_X - 6; x <= CENTER_X + 6 && ceilY < -900; x += 1) {
        if (ceilBottom[z * sx + x] > -900) {
          ceilX = x;
          ceilZ = z;
          ceilY = ceilBottom[z * sx + x];
        }
      }
    }
  }

  const yaw = Math.atan2(CENTER_X - (spawnX + 0.5), CENTER_Z - (spawnZ + 0.5));
  return {
    spawn: { x: spawnX + 0.5, y: bestTop + 1.001, z: spawnZ + 0.5, yaw },
    ceilingSpawn: { x: ceilX + 0.5, y: ceilY - 1.752, z: ceilZ + 0.5, yaw },
    cores,
    mainTop,
    ceilBottom,
    ceilTop,
    ruins,
    puzzles,
    bridgeAnchor,
  };
}

/** Recompute ceilTop for the patch a puzzle just reshaped, so later carving sees the true roof. */
function replantCeiling(ceilBottom, ceilTop, sx, world) {
  for (let z = 0; z < WORLD.sz; z += 1) {
    for (let x = 0; x < sx; x += 1) {
      if (ceilBottom[z * sx + x] < -900) continue;
      let top = -999;
      for (let y = Y_TOP - 1; y >= WORLD.yMin; y -= 1) {
        if (world.get(x, y, z) !== BLOCK.AIR) {
          top = y;
          break;
        }
      }
      ceilTop[z * sx + x] = top;
    }
  }
}

/**
 * The cells at the live edge of either island, outermost first, for the crumbling phase. Recomputed
 * from the blocks themselves so the rim recedes a layer at a time as the level runs. Cells holding a
 * core's column or the spawn are left alone.
 */
export function edgeCells(world, gen, cores, spawn) {
  const sx = WORLD.sx;
  const sz = WORLD.sz;
  const out = [];

  const puzzles = gen.puzzles ?? [];
  function protectedCell(x, z, side) {
    if (Math.hypot(x + 0.5 - spawn.x, z + 0.5 - spawn.z) < 3.2) return true;
    for (const core of cores) {
      if (core.taken) continue;
      if (Math.hypot(core.x - (x + 0.5), core.z - (z + 0.5)) < 2.6) return true;
    }
    if (side < 0) {
      for (const puzzle of puzzles) if (Math.hypot(puzzle.x - (x + 0.5), puzzle.z - (z + 0.5)) < 5.5) return true;
    }
    return false;
  }

  // The main island's own surface: below the ceiling slab, so the ceiling's top never counts as a rim.
  function surface(x, z) {
    for (let y = CEILING - 6; y >= WORLD.yMin; y -= 1) if (world.get(x, y, z) !== BLOCK.AIR) return y;
    return -999;
  }

  // The ceiling's own underside: the lowest block of the slab.
  function ceiling(x, z) {
    for (let y = 15; y < Y_TOP; y += 1) if (world.get(x, y, z) !== BLOCK.AIR) return y;
    return -999;
  }

  for (let z = 1; z < sz - 1; z += 1) {
    for (let x = 1; x < sx - 1; x += 1) {
      const top = surface(x, z);
      if (top > -900 && !protectedCell(x, z, 1)) {
        const drop = Math.min(surface(x - 1, z), surface(x + 1, z), surface(x, z - 1), surface(x, z + 1));
        if (drop < top - 1) out.push({ x, y: top, z, side: 1, dist: Math.hypot(x + 0.5 - CENTER_X, z + 0.5 - CENTER_Z) });
      }
      const low = ceiling(x, z);
      if (low > -900 && low < CEILING + 8 && !protectedCell(x, z, -1)) {
        const step = Math.max(ceiling(x - 1, z), ceiling(x + 1, z), ceiling(x, z - 1), ceiling(x, z + 1));
        if (step > low + 1) out.push({ x, y: low, z, side: -1, dist: Math.hypot(x + 0.5 - CENTER_X, z + 0.5 - CENTER_Z) });
      }
    }
  }
  out.sort((a, b) => b.dist - a.dist);
  return out;
}
