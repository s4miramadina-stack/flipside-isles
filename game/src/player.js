// The diver: a box that walks, jumps and falls along whichever way gravity currently pulls. Every
// axis collides against the voxel grid separately, and "grounded" is a short probe below the feet in
// the gravity's own down direction, so standing on the underside of the ceiling island works the same
// way as standing on the main island.
import { BLOCKS, PLAYER } from './config.js';

export function createPlayer(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    z: spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: spawn.yaw ?? 0,
    pitch: -0.1,
    grounded: false,
    stepTimer: 0,
  };
}

export function eyePosition(player, sign) {
  return { x: player.x, y: player.y + (sign > 0 ? PLAYER.eye : PLAYER.height - PLAYER.eye), z: player.z };
}

/** Where the diver is looking, in world space, given the current gravity. */
export function lookDirection(player, sign) {
  const cos = Math.cos(player.pitch);
  return {
    x: Math.sin(player.yaw) * cos,
    y: Math.sin(player.pitch) * sign,
    z: Math.cos(player.yaw) * cos,
  };
}

export function playerBox(player) {
  return {
    minX: player.x - PLAYER.half,
    maxX: player.x + PLAYER.half,
    minY: player.y,
    maxY: player.y + PLAYER.height,
    minZ: player.z - PLAYER.half,
    maxZ: player.z + PLAYER.half,
  };
}

/** Does the diver's box overlap any solid block (optionally after a small shift)? */
export function bodyHits(world, player, shiftY = 0) {
  const box = playerBox(player);
  const x0 = Math.floor(box.minX + 1e-4);
  const x1 = Math.floor(box.maxX - 1e-4);
  const y0 = Math.floor(box.minY + shiftY + 1e-4);
  const y1 = Math.floor(box.maxY + shiftY - 1e-4);
  const z0 = Math.floor(box.minZ + 1e-4);
  const z1 = Math.floor(box.maxZ - 1e-4);
  for (let y = y0; y <= y1; y += 1) {
    for (let z = z0; z <= z1; z += 1) {
      for (let x = x0; x <= x1; x += 1) {
        if (world.solid(x, y, z)) return true;
      }
    }
  }
  return false;
}

/** Would a block at this cell grow through the diver's body? */
export function playerInsideCell(player, x, y, z) {
  const box = playerBox(player);
  return x + 1 > box.minX && x < box.maxX && y + 1 > box.minY && y < box.maxY && z + 1 > box.minZ && z < box.maxZ;
}

function moveAxis(world, player, axis, amount) {
  if (amount === 0) return false;
  player[axis] += amount;
  if (bodyHits(world, player)) {
    player[axis] -= amount;
    return true;
  }
  return false;
}

export function updatePlayer(world, player, sign, controls, dt) {
  const forward = { x: Math.sin(player.yaw), z: Math.cos(player.yaw) };
  const right = { x: Math.cos(player.yaw), z: -Math.sin(player.yaw) };

  let wishX = forward.x * controls.forward + right.x * controls.right;
  let wishZ = forward.z * controls.forward + right.z * controls.right;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 1) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }
  const speed = controls.sprint ? PLAYER.sprint : PLAYER.walk;
  const blend = 1 - Math.exp(-16 * dt);
  player.vx += (wishX * speed - player.vx) * blend;
  player.vz += (wishZ * speed - player.vz) * blend;

  player.vy -= sign * PLAYER.gravity * dt;
  if (player.vy > PLAYER.maxFall) player.vy = PLAYER.maxFall;
  if (player.vy < -PLAYER.maxFall) player.vy = -PLAYER.maxFall;

  player.grounded = bodyHits(world, player, -sign * 0.06) && player.vy * sign <= 0.0001;
  let jumped = false;
  if (controls.jump && player.grounded) {
    player.vy = sign * PLAYER.jump;
    player.grounded = false;
    jumped = true;
  }

  const dist = Math.max(Math.abs(player.vx), Math.abs(player.vy), Math.abs(player.vz)) * dt;
  const steps = Math.max(1, Math.ceil(dist / 0.22));
  const slice = dt / steps;

  for (let i = 0; i < steps; i += 1) {
    const hitX = moveAxis(world, player, 'x', player.vx * slice);
    if (hitX) player.vx = 0;
    const hitZ = moveAxis(world, player, 'z', player.vz * slice);
    if (hitZ) player.vz = 0;
    const hitY = moveAxis(world, player, 'y', player.vy * slice);
    if (hitY) {
      if (player.vy * sign < 0) player.grounded = true;
      player.vy = 0;
    }
  }

  const walking = player.grounded && (Math.abs(player.vx) + Math.abs(player.vz) > 0.6);
  player.stepTimer = walking ? player.stepTimer + dt : 0;
  return { walking: walking && player.stepTimer > 0.34, landed: player.grounded, jumped };
}

/** A safe start point on a known surface: `topY` is the y of the highest occupied block in the column. */
export function surfaceSpawn(x, z, topY) {
  return { x: x + 0.5, y: topY + 1.001, z: z + 0.5, yaw: 0.6 };
}

/** The same, for the inverted face: the diver hangs under the ceiling, feet against its lowest block. */
export function ceilingSpawn(x, z, bottomY) {
  return { x: x + 0.5, y: bottomY - PLAYER.height - 0.001, z: z + 0.5, yaw: 0.6 };
}

export function blockIsSolid(id) {
  return id !== 0 && BLOCKS[id] !== undefined && BLOCKS[id].solid;
}
