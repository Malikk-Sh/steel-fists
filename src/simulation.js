import * as THREE from 'three';
import { createFighter } from './fighter.js';

const RIM = 8.45;
const ROUND_SECONDS = 90;
const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const temp = new THREE.Vector3();
const line = new THREE.Vector3();
const oldBase = new THREE.Vector3();
const oldTip = new THREE.Vector3();
const closest = new THREE.Vector3();
const dummy = new THREE.Object3D();
const zero = new THREE.Matrix4().makeScale(0, 0, 0);
const glow = { player: 0x66edff, enemy: 0xff9a47 };

const angleDiff = (angle, target) => Math.atan2(Math.sin(target - angle), Math.cos(target - angle));
const separation = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const smooth = (t) => t * t * (3 - 2 * t);

function segmentDistance(a, b, point) {
  line.subVectors(b, a);
  const n = clamp(temp.subVectors(point, a).dot(line) / (line.lengthSq() || 1), 0, 1);
  return closest.copy(a).addScaledVector(line, n).distanceTo(point);
}

// Interpolate both ends, so a fast blade cannot pass straight through a joint
// between two physics steps. Zero-length segments also work for a fist strike.
function sweptDistance(actor, point) {
  let best = Infinity;
  for (let i = 0; i <= 3; i++) {
    oldBase.lerpVectors(actor.lastBase, actor.base, i / 3);
    oldTip.lerpVectors(actor.lastTip, actor.tip, i / 3);
    best = Math.min(best, segmentDistance(oldBase, oldTip, point));
  }
  return best;
}

function trailMesh(scene, team) {
  const length = 9;
  const pos = new Float32Array(length * 6);
  const colors = new Float32Array(length * 8);
  const indices = [];
  const tint = new THREE.Color(glow[team]);
  for (let i = 0; i < length; i++) {
    const fade = 1 - i / (length - 1);
    colors.set([tint.r, tint.g, tint.b, fade * 0.75, tint.r, tint.g, tint.b, fade * 0.12], i * 8);
    if (i < length - 1) indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
  geometry.setIndex(indices);
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);
  return { mesh, pos, samples: 0, life: 0 };
}

function recordTrail(actor, dt) {
  const trail = actor.trail;
  if (actor.striking && !actor.missing.has('rightArm')) trail.life = 0.12;
  else trail.life = Math.max(0, trail.life - dt);
  if (trail.life === 0) {
    trail.mesh.visible = false;
    trail.samples = 0;
    return;
  }
  const values = trail.pos;
  values.copyWithin(6, 0, values.length - 6);
  actor.tip.toArray(values, 0);
  temp.lerpVectors(actor.base, actor.tip, 0.55).toArray(values, 3);
  trail.samples = Math.min(trail.samples + 1, values.length / 6);
  trail.mesh.geometry.attributes.position.needsUpdate = true;
  trail.mesh.geometry.setDrawRange(0, Math.max(0, trail.samples - 1) * 6);
  trail.mesh.material.opacity = Math.min(1, trail.life / 0.12);
  trail.mesh.visible = trail.samples > 1;
}

