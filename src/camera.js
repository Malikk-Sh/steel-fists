import { PerspectiveCamera, Vector3, MathUtils } from 'three';

export function createCameraRig() {
  const camera = new PerspectiveCamera(40, 1, 0.08, 170);
  const focus = new Vector3();
  const target = new Vector3();
  const eye = new Vector3();
  let yaw = 0;
  let distance = 7.8;
  let jolt = 0;
  let age = 0;

  function update(actors, dt, playing, snap = false) {
    const hero = actors[0];
    const living = actors.filter((a) => !a.dead && !a.falling);
    const visible = living.length ? living : [hero];
    const lineup = playing ? visible : actors;
    target.set(0, 0, 0);
    for (const actor of lineup) {
      target.x += actor.x;
      target.z += actor.z;
    }
    target.multiplyScalar(1 / lineup.length);
    target.y = 1.04;
    const portrait = camera.aspect < 0.92;
    const foe = actors.slice(1).find((a) => !a.dead && !a.falling);
    const dx = foe ? foe.x - hero.x : 0;
    const dz = foe ? foe.z - hero.z : 0;
    // Orbit the duel as the fighters cross. In portrait, look over the player's
    // shoulder so the same exchange fits on the narrower screen.
    let heading = playing && foe ? Math.atan2(-dz, dx) : 0.15;
    if (portrait) heading -= 1.08;
    const blend = snap ? 1 : 1 - Math.exp(-dt * 2.8);
    if (snap) yaw = heading;
    else if (foe) {
      const turn = Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw));
      yaw += MathUtils.clamp(turn, -1.6 * dt, 1.6 * dt);
    }
    focus.lerp(target, blend);
    const c = Math.cos(yaw),
      s = Math.sin(yaw);
    let width = 0;
    let depth = 0;
    for (const actor of lineup) {
      const x = actor.x - focus.x,
        z = actor.z - focus.z;
      width = Math.max(width, Math.abs(x * c - z * s));
      depth = Math.max(depth, x * s + z * c);
    }
    const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const fit = (width + (portrait ? 0.84 : 0.92)) / (tan * camera.aspect * 0.91) + depth * (portrait ? 0.96 : 0.45);
    const ideal = Math.max(playing ? 6.5 : 7.35, fit);
    distance = MathUtils.lerp(distance, ideal, snap ? 1 : 1 - Math.exp(-dt * 3.4));
    const pitch = playing ? (portrait ? 0.38 : 0.34) : 0.22;
    eye.set(focus.x + s * distance, focus.y + distance * pitch, focus.z + c * distance);
    if (snap) camera.position.copy(eye);
    else camera.position.lerp(eye, 1 - Math.exp(-dt * 6));
    if (jolt > 0.001) {
      jolt *= Math.exp(-dt * 20);
      age += dt;
      camera.position.x += Math.sin(age * 104) * jolt;
      camera.position.y += Math.cos(age * 128) * jolt;
    }
    camera.lookAt(focus);
    camera.updateMatrixWorld();
  }
  return {
    camera,
    update,
    impact(heavy) {
      jolt = heavy ? 0.055 : 0.028;
    },
    reset() {
      jolt = 0;
    },
  };
}
