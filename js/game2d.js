/* Zap Village — a live, game-style map of every Zapier automation.
   Vanilla JS + Canvas 2D, zero dependencies. Data comes from data/snapshot.json (format in README.md). */
(() => {
'use strict';

// ---------- constants ----------
const DATA_URL = 'data/snapshot.json';
const POLL_MS = 30_000;
const CELL = 96, PAD = 30, BANNER_H = 50, GAP = 48;
const PALETTE = ['#4f8cff', '#ffb703', '#8e5cff', '#00b4d8', '#ff7f50', '#f72585', '#2ec4b6', '#ffd166', '#b5179e', '#4361ee', '#fb8500', '#06d6a0', '#9d4edd', '#ef476f', '#118ab2', '#c77dff', '#ff9e00', '#3a86ff', '#80ed99', '#e0aaff'];
const MOTIONS = ['bounce', 'hover', 'patrol', 'wobble', 'march', 'pulse', 'jitter', 'orbit'];
const MOTION_LABEL = { bounce: 'bouncing', hover: 'hovering', patrol: 'patrolling', wobble: 'wobbling', march: 'marching', pulse: 'breathing', jitter: 'buzzing', orbit: 'circling' };
const SHAPES = ['boxy', 'round', 'tall', 'tank', 'dome'];
const HEALTH = {
  ok: { color: '#22c55e', label: 'Healthy' },
  warn: { color: '#f59e0b', label: 'Errors today' },
  error: { color: '#ef4444', label: 'Last run failed' },
  idle: { color: '#94a3b8', label: 'Quiet for 7+ days' },
  off: { color: '#64748b', label: 'Switched off' },
};
const ACTIVE_MS = 10 * 60 * 1000;   // "just ran" glow window
const BOLT_MS = 3 * 60 * 1000;      // lightning bolt after a run

// ---------- DOM ----------
const $ = (s) => document.querySelector(s);
const canvas = $('#world');
const ctx = canvas.getContext('2d');
const tooltip = $('#tooltip');
const panel = $('#panel');
const legend = $('#legend');
const toasts = $('#toasts');
const loading = $('#loading');
const searchBox = $('#search');

// ---------- state ----------
const view = { w: 0, h: 0 };
let DPR = 1;
const state = {
  snap: null,
  plots: [],
  robots: [],
  byId: new Map(),
  world: { w: 2600, h: 800 },
  rows: [],
  cam: { x: 0, y: 0, z: 1 },
  camTween: null,
  selected: null,
  hover: null,
  search: '',
  problemsOnly: false,
  sound: false,
  particles: [],
  t: 0,
  lastFrame: performance.now(),
  fetchError: null,
  lastFetchOk: 0,
  reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  layoutSig: '',
  firstLoad: true,
  hudTick: 0,
};

// ---------- tiny utils ----------
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hexToRgb(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgbToHex([r, g, b]) { return '#' + [r, g, b].map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); }
function mix(c1, c2, t) { const a = hexToRgb(c1), b = hexToRgb(c2); return rgbToHex([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]); }
function shade(hex, amt) { return amt < 0 ? mix(hex, '#000000', -amt) : mix(hex, '#ffffff', amt); }
function roundRect(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function relTime(iso, now = Date.now()) {
  if (!iso) return 'never';
  const d = now - Date.parse(iso);
  if (!isFinite(d)) return '–';
  if (d < 0) return 'just now';
  const s = Math.floor(d / 1000);
  if (s < 45) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 48) return `${h}h ago`;
  const days = Math.floor(h / 24);
  if (days < 60) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}
function fmtDate(iso) { if (!iso) return ''; const d = new Date(iso); return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }); }
function fmtDur(ms) { if (ms == null) return ''; if (ms < 1000) return `${ms}ms`; const s = Math.round(ms / 1000); if (s < 90) return `${s}s`; const m = Math.floor(s / 60); if (m < 90) return `${m}m ${s % 60}s`; return `${Math.floor(m / 60)}h ${m % 60}m`; }
const isActive = (z) => z.stats && z.stats.last_run_at && Date.now() - Date.parse(z.stats.last_run_at) < ACTIVE_MS;
const hasBolt = (z) => z.stats && z.stats.last_run_at && Date.now() - Date.parse(z.stats.last_run_at) < BOLT_MS;

// ---------- canvas sizing ----------
function resize() {
  DPR = clamp(window.devicePixelRatio || 1, 1, 2);
  view.w = window.innerWidth; view.h = window.innerHeight;
  canvas.width = Math.round(view.w * DPR); canvas.height = Math.round(view.h * DPR);
  canvas.style.width = view.w + 'px'; canvas.style.height = view.h + 'px';
}
window.addEventListener('resize', resize);
resize();

// ---------- camera ----------
function screenToWorld(sx, sy) { const c = state.cam; return { x: (sx - view.w / 2) / c.z + c.x, y: (sy - view.h / 2) / c.z + c.y }; }
function worldToScreen(wx, wy) { const c = state.cam; return { x: (wx - c.x) * c.z + view.w / 2, y: (wy - c.y) * c.z + view.h / 2 }; }
function clampCam() {
  const c = state.cam, W = state.world.w, H = state.world.h;
  c.z = clamp(c.z, 0.28, 3);
  const halfW = view.w / 2 / c.z, halfH = view.h / 2 / c.z;
  if (W < halfW * 2) c.x = W / 2; else c.x = clamp(c.x, halfW - 120, W - halfW + 120);
  if (H < halfH * 2) c.y = H / 2; else c.y = clamp(c.y, halfH - 120, H - halfH + 120);
}
function fitAll(animate) {
  const z = Math.min(view.w / (state.world.w + 40), view.h / (state.world.h + 120)) * 0.98;
  const target = { x: state.world.w / 2, y: state.world.h / 2 + 20, z: clamp(z, 0.28, 1.4) };
  if (animate) tweenCam(target, 550); else { Object.assign(state.cam, target); clampCam(); }
}
function tweenCam(target, ms) {
  state.camTween = { from: { ...state.cam }, to: target, start: performance.now(), ms };
}
function focusPlot(p) {
  const z = clamp(Math.min(view.w / (p.w + 100), view.h / (p.h + 180)), 0.4, 1.5);
  tweenCam({ x: p.x + p.w / 2, y: p.y + p.h / 2 + 20, z }, 600);
}
function focusRobot(r) {
  const z = Math.max(state.cam.z, 1.1);
  const panelW = window.innerWidth > 760 ? 420 : 0;
  tweenCam({ x: r.x + panelW / 2 / z, y: r.y - 20, z }, 550);
}
function saveCam() { try { localStorage.setItem('zv.cam', JSON.stringify({ ...state.cam, w: state.world.w, h: state.world.h })); } catch (_) {} }
function restoreCam() {
  try {
    const s = JSON.parse(localStorage.getItem('zv.cam') || 'null');
    if (s && s.w === state.world.w && s.h === state.world.h) { state.cam = { x: s.x, y: s.y, z: s.z }; clampCam(); return true; }
  } catch (_) {}
  return false;
}

