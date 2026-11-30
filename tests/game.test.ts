// The game's rules, checked without a browser: level plans, scoring and stars, anchors that hold or
// fall on a flip, the generated cores and puzzles, the phase bridge's two states, grit falling the
// other way, the crumbling rim, the climbing rift, and the running score.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOCK, WORLD, Y_TOP } from '../game/src/config.js';
import { createWorld } from '../game/src/world.js';
import { edgeCells, generateIsland } from '../game/src/island.js';
import { settleGrit } from '../game/src/gravity.js';
import { anchoredCells, settlePlaced } from '../game/src/anchors.js';
import { levelPlan, parScore, rateStars, scoreLevel } from '../game/src/levels.js';
import { addTimeBonus, awardHeld, collectCore, createScore } from '../game/src/score.js';
import { createRift, riftFront, riftTouches, updateRift } from '../game/src/rift.js';

const sx = WORLD.sx;

function build(level: number, seed = 7) {
  const plan = levelPlan(level);
  const world = createWorld();
  const gen = generateIsland(world, (seed + (plan.number - 1) * 7919) >>> 0, plan);
  return { plan, world, gen };
}

test('each isle asks for more cores and less time', () => {
  const first = levelPlan(1);
  const second = levelPlan(2);
  const third = levelPlan(3);
  assert.equal(first.cores, 8);
  assert.equal(second.cores, 10);
  assert.equal(third.cores, 12);
  assert.ok(second.timeLimit < first.timeLimit);
  assert.ok(third.timeLimit < second.timeLimit);
  assert.ok(third.crumble.start < first.crumble.start);
  assert.ok(third.crumble.every < first.crumble.every);
  assert.equal(second.bridge, true);
  assert.equal(second.vault, false);
  assert.equal(third.vault, true);
});

test('scoring pays cores, time and hearts, and stars rank a better score higher', () => {
  const plan = levelPlan(2);
  const max = parScore(plan);
  assert.equal(rateStars(max, plan), 3);
  assert.equal(rateStars(max * 0.6, plan), 2);
  assert.equal(rateStars(0, plan), 1);
  const slow = scoreLevel({ cores: 10, remaining: 10, health: 1, plan });
  const fast = scoreLevel({ cores: 10, remaining: 80, health: 3, plan });
  assert.ok(fast > slow);
  assert.equal(scoreLevel({ cores: 10, remaining: -5, health: 1, plan }), 1000 + 120);
});

test('generated isles hold the planned cores, plus underside and void cores', () => {
  for (const level of [1, 2, 3]) {
    const { plan, gen } = build(level);
    assert.equal(gen.cores.length, plan.cores, `isle ${level} cores`);
    const under = gen.cores.filter((core) => core.kind === 'underside').length;
    const sky = gen.cores.filter((core) => core.kind === 'void').length;
    assert.ok(under >= 2, `isle ${level} has underside cores`);
    assert.equal(sky, 2, `isle ${level} has two void cores`);
    assert.ok(gen.cores.some((core) => core.kind === 'sun'));
  }
});

test('only placed blocks are candidates for falling; natural rock is untouched', () => {
  const world = createWorld();
  world.set(5, 0, 5, BLOCK.STONE);
  world.place(5, 1, 5, BLOCK.ANCHOR);
  world.place(6, 1, 5, BLOCK.STONE);
  world.place(8, 2, 5, BLOCK.STONE);
  assert.equal(world.isPlaced(5, 1, 5), true);
  assert.equal(world.isPlaced(5, 0, 5), false);

  const { count } = anchoredCells(world);
  assert.equal(count, 2);

  const result = settlePlaced(world, -1);
  assert.equal(result.fallen, 1);
  assert.equal(result.gone, 1);
  // The anchored pair held, the loose block flew up out of the world, the natural floor stayed.
  assert.equal(world.get(5, 1, 5), BLOCK.ANCHOR);
  assert.equal(world.get(6, 1, 5), BLOCK.STONE);
  assert.equal(world.get(8, 2, 5), BLOCK.AIR);
  assert.equal(world.get(5, 0, 5), BLOCK.STONE);
});

test('a loose placed block lands on the first solid cell toward the new down', () => {
  const world = createWorld();
  world.set(4, 0, 4, BLOCK.STONE);
  world.set(4, 6, 4, BLOCK.STONE);
  world.place(4, 3, 4, BLOCK.STONE);
  world.place(7, 7, 7, BLOCK.ANCHOR);
  const result = settlePlaced(world, 1);
  assert.equal(result.fallen, 1);
  assert.equal(world.get(4, 1, 4), BLOCK.STONE);
  assert.equal(world.get(4, 3, 4), BLOCK.AIR);
  assert.equal(result.drops.length, 1);
  assert.equal(result.drops[0].y1, 1.5);
});

