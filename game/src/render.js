// The look of Flipside Isles: one instanced box mesh per block kind, rebuilt only when the world
// changes; a painted gradient sky; warm light from above and cold light from below so the inverted
// ceiling reads as a second, stranger place; and the glide cores floating as faceted crystals.
import * as THREE from '../vendor/three.min.js';
import { BLOCKS, BLOCK, FOG_COLOR, SKY_BOTTOM, SKY_TOP, SUN_COLOR } from './config.js';

const CAPACITY_PAD = 0;

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(FOG_COLOR, 34, 108);

  const camera = new THREE.PerspectiveCamera(78, 1, 0.08, 340);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(280, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(SKY_TOP) },
        bottomColor: { value: new THREE.Color(SKY_BOTTOM) },
      },
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying vec3 vWorld;
        void main() {
          vec3 dir = normalize(vWorld - cameraPosition);
          float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(bottomColor, topColor, pow(h, 0.85));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  scene.add(sky);

  scene.add(new THREE.HemisphereLight(0xd6f4ff, 0x36344f, 1.3));
  scene.add(new THREE.AmbientLight(0xc6dcea, 0.3));
  const sun = new THREE.DirectionalLight(SUN_COLOR, 1.55);
  sun.position.set(38, 70, 18);
  scene.add(sun);
  const under = new THREE.DirectionalLight(0x86dcff, 0.85);
  under.position.set(-24, -50, 12);
  scene.add(under);

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  const meshes = new Array(BLOCKS.length).fill(null);

  function hash(x, y, z) {
    const value = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
    return value - Math.floor(value);
  }

  function dropMesh(id) {
    const mesh = meshes[id];
    if (!mesh) return;
    scene.remove(mesh);
    mesh.dispose();
    meshes[id] = null;
  }

  function rebuild(world) {
    const counts = new Uint32Array(BLOCKS.length);
    const { sx, sy, sz, yMin } = world.extent;
    for (let y = yMin; y < yMin + sy; y += 1) {
      for (let z = 0; z < sz; z += 1) {
        for (let x = 0; x < sx; x += 1) {
          const id = world.get(x, y, z);
          if (id !== BLOCK.AIR) counts[id] += 1;
        }
      }
    }
    for (let id = 1; id < BLOCKS.length; id += 1) dropMesh(id);
    const cursor = new Uint32Array(BLOCKS.length);
    const made = new Array(BLOCKS.length).fill(null);
    for (let id = 1; id < BLOCKS.length; id += 1) {
      if (counts[id] === 0) continue;
      const mesh = new THREE.InstancedMesh(geometry, material, counts[id] + CAPACITY_PAD);
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mesh);
      made[id] = mesh;
    }
    for (let y = yMin; y < yMin + sy; y += 1) {
      for (let z = 0; z < sz; z += 1) {
        for (let x = 0; x < sx; x += 1) {
          const id = world.get(x, y, z);
          if (id === BLOCK.AIR) continue;
          const mesh = made[id];
          if (!mesh) continue;
          const at = cursor[id];
          dummy.position.set(x + 0.5, y + 0.5, z + 0.5);
          dummy.updateMatrix();
          mesh.setMatrixAt(at, dummy.matrix);
          const base = BLOCKS[id];
          const drift = 1 + (hash(x, y, z) - 0.5) * 2 * base.jitter;
          tint.setHex(base.color).multiplyScalar(drift);
          mesh.setColorAt(at, tint);
          cursor[id] = at + 1;
        }
      }
    }
    for (let id = 1; id < BLOCKS.length; id += 1) {
      const mesh = made[id];
      if (!mesh) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      meshes[id] = mesh;
    }
  }

  const crystalGroup = new THREE.Group();
  scene.add(crystalGroup);
  let crystalMeshes = [];
  const crystalGeometry = new THREE.OctahedronGeometry(0.34, 0);
  const crystalMaterial = new THREE.MeshStandardMaterial({
    color: 0xa9f7ff,
    emissive: 0x4fe0ff,
    emissiveIntensity: 1.6,
    metalness: 0.25,
    roughness: 0.22,
  });

  function setCores(cores) {
    for (const mesh of crystalMeshes) {
      crystalGroup.remove(mesh);
      mesh.material = null;
    }
    crystalMeshes = cores.map((core) => {
      const holder = new THREE.Group();
      const gem = new THREE.Mesh(crystalGeometry, crystalMaterial);
      holder.add(gem);
      crystalGroup.add(holder);
      return holder;
    });
  }

  const highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.006, 1.006, 1.006)),
    new THREE.LineBasicMaterial({ color: 0xf2feff, transparent: true, opacity: 0.7 }),
  );
  highlight.visible = false;
  scene.add(highlight);

  const dustCount = 480;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    dustPositions[i * 3] = Math.random() * 64;
    dustPositions[i * 3 + 1] = -6 + Math.random() * 38;
    dustPositions[i * 3 + 2] = Math.random() * 64;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dust = new THREE.Points(
    dustGeometry,
    new THREE.PointsMaterial({ color: 0xe6fcff, size: 0.07, transparent: true, opacity: 0.45, depthWrite: false }),
  );
  scene.add(dust);

  let clock = 0;
  // The flip is a real 180 degree roll about the view axis, eased so the world turns over rather
  // than cutting. Gravity itself changes at once; only the camera catches up.
  let roll = 0;

  function setRoll(sign) {
    roll = sign > 0 ? 0 : Math.PI;
  }

  function resize(width, height) {
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  }

  function updateCrystals(cores, dt) {
    clock += dt;
    for (let i = 0; i < cores.length; i += 1) {
      const core = cores[i];
      const holder = crystalMeshes[i];
      if (!holder) continue;
      holder.visible = !core.taken;
      holder.position.set(core.x, core.y + Math.sin(clock * 1.6 + core.phase) * 0.14, core.z);
      holder.rotation.y = clock * 0.9 + core.phase;
      holder.rotation.x = Math.sin(clock * 0.7 + core.phase) * 0.3;
      holder.scale.setScalar(1 + Math.sin(clock * 2.1 + core.phase) * 0.06);
    }
    dust.rotation.y += dt * 0.004;
  }

  function draw(state, dt) {
    const eye = state.eye;
    const look = state.look;
    const target = state.gravity.sign > 0 ? 0 : Math.PI;
    roll += (target - roll) * (1 - Math.exp(-9 * dt));
    if (Math.abs(target - roll) < 0.002) roll = target;
    camera.up.set(0, 1, 0);
    camera.position.set(eye.x, eye.y, eye.z);
    camera.lookAt(eye.x + look.x, eye.y + look.y, eye.z + look.z);
    camera.rotateZ(roll);
    sky.position.copy(camera.position);
    if (state.hit) {
      highlight.visible = true;
      highlight.position.set(state.hit.x + 0.5, state.hit.y + 0.5, state.hit.z + 0.5);
    } else {
      highlight.visible = false;
    }
    updateCrystals(state.cores, dt);
    renderer.render(scene, camera);
  }

  return { rebuild, setCores, resize, draw, setRoll };
}
