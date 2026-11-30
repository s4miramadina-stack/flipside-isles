// The rift: a cyan-violet fog that climbs along whichever way is down. It rises faster for every core
// already taken, and touching it costs a heart. Turning gravity over leaves it behind on the old floor
// and it starts climbing from the new one, so a flip is also a way to buy room.
import { PLAYER, WORLD, Y_TOP } from './config.js';

/** Where the fog has climbed to, in world y, for the current down. */
export function riftFront(rift) {
  return rift.sign > 0 ? WORLD.yMin + rift.amount : Y_TOP - rift.amount;
}

export function createRift() {
  return { amount: 0, sign: 1, rate: 0.4, danger: 0 };
}

/** Advance the fog. A change of gravity sends it back to the new floor's edge. */
export function updateRift(rift, { dt, sign, found }) {
  if (rift.sign !== sign) {
    rift.sign = sign;
    rift.amount = 0;
  }
  rift.rate = 0.4 + found * 0.08;
  rift.amount += dt * rift.rate;
  rift.danger = Math.min(1, rift.amount / 12);
  return rift;
}

/** Is the diver standing in the fog? */
export function riftTouches(rift, player) {
  const front = riftFront(rift);
  if (rift.sign > 0) return player.y < front + 0.5;
  return player.y + PLAYER.height > front - 0.5;
}
