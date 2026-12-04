/* Zap Village — 3D engine (Three.js). Districts are platforms, Zaps are working robots.
   Data: data/snapshot.json (format in README.md). Robot designs and actions: js/robots.js. */
import * as THREE from '../vendor/three.module.js';
import { DESIGNS, HEALTH, HOUSES, HOUSE_D, pickDesigns, palette, mat, buildRig, applyHealth, setEyes, updateRig, setLegs, slabGeo, mix, InstancedSink, MeshSink, buildHouse, setHouseLit, buildDock, setDockLit, buildStation, addPart } from './robots.js';

// ---------- constants ----------
const DATA_URL = 'data/snapshot.json';
const POLL_MS = 30_000;
const PAD = 1.0, GAP = 1.7, PLAT_H = 0.3;
const DOCK_DX = 1.5, DOCK_DZ = 1.35, HOUSE_ZONE = 2.9, STATION_ZONE = 3.0, WALK_SPEED = 1.7;
const CELL = DOCK_DX; // used for label density
function hsl(h, s, l) { const c = new THREE.Color(); c.setHSL(h / 360, s, l, THREE.SRGBColorSpace); return '#' + c.getHexString(); }
// District accent hues: evenly spread, identical saturation and lightness so no district shouts louder than another.
const PALETTE = [212, 24, 268, 160, 340, 44, 190, 300, 96, 8, 236, 132, 320, 60, 252, 176, 30, 286, 116, 350].map((h) => hsl(h, 0.6, 0.53));
const ACTIVE_MS = 15 * 60 * 1000;   // a Zap that ran in the last 15 min is "working"
const BOLT_MS = 3 * 60 * 1000;
const params = new URLSearchParams(location.search);
const QUALITY = { shadows: params.get('shadows') !== '0', clouds: true, outline: params.get('outline') !== '0' };
// Locked Clash-of-Clans style view: orthographic, 45° around, ~35° down. Pan and zoom only.
const YAW = Math.PI / 4, PITCH = 0.62, CAM_DIST = 160;
const FOREST_BAND = 34; // decorative ring around the village so the edge of the world is never on screen

// ---------- DOM ----------
const $ = (s) => document.querySelector(s);
const canvas = $('#world'), tooltip = $('#tooltip'), panel = $('#panel'), legend = $('#legend'), toasts = $('#toasts'), loading = $('#loading'), searchBox = $('#search'), labelsEl = $('#labels');

// ---------- utils ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, lambda, dt) => lerp(a, b, 1 - Math.exp(-lambda * dt));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
function mulberry32(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function relTime(iso, now = snapNow()) { // demo: relative to the snapshot time
  if (!iso) return 'never';
  const d = now - Date.parse(iso); if (!isFinite(d)) return '–'; if (d < 0) return 'just now';
  const s = Math.floor(d / 1000); if (s < 45) return `${s}s ago`;
  const m = Math.floor(s / 60); if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60); if (h < 48) return `${h}h ago`;
  const days = Math.floor(h / 24); if (days < 60) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}
function fmtDate(iso) { if (!iso) return ''; return new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
function fmtDur(ms) { if (ms == null) return ''; if (ms < 1000) return `${ms}ms`; const s = Math.round(ms / 1000); if (s < 90) return `${s}s`; const m = Math.floor(s / 60); if (m < 90) return `${m}m ${s % 60}s`; return `${Math.floor(m / 60)}h ${m % 60}m`; }
// Activity is judged against the snapshot's own timestamp, so a stale snapshot still shows what was running when it was taken.
function snapNow() { return state.snap ? Date.parse(state.snap.generated_at) : Date.now(); }
function ranAgo(z) { return z.stats && z.stats.last_run_at ? snapNow() - Date.parse(z.stats.last_run_at) : Infinity; }
function isActive(z, t, seed) {
  const ago = ranAgo(z);
  if (ago < ACTIVE_MS) return true;
  if (ago < 4 * ACTIVE_MS) return ((t * 0.05 + seed) % 1) < 0.4;   // ran within the hour: works in bursts
  return false;
}
const hasBolt = (z) => ranAgo(z) < BOLT_MS;

// ---------- state ----------
const state = {
  snap: null, plots: [], robots: [], byId: new Map(), world: { w: 40, d: 30 }, rows: [], layoutSig: '', designs: new Map(),
  cam: { tx: 0, tz: 0, dist: 40 }, goal: { tx: 0, tz: 0, dist: 40 }, maxZoom: 80, camTween: null, fling: { vx: 0, vz: 0 },
  selected: null, hover: null, district: null, search: '', problemsOnly: false, sound: false, reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  t: 0, last: performance.now(), fetchError: null, firstLoad: true, hudTick: 0, perf: { frames: 0, time: 0, checked: false },
};

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(clamp(window.devicePixelRatio || 1, 1, 1.75));
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = QUALITY.shadows; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
const SKY_TOP = '#5fb0ff';
scene.background = new THREE.Color('#3f7a33');
const camera = new THREE.OrthographicCamera(-20, 20, 20, -20, 1, 500);
const hemi = new THREE.HemisphereLight(0xdff3ff, 0x6f9f52, 0.6); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff3dc, 1.75); sun.position.set(-35, 45, 8); sun.castShadow = QUALITY.shadows;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.camera.near = 1; sun.shadow.camera.far = 160;
scene.add(sun); scene.add(sun.target);
const fill = new THREE.DirectionalLight(0xbfd9ff, 0.3); fill.position.set(30, 20, -25); scene.add(fill);
const worldGroup = new THREE.Group(); scene.add(worldGroup);
const robotGroup = new THREE.Group(); scene.add(robotGroup);
const sink = new InstancedSink(scene, { outline: QUALITY.outline }); // all robot parts render as instanced meshes
const fxGroup = new THREE.Group(); scene.add(fxGroup);
const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -PLAT_H);
const ndc = new THREE.Vector2();
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
const view = { w: 1, h: 1 };
function resize() { view.w = window.innerWidth; view.h = window.innerHeight; renderer.setSize(view.w, view.h, false); if (state.snap) state.maxZoom = fitZoom(); }
window.addEventListener('resize', resize); resize();
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); toast('⚠️ Graphics context lost, reloading…', 'error'); setTimeout(() => location.reload(), 1500); });

