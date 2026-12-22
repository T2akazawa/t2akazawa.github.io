// Side view from tools/motion/standing.svg, with the origin at the ankle.
const body = new Path2D();
body.addPath(new Path2D('M-10-350 Q-9-329-18-323 L15-310 L17-328 Q19-331 25-330 Q31-329 31-335 L33-341 L32-345 Q38-345 35-349 L30-356 Q32-365 24-372 Q5-389-11-369Z'));
body.addPath(new Path2D('M-10-337 Q-23-359-16-372 Q-13-380-4-381 Q1-388 15-384 Q25-384 32-389 L31-383 Q35-384 37-387 Q38-371 26-368 Q17-368 14-362 L11-351 L8-351 Q5-359 1-355 Q-2-352 1-345Z'));
body.addPath(new Path2D('M-10-32 H9 V4 H-10Z'));
body.addPath(new Path2D('M-25-223 Q-40-198-28-172 Q-19-141-12-112 Q-16-101-12-94 Q-21-72-15-55 L-12-18 Q-3-15 11-19 L13-53 Q18-78 15-95 Q21-104 18-119 Q28-164 27-192 L22-217Z'));
body.addPath(new Path2D('M-13-329 Q0-322 16-319 Q32-298 29-282 Q22-252 25-231 L28-213 L26-207 Q-1-211-32-205 L-29-217 Q-22-240-29-270 Q-38-307-13-329Z'));
body.addPath(new Path2D('M-18-276 Q-17-252-15-243 Q-15-232-10-222 L5-187 Q3-180 9-170 L15-162 Q20-160 19-166 L16-176 L21-171 Q25-170 22-177 L16-186 L7-226 Q4-236 3-246 L7-278Z'));
body.addPath(new Path2D('M-20-269 L-24-296 Q-26-313-10-317 Q7-319 10-298 L9-273Z'));
const foot = new Path2D('M-14-4 Q-10 3 2 0 L10-4 Q14-5 19 2 Q26 7 39 7 Q47 7 47 14 L35 18 L-17 17 Q-19 1-14-4Z');

