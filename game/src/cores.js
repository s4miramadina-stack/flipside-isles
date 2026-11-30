// Glide cores: the glowing crystals the run is for. Four sit on the sunlit island and four hang under
// the ceiling, so half the score can only be taken after a flip.
export function createCores(points) {
  return points.map((point, index) => ({
    x: point.x,
    y: point.y,
    z: point.z,
    kind: point.kind ?? 'sun',
    taken: false,
    phase: index * 0.83,
  }));
}

/** How many untouched cores the eye can reach this frame. */
export function takeNearby(cores, eye, radius = 1.8) {
  let taken = 0;
  for (const core of cores) {
    if (core.taken) continue;
    const dx = core.x - eye.x;
    const dy = core.y - eye.y;
    const dz = core.z - eye.z;
    if (dx * dx + dy * dy + dz * dz <= radius * radius) {
      core.taken = true;
      taken += 1;
    }
  }
  return taken;
}

export function coresLeft(cores) {
  let left = 0;
  for (const core of cores) if (!core.taken) left += 1;
  return left;
}

export function coresFound(cores) {
  return cores.length - coresLeft(cores);
}