// Environment map: a soft sky + sun baked into a PMREM so plastics and metals pick up reflections.
function makeEnvironment() {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = new THREE.Scene();
  const geo = new THREE.SphereGeometry(50, 32, 16);
  const colors = []; const pos = geo.attributes.position; const top = new THREE.Color(SKY_TOP), hor = new THREE.Color('#eef6ff'), gnd = new THREE.Color('#6da651');
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 50; const c = y < 0 ? gnd.clone().lerp(hor, clamp(1 + y * 4, 0, 1) * 0.6) : hor.clone().lerp(top, Math.pow(y, 0.7)); colors.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  env.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 8), new THREE.MeshBasicMaterial({ color: '#fff9e6' })); sunBall.position.set(22, 30, 18); env.add(sunBall);
  const tex = pmrem.fromScene(env, 0.06).texture; pmrem.dispose(); return tex;
}
scene.environment = makeEnvironment(); scene.environmentIntensity = 0.5;
// ---------- textures ----------
function grassTexture(base = '#79c25a', dark = '#66b04a', light = '#8fd36a', seed = 7) {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  const rnd = mulberry32(seed);
  for (let i = 0; i < 26; i++) { const x = rnd() * 512, y = rnd() * 512, r = 60 + rnd() * 120; const grd = g.createRadialGradient(x, y, 0, x, y, r); grd.addColorStop(0, rnd() < 0.5 ? dark : light); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 0.5; g.fillStyle = grd; g.fillRect(x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }
  for (let i = 0; i < 900; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(50,120,45,.28)' : 'rgba(200,240,160,.28)'; g.beginPath(); g.ellipse(rnd() * 512, rnd() * 512, 1.5 + rnd() * 2.5, 1 + rnd() * 1.5, rnd() * 3, 0, Math.PI * 2); g.fill(); }
  for (let i = 0; i < 220; i++) { g.strokeStyle = 'rgba(40,105,40,.32)'; g.lineWidth = 1.4; const x = rnd() * 512, y = rnd() * 512; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 3, y - 7); g.moveTo(x + 4, y); g.lineTo(x + 7, y - 8); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t;
}
function cobbleTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#b9a47c'; g.fillRect(0, 0, 256, 256);
  const rnd = mulberry32(11);
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const x = col * 32 + (row % 2 ? 16 : 0) + 16 + (rnd() - 0.5) * 6, y = row * 32 + 16 + (rnd() - 0.5) * 6, rx = 12 + rnd() * 4, ry = 10 + rnd() * 4;
    const shade = 200 + Math.floor(rnd() * 40);
    g.fillStyle = `rgb(${shade + 10},${shade - 5},${shade - 35})`; g.beginPath(); g.ellipse(x, y, rx, ry, rnd() * 0.6, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.ellipse(x - 3, y - 3, rx * 0.5, ry * 0.4, 0, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const texCache = new Map();
function glyphTex(text, color, opts = {}) {
  const key = `g|${text}|${color}|${JSON.stringify(opts)}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
  if (opts.bg) { g.fillStyle = opts.bg; g.beginPath(); g.arc(48, 48, 42, 0, Math.PI * 2); g.fill(); g.lineWidth = 6; g.strokeStyle = '#fff'; g.stroke(); }
  g.fillStyle = color; g.font = `${opts.weight || 900} ${opts.size || 62}px "Fredoka","Nunito","Segoe UI",system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (opts.outline) { g.lineWidth = 8; g.strokeStyle = opts.outline; g.strokeText(text, 48, 52); }
  g.fillText(text, 48, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texCache.set(key, t); return t;
}
function circleTex(color, soft = false, ring = false) {
  const key = `c|${color}|${soft}|${ring}`;
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  if (ring) { g.strokeStyle = color; g.lineWidth = 6; g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.stroke(); }
  else if (soft) { const grd = g.createRadialGradient(32, 32, 2, 32, 32, 30); grd.addColorStop(0, color); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, 0, 64, 64); }
  else { g.fillStyle = color; g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texCache.set(key, t); return t;
}
function cloudTex() {
  if (texCache.has('cloud')) return texCache.get('cloud');
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  const rnd = mulberry32(99);
  for (let i = 0; i < 9; i++) { const x = 40 + rnd() * 176, y = 50 + rnd() * 40, r = 22 + rnd() * 26; const grd = g.createRadialGradient(x, y, r * 0.2, x, y, r); grd.addColorStop(0, 'rgba(255,255,255,0.95)'); grd.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texCache.set('cloud', t); return t;
}

// ---------- particles ----------
const KINDS = {
  smoke: { tex: () => circleTex('rgba(80,80,90,0.9)', true), size: 0.3, grow: 1.8, life: 1.7, vel: [0, 0.9, 0], spread: 0.35, g: 0.2 },
  spark: { tex: () => circleTex('#ffe14d'), size: 0.09, grow: -0.6, life: 0.55, vel: [0, 1.8, 0], spread: 2.4, g: -7 },
  sparkBlue: { tex: () => circleTex('#dff6ff'), size: 0.07, grow: -0.5, life: 0.4, vel: [0, 1.2, 0.4], spread: 1.6, g: -6 },
  confetti: { tex: () => circleTex('#ffffff'), size: 0.12, grow: 0, life: 1.5, vel: [0, 3.2, 0], spread: 2.5, g: -6, tint: true },
  envelope: { tex: () => glyphTex('✉', '#ffffff', { outline: '#334155' }), size: 0.38, grow: 0.2, life: 1.7, vel: [0.4, 2.8, 1.6], spread: 0.3, g: -4, spin: 3 },
  note: { tex: () => glyphTex('♪', '#1f2937'), size: 0.32, grow: 0.3, life: 1.5, vel: [0.3, 1.3, 0.3], spread: 0.5, g: 0.3 },
  star: { tex: () => glyphTex('★', '#ffcf33', { outline: '#a16207' }), size: 0.28, grow: 0.4, life: 1.0, vel: [0, 1.4, 0.4], spread: 1.6, g: -1.5, spin: 4 },
  coin: { tex: () => circleTex('#ffc233'), size: 0.16, grow: 0, life: 1.0, vel: [0, 3.2, 0.5], spread: 0.4, g: -8 },
  ring: { tex: () => circleTex('#ffffff', false, true), size: 0.25, grow: 5, life: 0.7, vel: [0, 0.2, 1.4], spread: 0, g: 0 },
  ringSmall: { tex: () => circleTex('#fff5bf', false, true), size: 0.12, grow: 3, life: 0.5, vel: [0, 0.6, 0], spread: 0, g: 0 },
  drop: { tex: () => circleTex('#5ec8ff'), size: 0.06, grow: 0, life: 0.65, vel: [0, -0.3, 0.6], spread: 0.4, g: -6 },
  dust: { tex: () => circleTex('rgba(214,196,150,0.9)', true), size: 0.22, grow: 1.6, life: 0.9, vel: [0, 0.5, 0], spread: 0.5, g: 0 },
  dollar: { tex: () => glyphTex('$', '#22c55e', { outline: '#14532d' }), size: 0.26, grow: 0.3, life: 1.3, vel: [0, 1.3, 0], spread: 0.4, g: 0.2 },
  page: { tex: () => glyphTex('▭', '#ffffff', { outline: '#64748b', size: 70 }), size: 0.26, grow: 0.2, life: 1.2, vel: [0.5, 1.2, 0.4], spread: 0.5, g: -1.5, spin: 5 },
  splat: { tex: () => circleTex('#ffffff', true), size: 0.1, grow: 2.5, life: 0.8, vel: [0, 0.1, 0], spread: 0.1, g: 0, tint: true },
  flash: { tex: () => circleTex('#ffffff', true), size: 0.5, grow: 2, life: 0.25, vel: [0, 0, 0], spread: 0, g: 0 },
  check: { tex: () => glyphTex('✓', '#22c55e', { outline: '#ffffff' }), size: 0.3, grow: 0.3, life: 1.0, vel: [0, 1.4, 0], spread: 0.2, g: 0 },
  code: { tex: () => glyphTex('</>', '#60a5fa', { outline: '#0f172a', size: 44 }), size: 0.34, grow: 0.3, life: 1.2, vel: [0, 1.1, 0], spread: 0.3, g: 0 },
  chip: { tex: () => circleTex('#9aa3ad'), size: 0.07, grow: 0, life: 0.7, vel: [0, 2.0, 0], spread: 2.2, g: -8 },
  sparkle: { tex: () => glyphTex('✦', '#fff7b0', { outline: '#ca8a04', size: 60 }), size: 0.2, grow: 0.5, life: 0.6, vel: [0, 0.8, 0], spread: 0.5, g: 0 },
  bolt: { tex: () => glyphTex('⚡', '#ffe14d', { outline: '#a16207' }), size: 0.5, grow: 0.5, life: 0.8, vel: [0, 1.5, 0], spread: 0.3, g: 0 },
};
const POOL = 420;
const pool = [];
const live = [];
for (let i = 0; i < POOL; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); s.visible = false; fxGroup.add(s); pool.push(s); }
function spawn(kind, pos, n = 1) {
  const K = KINDS[kind]; if (!K || !pos) return;
  for (let i = 0; i < n; i++) {
    const s = pool.pop() || (live.length ? live.shift().sprite : null); if (!s) return;
    if (!K._tex) K._tex = K.tex();
    s.material.map = K._tex; s.material.opacity = 1; s.material.rotation = 0;
    s.material.color.set(K.tint ? PALETTE[Math.floor(Math.random() * PALETTE.length)] : '#ffffff');
    s.position.set(pos.x + (Math.random() - 0.5) * 0.15, pos.y, pos.z + (Math.random() - 0.5) * 0.15);
    const sp = K.spread;
    live.push({ sprite: s, K, age: 0, vx: K.vel[0] + (Math.random() - 0.5) * sp, vy: K.vel[1] + (Math.random() - 0.5) * sp * 0.6, vz: K.vel[2] + (Math.random() - 0.5) * sp, spin: (K.spin || 0) * (Math.random() < 0.5 ? -1 : 1) });
    s.scale.setScalar(K.size); s.visible = true;
  }
}
function updateParticles(dt) {
  for (let i = live.length - 1; i >= 0; i--) {
    const p = live[i]; p.age += dt;
    if (p.age >= p.K.life) { p.sprite.visible = false; pool.push(p.sprite); live.splice(i, 1); continue; }
    const k = p.age / p.K.life; p.vy += p.K.g * dt;
    p.sprite.position.x += p.vx * dt; p.sprite.position.y += p.vy * dt; p.sprite.position.z += p.vz * dt;
    p.sprite.scale.setScalar(Math.max(0.01, p.K.size * (1 + p.K.grow * k)));
    p.sprite.material.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
    if (p.spin) p.sprite.material.rotation += p.spin * dt;
  }
}

// ---------- clouds ----------
const clouds = [];
function buildClouds() {
  for (const c of clouds) { fxGroup.remove(c.sprite); fxGroup.remove(c.shadow); } clouds.length = 0;
  if (!QUALITY.clouds) return;
  const rnd = mulberry32(31); const W = state.world.w, D = state.world.d;
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex(), transparent: true, opacity: 0.55 + rnd() * 0.3, depthWrite: false, fog: false }));
    const sc = 7 + rnd() * 8; s.scale.set(sc, sc * 0.5, 1);
    s.position.set(rnd() * (W + 40) - 20, 16 + rnd() * 8, rnd() * (D + 30) - 15);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(sc * 1.1, sc * 0.55), new THREE.MeshBasicMaterial({ map: cloudTex(), transparent: true, opacity: 0.16, color: 0x000000, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.set(s.position.x + 6, 0.06, s.position.z + 4); sh.renderOrder = 1;
    fxGroup.add(s); fxGroup.add(sh); clouds.push({ sprite: s, shadow: sh, v: 0.25 + rnd() * 0.35 });
  }
}
function updateClouds(dt) { const W = state.world.w; for (const c of clouds) { c.sprite.position.x += c.v * dt; c.shadow.position.x += c.v * dt; if (c.sprite.position.x > W + 25) { c.sprite.position.x = -25; c.shadow.position.x = -19; } } }

// ---------- camera (locked isometric) ----------
const CAM_DIR = new THREE.Vector3(Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH));
function clampGoal(g) { g.dist = clamp(g.dist, 5, state.maxZoom); const b = state.bounds || { minX: 0, maxX: state.world.w, minZ: 0, maxZ: state.world.d }; g.tx = clamp(g.tx, b.minX, b.maxX); g.tz = clamp(g.tz, b.minZ, b.maxZ); }
function applyCamera() {
  const c = state.cam;
  camera.position.set(c.tx + CAM_DIR.x * CAM_DIST, PLAT_H + CAM_DIR.y * CAM_DIST, c.tz + CAM_DIR.z * CAM_DIST);
  camera.lookAt(c.tx, PLAT_H, c.tz);
  const aspect = view.w / view.h; camera.top = c.dist / 2; camera.bottom = -c.dist / 2; camera.left = -c.dist * aspect / 2; camera.right = c.dist * aspect / 2; camera.updateProjectionMatrix();
  if (QUALITY.shadows) {
    const half = clamp(c.dist * 0.8, 9, 70);
    sun.position.set(c.tx - 35, 45, c.tz + 8); sun.target.position.set(c.tx, 0, c.tz); sun.target.updateMatrixWorld();
    const sc = sun.shadow.camera;
    if (Math.abs(sc.right - half) > half * 0.12) { sc.left = -half; sc.right = half; sc.top = half; sc.bottom = -half; sc.updateProjectionMatrix(); }
  }
}
function updateCamera(dt, now) {
  const g = state.goal;
  if (state.camTween) { const tw = state.camTween, k = clamp((now - tw.start) / tw.ms, 0, 1), e = easeInOut(k); for (const key of ['tx', 'tz', 'dist']) g[key] = lerp(tw.from[key], tw.to[key], e); if (k >= 1) { state.camTween = null; saveCam(); } }
  if (!drag) { g.tx += state.fling.vx * dt; g.tz += state.fling.vz * dt; state.fling.vx *= Math.exp(-4.5 * dt); state.fling.vz *= Math.exp(-4.5 * dt); if (Math.abs(state.fling.vx) + Math.abs(state.fling.vz) < 0.02) state.fling.vx = state.fling.vz = 0; }
  clampGoal(g);
  const c = state.cam, lp = drag ? 22 : 9;
  c.tx = damp(c.tx, g.tx, lp, dt); c.tz = damp(c.tz, g.tz, lp, dt); c.dist = damp(c.dist, g.dist, 8, dt);
  applyCamera();
}
// Visible height (world units) at which the whole village fits; also the zoom-out limit.
function fitZoom() {
  const b = state.bounds || { minX: 0, maxX: state.world.w, minZ: 0, maxZ: state.world.d };
  const W = b.maxX - b.minX + 2, D = b.maxZ - b.minZ + 2, aspect = view.w / view.h;
  const projW = (W + D) * Math.SQRT1_2, projH = (W + D) * Math.SQRT1_2 * Math.sin(PITCH) + 7;
  return Math.max(projH * 1.04, projW / aspect * 1.03);
}
function fitAll(animate) {
  state.maxZoom = fitZoom();
  const b = state.bounds || { minX: 0, maxX: state.world.w, minZ: 0, maxZ: state.world.d };
  const target = { tx: (b.minX + b.maxX) / 2, tz: (b.minZ + b.maxZ) / 2, dist: state.maxZoom };
  if (animate) tweenCam(target, 800); else { Object.assign(state.goal, target); Object.assign(state.cam, target); }
}
function tweenCam(target, ms) { state.fling.vx = state.fling.vz = 0; state.camTween = { from: { ...state.goal }, to: { ...state.goal, ...target }, start: performance.now(), ms }; }
function focusPlot(p) {
  const aspect = view.w / view.h;
  const projW = (p.w + p.d) * Math.SQRT1_2 + 4, projH = (p.w + p.d) * Math.SQRT1_2 * Math.sin(PITCH) + 7;
  tweenCam({ tx: p.x + p.w / 2, tz: p.z + p.d / 2, dist: clamp(Math.max(projH * 1.1, projW / aspect * 1.1), 6, state.maxZoom) }, 800);
}
function focusRobot(r) {
  const dist = Math.min(state.goal.dist, 9);
  const shift = window.innerWidth > 760 ? 1.4 : 0;
  tweenCam({ tx: r.px + shift, tz: r.pz - shift, dist }, 750);
}
function saveCam() { try { localStorage.setItem('zv.cam3d', JSON.stringify({ ...state.goal, w: state.world.w, d: state.world.d })); } catch (_) {} }
function restoreCam() { try { const s = JSON.parse(localStorage.getItem('zv.cam3d') || 'null'); if (s && s.w === state.world.w && s.d === state.world.d && s.dist) { const g = { tx: s.tx, tz: s.tz, dist: s.dist }; Object.assign(state.goal, g); Object.assign(state.cam, g); return true; } } catch (_) {} return false; }
function screenToGround(sx, sy, out) { ndc.set((sx / view.w) * 2 - 1, -(sy / view.h) * 2 + 1); raycaster.setFromCamera(ndc, camera); return raycaster.ray.intersectPlane(groundPlane, out); }
function project(x, y, z) { _v.set(x, y, z).project(camera); return { x: (_v.x + 1) / 2 * view.w, y: (1 - _v.y) / 2 * view.h, behind: _v.z > 1 }; }

// ---------- layout ----------
// Each district platform, back to front: the workshop (house), rows of charging docks, then a row of workbench stations.
function layout(snap) {
  const folders = snap.folders.slice().sort((a, b) => (a.kind === b.kind ? b.zap_count - a.zap_count || a.name.localeCompare(b.name) : a.kind === 'shared' ? -1 : 1));
  const byFolder = new Map();
  for (const z of snap.zaps) { if (!byFolder.has(z.folder_id)) byFolder.set(z.folder_id, []); byFolder.get(z.folder_id).push(z); }
  const dims = folders.map((f) => {
    const n = Math.max(1, (byFolder.get(f.id) || []).length);
    const cols = clamp(Math.ceil(Math.sqrt(n * 1.9)), 2, 10), rows = Math.ceil(n / cols);
    return { cols, rows, w: Math.max(cols * DOCK_DX + PAD * 2, 5.6), d: HOUSE_ZONE + rows * DOCK_DZ + STATION_ZONE + PAD };
  });
  const area = dims.reduce((a, d) => a + (d.w + GAP) * (d.d + GAP), 0);
  const worldW = clamp(Math.round(Math.sqrt(area * 1.6)), Math.max(30, Math.max(...dims.map((d) => d.w)) + GAP * 2), 90);
  state.designs = pickDesigns(folders);
  const plots = []; const rows = [];
  let x = GAP, z = GAP, rowD = 0;
  folders.forEach((f, i) => {
    const { cols, rows: dockRows, w, d } = dims[i];
    if (x + w > worldW - GAP + 0.01 && x > GAP) { rows.push({ z, d: rowD }); x = GAP; z += rowD + GAP; rowD = 0; }
    const zaps = byFolder.get(f.id) || [];
    const gridW = cols * DOCK_DX, gx0 = x + (w - gridW) / 2;
    const dockZ0 = z + HOUSE_ZONE + 0.5, stationZ = dockZ0 + dockRows * DOCK_DZ + 1.1;
    const docks = []; for (let i = 0; i < zaps.length; i++) { const c = i % cols, r = Math.floor(i / cols); docks.push({ x: gx0 + c * DOCK_DX + DOCK_DX / 2, z: dockZ0 + r * DOCK_DZ, col: c, ring: null, robot: null }); }
    const stations = []; for (let c = 0; c < cols; c++) stations.push({ x: gx0 + c * DOCK_DX + DOCK_DX / 2, z: stationZ, col: c, robot: null });
    const house = { x: x + w / 2, z: z + 0.35 + HOUSE_D / 2, doorX: x + w / 2, doorZ: z + 0.35 + HOUSE_D + 0.55 };
    plots.push({ folder: f, x, z, w, d, cols, dockRows, zaps, color: PALETTE[f.index % PALETTE.length], design: state.designs.get(f.id), docks, stations, house, active: 0, inside: 0, lit: null, smokeT: 0 });
    x += w + GAP; rowD = Math.max(rowD, d);
  });
  rows.push({ z, d: rowD });
  state.rows = rows; state.plots = plots; state.world = { w: worldW, d: z + rowD + GAP };
  state.bounds = { minX: Math.min(...plots.map((p) => p.x)), maxX: Math.max(...plots.map((p) => p.x + p.w)), minZ: Math.min(...plots.map((p) => p.z)), maxZ: Math.max(...plots.map((p) => p.z + p.d)) };
  buildWorld();
  buildPopulation();
  buildClouds();
}

let grassTex = null, cobbleTex = null;
const flags = [];
function disposeGroup(g) { g.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.dispose && !o.geometry.userData.shared) o.geometry.dispose(); }); g.clear(); }
function buildWorld() {
  disposeGroup(worldGroup); flags.length = 0;
  const W = state.world.w, D = state.world.d;
  grassTex = grassTex || grassTexture(); cobbleTex = cobbleTex || cobbleTexture();
  // ground: one big lawn (the forest floor beyond the hedge is slightly darker)
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(W + FOREST_BAND * 2 + 40, D + FOREST_BAND * 2 + 40), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 1, color: new THREE.Color('#9fbf8f') }));
  outer.rotation.x = -Math.PI / 2; outer.position.set(W / 2, -0.02, D / 2); outer.receiveShadow = true; grassTex.repeat.set((W + 100) / 14, (D + 100) / 14); worldGroup.add(outer);
  const villageTex = grassTex.clone(); villageTex.needsUpdate = true; villageTex.repeat.set(W / 12, D / 12);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: villageTex, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.set(W / 2, 0, D / 2); ground.receiveShadow = true; worldGroup.add(ground);
  // cobblestone lanes between the rows of districts
  const pathMat = new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 1 });
  for (let i = 0; i < state.rows.length - 1; i++) { const r = state.rows[i]; const lane = new THREE.Mesh(new THREE.PlaneGeometry(W - 2, 1.3), pathMat); const t = cobbleTex.clone(); t.needsUpdate = true; t.repeat.set((W - 2) / 2.6, 0.5); lane.material = pathMat.clone(); lane.material.map = t; lane.rotation.x = -Math.PI / 2; lane.position.set(W / 2, 0.02, r.z + r.d + GAP / 2); lane.receiveShadow = true; worldGroup.add(lane); }
  // district platforms: shared sandstone, with one accent-coloured kerb along the front
  const rimMat = mat('#b7a888', { roughness: 0.95 }), topMat = mat('#e9dfc8', { roughness: 0.95 });
  for (const p of state.plots) {
    const rim = new THREE.Mesh(slabGeo(p.w, p.d, PLAT_H - 0.08, 0.7), rimMat); rim.geometry.userData.shared = true; rim.position.set(p.x + p.w / 2, 0, p.z + p.d / 2); rim.castShadow = true; rim.receiveShadow = true; worldGroup.add(rim);
    const top = new THREE.Mesh(slabGeo(p.w - 0.35, p.d - 0.35, PLAT_H, 0.6), topMat); top.geometry.userData.shared = true; top.position.set(p.x + p.w / 2, 0.02, p.z + p.d / 2); top.receiveShadow = true; worldGroup.add(top);
    const edge = new THREE.Mesh(slabGeo(p.w - 0.2, 0.5, PLAT_H + 0.02, 0.2), mat(p.color, { roughness: 0.6 })); edge.geometry.userData.shared = true; edge.position.set(p.x + p.w / 2, 0.02, p.z + p.d - 0.35); edge.receiveShadow = true; worldGroup.add(edge);
  }
}
// Decorations go through the instanced sink (rebuilt with the population): bushes, forest ring, hedge, flags, rocks, flowers.
function buildDecor(parent) {
  const W = state.world.w, D = state.world.d;
  const rnd = mulberry32(2026);
  const greens = ['#3f9a35', '#4fa63c', '#5db548', '#6cc257', '#449a4a', '#7cc95f'];
  const tree = (x, z, kind, sc) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rnd() * Math.PI * 2; g.scale.setScalar(sc); parent.add(g);
    const leaf = greens[Math.floor(rnd() * greens.length)];
    if (kind === 0) { addPart({ g: 'cyl', s: [0.13, 0.18, 1.0, 10], p: [0, 0.5, 0], m: 'wood' }, sink, g); addPart({ g: 'sph', s: [0.75, 16, 12], p: [0, 1.45, 0], sc: [1, 0.9, 1], c: leaf }, sink, g); addPart({ g: 'sph', s: [0.5, 14, 10], p: [0.35, 1.9, 0.1], c: shadeHex(leaf, 0.12) }, sink, g); }
    else if (kind === 1) { addPart({ g: 'cyl', s: [0.1, 0.14, 0.7, 10], p: [0, 0.35, 0], m: 'wood' }, sink, g); addPart({ g: 'cone', s: [0.75, 1.5, 12], p: [0, 1.3, 0], c: shadeHex(leaf, -0.1) }, sink, g); addPart({ g: 'cone', s: [0.55, 1.2, 12], p: [0, 2.05, 0], c: leaf }, sink, g); addPart({ g: 'cone', s: [0.35, 0.9, 12], p: [0, 2.7, 0], c: shadeHex(leaf, 0.1) }, sink, g); }
    else { addPart({ g: 'sph', s: [0.42, 14, 10], p: [0, 0.35, 0], sc: [1.2, 0.8, 1], c: leaf }, sink, g); addPart({ g: 'sph', s: [0.3, 12, 8], p: [0.3, 0.5, 0.1], c: shadeHex(leaf, 0.12) }, sink, g); }
  };
  // forest ring: denser away from the village, with a clearing right outside the hedge
  const x0 = -FOREST_BAND, x1 = W + FOREST_BAND, z0 = -FOREST_BAND, z1 = D + FOREST_BAND;
  let placed = 0;
  for (let i = 0; i < 2600 && placed < 1100; i++) {
    const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0);
    const dx = Math.max(0, Math.max(-x, x - W)), dz = Math.max(0, Math.max(-z, z - D)), dist = Math.hypot(dx, dz);
    if (dist < 2.2) continue;
    const density = clamp((dist - 2) / 10, 0.12, 1);
    if (rnd() > density) continue;
    const roll = rnd(); tree(x, z, roll < 0.5 ? 0 : roll < 0.85 ? 1 : 2, 0.8 + rnd() * 0.6); placed++;
  }
  // a few trees on free ground inside the village too
  const onLane = (z) => state.rows.some((r, i) => i < state.rows.length - 1 && Math.abs(z - (r.z + r.d + GAP / 2)) < 1.2);
  for (let i = 0, n = 0; i < 400 && n < 40; i++) { const x = rnd() * W, z = rnd() * D; if (insidePlot(x, z) || onLane(z)) continue; const roll = rnd(); tree(x, z, roll < 0.6 ? 0 : 2, 0.7 + rnd() * 0.4); n++; }
  // rocks and flowers sprinkled around the clearing and between districts
  for (let i = 0; i < 90; i++) { const x = rnd() * (W + 12) - 6, z = rnd() * (D + 12) - 6; if (insidePlot(x, z)) continue; addPart({ g: 'dodeca', s: [0.18 + rnd() * 0.25, 1], p: [x, 0.1, z], r: [rnd(), rnd(), 0], c: rnd() < 0.5 ? '#9aa3ad' : '#b5bcc4' }, sink, parent); }
  const petals = ['#ff5d8f', '#ffd166', '#ffffff', '#c77dff', '#ff9e00'];
  for (let i = 0; i < 160; i++) { const x = rnd() * (W + 8) - 4, z = rnd() * (D + 8) - 4; if (insidePlot(x, z)) continue; addPart({ g: 'cyl', s: [0.015, 0.015, 0.25, 6], p: [x, 0.12, z], c: '#3f9a35' }, sink, parent); addPart({ g: 'sph', s: [0.07, 8, 6], p: [x, 0.27, z], c: petals[Math.floor(rnd() * petals.length)] }, sink, parent); }
  // hedge around the village boundary
  const step = 1.15;
  const hedge = (x, z) => addPart({ g: 'sph', s: [0.5, 12, 8], p: [x, 0.35, z], sc: [1.15, 0.8, 1.15], c: greens[Math.floor(rnd() * 3)] }, sink, parent);
  for (let x = 0; x <= W; x += step) { hedge(x, -0.6); hedge(x, D + 0.6); }
  for (let z = step; z < D; z += step) { hedge(-0.6, z); hedge(W + 0.6, z); }
  // a flag at the front-right corner of every district
  for (const p of state.plots) {
    const g = new THREE.Group(); g.position.set(p.x + p.w - 0.7, PLAT_H, p.z + p.d - 0.7); parent.add(g);
    addPart({ g: 'cyl', s: [0.035, 0.045, 2.6, 10], p: [0, 1.3, 0], m: 'dark' }, sink, g); addPart({ g: 'sph', s: [0.07], p: [0, 2.62, 0], m: 'gold' }, sink, g);
    const flagG = new THREE.Group(); flagG.position.set(0, 2.25, 0); g.add(flagG);
    addPart({ g: 'rbox', s: [0.9, 0.55, 0.05, 0.02], p: [0.47, 0, 0], c: p.color, f: 'plastic' }, sink, flagG);
    flags.push(flagG);
  }
  // bushes on the platforms
  for (const p of state.plots) { const r2 = mulberry32(p.folder.index * 31 + 7); const nb = 3 + Math.floor(r2() * 4); for (let i = 0; i < nb; i++) { const bx = p.x + 0.5 + r2() * (p.w - 1), bz = p.z + p.d - 0.15 + r2() * 0.3, sc = 0.22 + r2() * 0.18; addPart({ g: 'sph', s: [sc * 1.1, 14, 10], p: [bx, PLAT_H + sc * 0.6, bz], c: greens[1 + Math.floor(r2() * 3)] }, sink, parent); } }
}
function insidePlot(x, z) { for (const p of state.plots) if (x > p.x - 0.4 && x < p.x + p.w + 0.4 && z > p.z - 0.4 && z < p.z + p.d + 0.4) return true; return false; }
function shadeHex(hex, amt) { return amt < 0 ? mix(hex, '#000000', -amt) : mix(hex, '#ffffff', amt); }