// ---------- layout ----------
function layout(snap) {
  // Shared folders first (largest to smallest), personal folders last; the world width adapts so the map stays roughly 3:2.
  const folders = snap.folders.slice().sort((a, b) => (a.kind === b.kind ? b.zap_count - a.zap_count || a.name.localeCompare(b.name) : a.kind === 'shared' ? -1 : 1));
  const zapsByFolder = new Map();
  for (const z of snap.zaps) { if (!zapsByFolder.has(z.folder_id)) zapsByFolder.set(z.folder_id, []); zapsByFolder.get(z.folder_id).push(z); }
  const dims = folders.map((f) => { const n = Math.max(1, (zapsByFolder.get(f.id) || []).length); const cols = clamp(Math.ceil(Math.sqrt(n * 1.6)), 2, 9); const rowsN = Math.ceil(n / cols); return { cols, w: cols * CELL + PAD * 2, h: rowsN * CELL + PAD * 2 + BANNER_H }; });
  const area = dims.reduce((a, d) => a + (d.w + GAP) * (d.h + GAP), 0);
  const worldW = clamp(Math.round(Math.sqrt(area * 1.5)), Math.max(1400, Math.max(...dims.map((d) => d.w)) + GAP * 2), 3400);
  const plots = [];
  let x = GAP, y = GAP + 30, rowH = 0;
  const rows = [];
  folders.forEach((f, idx) => {
    const zaps = zapsByFolder.get(f.id) || [];
    const { cols, w, h } = dims[idx];
    if (x + w > worldW + GAP && x > GAP) { rows.push({ y, h: rowH }); x = GAP; y += rowH + GAP; rowH = 0; }
    const plot = { folder: f, x, y, w, h, cols, zaps, color: PALETTE[f.index % PALETTE.length], motion: MOTIONS[f.index % MOTIONS.length], shape: SHAPES[f.index % SHAPES.length], rnd: mulberry32(f.index * 7919 + 13) };
    plots.push(plot);
    x += w + GAP; rowH = Math.max(rowH, h);
  });
  rows.push({ y, h: rowH });
  state.rows = rows;
  state.world = { w: worldW + GAP * 2, h: y + rowH + GAP + 20 };
  const old = state.byId;
  const robots = [];
  const byId = new Map();
  for (const p of plots) {
    p.zaps.forEach((z, i) => {
      const rnd = mulberry32(z.id);
      const c = i % p.cols, r = Math.floor(i / p.cols);
      const hx = p.x + PAD + c * CELL + CELL / 2 + (rnd() - 0.5) * 16;
      const hy = p.y + BANNER_H + PAD + r * CELL + CELL * 0.68 + (rnd() - 0.5) * 10;
      const prev = old.get(z.id);
      const robot = prev ? Object.assign(prev, { z, plot: p, homeX: hx, homeY: hy, col: c }) : { z, plot: p, x: hx, y: hy, homeX: hx, homeY: hy, col: c, phase: rnd() * Math.PI * 2, speed: 0.8 + rnd() * 0.5, dir: rnd() < 0.5 ? -1 : 1, seed: rnd(), smokeT: 0, drawX: hx, drawY: hy };
      if (prev) { robot.x = clamp(robot.x, hx - 24, hx + 24); robot.y = hy; }
      robots.push(robot); byId.set(z.id, robot);
    });
  }
  state.plots = plots; state.robots = robots; state.byId = byId;
  buildBackground();
}

// ---------- snapshot handling ----------
async function loadSnapshot() {
  try {
    const res = await fetch(`${DATA_URL}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status} loading ${DATA_URL}`);
    const snap = await res.json();
    if (!snap || !Array.isArray(snap.zaps)) throw new Error('snapshot.json has no zaps array');
    applySnapshot(snap);
    state.fetchError = null; state.lastFetchOk = Date.now();
    if (state.firstLoad) { state.firstLoad = false; loading.classList.add('hide'); setTimeout(() => { loading.hidden = true; $('#help').hidden = false; }, 600); }
  } catch (err) {
    state.fetchError = err;
    if (state.firstLoad) showLoadError(err);
  }
  updateHud();
}
function showLoadError(err) {
  $('#loading-text').innerHTML = `<div class="err"><b>No village data yet.</b><br>${esc(err.message)}<br><br>Put a <code>data/snapshot.json</code> next to <code>index.html</code> (see README.md) and serve the folder over HTTP, then reload.</div>`;
  $('.spinner').style.display = 'none';
}
function applySnapshot(snap) {
  const prev = state.snap;
  state.snap = snap;
  const sig = snap.folders.map((f) => f.id).join('|') + '#' + snap.zaps.map((z) => z.id).join(',');
  const relayout = sig !== state.layoutSig;
  if (relayout) {
    state.layoutSig = sig;
    layout(snap);
    if (!prev) { if (!restoreCam()) fitAll(false); }
  } else {
    for (const z of snap.zaps) { const r = state.byId.get(z.id); if (r) r.z = z; }
  }
  if (prev) diffAndReact(prev, snap);
  if (state.selected) { const r = state.byId.get(state.selected.z.id); if (r) { state.selected = r; renderPanel(r); } else closePanel(); }
  if (!legend.hidden) renderLegend();
}
function diffAndReact(prev, next) {
  const prevById = new Map(prev.zaps.map((z) => [z.id, z]));
  let newErrors = 0;
  for (const z of next.zaps) {
    const p = prevById.get(z.id);
    const r = state.byId.get(z.id);
    if (!p || !r) continue;
    const ranAgain = z.stats.last_run_at && z.stats.last_run_at !== p.stats.last_run_at;
    if (z.health === 'error' && p.health !== 'error') { newErrors++; burst(r, 'smoke', 18); toast(`🔥 ${z.title} just failed`, 'error', r); sfx('error'); }
    else if (p.health === 'error' && (z.health === 'ok' || z.health === 'warn')) { burst(r, 'confetti', 26); toast(`✅ ${z.title} recovered`, 'ok', r); sfx('recover'); }
    else if (ranAgain) { burst(r, 'spark', 10); }
  }
}

