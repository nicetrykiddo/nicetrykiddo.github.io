(() => {
  'use strict';

  // Illustrations only. No files, commands, or storage outside this page.
  const handoff = document.querySelector('#handoff');
  handoff.hidden = false;
  let session = 1;
  handoff.addEventListener('submit', (event) => {
    event.preventDefault();
    const note = handoff.elements.decision.value.trim();
    handoff.querySelector('output').textContent = note ? `Session ${++session} · ${note}` : 'Write a note first.';
  });

  const counter = document.querySelector('#counter');
  const batch = counter.querySelector('input');
  let next = 1;
  counter.hidden = false;
  batch.addEventListener('input', () => {
    counter.querySelector('[data-batch]').textContent = batch.value;
  });
  counter.querySelector('button').addEventListener('click', () => {
    const first = next;
    next += batch.valueAsNumber;
    const padded = (n) => String(n).padStart(2, '0');
    const saved = first === next - 1 ? padded(first) : `${padded(first)}–${padded(next - 1)}`;
    counter.querySelector('output').textContent = `Saved ${saved}. After restart · ${padded(next)}`;
  });

  const paths = document.querySelector('#paths');
  const folder = paths.querySelector('select');
  const files = { scenes: 'gate.lua', shaders: 'moon.lua', music: 'bells.lua' };
  function showPath() {
    const relative = folder.value + '/' + files[folder.value];
    paths.querySelector('output').textContent =
      'C:\\orbit\\' + relative.replace('/', '\\') + '\n→ ~/orbit/' + relative;
  }
  paths.hidden = false;
  folder.addEventListener('change', showPath);
  showPath();
})();