// ---------- population: houses, docks, stations, robots ----------
const houseHits = [];
const glyphSprites = [];
function buildPopulation() {
  // Layout changes are rare, so rebuild everything (instancing needs the full part list) and carry animation state over.
  const old = state.byId; const byId = new Map(); const robots = [];
  robotGroup.clear(); sink.reset(); houseHits.length = 0; glyphSprites.length = 0;
  const staticGroup = new THREE.Group(); robotGroup.add(staticGroup);
  for (const p of state.plots) {
    const pal = palette(p.color);
    // house
    const hg = new THREE.Group(); hg.position.set(p.house.x, PLAT_H, p.house.z); staticGroup.add(hg);
    p.houseObj = buildHouse(p.design, pal, sink, hg);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.2, 2.6), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); hit.position.set(0, 1.6, 0); hit.userData.plot = p; hg.add(hit); houseHits.push(hit);
    const glyph = new THREE.Sprite(new THREE.SpriteMaterial({ map: glyphTex(p.houseObj.glyph, '#ffffff', { size: 58 }), transparent: true, depthWrite: false })); glyph.scale.setScalar(0.9); glyph.position.set(0, p.houseObj.height + 0.35, 0.2); hg.add(glyph); glyphSprites.push(glyph);
    // docks + stations
    for (const dk of p.docks) dk.ring = buildDock(pal, sink, staticGroup, dk.x, dk.z);
    for (const st of p.stations) buildStation(p.design, pal, sink, staticGroup, st.x, st.z);
    // robots
    p.zaps.forEach((z, i) => {
      const rnd = mulberry32(z.id);
      const dk = p.docks[i];
      const prev = old.get(z.id);
      const rig = buildRig(p.design, pal, sink, prev ? prev.rig.phase : undefined, { props: false });
      rig.blob.userData.hidden = QUALITY.shadows;
      robotGroup.add(rig.root);
      const badge = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); badge.scale.setScalar(0.55); badge.visible = false; rig.root.add(badge); badge.position.y = 2.05;
      const r = prev ? Object.assign(prev, { z, rig, badge, badgeKind: null }) : { z, rig, badge, badgeKind: null, seed: rnd(), speed: 0.8 + rnd() * 0.5, burstUntil: 0, smokeT: 0, walk: 0, yaw: 0, yawT: 0 };
      r.plot = p; r.dock = dk; r.col = dk.col; r.row = Math.floor(i / p.cols); r.station = null; r.path = []; r.rig.phase = rig.phase;
      applyHealth(rig, z.health);
      // initial placement: show the current state without a mass walk-out
      const h = z.health, working = h !== 'off' && h !== 'error' && isActive(z, state.t, r.seed);
      if (h === 'off') { r.state = 'inside'; r.px = p.house.doorX; r.pz = p.house.doorZ; }
      else if (h === 'error' || working) { const st = takeStation(p, r); if (st) { r.px = st.x; r.pz = st.z; r.state = h === 'error' ? 'broken' : 'working'; } else { r.px = dk.x; r.pz = dk.z; r.state = h === 'error' ? 'broken' : 'working'; } }
      else { r.px = dk.x; r.pz = dk.z; r.state = 'docked'; setEyes(rig, true); }
      if (r.state === 'docked') dk.robot = r;
      rig.root.position.set(r.px, PLAT_H, r.pz);
      robots.push(r); byId.set(z.id, r);
    });
  }
  buildDecor(staticGroup);
  sink.commit();
  state.robots = robots; state.byId = byId;
  rebuildLabels();
}
function takeStation(p, r) {
  if (r.station) return r.station;
  let best = null, bestD = Infinity;
  for (const st of p.stations) { if (st.robot) continue; const d = Math.abs(st.col - r.col); if (d < bestD) { bestD = d; best = st; } }
  if (best) { best.robot = r; r.station = best; }
  return best;
}
function releaseStation(r) { if (r.station) { r.station.robot = null; r.station = null; } }
const aisleX = (r) => r.dock.x + DOCK_DX / 2;
// Walk via the aisle beside the robot's dock column: sideways into the aisle, along it, then sideways to the target.
function pathVia(r, tx, tz, approach = 0) { const ax = aisleX(r); return [{ x: ax, z: r.pz }, { x: ax, z: tz - approach }, { x: tx, z: tz }]; }
function stepWalk(r, dt) {
  let budget = WALK_SPEED * dt;
  while (r.path.length && budget > 0) {
    const tgt = r.path[0]; const dx = tgt.x - r.px, dz = tgt.z - r.pz; const dist = Math.hypot(dx, dz);
    if (dist < 0.015) { r.path.shift(); continue; }
    const step = Math.min(dist, budget); r.px += dx / dist * step; r.pz += dz / dist * step; budget -= step;
    if (dist > 0.05) r.yawT = Math.atan2(dx, dz);
    if (step >= dist - 1e-6) r.path.shift();
  }
  return r.path.length === 0;
}
const BADGES = { error: () => glyphTex('!', '#ffffff', { bg: '#ef4444' }), warn: () => glyphTex('!', '#ffffff', { bg: '#f59e0b' }), off: () => glyphTex('z', '#334155', { outline: '#ffffff', size: 66 }), bolt: () => glyphTex('⚡', '#ffe14d', { outline: '#a16207' }) };
function setBadge(r, kind) {
  if (r.badgeKind === kind) return; r.badgeKind = kind;
  if (!kind) { r.badge.visible = false; return; }
  r.badge.material.map = BADGES[kind](); r.badge.material.needsUpdate = true; r.badge.visible = true;
}

