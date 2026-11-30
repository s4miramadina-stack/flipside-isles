// The look of Flipside Isles: one instanced box mesh per block kind, rebuilt only when the world
// changes; two painted skies that cross-fade as the world turns; warm light above and cold ember light
// below so the inverted ceiling reads as a second, stranger place; glide cores as faceted crystals;
// debris particles; and a camera that can be kicked by a fall into the void.
import * as THREE from '../vendor/three.min.js';
import { BLOCKS, BLOCK, SKY } from './config.js';
import { createParticles } from './particles.js';
import { riftFront } from './rift.js';

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SKY.top.fog, 42, 150);

  const camera = new THREE.PerspectiveCamera(78, 1, 0.08, 340);

  const skyUniforms = {
    topColor: { value: new THREE.Color(SKY.top.top) },
    bottomColor: { value: new THREE.Color(SKY.top.bottom) },
  };
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(280, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: skyUniforms,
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

  // Pre-mixed sky palettes: index 0 the sunlit face, index 1 the underside.
  const skyTop = [new THREE.Color(SKY.top.top), new THREE.Color(SKY.under.top)];
  const skyBottom = [new THREE.Color(SKY.top.bottom), new THREE.Color(SKY.under.bottom)];
  const skyFog = [new THREE.Color(SKY.top.fog), new THREE.Color(SKY.under.fog)];
  const underLight = [new THREE.Color(SKY.top.under), new THREE.Color(SKY.under.under)];
  const sunLight = [new THREE.Color(SKY.top.sun), new THREE.Color(SKY.under.sun)];
  const mixColor = new THREE.Color();

  scene.add(new THREE.HemisphereLight(0xd6f4ff, 0x36344f, 1.25));
  scene.add(new THREE.AmbientLight(0xc6dcea, 0.4));
  const sun = new THREE.DirectionalLight(SKY.top.sun, 1.55);
  sun.position.set(38, 70, 18);
  scene.add(sun);
  const under = new THREE.DirectionalLight(SKY.top.under, 0.95);
  under.position.set(-24, -50, 12);
  scene.add(under);

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  // Phase glass is unlit and translucent: the bridge reads as glass, not as another kind of stone.
  const glassMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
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
      const mesh = new THREE.InstancedMesh(geometry, id === BLOCK.BRIDGE ? glassMaterial : material, counts[id]);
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
          let drift = 1 + (hash(x, y, z) - 0.5) * 2 * base.jitter;
          // Phase glass reads as a lit bridge rather than ordinary rock.
          if (base.phase) drift *= 1 + Math.sin(hash(y, z, x) * 6.283) * 0.06;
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

    // Anchor rims, rebuilt with the world.
    while (anchorRims.children.length > 0) anchorRims.remove(anchorRims.children[0]);
    for (let y = yMin; y < yMin + sy; y += 1) {
      for (let z = 0; z < sz; z += 1) {
        for (let x = 0; x < sx; x += 1) {
          if (world.get(x, y, z) !== BLOCK.ANCHOR) continue;
          const rim = new THREE.LineSegments(rimGeometry, rimMaterial);
          rim.position.set(x + 0.5, y + 0.5, z + 0.5);
          anchorRims.add(rim);
        }
      }
    }
  }

  /** Draw the falling placements of the last flip (the grid already has them at their landing). */
  function updateDrops(drops, dt) {
    for (let i = 0; i < dropPool.length; i += 1) {
      const mesh = dropPool[i];
      const drop = drops[i];
      if (!drop) {
        mesh.visible = false;
        continue;
      }
      drop.age = (drop.age ?? 0) + dt;
      const t = Math.min(1, drop.age / 0.4);
      if (t >= 1) {
        mesh.visible = false;
        continue;
      }
      const ease = 1 - (1 - t) * (1 - t) * (1 - t);
      mesh.visible = true;
      mesh.position.set(
        drop.x0 + (drop.x1 - drop.x0) * ease,
        drop.y0 + (drop.y1 - drop.y0) * ease,
        drop.z0 + (drop.z1 - drop.z0) * ease,
      );
      mesh.rotation.set(t * 1.2, t * 0.8, 0);
      mesh.scale.setScalar(0.94 - t * 0.12);
      mesh.material.color.setHex(drop.color ?? 0xffffff);
    }
  }

  /** Place the rift sheets at the current fog front, whichever side of the world it is on. */
  function updateRift(rift, dt) {
    riftUniforms.uTime.value += dt;
    const front = riftFront(rift);
    const strength = Math.min(1, rift.amount / 5);
    riftUniforms.uOpacity.value = 0.14 + strength * 0.32;
    for (const plane of riftPlanes) {
      plane.visible = rift.amount > 0.2;
      const offset = plane.userData.offset * (rift.sign > 0 ? -1 : 1);
      plane.position.set(camera.position.x, front + offset, camera.position.z);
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
    crystalMeshes = cores.map(() => {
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

  const particles = createParticles(scene);

  // Dark rims around every Anchor Stone, so an anchored build is legible at a glance.
  const anchorRims = new THREE.Group();
  scene.add(anchorRims);
  const rimGeometry = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.015, 1.015, 1.015));
  const rimMaterial = new THREE.LineBasicMaterial({ color: 0x2a1706, transparent: true, opacity: 0.9 });

  // The 0.4 s visual of a loose placed block falling to its new landing.
  const dropPool = [];
  for (let i = 0; i < 32; i += 1) {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: 0xffffff }));
    mesh.visible = false;
    scene.add(mesh);
    dropPool.push(mesh);
  }

  // The rift: stacked translucent sheets of cyan-violet glow, laid along the fog front.
  const riftUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    colorA: { value: new THREE.Color(0x5ff2ff) },
    colorB: { value: new THREE.Color(0x9a6bff) },
  };
  const riftMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: riftUniforms,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 colorA;
      uniform vec3 colorB;
      varying vec2 vUv;
      void main() {
        float d = distance(vUv, vec2(0.5)) * 2.0;
        float edge = smoothstep(1.0, 0.1, d);
        float vein = 0.55 + 0.45 * sin(vUv.x * 26.0 + vUv.y * 18.0 + uTime * 1.7);
        vec3 col = mix(colorA, colorB, vUv.y + 0.25 * sin(uTime * 0.5));
        gl_FragColor = vec4(col, edge * vein * uOpacity);
      }
    `,
  });
  const riftPlanes = [0, 1].map((index) => {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(520, 520), riftMaterial);
    plane.rotation.x = -Math.PI / 2;
    plane.renderOrder = 4;
    plane.visible = false;
    plane.userData.offset = index * 1.8;
    scene.add(plane);
    return plane;
  });

  let clock = 0;
  // The flip is a real 180 degree roll about the view axis, eased so the world turns over rather
  // than cutting. Gravity itself changes at once; only the camera catches up.
  let roll = 0;
  let rollHold = null;
  let shake = 0;

  function setRoll(sign) {
    rollHold = null;
    roll = sign > 0 ? 0 : Math.PI;
  }

  /** Freeze the roll at one angle, for a screenshot of the turn itself. */
  function setRollHold(angle) {
    rollHold = angle;
    roll = angle;
  }

  /** Shove the camera for a moment: a fall into the void, or the rim giving way. */
  function kick(amount) {
    shake = Math.max(shake, amount);
  }

  function burst(options) {
    particles.burst(options);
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
    if (state.drops) updateDrops(state.drops, dt);
    if (state.rift) updateRift(state.rift, dt);
    const target = state.gravity.sign > 0 ? 0 : Math.PI;
    if (rollHold !== null) roll = rollHold;
    else {
      roll += (target - roll) * (1 - Math.exp(-9 * dt));
      if (Math.abs(target - roll) < 0.002) roll = target;
    }

    // Cross-fade the sky and its lights with the turn, so the underside has its own weather.
    const mix = (1 - Math.cos(roll)) * 0.5;
    skyUniforms.topColor.value.lerpColors(skyTop[0], skyTop[1], mix);
    skyUniforms.bottomColor.value.lerpColors(skyBottom[0], skyBottom[1], mix);
    scene.fog.color.lerpColors(skyFog[0], skyFog[1], mix);
    under.color.lerpColors(underLight[0], underLight[1], mix);
    sun.color.lerpColors(sunLight[0], sunLight[1], mix);
    sun.intensity = 1.55 - mix * 0.55;
    under.intensity = 0.95 + mix * 0.5;
    renderer.setClearColor(mixColor.lerpColors(skyFog[0], skyFog[1], mix));

    camera.up.set(0, 1, 0);
    camera.position.set(eye.x, eye.y, eye.z);
    camera.lookAt(eye.x + look.x, eye.y + look.y, eye.z + look.z);

    if (shake > 0.0005) {
      const jolt = shake;
      camera.position.x += (Math.random() - 0.5) * jolt;
      camera.position.y += (Math.random() - 0.5) * jolt;
      camera.position.z += (Math.random() - 0.5) * jolt;
      camera.rotateZ((Math.random() - 0.5) * jolt * 0.16);
      shake = Math.max(0, shake - dt * Math.max(1.4, shake * 5));
    }

    camera.rotateZ(roll);
    sky.position.copy(camera.position);
    if (state.hit) {
      highlight.visible = true;
      highlight.position.set(state.hit.x + 0.5, state.hit.y + 0.5, state.hit.z + 0.5);
    } else {
      highlight.visible = false;
    }
    updateCrystals(state.cores, dt);
    particles.update(dt, state.gravity.sign);
    renderer.render(scene, camera);
  }

  return { rebuild, setCores, resize, draw, setRoll, setRollHold, kick, burst, setRift(rift) { if (rift) updateRift(rift, 0); } };
}
