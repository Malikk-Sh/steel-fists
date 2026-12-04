import { icon } from './icons.js';

const actions = (content) => '<div class="panel-actions">' + content + '</div>';
const button = (action, label, glyph, primary = false) =>
  '<button data-action="' +
  action +
  '" class="' +
  (primary ? 'action-button' : 'panel-btn') +
  '">' +
  (glyph ? '<i>' + icon(glyph) + '</i>' : '') +
  label +
  '</button>';
const row = (name, detail, control = '') =>
  '<div class="panel-row"><div><strong>' +
  name +
  '</strong><small>' +
  detail +
  '</small></div>' +
  control +
  '</div>';
const key = (text) => '<span class="panel-key">' + text + '</span>';

export function createPanels({ getState, onAction, onVisibility }) {
  const dialog = document.querySelector('#panel');
  const title = document.querySelector('#panel-title');
  const body = document.querySelector('#panel-body');
  const symbol = document.querySelector('#panel-symbol');
  let page = '';
  let touchHelp = matchMedia('(pointer: coarse)').matches;

  function render() {
    const state = getState();
    const settings = state.settings;
    let glyph;
    if (page === 'settings') {
      title.textContent = 'Настройки';
      glyph = 'settings';
      const native = state.nativeScreen;
      const full = state.fullScreen;
      const screenLabel = full ? 'Выйти' : 'Включить';
      body.innerHTML =
        row(
          'Полный экран',
          native
            ? 'Развернуть арену на весь экран.'
            : 'Скрыть панели игры. На iPhone полный экран также доступен при запуске с экрана «Домой».',
          button('fullscreen', screenLabel, 'expand'),
        ) +
        row(
          'Звук',
          'Клинки, столкновения и сигналы раунда.',
          button('audio', settings.sound ? 'Вкл.' : 'Выкл.', settings.sound ? 'sound' : 'mute'),
        ) +
        row(
          'Чувствительность',
          'Отклик правого джойстика.',
          '<label class="range-control"><input type="range" id="sensitivity" aria-label="Чувствительность правого джойстика" min="0.5" max="2" step="0.1" value="' +
            settings.sensitivity +
            '"><output for="sensitivity">' +
            settings.sensitivity.toFixed(1) +
            '×</output></label>',
        ) +
        row(
          'Встряска камеры',
          'Короткая отдача при попадании.',
          button('shake', settings.shake ? 'Вкл.' : 'Выкл.'),
        ) +
        actions(button('close', 'На арену', 'play', true));
    } else if (page === 'help') {
      title.textContent = 'Управление';
      glyph = 'keyboard';
      const tabs =
        '<div class="help-tabs"><button data-action="touch-help" aria-pressed="' +
        touchHelp +
        '">Сенсорный экран</button>' +
        '<button data-action="keys-help" aria-pressed="' +
        !touchHelp +
        '">Клавиатура и мышь</button></div>';
      body.innerHTML =
        tabs +
        (touchHelp
          ? row(
              'Перемещение',
              'Ведите левый джойстик. Отпустите, чтобы поднять клинок, а вблизи врага — ударить с размаха.',
              key('L'),
            ) +
            row(
              'Взмах',
              'Проведите правый джойстик в сторону удара или коротко коснитесь его центра.',
              key('R'),
            ) +
            row(
              'Блок',
              'Удерживайте палец в центре правого джойстика. Повернитесь к противнику.',
              key('R'),
            ) +
            row(
              'Захват и бросок',
              'Направьте правый джойстик на ближнюю светящуюся ячейку. Переведите на цель и отпустите.',
              '<i class="help-glyph">' + icon('bolt') + '</i>',
            )
          : row(
              'Перемещение',
              'Отпустите клавишу движения рядом с врагом для тяжёлого удара.',
              key('WASD / ↑↓←→'),
            ) +
            row(
              'Удар',
              'Пробел — взмах по ближайшему врагу. Щелчок или жест мышью задаёт направление.',
              key('Пробел / ЛКМ'),
            ) +
            row(
              'Блок',
              'Удерживайте блок лицом к атакующему, чтобы отразить удар.',
              key('Shift / ПКМ'),
            ) +
            row(
              'Захват и бросок',
              'Зажмите левую кнопку на ближней ячейке, наведите на противника и отпустите.',
              key('ЛКМ'),
            )) +
        '<p class="help-rule">Выведите противников из строя или столкните их за край. Плиты со стрелками подбрасывают бойцов. Через 90 секунд побеждает команда с большим процентом здоровья. Ничья остаётся за ботами.</p>' +
        actions(button('close', 'На арену', 'play', true));
    } else if (page === 'maps') {
      title.textContent = 'Выбор арены';
      glyph = 'mountain';
      body.innerHTML =
        state.maps
          .map((map, index) => {
            const selected = index === state.mapIndex;
            return (
              '<button data-action="map-' +
              index +
              '" class="choice ' +
              (selected ? 'active' : '') +
              '" aria-pressed="' +
              selected +
              '">' +
              '<span class="map-icon"><i>' +
              icon(map.icon) +
              '</i></span><span><strong>' +
              map.name +
              '</strong><small>' +
              map.detail +
              ' · ' +
              (index === 2 ? '1 на 2' : '1 на 1') +
              '</small></span>' +
              (selected ? '<i>' + icon('check') + '</i>' : '') +
              '</button>'
            );
          })
          .join('') +
        (state.phase === 'playing'
          ? '<small class="map-note">При смене арены начнётся новый раунд.</small>'
          : '');
    } else if (page === 'result') {
      const won = state.result === 'win';
      title.textContent = won
        ? state.mapIndex === state.maps.length - 1
          ? 'Серия пройдена'
          : 'Победа в дуэли'
        : 'Поражение';
      glyph = won ? 'trophy' : 'shield';
      body.innerHTML =
        '<p>' +
        state.outcome +
        '</p><div class="result-stats">' +
        '<div><b>' +
        state.hits +
        '</b><small>Попадания</small></div><div><b>' +
        state.parries +
        '</b><small>Парирования</small></div>' +
        '<div><b>' +
        state.elapsed +
        ' с</b><small>Время в бою</small></div></div>' +
        actions(
          button('maps', 'Арены', 'mountain') +
            button('advance', state.nextLabel, won ? 'play' : 'reload', true),
        );
    } else {
      title.textContent = state.phase === 'playing' ? 'Бой на паузе' : 'Меню арены';
      glyph = 'pause';
      body.innerHTML =
        '<p>Раунд ' +
        String(state.mapIndex + 1).padStart(2, '0') +
        ' · ' +
        state.maps[state.mapIndex].name +
        '</p>' +
        actions(
          button('close', state.phase === 'playing' ? 'Продолжить бой' : 'На арену', 'play', true),
        ) +
        '<div class="menu-secondary">' +
        button('help', 'Управление', 'keyboard') +
        button('settings', 'Настройки', 'settings') +
        button('restart', 'Начать заново', 'reload') +
        '</div>';
    }
    symbol.innerHTML = icon(glyph);
    dialog.scrollTop = 0;
  }

  function open(name) {
    page = name;
    render();
    if (!dialog.open) {
      onVisibility(true);
      dialog.showModal();
    }
  }
  function close() {
    if (!dialog.open) return;
    dialog.close();
    page = '';
    onVisibility(false);
  }
  body.addEventListener('click', (event) => {
    const element = event.target.closest('button[data-action]');
    if (!element) return;
    const action = element.dataset.action;
    if (action === 'close') close();
    else if (['help', 'settings', 'maps'].includes(action)) open(action);
    else if (action.endsWith('-help')) {
      touchHelp = action === 'touch-help';
      render();
      body.querySelector('[data-action="' + action + '"]').focus();
    } else onAction(action);
  });
  body.addEventListener('input', (event) => {
    if (event.target.id !== 'sensitivity') return;
    const value = Number(event.target.value);
    body.querySelector('output').value = value.toFixed(1) + '×';
    onAction('sensitivity', value);
  });
  document.querySelector('#panel-close').addEventListener('click', close);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom
    )
      close();
  });
  return {
    open,
    close,
    get visible() {
      return dialog.open;
    },
    refresh() {
      if (dialog.open) render();
    },
  };
}
