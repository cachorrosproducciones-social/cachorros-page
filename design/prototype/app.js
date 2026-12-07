// Tablero de revisión: QR de ejemplo (NO es un QR válido), demos de movimiento y simulación de movimiento reducido.
(function () {
  // Matriz pseudoaleatoria determinista con tres marcadores de esquina.
  function matrix(seed, n) {
    let s = 0;
    for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0;
    const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    const m = Array.from({ length: n }, () => Array.from({ length: n }, () => rnd() > 0.52));
    const finder = (x, y) => {
      for (let i = -1; i <= 7; i++) for (let j = -1; j <= 7; j++) {
        const X = x + i, Y = y + j;
        if (X < 0 || Y < 0 || X >= n || Y >= n) continue;
        const edge = i === 0 || i === 6 || j === 0 || j === 6;
        const core = i >= 2 && i <= 4 && j >= 2 && j <= 4;
        m[Y][X] = i >= 0 && i <= 6 && j >= 0 && j <= 6 && (edge || core);
      }
    };
    finder(0, 0); finder(n - 7, 0); finder(0, n - 7);
    return m;
  }
  document.querySelectorAll('[data-qr]').forEach((el) => {
    const n = 25, m = matrix(el.dataset.qr, n);
    let d = '';
    m.forEach((row, y) => row.forEach((v, x) => { if (v) d += `M${x} ${y}h1v1h-1z`; }));
    el.innerHTML = `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" aria-hidden="true"><path d="${d}" fill="#000"/></svg>`;
  });

  // Duplicar el contenido de la cinta para que el bucle sea continuo.
  document.querySelectorAll('.marquee__track').forEach((t) => { t.innerHTML += t.innerHTML; });

  const board = document.getElementById('board');
  const reduce = document.getElementById('reduce');
  const play = document.getElementById('play');
  const demos = [...document.querySelectorAll('[data-demo]')];
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');

  reduce?.addEventListener('change', () => {
    board.dataset.motion = reduce.checked ? 'reduce' : 'auto';
    demos.forEach((d) => d.classList.add('on'));
  });
  let on = false;
  play?.addEventListener('click', () => {
    on = !on;
    demos.forEach((d) => d.classList.toggle('on', on));
    play.textContent = on ? 'Volver al inicio' : 'Reproducir demos';
  });
  if (mq.matches) { reduce.checked = true; board.dataset.motion = 'reduce'; demos.forEach((d) => d.classList.add('on')); }
})();