test('the running score pays combos, held builds and leftover time', () => {
  const score = createScore();
  assert.deepEqual(collectCore(score, 0), { gain: 100, combo: 1 });
  assert.deepEqual(collectCore(score, 5), { gain: 200, combo: 2 });
  assert.deepEqual(collectCore(score, 30), { gain: 100, combo: 1 });
  assert.equal(score.total, 400);
  assert.equal(awardHeld(score, 4), 100);
  assert.equal(addTimeBonus(score, 30), 150);
  assert.equal(score.total, 650);
});

test('the rift climbs faster with cores, resets on a flip, and touches the diver', () => {
  const rift = createRift();
  updateRift(rift, { dt: 1, sign: 1, found: 0 });
  const slow = rift.amount;
  updateRift(rift, { dt: 1, sign: 1, found: 8 });
  const fast = rift.amount - slow;
  assert.ok(fast > slow);
  assert.ok(riftFront(rift) > WORLD.yMin);
  assert.equal(riftTouches(rift, { x: 0, y: WORLD.yMin + rift.amount - 1, z: 0 }), true);
  assert.equal(riftTouches(rift, { x: 0, y: 8, z: 0 }), false);

  updateRift(rift, { dt: 0.1, sign: -1, found: 8 });
  assert.equal(rift.sign, -1);
  assert.equal(rift.amount, 0.1 * (0.4 + 8 * 0.08));
  assert.ok(riftFront(rift) > Y_TOP - 2);
});

test('the bridge is phaseglass: passable with gravity down, solid when turned over', () => {
  const { world, gen } = build(2);
  const bridge = gen.puzzles.find((puzzle) => puzzle.type === 'bridge');
  assert.ok(bridge);
  assert.ok(gen.cores.some((core) => core.kind === 'bridge'));
  const ax = Math.floor(bridge.x);
  const az = Math.floor(bridge.z);
  const bottom = gen.ceilBottom[az * sx + ax];
  const planks = [];
  for (let dz = -4; dz <= 4; dz += 1) if (world.get(ax, bottom, az + dz) === BLOCK.BRIDGE) planks.push(az + dz);
  assert.ok(planks.length >= 1);

  world.setGravity(1);
  for (const z of planks) assert.equal(world.solid(ax, bottom, z), false);
  world.setGravity(-1);
  for (const z of planks) assert.equal(world.solid(ax, bottom, z), true);
  world.setGravity(1);
  for (const z of planks) assert.equal(world.solid(ax, bottom, z), false);
});

test('grit falls toward whichever floor is down', () => {
  const world = createWorld();
  world.set(5, 0, 5, BLOCK.STONE);
  world.set(5, 6, 5, BLOCK.STONE);
  world.set(5, 3, 5, BLOCK.GRIT);
  world.setGravity(1);
  assert.ok(settleGrit(world, 1) >= 1);
  assert.equal(world.get(5, 3, 5), BLOCK.AIR);
  assert.equal(world.get(5, 1, 5), BLOCK.GRIT);

  world.setGravity(-1);
  settleGrit(world, -1);
  assert.equal(world.get(5, 1, 5), BLOCK.AIR);
  assert.equal(world.get(5, 5, 5), BLOCK.GRIT);
});

test('the grit vault is sealed with gravity down and opens when the world turns', () => {
  const { world, gen } = build(3);
  const vault = gen.puzzles.find((puzzle) => puzzle.type === 'grit');
  assert.ok(vault);
  const ax = Math.floor(vault.x) - 3;
  const az = Math.floor(vault.z);
  const bottom = gen.ceilBottom[az * sx + ax];
  assert.equal(world.get(ax, bottom, az), BLOCK.GRIT);
  assert.equal(world.get(ax, bottom + 1, az), BLOCK.GRIT);

  world.setGravity(-1);
  settleGrit(world, -1);
  assert.equal(world.get(ax, bottom, az), BLOCK.AIR);
  assert.equal(world.get(ax, bottom + 1, az), BLOCK.AIR);
  assert.equal(world.get(ax + 2, bottom, az), BLOCK.AIR);
  assert.ok(vault.y > bottom && vault.y < bottom + 2);
});

test('the rim offers edge cells, but never the spawn column', () => {
  const { world, gen } = build(1);
  const cells = edgeCells(world, gen, gen.cores, gen.spawn);
  assert.ok(cells.length > 20);
  for (const cell of cells.slice(0, 60)) {
    assert.ok(cell.y > WORLD.yMin);
    assert.ok(Math.hypot(cell.x + 0.5 - gen.spawn.x, cell.z + 0.5 - gen.spawn.z) >= 3.2);
  }
});

test('a fresh world spawns the diver on solid ground', () => {
  const { world, gen } = build(3);
  const x = Math.floor(gen.spawn.x);
  const z = Math.floor(gen.spawn.z);
  assert.equal(world.solid(x, Math.floor(gen.spawn.y - 0.5), z), true);
  const cx = Math.floor(gen.ceilingSpawn.x);
  const cz = Math.floor(gen.ceilingSpawn.z);
  const ceilY = gen.ceilBottom[cz * WORLD.sx + cx];
  assert.equal(world.solid(cx, ceilY, cz), true);
  assert.ok(gen.ceilingSpawn.y < ceilY);
});