// ---------- background ----------
let bgPattern = null;
function buildBackground() {
  const tile = document.createElement('canvas'); tile.width = tile.height = 160;
  const c = tile.getContext('2d');
  c.fillStyle = '#7cc45a'; c.fillRect(0, 0, 160, 160);
  const rnd = mulberry32(42);
  for (let i = 0; i < 70; i++) { c.fillStyle = rnd() < 0.5 ? 'rgba(60,140,50,.35)' : 'rgba(180,230,140,.35)'; const x = rnd() * 160, y = rnd() * 160; c.beginPath(); c.ellipse(x, y, 1.5 + rnd() * 2.5, 1 + rnd() * 1.5, rnd() * 3, 0, Math.PI * 2); c.fill(); }
  for (let i = 0; i < 14; i++) { c.strokeStyle = 'rgba(40,110,40,.28)'; c.lineWidth = 1.2; const x = rnd() * 160, y = rnd() * 160; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2, y - 5); c.moveTo(x + 3, y); c.lineTo(x + 5, y - 6); c.stroke(); }
  bgPattern = ctx.createPattern(tile, 'repeat');
}

// ---------- drawing ----------
function frame(now) {
  const dt = Math.min(0.05, (now - state.lastFrame) / 1000);
  state.lastFrame = now; state.t += dt;
  if (state.camTween) {
    const tw = state.camTween, k = clamp((now - tw.start) / tw.ms, 0, 1), e = easeOut(k);
    state.cam.x = lerp(tw.from.x, tw.to.x, e); state.cam.y = lerp(tw.from.y, tw.to.y, e); state.cam.z = lerp(tw.from.z, tw.to.z, e);
    if (k >= 1) { state.camTween = null; saveCam(); }
    clampCam();
  }
  if ((state.hudTick += dt) > 1) { state.hudTick = 0; updateHud(); }
  draw();
  requestAnimationFrame(frame);
}

function draw() {
  const c = ctx, cam = state.cam;
  c.setTransform(DPR, 0, 0, DPR, 0, 0);
  c.fillStyle = '#5da44a'; c.fillRect(0, 0, view.w, view.h);
  c.setTransform(DPR * cam.z, 0, 0, DPR * cam.z, DPR * (view.w / 2 - cam.x * cam.z), DPR * (view.h / 2 - cam.y * cam.z));
  const tl = screenToWorld(0, 0), br = screenToWorld(view.w, view.h);
  const visible = (x, y, w, h) => x + w > tl.x && x < br.x && y + h > tl.y && y < br.y;

  // world ground
  if (bgPattern) { c.fillStyle = bgPattern; c.fillRect(0, 0, state.world.w, state.world.h); }
  c.strokeStyle = 'rgba(30,80,30,.35)'; c.lineWidth = 6; c.strokeRect(0, 0, state.world.w, state.world.h);
  // dirt paths between rows
  c.fillStyle = '#d9c28e';
  for (let i = 0; i < state.rows.length - 1; i++) { const r = state.rows[i]; const py = r.y + r.h + GAP / 2 - 12; roundRect(c, GAP - 10, py, state.world.w - GAP * 2 + 20, 24, 12); c.fill(); }

  if (!state.snap) return;
  const t = state.t;
  const dimOthers = state.problemsOnly || state.search;
  const matches = state.search ? matchSet() : null;

  // plots
  for (const p of state.plots) { if (visible(p.x - 20, p.y - 40, p.w + 40, p.h + 60)) drawPlot(c, p, t); }

  // robots (depth-sorted by y)
  const robots = state.robots.slice().sort((a, b) => a.homeY - b.homeY);
  for (const r of robots) {
    if (!visible(r.homeX - 60, r.homeY - 110, 120, 140)) { updateMotion(r, t); continue; }
    const z = r.z;
    let alpha = 1;
    if (dimOthers) {
      const isProblem = z.health === 'error' || z.health === 'warn';
      const isMatch = matches ? matches.has(z.id) : true;
      if ((state.problemsOnly && !isProblem) || (matches && !isMatch)) alpha = 0.18;
    }
    c.globalAlpha = alpha;
    drawRobot(c, r, t, false);
    c.globalAlpha = 1;
    if (r === state.selected) drawSelection(c, r, t);
  }
  // labels: every robot when zoomed in (staggered so neighbours do not overlap), otherwise only the ones that matter
  const showLabels = cam.z >= 1.15;
  for (const r of robots) {
    if (!visible(r.homeX - 60, r.homeY - 110, 120, 140)) continue;
    const isMatch = matches ? matches.has(r.z.id) : false;
    const strong = isMatch || r === state.selected || r === state.hover;
    if (showLabels || strong) drawLabel(c, r, strong, showLabels && !strong ? (r.col % 2) * 16 : 0);
  }
  drawParticles(c, dt());
}
let _lastPT = performance.now();
function dt() { const n = performance.now(); const d = Math.min(0.05, (n - _lastPT) / 1000); _lastPT = n; return d; }