// ---------- per-frame update ----------
const selRing = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.72, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false })); selRing.rotation.x = -Math.PI / 2; selRing.visible = false; fxGroup.add(selRing);
const fxApi = { spawn: (kind, pos, n) => spawn(kind, pos, n), sfx: (k) => { if (k === 'clank' && Math.random() < 0.15) sfx('clank'); else if (k !== 'clank') sfx(k); } };
function updateRobots(dt, t) {
  const now = Date.now();
  const dimOthers = state.problemsOnly || state.search;
  const matches = state.search ? matchSet() : null;
  const far = state.cam.dist > 60;
  for (const p of state.plots) { p.active = 0; p.inside = 0; }
  for (const r of state.robots) {
    const z = r.z, rig = r.rig, h = z.health, p = r.plot;
    const working = h !== 'off' && h !== 'error' && (isActive(z, t, r.seed) || now < r.burstUntil);
    const desired = h === 'off' ? 'inside' : h === 'error' ? 'broken' : working ? 'working' : 'docked';
    // ---- state machine ----
    const st = r.state;
    if (st === 'docked') {
      if (desired === 'inside') { r.dock.robot = null; r.path = pathVia(r, p.house.doorX, p.house.doorZ); r.state = 'in'; setEyes(rig, false); }
      else if (desired !== 'docked') { r.dock.robot = null; setEyes(rig, false); const stn = takeStation(p, r); if (stn) { r.path = pathVia(r, stn.x, stn.z, 0.9); r.state = 'out'; } else r.state = desired; }
    } else if (st === 'out') {
      if (desired === 'docked' || desired === 'inside') { releaseStation(r); r.path = pathVia(r, r.dock.x, r.dock.z); r.state = 'home'; }
      else if (stepWalk(r, dt)) r.state = desired;
    } else if (st === 'working' || st === 'broken') {
      if (desired === 'docked' || desired === 'inside') { releaseStation(r); r.path = pathVia(r, r.dock.x, r.dock.z); r.state = 'home'; }
      else r.state = desired;
    } else if (st === 'home') {
      if (desired === 'working' || desired === 'broken') { const stn = takeStation(p, r); if (stn) { r.path = pathVia(r, stn.x, stn.z, 0.9); r.state = 'out'; } else r.state = desired; }
      else if (stepWalk(r, dt)) { if (desired === 'inside') { r.path = pathVia(r, p.house.doorX, p.house.doorZ); r.state = 'in'; } else { r.state = 'docked'; r.dock.robot = r; setEyes(rig, true); } }
    } else if (st === 'in') {
      if (desired !== 'inside') { r.path = pathVia(r, r.dock.x, r.dock.z); r.state = 'home'; }
      else if (stepWalk(r, dt)) r.state = 'inside';
    } else if (st === 'inside') {
      if (desired !== 'inside') { r.px = p.house.doorX; r.pz = p.house.doorZ; r.path = pathVia(r, r.dock.x, r.dock.z); r.state = 'home'; }
    }
    const s2 = r.state;
    if (s2 === 'working' || s2 === 'broken' || s2 === 'out') p.active++;
    if (s2 === 'inside' || s2 === 'in') p.inside++;
    // ---- visibility ----
    const isMatch = matches ? matches.has(z.id) : true;
    let visible = s2 !== 'inside' || r === state.selected || (matches && isMatch);
    if (dimOthers) { const isProblem = h === 'error' || h === 'warn'; if ((state.problemsOnly && !isProblem) || (matches && !isMatch)) visible = false; }
    rig.root.visible = visible; rig.visible = visible; if (!visible) continue;
    rig.propsVisible = !far;
    // ---- pose ----
    const walking = s2 === 'out' || s2 === 'home' || s2 === 'in';
    const mode = s2 === 'inside' ? 'off' : walking ? 'walk' : s2 === 'broken' ? 'broken' : s2 === 'working' ? 'work' : 'dock';
    const speed = (0.9 + Math.min(1.2, (z.stats.runs_24h || 0) / 40)) * (h === 'idle' ? 0.8 : 1);
    if (walking) { r.walk += dt * 9; rig.walkPhase = r.walk; } else r.yawT = 0;
    updateRig(rig, dt, t, mode, speed, fxApi, state.reduced);
    let dy = Math.atan2(Math.sin(r.yawT - r.yaw), Math.cos(r.yawT - r.yaw)); r.yaw += dy * (1 - Math.exp(-dt * 9));
    rig.root.position.set(r.px + (h === 'error' ? Math.sin(t * 40 + r.seed * 10) * 0.02 : 0), PLAT_H + (walking ? Math.abs(Math.sin(r.walk)) * 0.045 : 0), r.pz);
    rig.root.rotation.set(0, r.yaw, 0); rig.root.scale.setScalar(r === state.hover ? 1.06 : 1);
    setLegs(rig, r.walk, walking ? 1 : 0);
    if (h === 'error' && !state.reduced) { r.smokeT += dt; if (r.smokeT > 0.45) { r.smokeT = 0; rig.headG.getWorldPosition(_v2); _v2.y += 0.5; spawn('smoke', _v2, 1); } }
    const kind = h === 'error' ? 'error' : h === 'warn' ? 'warn' : h === 'off' ? 'off' : (hasBolt(z) && s2 === 'working' ? 'bolt' : null);
    setBadge(r, kind);
    if (kind === 'error') r.badge.position.y = 2.05 + Math.abs(Math.sin(t * 5)) * 0.15; else if (kind === 'off') r.badge.position.y = 2.0 + Math.sin(t * 1.5 + r.seed) * 0.06; else r.badge.position.y = 2.05;
  }
  // ---- district furniture: dock rings, windows, chimney smoke, beacons ----
  for (const p of state.plots) {
    const pal = palette(p.color);
    for (const dk of p.docks) { const lit = !!dk.robot; if (dk.lit !== lit) { dk.lit = lit; setDockLit(dk.ring, pal, lit); } }
    const lit = p.active > 0; if (p.lit !== lit) { p.lit = lit; setHouseLit(p.houseObj, lit); }
    const beacons = p.houseObj.named.beacon; if (beacons) { const on = lit && Math.sin(t * 4) > 0; if (p.beaconOn !== on) { p.beaconOn = on; for (const b of beacons) b.userData.setColor(on ? '#ff4d4d' : '#5b2a2a'); } }
    const lanterns = p.houseObj.named.lantern; if (lanterns && p.lanternLit !== lit) { p.lanternLit = lit; for (const l of lanterns) l.userData.setColor(lit ? '#ffe6a8' : '#b89a62'); }
    const chimney = p.houseObj.named.chimney; if (chimney && lit && !state.reduced) { p.smokeT += dt; if (p.smokeT > 0.55) { p.smokeT = 0; chimney[0].localToWorld(_v2.set(0, 0.6, 0)); spawn('smoke', _v2, 1); } }
    const star = p.houseObj.named.star; if (star) for (const m of star) m.rotation.y += dt * (lit ? 1.5 : 0.3);
  }
  if (state.selected && state.selected.rig.root.visible) { const r = state.selected; selRing.visible = true; selRing.position.set(r.rig.root.position.x, PLAT_H + 0.02, r.rig.root.position.z); const k = 1 + Math.sin(t * 4) * 0.07; selRing.scale.set(k, k, 1); } else selRing.visible = false;
}

