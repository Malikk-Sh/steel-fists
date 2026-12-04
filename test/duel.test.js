import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { Duel } from '../src/simulation.js';

const frame = 1 / 60;

function arena(t) {
  // Bots make tactical decisions, so use the same choices on every test run.
  let seed = 432156;
  t.mock.method(Math, 'random', () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  });
  const scene = new Scene();
  const events = [];
  const duel = new Duel(scene, { onEvent: (event) => events.push(event) });
  duel.reset(1);
  t.after(() => {
    duel.dispose();
    assert.equal(
      scene.children.length,
      0,
      'leaving the game removes actors, detached parts and effects',
    );
  });
  return { duel, events };
}

function advance(duel, frames, input = {}) {
  for (let i = 0; i < frames; i++) duel.update(frame, input);
}

test('movement accelerates, respects arena obstacles and pauses with the round clock', (t) => {
  const { duel } = arena(t);
  const [hero] = duel.actors;
  const startX = hero.x;
  const startTime = duel.time;
  duel.update(frame, { moveX: 1 }, false);
  assert.equal(hero.x, startX);
  assert.equal(duel.time, startTime);
  duel.update(frame, { moveX: -1 });
  const firstStep = startX - hero.x;
  advance(duel, 15, { moveX: -1 });
  assert.ok(firstStep > 0 && startX - hero.x > 16 * firstStep);
  assert.ok(duel.time < startTime);

  const post = { x: startX - 1.8, z: hero.z, r: 0.5 };
  duel.reset(1, { obstacles: [post] });
  advance(duel, 50, { moveX: -1 });
  const [runner] = duel.actors;
  assert.ok(runner.x > post.x + post.r && runner.x < startX - 0.5);
});

test('running over the edge ends a round once and a later round resets with two bots', (t) => {
  const { duel, events } = arena(t);
  advance(duel, 230, { moveX: -1 });
  assert.equal(duel.finished, 'lose');
  assert.equal(duel.actors[0].falling, true);
  assert.equal(events.filter((e) => e.type === 'lose').length, 1);

  duel.reset(3);
  assert.equal(duel.finished, false);
  assert.equal(duel.actors.filter((a) => a.team === 'enemy').length, 2);
  assert.ok(duel.actors.every((a) => !a.dead && a.hp === a.maxHp));
});

test('attacking bots close the distance and a facing guard parries a live blade', (t) => {
  const { duel, events } = arena(t);
  const [hero, bot] = duel.actors;
  const gap = () => Math.hypot(hero.x - bot.x, hero.z - bot.z);
  const initialGap = gap();
  advance(duel, 45, { guard: true });
  assert.ok(gap() < initialGap);
  advance(duel, 360, { guard: true });
  assert.ok(events.some((e) => e.type === 'swing' && e.actor === bot));
  assert.ok(events.some((e) => e.type === 'clash' && e.target === hero));
  assert.equal(hero.hp, hero.maxHp);
});

test('blade sweeps make contact and the round awards a single win', (t) => {
  const { duel, events } = arena(t);
  const [hero, bot] = duel.actors;
  for (let i = 0; i < 1200 && !duel.finished; i++) {
    const dx = bot.x - hero.x;
    const dz = bot.z - hero.z;
    const distance = Math.hypot(dx, dz);
    const advance = distance > 1.65 ? 1 : 0;
    duel.update(frame, {
      moveX: (advance * dx) / distance,
      moveZ: (advance * dz) / distance,
      attack: distance < 2.4,
    });
  }
  assert.ok(events.some((e) => e.type === 'hit' && e.actor === hero && e.target === bot));
  assert.equal(duel.finished, 'win');
  advance(duel, 30);
  assert.equal(events.filter((e) => e.type === 'win').length, 1);
});

