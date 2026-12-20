(() => {
  'use strict';

  const artifactCards = [...document.querySelectorAll('details[data-artifact]')];
  function openLinkedExhibit() {
    const id = location.hash.slice(1);
    const linked =
      artifactCards.find((card) => card.dataset.artifact === id) ||
      document.getElementById(id)?.closest('details');
    if (linked) {
      const archive = linked.parentElement.closest('details');
      if (archive) archive.open = true;
      linked.open = true;
      if (linked.matches('[data-artifact]')) {
        requestAnimationFrame(() => (archive ? linked : linked.closest('.beat')).scrollIntoView());
      }
    }
  }
  addEventListener('hashchange', openLinkedExhibit);
  openLinkedExhibit();

  const film = document.querySelector('.sequence');
  const canvas = document.querySelector('#film-canvas');
  const stage = canvas.closest('.film-stage');
  const poster = stage.querySelector('.stage-fallback');
  const mobilePoster = stage.querySelector('source');
  const zoomStatus = document.querySelector('[data-zoom-status]');
  const minZoom = 70,
    maxZoom = 140;
  let zoom = 100,
    zoomWheel = 0,
    previousWheel = -Infinity;
  const sections = [...document.querySelectorAll('.beat')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pointer = { x: 0, y: 0, pull: 0, parallax: 1 };
  const desired = { x: 0, y: 0 };
  const light = { x: 0, y: 0, power: 0 };
  const pulse = { x: 0, y: 0, age: 1, touch: false };
  const state = { angle: 0, lens: 0, gear: 0, visits: new Set(), fires: [0, 0, 0], light, pulse };
  let lightUntil = 0;
  const cases = artifactCards.filter((item) => item.getAttribute('name') === 'advisory');
  const projects = artifactCards.filter((item) => item.getAttribute('name') === 'source');
  let selection = -1,
    machine = -1;
  function readSelection() {
    selection = cases.findIndex((item) => item.open);
    machine = projects.findIndex((item) => item.open);
    needsLayout = true;
  }
  for (const item of artifactCards) item.addEventListener('toggle', readSelection);
  let clock = 0;
  const motion = document.querySelector('.motion-toggle');
  const nav = [...document.querySelectorAll('.chapters a')];
  const audio = { progress: -1, time: 0 };
  const audioUpdate = new CustomEvent('odyssey-mix', { detail: audio });
  function reportProgress(progress) {
    const current = Math.round(progress);
    if ((failed || reduced.matches || (suspended && !world)) && poster.dataset.chapter !== String(current)) {
      poster.dataset.chapter = String(current);
      mobilePoster.srcset = './art/stills/phone-' + current + '.webp?v=' + (current === 0 ? 4 : 3);
      poster.src = './art/stills/wide-' + current + '.webp?v=' + (current === 0 ? 4 : 3);
    }
    if (current !== audio.current) {
      audio.current = current;
      state.visits.add(current);
      nav.forEach((link, i) => {
        if (i === current) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
    if (audio.progress === progress && Math.abs(audio.time - clock) < 0.11) return;
    audio.progress = progress;
    audio.time = clock;
    film.dispatchEvent(audioUpdate);
  }
  const root = document.documentElement;
  let world, worldModule, landmarks, lenis, lenisModule, glide, disconnectScroll, frame;
  let suspended = false;
  try {
    suspended = localStorage.getItem('odyssey-motion') === 'paused';
  } catch {}
  let failed = false;
  let starting = false;
  let visible = true;
  let needsLayout = true;
  let stops = [];
  let width = 1,
    height = 1,
    sceneLeft = 0,
    sceneTop = 0;
  let top = 0,
    bottom = 1,
    heldFrame;
  let quality = 1,
    minimumQuality = 1;
  let skippedFrames = 0,
    previous = 0,
    rendered = 0;

  function measure() {
    const view = stage.getBoundingClientRect();
    sceneLeft = view.left;
    sceneTop = view.top;
    const nextWidth = Math.max(1, Math.round(view.width));
    const nextHeight = Math.max(1, Math.round(view.height));
    if (width !== nextWidth || height !== nextHeight) {
      width = nextWidth;
      height = nextHeight;
      const pixels = width * height;
      quality = Math.min(devicePixelRatio, 1.05, Math.sqrt(455000 / pixels));
      minimumQuality = Math.min(quality, Math.sqrt(135000 / pixels));
      skippedFrames = 0;
    }
    const pageY = window.scrollY;
    const bounds = film.getBoundingClientRect();
    top = Math.round(bounds.top + pageY);
    bottom = Math.max(top + 1, Math.round(bounds.bottom + pageY - document.documentElement.clientHeight));
    stops = sections.map((section, index) => {
      if (!index) return top;
      return Math.min(bottom, section.getBoundingClientRect().top + pageY);
    });
    needsLayout = false;
  }

  function progressAt(y) {
    const next = stops.findIndex((stop) => stop > y);
    if (next === 0) return 0;
    if (next < 0) return stops.length - 1;
    const distance = stops[next] - stops[next - 1];
    const travel = Math.min(distance, height);
    return next - 1 + Math.max(0, 1 - (stops[next] - y) / travel);
  }

  function draw(now) {
    frame = 0;
    if (failed || suspended || reduced.matches || !world || !visible || document.hidden) return;

    lenis?.raf(now);
    if (needsLayout) measure();
    const elapsed = previous ? now - previous : 16;
    previous = now;

    // Reduce both render passes when frames consistently miss their budget.
    if (elapsed > 24) skippedFrames += Math.min(4, elapsed / 32);
    else skippedFrames = Math.max(0, skippedFrames - 0.55);
    if (skippedFrames > 9 && quality > minimumQuality) {
      quality = Math.max(minimumQuality, quality * 0.81);
      skippedFrames = 0;
    }

    const speed = 1 - Math.exp(-Math.min(64, elapsed) / 112);
    pulse.age = Math.min(1, pulse.age + elapsed / (pulse.touch ? 1050 : 810));
    const tap = pulse.touch ? (1 - pulse.age) ** 1.6 : 0;
    const hovering = now < lightUntil;
    const aim = hovering || tap > 0 ? 1 : 0;
    const parallax = pulse.touch && !hovering ? tap * 0.28 : 1;
    const pull = hovering ? 1 : tap * 0.72;
    const glow = hovering ? 1 : tap * 0.66;
    pointer.x += (desired.x * aim - pointer.x) * speed;
    pointer.y += (desired.y * aim - pointer.y) * speed;
    pointer.parallax += (parallax - pointer.parallax) * speed;
    pointer.pull += (pull - pointer.pull) * speed * 0.53;
    light.power += (glow - light.power) * Math.min(1, speed * (glow > light.power ? 2.3 : 0.68));
    clock += Math.min(elapsed, 92) / 1000;
    const entry = landmarks.index(1, selection);
    const project = landmarks.index(3, machine);
    const result = landmarks.index(2);
    for (let i = 0; i < state.fires.length; i++)
      state.fires[i] += ((result === i ? 1 : 0) - state.fires[i]) * speed;
    state.lens += ((entry >= 0 ? 1 : 0) - state.lens) * Math.min(1, speed * 1.94);
    state.angle +=
      ((entry >= 0 ? ((1 - entry) * Math.PI) / 5 : 0.22 * Math.sin(clock * 0.56)) - state.angle) * speed * 1.56;
    state.gear += ((project >= 0 ? (project + 1) * 0.82 : 0) - state.gear) * speed;
    canvas.dataset.lens = state.lens.toFixed(2);
    canvas.dataset.angle = state.angle.toFixed(3);
    const y = window.scrollY;
    const progress = progressAt(y);
    reportProgress(progress);
    try {
      world.resize(width, height, quality);
      heldFrame = { progress, time: clock };
      world.draw(progress, heldFrame.time, pointer, state, zoom / 100);
      landmarks.update(progress, world, width, height, y - stops[Math.round(progress)]);
    } catch (error) {
      console.warn('Scene unavailable', error);
      fallback();
      return;
    }
    if (motion?.hidden) motion.hidden = false;
    canvas.dataset.ready = 'true';
    canvas.dataset.scene = 'expedition';
    canvas.dataset.stage = sections[Math.min(sections.length - 1, Math.round(progress))].dataset.beat;
    canvas.dataset.progress = (progress / (sections.length - 1)).toFixed(5);
    canvas.dataset.cameraAt = canvas.dataset.progress;
    canvas.dataset.cameraZ = world.camera.position.z.toFixed(3);
    canvas.dataset.scroll = String(y);
    canvas.dataset.viewSpan = world.span.toFixed(2);
    canvas.dataset.frame = String(++rendered);
    request();
  }

  function request() {
    if (!frame && world && !failed && !suspended && !reduced.matches && visible && !document.hidden) {
      frame = requestAnimationFrame(draw);
    }
  }

  function stop() {
    landmarks?.clear();
    lightUntil = 0;
    light.power = pointer.pull = 0;
    pulse.age = 1;
    cancelAnimationFrame(frame);
    frame = 0;
    previous = 0;
    disconnectScroll?.();
    disconnectScroll = undefined;
    lenis?.destroy();
    lenis = undefined;
  }

  function fallback() {
    failed = true;
    stop();
    if (motion) motion.hidden = true;
    staticPosition();
    delete canvas.dataset.ready;
  }

  function startScroll() {
    if (!lenis && lenisModule) {
      lenis = new lenisModule.default({
        autoRaf: false,
        smoothWheel: true,
        syncTouch: false,
        lerp: 0.093,
        wheelMultiplier: 0.6,
        anchors: false,
        stopInertiaOnNavigate: true,
        virtualScroll: ({ event }) => !event.shiftKey,
      });
      disconnectScroll = glide.connectScroll(lenis, () => {
        if (needsLayout) measure();
        return { height, stops };
      });
    }
  }

  async function start() {
    if (starting || failed || suspended || reduced.matches) return;
    if (world) {
      startScroll();
      request();
      return;
    }
    starting = true;
    try {
      const context = canvas.getContext('webgl2', {
        antialias: false,
        alpha: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
      });
      if (!context) {
        fallback();
        return;
      }
      let controls;
      [worldModule, lenisModule, controls, glide] = await Promise.all([
        import('./expedition.js?v=odyssey-17'),
        import('./vendor/lenis.min.js').catch(() => undefined),
        import('./landmarks.js?v=odyssey-15'),
        import('./glide.js?v=odyssey-8'),
      ]);
      if (failed || suspended || reduced.matches) return;
      world = worldModule.createExpedition(canvas, context);
      landmarks = controls.createLandmarks(stage, cases, projects, nav);
      startScroll();
      request();
    } catch (error) {
      console.warn('Scene unavailable', error);
      fallback();
    } finally {
      starting = false;
    }
  }

  function motionPreference() {
    root.toggleAttribute('data-film-paused', suspended);
    if (motion) {
      motion.hidden = reduced.matches || (!world && !suspended) || failed;
      motion.setAttribute('aria-pressed', String(suspended));
      motion.title = suspended ? 'Resume scene' : 'Pause scene';
    }
    if (suspended || reduced.matches) {
      stop();
      staticPosition();
    } else start();
  }

  reduced.addEventListener('change', motionPreference);
  canvas.addEventListener('webglcontextlost', fallback);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stop();
    } else if (world && !failed && !suspended && !reduced.matches) {
      startScroll();
      request();
    }
  });
  // Native shortcuts and fragment navigation interrupt wheel inertia.
  addEventListener('keydown', (event) => {
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ', 'Tab'].includes(event.key))
      lenis?.reset();
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable]'))
    )
      return;
    if (event.key === '[' || event.key === ']') {
      if (needsLayout) measure();
      const direction = event.key === ']' ? 1 : -1;
      const chapter = Math.round(progressAt(scrollY));
      const destination = nav[chapter + direction];
      if (destination) location.hash = destination.hash;
    } else if (event.key === '+' || event.key === '=') setZoom(zoom + 10);
    else if (event.key === '-' || event.key === '_') setZoom(zoom - 10);
    else if (event.key === '0') setZoom(100);
    else if (event.key.toLowerCase() === 'p' && !event.repeat && (world || suspended) && !failed && !reduced.matches) {
      toggleMotion();
    } else return;
    event.preventDefault();
  });
  addEventListener('hashchange', () => lenis?.reset());
  addEventListener('popstate', () => lenis?.reset());
  function pointLight(event) {
    light.x = (event.clientX - sceneLeft) / width;
    light.y = 1 - (event.clientY - sceneTop) / height;
    desired.x = light.x * 2 - 1;
    desired.y = light.y * 2 - 1;
  }
  function illuminate(event) {
    if (!event.isPrimary || event.pointerType === 'touch' || suspended || reduced.matches || failed || !world) return;
    pointLight(event);
    lightUntil = Infinity;
  }
  stage.addEventListener('pointerdown', illuminate, { passive: true });
  stage.addEventListener('pointermove', illuminate, { passive: true });
  stage.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'touch') lightUntil = 0;
  });
  stage.addEventListener('pointercancel', () => {
    lightUntil = 0;
    // Fade an earlier tap more quickly once the browser takes over a swipe.
    if (pulse.touch) pulse.age = Math.max(pulse.age, 0.65);
  });
  const coarsePointer = matchMedia('(pointer: coarse)');
  stage.addEventListener('click', (event) => {
    if (!event.detail || suspended || reduced.matches || failed || !world) return;
    // A completed tap gives feedback. Touch movement is left to native scrolling.
    pulse.touch = event.pointerType
      ? event.pointerType === 'touch'
      : (event.sourceCapabilities?.firesTouchEvents ?? coarsePointer.matches);
    pulse.x = (event.clientX - sceneLeft) / width;
    pulse.y = 1 - (event.clientY - sceneTop) / height;
    pulse.age = 0;
    if (pulse.touch) {
      lightUntil = 0;
      pointLight(event);
    }
  });
  function toggleMotion() {
    suspended = !suspended;
    try {
      localStorage.setItem('odyssey-motion', suspended ? 'paused' : 'playing');
    } catch {}
    motionPreference();
  }
  motion?.addEventListener('click', toggleMotion);
  function staticPosition() {
    if (!failed && !suspended && !reduced.matches) return;
    if (needsLayout) measure();
    reportProgress(progressAt(scrollY));
  }
  addEventListener('scroll', staticPosition, { passive: true });
  staticPosition();
  function setZoom(value) {
    const next = Math.min(maxZoom, Math.max(minZoom, value));
    if (next === zoom) return;
    lenis?.reset();
    zoom = next;
    root.style.setProperty('--magnification', zoom / 100);
    zoomStatus.textContent = `Zoom ${zoom} percent`;
    needsLayout = true;

    if (suspended && world && heldFrame && !failed && !reduced.matches) {
      world.draw(heldFrame.progress, heldFrame.time, pointer, state, zoom / 100);
      canvas.dataset.viewSpan = world.span.toFixed(2);
    } else request();
  }

  addEventListener(
    'wheel',
    (event) => {
      if (!event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || !event.cancelable) return;
      const delta = event.deltaY || event.deltaX;
      if (!delta) return;
      event.preventDefault();
      if (event.timeStamp - previousWheel > 180 || Math.sign(delta) !== Math.sign(zoomWheel)) zoomWheel = 0;
      previousWheel = event.timeStamp;
      zoomWheel += event.deltaMode === 0 ? delta : delta * 32;
      if (Math.abs(zoomWheel) < 32) return;
      setZoom(zoom - Math.sign(zoomWheel) * 10);
      zoomWheel = 0;
    },
    { capture: true, passive: false },
  );

  const sizing = new ResizeObserver(() => {
    needsLayout = true;
    staticPosition();
  });
  [stage, ...sections].forEach((node) => sizing.observe(node));
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) request();
  });
  observer.observe(stage);
  readSelection();
  motionPreference();
})();