// ---------- labels (HTML overlay) ----------
const labelEls = { plots: new Map(), robots: new Map() };
function rebuildLabels() {
  labelsEl.innerHTML = ''; labelEls.plots.clear(); labelEls.robots.clear();
  for (const p of state.plots) {
    const el = document.createElement('div'); el.className = 'dlabel';
    el.addEventListener('click', () => { openDistrict(p); });
    labelsEl.appendChild(el); labelEls.plots.set(p.folder.id, el);
  }
  refreshPlotLabels();
  for (const r of state.robots) { const el = document.createElement('div'); el.className = 'rlabel'; el.textContent = r.z.title.length > 22 ? r.z.title.slice(0, 21) + '…' : r.z.title; el.hidden = true; labelsEl.appendChild(el); labelEls.robots.set(r.z.id, el); }
}
function refreshPlotLabels() {
  for (const p of state.plots) {
    const el = labelEls.plots.get(p.folder.id); if (!el) continue;
    const failing = p.zaps.filter((z) => z.health === 'error').length, off = p.zaps.filter((z) => !z.on).length;
    const d = DESIGNS[p.design];
    el.innerHTML = `<div class="dl-row"><span class="dl-name" style="background:${p.color}">${esc(p.folder.name)}<b>${p.zaps.length}</b></span>${failing ? `<span class="dl-pill hot">${failing} failing</span>` : ''}${off ? `<span class="dl-pill off">${off} inside</span>` : ''}</div><span class="dl-sub">${esc(d ? d.label + 's' : '')}</span>`;
  }
}
function updateLabels() {
  const pxPerUnit = view.h / state.cam.dist;
  const matches = state.search ? matchSet() : null;
  const lscale = clamp(18 / state.cam.dist, 0.6, 1), compact = state.cam.dist > 30;
  labelsEl.classList.toggle('compact', compact);
  for (const p of state.plots) {
    const el = labelEls.plots.get(p.folder.id); if (!el) continue;
    const s = project(p.house.x, PLAT_H + (p.houseObj ? p.houseObj.height + 1.0 : 3.9), p.house.z);
    const on = !s.behind && s.x > -200 && s.x < view.w + 200 && s.y > -100 && s.y < view.h + 100;
    el.style.display = on ? '' : 'none'; if (on) el.style.transform = `translate3d(${Math.round(s.x)}px, ${Math.round(s.y)}px, 0) translate(-50%, -100%) scale(${lscale.toFixed(3)})`;

  }
  for (const r of state.robots) {
    const el = labelEls.robots.get(r.z.id); if (!el) continue;
    const strong = r === state.selected || r === state.hover || (matches && matches.has(r.z.id));
    const p = r.rig.root.position;
    const show = r.rig.root.visible && (strong || pxPerUnit * CELL > 210);
    if (!show) { el.hidden = true; continue; }
    const s = project(p.x, p.y + 2.35, p.z);
    if (s.behind || s.x < -100 || s.x > view.w + 100 || s.y < -50 || s.y > view.h + 50) { el.hidden = true; continue; }
    el.hidden = false; el.classList.toggle('strong', !!strong); el.style.borderColor = HEALTH[r.z.health].color;
    el.style.transform = `translate3d(${Math.round(s.x)}px, ${Math.round(s.y - (strong ? 0 : ((r.col + r.row) % 2) * 16))}px, 0)`;
  }
}

