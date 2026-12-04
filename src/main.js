import './style.css';
import { Scene, WebGLRenderer, Vector3, PCFSoftShadowMap, SRGBColorSpace } from 'three';
import { createArena, arenaNames } from './arena.js';
import { createControls } from './controls.js';
import { createAudio } from './audio.js';
import { createCameraRig } from './camera.js';
import { createPanels } from './panels.js';
import { Duel } from './simulation.js';
import { icon, iconsIn, helmet } from './icons.js';

const byId = (id) => document.getElementById(id);
const game = byId('game');
const view = byId('arena-view');
const stage = byId('stage');
const startButton = byId('start');
const soundButton = byId('sound');
const statusMessage = byId('combat-message');
const errorBox = byId('render-error');
const fullShortcut = byId('immersive-tools');
const markers = ['hero-marker', 'bot-marker', 'bot2-marker'].map(byId);
const fighterBars = ['player', 'enemy'].map((team) => ({
  bar: byId(team + '-bar'),
  value: byId(team + '-value'),
}));
const clockText = byId('timer');
const scene = new Scene();
const rig = createCameraRig();
const audio = createAudio();
const markerPosition = new Vector3();
const maps = [
  { icon: 'mountain', detail: 'Горный форпост' },
  { icon: 'canyon', detail: 'Станция в каньоне' },
  { icon: 'tower', detail: 'Грузовой терминал' },
].map((map, index) => ({ ...map, name: arenaNames[index] }));
const preferenceKey = 'steel-fists:settings:v1';
const settings = {
  sound: true,
  sensitivity: 1,
  shake: !matchMedia('(prefers-reduced-motion: reduce)').matches,
};
try {
  const stored = JSON.parse(localStorage.getItem(preferenceKey));
  if (stored) {
    if (typeof stored.sound === 'boolean') settings.sound = stored.sound;
    if (typeof stored.shake === 'boolean') settings.shake = stored.shake;
    if (Number.isFinite(stored.sensitivity))
      settings.sensitivity = Math.min(2, Math.max(0.5, stored.sensitivity));
  }
} catch {
  /* Storage can be unavailable in private browsing. */
}
function saveSettings() {
  try {
    localStorage.setItem(preferenceKey, JSON.stringify(settings));
  } catch {
    /* Run in memory. */
  }
}

let renderer, arena, duel;
let phase = 'loading';
let mapIndex = 0;
let lostContext = false;
let immersive = false;
let elapsed = 0;
let previousTime = 0;
let resultDelay = 0;
let hitSlowdown = 0;
let notifyTimer = 0;
let hits = 0,
  parries = 0;
let width = 1,
  height = 1;
let basePixelRatio = 1;
let drawScale = 1;
let frameWindow = 0,
  frameCount = 0;
let cameraSnap = true;

iconsIn();
byId('player-portrait').innerHTML = helmet(false);
byId('enemy-portrait').innerHTML = helmet(true);
const pads = createControls({
  canPlay: () => phase === 'playing' && !panels.visible && !lostContext,
  onStart: start,
  onPause: pause,
  onHelp: () => openPanel('help'),
  onSound: toggleSound,
});
pads.sensitivity = settings.sensitivity;
const panels = createPanels({
  getState: panelState,
  onAction: handleAction,
  onVisibility(visible) {
    pads.clear();
    previousTime = 0;
    if (!visible && phase === 'playing') view.focus({ preventScroll: true });
  },
});

function isNativeFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}
function canFullscreen() {
  const el = document.documentElement;
  return Boolean(
    (el.requestFullscreen && document.fullscreenEnabled !== false) ||
      (el.webkitRequestFullscreen && document.webkitFullscreenEnabled !== false),
  );
}
function nextLabel() {
  if (duel?.finished === 'lose') return 'Повторить раунд';
  return mapIndex === maps.length - 1 ? 'Новая серия' : 'Следующий раунд';
}
function outcomeText() {
  const hero = duel.actors[0];
  if (hero.falling) return 'Ваш боец сорвался с платформы.';
  if (duel.time <= 0) return 'Время вышло. Исход решил оставшийся запас здоровья.';
  if (duel.finished === 'lose') return 'Броня Vanguard разрушена.';
  return mapIndex === 2
    ? 'Оба противника повержены. Ночная верфь взята.'
    : duel.actors[1].falling
      ? 'Противник выброшен за пределы арены.'
      : 'Ronin повержен. Следующая арена готова.';
}
function panelState() {
  return {
    phase,
    mapIndex,
    maps,
    settings,
    nativeScreen: canFullscreen() || isNativeFullscreen(),
    fullScreen: immersive || isNativeFullscreen(),
    hits,
    parries,
    result: duel?.finished,
    outcome: duel?.finished ? outcomeText() : '',
    elapsed: duel ? Math.round(90 - duel.time) : 0,
    nextLabel: nextLabel(),
  };
}
function updateSound() {
  audio.setEnabled(settings.sound);
  const label = settings.sound ? 'Выключить звук' : 'Включить звук';
  soundButton.innerHTML = '<i>' + icon(settings.sound ? 'sound' : 'mute') + '</i>';
  soundButton.setAttribute('aria-label', label);
  soundButton.title = label + ' (M)';
  soundButton.setAttribute('aria-pressed', String(settings.sound));
}
function toggleSound() {
  settings.sound = !settings.sound;
  updateSound();
  audio.unlock();
  audio.event('ui');
  saveSettings();
  panels.refresh();
}
function setImmersive(on) {
  immersive = on;
  game.classList.toggle('immersive', on);
  fullShortcut.hidden = !on;
  resize();
}
async function toggleFullscreen() {
  const root = document.documentElement;
  try {
    if (isNativeFullscreen()) {
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else if (immersive) {
      setImmersive(false);
    } else if (canFullscreen()) {
      if (root.requestFullscreen) await root.requestFullscreen({ navigationUI: 'hide' });
      else await root.webkitRequestFullscreen();
      if (matchMedia('(pointer: coarse)').matches && screen.orientation?.lock) {
        screen.orientation.lock('landscape').catch(() => {});
      }
    } else {
      setImmersive(true);
    }
  } catch {
    if (!isNativeFullscreen()) setImmersive(true);
  }
  panels.refresh();
}
function openPanel(name) {
  audio.unlock();
  audio.event('ui');
  panels.open(name);
}
function pause() {
  if (panels.visible) panels.close();
  else if (phase === 'ended') openPanel('result');
  else if (phase === 'ready' || phase === 'playing') openPanel('pause');
}
function handleAction(action, value) {
  if (action === 'fullscreen') return void toggleFullscreen();
  if (action === 'audio') return toggleSound();
  if (action === 'sensitivity') {
    settings.sensitivity = value;
    pads.sensitivity = value;
    saveSettings();
    return;
  }
  if (action === 'shake') {
    settings.shake = !settings.shake;
    rig.reset();
    saveSettings();
    panels.refresh();
    return;
  }
  if (action === 'advance') return advance();
  if (action === 'restart') {
    panels.close();
    resetRound(mapIndex);
    start();
  } else if (action.startsWith('map-')) {
    const index = Number(action.slice(4));
    panels.close();
    if (index !== mapIndex) resetRound(index);
  }
}

function syncCommand() {
  byId('match-command').hidden = phase !== 'ready' && phase !== 'ended' && phase !== 'loading';
  startButton.disabled = phase === 'loading';
  const label = phase === 'ended' ? nextLabel() : phase === 'loading' ? 'Загрузка' : 'Начать бой';
  startButton.querySelector('span').textContent = label.toLocaleUpperCase('ru');
  document.querySelector('.enter-hint').lastChild.textContent =
    phase === 'ended' ? ' продолжить' : ' начать дуэль';
}
function resetRound(index) {
  if (!renderer || !Number.isInteger(index) || index < 0 || index >= maps.length) return;
  pads.clear();
  if (!arena || index !== mapIndex) {
    arena?.dispose();
    arena = createArena(scene, index);
  }
  mapIndex = index;
  duel.reset(index + 1, arena);
  phase = 'ready';
  hits = parries = hitSlowdown = resultDelay = notifyTimer = 0;
  statusMessage.classList.remove('show');
  byId('map-name').textContent = arena.name;
  byId('map-number').textContent = 'АРЕНА ' + String(index + 1).padStart(2, '0') + ' / 03';
  byId('current-map-icon').innerHTML = icon(maps[index].icon);
  byId('round-label').textContent = 'РАУНД ' + String(index + 1).padStart(2, '0');
  byId('enemy-name').textContent = index === 2 ? 'RONIN ×2' : 'RONIN';
  byId('bot-label').textContent = index === 2 ? 'ПРОТИВНИКИ' : 'ПРОТИВНИК';
  byId('mode-info').textContent = index === 2 ? 'Дуэль 1 на 2' : 'Дуэль 1 на 1';
  pads.setCamera(rig.camera, duel.actors[0], duel.actors.slice(1));
  rig.reset();
  cameraSnap = true;
  previousTime = 0;
  syncCommand();
  updateHUD();
}
function start() {
  if (phase !== 'ready' || panels.visible || lostContext) return;
  audio.unlock();
  audio.event('start');
  previousTime = 0;
  phase = 'playing';
  syncCommand();
  view.focus({ preventScroll: true });
}
function advance() {
  if (phase !== 'ended') return;
  const next = duel.finished === 'win' ? (mapIndex + 1) % maps.length : mapIndex;
  panels.close();
  resetRound(next);
  start();
}
function message(text) {
  statusMessage.textContent = text;
  statusMessage.classList.add('show');
  notifyTimer = 1.25;
}
function onCombat(event) {
  audio.event(event.type);
  switch (event.type) {
    case 'hit':
      if (event.actor.team === 'player') hits++;
      if (settings.shake) rig.impact(false);
      hitSlowdown = 0.047;
      break;
    case 'clash':
      if (event.target.team === 'player') {
        parries++;
        message('Удар отражён');
      }
      if (settings.shake) rig.impact(true);
      hitSlowdown = 0.065;
      break;
    case 'sever':
      message(
        (event.target.team === 'player' ? 'Vanguard' : 'Ronin') +
          (event.part.endsWith('Leg') ? ' потерял ногу' : ' потерял руку'),
      );
      break;
    case 'launch':
      if (event.actor.team === 'player') message('Прыжковая платформа');
      break;
    case 'grab':
      message('Ячейка захвачена · Отпустите для броска');
      break;
    case 'win':
    case 'lose':
      phase = 'ending';
      resultDelay = 1.05;
      pads.clear();
      break;
  }
}
function updateHUD() {
  const player = duel.actors[0];
  const rivals = duel.actors.slice(1);
  const values = [player.hp, rivals.reduce((total, a) => total + a.hp, 0)];
  for (const [i, elements] of fighterBars.entries()) {
    const text = String(values[i]);
    if (elements.value.textContent !== text) elements.value.textContent = text;
    const percent = values[i] / (i === 0 ? 1 : rivals.length) + '%';
    if (elements.bar.style.width !== percent) elements.bar.style.width = percent;
  }
  const t = Math.ceil(duel.time);
  const display = String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
  if (clockText.textContent !== display) clockText.textContent = display;
  clockText.parentElement.classList.toggle('urgent', t <= 10);
}
function updateMarkers() {
  for (let i = 0; i < markers.length; i++) {
    const marker = markers[i],
      actor = duel.actors[i];
    if (!actor || actor.dead || actor.falling) {
      marker.hidden = true;
      continue;
    }
    markerPosition.set(actor.x, actor.y + 2.52, actor.z).project(rig.camera);
    const hidden =
      markerPosition.z < -1 ||
      markerPosition.z > 1 ||
      Math.abs(markerPosition.x) > 0.99 ||
      Math.abs(markerPosition.y) > 0.99;
    marker.hidden = hidden;
    if (!hidden) {
      marker.style.left = ((markerPosition.x * 0.5 + 0.5) * width).toFixed(1) + 'px';
      marker.style.top = ((0.5 - markerPosition.y * 0.5) * height).toFixed(1) + 'px';
    }
  }
}
function resize() {
  if (!renderer) return;
  width = Math.max(1, stage.clientWidth);
  height = Math.max(1, stage.clientHeight);
  basePixelRatio = Math.min(window.devicePixelRatio || 1, 1.6, 1920 / Math.max(width, height));
  renderer.setPixelRatio(basePixelRatio * drawScale);
  renderer.setSize(width, height, false);
  rig.camera.aspect = width / height;
  rig.camera.updateProjectionMatrix();
  cameraSnap = true;
}
function frame(now) {
  if (lostContext || document.hidden) {
    previousTime = 0;
    return;
  }
  const frameTime = previousTime ? (now - previousTime) / 1000 : 1 / 60;
  const dt = Math.min(0.18, Math.max(0.001, frameTime));
  previousTime = now;
  const playing = phase === 'playing' && !panels.visible;
  if (!panels.visible) {
    elapsed += dt;
    arena.update(dt, elapsed);
    duel.update(hitSlowdown > 0 ? dt * 0.55 : dt, pads.sample(), playing);
    hitSlowdown = Math.max(0, hitSlowdown - dt);
    if (notifyTimer > 0 && (notifyTimer -= dt) <= 0) statusMessage.classList.remove('show');
    if (phase === 'ending' && (resultDelay -= dt) <= 0) {
      phase = 'ended';
      syncCommand();
      panels.open('result');
    }
    updateHUD();
  }
  if (!panels.visible || cameraSnap) {
    rig.update(duel.actors, dt, phase !== 'ready', cameraSnap);
    cameraSnap = false;
    updateMarkers();
    renderer.render(scene, rig.camera);
  }
  // Keep input responsive on high-DPI devices with a slower GPU.
  if (!panels.visible && frameTime < 0.5) {
    frameWindow += frameTime;
    frameCount++;
    if (frameWindow > 3) {
      if (frameWindow / frameCount > 0.042 && drawScale > 0.71) {
        drawScale = Math.max(0.7, drawScale - 0.12);
        renderer.setPixelRatio(basePixelRatio * drawScale);
      }
      frameWindow = frameCount = 0;
    }
  }
}
function failText(text) {
  errorBox.hidden = false;
  byId('render-error-text').textContent = text;
  byId('match-command').hidden = true;
}

byId('help').addEventListener('click', () => openPanel('help'));
byId('settings').addEventListener('click', () => openPanel('settings'));
fullShortcut.addEventListener('click', () => openPanel('settings'));
byId('map').addEventListener('click', () => openPanel('maps'));
byId('pause').addEventListener('click', pause);
soundButton.addEventListener('click', toggleSound);
startButton.addEventListener('click', () => (phase === 'ended' ? advance() : start()));
window.addEventListener('keydown', (event) => {
  if (
    event.code !== 'Enter' ||
    event.repeat ||
    panels.visible ||
    event.target.closest?.('button,input,a')
  )
    return;
  event.preventDefault();
  if (phase === 'ended') advance();
  else start();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && phase === 'playing' && !panels.visible) panels.open('pause');
  previousTime = 0;
});
for (const name of ['fullscreenchange', 'webkitfullscreenchange']) {
  document.addEventListener(name, () => {
    resize();
    panels.refresh();
  });
}
updateSound();
try {
  renderer = new WebGLRenderer({
    canvas: view,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  duel = new Duel(scene, { onEvent: onCombat });
  resetRound(0);
  resize();
  new ResizeObserver(resize).observe(stage);
  view.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    lostContext = true;
    if (phase === 'playing') panels.open('pause');
    failText('Браузер освободил графическую память. Арена восстановится при возврате контекста.');
  });
  view.addEventListener('webglcontextrestored', () => {
    lostContext = false;
    errorBox.hidden = true;
    syncCommand();
    resize();
    previousTime = 0;
  });
  renderer.setAnimationLoop(frame);
} catch (error) {
  console.error(error);
  failText(
    'Для трёхмерной арены нужен WebGL 2. Проверьте аппаратное ускорение или откройте игру в другом браузере.',
  );
}
