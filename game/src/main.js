// Boot and the one loop of Flipside Isles. Input is read every frame, the world advances in fixed
// 1/60 s steps, and the renderer paints it. A run is a chain of isles: each asks for more cores,
// shortens the clock and starts crumbling its rim. The twist is in the building: on every flip, only
// placed blocks tied back to an Anchor Stone hold; the rest fall toward the new down, and the rift
// climbs to meet whoever stays too long on one floor.
//
// ?seed=N fixes the archipelago. ?shot=start|cover|build|win|lose stages one scene instead of running
// the loop, paints it, and sets window.__shotReady for a screenshot.
import {
  ANCHOR_PER_CORE,
  ANCHOR_START,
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
import { edgeCells, generateIsland } from './island.js';
import { createGravity, flipGravity, settleGrit } from './gravity.js';
import { settlePlaced } from './anchors.js';
import {
  createPlayer,
  eyePosition,
  lookDirection,
  playerInsideCell,
  updatePlayer,
} from './player.js';
import { addFlipCharge, createFlip, updateFlip, useFlip } from './flip.js';
import { coresFound, createCores, takeNearby } from './cores.js';
import { levelPlan, rateStars } from './levels.js';
import { createRift, riftTouches, updateRift } from './rift.js';
import { addTimeBonus, awardHeld, collectCore, createScore, loadBest, saveBest } from './score.js';
import { HINTS } from './puzzles.js';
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
  level: 1,
  plan: levelPlan(1),
  world: null,
  gen: null,
  gravity: createGravity(),
  player: null,
  flip: createFlip(),
  cores: [],
  health: HEALTH_MAX,
  time: 0,
  remaining: 0,
  found: 0,
  total: 0,
  selected: HOTBAR[0],
  anchors: ANCHOR_START,
  score: createScore(),
  best: 0,
  rift: createRift(),
  riftCooldown: 0,
  drops: [],
  eye: { x: 0, y: 0, z: 0 },
  look: { x: 0, y: 0, z: 1 },
  hit: null,
  hadLock: false,
  crumbleNext: 0,
  crumbleAnnounced: false,
  lastClear: null,
  lostSummary: null,
  lossReason: '',
  airTime: 0,
  lastTickSecond: -1,
  hintsSeen: new Set(),
  rollHold: null,
  fixedEye: false,
  shotToast: '',
  caption: '',
};

function respawn() {
  const spawn = state.gravity.sign > 0 ? state.gen.spawn : state.gen.ceilingSpawn;
  state.player = createPlayer(spawn);
  state.player.pitch = 0.08;
  state.airTime = 0;
}

/** Build isle `number` into the world and stage the diver, but change no mode or message. */
function loadWorld(number) {
  const plan = levelPlan(number);
  state.level = plan.number;
  state.plan = plan;
  state.world = createWorld();
  state.gen = generateIsland(state.world, (state.seed + (plan.number - 1) * 7919) >>> 0, plan);
  state.world.setGravity(1);
  state.gravity = createGravity();
  state.flip = createFlip();
  state.cores = createCores(state.gen.cores);
  state.health = HEALTH_MAX;
  state.time = 0;
  state.remaining = plan.timeLimit;
  state.found = 0;
  state.total = state.cores.length;
  state.selected = HOTBAR[0];
  state.anchors = ANCHOR_START;
  state.score = createScore();
  state.best = loadBest();
  state.rift = createRift();
  state.riftCooldown = 0;
  state.drops = [];
  state.hadLock = false;
  state.crumbleNext = plan.crumble.start;
  state.crumbleAnnounced = false;
  state.lastClear = null;
  state.lostSummary = null;
  state.lossReason = '';
  state.lastTickSecond = -1;
  state.rollHold = null;
  state.fixedEye = false;
  state.shotToast = '';
  state.caption = '';
  respawn();
  renderer.rebuild(state.world);
  renderer.setCores(state.cores);
  renderer.setRoll(state.gravity.sign);
  state.eye = eyePosition(state.player, state.gravity.sign);
  state.look = lookDirection(state.player, state.gravity.sign);
}

