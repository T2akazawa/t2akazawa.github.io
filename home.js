// Both views use the same UR5e pose. Coordinates are metres in the MuJoCo frame.
// The shoulder, elbow and first wrist axis are parallel. Counter-rotating the
// wrist keeps the gripper orientation fixed as the other two joints move.
const vertex = `
attribute vec3 position;
attribute vec2 link;
attribute vec4 normalAO;
uniform vec2 angles;
uniform float side;
uniform float size;
varying vec3 n;
varying vec3 world;
varying float ambient;
varying float material;

vec2 turn(vec2 p, float a) {
  return mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
}
void main() {
  vec3 p = position / 32000.;
  vec3 normal = normalAO.xyz;
  vec2 shoulder = vec2(0., .163);
  vec2 elbow = vec2(.15231, .55977);
  vec2 wrist = vec2(-.20296, .39410);
  vec2 nextElbow = shoulder + turn(elbow-shoulder, angles.x);
  vec2 nextWrist = nextElbow + turn(wrist-elbow, angles.y);
  if (link.y > 2.5) {
    p.xz += nextWrist - wrist;
  } else if (link.y > 1.5) {
    p.xz = nextElbow + turn(p.xz-elbow, angles.y);
    normal.xz = turn(normal.xz, angles.y);
  } else if (link.y > .5) {
    p.xz = shoulder + turn(p.xz-shoulder, angles.x);
    normal.xz = turn(normal.xz, angles.x);
  }
  vec3 right = vec3(.95106, -.30902, 0.);
  vec3 eye = vec3(-.30432, -.93661, .17365);
  mat3 camera = mat3(right, cross(eye, right), eye);
  vec3 v = p * camera;
  vec2 projected = v.xy * 685. / (1. - v.z / 3.6);
  gl_Position = vec4(side * (456. + projected.x) / 720., (projected.y - 194.) / 330., -v.z, 1.);
  gl_PointSize = size;
  world = p;
  n = normal * camera;
  ambient = normalAO.w;
  material = link.x;
}
`;

const fragment = `
precision highp float;
varying vec3 n;
varying vec3 world;
varying float ambient;
varying float material;
uniform float side;
uniform float points;
uniform float phase;

float stripe(float x, float w) {
  return exp(-x*x/(w*w));
}

void main() {
  vec3 N = normalize(n);
  float facing = max(N.z, 0.);
  float edge = pow(1. - facing, 3.);
  vec3 key = normalize(vec3(-.6,.87,.5));
  float diffuse = max(0.,dot(N,key));
  float ao = clamp(ambient,0.,1.);
  float ping = stripe(world.z - .31 - .32*sin(phase), .018);
  if (side > 0.) {
    vec3 tint = mix(vec3(.08,.32,1.),vec3(.12,.98,1.),clamp(.35-world.x*1.56+world.z*.48,0.,1.));
    if (points > .5) {
      float spot = max(0., 1.-length(gl_PointCoord-vec2(.5))*2.);
      gl_FragColor = vec4(tint * spot * (.27 + .49*facing + .48*ping), 1.);
    } else {
      float scan = pow(.5 + .5*cos(world.z * 640.), 9.);
      float grid = pow(.5 + .5*cos(world.x * 412.), 16.);
      float power = .11 + .26*diffuse + .125*scan + .085*grid + .3*ping + 1.24*edge;
      gl_FragColor = vec4(tint * power * (.43+.57*ao) + vec3(.14,.3,.46)*edge,1.);
    }
    return;
  }

  // Softbox reflections on the pale aluminium and darker joint housings.
  bool cap = abs(material-3.) < .5;
  bool dark = material < .5 || material > 6.5;
  vec3 silver = vec3(.93,.949,.97);
  vec3 base = dark ? vec3(.115,.158,.214) : silver;
  if (cap) base = vec3(.20,.71,.99);
  vec3 R = reflect(vec3(0.,0.,-1.),N);
  float sky = .5 + .5*N.y;
  vec3 light = vec3(.18,.215,.25) + vec3(.40,.42,.48)*sky + vec3(.61,.59,.55)*diffuse;
  float band = stripe(R.y-.6-.19*R.x,.25) + .47*stripe(R.y+.52-.36*R.x,.18);
  float strip = stripe(R.x+.84,.1) + .6*stripe(R.x-.67,.13);
  vec3 reflection = vec3(.92,.97,1.) * (.19*band + .10*strip + .47*pow(max(0.,dot(R,key)),26.));
  vec3 rim = vec3(.1,.53,1.) * max(0.,N.x) + vec3(.13,1.,.92)*max(0.,-N.x);
  vec3 color = base * light + reflection * (dark ? .77 : (cap ? .63 : 1.));
  color += edge * (.21+rim*.91) + vec3(.06,.28,.41)*max(0.,-R.y-.25);
  color *= (.34 + .66*pow(ao,.76)) * (.66 + .34*smoothstep(.0,.05,world.z));
  gl_FragColor = vec4(color, 1.);
}
`;


