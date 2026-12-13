(() => {
  'use strict';
  const train = document.querySelector('.railcar');
  const control = document.getElementById('train-toggle');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const station = document.querySelector('.station');
  let inSight = true,
    paused = motion.matches,
    previous = null,
    frame = 0;
  let x = 260;
  // Move in SVG coordinates, so zoom and screen width leave the train on the rails.
  function tick(now) {
    if (previous !== null) x -= Math.min(80, now - previous) * 0.117;
    if (x < -758) x += 1590;
    previous = now;
    train.setAttribute('transform', 'translate(' + x.toFixed(2) + ' 0)');
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    previous = null;
    control.dataset.paused = String(paused);
    control.title = paused ? 'Jalankan kereta' : 'Jeda kereta';
    control.setAttribute('aria-label', control.title);
    if (!paused && inSight && !document.hidden) frame = requestAnimationFrame(tick);
  }
  train.setAttribute('transform', 'translate(260 0)');
  control.hidden = false;
  control.addEventListener('click', () => {
    paused = !paused;
    sync();
  });
  motion.addEventListener?.('change', () => {
    paused = motion.matches;
    sync();
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inSight = entry.isIntersecting;
      sync();
    }).observe(station);
  }
  document.addEventListener('visibilitychange', sync);
  sync();

  const header = document.querySelector('.sitebar');
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#btn-mobile-menu, #mobile-nav-drawer')) {
      header.querySelector('#mobile-nav-drawer').classList.remove('is-open');
      header.querySelector('#btn-mobile-menu').setAttribute('aria-expanded', 'false');
    }
  });
})();