/** Show the one hint for a puzzle kind the first time that kind appears in this run. */
function introduce() {
  const present = new Set((state.gen.puzzles ?? []).map((puzzle) => puzzle.type));
  present.add('underside');
  present.add('void');
  for (const kind of ['underside', 'void', 'bridge', 'grit']) {
    if (!present.has(kind) || state.hintsSeen.has(kind)) continue;
    state.hintsSeen.add(kind);
    hud.puzzleHint(HINTS[kind]);
    return;
  }
}

function startLevel(number) {
  loadWorld(number);
  state.mode = MODE.PLAY;
  input.requestLock();
  hud.showScreen(MODE.PLAY);
  hud.toast(`Isle ${state.level}: ${state.total} cores, ${Math.round(state.plan.timeLimit)} seconds.`, 4.2);
  introduce();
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
    hud.toast('No flip charge — mine charge ore, or wait for it to return');
    return;
  }
  const sign = flipGravity(state.gravity);
  state.world.setGravity(sign);

  // The built world turns first: loose placements drop toward the new down, then the natural grit.
  const built = settlePlaced(state.world, sign);
  settleGrit(state.world, sign);
  state.rift.sign = sign;
  state.rift.amount = 0;
  state.rift.danger = 0;
  renderer.rebuild(state.world);

  for (const drop of built.drops) {
    state.drops.push({ ...drop, age: 0, color: BLOCKS[drop.id]?.color ?? 0xffffff });
  }
  if (state.drops.length > 64) state.drops.splice(0, state.drops.length - 64);
  for (const drop of built.drops.slice(0, 12)) {
    renderer.burst({
      x: drop.x0,
      y: drop.y0,
      z: drop.z0,
      color: BLOCKS[drop.id]?.color ?? 0xffffff,
      count: 5,
      speed: 1.6,
      lift: -sign * 0.5,
      size: 0.12,
    });
  }

  const heldGain = awardHeld(state.score, built.held);
  state.player.vy *= 0.12;
  audio.flip();
  hud.flash('mint');
  const direction = sign < 0 ? 'UP' : 'DOWN';
  hud.toast(`GRAVITY FLIPPED - ${built.fallen} loose block${built.fallen === 1 ? '' : 's'} fell ${direction}`, 4.5);
  if (heldGain > 0) hud.scorePop?.(heldGain);
}

function digAt(hit) {
  if (!hit) return;
  const id = state.world.get(hit.x, hit.y, hit.z);
  const info = BLOCKS[id];
  if (!info || !info.breakable) return;
  const wasAnchor = info.anchor && state.world.isPlaced(hit.x, hit.y, hit.z);
  state.world.set(hit.x, hit.y, hit.z, BLOCK.AIR);
  if (wasAnchor) {
    state.anchors += 1;
    hud.toast('Anchor stone recovered');
  }
  renderer.burst({
    x: hit.x + 0.5,
    y: hit.y + 0.5,
    z: hit.z + 0.5,
    color: info.color,
    count: 12,
    speed: 2.6,
    dir: { x: -hit.nx, y: -hit.ny, z: -hit.nz },
  });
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
  if (state.selected === BLOCK.ANCHOR) {
    if (state.anchors <= 0) {
      audio.deny();
      hud.toast('No anchor stones left — take a core for two more');
      return;
    }
    state.anchors -= 1;
  }
  state.world.place(x, y, z, state.selected);
  renderer.burst({
    x: x + 0.5,
    y: y + 0.5,
    z: z + 0.5,
    color: BLOCKS[state.selected].color,
    count: 7,
    speed: 1.5,
    lift: 0.2,
    size: 0.12,
  });
  audio.place();
  renderer.rebuild(state.world);
}

function lose(reason) {
  state.mode = MODE.LOST;
  state.lossReason = reason;
  state.lostSummary = {
    reason,
    found: state.found,
    total: state.total,
    time: state.time,
    level: state.level,
    remaining: Math.max(0, state.remaining),
    score: state.score.total,
    best: state.best,
  };
  hud.showLost(state.lostSummary);
  document.exitPointerLock?.();
}

