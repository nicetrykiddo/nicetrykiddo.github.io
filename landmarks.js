// The labels and destinations belong to the existing page. Only their positions come from WebGL.
export function createLandmarks(stage, cases, projects, nav) {
  const layer = document.createElement('div');
  layer.className = 'landmarks';
  layer.setAttribute('role', 'group');
  layer.setAttribute('aria-label', 'Explore the scene');
  stage.append(layer);

  let active = -1;
  let preview = null;
  let pinned = null;

  function mark(label, source, href) {
    const el = document.createElement(href ? 'a' : 'button');
    el.hidden = true;
    el.className = 'landmark';
    if (href) el.href = href;
    else el.type = 'button';
    const caption = document.createElement('span');
    caption.textContent = label;
    el.append(caption);
    el.setAttribute('aria-label', label);
    layer.append(el);
    const point = { el, source };
    for (const node of [el, source]) {
      node.addEventListener('pointerenter', (event) => {
        if (event.pointerType !== 'touch' && !event.buttons) preview = point;
      });
      node.addEventListener('focusin', (event) => {
        if (event.target.matches(':focus-visible')) preview = point;
      });
      const clear = () => {
        if (preview === point) preview = null;
      };
      node.addEventListener('pointerleave', clear);
      node.addEventListener('focusout', clear);
      node.addEventListener('click', clear);
    }
    return point;
  }

  function disclosure(item) {
    const summary = item.querySelector('summary');
    const point = mark(summary.textContent, summary);
    point.card = item;
    point.el.setAttribute('aria-controls', item.id);
    point.el.addEventListener('click', () => {
      item.open = !item.open;
      if (item.open) summary.focus({ preventScroll: true });
    });
    return point;
  }

  function result(row) {
    const point = mark(row.cells[0].textContent + ' · ' + row.cells[1].textContent, row);
    point.el.addEventListener('click', () => {
      pinned = pinned === point ? null : point;
    });
    return point;
  }
  const route = document.querySelector('.route-main');
  const groups = [
    [mark(route.textContent, route, route.hash)],
    cases.map(disclosure),
    [...document.querySelectorAll('.results tr')].map(result),
    projects.map(disclosure),
    nav.slice(0, 4).map((link, i) => mark(i ? link.textContent : 'Gate', link, link.hash)),
  ];

  function change(chapter) {
    if (active === chapter) return;
    if (active >= 0) {
      for (const { el, source } of groups[active]) {
        el.hidden = true;
        source.classList.remove('is-lit');
      }
    }
    preview = pinned = null;
    active = chapter;
    layer.dataset.chapter = String(active);
  }

  function update(progress, world, width, height, pastStop) {
    const chapter = Math.round(progress);
    // Keep the markers legible near each stop, then fade them during the fly-through.
    const travelGap = Math.abs(progress - chapter);
    const travelOpacity = (0.25 - travelGap) / 0.09;
    // On small screens the text can scroll over a stationary camera after a stop.
    const readingOpacity = width <= 780 || height <= 500 ? (0.32 - pastStop / height) / 0.12 : 1;
    const opacity = Math.min(1, travelOpacity, readingOpacity);
    change(opacity > 0 ? chapter : -1);
    if (active < 0) return;
    layer.style.opacity = String(opacity);
    const points = groups[active];
    const selected = points.find((point) => point.card?.open) || pinned;
    const lit = points.includes(preview) ? preview : selected;
    let minY = height < 500 ? 68 : 78;
    for (const [index, point] of points.entries()) {
      const { el, source, card } = point;
      const target = world.locate(active, index);
      const hidden =
        !target ||
        target.x < 10 ||
        target.x > width - 10 ||
        (active !== 4 && target.y < 25) ||
        target.y > height - 18;
      if (el.hidden !== hidden) el.hidden = hidden;
      source.classList.toggle('is-lit', point === lit);
      if (hidden) continue;
      if (card && el.ariaExpanded !== String(card.open)) el.ariaExpanded = String(card.open);
      if (active === 2 && el.ariaPressed !== String(point === pinned)) el.ariaPressed = String(point === pinned);
      el.classList.toggle('is-lit', point === lit);
      const x = Math.round(target.x);
      const y = Math.max(minY, Math.round(target.y));
      // The first two beacons overlap in perspective on shorter phones.
      if (active === 4) minY = y + 46;
      const diameter = Math.max(44, Math.round(target.radius * 2));
      if (point.x === x && point.y === y && point.diameter === diameter && point.width === width) continue;
      Object.assign(point, { x, y, diameter, width });
      el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate(-50%,-50%)';
      el.style.width = el.style.height = diameter + 'px';
      const pad = active === 2 ? 129 : 85;
      const shift = Math.max(pad - x, Math.min(0, width - pad - x));
      el.style.setProperty('--label-offset', shift + 'px');
      el.classList.toggle('below', y < 114);
    }
  }

  return {
    update,
    clear: () => change(-1),
    index(chapter, fallback = -1) {
      const index = active === chapter ? groups[chapter].indexOf(preview || pinned) : -1;
      return index >= 0 ? index : fallback;
    },
  };
}
