// The flip's fuel. Each turn of gravity costs one charge; charge trickles back on its own so a diver
// stranded against the ceiling can always wait for the world to turn again, and ore mined from the
// rock pays a charge at once.
import { FLIP_COOLDOWN, FLIP_MAX, FLIP_RECHARGE } from './config.js';

export function createFlip() {
  return { charge: FLIP_MAX, cooldown: 0, timer: 0 };
}

export function canFlip(flip) {
  return flip.charge >= 1 && flip.cooldown <= 0;
}

export function useFlip(flip) {
  if (!canFlip(flip)) return false;
  flip.charge -= 1;
  flip.cooldown = FLIP_COOLDOWN;
  flip.timer = 0;
  return true;
}

export function addFlipCharge(flip, amount = 1) {
  flip.charge = Math.min(FLIP_MAX, flip.charge + amount);
}

export function updateFlip(flip, dt) {
  flip.cooldown = Math.max(0, flip.cooldown - dt);
  if (flip.charge >= FLIP_MAX) {
    flip.timer = 0;
    return;
  }
  flip.timer += dt;
  if (flip.timer >= FLIP_RECHARGE) {
    flip.timer = 0;
    flip.charge += 1;
  }
}
