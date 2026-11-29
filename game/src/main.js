// Boot and the one loop of Flipside Isles. Input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints it. The game owns one island pair and one set of cores; a
// retry rebuilds the same seed, so the isles you learn are the isles you get.
//
// ?seed=N fixes the archipelago. ?shot=start|flip|build|lose stages one scene instead of running the
// loop, paints it, and sets window.__shotReady for a screenshot.
import {
  BLOCK,
  BLOCKS,
  HEALTH_MAX,
  HOTBAR,
  MODE,
  REACH,
  STEP,
  VOID_HIGH,
  VOID_LOW,
} from './config.js';
import { createWorld, raycast } from './world.js';
import { generateIsland } from './island.js';
import { createGravity, flipGravity, settleGrit } from './gravity.js';
import {
  createPlayer,
  eyePosition,
  lookDirection,
  playerInsideCell,
  updatePlayer,
} from './player.js';
import { addFlipCharge, createFlip, updateFlip, useFlip } from './flip.js';
import { coresFound, createCores, takeNearby } from './cores.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createHud } from './hud.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const shotName = params.get('shot');

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const hud = createHud();
const audio = createAudio();
const input = createInput(canvas);

const state = {
  mode: MODE.TITLE,
  seed,
  world: null,
  gen: null,
  gravity: createGravity(),
  player: null,
  flip: createFlip(),
  cores: [],
  health: HEALTH_MAX,
  time: 0,
  found: 0,
  total: 0,
  selected: HOTBAR[0],
  eye: { x: 0, y: 0, z: 0 },
  look: { x: 0, y: 0, z: 1 },
  hit: null,
  hadLock: false,
};

function respawn() {
  const spawn = state.gravity.sign > 0 ? state.gen.spawn : state.gen.ceilingSpawn;
  state.player = createPlayer(spawn);
  state.player.pitch = 0.08;
}

function resetWorld() {
  state.world = createWorld();
  state.gen = generateIsland(state.world, state.seed);
  state.gravity = createGravity();
  state.flip = createFlip();
  state.cores = createCores(state.gen.cores);
  state.health = HEALTH_MAX;
  state.time = 0;
  state.found = 0;
  state.total = state.cores.length;
  state.selected = HOTBAR[0];
  state.hadLock = false;
  respawn();
  renderer.rebuild(state.world);
  renderer.setCores(state.cores);
  renderer.setRoll(state.gravity.sign);
  state.eye = eyePosition(state.player, state.gravity.sign);
  state.look = lookDirection(state.player, state.gravity.sign);
}

function start() {
  audio.unlock();
  resetWorld();
  state.mode = MODE.PLAY;
  input.requestLock();
  hud.showScreen(MODE.PLAY);
  hud.toast('Gather eight glide cores. Press F to turn the world over.', 4.2);
}

function resume() {
  state.mode = MODE.PLAY;
  input.requestLock();
  hud.showScreen(MODE.PLAY);
}

function pause() {
  state.mode = MODE.PAUSE;
  state.hadLock = false;
  hud.showScreen(MODE.PAUSE);
  document.exitPointerLock?.();
}

function flipNow() {
  if (!useFlip(state.flip)) {
    audio.deny();
    hud.toast('No flip charge — mine gold ore, or wait for it to return');
    return;
  }
  const sign = flipGravity(state.gravity);
  const moved = settleGrit(state.world, sign);
  renderer.rebuild(state.world);
  state.player.vy *= 0.12;
  audio.flip();
  hud.flash('mint');
  if (sign < 0) hud.toast('Down is up. The ceiling is the floor now.');
  else hud.toast(moved > 0 ? 'Down is down again — loose grit settles with you.' : 'Down is down again.');
}

function digAt(hit) {
  if (!hit) return;
  const id = state.world.get(hit.x, hit.y, hit.z);
  const info = BLOCKS[id];
  if (!info || !info.breakable) return;
  state.world.set(hit.x, hit.y, hit.z, BLOCK.AIR);
  if (info.givesFlip) {
    addFlipCharge(state.flip);
    hud.toast('Flip charge +1');
  }
  audio.dig();
  renderer.rebuild(state.world);
}

function placeAt(hit) {
  if (!hit) return;
  const x = hit.x + hit.nx;
  const y = hit.y + hit.ny;
  const z = hit.z + hit.nz;
  if (!state.world.inBounds(x, y, z)) return;
  if (state.world.get(x, y, z) !== BLOCK.AIR) return;
  if (playerInsideCell(state.player, x, y, z)) return;
  state.world.set(x, y, z, state.selected);
  audio.place();
  renderer.rebuild(state.world);
}

function hurt() {
  state.health -= 1;
  audio.hurt();
  hud.flash('rose');
  if (state.health <= 0) {
    state.mode = MODE.LOST;
    hud.showScreen(MODE.LOST);
    return;
  }
  respawn();
  hud.toast(`The rift takes a heart — ${state.health} left.`);
}