function drawPlot(c, p, t) {
  const f = p.folder;
  const base = mix(p.color, '#ecf7df', 0.82);
  c.fillStyle = 'rgba(0,0,0,.14)'; roundRect(c, p.x + 5, p.y + 9, p.w, p.h, 22); c.fill();
  c.fillStyle = base; roundRect(c, p.x, p.y, p.w, p.h, 22); c.fill();
  c.lineWidth = 4; c.strokeStyle = p.color; c.stroke();
  // inner tile grid
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1;
  const gx0 = p.x + PAD, gy0 = p.y + BANNER_H + PAD;
  const rowsN = Math.ceil(Math.max(1, p.zaps.length) / p.cols);
  for (let i = 1; i < p.cols; i++) { c.beginPath(); c.moveTo(gx0 + i * CELL, gy0 - 8); c.lineTo(gx0 + i * CELL, gy0 + rowsN * CELL + 8); c.stroke(); }
  for (let i = 1; i < rowsN; i++) { c.beginPath(); c.moveTo(gx0 - 8, gy0 + i * CELL); c.lineTo(gx0 + p.cols * CELL + 8, gy0 + i * CELL); c.stroke(); }
  // bushes along the bottom edge (deterministic)
  const rnd = mulberry32(f.index * 31 + 7);
  const nB = 2 + Math.floor(rnd() * 4);
  for (let i = 0; i < nB; i++) {
    const bx = p.x + 18 + rnd() * (p.w - 36), by = p.y + p.h - 6 + rnd() * 6, s = 7 + rnd() * 6;
    c.fillStyle = '#4fa63c'; c.beginPath(); c.arc(bx, by, s, 0, Math.PI * 2); c.arc(bx + s * 0.9, by + 2, s * 0.8, 0, Math.PI * 2); c.arc(bx - s * 0.9, by + 2, s * 0.75, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#6bc456'; c.beginPath(); c.arc(bx - 2, by - 3, s * 0.5, 0, Math.PI * 2); c.fill();
  }
  // banner
  c.font = '800 16px ' + FONT;
  const name = f.name;
  const tw = c.measureText(name).width;
  const countTxt = `${f.zap_count}`;
  c.font = '700 12px ' + FONT;
  const cw = c.measureText(countTxt).width + 16;
  const bw = tw + cw + 34, bh = 34, bx = p.x + 16, by = p.y - 12;
  c.fillStyle = 'rgba(0,0,0,.18)'; roundRect(c, bx + 2, by + 4, bw, bh, 12); c.fill();
  c.fillStyle = p.color; roundRect(c, bx, by, bw, bh, 12); c.fill();
  c.fillStyle = shade(p.color, -0.3); roundRect(c, bx, by + bh - 6, bw, 6, 3); c.fill();
  c.fillStyle = '#fff'; c.font = '800 16px ' + FONT; c.textBaseline = 'middle'; c.textAlign = 'left';
  c.fillText(name, bx + 12, by + bh / 2 - 1);
  c.fillStyle = 'rgba(255,255,255,.28)'; roundRect(c, bx + 18 + tw, by + 8, cw, bh - 16, 9); c.fill();
  c.fillStyle = '#fff'; c.font = '700 12px ' + FONT; c.textAlign = 'center';
  c.fillText(countTxt, bx + 18 + tw + cw / 2, by + bh / 2);
  // status pills: failing count / off count
  const failing = p.zaps.filter((z) => z.health === 'error').length;
  const off = p.zaps.filter((z) => !z.on).length;
  let px = bx + bw + 10;
  if (failing) { const pulse = 1 + Math.sin(t * 6) * 0.06; drawPill(c, px, by + bh / 2, `${failing} failing`, '#ef4444', pulse); px += 92; }
  if (off && p.zaps.length > 1) drawPill(c, px, by + bh / 2, `${off} off`, '#64748b', 1);
  c.textAlign = 'left';
  // motion label (small, bottom-right)
  c.fillStyle = 'rgba(0,0,0,.35)'; c.font = '600 11px ' + FONT; c.textAlign = 'right';
  c.fillText(MOTION_LABEL[p.motion], p.x + p.w - 12, p.y + p.h - 12);
  c.textAlign = 'left';
}
function drawPill(c, x, cy, text, color, scale) {
  c.save(); c.translate(x, cy); c.scale(scale, scale);
  c.font = '800 12px ' + FONT; const w = c.measureText(text).width + 18;
  c.fillStyle = color; roundRect(c, 0, -12, w, 24, 12); c.fill();
  c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(text, 9, 0);
  c.restore();
}
const FONT = '"Fredoka","Nunito","Segoe UI",system-ui,sans-serif';

function updateMotion(r, t) {
  const p = r.plot, z = r.z, h = z.health;
  const amp = state.reduced ? 0.35 : 1;
  const speed = r.speed * (h === 'idle' ? 0.45 : 1) * (isActive(z) ? 1.5 : 1);
  const ph = t * speed + r.phase;
  let dx = 0, dy = 0, rot = 0, sc = 1, arm = 0;
  if (h !== 'off') {
    switch (p.motion) {
      case 'bounce': dy = -Math.abs(Math.sin(ph * 2.2)) * 11 * amp; arm = Math.sin(ph * 2.2) * 0.3; break;
      case 'hover': dy = -10 - Math.sin(ph * 1.6) * 6 * amp; arm = Math.sin(ph * 1.6) * 0.15; break;
      case 'patrol': r.x += r.dir * 22 * amp * (isActive(z) ? 1.6 : 1) * (1 / 60); if (Math.abs(r.x - r.homeX) > 26) { r.dir *= -1; r.x = r.homeX + 26 * Math.sign(r.x - r.homeX); } dy = -Math.abs(Math.sin(ph * 5)) * 3; arm = Math.sin(ph * 5) * 0.5; break;
      case 'wobble': rot = Math.sin(ph * 2) * 0.13 * amp; break;
      case 'march': dy = -Math.abs(Math.sin(ph * 3.4)) * 6 * amp; rot = Math.sin(ph * 3.4) * 0.06; arm = Math.sin(ph * 3.4) * 0.7; break;
      case 'pulse': sc = 1 + Math.sin(ph * 2.4) * 0.06 * amp; break;
      case 'jitter': dx = (Math.sin(ph * 14) * 1.6 + Math.sin(ph * 6.3) * 1.1) * amp; dy = Math.sin(ph * 17) * 0.8 * amp; break;
      case 'orbit': dx = Math.cos(ph) * 9 * amp; dy = Math.sin(ph) * 4 * amp - 2; break;
    }
    if (h === 'error') { dx += Math.sin(t * 42 + r.phase) * 1.6; }
  }
  r.mo = { dx, dy, rot, sc, arm };
  r.drawX = r.x + dx; r.drawY = r.y + dy;
  // smoke for failing robots
  if (h === 'error' && !state.reduced) { r.smokeT += 1 / 60; if (r.smokeT > 0.42) { r.smokeT = 0; spawn(r.drawX + (Math.random() - 0.5) * 8, r.drawY - 64, 'smoke'); } }
}

function drawRobot(c, r, t, mini) {
  updateMotion(r, t);
  const z = r.z, p = r.plot, h = z.health, mo = r.mo;
  const base = p.color;
  const body = h === 'off' ? '#8b93a3' : h === 'idle' ? mix(base, '#a3adb8', 0.5) : base;
  const dark = shade(body, -0.28), light = shade(body, 0.22);
  const active = isActive(z);
  const x = r.x + mo.dx, y = r.y;
  c.save();
  c.translate(x, y);
  // shadow
  const lift = clamp(-mo.dy / 30, 0, 1);
  c.fillStyle = `rgba(0,0,0,${0.2 - lift * 0.08})`; c.beginPath(); c.ellipse(0, 3, 21 * (1 - lift * 0.25), 7 * (1 - lift * 0.25), 0, 0, Math.PI * 2); c.fill();
  c.translate(0, mo.dy); c.rotate(mo.rot); c.scale(mo.sc, mo.sc);
  // legs
  c.fillStyle = dark; roundRect(c, -14, -13, 9, 15, 3); c.fill(); roundRect(c, 5, -13, 9, 15, 3); c.fill();
  c.fillStyle = shade(dark, -0.2); roundRect(c, -16, -3, 13, 5, 2.5); c.fill(); roundRect(c, 3, -3, 13, 5, 2.5); c.fill();
  // arms
  c.strokeStyle = dark; c.lineWidth = 5; c.lineCap = 'round';
  const s = p.shape;
  const shoulderX = s === 'tank' ? 22 : s === 'tall' ? 14 : 18;
  c.beginPath(); c.moveTo(-shoulderX, -34); c.lineTo(-shoulderX - 8, -20 + mo.arm * 10); c.stroke();
  c.beginPath(); c.moveTo(shoulderX, -34); c.lineTo(shoulderX + 8, -20 - mo.arm * 10); c.stroke();
  c.fillStyle = light; c.beginPath(); c.arc(-shoulderX - 8, -20 + mo.arm * 10, 4, 0, Math.PI * 2); c.arc(shoulderX + 8, -20 - mo.arm * 10, 4, 0, Math.PI * 2); c.fill();
  // body
  c.fillStyle = body; c.strokeStyle = dark; c.lineWidth = 2.2;
  switch (s) {
    case 'boxy': roundRect(c, -19, -42, 38, 32, 8); break;
    case 'round': c.beginPath(); c.ellipse(0, -26, 21, 18, 0, 0, Math.PI * 2); break;
    case 'tall': roundRect(c, -15, -48, 30, 38, 13); break;
    case 'tank': roundRect(c, -24, -40, 48, 30, 6); break;
    case 'dome': c.beginPath(); c.moveTo(-20, -10); c.lineTo(-20, -30); c.arc(0, -30, 20, Math.PI, 0); c.lineTo(20, -10); c.closePath(); break;
  }
  c.fill(); c.stroke();
  // body highlight
  c.fillStyle = 'rgba(255,255,255,.22)'; roundRect(c, -12, -38, 8, 6, 3); c.fill();
  // chest screen with health glyph
  c.fillStyle = 'rgba(10,14,26,.8)'; roundRect(c, -10, -33, 20, 13, 4); c.fill();
  const glyphCol = HEALTH[h].color;
  c.fillStyle = glyphCol; c.font = '800 11px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
  const glyph = h === 'error' ? '✕' : h === 'warn' ? '!' : h === 'off' ? '–' : h === 'idle' ? 'z' : '✓';
  c.fillText(glyph, 0, -26.5);
  // head
  c.fillStyle = light; roundRect(c, -15, -66, 30, 24, 9); c.fill(); c.strokeStyle = dark; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#0f172a'; roundRect(c, -12, -62, 24, 13, 6); c.fill();
  // eyes
  const eyeCol = h === 'error' ? '#ff4d4d' : h === 'warn' ? '#ffcc33' : h === 'off' ? '#334155' : h === 'idle' ? '#9fb3c8' : '#7ff3ff';
  const blink = h !== 'off' && (((t * 0.6 + r.seed * 10) % 4.3) < 0.1);
  c.fillStyle = eyeCol; c.strokeStyle = eyeCol; c.lineWidth = 2;
  if (h === 'off' || blink) { c.beginPath(); c.moveTo(-8, -55.5); c.lineTo(-3, -55.5); c.moveTo(3, -55.5); c.lineTo(8, -55.5); c.stroke(); }
  else {
    if (active && !mini) { c.shadowColor = eyeCol; c.shadowBlur = 8; }
    c.beginPath(); c.arc(-5.5, -55.5, 3, 0, Math.PI * 2); c.arc(5.5, -55.5, 3, 0, Math.PI * 2); c.fill();
    c.shadowBlur = 0;
    if (h === 'error') { c.fillStyle = '#fff'; c.beginPath(); c.arc(-6.5, -56.5, 1, 0, Math.PI * 2); c.arc(4.5, -56.5, 1, 0, Math.PI * 2); c.fill(); }
  }
  // antenna
  c.strokeStyle = dark; c.lineWidth = 2.5; c.beginPath(); c.moveTo(0, -66); c.lineTo(0, -76); c.stroke();
  const bulbOn = active && Math.sin(t * 9 + r.phase) > 0;
  c.fillStyle = bulbOn ? '#fff37a' : h === 'off' ? '#475569' : shade(body, 0.35);
  if (bulbOn) { c.shadowColor = '#fff37a'; c.shadowBlur = 12; }
  c.beginPath(); c.arc(0, -78, 3.8, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0;
  c.restore();

  if (mini) return;
  // badges (unrotated, world space)
  const topY = y + mo.dy - 88;
  if (h === 'error') drawBadge(c, x, topY - Math.abs(Math.sin(t * 5)) * 4, '!', '#ef4444');
  else if (h === 'warn') drawBadge(c, x, topY, '!', '#f59e0b');
  else if (h === 'off') drawZzz(c, x + 16, y - 74, t + r.phase);
  else if (hasBolt(z)) drawBolt(c, x + 20, topY + 6, t + r.phase);
}
function drawBadge(c, x, y, txt, col) {
  c.fillStyle = 'rgba(0,0,0,.2)'; c.beginPath(); c.arc(x + 1, y + 2, 11, 0, Math.PI * 2); c.fill();
  c.fillStyle = col; c.beginPath(); c.arc(x, y, 11, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#fff'; c.font = '900 15px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, x, y + 1);
}
function drawZzz(c, x, y, t) {
  c.fillStyle = 'rgba(30,41,59,.75)'; c.textAlign = 'left'; c.textBaseline = 'middle';
  for (let i = 0; i < 3; i++) { const k = (t * 0.6 + i * 0.33) % 1; c.globalAlpha = 1 - k; c.font = `800 ${9 + i * 3}px ${FONT}`; c.fillText('z', x + i * 7 + k * 6, y - k * 22 - i * 6); }
  c.globalAlpha = 1;
}
function drawBolt(c, x, y, t) {
  const a = 0.65 + Math.sin(t * 10) * 0.35;
  c.save(); c.globalAlpha = a; c.translate(x, y); c.scale(0.9, 0.9);
  c.fillStyle = '#ffe14d'; c.strokeStyle = '#b8860b'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(2, -14); c.lineTo(-6, 1); c.lineTo(0, 1); c.lineTo(-3, 13); c.lineTo(7, -3); c.lineTo(1, -3); c.closePath(); c.fill(); c.stroke();
  c.restore();
}
function drawSelection(c, r, t) {
  const pulse = 1 + Math.sin(t * 4) * 0.06;
  c.save(); c.translate(r.drawX, r.y); c.scale(pulse, pulse * 0.42);
  c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.setLineDash([8, 6]); c.lineDashOffset = -t * 30;
  c.beginPath(); c.arc(0, 8, 34, 0, Math.PI * 2); c.stroke();
  c.restore();
}
function drawLabel(c, r, strong, dy = 0) {
  const max = strong ? 34 : 18;
  const name = r.z.title.length > max ? r.z.title.slice(0, max - 1) + '…' : r.z.title;
  c.font = `${strong ? 800 : 600} 11px ${FONT}`;
  const w = c.measureText(name).width + 14;
  const x = r.drawX - w / 2, y = r.y + 12 + dy;
  c.fillStyle = strong ? 'rgba(15,20,32,.95)' : 'rgba(15,20,32,.6)'; roundRect(c, x, y, w, 18, 9); c.fill();
  if (strong) { c.strokeStyle = HEALTH[r.z.health].color; c.lineWidth = 1.5; c.stroke(); }
  c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(name, r.drawX, y + 9.5);
}

// ---------- particles ----------
function spawn(x, y, kind) {
  if (state.particles.length > 500) state.particles.shift();
  const rnd = Math.random;
  if (kind === 'smoke') state.particles.push({ kind, x, y, vx: (rnd() - 0.5) * 10, vy: -22 - rnd() * 14, life: 1.7, age: 0, size: 4 + rnd() * 3 });
  else if (kind === 'spark') { const a = rnd() * Math.PI * 2, sp = 60 + rnd() * 90; state.particles.push({ kind, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, life: 0.7, age: 0, size: 2 + rnd() * 2 }); }
  else if (kind === 'confetti') { const a = rnd() * Math.PI * 2, sp = 80 + rnd() * 120; state.particles.push({ kind, x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, life: 1.4, age: 0, size: 3 + rnd() * 3, col: PALETTE[Math.floor(rnd() * PALETTE.length)], rot: rnd() * 6 }); }
}
function burst(r, kind, n) { for (let i = 0; i < n; i++) spawn(r.drawX + (Math.random() - 0.5) * 20, r.drawY - 50, kind); }
function drawParticles(c, dt) {
  const ps = state.particles;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i]; p.age += dt;
    if (p.age >= p.life) { ps.splice(i, 1); continue; }
    const k = p.age / p.life;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'smoke') { p.vx *= 0.98; c.fillStyle = `rgba(70,70,80,${0.45 * (1 - k)})`; c.beginPath(); c.arc(p.x, p.y, p.size + k * 12, 0, Math.PI * 2); c.fill(); }
    else if (p.kind === 'spark') { p.vy += 160 * dt; c.fillStyle = `rgba(255,225,80,${1 - k})`; c.beginPath(); c.arc(p.x, p.y, p.size * (1 - k * 0.5), 0, Math.PI * 2); c.fill(); }
    else { p.vy += 220 * dt; p.rot += dt * 8; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.globalAlpha = 1 - k; c.fillStyle = p.col; c.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6); c.restore(); }
  }
}

