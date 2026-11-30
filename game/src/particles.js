// Little cubes of whatever was just broken, placed or shaken loose. One instanced mesh, a fixed pool
// of particles recycled oldest-first, and a short life so a burst reads as debris rather than confetti.
// Gravity follows the world's current down, so a flip punishes chips upward with the diver.
import * as THREE from '../vendor/three.min.js';

const MAX = 360;

export function createParticles(scene) {
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const mesh = new THREE.InstancedMesh(geometry, material, MAX);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const pieces = new Array(MAX);
  for (let i = 0; i < MAX; i += 1) {
    pieces[i] = { life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0.1, spin: 0, angle: 0 };
  }
  let cursor = 0;
  let live = 0;

  function pack() {
    // Compact the live pieces to the front of the instance buffer each frame.
    let at = 0;
    for (let i = 0; i < MAX; i += 1) {
      const p = pieces[i];
      if (p.life <= 0) continue;
      const t = p.life / p.max;
      const scale = p.size * (0.35 + 0.65 * t);
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.angle, p.angle * 0.7, p.angle * 1.3);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(at, dummy.matrix);
      mesh.setColorAt(at, p.color);
      at += 1;
    }
    live = at;
    mesh.count = at;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  /**
   * A burst of debris at a block cell. `color` is the block's base tint, `count` the number of chips,
   * and `dir` an optional push away from the hit face.
   */
  function burst({ x, y, z, color = 0xffffff, count = 10, speed = 2.4, dir = null, size = 0.16, lift = 0.6 }) {
    for (let i = 0; i < count; i += 1) {
      const p = pieces[cursor];
      cursor = (cursor + 1) % MAX;
      const spread = 0.42;
      p.x = x + (Math.random() - 0.5) * spread;
      p.y = y + (Math.random() - 0.5) * spread;
      p.z = z + (Math.random() - 0.5) * spread;
      p.vx = (Math.random() - 0.5) * speed;
      p.vy = (Math.random() - 0.5) * speed * 0.7 + lift;
      p.vz = (Math.random() - 0.5) * speed;
      if (dir) {
        p.vx += dir.x * speed * 0.7;
        p.vy += dir.y * speed * 0.7;
        p.vz += dir.z * speed * 0.7;
      }
      p.size = size * (0.6 + Math.random() * 0.8);
      p.spin = (Math.random() - 0.5) * 8;
      p.angle = Math.random() * Math.PI;
      p.max = 0.45 + Math.random() * 0.45;
      p.life = p.max;
      p.color = new THREE.Color(color).multiplyScalar(0.82 + Math.random() * 0.36);
    }
  }

  function update(dt, downSign = 1) {
    for (let i = 0; i < MAX; i += 1) {
      const p = pieces[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= 18 * downSign * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vx *= 1 - 1.6 * dt;
      p.vz *= 1 - 1.6 * dt;
      p.angle += p.spin * dt;
    }
    pack();
  }

  return { burst, update };
}