function line(ctx, points, color, width = 1) {
  ctx.beginPath();
  for (const [x, y] of points) ctx.lineTo(x, y);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function light(ctx, x, y, r, color) {
  ctx.save();
  ctx.shadowColor = ctx.fillStyle = color;
  ctx.shadowBlur = r * 5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function grid(ctx) {
  ctx.clearRect(0, 0, 600, 250);
  ctx.fillStyle = '#a0baff44';
  for (let x = 0; x < 600; x += 15) {
    for (let y = 5; y < 250; y += 15) ctx.fillRect(x, y, 1.2, 1.2);
  }
}

function balance(ctx, position) {
  grid(ctx);
  const angle = position * .16;
  ctx.save();
  ctx.translate(300, 218);
  // The fading trace and pose offsets illustrate sway, not recorded data.
  const trace = [];
  for (let x = -300; x <= 300; x++) {
    const amplitude = 40 * Math.exp(-Math.abs(x) / 136);
    const y = Math.sin(x / 17 + position) + .24 * Math.sin(x / 6) + .11 * Math.sin(x / 3);
    trace.push([x, y * amplitude - 90]);
  }
  const gradient = ctx.createLinearGradient(-300, 0, 300, 0);
  gradient.addColorStop(0, '#37f5ef00');
  gradient.addColorStop(.27, '#37f5ef99');
  gradient.addColorStop(.7, '#479fffbb');
  gradient.addColorStop(1, '#479fff00');
  line(ctx, trace, gradient, 1.5);
  for (const radius of [58, 92, 144, 189]) {
    ctx.beginPath();
    ctx.ellipse(0, 7, radius, radius * .105, 0, 0, Math.PI * 2);
    ctx.strokeStyle = radius === 92 ? '#44cefacc' : '#3186e777';
    ctx.stroke();
  }
  for (const radius of [112, 164, 199]) {
    ctx.beginPath();
    ctx.arc(0, 0, radius, -2.14, -1);
    ctx.strokeStyle = '#56bdf968';
    ctx.stroke();
  }
  for (let i = -25; i <= 25; i++) {
    const a = i * .022;
    const tip = i % 5 ? 195 : 190;
    line(ctx, [[199 * Math.sin(a), -199 * Math.cos(a)], [tip * Math.sin(a), -tip * Math.cos(a)]], '#56bdf99e');
  }
  ctx.setLineDash([3, 5]);
  line(ctx, [[0, -212], [0, 0]], '#b6eeffb0');
  ctx.setLineDash([]);
  ctx.scale(.48, .48);
  for (const a of [-.36, .36, -.21, .21, angle]) {
    const active = a === angle;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = active ? '#0e737f' : '#257fe91f';
    ctx.strokeStyle = active ? '#8cfff9' : '#55c4ff6e';
    ctx.lineWidth = active ? 2 : 1.6;
    ctx.fill(body);
    ctx.stroke(body);
    if (active) {
      ctx.save();
      ctx.clip(body);
      ctx.fillStyle = '#8effffbb';
      for (let y = -390; y < 0; y += 5) {
        for (let x = -36; x <= 36; x += 5) ctx.fillRect(x, y, 2.2, 2.2);
      }
      ctx.restore();
      line(ctx, [[0, 0], [0, -218]], '#bafff5', 3);
      light(ctx, 0, -218, 9, '#baffff');
    }
    ctx.restore();
  }
  ctx.strokeStyle = '#84fff5';
  ctx.stroke(foot);
  light(ctx, 0, 0, 7, '#6effef');
  ctx.restore();
}

// Normalized values (1 − γ)Vᵖ(1) for the three policies in the Qiita article.
const policies = [
  { value: g => (5 - 4.8 * g) / (1 - .8 * g), color: '#65ffec', label: 'π¹' },
  { value: g => 10 - 9 * g, color: '#bc97ff', label: 'π²' },
  { value: () => 2, color: '#60b9ff', label: 'π³' }
];

function policiesChart(ctx, position) {
  grid(ctx);
  ctx.save();
  ctx.translate(78, 210);
  for (let i = 0; i <= 10; i++) line(ctx, [[i * 42, 0], [i * 42, -188]], '#9bafff27');
  for (let i = 0; i <= 6; i++) line(ctx, [[0, -31 * i], [420, -31 * i]], '#9bafff27');
  line(ctx, [[0, -192], [0, 0], [430, 0]], '#9bafff99');
  ctx.font = '16px "Space Grotesk", sans-serif';
  ctx.fillStyle = '#b3bde8';
  ctx.fillText('0.5', -9, 21);
  ctx.fillText('1.0', 410, 21);
  ctx.font = 'italic 23px Georgia, serif';
  ctx.fillText('γ', 442, 5);
  const mark = 210 + 188 * position;
  ctx.setLineDash([4, 5]);
  line(ctx, [[mark, 0], [mark, -188]], '#e3eaffad');
  ctx.setLineDash([]);
  for (const { value, color, label } of policies) {
    const y = x => -31 * value(.5 + x / 840);
    const curve = Array.from({length: 141}, (_, i) => [i * 3, y(i * 3)]);
    ctx.shadowColor = color;
    ctx.shadowBlur = 11;
    line(ctx, curve, color, 2.6);
    ctx.shadowBlur = 0;
    ctx.fillStyle = color;
    ctx.fillText(label, -34, y(0) + 6);
    light(ctx, mark, y(mark), 5, color);
    light(ctx, mark, y(mark), 2.5, '#ffffff');
  }
  ctx.restore();
}

// Draw only while responding to a pointer. Touch scrolling and links stay native.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
function cover(id, draw, rest) {
  const canvas = document.getElementById(id);
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);
  let current = rest, target = rest, frame = 0;
  function update() {
    frame = 0;
    current += (target - current) * .14;
    if (Math.abs(current - target) < .001) current = target;
    draw(ctx, current);
    if (target !== current) frame = requestAnimationFrame(update);
  }
  function move(value) {
    target = value;
    if (!frame) frame = requestAnimationFrame(update);
  }
  canvas.addEventListener('pointermove', event => {
    if (!reduced.matches && event.pointerType !== 'touch') {
      move(Math.max(-1, Math.min(1, (event.offsetX / canvas.clientWidth * 600 - 288) / 188)));
    }
  });
  canvas.addEventListener('pointerleave', () => move(rest));
  reduced.addEventListener('change', () => { current = rest; move(rest); });
  draw(ctx, rest);
}
cover('balance', balance, .69);
cover('policies', policiesChart, .14);