// Sample triangles by surface area so small details don't dominate the cloud.
// Reuse the same packed vertex format for the two draw calls.
function particles(data, triangles) {
  const packed = new Int16Array(data.buffer);
  const area = new Float64Array(triangles.length / 3);
  let total = 0;
  for (let i = 0; i < area.length; i++) {
    const a = triangles[3*i] * 6, b = triangles[3*i+1] * 6, c = triangles[3*i+2] * 6;
    const x = packed[b]-packed[a], y = packed[b+1]-packed[a+1], z = packed[b+2]-packed[a+2];
    const u = packed[c]-packed[a], v = packed[c+1]-packed[a+1], w = packed[c+2]-packed[a+2];
    total += Math.hypot(y*w-z*v, z*u-x*w, x*v-y*u);
    area[i] = total;
  }
  const count = 51000;
  const bytes = new Uint8Array(count * 12);
  const points = new Int16Array(bytes.buffer);
  let face = 0;
  for (let i = 0; i < count; i++) {
    const sample = total * (i + Math.random()) / count;
    while (area[face] < sample) face++;
    const a = triangles[face*3] * 6, b = triangles[face*3+1] * 6, c = triangles[face*3+2] * 6;
    let s = Math.random(), t = Math.random();
    if (s+t > 1) { s = 1-s; t = 1-t; }
    for (let k = 0; k < 3; k++) {
      points[i*6+k] = packed[a+k]*(1-s-t) + packed[b+k]*s + packed[c+k]*t;
    }
    bytes.set(data.subarray(2*a+6, 2*a+12), i*12+6);
  }
  return bytes;
}

function robotRenderer(canvas) {
  if (typeof vertices64 === 'undefined') return null;
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program));
    return null;
  }
  gl.useProgram(program);
  const decode = base64 => Uint8Array.from(atob(base64), ch => ch.charCodeAt(0));
  const vertices = decode(vertices64);
  const triangles = new Uint16Array(decode(indices64).buffer);
  const cloud = particles(vertices, triangles);
  function upload(array, target = gl.ARRAY_BUFFER) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(target, buffer);
    gl.bufferData(target, array, gl.STATIC_DRAW);
    return buffer;
  }
  upload(triangles, gl.ELEMENT_ARRAY_BUFFER);
  const solid = upload(vertices), dots = upload(cloud);
  const uniforms = {};
  for (const key of ['angles', 'size', 'side', 'phase', 'points']) {
    uniforms[key] = gl.getUniformLocation(program, key);
  }
  const attrs = ['position', 'link', 'normalAO'].map(name => gl.getAttribLocation(program, name));
  attrs.forEach(id => gl.enableVertexAttribArray(id));
  function bind(buffer) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(attrs[0], 3, gl.SHORT, false, 12, 0);
    gl.vertexAttribPointer(attrs[1], 2, gl.UNSIGNED_BYTE, false, 12, 6);
    gl.vertexAttribPointer(attrs[2], 4, gl.BYTE, true, 12, 8);
  }

  gl.blendFunc(gl.ONE, gl.ONE);
  return (arm, forearm, time) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(uniforms.angles, arm, forearm);
    gl.uniform1f(uniforms.phase, time * .85 + 1);
    gl.uniform1f(uniforms.size, Math.max(1.1, canvas.width * 3.4 / 2880));
    gl.uniform1f(uniforms.points, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    bind(solid);
    for (const side of [-1, 1]) {
      gl.uniform1f(uniforms.side, side);
      gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.uniform1f(uniforms.points, 1);
    bind(dots);
    gl.drawArrays(gl.POINTS, 0, cloud.length / 12);
  };
}

const tau = 2 * Math.PI;

function glow(ctx, x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  ctx.fillStyle = g;
  ctx.fillRect(x-r, y-r, 2*r, 2*r);
}