test('a severed limb leaves the hit targets, combat continues, and a new round restores it', (t) => {
  const { duel, events } = arena(t);
  const [hero, bot] = duel.actors;
  const part = 'rightArm';
  const target = hero.fighter
    .targets()
    .find((target) => target.part === part && target.section === 'lower');
  assert.ok(target);
  duel.damage(bot, hero, 40, part, target.point.clone(), new Vector3(0.1, 1, 0.2), target.section);
  assert.ok(hero.hp > 0 && !hero.dead);
  assert.ok(hero.missing.has(part));
  assert.equal(
    hero.fighter.targets().some((target) => target.part === part),
    false,
  );
  assert.equal(
    events.filter((e) => e.type === 'sever' && e.part === part && e.section === 'lower').length,
    1,
  );
  const startX = hero.x;
  advance(duel, 32, { moveX: -1, attack: true });
  assert.ok(hero.x < startX && events.some((e) => e.type === 'swing' && e.actor === hero));
  assert.equal(
    hero.fighter.targets().some((target) => target.part === part),
    false,
  );
  duel.reset(1);
  assert.ok(duel.actors[0].fighter.targets().some((target) => target.part === part));
});

test('holding the right stick pulls an arena cell and releasing it throws it into an opponent', (t) => {
  const { duel, events } = arena(t);
  const [hero, bot] = duel.actors;
  const [cell] = duel.cells;
  const aim = (x, z) => {
    const length = Math.hypot(x, z);
    return { aiming: true, aimX: x / length, aimZ: z / length };
  };
  advance(duel, 10, aim(cell.pos.x - hero.x, cell.pos.z - hero.z));
  assert.equal(duel.held, cell);
  assert.ok(cell.pos.y > 0.5);
  for (let i = 0; i < 15; i++) duel.update(frame, aim(bot.x - hero.x, bot.z - hero.z));
  const before = bot.hp;
  duel.update(frame, { dragRelease: true });
  assert.equal(duel.held, null);
  assert.ok(events.some((e) => e.type === 'throw'));
  advance(duel, 20);
  assert.ok(bot.hp < before);
  assert.ok(events.some((e) => e.type === 'hit' && e.target === bot && e.part === 'core'));
});

test('a blade carried at running speed cuts on contact before the first swing', (t) => {
  const { duel, events } = arena(t);
  const [hero, bot] = duel.actors;
  for (let i = 0; i < 47; i++) {
    const dx = bot.x - hero.x,
      dz = bot.z - hero.z;
    const distance = Math.hypot(dx, dz);
    duel.update(frame, { moveX: dx / distance, moveZ: dz / distance });
  }
  assert.ok(bot.hp < bot.maxHp);
  assert.equal(events.filter((e) => e.actor === hero && e.type === 'hit').length, 1);
  assert.equal(
    events.some((e) => e.actor === hero && e.type === 'swing'),
    false,
  );
});

test('a pressure plate launches a fighter once, who lands under gravity', (t) => {
  const { duel, events } = arena(t);
  const launcher = { x: -2, z: 0.5, r: 1, impulse: 6.25 };
  duel.reset(1, { launchers: [launcher] });
  const [hero] = duel.actors;
  advance(duel, 20, { guard: true });
  assert.ok(hero.y > 1);
  advance(duel, 35, { guard: true });
  assert.equal(hero.y, 0);
  assert.equal(events.filter((e) => e.type === 'launch' && e.actor === hero).length, 1);
});

test('a flick released between frames sets the final direction of a thrown cell', (t) => {
  const { duel } = arena(t);
  const [hero] = duel.actors,
    [cell] = duel.cells;
  const dx = cell.pos.x - hero.x,
    dz = cell.pos.z - hero.z;
  const distance = Math.hypot(dx, dz);
  advance(duel, 10, { aiming: true, aimX: dx / distance, aimZ: dz / distance });
  assert.equal(duel.held, cell);
  duel.update(frame, { aimReleased: true, dragRelease: true, releasedAim: { x: 1, z: 0, height: 0 } });
  assert.equal(duel.held, null);
  assert.ok(cell.vel.x > 10 && Math.abs(cell.vel.z) < 0.1);
});