// ---------- snapshot handling ----------
async function loadSnapshot() {
  try {
    const res = await fetch(`${DATA_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status} loading ${DATA_URL}`);
    const snap = await res.json();
    if (!snap || !Array.isArray(snap.zaps)) throw new Error('snapshot.json has no zaps array');
    applySnapshot(snap);
    state.fetchError = null;
    if (state.firstLoad) {
      state.firstLoad = false;
      // Compile every shader off the main thread (KHR_parallel_shader_compile) before revealing the village, so the first frame does not stall.
      $('#loading-text').textContent = 'Polishing the robots…';
      try { await renderer.compileAsync(scene, camera); } catch (_) {}
      loading.classList.add('hide'); setTimeout(() => { loading.hidden = true; $('#help').hidden = false; }, 600);
    }
  } catch (err) { state.fetchError = err; if (state.firstLoad) showLoadError(err); }
  updateHud();
}
function showLoadError(err) { $('#loading-text').innerHTML = `<div class="err"><b>No village data yet.</b><br>${esc(err.message)}<br><br>Put a <code>data/snapshot.json</code> next to <code>index.html</code> (see README.md) and serve the folder over HTTP, then reload.</div>`; $('.spinner').style.display = 'none'; }
function applySnapshot(snap) {
  const prev = state.snap; state.snap = snap;
  const sig = snap.folders.map((f) => f.id).join('|') + '#' + snap.zaps.map((z) => z.id).join(',');
  if (sig !== state.layoutSig) { state.layoutSig = sig; layout(snap); state.maxZoom = fitZoom(); if (!prev && !restoreCam()) fitAll(false); }
  else { for (const z of snap.zaps) { const r = state.byId.get(z.id); if (r) { r.z = z; applyHealth(r.rig, z.health); } } for (const p of state.plots) p.zaps = p.zaps.map((z) => state.byId.get(z.id).z); refreshPlotLabels(); }
  if (prev) diffAndReact(prev, snap);
  if (state.selected) { const r = state.byId.get(state.selected.z.id); if (r) { state.selected = r; renderPanel(r); } else closePanel(); }
  else if (state.district) { const p = state.plots.find((x) => x.folder.id === state.district.folder.id); if (p) { state.district = p; renderDistrictPanel(p); } else closePanel(); }
  if (!legend.hidden) renderLegend();
}
function diffAndReact(prev, next) {
  const prevById = new Map(prev.zaps.map((z) => [z.id, z]));
  for (const z of next.zaps) {
    const p = prevById.get(z.id), r = state.byId.get(z.id); if (!p || !r) continue;
    const head = () => { r.rig.headG.getWorldPosition(_v2); _v2.y += 0.4; return _v2; };
    const ranAgain = z.stats.last_run_at && z.stats.last_run_at !== p.stats.last_run_at;
    if (z.health === 'error' && p.health !== 'error') { spawn('smoke', head(), 14); toast(`🔥 ${z.title} just failed`, 'error', r); sfx('error'); }
    else if (p.health === 'error' && (z.health === 'ok' || z.health === 'warn')) { spawn('confetti', head(), 30); toast(`✅ ${z.title} recovered`, 'ok', r); sfx('recover'); }
    else if (ranAgain) { r.burstUntil = Date.now() + 25000; spawn('bolt', head(), 1); spawn('spark', head(), 6); }
  }
}

// ---------- input ----------
const pointers = new Map();
let drag = null, pinch = null, suppressClick = false, hoverDirty = false, lastPointer = { x: 0, y: 0 };
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); state.camTween = null; state.fling.vx = state.fling.vz = 0;
  if (pointers.size === 1) {
    drag = { sx: e.clientX, sy: e.clientY, moved: false, rotate: false, g0: screenToGround(e.clientX, e.clientY, new THREE.Vector3()), tx0: state.goal.tx, tz0: state.goal.tz, hist: [] };
  } else if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), dist: state.goal.dist }; drag = null; }
});
canvas.addEventListener('pointermove', (e) => {
  lastPointer = { x: e.clientX, y: e.clientY };
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size === 2) { const [a, b] = [...pointers.values()]; state.goal.dist = pinch.dist * (pinch.d / Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))); return; }
  if (drag) {
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) > 4) { drag.moved = true; canvas.classList.add('dragging'); hideTooltip(); }
    if (!drag.moved) return;
    if (drag.g0) {
      // keep the ground point under the cursor: solve with the camera at the drag-start pose
      const g = screenToGround(e.clientX, e.clientY, _v);
      if (g) { const ntx = state.goal.tx - (g.x - drag.g0.x), ntz = state.goal.tz - (g.z - drag.g0.z); const now = performance.now(); drag.hist.push({ t: now, tx: ntx, tz: ntz }); if (drag.hist.length > 6) drag.hist.shift(); state.goal.tx = ntx; state.goal.tz = ntz; }
    }
    return;
  }
  hoverDirty = true;
});
function endPointer(e) {
  pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null;
  if (drag) {
    const moved = drag.moved, d = drag; drag = null; canvas.classList.remove('dragging');
    if (moved) {
      if (!d.rotate && d.hist.length > 2) { const a = d.hist[0], b = d.hist[d.hist.length - 1], dtms = Math.max(16, b.t - a.t); if (performance.now() - b.t < 80) { state.fling.vx = clamp((b.tx - a.tx) / dtms * 1000, -60, 60); state.fling.vz = clamp((b.tz - a.tz) / dtms * 1000, -60, 60); } }
      saveCam(); suppressClick = true; setTimeout(() => { suppressClick = false; }, 0);
    }
  }
}
canvas.addEventListener('pointerup', endPointer); canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('click', (e) => {
  if (suppressClick) return;
  const r = pick(e.clientX, e.clientY);
  if (r) { select(r); return; }
  const p = pickHouse(e.clientX, e.clientY);
  if (p) { openDistrict(p); return; }
  closePanel();
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const factor = Math.exp((e.ctrlKey ? e.deltaY * 0.01 : e.deltaY * 0.0014));
  const g0 = screenToGround(e.clientX, e.clientY, new THREE.Vector3());
  const before = state.goal.dist; state.goal.dist = clamp(state.goal.dist * factor, 5, state.maxZoom);
  if (g0) { const k = 1 - state.goal.dist / before; state.goal.tx += (g0.x - state.goal.tx) * k; state.goal.tz += (g0.z - state.goal.tz) * k; }
  state.camTween = null; saveCamSoon();
}, { passive: false });
canvas.addEventListener('dblclick', (e) => { const g = screenToGround(e.clientX, e.clientY, new THREE.Vector3()); if (g) tweenCam({ tx: g.x, tz: g.z, dist: state.goal.dist / 1.7 }, 600); });
let saveTimer = null; function saveCamSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(saveCam, 400); }
function pick(sx, sy) {
  ndc.set((sx / view.w) * 2 - 1, -(sy / view.h) * 2 + 1); raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(state.robots.filter((r) => r.rig.root.visible).map((r) => r.rig.hit), false);
  if (hits.length) { const rig = hits[0].object.userData.rig; for (const r of state.robots) if (r.rig === rig) return r; }
  return null;
}
function pickHouse(sx, sy) {
  ndc.set((sx / view.w) * 2 - 1, -(sy / view.h) * 2 + 1); raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(houseHits, false);
  return hits.length ? hits[0].object.userData.plot : null;
}
document.addEventListener('keydown', (e) => {
  if (e.target === searchBox) { if (e.key === 'Escape') { searchBox.value = ''; state.search = ''; searchBox.blur(); } if (e.key === 'Enter') { const m = [...matchSet()]; if (m.length) { const r = state.byId.get(m[0]); if (r) select(r); } } return; }
  if (e.key === '/') { e.preventDefault(); searchBox.focus(); }
  else if (e.key === 'Escape') { if (!panel.hidden) closePanel(); else if (!legend.hidden) toggleLegend(false); }
  else if (e.key === 'f' || e.key === 'F') fitAll(true);
  else if (e.key === 'l' || e.key === 'L') toggleLegend();
  else if (e.key === 'm' || e.key === 'M') toggleSound();
  else if (e.key === 'p' || e.key === 'P') $('#btn-problems').click();
  else if (e.key === '+' || e.key === '=') tweenCam({ dist: state.goal.dist / 1.3 }, 400);
  else if (e.key === '-' || e.key === '_') tweenCam({ dist: state.goal.dist * 1.3 }, 400);
});
searchBox.addEventListener('input', () => { state.search = searchBox.value; });
$('#btn-fit').addEventListener('click', () => fitAll(true));
$('#btn-problems').addEventListener('click', (e) => { state.problemsOnly = !state.problemsOnly; e.currentTarget.setAttribute('aria-pressed', String(state.problemsOnly)); sfx('click'); });
$('#btn-legend').addEventListener('click', () => toggleLegend());
$('#btn-sound').addEventListener('click', () => toggleSound());
function matchSet() { const q = state.search.trim().toLowerCase(); const set = new Set(); if (!q || !state.snap) return set; for (const z of state.snap.zaps) if (z.title.toLowerCase().includes(q) || z.folder_name.toLowerCase().includes(q) || (z.apps || []).some((a) => a.toLowerCase().includes(q)) || String(z.id) === q) set.add(z.id); return set; }

