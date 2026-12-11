'use strict';
// =====================================================================
//  main.js : canvas setup, resize handling, input wiring, game loop
// =====================================================================

(function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let scale = 1;

  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    scale = (r.width * dpr) / W;
    if (IS_TOUCH && window.innerHeight > window.innerWidth) pauseGame();
  }

  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  }

  canvas.addEventListener('pointerdown', (e) => {
    Sound.unlock();
    const p = toLogical(e);
    G.pointer = p;
    onPointerDown(p);
    G.hover = hitTest(p);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = toLogical(e);
    onPointerMove(p);
    canvas.style.cursor = G.held ? 'grabbing' : isActionable(G.hover) ? 'pointer' : 'default';
  });
  canvas.addEventListener('pointerup', (e) => onPointerUp(toLogical(e)));
  canvas.addEventListener('pointercancel', () => { G.drag = null; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('keydown', (e) => { Sound.unlock(); onKey(e); });
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseGame(); });
  window.addEventListener('blur', () => pauseGame());

  Scene.init();
  UI.init();
  resetDayState();
  resize();
  UI.menu();

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    update(dt);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    render(ctx, G.clock);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
