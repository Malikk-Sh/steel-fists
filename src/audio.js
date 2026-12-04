// Each sound is short and self-contained. The context is opened by the first gesture.
export function createAudio() {
  let context;
  let master;
  let noise;
  let enabled = true;
  let lastSwing = -1;

  function unlock() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!enabled || !Audio) return;
    if (!context) {
      try {
        context = new Audio();
        master = context.createGain();
        master.gain.value = 0.24;
        const limiter = context.createDynamicsCompressor();
        master.connect(limiter).connect(context.destination);
        noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.45), context.sampleRate);
        const channel = noise.getChannelData(0);
        for (let i = 0; i < channel.length; i++) channel[i] = Math.random() * 2 - 1;
      } catch {
        context = null;
        return;
      }
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
  }

  function envelope(source, duration, volume, when, target = master) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(volume, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    source.connect(gain).connect(target);
    source.start(when);
    source.stop(when + duration + 0.012);
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
    };
  }

  function tone(from, to, duration, volume, when, type = 'sine') {
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, when);
    oscillator.frequency.exponentialRampToValueAtTime(to, when + duration);
    envelope(oscillator, duration, volume, when);
  }

  function rush(from, to, duration, volume, when) {
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 0.85;
    filter.frequency.setValueAtTime(from, when);
    filter.frequency.exponentialRampToValueAtTime(to, when + duration);
    filter.connect(master);
    envelope(source, duration, volume, when, filter);
    source.addEventListener('ended', () => filter.disconnect(), { once: true });
  }

  function event(type) {
    if (!enabled || !context || context.state !== 'running') return;
    const now = context.currentTime;
    switch (type) {
      case 'swing':
        if (now - lastSwing < 0.09) return;
        lastSwing = now;
        rush(2700, 460, 0.19, 0.63, now);
        tone(152, 61, 0.13, 0.25, now);
        break;
      case 'clash':
        rush(5200, 1300, 0.14, 0.9, now);
        tone(1220, 490, 0.32, 0.43, now, 'triangle');
        tone(1830, 1220, 0.15, 0.17, now);
        break;
      case 'hit':
      case 'sever':
        rush(2300, 470, 0.18, 0.82, now);
        tone(126, 37, 0.22, 0.82, now);
        if (type === 'sever') tone(570, 165, 0.2, 0.36, now, 'triangle');
        break;
      case 'launch':
        rush(400, 1300, 0.24, 0.46, now);
        tone(115, 340, 0.22, 0.33, now);
        break;
      case 'grab':
      case 'throw':
        tone(type === 'grab' ? 200 : 500, type === 'grab' ? 470 : 105, 0.27, 0.35, now, 'triangle');
        rush(800, 3200, 0.15, 0.33, now);
        break;
      case 'win':
      case 'lose': {
        const notes = type === 'win' ? [294, 370, 440, 587] : [330, 294, 247, 196];
        notes.forEach((hz, i) =>
          tone(hz, hz * 1.005, i === 3 ? 0.45 : 0.18, 0.38, now + 0.105 * i, 'triangle'),
        );
        break;
      }
      case 'start':
        tone(311, 311, 0.13, 0.3, now, 'triangle');
        tone(622, 622, 0.22, 0.38, now + 0.11, 'triangle');
        break;
      case 'ui':
      case 'click':
        tone(420, 610, 0.085, 0.21, now, 'triangle');
        break;
    }
  }

  return {
    unlock,
    event,
    setEnabled(value) {
      enabled = !!value;
      if (master) master.gain.setTargetAtTime(enabled ? 0.24 : 0, context.currentTime, 0.025);
    },
    dispose() {
      enabled = false;
      if (context && context.state !== 'closed') context.close().catch(() => {});
      context = null;
      master = null;
      noise = null;
    },
  };
}