// The floor and distant stars only change when the canvas is resized.
function backdrop(ctx) {
  const grid = ctx.createLinearGradient(0, 352, 0, 660);
  grid.addColorStop(0, '#307aba00');
  grid.addColorStop(.58, '#307aba48');
  grid.addColorStop(1, '#307aba00');
  ctx.lineWidth = .8;
  ctx.strokeStyle = grid;
  ctx.beginPath();
  for (let i = -36; i <= 36; i++) {
    ctx.moveTo(720+i*21, 352);
    ctx.lineTo(720+i*120, 660);
  }
  for (let y = 360; y < 660; y += (y-300)*.18) {
    ctx.moveTo(0, y);
    ctx.lineTo(1440, y);
  }
  ctx.stroke();

  for (const x of [264, 1176]) {
    const color = x === 264 ? '#52e3ff' : '#4388ff';
    glow(ctx, x, 328, 390, color+'20');
    ctx.save();
    ctx.translate(x, 524);
    ctx.scale(1, .205);
    glow(ctx, 0, 0, 234, color+'58');
    glow(ctx, 0, 0, 80, '#000318ff');
    ctx.restore();
    for (const r of [78, 96, 107, 138, 175, 210]) {
      ctx.setLineDash(r === 107 || r === 175 ? [1,4] : []);
      ctx.lineWidth = r === 96 ? 1.8 : 1;
      ctx.strokeStyle = color + (r < 115 ? 'ab' : '55');
      ctx.beginPath();
      ctx.ellipse(x, 524, r, .205*r, 0, 0, tau);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  for (let i = 0; i < 2200; i++) {
    const x = Math.random()*1440, y = Math.random()*595;
    if (y < 220 && Math.abs(x-720) < 285) continue;
    const size = .5 + Math.random()**5 * 1.9;
    ctx.globalAlpha = (.2 + Math.random()*.7) * Math.min(1, (595-y)/110);
    if (i % 35 === 0) glow(ctx, x, y, 8, '#259fff85');
    ctx.fillStyle = i%4 ? '#5c99e0' : '#82fff3';
    ctx.fillRect(x,y,size,size);
  }
  ctx.globalAlpha = 1;
}

// Project the gripper midpoint using the joint offsets and camera in vertex.
function gripper(a, b) {
  const x = .15231*Math.cos(a) - .39677*Math.sin(a) - .35527*Math.cos(b) + .16567*Math.sin(b) - .23548;
  const z = .163 + .15231*Math.sin(a) + .39677*Math.cos(a) - .35527*Math.sin(b) - .16567*Math.cos(b) - .08295;
  const k = 685 / (1 - (-.30432*x + .12551 + .17365*z)/3.6);
  return [264-(.95106*x+.0414)*k, 524-(.05366*x-.02213+.9848*z)*k];
}

function orbit(ctx, x, y, radius, flatness, rotation, phase, color) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(rotation);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius, radius*flatness, 0, phase-1.4, phase);
  ctx.strokeStyle = color+'a6';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  const px = radius*Math.cos(phase), py = radius*flatness*Math.sin(phase);
  glow(ctx, px, py, 12, color+'cc');
  ctx.fillStyle = '#ecffff';
  ctx.beginPath();
  ctx.arc(px, py, 2, 0, tau);
  ctx.fill();
  ctx.restore();
}

function transmission(ctx, time, arm, forearm) {
  const [tip, y] = gripper(arm, forearm);
  const span = 720 - tip;
  ctx.clearRect(0, 0, 1440, 660);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  orbit(ctx, 264, 524, 139, .205, 0, time*.74+2, '#63fff1');
  orbit(ctx, 1176, 524, 139, .205, 0, Math.PI-time*.74-2, '#42bfff');
  ctx.translate(720, y);
  glow(ctx, 0, 0, 154, '#005bd055');
  glow(ctx, 0, 0, 86, '#167dea48');
  const light = ctx.createLinearGradient(-90, 0, 90, 0);
  light.addColorStop(0, '#44ffda');
  light.addColorStop(.5, '#35cafc');
  light.addColorStop(1, '#548bff');
  ctx.strokeStyle = ctx.fillStyle = light;

  // Light threads diverge between the two end effectors.
  for (let j = 0; j < 15; j++) {
    ctx.globalAlpha = .11 + .16*(j%3);
    ctx.lineWidth = .85;
    ctx.beginPath();
    for (let i = 0; i <= 72; i++) {
      const t = i/72;
      const height = 33*Math.sin(t*Math.PI)*Math.cos(t*9-time*1.4+j*.45);
      ctx.lineTo(span*(2*t-1), height*(.4+j/18));
    }
    ctx.stroke();
  }
  for (let i = 0; i < 300; i++) {
    const u = (i*.618+time*.21)%1;
    ctx.globalAlpha = .4 + .38*Math.sin(i*51);
    ctx.fillRect(span*(2*u-1), Math.sin(u*Math.PI)*Math.sin(i*14+u*8)*44, 2, 1.5);
  }

  // Tilt the latitude rings of a rotating point sphere towards the viewer.
  ctx.save();
  ctx.rotate(.32);
  for (let j = -19; j <= 19; j++) {
    const lat = Math.PI*j/40;
    const r = 75*Math.cos(lat), h = 75*Math.sin(lat);
    const count = Math.ceil(r*1.55);
    for (let i = 0; i < count; i++) {
      const phi = time*.36 + i*tau/count + j*.04;
      const depth = r*Math.sin(phi);
      const s = 1.5 + depth*.01;
      ctx.globalAlpha = .55 + depth*.0055;
      ctx.fillRect(r*Math.cos(phi), h*.94 + depth*.342, s, s);
    }
  }
  ctx.restore();
  ctx.globalAlpha = 1;
  for (const side of [-1,1]) {
    const c = side < 0 ? '#48ffe7' : '#5d9eff';
    orbit(ctx, 0, 0, 104, .58, side*.74, time*.9 + side*2, c);
    glow(ctx, span*side, 0, 27, c+'aa');
    glow(ctx, span*side, 0, 7, '#b5ffffee');
  }
  ctx.restore();
}

