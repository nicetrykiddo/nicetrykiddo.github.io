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
    // A little air in the open scenes.
    noise(680, 0.069, layers[0]);
    noise(430, 0.058, layers[4]);

    let lastPosition = -1;
    return (position) => {
      const now = context.currentTime;
      if (Math.abs(position - lastPosition) > 0.004) {
        layers.forEach((layer, i) => {
          const weight = Math.max(0, 1 - Math.abs(position - i));
          layer.gain.setTargetAtTime(Math.sqrt(weight), now, 0.52);
        });
        lastPosition = position;
      }
    };
  }
  // A key hitting its stop, then a quieter rebound. Cache the short waveform once.
  function makeClick() {
    const rate = context.sampleRate;
    const buffer = context.createBuffer(1, Math.ceil(rate * 0.08), rate);
    const samples = buffer.getChannelData(0);
    let noise = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / rate;
      noise += (Math.random() * 2 - 1 - noise) * (1 - Math.exp(-8400 / rate));
      const impact = noise * 0.17 * Math.exp(-t * 420);
      const body = Math.sin(2 * Math.PI * (510 * t + 0.32 * (1 - Math.exp(-270 * t)))) * Math.exp(-t * 122);
      const rebound = Math.max(0, t - 0.021);
      samples[i] =
        (1 - Math.exp(-2500 * t)) * (impact + 0.135 * body) +
        0.038 * Math.sin(2 * Math.PI * 880 * rebound) * Math.exp(-rebound * 245);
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
    button.title = active ? 'Mute music and sound effects' : 'Play music and sound effects';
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
          mixer?.(progress);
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
    // Fade the entire recording, including when the tab becomes visible again.
    // Mobile browsers that lock element volume still use the mastered level.
    // A nonzero start lets the browser apply its ordinary audible autoplay policy.
    score.volume = 0.001;
    const promise = score.play();
    // A gesture must start Web Audio synchronously to preserve browser activation.
    if (gesture) {
      // A second click or Space can cancel playback even before play() resolves.
      awaitingGesture = false;
      syncButton();
      startMixer(attempt, announce);
    }
    promise
      .then(() => {
        if (attempt !== playback || !enabled) return;
        const start = performance.now();
        const fade = (now) => {
          if (attempt !== playback) return;
          const t = Math.min(1, Math.max(0, (now - start) / 1350));
          score.volume = Math.max(0.001, t * t * (3 - 2 * t));
          if (t < 1) requestAnimationFrame(fade);
        };
        requestAnimationFrame(fade);
        awaitingGesture = false;
        syncButton();
        if (!gesture) startMixer(attempt, announce);
      })
      .catch((error) => {
        if (attempt !== playback) return;
        stop();
        awaitingGesture = true;
        if (error.name !== 'NotAllowedError') enabled = false;
        syncButton();
      });
  }

  function unlock(event) {
    if (!enabled || !awaitingGesture || document.hidden || !event.isTrusted || button.contains(event.target))
      return;
    if (
      event.type === 'keydown' &&
      (event.key === 'Escape' ||
        event.key === 'Tab' ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        ['Shift', 'Control', 'Alt', 'Meta'].includes(event.key))
    )
      return;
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
    try {
      policy = navigator.getAutoplayPolicy?.(score);
    } catch {}
    if (policy !== 'disallowed' && policy !== 'allowed-muted') play();
  }
  document.addEventListener('keydown', unlock);
  film.addEventListener('odyssey-mix', (event) => {
    progress = event.detail.progress;
    if (enabled && !awaitingGesture && !document.hidden && context?.state === 'running') mixer?.(progress);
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
    } else if (target.matches('summary, button.landmark')) {
      const closing = target.matches('summary')
        ? target.parentElement.open
        : target.getAttribute('aria-expanded') === 'true' || target.getAttribute('aria-pressed') === 'true';
      strike(closing ? 0.75 : 1.06, 0.95);
    } else if (target.matches('.route-main, a.landmark, .chapters a')) {
      strike(0.83, 1);
    } else {
      strike(1.19, 0.88);
    }
  });
  document.addEventListener('click', unlock);
})();
