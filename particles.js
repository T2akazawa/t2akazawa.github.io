// The WebP underneath supplies a soft glow and doubles as the static fallback.
(() => {
  const cloud = document.querySelector('.cloud');
  const canvas = cloud.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof ur5ePoints === 'undefined') return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Use the same 800 x 620 coordinates as the SVG orbit, at double resolution.
  ctx.scale(2, 2);
  const colors = ['#63fff2', '#51ecff', '#49d9ff', '#51c3ff',
    '#5aa7ff', '#618fff', '#7780ff', '#9176ff'];
  const groups = colors.map(() => []);
  const data = atob(ur5ePoints);
  for (let i = 0; i < data.length; i += 3) {
    const packed = data.charCodeAt(i) << 16 | data.charCodeAt(i + 1) << 8 | data.charCodeAt(i + 2);
    const x = (packed >>> 14) * 800 / 1024;
    const y = ((packed >>> 4) & 1023) * 620 / 1024;
    const dust = packed & 1;
    const size = .65 + 1.3 * Math.random() ** 2;
    groups[(packed >>> 1) & 7].push({
      x, y, dx: 0, dy: 0, size,
      pull: dust ? .94 : .23 + .68 * Math.random() ** 2,
      radius: dust ? 155 : 108,
      speed: 9 + Math.random() * 16
    });
  }

  let pointer = null;
  let frame = 0;
  let lastTime = 0;

  function draw(time) {
    const dt = Math.min((time - lastTime) / 1000, .05);
    lastTime = time;
    frame = 0;
    ctx.clearRect(0, 0, 800, 620);
    ctx.globalCompositeOperation = 'lighter';
    let moving = false;
    groups.forEach((points, index) => {
      ctx.fillStyle = colors[index];
      for (const p of points) {
        let tx = 0, ty = 0;
        if (pointer) {
          const x = pointer.x - p.x, y = pointer.y - p.y;
          const falloff = 1 - (x*x + y*y) / (p.radius * p.radius);
          if (falloff > 0) {
            const strength = p.pull * falloff ** 2;
            tx = x * strength;
            ty = y * strength;
          }
        }
        // Independent response times leave a short trail when the pointer moves.
        if (Math.abs(tx - p.dx) + Math.abs(ty - p.dy) > .05 && !reduced.matches) {
          const step = 1 - Math.exp(-p.speed * dt);
          p.dx += (tx - p.dx) * step;
          p.dy += (ty - p.dy) * step;
          moving = true;
        } else {
          p.dx = tx;
          p.dy = ty;
        }
        const r = p.size / 2;
        ctx.fillRect(p.x + p.dx - r, p.y + p.dy - r, p.size, p.size);
      }
    });
    if (moving) frame = requestAnimationFrame(draw);
  }

  function move(event) {
    if (reduced.matches || event.pointerType === 'touch') return;
    const bounds = canvas.getBoundingClientRect();
    pointer = {
      x: (event.clientX - bounds.left) * 800 / bounds.width,
      y: (event.clientY - bounds.top) * 620 / bounds.height
    };
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function release() {
    if (!pointer) return;
    pointer = null;
    if (!frame) frame = requestAnimationFrame(draw);
  }

  draw(performance.now());
  cloud.classList.add('interactive');
  cloud.addEventListener('pointermove', move);
  cloud.addEventListener('pointerleave', release);
  cloud.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);
  window.addEventListener('scroll', release, { passive: true });
  window.addEventListener('resize', release);
  reduced.addEventListener('change', release);
})();
