(() => {
  'use strict';
  const button = document.querySelector('.sound-toggle');
  const score = document.querySelector('#score');
  const film = document.querySelector('.sequence');
  let enabled = true;
  let awaitingGesture = true;
  try {
    enabled = localStorage.getItem('odyssey-sound') !== 'off';
  } catch {}
  let playback = 0;
  let context, bus, mixer, clickBuffer;
  let previousCue = -Infinity;
  let clickIndex = 0;
  let progress = 0;

  // Keep the music on the media element so it can also play without Web Audio.
  // Each other voice belongs to a location, indexed in document order.
  function createMixer() {
    const gain = (level, parent) => {
      const node = context.createGain();
      node.gain.value = level;
      node.connect(parent);
      return node;
    };
    const layers = Array.from({ length: 5 }, () => gain(0, bus));
    function oscillator(pitch, volume, to, type = 'sine') {
      const voice = context.createOscillator();
      voice.frequency.value = pitch;
      voice.type = type;
      voice.connect(gain(volume, to));
      voice.start();
    }

    const wind = context.createBuffer(1, context.sampleRate * 4, context.sampleRate);
    const samples = wind.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    function noise(frequency, volume, to) {
      const source = context.createBufferSource();
      source.buffer = wind;
      source.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = frequency;
      source.connect(filter).connect(gain(volume, to));
      source.start();
    }
    const thunder = gain(0, layers[0]);
    noise(112, 0.86, thunder);
    noise(680, 0.103, layers[0]);
    noise(430, 0.083, layers[4]);
    // Detuned pairs beat slowly against the D pedal in the recording.
    oscillator(146.83, 0.013, layers[1]);
    oscillator(147.17, 0.011, layers[1]);
    oscillator(220, 0.01, layers[1]);
    oscillator(73.42, 0.032, layers[2], 'triangle');
    oscillator(73.95, 0.021, layers[2]);
    oscillator(110, 0.015, layers[3], 'triangle');
    oscillator(293.66, 0.012, layers[4]);
    oscillator(294.05, 0.009, layers[4]);
    oscillator(440, 0.005, layers[4]);

    let lastPosition = -1,
      lastTick = -1,
      lastStorm = -1;
    return (position, seconds) => {
      const now = context.currentTime;
      if (Math.abs(position - lastPosition) > 0.004) {
        layers.forEach((layer, i) => {
          const weight = Math.max(0, 1 - Math.abs(position - i));
          layer.gain.setTargetAtTime(Math.sqrt(weight), now, 0.24);
        });
        lastPosition = position;
      }
      const storm = Math.floor((seconds + 33) / 39);
      if (storm !== lastStorm && seconds > 5 && position < 1) {
        thunder.gain.setValueAtTime(0, now);
        thunder.gain.linearRampToValueAtTime(0.59, now + 0.22);
        thunder.gain.setTargetAtTime(0, now + 0.23, 0.94);
      }
      lastStorm = storm;
      const tick = Math.floor(seconds * 1.5);
      if (tick !== lastTick && Math.abs(position - 3) < 0.68) {
        note(tick % 2 ? 740 : 544, 0, 0.082, 0.019, layers[3]);
        note(194, 0.017, 0.11, 0.022, layers[3]);
      }
      lastTick = tick;
    };
  }
  function note(frequency, delay, duration, level, to) {
    const time = context.currentTime + delay;
    const voice = context.createOscillator();
    const envelope = context.createGain();
    voice.frequency.value = frequency;
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(level, time + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    voice.connect(envelope).connect(to);
    voice.onended = () => {
      voice.disconnect();
      envelope.disconnect();
    };
    voice.start(time);
    voice.stop(time + duration);
  }

  // A key hitting its stop, then a quieter rebound. Cache the short waveform once.
  function makeClick() {
    const rate = context.sampleRate;
    const buffer = context.createBuffer(1, Math.ceil(rate * 0.08), rate);
    const samples = buffer.getChannelData(0);
    let noise = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate;
      noise += (Math.random() * 2 - 1 - noise) * (1 - Math.exp(-16000 / rate));
      const impact = noise * 0.36 * Math.exp(-t * 420);
      const body = Math.sin(2 * Math.PI * (650 * t + 0.32 * (1 - Math.exp(-270 * t)))) * Math.exp(-t * 122);
      const rebound = Math.max(0, t - 0.021);
      samples[i] =
        (1 - Math.exp(-5200 * t)) * (impact + 0.22 * body) +
        0.086 * Math.sin(2 * Math.PI * 1330 * rebound) * Math.exp(-rebound * 245);
    }
    return buffer;
  }

  function strike(speed, volume) {
    const source = context.createBufferSource();
    const level = context.createGain();
    source.buffer = clickBuffer;
    source.playbackRate.value = speed * [1, 0.97, 1.04, 0.99][clickIndex++ % 4];
    level.gain.value = volume;
    source.connect(level).connect(bus);
    source.onended = () => {
      source.disconnect();
      level.disconnect();
    };
    source.start();
  }

  function stop() {
    playback += 1;
    score.pause();
    if (bus) bus.gain.value = 0;
    context?.suspend().catch(() => {});
  }

  function syncButton() {
    const active = enabled && !awaitingGesture;
    button.setAttribute('aria-pressed', String(active));
    button.title = active ? 'Mute Kiln and sound effects' : 'Play Kiln and sound effects';
  }

  function setEnabled(value) {
    enabled = value;
    awaitingGesture = value;
    try {
      localStorage.setItem('odyssey-sound', value ? 'on' : 'off');
    } catch {}
    syncButton();
    if (enabled) play(true, true);
    else stop();
  }

  function startMixer(attempt, announce) {
    try {
      const AudioEngine = window.AudioContext ?? window.webkitAudioContext;
      if (!context && AudioEngine) {
        context = new AudioEngine({ latencyHint: 'interactive' });
        clickBuffer = makeClick();
        bus = context.createGain();
        bus.connect(context.destination);
        mixer = createMixer();
      }
      if (bus) bus.gain.value = 1;
      context
        ?.resume()
        .then(() => {
          if (attempt !== playback) return;
          mixer?.(progress, 0);
          if (announce) strike(1.08, 0.85);
        })
        .catch(() => {});
    } catch {
      // The local stereo recording remains available on its own.
    }
  }

  function play(announce = false, gesture = false) {
    if (!enabled || document.hidden) return;
    const attempt = ++playback;
    if (!score.hasAttribute('src')) score.src = score.dataset.source;
    const promise = score.play();
    // A gesture must start Web Audio synchronously to preserve browser activation.
    if (gesture) startMixer(attempt, announce);
    promise.then(() => {
      if (attempt !== playback || !enabled) return;
      awaitingGesture = false;
      syncButton();
      if (!gesture) startMixer(attempt, announce);
    }).catch((error) => {
      if (attempt !== playback) return;
      stop();
      awaitingGesture = true;
      if (error.name !== 'NotAllowedError') enabled = false;
      syncButton();
    });
  }

  function unlock(event) {
    if (!enabled || !awaitingGesture || document.hidden || !event.isTrusted || button.contains(event.target)) return;
    if (event.type === 'keydown' && (event.key === 'Escape' || event.key === 'Tab' || event.ctrlKey || event.metaKey || event.altKey || ['Shift', 'Control', 'Alt', 'Meta'].includes(event.key))) return;
    play(true, true);
  }

  button.hidden = false;
  syncButton();
  button.addEventListener('click', () => setEnabled(!enabled || awaitingGesture));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (enabled && !awaitingGesture) play();
  });
  if (enabled) {
    let policy;
    try { policy = navigator.getAutoplayPolicy?.(score); } catch {}
    if (policy !== 'disallowed' && policy !== 'allowed-muted') play();
  }
  document.addEventListener('keydown', unlock);
  film.addEventListener('odyssey-mix', (event) => {
    progress = event.detail.progress;
    if (enabled && !awaitingGesture && !document.hidden && context?.state === 'running') mixer?.(progress, event.detail.time);
  });
  // A single click covers mouse, keyboard and completed taps without firing during a swipe.
  document.addEventListener('click', (event) => {
    if (!enabled || awaitingGesture || document.hidden || context?.state !== 'running') return;
    const target = event.target.closest('summary, button, a, select, input[type="range"], .film-stage');
    if (!target || target === button) return;
    const now = context.currentTime;
    if (now - previousCue < 0.045) return;
    previousCue = now;

    if (target.matches('.film-stage')) {
      strike(0.59, 0.46);
      note(220 + (73.66 * event.clientX) / innerWidth, 0, 0.4, 0.031, bus);
    } else if (target.matches('summary, button.landmark')) {
      const closing = target.matches('summary')
        ? target.parentElement.open
        : target.getAttribute('aria-expanded') === 'true' || target.getAttribute('aria-pressed') === 'true';
      strike(closing ? 0.75 : 1.06, 0.95);
      note(closing ? 440 : 293.66, 0, 0.32, 0.036, bus);
      note(closing ? 293.66 : 440, 0.065, 0.25, 0.023, bus);
    } else if (target.matches('.route-main, a.landmark, .chapters a')) {
      strike(0.83, 1);
      note(146.83, 0, 0.38, 0.037, bus);
      note(220, 0.085, 0.42, 0.025, bus);
    } else {
      strike(1.19, 0.88);
    }
  });
  document.addEventListener('click', unlock);
})();