// ---------- hit testing ----------
function robotAt(sx, sy) {
  const w = screenToWorld(sx, sy);
  let best = null;
  for (const r of state.robots) {
    const bx = r.drawX - 26, by = r.drawY - 92, bw = 52, bh = 104;
    if (w.x >= bx && w.x <= bx + bw && w.y >= by && w.y <= by + bh) { if (!best || r.homeY > best.homeY) best = r; }
  }
  return best;
}
function plotBannerAt(sx, sy) {
  const w = screenToWorld(sx, sy);
  for (const p of state.plots) { if (w.x >= p.x && w.x <= p.x + p.w && w.y >= p.y - 14 && w.y <= p.y + BANNER_H) return p; }
  return null;
}
function matchSet() {
  const q = state.search.trim().toLowerCase();
  const set = new Set();
  if (!q) return set;
  for (const z of state.snap.zaps) { if (z.title.toLowerCase().includes(q) || z.folder_name.toLowerCase().includes(q) || (z.apps || []).some((a) => a.toLowerCase().includes(q)) || String(z.id) === q) set.add(z.id); }
  return set;
}

// ---------- input ----------
const pointers = new Map();
let drag = null, pinch = null, suppressClick = false;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pointers.size === 1) { drag = { sx: e.clientX, sy: e.clientY, cx: state.cam.x, cy: state.cam.y, moved: false }; state.camTween = null; }
  else if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: state.cam.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; drag = null; }
});
canvas.addEventListener('pointermove', (e) => {
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && pointers.size === 2) {
    const [a, b] = [...pointers.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y);
    zoomAt(pinch.mx, pinch.my, pinch.z * (d / pinch.d)); return;
  }
  if (drag) {
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) > 4) { drag.moved = true; canvas.classList.add('dragging'); hideTooltip(); }
    if (drag.moved) { state.cam.x = drag.cx - dx / state.cam.z; state.cam.y = drag.cy - dy / state.cam.z; clampCam(); }
    return;
  }
  // hover
  const r = robotAt(e.clientX, e.clientY);
  if (r !== state.hover) { state.hover = r; canvas.classList.toggle('pointing', !!r || !!plotBannerAt(e.clientX, e.clientY)); }
  if (r) showTooltip(r, e.clientX, e.clientY); else { hideTooltip(); canvas.classList.toggle('pointing', !!plotBannerAt(e.clientX, e.clientY)); }
});
function endPointer(e) {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
  if (drag) {
    const moved = drag.moved; drag = null; canvas.classList.remove('dragging');
    if (moved) { saveCam(); suppressClick = true; setTimeout(() => { suppressClick = false; }, 0); }
  }
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', endPointer);
canvas.addEventListener('click', (e) => {
  if (suppressClick) return;
  const r = robotAt(e.clientX, e.clientY);
  if (r) { select(r); return; }
  const p = plotBannerAt(e.clientX, e.clientY);
  if (p) { focusPlot(p); sfx('click'); return; }
  closePanel();
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const factor = e.ctrlKey ? Math.exp(-e.deltaY * 0.01) : Math.exp(-e.deltaY * 0.0016);
  zoomAt(e.clientX, e.clientY, state.cam.z * factor);
  saveCamSoon();
}, { passive: false });
function zoomAt(sx, sy, newZ) {
  const before = screenToWorld(sx, sy);
  state.cam.z = clamp(newZ, 0.28, 3);
  const after = screenToWorld(sx, sy);
  state.cam.x += before.x - after.x; state.cam.y += before.y - after.y;
  clampCam();
}
let saveTimer = null;
function saveCamSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(saveCam, 400); }
canvas.addEventListener('dblclick', (e) => { zoomAt(e.clientX, e.clientY, state.cam.z * 1.6); saveCamSoon(); });