class Sparks {
  constructor(scene) {
    this.items = Array.from({ length: 88 }, () => ({
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      life: 0,
      max: 1,
    }));
    this.index = 0;
    this.mesh = new THREE.InstancedMesh(
      new THREE.OctahedronGeometry(1),
      new THREE.MeshBasicMaterial({ toneMapped: false }),
      this.items.length,
    );
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < this.items.length; i++) this.mesh.setMatrixAt(i, zero);
    scene.add(this.mesh);
  }
  emit(point, tint, count = 15) {
    for (let i = 0; i < count; i++) {
      const id = this.index++ % this.items.length;
      const spark = this.items[id];
      const speed = 2 + Math.random() * 7;
      spark.pos.copy(point);
      spark.vel
        .set(Math.random() - 0.5, Math.random() * 0.9 + 0.08, Math.random() - 0.5)
        .normalize()
        .multiplyScalar(speed);
      spark.max = spark.life = 0.13 + Math.random() * 0.27;
      this.mesh.setColorAt(id, new THREE.Color(i % 3 === 0 ? 0xfff1c5 : tint));
    }
    this.mesh.instanceColor.needsUpdate = true;
  }
  update(dt) {
    for (let i = 0; i < this.items.length; i++) {
      const p = this.items[i];
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        this.mesh.setMatrixAt(i, zero);
        continue;
      }
      p.vel.y -= 10 * dt;
      p.pos.addScaledVector(p.vel, dt);
      dummy.position.copy(p.pos);
      dummy.quaternion.setFromUnitVectors(up, temp.copy(p.vel).normalize());
      const f = p.life / p.max;
      dummy.scale.set(0.022 * f, 0.12 * f + 0.02, 0.022 * f);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
const up = new THREE.Vector3(0, 1, 0);

function powerCell(scene, x, z) {
  const object = new THREE.Group();
  const shell = new THREE.MeshStandardMaterial({
    color: 0x343f48,
    metalness: 0.55,
    roughness: 0.57,
    flatShading: true,
  });
  const cap = new THREE.MeshStandardMaterial({ color: 0xd0853d, metalness: 0.33, roughness: 0.63 });
  const light = new THREE.MeshStandardMaterial({
    color: 0x8ad6e7,
    emissive: 0x32b9d0,
    emissiveIntensity: 0.8,
  });
  function cylinder(radius, height, y, material) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 8), material);
    m.position.y = y;
    m.castShadow = true;
    m.receiveShadow = true;
    object.add(m);
  }
  cylinder(0.21, 0.54, 0, shell);
  cylinder(0.24, 0.085, -0.24, cap);
  cylinder(0.24, 0.085, 0.24, cap);
  cylinder(0.22, 0.047, 0.125, light);
  cylinder(0.22, 0.047, -0.125, light);
  scene.add(object);
  object.position.set(x, 0.29, z);
  return {
    object,
    light,
    pos: object.position,
    spawn: object.position.clone(),
    vel: new THREE.Vector3(),
    spin: new THREE.Vector3(),
    held: false,
    launched: 0,
    contact: new Set(),
  };
}

function disposeObject(root) {
  const materials = new Set();
  root.traverse((object) => {
    if (!object.isMesh) return;
    object.geometry.dispose();
    materials.add(object.material);
  });
  for (const material of materials) material.dispose();
  root.removeFromParent();
}