const scene = document.querySelector('.scene');
const robots = document.querySelector('#robots');
const floor = document.querySelector('#floor').getContext('2d');
const signal = document.querySelector('#signal').getContext('2d');
const motion = document.querySelector('.motion');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const dialog = document.querySelector('dialog');
const video = dialog.querySelector('video');
const play = document.querySelector('.play');

let drawRobots;
let paused = reduced.matches, inView = true;
let frame, last = 0, time = 0;
let x = 0, y = 0, arm = 0, forearm = 0;

function paint() {
  if (drawRobots) drawRobots(arm, forearm, time);
  transmission(signal, time, drawRobots ? arm : 0, drawRobots ? forearm : 0);
}

function animate(now) {
  if (now - last >= 32) {
    const dt = Math.min(.08, (now-last)/1000);
    last = now;
    time += dt;
    const ease = 1 - Math.exp(-5*dt);
    const reach = .05*Math.sin(.77*time) + .085*x;
    arm += (Math.max(-.09, reach) - arm)*ease;
    forearm += (.4*arm + .036*Math.sin(1.17*time) + .075*y - forearm)*ease;
    paint();
  }
  frame = requestAnimationFrame(animate);
}

function syncAnimation() {
  cancelAnimationFrame(frame);
  if (!paused && !document.hidden && inView && !dialog.open) {
    last = performance.now();
    frame = requestAnimationFrame(animate);
  }
}

function pause(value) {
  paused = value;
  motion.classList.toggle('paused', paused);
  motion.title = paused ? 'アニメーションを再生' : 'アニメーションを一時停止';
  motion.setAttribute('aria-label', motion.title);
  syncAnimation();
}

if (dialog.showModal) {
  play.hidden = false;
  play.addEventListener('click', () => {
    dialog.showModal();
    syncAnimation();
    video.play().catch(() => { /* Native controls remain available. */ });
  });
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    video.pause();
    video.currentTime = 0;
    syncAnimation();
  });
}

function initRobots() {
  try {
    drawRobots = robotRenderer(robots);
  } catch (error) {
    console.warn(error);
    drawRobots = null;
  }
  paint();
  scene.classList.toggle('live', Boolean(drawRobots));
}
robots.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  drawRobots = null;
  scene.classList.remove('live');
  paint();
});
robots.addEventListener('webglcontextrestored', initRobots);

let scale = 0;
function resize() {
  const next = Math.max(1, Math.min(2, scene.clientWidth * devicePixelRatio / 1440));
  if (next === scale) return;
  scale = next;
  for (const canvas of [floor.canvas, signal.canvas, robots]) {
    canvas.width = Math.round(1440*scale);
    canvas.height = Math.round(660*scale);
  }
  for (const ctx of [floor, signal]) ctx.setTransform(scale, 0, 0, scale, 0, 0);
  backdrop(floor);
  paint();
}

function point(event) {
  const box = scene.getBoundingClientRect();
  x = 2*(event.clientX-box.left)/box.width - 1;
  y = 2*(event.clientY-box.top)/box.height - 1;
}
scene.addEventListener('pointermove', point);
scene.addEventListener('pointerdown', point);
scene.addEventListener('pointerleave', () => { x = y = 0; });
motion.addEventListener('click', () => pause(!paused));
reduced.addEventListener('change', () => pause(reduced.matches));
document.addEventListener('visibilitychange', syncAnimation);
new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  syncAnimation();
}).observe(scene);
new ResizeObserver(resize).observe(scene);
initRobots();
pause(paused);
motion.hidden = false;
