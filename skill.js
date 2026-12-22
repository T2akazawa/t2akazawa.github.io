const board = document.querySelector('.board');
const tiles = [...board.children];
const controls = document.querySelector('.controls');
const filters = [...controls.querySelectorAll('[data-filter]')];
const shuffle = controls.querySelector('.shuffle');
const info = document.querySelector('.info');
const statusText = document.querySelector('.status');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let selected;

function closeInfo() {
  selected?.setAttribute('aria-expanded', 'false');
  selected = null;
  info.hidden = true;
}

function showInfo(tile) {
  const closing = selected === tile;
  closeInfo();
  if (closing) return;
  selected = tile;
  tile.setAttribute('aria-expanded', 'true');
  info.querySelector('strong').textContent = tile.textContent.trim();
  info.querySelector('p').textContent = tile.dataset.info;
  info.hidden = false;
  tile.getAnimations().forEach(animation => animation.finish());
  const rect = tile.getBoundingClientRect();
  const parent = info.offsetParent.getBoundingClientRect();
  const center = rect.left - parent.left + (rect.width - info.offsetWidth) / 2;
  info.style.left = Math.max(0, Math.min(center, parent.width - info.offsetWidth)) + 'px';
  const below = rect.bottom + rect.height * .18;
  const above = rect.top - rect.height * .18 - info.offsetHeight;
  info.style.top = ((below + info.offsetHeight > innerHeight && above > 0 ? above : below) - parent.top) + 'px';
  statusText.textContent = tile.dataset.info;
}

function tint() {
  // Layout coordinates stay stable while the shuffle transforms are running.
  const width = board.offsetWidth;
  const positions = [...board.children].map(tile => (tile.offsetLeft + tile.offsetWidth / 2) / width);
  positions.forEach((position, i) => {
    board.children[i].style.setProperty('--tint', Math.round(180 + 70 * position));
  });
}

function arrange(items) {
  closeInfo();
  const from = new Map([...board.children].map(t => [t, t.getBoundingClientRect()]));
  for (const tile of tiles) tile.getAnimations().forEach(animation => animation.cancel());
  board.classList.toggle('filtered', items.length < tiles.length);
  board.classList.toggle('two', items.length === 2);
  board.replaceChildren(...items);
  tint();
  if (reduced.matches) return;
  for (const item of items) {
    const before = from.get(item);
    const after = item.getBoundingClientRect();
    const start = before
      ? { transform: `translate(${before.left - after.left}px, ${before.top - after.top}px)` }
      : { transform: 'scale(.75)', opacity: 0 };
    item.animate([start, { transform: 'none', opacity: 1 }], {
      duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)'
    });
  }
}

tiles.forEach(tile => {
  tile.disabled = false;
  tile.setAttribute('aria-controls', info.id);
  tile.setAttribute('aria-expanded', 'false');
  tile.addEventListener('click', () => showInfo(tile));
});

filters.forEach(button => button.addEventListener('click', () => {
  const key = button.dataset.filter;
  const items = tiles.filter(tile => key === 'all' || key === tile.dataset.group);
  filters.forEach(filter => filter.setAttribute('aria-pressed', filter === button));
  arrange(items);
  statusText.textContent = items.length + '件のスキルを表示中';
}));

shuffle.addEventListener('click', () => {
  const items = [...board.children];
  // A single cycle moves every tile, including when only two are visible.
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * i);
    [items[i], items[j]] = [items[j], items[i]];
  }
  arrange(items);
  statusText.textContent = 'スキルの並びをシャッフルしました';
});

document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeInfo();
});
function dismiss(event) {
  if (!selected?.contains(event.target) && !info.contains(event.target)) closeInfo();
}
document.addEventListener('pointerdown', dismiss);
document.addEventListener('focusin', dismiss);
controls.hidden = false;
new ResizeObserver(() => { closeInfo(); tint(); }).observe(board);

// A ribbon of projected dots responds to the cursor above the skill board.
const wave = document.querySelector('#wave');
const ctx = wave.getContext('2d');
let inside = false;
let frame = 0;
let cursor = null;

function drawWave(time) {
  const width = wave.width, height = wave.height;
  const phase = reduced.matches ? 0 : time * .00042;
  ctx.clearRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';
  const gradient = ctx.createLinearGradient(0, 0, width, 0);
  gradient.addColorStop(0, '#3bfff000');
  gradient.addColorStop(.19, '#46ffe4');
  gradient.addColorStop(.5, '#33b7ff');
  gradient.addColorStop(.82, '#715cff');
  gradient.addColorStop(1, '#7860ff00');
  ctx.fillStyle = gradient;
  const cols = Math.max(60, Math.round(width / 8));
  for (let row = 0; row < 27; row++) {
    const depth = row / 26;
    ctx.globalAlpha = .35 + .54 * depth ** 2;
    const size = (1.62 + depth * 1.52) * Math.min(1, height / 220);
    for (let col = 0; col <= cols; col++) {
      const u = col / cols;
      const angle = u * 10 + depth * 2.8;
      const h = .5 + .23 * Math.sin(angle + phase) + .31 * (depth - .5)
        + .08 * Math.cos(u * 17 - phase + depth * 3.5);
      const x = u * width + height * .19 * (depth - .5) * Math.sin(angle * .4 + phase);
      let y = h * height;
      if (cursor) {
        const d = ((x - cursor.x) ** 2 + (y - cursor.y) ** 2) / height ** 2;
        y += (cursor.y - y) * .65 * Math.exp(-d * 5);
      }
      ctx.fillRect(x, y, size, size);
      if (row === 26 && col % 11 === 0) {
        ctx.fillRect(x - .8, y - .8, size + 1.6, size + 1.6);
      }
    }
  }
  frame = 0;
  if (inside && !reduced.matches) frame = requestAnimationFrame(drawWave);
}

function refresh() {
  if (frame) cancelAnimationFrame(frame);
  drawWave(performance.now());
}
new ResizeObserver(() => {
  wave.width = wave.clientWidth * 2;
  wave.height = wave.clientHeight * 2;
  refresh();
}).observe(wave);
new IntersectionObserver(([entry]) => {
  inside = entry.isIntersecting;
  refresh();
}).observe(wave);
wave.addEventListener('pointermove', event => {
  if (!reduced.matches && event.pointerType !== 'touch') {
    cursor = { x: event.offsetX * 2, y: event.offsetY * 2 };
  }
});
wave.addEventListener('pointerleave', () => { cursor = null; });
reduced.addEventListener('change', () => { cursor = null; refresh(); });
