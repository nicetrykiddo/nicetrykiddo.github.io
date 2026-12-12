// Use the wheel's intended destination while it is still easing. On touch, wait for native
// momentum to finish. A short scroll away from a stop must always be able to escape it.
export function connectScroll(lenis, layout) {
  const events = new AbortController();
  const options = { passive: true, signal: events.signal };
  let timer, origin, touch, moved;

  function cancel() {
    clearTimeout(timer);
    origin = undefined;
    touch = moved = false;
  }

  function interrupt() {
    cancel();
    if (lenis.userData?.glide) lenis.reset();
  }

  function settle() {
    const from = origin;
    const native = touch;
    cancel();
    if (from == null || document.activeElement?.matches('input, select, textarea, [contenteditable]')) return;
    const { height, stops } = layout();
    const end = native ? scrollY : lenis.targetScroll;
    const reach = Math.min(126, height * 0.12);
    const to = stops.find((y) => Math.abs(y - end) < reach);
    if (to == null || Math.abs(end - to) < 1 || Math.abs(from - to) <= Math.abs(end - to)) return;
    // Leave the extra reading space below an open entry alone.
    if (end > to && (stops[stops.indexOf(to) + 1] ?? lenis.limit) - to > height + 1) return;
    const cruising = !native && Math.abs(lenis.velocity) > 1;
    lenis.scrollTo(to, {
      userData: { glide: true },
      ...(cruising ? { lerp: 0.088 } : { duration: 0.48, easing: (t) => t * t * (3 - 2 * t) }),
    });
  }

  function queue() {
    clearTimeout(timer);
    timer = setTimeout(settle, touch ? 120 : 105);
  }

  const unsubscribe = lenis.on('virtual-scroll', ({ event, deltaY }) => {
    if (event.type === 'wheel') {
      if (event.ctrlKey || !deltaY) return;
      origin ??= scrollY;
      touch = false;
      queue();
    } else if (event.type === 'touchstart') {
      interrupt();
      if (event.touches.length === 1) origin = scrollY;
    } else if (event.type === 'touchmove' && deltaY && origin != null) {
      moved = true;
    } else if (event.type === 'touchend' && moved && !event.touches.length) {
      touch = true;
      queue();
    }
  });
  addEventListener(
    'scroll',
    () => {
      if (touch) queue();
    },
    options,
  );
  addEventListener('touchcancel', cancel, options);
  addEventListener('pointerdown', interrupt, options);
  addEventListener('keydown', interrupt, options);
  addEventListener('hashchange', cancel, options);
  addEventListener('popstate', cancel, options);
  addEventListener('resize', interrupt, options);

  // Pointer navigation follows the same camera path. Preserve native keyboard and modified clicks.
  document.addEventListener(
    'click',
    (event) => {
      const link = event.target.closest('.chapters a, .route-main, a.landmark');
      if (
        !link ||
        !event.detail ||
        event.defaultPrevented ||
        event.button ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const section = document.getElementById(link.hash.slice(1));
      if (!section) return;
      event.preventDefault();
      cancel();
      if (location.hash !== link.hash) history.pushState(null, '', link.hash);
      const distance = Math.abs(section.getBoundingClientRect().top) / innerHeight;
      lenis.scrollTo(section, {
        userData: { glide: true },
        duration: Math.min(1.9, 0.48 + distance * 0.4),
        easing: (t) => t * t * (3 - 2 * t),
        onComplete() {
          section.focus({ preventScroll: true });
        },
      });
    },
    { signal: events.signal },
  );

  return () => {
    cancel();
    unsubscribe();
    events.abort();
  };
}