function hurt(source = 'void') {
  state.health -= 1;
  renderer.kick(source === 'rift' ? 0.4 : 0.55);
  audio.hurt();
  hud.flash(source === 'rift' ? 'rift' : 'rose');
  if (state.health <= 0) {
    lose(source === 'rift' ? 'rift' : 'health');
    return;
  }
  respawn();
  hud.toast(
    source === 'rift'
      ? `The rift burns — ${state.health} hearts left.`
      : `The rift takes a heart — ${state.health} left.`,
  );
}

function clearLevel() {
  const timeBonus = addTimeBonus(state.score, state.remaining);
  const prior = state.best;
  const best = saveBest(state.score.total);
  state.best = best;
  state.lastClear = {
    level: state.level,
    score: state.score.total,
    best,
    found: state.found,
    total: state.total,
    remaining: Math.max(0, state.remaining),
    time: state.time,
    stars: rateStars(state.score.total, state.plan),
    timeBonus,
    held: state.score.held,
    newBest: state.score.total > prior,
  };
  state.mode = MODE.CLEAR;
  hud.showClear(state.lastClear);
  audio.levelClear();
  hud.flash('mint');
  document.exitPointerLock?.();
}

function cycleBlock(direction) {
  const at = HOTBAR.indexOf(state.selected);
  const next = (at + direction + HOTBAR.length) % HOTBAR.length;
  state.selected = HOTBAR[next];
  hud.toast(`Block: ${BLOCKS[state.selected].name}`);
}

/** Take a batch off the live rim once the clock has run far enough. */
function crumbleTick() {
  if (state.time < state.plan.crumble.start) return;
  if (state.time < state.crumbleNext) return;
  const cells = edgeCells(state.world, state.gen, state.cores, state.gen.spawn);
  if (cells.length === 0) return;
  let removed = 0;
  for (const cell of cells) {
    if (removed >= state.plan.crumble.batch) break;
    const id = state.world.get(cell.x, cell.y, cell.z);
    if (id === BLOCK.AIR) continue;
    state.world.set(cell.x, cell.y, cell.z, BLOCK.AIR);
    removed += 1;
    if (removed <= 5) {
      renderer.burst({
        x: cell.x + 0.5,
        y: cell.y + 0.5,
        z: cell.z + 0.5,
        color: BLOCKS[id].color,
        count: 6,
        speed: 2,
        lift: -cell.side * 0.3,
        size: 0.14,
      });
    }
  }
  state.crumbleNext += state.plan.crumble.every;
  if (removed > 0) {
    renderer.rebuild(state.world);
    renderer.kick(0.08);
    audio.crumble();
    if (!state.crumbleAnnounced) {
      state.crumbleAnnounced = true;
      hud.toast('The rim is giving way — the safe ground is shrinking.', 4);
    }
  }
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
  const motion = updatePlayer(state.world, state.player, state.gravity.sign, input.movement(), dt);
  if (motion.jumped) audio.jump();
  if (motion.walking) audio.step();
  if (state.player.grounded) {
    if (state.airTime > 0.3) audio.land();
    state.airTime = 0;
  } else {
    state.airTime += dt;
  }

  const eye = eyePosition(state.player, state.gravity.sign);
  const lookDir = lookDirection(state.player, state.gravity.sign);
  state.eye = eye;
  state.look = lookDir;

  const hit = raycast(state.world, eye, lookDir, REACH);
  state.hit = hit;
  if (actions.dig) digAt(hit);
  if (actions.place) placeAt(hit);

  // The hint for a puzzle also arrives the first time the diver actually reaches one.
  for (const puzzle of state.gen.puzzles ?? []) {
    if (state.hintsSeen.has(puzzle.type)) continue;
    if (Math.hypot(puzzle.x - eye.x, puzzle.z - eye.z) < 7) {
      state.hintsSeen.add(puzzle.type);
      hud.puzzleHint(HINTS[puzzle.type]);
    }
  }

  const taken = takeNearby(state.cores, eye);
  state.found = coresFound(state.cores);
  if (taken > 0) {
    const awarded = collectCore(state.score, state.time);
    state.anchors += ANCHOR_PER_CORE;
    audio.pickup();
    const combo = awarded.combo === 2 ? ' · COMBO x2' : '';
    hud.toast(`Glide core +${awarded.gain}${combo} · +${ANCHOR_PER_CORE} anchors`, 3.4);
  }
  if (state.found >= state.total) {
    clearLevel();
    return;
  }

  state.time += dt;
  state.remaining = state.plan.timeLimit - state.time;

  const second = Math.ceil(Math.max(0, state.remaining));
  if (second <= 10 && second !== state.lastTickSecond) {
    state.lastTickSecond = second;
    audio.tick();
  }
  if (state.remaining <= 0) {
    state.remaining = 0;
    audio.deny();
    lose('time');
    return;
  }

  crumbleTick();

  updateRift(state.rift, { dt, sign: state.gravity.sign, found: state.found });
  state.riftCooldown = Math.max(0, state.riftCooldown - dt);
  if (riftTouches(state.rift, state.player) && state.riftCooldown <= 0) {
    state.riftCooldown = 1.4;
    hurt('rift');
    return;
  }

  if (state.player.y < VOID_LOW || state.player.y > VOID_HIGH) {
    hurt('void');
  }
}