function cycleBlock(direction) {
  const at = HOTBAR.indexOf(state.selected);
  const next = (at + direction + HOTBAR.length) % HOTBAR.length;
  state.selected = HOTBAR[next];
  hud.toast(`Block: ${BLOCKS[state.selected].name}`);
}

function updatePlay(dt) {
  const look = input.takeLook();
  state.player.yaw -= look.dx * 0.0024;
  state.player.pitch = Math.max(-1.5, Math.min(1.5, state.player.pitch - look.dy * 0.0024));

  if (input.takePressed('KeyF')) flipNow();
  if (input.takePressed('Escape')) {
    pause();
    return;
  }
  for (let i = 0; i < HOTBAR.length; i += 1) {
    if (input.takePressed(`Digit${i + 1}`)) {
      state.selected = HOTBAR[i];
      hud.toast(`Block: ${BLOCKS[state.selected].name}`);
    }
  }

  const actions = input.takeActions();
  if (actions.wheel) cycleBlock(actions.wheel);

  updateFlip(state.flip, dt);
  updatePlayer(state.world, state.player, state.gravity.sign, input.movement(), dt);

  const eye = eyePosition(state.player, state.gravity.sign);
  const lookDir = lookDirection(state.player, state.gravity.sign);
  state.eye = eye;
  state.look = lookDir;

  const hit = raycast(state.world, eye, lookDir, REACH);
  state.hit = hit;
  if (actions.dig) digAt(hit);
  if (actions.place) placeAt(hit);

  const taken = takeNearby(state.cores, eye);
  state.found = coresFound(state.cores);
  if (taken > 0) {
    audio.pickup();
    hud.toast(
      state.found >= state.total
        ? 'Every glide core is yours.'
        : `Glide core taken — ${state.found} of ${state.total}`,
    );
  }
  if (state.found >= state.total) {
    state.mode = MODE.WON;
    hud.showScreen(MODE.WON);
    audio.win();
    hud.flash('mint');
    document.exitPointerLock?.();
    return;
  }

  if (state.player.y < VOID_LOW || state.player.y > VOID_HIGH) {
    hurt();
    return;
  }

  state.time += dt;
}

function step(dt) {
  if (input.takePressed('KeyR')) {
    start();
    return;
  }
  if (state.mode === MODE.TITLE || state.mode === MODE.LOST || state.mode === MODE.WON) {
    if (input.takePressed('Enter') || input.takePressed('Space')) start();
    return;
  }
  if (state.mode === MODE.PAUSE) {
    if (input.takePressed('Escape') || input.takePressed('Enter')) resume();
    return;
  }
  if (state.mode === MODE.PLAY) updatePlay(dt);
}

function wireScreens() {
  document.getElementById('start').addEventListener('click', start);
  document.getElementById('resume').addEventListener('click', resume);
  document.getElementById('restart-pause').addEventListener('click', start);
  document.getElementById('retry-lost').addEventListener('click', start);
  document.getElementById('retry-won').addEventListener('click', start);
}

function resize() {
  renderer.resize(window.innerWidth, window.innerHeight);
}

function refreshHud() {
  state.found = coresFound(state.cores);
  hud.update({
    mode: state.mode,
    health: state.health,
    flip: state.flip,
    found: state.found,
    total: state.total,
    time: state.time,
    side: state.gravity.sign,
  });
}

function runShots() {
  resetWorld();
  stageShot(shotName, state);
  renderer.rebuild(state.world);
  renderer.setRoll(state.gravity.sign);
  state.eye = eyePosition(state.player, state.gravity.sign);
  state.look = lookDirection(state.player, state.gravity.sign);
  resize();
  let paints = 0;
  function paint() {
    renderer.draw(state, 1 / 60);
    refreshHud();
    paints += 1;
    if (paints < 4) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  resize();
  resetWorld();
  wireScreens();
  hud.showScreen(MODE.TITLE);
  window.addEventListener('resize', resize);

  let last = performance.now();
  let acc = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const raw = Math.min((now - last) / 1000, 0.1);
    last = now;

    if (state.mode === MODE.PLAY) {
      if (input.isLocked()) state.hadLock = true;
      else if (state.hadLock) {
        state.hadLock = false;
        pause();
      }
    }

    acc += raw;
    let guard = 0;
    while (acc >= STEP && guard < 8) {
      step(STEP);
      acc -= STEP;
      guard += 1;
    }
    if (acc > STEP) acc = 0;

    state.eye = eyePosition(state.player, state.gravity.sign);
    state.look = lookDirection(state.player, state.gravity.sign);
    if (state.mode !== MODE.PLAY) state.hit = null;
    renderer.draw(state, raw);
    refreshHud();
    input.endFrame();
  }

  requestAnimationFrame(frame);
}

if (params.get('debug') === '1') {
  window.__flipside = { state, digAt, placeAt, flipNow, hurt, start, resetWorld, raycast };
}

if (shotName) runShots();
else runGame();
