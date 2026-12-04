const glyphs = {
  keyboard:
    '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M8 15h8"/>',
  sound: '<path d="m3 9 4 0 5-4v14l-5-4H3zM15 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="m3 9 4 0 5-4v14l-5-4H3zM16 9l5 6m0-6-5 6"/>',
  settings:
    '<path d="m10 3-.6 2.2-2 .9-2-.7L3 9.2l1.6 1.6v2.4L3 14.8l2.4 3.8 2-.7 2 .9L10 21h4l.6-2.2 2-.9 2 .7 2.4-3.8-1.6-1.6v-2.4L21 9.2l-2.4-3.8-2 .7-2-.9L14 3z"/><circle cx="12" cy="12" r="3"/>',
  expand: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3.5"/>',
  play: '<path fill="currentColor" stroke="none" d="M6 3.5v17L20 12z"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  clock: '<path d="M8 2h8m-4 0v3m6 2 2-2"/><circle cx="12" cy="14" r="7.8"/><path d="M12 9v5l3 1.5"/>',
  mountain: '<path d="m2 19 7-11 3 5 4-8 6 14zM6.5 12l2.5 1 1.6-1m3.4-3 2.2 2 2-2"/>',
  chevron: '<path d="m8 10 4 4 4-4"/>',
  move: '<path d="M12 2v20M2 12h20M9 5l3-3 3 3m-6 14 3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3"/>',
  blades:
    '<path d="m4 20 4-4m-3-3 6 6M8 14 18 4l3-1-1 4-10 9M16 15l4 5m-7-2 6-6M8 10 4 6 3 3l4 1 4 4"/>',
  blade: '<path d="M4 20l4-4m-3-3 6 6m-3-5L18 4l3-1-1 4-10 9"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 10-14h-7z"/>',
  shield: '<path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6z"/>',
  grab: '<path d="m4 14 2-1 4 3V5a1.5 1.5 0 0 1 3 0v6-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v6-3a1.3 1.3 0 0 1 2.6 0v6c0 5-2.7 7-7.5 7-3 0-4.5-1.6-6.5-3.6z"/>',
  cross: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6"/><circle cx="12" cy="12" r="2.5"/>',
  reload: '<path d="M3 10a9 9 0 1 1 .5 6M3 4v6h6"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  mouse: '<rect x="6" y="2" width="12" height="20" rx="6"/><path d="M12 6v4"/>',
  trophy: '<path d="M7 3h10v7a5 5 0 0 1-10 0zM7 5H3v2c0 4 3 5 5 5m9-7h4v2c0 4-3 5-5 5m-4 3v5m-4 1h8"/>',
  enter: '<path d="M20 5v9H5m5-5-5 5 5 5"/>',
  canyon: '<path d="m2 5 6 4 2 7 3 1 3-6 6-4M2 19h20"/>',
  tower: '<path d="M3 21h18M6 21l2-15h8l2 15m-9-9h6M7 4h10m-7 2V2m4 4V2"/>',
};
export function icon(name) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (glyphs[name] || '') +
    '</svg>'
  );
}
export function iconsIn(element = document) {
  element.querySelectorAll('[data-icon]').forEach((node) => {
    node.innerHTML = icon(node.dataset.icon);
  });
}

export function helmet(enemy = false) {
  const dark = enemy ? '#463532' : '#223b45';
  const mid = enemy ? '#a56850' : '#6f9299';
  const high = enemy ? '#dcc3aa' : '#dce9e5';
  const lit = enemy ? '#ff8a43' : '#64ffe7';
  const face = enemy
    ? '<path fill="' +
      mid +
      '" d="m10 14 8-8 17-3 10 8-6 2-9-3-10 4-3 8z"/><path fill="' +
      high +
      '" d="m21 10 13-5 7 4-12 1-9 5z"/><path fill="' +
      dark +
      '" d="m12 17 8-4 11-2 10 2-4 7-4 2-3 9-7 4-6-4-2-7-4-2z"/><path fill="' +
      lit +
      '" d="m16 18 7-2 1 4-6 2zm10-2 12-3-4 6-9 1z"/><path fill="' +
      mid +
      '" d="m18 24 5 1 2-2 7-2-3 8-6 3-4-5z"/>'
    : '<path fill="' +
      mid +
      '" d="m9 15 7-8 16-4 10 7-3 9-5 4-1 6-7 5-11-4-3-9z"/><path fill="' +
      high +
      '" d="m11 14 6-6 14-4 9 6-11-1-9 5z"/><path fill="' +
      dark +
      '" d="m12 16 9-3 9-3 10 1-3 8-12 3-3 5-6-2-4-5z"/><path fill="' +
      lit +
      '" d="m15 16 8-2 14-2-2 4-13 3-5 1z"/><path fill="' +
      high +
      '" d="m21 22 5 1 9-3-3 7-7 4-6-3z"/><path fill="' +
      mid +
      '" d="m26 24 6-2-3 4-5 2z"/>';
  return (
    '<svg viewBox="0 0 54 42" aria-hidden="true"><g transform="' +
    (enemy ? 'translate(52 0) scale(-1 1)' : '') +
    '"><path fill="' +
    dark +
    '" d="m5 42 2-6 10-4 2-5 12 1 5 6 9 2 5 6z"/><path fill="' +
    mid +
    '" d="m6 42 3-5 9-3 6 4 11-4 8 2 5 6z"/><path fill="' +
    dark +
    '" d="m14 42 6-5 6 2 9-4 6 7z"/>' +
    face +
    '</g></svg>'
  );
}