document.addEventListener('keydown', (e) => {
  if (e.target === searchBox) { if (e.key === 'Escape') { searchBox.value = ''; state.search = ''; searchBox.blur(); } if (e.key === 'Enter') { const m = [...matchSet()]; if (m.length) { const r = state.byId.get(m[0]); if (r) select(r); } } return; }
  if (e.key === '/') { e.preventDefault(); searchBox.focus(); }
  else if (e.key === 'Escape') { if (!panel.hidden) closePanel(); else if (!legend.hidden) toggleLegend(false); }
  else if (e.key === 'f' || e.key === 'F') fitAll(true);
  else if (e.key === 'l' || e.key === 'L') toggleLegend();
  else if (e.key === 'm' || e.key === 'M') toggleSound();
  else if (e.key === '+' || e.key === '=') { zoomAt(view.w / 2, view.h / 2, state.cam.z * 1.25); saveCamSoon(); }
  else if (e.key === '-' || e.key === '_') { zoomAt(view.w / 2, view.h / 2, state.cam.z / 1.25); saveCamSoon(); }
});
searchBox.addEventListener('input', () => { state.search = searchBox.value; });
$('#btn-fit').addEventListener('click', () => fitAll(true));
$('#btn-problems').addEventListener('click', (e) => { state.problemsOnly = !state.problemsOnly; e.currentTarget.setAttribute('aria-pressed', String(state.problemsOnly)); sfx('click'); });
$('#btn-legend').addEventListener('click', () => toggleLegend());
$('#btn-sound').addEventListener('click', () => toggleSound());

