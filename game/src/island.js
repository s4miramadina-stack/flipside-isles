// World generation for Flipside Isles. Two landmasses share one seed: a main island floating in the
// open air, and above it a ceiling island grown upside down, its walkable face pointing at the main
// island. Skylights punched through the ceiling, ruins on both faces, wood on the top and glide
// crystals hanging under the ceiling give each seed its own shape and its own route.
import { BLOCK, CEILING, WORLD } from './config.js';
import { createNoise, createRandom } from './random.js';

const CENTER_X = 32;
const CENTER_Z = 32;

export function generateIsland(world, seed) {
  const noise = createNoise(seed ^ 0x517e2a);
  const random = createRandom(seed ^ 0x2f6b91);
  const sx = WORLD.sx;
  const sz = WORLD.sz;
  const yMax = WORLD.yMin + WORLD.sy;
  const mainTop = new Int16Array(sx * sz).fill(-999);
  const mainBottom = new Int16Array(sx * sz).fill(-999);
  const ceilBottom = new Int16Array(sx * sz).fill(-999);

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

  // --- Cores: four on the sunlit face, four hanging beneath the ceiling. ---
  function farEnough(list, x, z) {
    for (const core of list) if (Math.hypot(core.x - (x + 0.5), core.z - (z + 0.5)) < 2.6) return false;
    return true;
  }

  const sunCores = [];
  for (let i = 0; i < 4; i += 1) {
    const angle = 0.8 + (i * Math.PI) / 2 + random() * 0.35;
    const radius = 6 + random() * 9;
    const x = Math.floor(CENTER_X + Math.cos(angle) * radius);
    const z = Math.floor(CENTER_Z + Math.sin(angle) * radius);
    const top = mainTop[z * sx + x];
    if (top < -900 || !farEnough(sunCores, x, z)) continue;
    sunCores.push({ x: x + 0.5, y: top + 1.9, z: z + 0.5 });
  }
  for (let attempt = 0; sunCores.length < 4 && attempt < 400; attempt += 1) {
    const angle = random() * Math.PI * 2;
    const radius = 4 + random() * 11;
    const x = Math.floor(CENTER_X + Math.cos(angle) * radius);
    const z = Math.floor(CENTER_Z + Math.sin(angle) * radius);
    const top = mainTop[z * sx + x];
    if (top < -900 || !farEnough(sunCores, x, z)) continue;
    sunCores.push({ x: x + 0.5, y: top + 1.9, z: z + 0.5 });
  }

  const skyCores = [];
  for (let i = 0; i < 4; i += 1) {
    const angle = 1.9 + (i * Math.PI) / 2 + random() * 0.35;
    const radius = 4 + random() * 8;
    const x = Math.floor(CENTER_X + Math.cos(angle) * radius);
    const z = Math.floor(CENTER_Z + Math.sin(angle) * radius);
    const bottom = ceilBottom[z * sx + x];
    if (bottom < -900 || !farEnough(skyCores, x, z)) continue;
    skyCores.push({ x: x + 0.5, y: bottom - 1.8, z: z + 0.5 });
  }
  for (let attempt = 0; skyCores.length < 4 && attempt < 400; attempt += 1) {
    const angle = random() * Math.PI * 2;
    const radius = 3 + random() * 9;
    const x = Math.floor(CENTER_X + Math.cos(angle) * radius);
    const z = Math.floor(CENTER_Z + Math.sin(angle) * radius);
    const bottom = ceilBottom[z * sx + x];
    if (bottom < -900 || !farEnough(skyCores, x, z)) continue;
    skyCores.push({ x: x + 0.5, y: bottom - 1.8, z: z + 0.5 });
  }
  const cores = sunCores.concat(skyCores);

  // --- Spawn points: the crown of the main island, and the same column's ceiling face. ---
  // Prefer a crown with ceiling overhead, so the very first flip lands on the inverted island
  // instead of carrying the diver up through a skylight and into the rift.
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
    ruins,
  };
}
