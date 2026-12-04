import { Plane, Raycaster, Vector2, Vector3 } from 'three';

const movementKeys = new Set([
  'KeyW',
  'KeyS',
  'KeyA',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);
const guardDelay = 230;
const ground = new Plane(new Vector3(0, 1, 0), 0);
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Touch pads and relative keyboard input share the camera's horizontal axes. */
export function createControls({ onStart, onPause, onHelp, onSound, canPlay }) {
  const view = document.querySelector('#arena-view');
  const listeners = new AbortController();
  const keys = new Set();
  const pointers = new Map();
  const pads = {
    move: { el: document.querySelector('#move-stick'), x: 0, y: 0 },
    aim: { el: document.querySelector('#aim-stick'), x: 0, y: 0 },
  };
  const mouseAim = new Vector2();
  const cursor = new Vector2();
  const ray = new Raycaster();
  const intersection = new Vector3();
  const forward = new Vector3(0, 0, -1);
  const right = new Vector3(1, 0, 0);
  let camera;
  let player;
  let opponents = [];
  const ankle = new Vector3(),
    head = new Vector3(),
    nearest = new Vector3(),
    onRay = new Vector3();
  let mouseHeight = 0;
  let attack = false;
  let release = false;
  let releasedAim = null;
  let aimReleased = false;
  let sensitivity = 1;

  function listen(node, type, handler) {
    node.addEventListener(type, handler, { signal: listeners.signal, passive: false });
  }

  function tryStart() {
    if (!canPlay()) onStart();
    return canPlay();
  }

  function drawPad(kind, x, y) {
    const pad = pads[kind];
    pad.x = x;
    pad.y = y;
    const knob = pad.knob;
    const radius = pad.radius ?? 20;
    knob.style.translate = (x * radius).toFixed(1) + 'px ' + (y * radius).toFixed(1) + 'px';
  }

  function movePad(pointer, event) {
    const x = (event.clientX - pointer.x) / pointer.radius;
    const y = (event.clientY - pointer.y) / pointer.radius;
    const magnitude = Math.hypot(x, y);
    const scale = magnitude > 1 ? 1 / magnitude : 1;
    drawPad(pointer.kind, x * scale, y * scale);
    if (magnitude > 0.19) pointer.moved = true;
  }

  function aimMouse(event) {
    if (!camera || !player) return;
    const rect = view.getBoundingClientRect();
    cursor.set(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      1 - ((event.clientY - rect.top) / rect.height) * 2,
    );
    ray.setFromCamera(cursor, camera);
    const source = player.position ?? player;
    let hit = null,
      distance = Infinity;
    for (const rival of opponents) {
      if (rival.dead || rival.falling) continue;
      ankle.set(rival.x, rival.y + 0.22, rival.z);
      head.set(rival.x, rival.y + 2.15, rival.z);
      if (ray.ray.distanceSqToSegment(ankle, head, onRay, nearest) > 0.45 ** 2) continue;
      const depth = ray.ray.origin.distanceToSquared(onRay);
      if (depth < distance) {
        distance = depth;
        hit = rival;
        mouseHeight = clamp((nearest.y - rival.y - 1.2) / 0.95, -1, 1);
      }
    }
    if (hit) intersection.set(hit.x, hit.y, hit.z);
    else {
      mouseHeight = 0;
      if (!ray.ray.intersectPlane(ground, intersection)) return;
    }
    mouseAim.set(intersection.x - source.x, intersection.z - source.z);
    if (mouseAim.lengthSq() > 0.001) mouseAim.normalize();
  }

  function beginPad(event, kind, anchored, captureEl) {
    const pad = pads[kind];
    if (pad.id !== undefined || !tryStart()) return;
    event.preventDefault();
    event.stopPropagation();
    const bounds = pad.el.getBoundingClientRect();
    const radius = Math.max(19, Math.min(bounds.width, bounds.height) * 0.43);
    pad.radius = Math.max(10, (Math.min(bounds.width, bounds.height) - pad.knob.offsetWidth) * 0.43);
    const pointer = {
      kind,
      captureEl,
      moved: false,
      started: performance.now(),
      radius: kind === 'aim' ? radius / sensitivity : radius,
      x: anchored ? bounds.left + bounds.width / 2 : event.clientX,
      y: anchored ? bounds.top + bounds.height / 2 : event.clientY,
    };
    pad.id = event.pointerId;
    pad.el.classList.add('engaged');
    pointers.set(event.pointerId, pointer);
    captureEl.setPointerCapture(event.pointerId);
    movePad(pointer, event);
  }

  function finishPointer(id, intentional) {
    const pointer = pointers.get(id);
    if (!pointer) return;
    pointers.delete(id);
    const pad = pads[pointer.kind];
    if (intentional && (pointer.kind === 'aim' || pointer.kind === 'mouse')) {
      aimReleased = true;
      if (pad && Math.hypot(pad.x, pad.y) > 0.12) {
        releasedAim = { pad: true, x: pad.x, y: pad.y, height: -pad.y * 0.55 };
      } else if (pointer.kind === 'mouse' && mouseAim.lengthSq() > 0) {
        releasedAim = { pad: false, x: mouseAim.x, z: mouseAim.y, height: mouseHeight };
      }
    }
    if (pad) {
      delete pad.id;
      drawPad(pointer.kind, 0, 0);
      pad.el.classList.remove('engaged');
      if (
        intentional &&
        pointer.kind === 'aim' &&
        !pointer.moved &&
        performance.now() - pointer.started < guardDelay
      )
        attack = true;
    }
    if (pointer.kind === 'mouse') mouseAim.set(0, 0);
    if (intentional && pointer.kind !== 'guard') release = true;
    if (pointer.captureEl.hasPointerCapture(id)) pointer.captureEl.releasePointerCapture(id);
  }

  function clear() {
    for (const id of pointers.keys()) finishPointer(id, false);
    keys.clear();
    attack = false;
    release = false;
    releasedAim = null;
    aimReleased = false;
    mouseAim.set(0, 0);
  }

  for (const [kind, pad] of Object.entries(pads)) {
    pad.knob = pad.el.querySelector('.knob');
    listen(pad.el, 'pointerdown', (event) => {
      if (event.button === 0) beginPad(event, kind, true, pad.el);
    });
  }
  listen(view, 'pointerdown', (event) => {
    if (
      pointers.has(event.pointerId) ||
      event.target.closest('button,a,input,select,textarea,[role="dialog"],#move-stick,#aim-stick')
    )
      return;
    if (event.pointerType === 'touch' || event.pointerType === 'pen') {
      const rect = view.getBoundingClientRect();
      beginPad(event, event.clientX - rect.left < rect.width / 2 ? 'move' : 'aim', false, view);
    } else if ((event.button === 0 || event.button === 2) && tryStart()) {
      event.preventDefault();
      view.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { kind: event.button === 0 ? 'mouse' : 'guard', captureEl: view });
      if (event.button === 0) {
        aimMouse(event);
        attack = true;
      }
    }
  });
  listen(view, 'contextmenu', (event) => event.preventDefault());
  listen(window, 'pointermove', (event) => {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    event.preventDefault();
    if (pads[pointer.kind]) movePad(pointer, event);
    else if (pointer.kind === 'mouse') aimMouse(event);
  });
  listen(window, 'pointerup', (event) => finishPointer(event.pointerId, true));
  listen(window, 'pointercancel', (event) => finishPointer(event.pointerId, false));
  listen(window, 'lostpointercapture', (event) => finishPointer(event.pointerId, false));
  listen(window, 'blur', clear);
  listen(document, 'visibilitychange', () => {
    if (document.hidden) clear();
  });

  const hotkeys = new Map([
    ['Escape', onPause],
    ['KeyP', onPause],
    ['Pause', onPause],
    ['KeyH', onHelp],
    ['KeyM', onSound],
  ]);
  listen(window, 'keydown', (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.isComposing)
      return;
    const editable = event.target.closest?.('input,textarea,select,[contenteditable="true"]');
    if (editable && event.code !== 'Escape') return;
    if (hotkeys.has(event.code)) {
      // Escape always leaves the current menu; other shortcuts defer to open form controls.
      if (
        event.code !== 'Escape' &&
        event.target.closest?.('dialog[open],[role="dialog"]:not([hidden])')
      )
        return;
      event.preventDefault();
      if (!event.repeat) hotkeys.get(event.code)();
      return;
    }
    if (event.target.closest?.('dialog[open],[role="dialog"]:not([hidden])')) return;
    if (event.code === 'Space' && event.target.closest?.('button,a,[role="button"]')) return;
    if (!movementKeys.has(event.code) && !['Space', 'ShiftLeft', 'ShiftRight'].includes(event.code))
      return;
    if (!tryStart()) return;
    event.preventDefault();
    if (event.code === 'Space' && !keys.has('Space')) attack = true;
    keys.add(event.code);
  });
  listen(window, 'keyup', (event) => {
    if (!keys.delete(event.code)) return;
    if (
      event.code === 'Space' ||
      (movementKeys.has(event.code) && ![...keys].some((key) => movementKeys.has(key)))
    )
      release = true;
  });

  const down = (...codes) => (codes.some((code) => keys.has(code)) ? 1 : 0);

  return {
    clear,
    dispose() {
      clear();
      listeners.abort();
    },
    setCamera(nextCamera, nextPlayer, nextOpponents = []) {
      camera = nextCamera;
      player = nextPlayer;
      opponents = nextOpponents;
    },
    get sensitivity() {
      return sensitivity;
    },
    set sensitivity(value) {
      sensitivity = Number.isFinite(value) ? clamp(value, 0.4, 2.5) : 1;
    },
    sample() {
      if (camera) {
        camera.getWorldDirection(forward);
        forward.y = 0;
        if (forward.lengthSq() > 0.00001) forward.normalize();
        else forward.set(0, 0, -1);
        right.set(-forward.z, 0, forward.x);
      }
      let x = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft') + pads.move.x;
      let y = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown') - pads.move.y;
      const magnitude = Math.max(1, Math.hypot(x, y));
      x /= magnitude;
      y /= magnitude;
      const aim = pads.aim;
      const usePad = Math.hypot(aim.x, aim.y) > 0.12;
      let usingMouse = false;
      let guarding = !!down('ShiftLeft', 'ShiftRight');
      for (const pointer of pointers.values()) {
        if (pointer.kind === 'mouse') usingMouse = true;
        if (
          pointer.kind === 'guard' ||
          (pointer.kind === 'aim' && !pointer.moved && performance.now() - pointer.started >= guardDelay)
        )
          guarding = true;
      }
      const input = {
        moveX: x * right.x + y * forward.x,
        moveZ: x * right.z + y * forward.z,
        aimX: usePad ? aim.x * right.x - aim.y * forward.x : mouseAim.x,
        aimZ: usePad ? aim.x * right.z - aim.y * forward.z : mouseAim.y,
        aiming: usePad || usingMouse,
        aimHeight: usePad ? -aim.y * 0.55 : usingMouse ? mouseHeight : 0,
        attack,
        guard: guarding,
        dragRelease: release,
        aimReleased,
        releasedAim: releasedAim?.pad
          ? {
              x: releasedAim.x * right.x - releasedAim.y * forward.x,
              z: releasedAim.x * right.z - releasedAim.y * forward.z,
              height: releasedAim.height,
            }
          : releasedAim,
      };
      attack = false;
      release = false;
      releasedAim = null;
      aimReleased = false;
      return input;
    },
  };
}