// ---------- tooltip ----------
function showTooltip(r, sx, sy) { const z = r.z, d = DESIGNS[r.plot.design]; tooltip.innerHTML = `${esc(z.title)}<span class="tip-sub">${esc(z.folder_name)} · ${esc(HEALTH[z.health].label)} · last run ${relTime(z.stats.last_run_at)}${d ? ` · ${esc(d.label)}` : ''}</span>`; tooltip.hidden = false; tooltip.style.left = sx + 'px'; tooltip.style.top = sy + 'px'; }
function showHouseTooltip(p, sx, sy) { const d = DESIGNS[p.design]; tooltip.innerHTML = `${esc(p.folder.name)} workshop<span class="tip-sub">${p.zaps.length} ${esc(d ? d.label + 's' : 'robots')} · ${p.active} working · ${p.inside} inside · click for the roster</span>`; tooltip.hidden = false; tooltip.style.left = sx + 'px'; tooltip.style.top = sy + 'px'; }
function hideTooltip() { tooltip.hidden = true; }

// ---------- selection + panel ----------
let avatar = null;
function select(r) {
  state.selected = r; state.district = null; hideTooltip();
  try { renderPanel(r); } catch (err) { console.error('[zap-village] panel error', err); window.__zvErr = String(err && err.stack || err); panel.innerHTML = `<div class="panel-body"><div class="alert error"><b>Could not render this card</b>${esc(err.message)}</div></div>`; }
  panel.hidden = false; focusRobot(r); sfx('open'); r.rig.headG.getWorldPosition(_v2); spawn('sparkle', _v2, 4);
}
function openDistrict(p) {
  state.district = p; state.selected = null; hideTooltip(); if (avatar) avatar.active = false;
  try { renderDistrictPanel(p); } catch (err) { console.error('[zap-village] district panel error', err); window.__zvErr = String(err && err.stack || err); }
  panel.hidden = false; focusPlot(p); sfx('open');
}
function closePanel() { if (panel.hidden) return; panel.hidden = true; state.selected = null; state.district = null; if (avatar) avatar.active = false; sfx('close'); }
const STATE_LABEL = { working: 'working', out: 'heading to work', broken: 'failing', docked: 'docked', home: 'walking back', in: 'going inside', inside: 'inside (off)' };
function renderDistrictPanel(p) {
  const d = DESIGNS[p.design], h = HOUSES[p.design] || {};
  const rs = p.zaps.map((z) => state.byId.get(z.id)).filter(Boolean);
  const groups = [
    ['🔥 Failing', rs.filter((r) => r.z.health === 'error')],
    ['⚡ Working now', rs.filter((r) => r.z.health !== 'error' && (r.state === 'working' || r.state === 'out'))],
    ['🔋 Docked', rs.filter((r) => r.z.health !== 'error' && (r.state === 'docked' || r.state === 'home'))],
    ['🏠 Inside (switched off)', rs.filter((r) => r.state === 'inside' || r.state === 'in')],
  ];
  const runs24 = p.zaps.reduce((a, z) => a + (z.stats.runs_24h || 0), 0);
  const row = (r) => { const z = r.z; return `<li class="drow" data-id="${z.id}"><span class="dot" style="background:${HEALTH[z.health].color}"></span><div class="drow-main"><div class="drow-name">${esc(z.title)}</div><div class="drow-meta">${esc(HEALTH[z.health].label)} · last run ${esc(relTime(z.stats.last_run_at))} · ${z.stats.runs_24h || 0} runs/24h${z.health === 'error' && z.stats.last_error_message ? ` · ${esc(z.stats.last_error_message.slice(0, 70))}` : ''}</div></div><span class="drow-state">${esc(STATE_LABEL[r.state] || r.state)}</span></li>`; };
  panel.innerHTML = `
    <div class="panel-head">
      <div class="house-glyph" style="background:${p.color}">${esc(h.glyph || '🏠')}</div>
      <div style="min-width:0;flex:1">
        <h2 class="panel-title">${esc(p.folder.name)}</h2>
        <div class="chips">
          <span class="chip" style="color:${p.color}"><span class="dot"></span>${esc(d ? d.label + 's' : 'robots')}</span>
          <span class="chip">${p.zaps.length} zaps</span>
          ${groups[0][1].length ? `<span class="chip error">${groups[0][1].length} failing</span>` : '<span class="chip ok">no failures</span>'}
        </div>
      </div>
      <button class="panel-close" id="panel-close" aria-label="Close">✕</button>
    </div>
    <div class="panel-body">
      <div class="grid">
        <div class="cell"><b>${p.active}</b><span>working</span></div>
        <div class="cell ${groups[0][1].length ? 'hot' : ''}"><b>${groups[0][1].length}</b><span>failing</span></div>
        <div class="cell"><b>${p.inside}</b><span>inside · off</span></div>
        <div class="cell"><b>${runs24}</b><span>runs · 24h</span></div>
        <div class="cell"><b>${p.zaps.filter((z) => z.on).length}</b><span>switched on</span></div>
        <div class="cell"><b>${p.stations.length}</b><span>workbenches</span></div>
      </div>
      ${groups.map(([title, list]) => `<h4>${esc(title)} · ${list.length}</h4>${list.length ? `<ul class="drows">${list.map(row).join('')}</ul>` : '<div class="empty">Nobody here right now.</div>'}`).join('')}
      <div class="panel-foot">Robots dock at the workshop when idle, walk to a workbench while their Zap runs, and stay out (smoking) when the last run failed. Switched-off Zaps wait inside.</div>
    </div>`;
  $('#panel-close').addEventListener('click', closePanel);
  panel.querySelectorAll('.drow').forEach((el) => el.addEventListener('click', () => { const r = state.byId.get(Number(el.dataset.id)); if (r) { select(r); state.backTo = p; renderBack(); } }));
}
function renderBack() { if (!state.backTo || panel.hidden || !state.selected || panel.querySelector('.backbar')) return; const bar = document.createElement('div'); bar.className = 'backbar'; const b = document.createElement('button'); b.className = 'back'; b.textContent = `← ${state.backTo.folder.name} workshop`; b.addEventListener('click', () => { const p = state.backTo; state.backTo = null; openDistrict(p); }); bar.appendChild(b); panel.prepend(bar); }
function renderPanel(r) {
  const z = r.z, s = z.stats || {}, h = HEALTH[z.health], d = DESIGNS[r.plot.design];
  const lastErrRun = z.runs.find((x) => x.status === 'error');
  const lastErr = s.last_error_message || (lastErrRun || {}).message;
  let alert = '';
  if (z.health === 'error') alert = `<div class="alert error"><b>🔥 Last run failed ${esc(relTime(s.last_run_at))}${lastErrRun && lastErrRun.failed_step ? ` at step ${lastErrRun.failed_step.index + 1} (${esc(lastErrRun.failed_step.app)})` : ''}</b>${esc(lastErr || 'Zapier did not return an error message.')}</div>`;
  else if (z.health === 'warn') alert = `<div class="alert warn"><b>⚠️ ${s.errors_24h} error${s.errors_24h > 1 ? 's' : ''} in the last 24h</b>Latest run is fine. Last error ${esc(relTime(s.last_error_at))}: ${esc(lastErr || '')}</div>`;
  else if (z.health === 'off') alert = `<div class="alert off"><b>💤 This Zap is switched ${z.paused ? 'off (paused)' : 'off'}</b>${z.last_live_at ? `It was last live ${esc(relTime(z.last_live_at))}.` : 'It has never been turned on.'}</div>`;
  const steps = (z.steps || []).map((st, i) => `${i ? '<span class="step-arrow">→</span>' : ''}<span class="step ${i === 0 ? 'trigger' : ''}" title="${esc(st.type)}">${esc(st.app)}</span>`).join('');
  const runs = z.runs && z.runs.length ? z.runs.map((run) => `
    <li class="run ${run.status === 'error' ? 'error' : ''}">
      <span class="dot ${esc(run.status)}"></span>
      <div class="run-main">
        <div class="run-line1"><span class="run-status">${esc(run.status)}</span><span class="run-time" title="${esc(fmtDate(run.start_time))}">${esc(relTime(run.start_time))}</span></div>
        <div class="run-meta">${esc(fmtDate(run.start_time))}${run.duration_ms != null ? ` · ${esc(fmtDur(run.duration_ms))}` : ''}${run.tasks != null ? ` · ${run.tasks} task${run.tasks === 1 ? '' : 's'}` : ''}${run.steps_total ? ` · ${run.steps_ok}/${run.steps_total} steps` : ''}</div>
        ${run.status === 'error' && (run.message || run.failed_step) ? `<div class="run-msg">${run.failed_step ? `Step ${run.failed_step.index + 1} (${esc(run.failed_step.app)}): ` : ''}${esc(run.message || 'failed')}</div>` : ''}
      </div>
      ${run.url ? `<a href="${esc(run.url)}" target="_blank" rel="noopener">Open ↗</a>` : ''}
    </li>`).join('') : `<div class="empty">No runs found in the collected history window.</div>`;
  panel.innerHTML = `
    <div class="panel-head">
      <canvas id="avatar" width="256" height="256"></canvas>
      <div style="min-width:0;flex:1">
        <h2 class="panel-title">${esc(z.title)}</h2>
        <div class="chips">
          <span class="chip" style="color:${r.plot.color}"><span class="dot"></span>${esc(z.folder_name)}</span>
          <span class="chip ${z.on ? 'ok' : 'off'}">${z.on ? 'ON' : 'OFF'}</span>
          <span class="chip ${esc(z.health)}"><span class="dot"></span>${esc(h.label)}</span>
        </div>
      </div>
      <button class="panel-close" id="panel-close" aria-label="Close">✕</button>
    </div>
    <div class="panel-body">
      <div class="actions">
        <a class="btn btn-primary" href="${esc(z.editor_url)}" target="_blank" rel="noopener">⚡ Open Zap in Zapier</a>
        <a class="btn btn-secondary" href="${esc(z.history_url)}" target="_blank" rel="noopener">🕓 Run history</a>
      </div>
      ${alert}
      <div class="grid">
        <div class="cell"><b>${s.runs_24h ?? 0}</b><span>runs · 24h</span></div>
        <div class="cell ${s.errors_24h ? 'hot' : ''}"><b>${s.errors_24h ?? 0}</b><span>errors · 24h</span></div>
        <div class="cell"><b>${s.success_24h ?? 0}</b><span>success · 24h</span></div>
        <div class="cell"><b style="font-size:14px">${esc(relTime(s.last_run_at))}</b><span>last run</span></div>
        <div class="cell"><b>${s.runs_7d ?? 0}</b><span>runs · 7d</span></div>
        <div class="cell"><b>${z.step_count}</b><span>steps</span></div>
      </div>
      <h4>Pipeline</h4>
      <div class="steps">${steps || '<span class="empty">No steps</span>'}</div>
      <h4>Last runs</h4>
      <ul class="runs">${runs}</ul>
      <div class="panel-foot">Zap id ${z.id} · edited ${esc(relTime(z.last_changed))} · a ${esc(d ? d.label : 'worker')} from the <a href="#" id="panel-district">${esc(r.plot.folder.name)} workshop</a> · currently ${esc(STATE_LABEL[r.state] || r.state)}</div>
    </div>`;
  $('#panel-close').addEventListener('click', closePanel);
  $('#panel-district').addEventListener('click', (e) => { e.preventDefault(); openDistrict(r.plot); });
  mountAvatar($('#avatar'), r);
  if (state.backTo) renderBack();
}
function mountAvatar(canvasEl, r) {
  if (!avatar) {
    const rend = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: true, alpha: true }); rend.setPixelRatio(1); rend.toneMapping = THREE.NeutralToneMapping;
    const sc = new THREE.Scene(); sc.environment = scene.environment; sc.environmentIntensity = 0.6;
    sc.add(new THREE.HemisphereLight(0xdff3ff, 0x6f9f52, 0.7)); const l = new THREE.DirectionalLight(0xfff3dc, 1.6); l.position.set(3, 6, 5); sc.add(l);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0.1, 1.5, 4.4); cam.lookAt(0, 0.95, 0);
    avatar = { rend, scene: sc, cam, rig: null, active: false, canvas: canvasEl };
  } else canvasEl.replaceWith(avatar.canvas);
  if (avatar.rig) avatar.scene.remove(avatar.rig.root);
  avatar.rig = buildRig(r.plot.design, palette(r.plot.color), new MeshSink()); applyHealth(avatar.rig, r.z.health); avatar.scene.add(avatar.rig.root);
  avatar.health = r.z.health; avatar.active = true;
}
const avatarCtx = { spawn() {}, sfx() {} };
function renderAvatar(dt, t) {
  if (!avatar || !avatar.active || panel.hidden) return;
  const mode = avatar.health === 'off' ? 'off' : avatar.health === 'error' ? 'broken' : 'work';
  updateRig(avatar.rig, dt, t, mode, 1, avatarCtx, false);
  avatar.rig.root.rotation.y = Math.sin(t * 0.6) * 0.5;
  avatar.rend.render(avatar.scene, avatar.cam);
}