// ---------- tooltip ----------
function showTooltip(r, sx, sy) {
  const z = r.z;
  tooltip.innerHTML = `${esc(z.title)}<span class="tip-sub">${esc(z.folder_name)} · ${esc(HEALTH[z.health].label)} · last run ${relTime(z.stats.last_run_at)}</span>`;
  tooltip.hidden = false; tooltip.style.left = sx + 'px'; tooltip.style.top = sy + 'px';
}
function hideTooltip() { tooltip.hidden = true; }

// ---------- selection + panel ----------
function select(r) {
  state.selected = r; hideTooltip();
  renderPanel(r); panel.hidden = false;
  focusRobot(r); sfx('open');
  burst(r, 'spark', 6);
}
function closePanel() { if (panel.hidden) return; panel.hidden = true; state.selected = null; sfx('close'); }
function renderPanel(r) {
  const z = r.z, s = z.stats || {}, h = HEALTH[z.health];
  const lastErr = s.last_error_message || (z.runs.find((x) => x.status === 'error') || {}).message;
  const lastErrRun = z.runs.find((x) => x.status === 'error');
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
      <canvas id="avatar" width="128" height="128"></canvas>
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
      <div class="panel-foot">Zap id ${z.id} · owner ${esc(z.owner || z.owner_id)} · edited ${esc(relTime(z.last_changed))} · motion: ${esc(MOTION_LABEL[r.plot.motion])}</div>
    </div>`;
  $('#panel-close').addEventListener('click', closePanel);
  const av = $('#avatar'); const ac = av.getContext('2d');
  const fake = { z, plot: r.plot, x: 0, y: 0, homeX: 0, homeY: 0, phase: r.phase, speed: r.speed, dir: 1, seed: r.seed, smokeT: 0, drawX: 0, drawY: 0 };
  const paint = () => { if (!document.body.contains(av)) return; ac.setTransform(1, 0, 0, 1, 0, 0); ac.clearRect(0, 0, 128, 128); ac.setTransform(1.15, 0, 0, 1.15, 64, 112); drawRobot(ac, fake, state.t, true); requestAnimationFrame(paint); };
  paint();
}

// ---------- legend ----------
function toggleLegend(force) {
  const show = force != null ? force : legend.hidden;
  legend.hidden = !show; $('#btn-legend').setAttribute('aria-pressed', String(show));
  if (show) renderLegend();
}
function renderLegend() {
  const rows = state.plots.map((p) => {
    const failing = p.zaps.filter((z) => z.health === 'error').length;
    return `<div class="lg-row" data-f="${esc(p.folder.id)}"><span class="lg-sw" style="background:${p.color}"></span><div><div class="lg-name">${esc(p.folder.name)}</div><div class="lg-sub">${MOTION_LABEL[p.motion]} · ${p.zaps.filter((z) => z.on).length}/${p.zaps.length} on</div></div><span class="lg-count ${failing ? 'hot' : ''}">${failing ? `${failing} failing` : p.zaps.length}</span></div>`;
  }).join('');
  legend.innerHTML = `<h3>Districts (Zapier folders)</h3>${rows}<h3 style="margin-top:14px">Robot health</h3><div class="lg-health">${Object.entries(HEALTH).map(([k, v]) => `<div><i style="background:${v.color}"></i>${esc(v.label)}</div>`).join('')}</div>`;
  legend.querySelectorAll('.lg-row').forEach((el) => el.addEventListener('click', () => { const p = state.plots.find((x) => x.folder.id === el.dataset.f); if (p) { focusPlot(p); sfx('click'); } }));
}

// ---------- toasts ----------
function toast(text, kind, robot) {
  const el = document.createElement('div');
  el.className = `toast ${kind || ''}`; el.textContent = text;
  el.addEventListener('click', () => { if (robot) select(robot); el.remove(); });
  toasts.appendChild(el);
  while (toasts.children.length > 4) toasts.firstChild.remove();
  setTimeout(() => { el.classList.add('fade'); setTimeout(() => el.remove(), 450); }, 9000);
}

// ---------- HUD ----------
function updateHud() {
  const s = state.snap && state.snap.summary;
  if (s) {
    $('#stat-zaps').innerHTML = `<b>${s.on}<small style="font-size:11px;color:#9aa6c4">/${s.zaps}</small></b><span>on</span>`;
    $('#stat-runs').innerHTML = `<b>${s.runs_24h}</b><span>runs · 24h</span>`;
    const err = $('#stat-errors'); err.innerHTML = `<b>${s.error_now}</b><span>failing</span>`; err.classList.toggle('hot', s.error_now > 0);
  }
  const fresh = $('#stat-fresh');
  if (state.snap) {
    const age = Date.now() - Date.parse(state.snap.generated_at);
    const cls = age < 15 * 60000 ? 'fresh-ok' : age < 90 * 60000 ? 'fresh-warn' : 'fresh-bad';
    fresh.className = `stat ${cls}`;
    fresh.innerHTML = `<b>${esc(relTime(state.snap.generated_at))}</b><span>${state.fetchError ? 'offline · showing cached' : 'updated'}</span>`;
    fresh.title = `Snapshot generated ${fmtDate(state.snap.generated_at)}${state.fetchError ? ` · last refresh failed: ${state.fetchError.message}` : ''}`;
  }
}

// ---------- sound ----------
let audio = null;
function sfx(kind) {
  if (!state.sound) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const now = audio.currentTime;
    const tone = (f, t0, dur, type = 'sine', vol = 0.05) => { const o = audio.createOscillator(), g = audio.createGain(); o.type = type; o.frequency.setValueAtTime(f, now + t0); g.gain.setValueAtTime(0, now + t0); g.gain.linearRampToValueAtTime(vol, now + t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, now + t0 + dur); o.connect(g); g.connect(audio.destination); o.start(now + t0); o.stop(now + t0 + dur + 0.05); };
    if (kind === 'open') { tone(660, 0, 0.08); tone(880, 0.07, 0.1); }
    else if (kind === 'close') tone(440, 0, 0.08);
    else if (kind === 'click') tone(520, 0, 0.05, 'triangle');
    else if (kind === 'error') { tone(160, 0, 0.25, 'sawtooth', 0.06); tone(120, 0.2, 0.3, 'sawtooth', 0.06); }
    else if (kind === 'recover') { tone(523, 0, 0.1); tone(659, 0.1, 0.1); tone(784, 0.2, 0.18); }
  } catch (_) {}
}
function toggleSound() {
  state.sound = !state.sound;
  $('#btn-sound').textContent = state.sound ? '🔊' : '🔇'; $('#btn-sound').setAttribute('aria-pressed', String(state.sound));
  try { localStorage.setItem('zv.sound', state.sound ? '1' : '0'); } catch (_) {}
  if (state.sound) sfx('open');
}
try { if (localStorage.getItem('zv.sound') === '1') { state.sound = true; $('#btn-sound').textContent = '🔊'; $('#btn-sound').setAttribute('aria-pressed', 'true'); } } catch (_) {}

// ---------- boot ----------
loadSnapshot();
setInterval(loadSnapshot, POLL_MS);
document.addEventListener('visibilitychange', () => { if (!document.hidden) loadSnapshot(); });
requestAnimationFrame(frame);
})();