function step(dt) {
  if (input.takePressed('KeyR')) {
    startLevel(state.level);
    return;
  }
  if (state.mode === MODE.TITLE || state.mode === MODE.LOST || state.mode === MODE.CLEAR) {
    if (input.takePressed('Enter') || input.takePressed('Space')) {
      if (state.mode === MODE.CLEAR) startLevel(state.level + 1);
      else if (state.mode === MODE.LOST) startLevel(state.level);
      else startLevel(1);
    }
    return;
  }
  if (state.mode === MODE.PAUSE) {
    if (input.takePressed('Escape') || input.takePressed('Enter')) resume();
    return;
  }
  if (state.mode === MODE.PLAY) updatePlay(dt);
}

function wireScreens() {
  document.getElementById('start').addEventListener('click', () => startLevel(1));
  document.getElementById('resume').addEventListener('click', resume);
  document.getElementById('restart-pause').addEventListener('click', () => startLevel(state.level));
  document.getElementById('retry-lost').addEventListener('click', () => startLevel(state.level));
  document.getElementById('next-level').addEventListener('click', () => startLevel(state.level + 1));
  document.getElementById('retry-clear').addEventListener('click', () => startLevel(1));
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
    remaining: state.remaining,
    side: state.gravity.sign,
    level: state.level,
    best: state.best,
    anchors: state.anchors,
    score: state.score.total,
    rift: state.rift.danger,
    selected: state.selected,
  });
}

function runShots() {
  const level = shotName === 'build' || shotName === 'win' || shotName === 'lose' ? 2 : 1;
  loadWorld(level);
  stageShot(shotName, state);
  renderer.rebuild(state.world);
  renderer.setRift?.(state.rift);
  if (state.rollHold !== null) renderer.setRollHold(state.rollHold);
  else renderer.setRoll(state.gravity.sign);
  if (!state.fixedEye) {
    state.eye = eyePosition(state.player, state.gravity.sign);
    state.look = lookDirection(state.player, state.gravity.sign);
  }
  if (state.mode === MODE.CLEAR && state.lastClear) hud.showClear(state.lastClear);
  if (state.mode === MODE.LOST && state.lostSummary) hud.showLost(state.lostSummary);
  const caption = document.getElementById('caption');
  if (caption) {
    caption.textContent = state.caption || '';
    caption.classList.toggle('show', Boolean(state.caption));
  }
  resize();
  hud.showScreen(state.mode);
  refreshHud();
  if (state.shotToast) hud.toast(state.shotToast, 30);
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
  loadWorld(1);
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

    if (state.mode !== MODE.CLEAR && state.mode !== MODE.LOST) {
      state.eye = eyePosition(state.player, state.gravity.sign);
      state.look = lookDirection(state.player, state.gravity.sign);
    }
    if (state.mode !== MODE.PLAY) state.hit = null;
    renderer.draw(state, raw);
    refreshHud();
    input.endFrame();
  }

  requestAnimationFrame(frame);
}

if (params.get('debug') === '1') {
  window.__flipside = { state, digAt, placeAt, flipNow, hurt, startLevel, loadWorld, raycast };
}

if (shotName) runShots();
else runGame();