export class Duel {
  constructor(scene, { onEvent = () => {} } = {}) {
    this.scene = scene;
    this.onEvent = onEvent;
    this.actors = [];
    this.cells = [];
    this.sparks = new Sparks(scene);
    this.tether = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({
        color: 0x81eeff,
        transparent: true,
        opacity: 0.75,
        toneMapped: false,
      }),
    );
    this.tether.geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(6), 3).setUsage(THREE.DynamicDrawUsage),
    );
    this.tether.visible = false;
    this.tether.frustumCulled = false;
    scene.add(this.tether);
  }
  emit(type, data = {}) {
    this.onEvent({ type, ...data });
  }
  addActor(team, x, z, heading) {
    const actor = {
      id: this.actors.length,
      team,
      x,
      z,
      y: 0,
      vx: 0,
      vz: 0,
      vy: 0,
      heading,
      hp: 100,
      maxHp: 100,
      speed: 0,
      phase: team === 'player' ? 0 : 1.63,
      swing: 0,
      guard: false,
      hit: 0,
      dead: false,
      lean: 0,
      aim: 0,
      lift: 0,
      fall: 0,
      falling: false,
      roll: 0,
      pitch: 0,
      readyStance: team === 'player' ? 0.68 : 0.12,
      movingContacts: new Set(),
      cooldown: 0,
      combo: 1,
      attack: null,
      striking: false,
      lock: 0,
      brace: 0,
      missing: new Set(),
      damage: {},
      prevAim: null,
      wasMoving: false,
      think: 0.6 + 0.18 * this.actors.length,
      intent: 'approach',
      side: this.actors.length % 2 ? 1 : -1,
      lastBase: new THREE.Vector3(),
      lastTip: new THREE.Vector3(),
      base: new THREE.Vector3(),
      tip: new THREE.Vector3(),
      fighter: createFighter(
        this.scene,
        team,
        (px, pz) => this.edgeClearance(px, pz) >= 0,
        this.actors.length === 2,
      ),
      trail: trailMesh(this.scene, team),
    };
    this.actors.push(actor);
    this.pose(actor, 0);
    actor.lastBase.copy(actor.base);
    actor.lastTip.copy(actor.tip);
    return actor;
  }
  reset(round = 1, arena = {}) {
    this.clearRound();
    this.round = round;
    this.arena = arena;
    this.time = ROUND_SECONDS;
    this.finished = false;
    this.elapsed = 0;
    this.hasPlayed = false;
    this.held = null;
    this.tether.visible = false;
    this.lastAim = { x: 1, z: 0 };
    this.addActor('player', -2, 0.5, 1.83);
    this.addActor('enemy', 2, -0.55, -1.31);
    if (round >= 3) this.addActor('enemy', 0.65, -4.05, -0.6);
    this.cells.push(powerCell(this.scene, -3.5, -1.9), powerCell(this.scene, 3.7, 2.15));
  }
  clearRound() {
    for (const a of this.actors) {
      a.fighter.dispose();
      disposeObject(a.trail.mesh);
    }
    for (const c of this.cells) disposeObject(c.object);
    this.actors.length = 0;
    this.cells.length = 0;
    for (let i = 0; i < this.sparks.items.length; i++) {
      this.sparks.items[i].life = 0;
      this.sparks.mesh.setMatrixAt(i, zero);
    }
    this.sparks.mesh.instanceMatrix.needsUpdate = true;
  }
  pose(a, dt) {
    a.fighter.pose(a, dt);
    a.lastBase.copy(a.base);
    a.lastTip.copy(a.tip);
    if (a.missing.has('rightArm')) {
      a.fighter.unarmedContact(a.base, a.tip);
    } else {
      a.base.copy(a.fighter.hilt());
      a.tip.copy(a.fighter.tip());
    }
  }
  startAttack(a, heavy = false) {
    if (a.dead || a.falling || a.attack || a.cooldown > 0 || a.lock > 0) return false;
    const bot = a.team === 'enemy';
    const wind = (heavy ? 0.24 : 0.17) + (bot ? (a.id === 2 ? 0.15 : 0.24) : 0);
    a.attack = {
      time: 0,
      wind,
      cut: heavy ? 0.25 : 0.21,
      end: heavy ? 0.25 : 0.19,
      heavy,
      dir: a.combo,
      contacts: new Set(),
    };
    a.combo *= -1;
    a.guard = false;
    a.brace = 0;
    return true;
  }
  attackPose(a, dt) {
    a.striking = false;
    const s = a.attack;
    if (!s) {
      a.swing *= Math.exp(-12 * dt);
      a.lift *= Math.exp(-12 * dt);
      return;
    }
    // Early opponents show their wind-up long enough for a first-time player to guard.
    s.time += dt;
    if (s.time < s.wind) {
      const preparation = smooth(s.time / s.wind);
      a.swing = -s.dir * preparation;
      a.lift = s.heavy ? preparation : 0;
      return;
    }
    const t = s.time - s.wind;
    a.lift = s.heavy ? 1 - smooth(Math.min(1, t / s.cut)) : 0;
    if (t <= s.cut) {
      if (!s.swung) {
        s.swung = true;
        const push = s.heavy ? 2.7 : 1.9;
        a.vx += Math.sin(a.heading) * push;
        a.vz += Math.cos(a.heading) * push;
        this.emit('swing', { actor: a });
      }
      a.swing = s.dir * (2 * smooth(t / s.cut) - 1);
      a.striking = true;
    } else if (t <= s.cut + s.end) a.swing = s.dir * (1 - smooth((t - s.cut) / s.end));
    else {
      a.attack = null;
      a.swing = 0;
      a.cooldown = a.team === 'player' ? 0.075 : 0.7 + Math.random() * 0.42;
    }
  }
  face(a, dx, dz, dt, rate = 11) {
    if (Math.abs(dx) + Math.abs(dz) < 0.001) return;
    const diff = angleDiff(a.heading, Math.atan2(dx, dz));
    a.heading += diff * (1 - Math.exp(-rate * dt));
    a.lean += (clamp(diff * 0.5, -1, 1) - a.lean) * (1 - Math.exp(-7 * dt));
  }
  steer(a, x, z, dt) {
    const n = Math.max(1, Math.hypot(x, z));
    const legs = Number(a.missing.has('leftLeg')) + Number(a.missing.has('rightLeg'));
    const stride = legs === 0 ? 1 : legs === 1 ? 0.72 : 0.3;
    const max =
      (a.team === 'player' ? 4.5 : a.id === 2 ? 3.9 : 3.6) *
      stride *
      (a.guard ? 0.65 : 1) *
      (a.attack ? 0.68 : 1);
    const strength = 1 - Math.exp(-(a.y > 0.05 ? 1.6 : a.hit > 0.4 ? 2.8 : 6.6) * dt);
    a.vx += ((x / n) * max - a.vx) * strength;
    a.vz += ((z / n) * max - a.vz) * strength;
  }
  playerStep(a, input, dt, edge) {
    const foe = this.actors
      .slice(1)
      .filter((b) => !b.dead && !b.falling)
      .sort((b, c) => separation(a, b) - separation(a, c))[0];
    const mx = input.moveX || 0,
      mz = input.moveZ || 0;
    const moving = Math.hypot(mx, mz) > 0.16;
    const finalAim = edge && input.releasedAim;
    const ax = finalAim ? finalAim.x : input.aimX || 0;
    const az = finalAim ? finalAim.z : input.aimZ || 0;
    const aimStrength = Math.hypot(ax, az);
    const aiming = (input.aiming || finalAim) && aimStrength > 0.16;
    const aimAngle = Math.atan2(ax, az);
    if (aiming) {
      this.lastAim = { x: ax / aimStrength, z: az / aimStrength };
      if (!finalAim) this.tryGrab(a);
    }
    if (!a.attack?.swung && aiming)
      a.aim = clamp(finalAim ? finalAim.height : input.aimHeight || 0, -1, 1);
    else if (!a.attack) a.aim = 0;
    const hadItem = !!this.held;
    if (hadItem && ((edge && input.aimReleased) || (!aiming && (!input.aiming || input.dragRelease))))
      this.toss(a);
    const flick =
      aiming &&
      aimStrength > 0.48 &&
      (a.prevAim === null || Math.abs(angleDiff(a.prevAim, aimAngle)) > 0.65);
    if (!aiming || flick) a.prevAim = aiming ? aimAngle : null;
    const stepRelease = a.wasMoving && !moving;
    a.wasMoving = moving;
    const released = (edge && input.dragRelease) || stepRelease;
    if (released) a.brace = 0.55;
    a.guard = !a.attack && (Boolean(input.guard) || a.brace > 0) && !this.held;
    if (
      !hadItem &&
      !this.held &&
      ((edge && input.attack) || flick || (released && foe && separation(a, foe) < 3.5))
    ) {
      this.startAttack(a, released);
    }
    if (!a.attack?.swung) {
      if (aiming) this.face(a, ax, az, dt, 17);
      else if (foe && (!moving || separation(a, foe) < 4.8)) this.face(a, foe.x - a.x, foe.z - a.z, dt);
      else if (moving) this.face(a, mx, mz, dt);
    }
    this.steer(a, mx, mz, dt);
  }
  botStep(a, dt) {
    const hero = this.actors[0];
    if (hero.dead || hero.falling) {
      this.steer(a, 0, 0, dt);
      return;
    }
    const range = separation(a, hero) || 0.001;
    const dx = (hero.x - a.x) / range,
      dz = (hero.z - a.z) / range;
    if (!a.attack?.swung) this.face(a, dx, dz, dt, 9);
    a.think -= dt;
    if (a.think <= 0 && !a.attack && a.lock <= 0) {
      a.think = 0.23 + Math.random() * 0.28;
      if (Math.random() < 0.14) a.side *= -1;
      const threat = hero.attack && !hero.attack.swung && range < 2.6;
      if (threat && !a.missing.has('rightArm') && Math.random() < 0.67) {
        a.intent = 'guard';
        a.brace = 0.36;
      } else if (range < (a.missing.has('rightArm') ? 1.38 : 2.23) && a.cooldown <= 0) {
        a.intent = 'strike';
        this.startAttack(a, Math.random() < 0.25);
      } else {
        const preferred = a.missing.has('rightArm') ? 1.05 : 1.95;
        a.intent =
          range < preferred - 0.4 ? 'retreat' : range < preferred + 0.35 ? 'circle' : 'approach';
      }
    }
    a.guard = a.brace > 0 && !a.attack;
    let advance =
      a.intent === 'retreat' ? -0.62 : a.intent === 'approach' ? 0.78 : a.intent === 'strike' ? 0.1 : 0;
    if (range < 1.05) advance = -0.3;
    const side = (a.intent === 'circle' ? 0.64 : 0.16) * a.side;
    let mx = dx * advance + dz * side,
      mz = dz * advance - dx * side;
    for (const post of this.arena.obstacles || []) {
      const ox = post.x - a.x,
        oz = post.z - a.z;
      const ahead = ox * dx + oz * dz,
        lateral = ox * dz - oz * dx;
      if (ahead > 0 && ahead < 1.8 && Math.abs(lateral) < post.r + 0.43) {
        const turn = lateral === 0 ? a.side : -Math.sign(lateral);
        mx += dz * turn * 0.9;
        mz -= dx * turn * 0.9;
      }
    }
    for (const ally of this.actors) {
      if (ally === a || ally.team !== a.team || ally.dead) continue;
      const gap = separation(a, ally);
      if (gap < 2 && gap > 0.01) {
        mx += ((a.x - ally.x) / gap) * (2 - gap) * 0.75;
        mz += ((a.z - ally.z) / gap) * (2 - gap) * 0.75;
      }
    }
    const r = Math.hypot(a.x, a.z);
    if (r > RIM - 1.45) {
      mx -= (a.x / r) * 0.8;
      mz -= (a.z / r) * 0.8;
    }
    this.steer(a, mx, mz, dt);
  }
  edgeClearance(x, z) {
    return this.arena?.edgeClearance?.(x, z) ?? RIM - Math.hypot(x, z);
  }
  launcherAt(x, z) {
    return this.arena?.launchers?.find((pad) => Math.hypot(x - pad.x, z - pad.z) < pad.r);
  }
  constrain(a) {
    for (const obstacle of this.arena?.obstacles || []) {
      const d = separation(a, obstacle),
        r = obstacle.r + 0.29;
      if (d >= r || d < 0.0001) continue;
      const dx = (a.x - obstacle.x) / d,
        dz = (a.z - obstacle.z) / d;
      a.x = obstacle.x + dx * r;
      a.z = obstacle.z + dz * r;
      const dot = a.vx * dx + a.vz * dz;
      if (dot < 0) {
        a.vx -= dx * dot;
        a.vz -= dz * dot;
      }
    }
    const gap = this.edgeClearance(a.x, a.z);
    if (gap < 0.47 && gap > 0 && !a.atLip && a.speed > 1.5 && a.y < 0.035) {
      a.vy = Math.max(a.vy, 3.7);
    }
    a.atLip = gap < 0.47;
    if (gap < -0.08 && !a.falling) {
      a.falling = true;
      a.attack = null;
      a.striking = false;
      a.guard = false;
    }
    const pad = this.launcherAt(a.x, a.z);
    if (!pad) a.lastPad = null;
    else if (pad !== a.lastPad && !a.dead && a.y < 0.12 && a.vy <= 0.1) {
      a.vy = pad.impulse;
      pad.fire?.();
      this.emit('launch', { actor: a, pad });
      a.lastPad = pad;
    }
  }
  integrate(a, dt) {
    a.x += a.vx * dt;
    a.z += a.vz * dt;
    if (!a.falling) this.constrain(a);
    if (a.falling || a.y > 0 || a.vy > 0) {
      a.vy -= 16 * dt;
      a.y += a.vy * dt;
      if (!a.falling && a.y < 0) {
        a.y = 0;
        a.vy = 0;
      }
      if (a.falling && a.y < -1.75 && !a.dead) this.kill(a);
      a.y = Math.max(-12, a.y);
    }
    if (a.dead || a.falling) {
      a.fall = Math.min(1, a.fall + dt * 2.3);
      a.vx *= Math.exp(-dt * (a.falling ? 1 : 5));
      a.vz *= Math.exp(-dt * (a.falling ? 1 : 5));
    }
    a.speed = Math.hypot(a.vx, a.vz);
    a.phase += dt * (1.8 + a.speed * 3.2);
  }
  separateActors() {
    for (let i = 0; i < this.actors.length; i++)
      for (let j = i + 1; j < this.actors.length; j++) {
        const a = this.actors[i],
          b = this.actors[j];
        if (a.dead || b.dead || a.falling || b.falling) continue;
        const d = separation(a, b),
          min = 0.66;
        if (d >= min) continue;
        const dx = (a.x - b.x) / (d || 1),
          dz = (a.z - b.z) / (d || 1),
          push = (min - d) * 0.5;
        a.x += dx * push;
        a.z += dz * push;
        b.x -= dx * push;
        b.z -= dz * push;
      }
  }
  clash(a, b, point) {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      n = Math.hypot(dx, dz) || 1;
    a.vx -= (dx / n) * 3;
    a.vz -= (dz / n) * 3;
    b.vx += (dx / n) * 0.8;
    b.vz += (dz / n) * 0.8;
    a.lock = 0.24;
    a.cooldown = 0.3;
    a.attack = null;
    a.striking = false;
    a.hit = 0.35;
    b.cooldown = Math.min(b.cooldown, 0.08);
    this.sparks.emit(point, 0xffd975, 20);
    this.emit('clash', { actor: a, target: b, position: point.clone() });
  }
  damage(a, b, amount, part, point, force, section = 'upper') {
    if (b.dead || b.falling) return;
    b.hp = Math.max(0, b.hp - amount);
    b.hit = 1;
    b.vx += force.x;
    b.vz += force.z;
    b.vy = Math.max(b.vy, force.y);
    b.roll = clamp((force.z * Math.sin(b.heading) - force.x * Math.cos(b.heading)) * 0.12, -0.7, 0.7);
    b.pitch = clamp((force.z * Math.cos(b.heading) + force.x * Math.sin(b.heading)) * 0.14, -0.7, 0.7);
    b.damage[part] = (b.damage[part] || 0) + amount;
    this.sparks.emit(point, glow[a.team], 15);
    this.emit('hit', { actor: a, target: b, amount, part, position: point.clone() });
    if (part !== 'head' && part !== 'core' && !b.missing.has(part) && b.damage[part] >= 34) {
      b.missing.add(part);
      b.fighter.detach(
        part,
        force
          .clone()
          .multiplyScalar(0.72)
          .add(new THREE.Vector3(0, 2.1, 0)),
        section,
      );
      this.sparks.emit(point, 0xffc36d, 17);
      this.emit('sever', { actor: a, target: b, part, section, position: point.clone() });
    }
    if (b.hp <= 0) this.kill(b);
  }
  kill(a) {
    a.dead = true;
    a.hp = 0;
    a.guard = false;
    a.attack = null;
    a.striking = false;
  }
  contacts(dt) {
    for (const a of this.actors) {
      // A moving, exposed edge can cut while the character drags it. One pass
      // through an opponent counts once, even across many simulation steps.
      const dragging =
        !a.attack &&
        !a.guard &&
        !a.missing.has('rightArm') &&
        a.speed > 2.55 &&
        a.tip.distanceToSquared(a.lastTip) > (dt * 2) ** 2;
      if (a.speed < 1.5 || a.attack) a.movingContacts.clear();
      if (a.dead || a.falling || (!dragging && (!a.striking || !a.attack))) continue;
      for (const b of this.actors) {
        if (a.team === b.team || b.dead || b.falling) continue;
        if (separation(a, b) > 3.7) {
          a.movingContacts.delete(b.id);
          continue;
        }
        if (!dragging && !a.attack) break;
        const contacted = dragging ? a.movingContacts : a.attack.contacts;
        if (contacted.has(b.id)) continue;
        const heavy = Boolean(a.attack?.heavy);
        const front = Math.abs(angleDiff(b.heading, Math.atan2(a.x - b.x, a.z - b.z))) < 1.35;
        if (
          !a.missing.has('rightArm') &&
          !b.missing.has('rightArm') &&
          (b.guard || b.striking) &&
          front
        ) {
          temp.lerpVectors(b.base, b.tip, 0.51);
          // sweptDistance reuses temp; retain this target independently.
          const center = temp.clone();
          if (
            sweptDistance(a, center) < 0.33 ||
            sweptDistance(a, b.tip) < 0.25 ||
            sweptDistance(a, b.base) < 0.28
          ) {
            contacted.add(b.id);
            if (b.attack) b.attack.contacts.add(a.id);
            this.clash(a, b, center);
            continue;
          }
        }
        let best = null,
          score = Infinity;
        for (const target of b.fighter.targets()) {
          if (b.missing.has(target.part)) continue;
          const gap = sweptDistance(a, target.point) - target.radius;
          if (gap < 0.13 && gap < score) {
            best = target;
            score = gap;
          }
        }
        if (!best) continue;
        contacted.add(b.id);
        if (b.guard && front && !b.missing.has('rightArm')) {
          this.clash(a, b, best.point);
          continue;
        }
        const unarmed = a.missing.has('rightArm');
        const extra = Math.min(6, a.tip.distanceTo(a.lastTip) * 17);
        const power =
          (unarmed ? 12 : dragging ? 15 : heavy ? 33 : 25) + extra + (best.part === 'head' ? 5 : 0);
        const amount = Math.round(power * (a.team === 'enemy' ? 0.66 : 1));
        const n = separation(a, b) || 1;
        const force = new THREE.Vector3(
          (b.x - a.x) / n,
          heavy ? 0.46 : 0.26,
          (b.z - a.z) / n,
        ).multiplyScalar(unarmed ? 2.4 : heavy ? 5.8 : 4.5);
        this.damage(a, b, amount, best.part, best.point, force, best.section);
      }
    }
  }
  tryGrab(a) {
    if (this.held || a.dead || a.attack || a.missing.has('leftArm')) return;
    const dir = this.lastAim;
    let nearest = 3.65,
      candidate;
    for (const cell of this.cells) {
      if (cell.launched > 0 || cell.pos.y < 0) continue;
      const dx = cell.pos.x - a.x,
        dz = cell.pos.z - a.z,
        d = Math.hypot(dx, dz);
      if (d < nearest && d > 0.03 && (dx * dir.x + dz * dir.z) / d > 0.9) {
        nearest = d;
        candidate = cell;
      }
    }
    if (candidate) {
      this.held = candidate;
      candidate.held = true;
      candidate.vel.set(0, 0, 0);
      this.emit('grab', { actor: a });
    }
  }
  toss(a) {
    const c = this.held;
    if (!c) return;
    c.held = false;
    c.launched = 1.6;
    c.contact.clear();
    c.vel.set(this.lastAim.x * 12 + a.vx * 0.2, 2.3, this.lastAim.z * 12 + a.vz * 0.2);
    c.spin.set(4, 7, 2);
    this.held = null;
    this.emit('throw', { actor: a, position: c.pos.clone() });
  }
  cellsStep(dt) {
    const hero = this.actors[0];
    this.tether.visible = !!this.held;
    for (const c of this.cells) {
      if (c.held) {
        if (hero.dead || hero.falling || hero.missing.has('leftArm')) {
          this.toss(hero);
          continue;
        }
        c.pos.lerp(
          temp.set(
            hero.x + this.lastAim.x * 1.08,
            1.3 + hero.y + Math.sin(this.elapsed * 5) * 0.055,
            hero.z + this.lastAim.z * 1.08,
          ),
          1 - Math.exp(-10 * dt),
        );
        c.object.rotation.y += dt * 3;
        c.light.emissiveIntensity = 2;
        const attr = this.tether.geometry.attributes.position;
        attr.setXYZ(
          0,
          hero.x + 0.23 * Math.cos(hero.heading),
          hero.y + 1.2,
          hero.z - 0.23 * Math.sin(hero.heading),
        );
        attr.setXYZ(1, c.pos.x, c.pos.y, c.pos.z);
        attr.needsUpdate = true;
        continue;
      }
      c.light.emissiveIntensity = 0.8;
      c.launched = Math.max(0, c.launched - dt);
      c.vel.y -= 12 * dt;
      c.pos.addScaledVector(c.vel, dt);
      if (this.edgeClearance(c.pos.x, c.pos.z) > 0 && c.pos.y < 0.28) {
        c.pos.y = 0.28;
        c.vel.y = Math.abs(c.vel.y) > 0.6 ? Math.abs(c.vel.y) * 0.32 : 0;
        c.vel.x *= Math.exp(-4 * dt);
        c.vel.z *= Math.exp(-4 * dt);
        c.spin.multiplyScalar(Math.exp(-5 * dt));
      }
      const pad = this.launcherAt(c.pos.x, c.pos.z);
      if (!pad) c.lastPad = null;
      else if (pad !== c.lastPad && c.pos.y < 0.45) {
        c.vel.y = pad.impulse * 0.88;
        pad.fire?.();
        c.lastPad = pad;
      }
      for (const obstacle of this.arena?.obstacles || []) {
        const dx = c.pos.x - obstacle.x,
          dz = c.pos.z - obstacle.z;
        const distance = Math.hypot(dx, dz),
          radius = obstacle.r + 0.22;
        if (distance >= radius || distance < 0.0001 || c.pos.y > 1.7 || c.pos.y < 0) continue;
        c.pos.x = obstacle.x + (dx / distance) * radius;
        c.pos.z = obstacle.z + (dz / distance) * radius;
        const velocity = (c.vel.x * dx + c.vel.z * dz) / distance;
        if (velocity < 0) {
          c.vel.x -= (1.36 * velocity * dx) / distance;
          c.vel.z -= (1.36 * velocity * dz) / distance;
        }
      }
      c.object.rotation.x += c.spin.x * dt;
      c.object.rotation.y += c.spin.y * dt;
      c.object.rotation.z += c.spin.z * dt;
      if (c.pos.y < -9) {
        c.pos.copy(c.spawn);
        c.vel.set(0, 0, 0);
        c.spin.set(0, 0, 0);
        c.object.rotation.set(0, 0, 0);
        c.launched = 0;
      }
      for (const a of this.actors) {
        if (
          a.dead ||
          a.falling ||
          c.pos.y > 2.5 + a.y ||
          c.pos.y < a.y ||
          (a === hero && c.launched > 0)
        )
          continue;
        const dx = a.x - c.pos.x,
          dz = a.z - c.pos.z,
          d = Math.hypot(dx, dz);
        if (d > 0.61 || d < 0.0001) continue;
        if (c.launched > 0 && !c.contact.has(a.id) && c.vel.length() > 3) {
          c.contact.add(a.id);
          const impulse = c.vel.clone().multiplyScalar(0.55);
          impulse.y = 2;
          this.damage(hero, a, 31, 'core', c.pos, impulse);
          c.vel.multiplyScalar(-0.28);
          c.vel.y = 2.8;
          c.launched = 0;
        } else {
          c.pos.x = a.x - (dx / d) * 0.62;
          c.pos.z = a.z - (dz / d) * 0.62;
          c.vel.x -= (dx / d) * dt * 3;
          c.vel.z -= (dz / d) * dt * 3;
        }
      }
    }
  }
  result() {
    const [hero, ...bots] = this.actors;
    let result;
    if (hero.dead) result = 'lose';
    else if (bots.every((b) => b.dead)) result = 'win';
    else if (this.time <= 0) {
      const remaining = bots.reduce((n, b) => n + b.hp, 0) / bots.length;
      result = hero.hp > remaining ? 'win' : 'lose';
    }
    if (result) {
      this.finished = result;
      this.emit(result, { round: this.round, actor: hero });
    }
  }
  step(dt, input, edge) {
    this.time = Math.max(0, this.time - dt);
    for (const a of this.actors) {
      a.readyStance = 0;
      a.cooldown = Math.max(0, a.cooldown - dt);
      a.lock = Math.max(0, a.lock - dt);
      a.brace = Math.max(0, a.brace - dt);
      a.hit = Math.max(0, a.hit - dt * 3.55);
      if (!a.dead && !a.falling) {
        if (a.team === 'player') this.playerStep(a, input, dt, edge);
        else this.botStep(a, dt);
        this.attackPose(a, dt);
      }
      this.integrate(a, dt);
    }
    this.separateActors();
    for (const a of this.actors) {
      this.pose(a, dt);
      recordTrail(a, dt);
    }
    this.contacts(dt);
    this.cellsStep(dt);
    this.result();
  }
  update(dt, input = {}, active = true) {
    if (!this.actors.length || !Number.isFinite(dt) || dt <= 0) return;
    if (active) this.hasPlayed = true;
    if (!active && this.hasPlayed && !this.finished) return;
    const elapsed = Math.min(dt, 0.18),
      steps = Math.ceil(elapsed / (1 / 60)),
      interval = elapsed / steps;
    for (let i = 0; i < steps; i++) {
      this.elapsed += interval;
      if (active && !this.finished) this.step(interval, input, i === 0);
      else
        for (const a of this.actors) {
          if (this.finished && (a.dead || a.falling)) this.integrate(a, interval);
          else if (!a.attack) a.phase += interval * 1.25;
          this.pose(a, interval);
          if (this.finished) {
            a.striking = false;
            recordTrail(a, interval);
          }
        }
      this.sparks.update(interval);
    }
  }
  dispose() {
    this.clearRound();
    this.sparks.dispose();
    this.tether.removeFromParent();
    this.tether.geometry.dispose();
    this.tether.material.dispose();
  }
}
