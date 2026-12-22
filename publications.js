const timeline = document.querySelector('.timeline');
const entries = [...timeline.children];
const controls = document.querySelector('.controls');
const filters = [...controls.querySelectorAll('[data-filter]')];
const order = controls.querySelector('.order');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let category = 'all';
let ascending = false;

for (const button of filters) {
  const key = button.dataset.filter;
  button.querySelector('span').textContent = entries.filter(entry => key === 'all' || entry.dataset.type === key).length;
}

function render() {
  const visible = entries.filter(entry => category === 'all' || entry.dataset.type === category);
  if (ascending) visible.reverse();
  timeline.replaceChildren(...visible);
  filters.forEach(button => button.setAttribute('aria-pressed', button.dataset.filter === category));
  order.classList.toggle('ascending', ascending);
  order.querySelector('span').textContent = ascending ? 'Oldest first' : 'Newest first';
  order.title = ascending ? '新しい順に並べ替え' : '古い順に並べ替え';
  order.setAttribute('aria-label', order.title);
  document.querySelector('.status').textContent = visible.length + '件を' + (ascending ? '古い順' : '新しい順') + 'に表示中';
  if (!motion.matches) {
    timeline.animate([{ opacity: .4, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 260 });
  }
}

filters.forEach(button => button.addEventListener('click', () => {
  category = button.dataset.filter;
  render();
}));
order.addEventListener('click', () => {
  ascending = !ascending;
  render();
});
controls.hidden = false;

// Each half of the book is a curved surface with a common spine.
// Project the page grid and let the outer edges rise towards the pointer.
const canvas = document.querySelector('#book');
const ctx = canvas.getContext('2d');
const stars = Array.from({length: 500}, () => ({
  x: Math.random() * 640 - 320, y: Math.random() * 184 - 92,
  radius: Math.random() ** 3 + .32, phase: Math.random() * Math.PI * 2
}));
let pointer = 0;
let tilt = 0;
let frame;
let visible = false;

function draw(now) {
  const t = motion.matches ? 0 : now / 1000;
  const scale = Math.min(canvas.width / 430, canvas.height / 196);
  tilt += (pointer - tilt) * .09;
  ctx.resetTransform();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(scale, scale);
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 238);
  glow.addColorStop(0, '#1680ff29');
  glow.addColorStop(1, '#323bff00');
  ctx.save();
  ctx.scale(1, .42);
  ctx.fillStyle = glow;
  ctx.fillRect(-240, -240, 480, 480);
  ctx.restore();

  for (const star of stars) {
    ctx.fillStyle = star.x < 0 ? '#60fff4' : '#7a99ff';
    ctx.globalAlpha = (.46 + .36 * Math.sin(t + star.phase)) * (1 - (star.y / 92) ** 2);
    ctx.fillRect(star.x, star.y, star.radius, star.radius);
  }
  ctx.strokeStyle = '#52beff';
  for (const direction of [-1, 1]) {
    ctx.beginPath();
    ctx.globalAlpha = .22;
    ctx.lineWidth = .8;
    ctx.ellipse(0, 0, 254, 51, direction * .16, 0, Math.PI * 2);
    ctx.stroke();
    const angle = t * .48 + direction * 1.6;
    ctx.save();
    ctx.rotate(direction * .16);
    ctx.fillStyle = '#93faff';
    ctx.globalAlpha = .92;
    ctx.shadowColor = '#55ffff';
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.arc(254 * Math.cos(angle), 51 * Math.sin(angle), 2, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  }

  ctx.translate(0, 3 * Math.sin(t * .82));
  ctx.rotate(.045 + tilt * .075);
  const ink = ctx.createLinearGradient(-155, 0, 166, 0);
  ink.addColorStop(0, '#28ffd5');
  ink.addColorStop(.42, '#53f6ff');
  ink.addColorStop(.7, '#4397ff');
  ink.addColorStop(1, '#895bff');
  ctx.fillStyle = ctx.strokeStyle = ink;
  for (const side of [-1, 1]) {
    const lift = 15 + Math.sin(t * 1.15 + side) * 3 + tilt * side * 12;
    // u measures the distance from the spine, v the depth into the page.
    function point(u, v, layer) {
      const arch = Math.sin(u * Math.PI * .91);
      const x = (v - .5) * 61 + side * u * (160 - 30 * v - layer * 11);
      const y = 79 - v * 79 - 19 * u - (24 + 21 * layer) * arch - layer * lift * u;
      return [x, y];
    }
    for (let page = 0; page <= 5; page++) {
      const layer = page / 5;
      ctx.globalAlpha = page === 5 ? .94 : .42;
      ctx.lineWidth = page === 5 ? 1.1 : .7;
      ctx.beginPath();
      for (let i = 0; i <= 56; i++) ctx.lineTo(...point(i / 56, 0, layer));
      for (let i = 56; i >= 0; i--) ctx.lineTo(...point(i / 56, 1, layer));
      ctx.stroke();
    }
    for (let row = 0; row <= 25; row++) {
      const v = row / 25;
      ctx.globalAlpha = .55 + .35 * Math.cos(row * .46 + t);
      for (let col = 0; col <= 48; col++) {
        const [x, y] = point(col / 48, v, 1);
        ctx.fillRect(x, y, 1.38, 1.38);
      }
    }
  }
  ctx.globalAlpha = 1;
  if (visible && !motion.matches) frame = requestAnimationFrame(draw);
}

function refresh() {
  cancelAnimationFrame(frame);
  draw(performance.now());
}
new ResizeObserver(() => {
  canvas.width = canvas.clientWidth * 2;
  canvas.height = canvas.clientHeight * 2;
  refresh();
}).observe(canvas);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  refresh();
}).observe(canvas);
canvas.addEventListener('pointermove', event => {
  if (event.pointerType !== 'touch' && !motion.matches) pointer = 2 * event.offsetX / canvas.clientWidth - 1;
});
canvas.addEventListener('pointerleave', () => { pointer = 0; });
motion.addEventListener('change', () => { tilt = pointer = 0; refresh(); });
