const gallery = document.querySelector('#demos');
const tabs = [...gallery.querySelectorAll('.categories a')];
const fields = [...gallery.querySelectorAll('.field')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let visible = false;
let current;
let pausedByUser = false;
const observer = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.target !== current) continue;
    visible = entry.isIntersecting;
    playback();
  }
});

// With JavaScript disabled the category links jump to fully expanded demos.
function playback() {
  if (!visible || document.hidden) {
    if (!current.paused) {
      current.dataset.offscreen = 'true';
      current.pause();
    }
  } else if (!pausedByUser && !reduced.matches) {
    current.play().catch(() => {}); // Native controls remain available.
  }
}

function selectDemo(demo) {
  const next = demo.querySelector('video');
  if (current === next) return;
  const previous = current;
  observer.disconnect();
  visible = false;
  current = next;
  previous?.pause();
  pausedByUser = false;
  for (const item of demo.parentElement.children) {
    const active = item === demo;
    item.classList.toggle('active', active);
    const button = item.querySelector('button');
    button.setAttribute('aria-expanded', active);
    button.setAttribute('aria-disabled', active);
  }
  observer.observe(current);
}

function selectField(index) {
  fields.forEach((field, i) => {
    field.hidden = i !== index;
    tabs[i].setAttribute('aria-selected', i === index);
    tabs[i].tabIndex = i === index ? 0 : -1;
  });
  const field = fields[index];
  selectDemo(field.querySelector('.active') || field.querySelector('.demo'));
}

gallery.querySelector('.categories').setAttribute('role', 'tablist');
tabs.forEach((tab, index) => {
  const field = fields[index];
  tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-controls', field.id);
  field.setAttribute('role', 'tabpanel');
  field.setAttribute('aria-labelledby', tab.id);
  tab.addEventListener('click', event => {
    event.preventDefault();
    selectField(index);
  });
  tab.addEventListener('keydown', event => {
    const next = { ArrowRight: (index+1) % tabs.length, ArrowLeft: (index+tabs.length-1) % tabs.length,
      Home: 0, End: tabs.length-1, ' ': index }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    tabs[next].focus();
    selectField(next);
  });
});

gallery.querySelectorAll('.demo').forEach(item => {
  const video = item.querySelector('video');
  item.querySelector('button').addEventListener('click', () => selectDemo(item));
  video.addEventListener('pause', () => {
    if (video === current && !video.dataset.offscreen) pausedByUser = true;
    delete video.dataset.offscreen;
  });
  video.addEventListener('play', () => {
    if (video === current) pausedByUser = false;
    else video.pause();
  });
});

gallery.classList.add('enhanced');
const linkedIndex = fields.findIndex(field => '#' + field.id === location.hash);
selectField(Math.max(0, linkedIndex));
document.addEventListener('visibilitychange', playback);
reduced.addEventListener('change', () => {
  if (reduced.matches) current.pause();
  else playback();
});