// ---------- legend ----------
function toggleLegend(force) { const show = force != null ? force : legend.hidden; legend.hidden = !show; $('#btn-legend').setAttribute('aria-pressed', String(show)); if (show) renderLegend(); }
function renderLegend() {
  const rows = state.plots.map((p) => { const failing = p.zaps.filter((z) => z.health === 'error').length; const d = DESIGNS[p.design]; return `<div class="lg-row" data-f="${esc(p.folder.id)}"><span class="lg-sw" style="background:${p.color}"></span><div><div class="lg-name">${esc(p.folder.name)}</div><div class="lg-sub">${esc(d ? d.label + 's' : '')} · ${p.zaps.filter((z) => z.on).length}/${p.zaps.length} on</div></div><span class="lg-count ${failing ? 'hot' : ''}">${failing ? `${failing} failing` : p.zaps.length}</span></div>`; }).join('');
  legend.innerHTML = `<h3>Districts (Zapier folders)</h3>${rows}<h3 style="margin-top:14px">Robot health</h3><div class="lg-health">${Object.entries(HEALTH).map(([k, v]) => `<div><i style="background:${v.color}"></i>${esc(v.label)}</div>`).join('')}</div><div class="lg-note">Robots dock at their workshop when idle and walk out to a workbench while their Zap runs (last 15 min). Click a workshop for its roster.</div>`;
  legend.querySelectorAll('.lg-row').forEach((el) => el.addEventListener('click', () => { const p = state.plots.find((x) => x.folder.id === el.dataset.f); if (p) openDistrict(p); }));
}

// ---------- toasts / HUD / sound ----------
function toast(text, kind, robot) { const el = document.createElement('div'); el.className = `toast ${kind || ''}`; el.textContent = text; el.addEventListener('click', () => { if (robot) select(robot); el.remove(); }); toasts.appendChild(el); while (toasts.children.length > 4) toasts.firstChild.remove(); setTimeout(() => { el.classList.add('fade'); setTimeout(() => el.remove(), 450); }, 9000); }
function updateHud() {
  const s = state.snap && state.snap.summary;
  if (s) { $('#stat-zaps').innerHTML = `<b>${s.on}<small style="font-size:11px;color:#9aa6c4">/${s.zaps}</small></b><span>on</span>`; $('#stat-runs').innerHTML = `<b>${s.runs_24h}</b><span>runs · 24h</span>`; const err = $('#stat-errors'); err.innerHTML = `<b>${s.error_now}</b><span>failing</span>`; err.classList.toggle('hot', s.error_now > 0); }
  const fresh = $('#stat-fresh');
  if (state.snap) { /* demo build: static snapshot, no live-age chip */ fresh.className = 'stat fresh-ok'; fresh.innerHTML = '<b>demo</b><span>snapshot</span>'; fresh.title = 'Invented demo snapshot'; }
}
let audio = null;
function sfx(kind) {
  if (!state.sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)(); const now = audio.currentTime;
    const tone = (f, t0, dur, type = 'sine', vol = 0.05) => { const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.setValueAtTime(f, now + t0); g.gain.setValueAtTime(0, now + t0); g.gain.linearRampToValueAtTime(vol, now + t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + t0 + dur); o.connect(g); g.connect(audio.destination); o.start(now + t0); o.stop(now + t0 + dur + 0.05); };
    if (kind === 'open') { tone(660, 0, 0.08); tone(880, 0.07, 0.1); } else if (kind === 'close') tone(440, 0, 0.08); else if (kind === 'click') tone(520, 0, 0.05, 'triangle');
    else if (kind === 'clank') tone(1800, 0, 0.06, 'square', 0.02); else if (kind === 'error') { tone(160, 0, 0.25, 'sawtooth', 0.06); tone(120, 0.2, 0.3, 'sawtooth', 0.06); } else if (kind === 'recover') { tone(523, 0, 0.1); tone(659, 0.1, 0.1); tone(784, 0.2, 0.18); }
  } catch (_) {}
}
function toggleSound() { state.sound = !state.sound; $('#btn-sound').textContent = state.sound ? '🔊' : '🔇'; $('#btn-sound').setAttribute('aria-pressed', String(state.sound)); try { localStorage.setItem('zv.sound', state.sound ? '1' : '0'); } catch (_) {} if (state.sound) sfx('open'); }
try { if (localStorage.getItem('zv.sound') === '1') { state.sound = true; $('#btn-sound').textContent = '🔊'; $('#btn-sound').setAttribute('aria-pressed', 'true'); } } catch (_) {}

// ---------- quality guard: drop shadows if the machine cannot keep up ----------
function setShadows(on) {
  if (QUALITY.shadows === on) return; QUALITY.shadows = on;
  renderer.shadowMap.enabled = on; sun.castShadow = on;
  scene.traverse((o) => { if (o.isMesh && o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) m.needsUpdate = true; } });
  for (const r of state.robots) r.rig.blob.userData.hidden = on;
}
function perfCheck(dt) {
  const p = state.perf; if (p.checked || state.firstLoad) return;
  p.frames++; p.time += dt;
  if (p.time > 5) { p.checked = true; const fps = p.frames / p.time; console.info(`[zap-village] ${fps.toFixed(0)} fps`); if (fps < 30 && QUALITY.shadows) { setShadows(false); console.info('[zap-village] shadows off to keep it smooth'); } }
}

// ---------- main loop ----------
let frameErrors = 0;
function frame(now) {
  try { frameBody(now); frameErrors = 0; }
  catch (err) { frameErrors++; console.error('[zap-village] frame error', err); window.__zvErr = String(err && err.stack || err); if (frameErrors === 3) toast('⚠️ Rendering error, see console', 'error'); }
  requestAnimationFrame(frame);
}
function frameBody(now) {
  const dt = Math.min(0.05, (now - state.last) / 1000); state.last = now; state.t += dt;
  updateCamera(dt, now);
  if (state.snap) {
    updateRobots(dt, state.t);
    updateParticles(dt);
    updateClouds(dt);
    for (let i = 0; i < flags.length; i++) flags[i].rotation.y = Math.sin(state.t * 1.6 + i) * 0.25 - 0.3;
    if (hoverDirty && !drag) { hoverDirty = false; const r = pick(lastPointer.x, lastPointer.y); const hp = r ? null : pickHouse(lastPointer.x, lastPointer.y); if (r !== state.hover) state.hover = r; canvas.classList.toggle('pointing', !!r || !!hp); if (r) showTooltip(r, lastPointer.x, lastPointer.y); else if (hp) showHouseTooltip(hp, lastPointer.x, lastPointer.y); else hideTooltip(); }
    updateLabels();
    perfCheck(dt);
    robotGroup.updateMatrixWorld(true); sink.sync();
  }
  if ((state.hudTick += dt) > 1) { state.hudTick = 0; updateHud(); }
  renderer.render(scene, camera);
  renderAvatar(dt, state.t);
}

// ---------- debug hooks ----------
window.__zv = { state, select, openDistrict, closePanel, fitAll, focusPlot, setShadows, QUALITY, camera, renderer, sink, scene, PALETTE };

// ---------- boot ----------
loadSnapshot();
setInterval(loadSnapshot, POLL_MS);
document.addEventListener('visibilitychange', () => { if (!document.hidden) loadSnapshot(); });
requestAnimationFrame(frame);
