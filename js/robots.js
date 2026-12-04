/* Zap Village — robot designs, rig builder and work actions (Three.js).
   One design per district: body/head/hat/tool combination + the job the robot performs while its Zap is running. */
import * as THREE from '../vendor/three.module.js';

// ---------- designs ----------
export const DESIGNS = {
  smith:       { label: 'blacksmith',      body: 'pod',     head: 'helmet', antenna: 'single', hat: 'none',     tool: 'hammer',    prop: 'anvil',      action: 'hammer' },
  mechanic:    { label: 'mechanic',        body: 'barrel',  head: 'dome',   antenna: 'double', hat: 'none',     tool: 'wrench',    prop: 'engine',     action: 'wrench' },
  driller:     { label: 'driller',         body: 'tall',    head: 'bucket', antenna: 'none',   hat: 'hardhat',  tool: 'drill',     prop: 'block',      action: 'drill' },
  welder:      { label: 'welder',          body: 'wide',    head: 'visor',  antenna: 'none',   hat: 'none',     tool: 'torch',     prop: 'plate',      action: 'weld' },
  coder:       { label: 'coder',           body: 'capsule', head: 'sphere', antenna: 'single', hat: 'none',     tool: 'none',      prop: 'laptop',     action: 'type' },
  mailer:      { label: 'mail carrier',    body: 'egg',     head: 'sphere', antenna: 'dish',   hat: 'cap',      tool: 'envelope',  prop: 'mailbag',    action: 'mail' },
  broadcaster: { label: 'broadcaster',     body: 'cone',    head: 'helmet', antenna: 'dish',   hat: 'none',     tool: 'megaphone', prop: 'none',       action: 'shout' },
  professor:   { label: 'professor',       body: 'pod',     head: 'helmet', antenna: 'none',   hat: 'gradcap',  tool: 'stamp',     prop: 'desk',       action: 'stamp' },
  cashier:     { label: 'cashier',         body: 'wide',    head: 'dome',   antenna: 'single', hat: 'none',     tool: 'coin',      prop: 'register',   action: 'coins' },
  operator:    { label: 'call operator',   body: 'barrel',  head: 'sphere', antenna: 'none',   hat: 'headset',  tool: 'phone',     prop: 'none',       action: 'call' },
  cameraman:   { label: 'camera operator', body: 'pod',     head: 'helmet', antenna: 'single', hat: 'capback',     tool: 'camera',    prop: 'clapper',    action: 'film' },
  scheduler:   { label: 'scheduler',       body: 'tall',    head: 'helmet', antenna: 'double', hat: 'none',     tool: 'pen',       prop: 'calendar',   action: 'schedule' },
  librarian:   { label: 'librarian',       body: 'pod',     head: 'sphere', antenna: 'none',   hat: 'glasses',  tool: 'book',      prop: 'none',       action: 'read' },
  inspector:   { label: 'inspector',       body: 'capsule', head: 'dome',   antenna: 'none',   hat: 'deerstalker',     tool: 'magnifier', prop: 'none',       action: 'inspect' },
  accountant:  { label: 'accountant',      body: 'pod',     head: 'helmet', antenna: 'none',   hat: 'visorcap', tool: 'none',      prop: 'calculator', action: 'calc' },
  gardener:    { label: 'gardener',        body: 'barrel',  head: 'dome',   antenna: 'none',   hat: 'straw',    tool: 'can',       prop: 'plant',      action: 'water' },
  painter:     { label: 'painter',         body: 'capsule', head: 'sphere', antenna: 'none',   hat: 'beret',    tool: 'roller',    prop: 'easel',      action: 'paint' },
  janitor:     { label: 'janitor',         body: 'pod',     head: 'bucket', antenna: 'single', hat: 'cap',     tool: 'broom',     prop: 'none',       action: 'sweep' },
  miner:       { label: 'miner',           body: 'wide',    head: 'dome',   antenna: 'none',   hat: 'lamp',     tool: 'pickaxe',   prop: 'rock',       action: 'pick' },
  singer:      { label: 'singer',          body: 'capsule', head: 'sphere', antenna: 'none',   hat: 'fedora',     tool: 'mic',       prop: 'micstand',   action: 'sing' },
  critic:      { label: 'star critic',     body: 'egg',     head: 'dome',   antenna: 'double', hat: 'crown',    tool: 'wand',      prop: 'none',       action: 'stars' },
  drummer:     { label: 'drummer',         body: 'barrel',  head: 'helmet', antenna: 'double', hat: 'none',     tool: 'sticks',    toolL: 'sticks', prop: 'drum', action: 'drum' },
};

// Folder name → design. First match wins; a design is used once, the rest fall back to the order below.
export const FOLDER_RULES = [
  [/feedback|survey/i, 'inspector'], [/review|rating/i, 'critic'], [/live event|webinar|event/i, 'singer'], [/meeting|broadcast/i, 'broadcaster'],
  [/calls?\b|phone/i, 'operator'], [/help ?desk|chat/i, 'coder'], [/support|ops/i, 'mechanic'],
  [/checkout|purchase|payment|sales/i, 'cashier'], [/completion|certificate|class/i, 'professor'],
  [/course/i, 'librarian'], [/calendar|schedul/i, 'scheduler'],
  [/newsletter|invite|mail/i, 'mailer'], [/video/i, 'cameraman'], [/assistant|\bai\b/i, 'welder'],
  [/finance|account|invoice|report/i, 'accountant'], [/community/i, 'gardener'],
];
export const FALLBACK_ORDER = ['smith', 'miner', 'janitor', 'driller', 'drummer', 'painter', 'gardener', 'mechanic', 'welder', 'coder', 'inspector', 'librarian', 'cashier', 'scheduler', 'mailer', 'operator', 'cameraman', 'professor', 'broadcaster', 'singer', 'critic', 'accountant'];

export function pickDesigns(folders) {
  const used = new Set(), out = new Map();
  for (const f of folders) {
    let key = null;
    for (const [re, k] of FOLDER_RULES) if (re.test(f.name)) { key = k; break; }
    if (key && used.has(key)) key = null;
    if (!key) key = FALLBACK_ORDER.find((k) => !used.has(k)) || FALLBACK_ORDER[f.index % FALLBACK_ORDER.length];
    used.add(key); out.set(f.id, key);
  }
  return out;
}

// ---------- colours & materials ----------
export const HEALTH = {
  ok: { color: '#22c55e', label: 'Healthy' },
  warn: { color: '#f59e0b', label: 'Errors today' },
  error: { color: '#ef4444', label: 'Last run failed' },
  idle: { color: '#94a3b8', label: 'Quiet for 7+ days' },
  off: { color: '#64748b', label: 'Switched off' },
};
function hexToRgb(hex) { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgbToHex([r, g, b]) { return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
export function mix(c1, c2, t) { const a = hexToRgb(c1), b = hexToRgb(c2); return rgbToHex([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); }
export function shade(hex, amt) { return amt < 0 ? mix(hex, '#000000', -amt) : mix(hex, '#ffffff', amt); }

/** Plain PBR material (used for the world; robots go through a sink, see below). */
export function mat(color, extra = {}) { return new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.45, metalness: 0.05, ...extra }); }
export const toon = mat; // legacy name
// A finish is a shared material whose colour comes from the instance (instanceColor) or a per-mesh clone.
const FINISH = {
  plastic: () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.05 }),
  matte: () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 }),
  metal: () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.85 }),
  gloss: () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.16, metalness: 0.1 }),
  glass: () => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.45, depthWrite: false }),
  glow: () => new THREE.MeshBasicMaterial({ color: 0xffffff }),
  shadow: () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false }),
};
const SHADOW_FINISH = new Set(['plastic', 'matte', 'metal', 'gloss']);
const finishCache = new Map();
function finishMaterial(finish) { if (!finishCache.has(finish)) finishCache.set(finish, FINISH[finish]()); return finishCache.get(finish); }
// Every robot comes from the same factory: ivory shell, slate joints. The district hue only shows up in accents.
export const BODY = { main: '#ece4d4', light: '#f7f2e8', dark: '#3b4352' };
const palCache = new Map();
export function palette(hex) {
  if (!palCache.has(hex)) palCache.set(hex, { hex, main: BODY.main, light: BODY.light, dark: BODY.dark, accent: hex, accent2: shade(hex, -0.28), accent3: shade(hex, 0.3) });
  return palCache.get(hex);
}
export function mutedPalette(hex, amount = 0.45) {
  const key = `muted|${hex}|${amount}`;
  if (!palCache.has(key)) palCache.set(key, { hex, main: mix(BODY.main, '#a3adb8', amount * 0.8), light: mix(BODY.light, '#a3adb8', amount * 0.6), dark: mix(BODY.dark, '#a3adb8', amount * 0.4), accent: mix(hex, '#a3adb8', amount), accent2: mix(shade(hex, -0.28), '#a3adb8', amount), accent3: mix(shade(hex, 0.3), '#a3adb8', amount) });
  return palCache.get(key);
}
export const GREY = { hex: '#8b93a3', main: '#9aa1ad', light: '#b3b9c3', dark: '#59606c', accent: '#7f8794', accent2: '#6a717d', accent3: '#a8aeb8' };
const ROLES = new Set(['main', 'dark', 'light', 'accent', 'accent2', 'accent3']);
export const MAT = {
  metal: { c: '#c9d1d9', f: 'metal' }, metalDark: { c: '#687383', f: 'metal' }, wood: { c: '#a5713f', f: 'matte' }, dark: { c: '#2b3240', f: 'plastic' }, gloss: { c: '#151a24', f: 'gloss' },
  accent: { c: '#ffd166', f: 'plastic' }, white: { c: '#f4f6fb', f: 'plastic' }, red: { c: '#ef4444', f: 'plastic' }, blue: { c: '#38bdf8', f: 'plastic' }, green: { c: '#3fa34d', f: 'plastic' },
  gold: { c: '#ffc233', f: 'metal' }, paper: { c: '#fff6d6', f: 'matte' }, brown: { c: '#7a4b2a', f: 'matte' }, terracotta: { c: '#c9673d', f: 'matte' }, straw: { c: '#e2c060', f: 'matte' },
  black: { c: '#15181f', f: 'plastic' }, grey: { c: '#9aa3ad', f: 'matte' }, leaf: { c: '#4fa63c', f: 'matte' }, glass: { c: '#bfe9ff', f: 'glass' }, screen: { c: '#3b82f6', f: 'glow' },
  bulb: { c: '#9c8a45', f: 'glow' }, lampOff: { c: '#d8dde5', f: 'glow' }, shadow: { c: '#000000', f: 'shadow' },
  plaster: { c: '#f0e6d3', f: 'matte' }, stone: { c: '#a9a49b', f: 'matte' }, brick: { c: '#b8624a', f: 'matte' }, woodDark: { c: '#6e4a2c', f: 'matte' }, leather: { c: '#8a5a34', f: 'matte' }, cream: { c: '#f7f1e3', f: 'plastic' }, navy: { c: '#2f3f63', f: 'plastic' }, lantern: { c: '#ffd58a', f: 'glow' },
};
const BULB_ON = '#fff37a', LAMP_ON = '#fff7c2';
export const EYE = { ok: '#7ff3ff', warn: '#ffcc33', error: '#ff4d4d', idle: '#9fb3c8', off: '#24303f' };
export const SCREEN = { ok: '#22c55e', warn: '#f59e0b', error: '#ef4444', idle: '#94a3b8', off: '#3b4656' };
const HIT_MAT = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

// ---------- sinks: where parts are drawn ----------
function applySpec(o, spec) { if (spec.p) o.position.set(...spec.p); if (spec.r) o.rotation.set(...spec.r); if (spec.sc) o.scale.set(...spec.sc); }
/** Regular meshes (used for the card avatar). */
export class MeshSink {
  constructor() { this.cache = new Map(); }
  material(finish, hex) { const k = finish + '|' + hex; if (!this.cache.has(k)) { const m = finishMaterial(finish).clone(); m.color.set(hex); this.cache.set(k, m); } return this.cache.get(k); }
  add(parent, geo, geoKey, finish, hex, spec, rig) {
    const mesh = new THREE.Mesh(geo, this.material(finish, hex)); applySpec(mesh, spec);
    mesh.castShadow = SHADOW_FINISH.has(finish);
    mesh.userData.setColor = (h) => { mesh.material = this.material(finish, h); };
    parent.add(mesh); return mesh;
  }
  reset() {} commit() {} sync() {}
}
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const STATIC = { visible: true, propsVisible: true };
const HULL_SCALE = new THREE.Matrix4().makeScale(1.045, 1.045, 1.045);
const _m = new THREE.Matrix4();
let outlineMat = null;
function outlineMaterial() { return outlineMat || (outlineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide })); }
/** One InstancedMesh per (geometry, finish): thousands of parts become a few dozen draw calls. */
export class InstancedSink {
  constructor(scene, { outline = true } = {}) { this.scene = scene; this.pools = new Map(); this.outline = outline; }
  reset() { for (const p of this.pools.values()) { if (p.mesh) { this.scene.remove(p.mesh); p.mesh.dispose(); } if (p.hull) { this.scene.remove(p.hull); p.hull.dispose(); } } this.pools.clear(); }
  add(parent, geo, geoKey, finish, hex, spec, rig) {
    const key = geoKey + '|' + finish;
    let pool = this.pools.get(key); if (!pool) { pool = { geo, finish, items: [], mesh: null }; this.pools.set(key, pool); }
    const ph = new THREE.Object3D(); applySpec(ph, spec);
    const u = ph.userData; u.pool = pool; u.index = pool.items.length; u.color = new THREE.Color(hex); u.rig = rig;
    u.setColor = (h) => { u.color.set(h); if (pool.mesh) { pool.mesh.setColorAt(u.index, u.color); pool.mesh.instanceColor.needsUpdate = true; } if (pool.hull) { pool.hull.setColorAt(u.index, u.color.clone().multiplyScalar(0.42)); pool.hull.instanceColor.needsUpdate = true; } };
    pool.items.push(ph); parent.add(ph); return ph;
  }
  commit() {
    for (const pool of this.pools.values()) {
      if (pool.mesh) { this.scene.remove(pool.mesh); pool.mesh.dispose(); }
      const n = pool.items.length; const mesh = new THREE.InstancedMesh(pool.geo, finishMaterial(pool.finish), n);
      mesh.frustumCulled = false; mesh.castShadow = SHADOW_FINISH.has(pool.finish); mesh.receiveShadow = false;
      for (let i = 0; i < n; i++) mesh.setColorAt(i, pool.items[i].userData.color);
      mesh.instanceColor.needsUpdate = true; mesh.renderOrder = pool.finish === 'shadow' ? -1 : pool.finish === 'glass' ? 2 : 0;
      pool.mesh = mesh; this.scene.add(mesh);
      if (this.outline && SHADOW_FINISH.has(pool.finish)) {
        if (pool.hull) { this.scene.remove(pool.hull); pool.hull.dispose(); }
        const hull = new THREE.InstancedMesh(pool.geo, outlineMaterial(), n); hull.frustumCulled = false; hull.castShadow = false; hull.receiveShadow = false;
        for (let i = 0; i < n; i++) hull.setColorAt(i, pool.items[i].userData.color.clone().multiplyScalar(0.42));
        hull.instanceColor.needsUpdate = true; pool.hull = hull; this.scene.add(hull);
      }
    }
  }
  /** Copy every placeholder's world matrix into its instance (call after updateMatrixWorld). */
  sync() {
    for (const pool of this.pools.values()) {
      const mesh = pool.mesh; if (!mesh) continue;
      const items = pool.items;
      const hull = pool.hull;
      for (let i = 0; i < items.length; i++) { const u = items[i].userData, rig = u.rig; const on = rig.visible && !u.hidden && !(u.isProp && !rig.propsVisible); mesh.setMatrixAt(i, on ? items[i].matrixWorld : ZERO); if (hull) hull.setMatrixAt(i, on ? _m.multiplyMatrices(items[i].matrixWorld, HULL_SCALE) : ZERO); }
      mesh.instanceMatrix.needsUpdate = true; if (hull) hull.instanceMatrix.needsUpdate = true;
    }
  }
}

// ---------- geometry ----------
const gcache = new Map();
function G(key, make) { if (!gcache.has(key)) gcache.set(key, make()); return gcache.get(key); }
function roundedRect(shape, x, y, w, h, r) {
  shape.moveTo(x + r, y); shape.lineTo(x + w - r, y); shape.quadraticCurveTo(x + w, y, x + w, y + r); shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h); shape.lineTo(x + r, y + h); shape.quadraticCurveTo(x, y + h, x, y + h - r); shape.lineTo(x, y + r); shape.quadraticCurveTo(x, y, x + r, y);
}
export function roundedBoxGeo(w, h, d, r) {
  return G(`rb|${w}|${h}|${d}|${r}`, () => {
    r = Math.min(r, w / 2 - 0.005, h / 2 - 0.005, d / 2 - 0.005);
    const shape = new THREE.Shape(); roundedRect(shape, -(w / 2 - r), -(h / 2 - r), w - 2 * r, h - 2 * r, r * 0.8);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 5, curveSegments: 8 });
    geo.center(); geo.computeVertexNormals(); return geo;
  });
}
export function slabGeo(w, d, h, r) {
  return G(`slab|${w}|${d}|${h}|${r}`, () => {
    const shape = new THREE.Shape(); roundedRect(shape, -w / 2 + 0.12, -d / 2 + 0.12, w - 0.24, d - 0.24, r);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: h - 0.12, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.12, bevelSegments: 3, curveSegments: 10 });
    geo.rotateX(-Math.PI / 2); geo.translate(0, 0.12, 0); return geo;
  });
}
function starShape(outer, inner) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? inner : outer; const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? s.lineTo(x, y) : s.moveTo(x, y); } s.closePath(); return s; }
// Smooth lathe profiles: [radius, height] pairs from the bottom up.
const PROFILES = {
  pod: [[0, 0], [0.24, 0], [0.33, 0.03], [0.38, 0.12], [0.39, 0.42], [0.36, 0.62], [0.29, 0.73], [0.17, 0.78], [0, 0.79]],
  barrel: [[0, 0], [0.27, 0], [0.35, 0.06], [0.4, 0.3], [0.4, 0.52], [0.36, 0.7], [0.28, 0.79], [0, 0.8]],
  egg: [[0, 0], [0.22, 0], [0.35, 0.09], [0.41, 0.32], [0.38, 0.58], [0.26, 0.79], [0, 0.86]],
  cone: [[0, 0], [0.34, 0], [0.42, 0.06], [0.4, 0.2], [0.28, 0.7], [0.22, 0.82], [0.12, 0.86], [0, 0.87]],
  dome: [[0, 0], [0.34, 0], [0.35, 0.05], [0.33, 0.18], [0.26, 0.3], [0.14, 0.37], [0, 0.38]],
  bucket: [[0, 0], [0.26, 0], [0.28, 0.06], [0.28, 0.28], [0.25, 0.4], [0.14, 0.45], [0, 0.46]],
  helmet: [[0, 0], [0.25, 0], [0.27, 0.04], [0.27, 0.3], [0.22, 0.4], [0.1, 0.44], [0, 0.45]],
};
function geoKey(spec) { return `${spec.g}|${(spec.s || []).join(',')}`; }
function geoFor(spec) {
  const s = spec.s || [];
  switch (spec.g) {
    case 'box': return G(`box|${s}`, () => new THREE.BoxGeometry(...s));
    case 'rbox': return roundedBoxGeo(...s);
    case 'cyl': return G(`cyl|${s}`, () => new THREE.CylinderGeometry(s[0], s[1], s[2], s[3] || 28, 1, false, s[4] || 0, s[5] || Math.PI * 2));
    case 'sph': return G(`sph|${s}`, () => new THREE.SphereGeometry(s[0], s[1] || 32, s[2] || 20, s[3] || 0, s[4] || Math.PI * 2, s[5] || 0, s[6] || Math.PI));
    case 'cone': return G(`cone|${s}`, () => new THREE.ConeGeometry(s[0], s[1], s[2] || 20));
    case 'torus': return G(`torus|${s}`, () => new THREE.TorusGeometry(s[0], s[1], s[2] || 12, s[3] || 40, s[4] || Math.PI * 2));
    case 'capsule': return G(`cap|${s}`, () => new THREE.CapsuleGeometry(s[0], s[1], s[2] || 8, s[3] || 24));
    case 'dodeca': return G(`dod|${s}`, () => new THREE.DodecahedronGeometry(s[0], s[1] || 0));
    case 'plane': return G(`pl|${s}`, () => new THREE.PlaneGeometry(s[0], s[1]));
    case 'circle': return G(`ci|${s}`, () => new THREE.CircleGeometry(s[0], s[1] || 32));
    case 'lathe': return G(`lathe|${s[0]}`, () => new THREE.LatheGeometry(PROFILES[s[0]].map(([r, y]) => new THREE.Vector2(r, y)), 40));
    case 'star': return G(`star|${s}`, () => { const g = new THREE.ExtrudeGeometry(starShape(s[0], s[1]), { depth: s[2], bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 }); g.center(); return g; });
  }
  throw new Error('unknown geometry ' + spec.g);
}
function matFor(name, pal) {
  if (ROLES.has(name)) return { c: pal[name], f: 'plastic' };
  return MAT[name] || MAT.grey;
}
function prim(spec, ctx, parent) {
  const { c, f } = spec.c ? { c: spec.c, f: spec.f || 'matte' } : matFor(spec.m, ctx.pal);
  const o = ctx.sink.add(parent, geoFor(spec), geoKey(spec), f, c, spec, ctx.rig);
  o.userData.role = spec.m; o.userData.baseHex = c; o.userData.isProp = !!ctx.isProp;
  if (spec.name) (ctx.named[spec.name] = ctx.named[spec.name] || []).push(o);
  if (ROLES.has(spec.m)) ctx.parts.push(o);
  return o;
}
function build(specs, ctx, parent) { const g = new THREE.Group(); parent.add(g); for (const s of specs) prim(s, ctx, g); return g; }
/** Place a single decorative part (trees, rocks, flags…) through a sink. */
export function addPart(spec, sink, parent, pal = GREY) { return prim(spec, { sink, pal, rig: STATIC, named: {}, parts: [], isProp: false }, parent); }

// ---------- parts catalogue ----------
const BODIES = {
  pod:     { h: 0.79, w: 0.36, d: 0.84, specs: [{ g: 'lathe', s: ['pod'], sc: [1, 1, 0.84], m: 'main' }] },
  barrel:  { h: 0.8, w: 0.38, specs: [{ g: 'lathe', s: ['barrel'], m: 'main' }, { g: 'torus', s: [0.4, 0.024], p: [0, 0.42, 0], r: [Math.PI / 2, 0, 0], m: 'dark' }, { g: 'torus', s: [0.38, 0.02], p: [0, 0.12, 0], r: [Math.PI / 2, 0, 0], m: 'dark' }] },
  capsule: { h: 0.9, w: 0.3, specs: [{ g: 'capsule', s: [0.3, 0.32], p: [0, 0.46, 0], m: 'main' }] },
  egg:     { h: 0.86, w: 0.38, d: 0.92, specs: [{ g: 'lathe', s: ['egg'], sc: [1, 1, 0.92], m: 'main' }] },
  tall:    { h: 1.0, w: 0.27, specs: [{ g: 'capsule', s: [0.27, 0.48], p: [0, 0.51, 0], m: 'main' }, { g: 'torus', s: [0.27, 0.02], p: [0, 0.2, 0], r: [Math.PI / 2, 0, 0], m: 'dark' }] },
  wide:    { h: 0.67, w: 0.5, d: 0.86, specs: [{ g: 'lathe', s: ['pod'], sc: [1.36, 0.85, 0.86], m: 'main' }, { g: 'sph', s: [0.12], p: [-0.46, 0.58, 0], m: 'dark' }, { g: 'sph', s: [0.12], p: [0.46, 0.58, 0], m: 'dark' }] },
  cone:    { h: 0.86, w: 0.3, specs: [{ g: 'lathe', s: ['cone'], m: 'main' }, { g: 'torus', s: [0.24, 0.02], p: [0, 0.82, 0], r: [Math.PI / 2, 0, 0], m: 'dark' }] },
};
const HEADS = {
  helmet: { h: 0.45, eyeY: 0.23, eyeZ: 0.23, eyeDX: 0.1, earX: 0.27, earY: 0.22, grille: true, stripe: true, specs: [{ g: 'lathe', s: ['helmet'], sc: [1, 1, 0.92], m: 'light' }, { g: 'rbox', s: [0.4, 0.17, 0.08, 0.06], p: [0, 0.23, 0.2], m: 'gloss' }] },
  sphere: { h: 0.6, eyeY: 0.32, eyeZ: 0.26, eyeDX: 0.095, earX: 0.3, earY: 0.3, grille: true, fin: true, specs: [{ g: 'sph', s: [0.3], p: [0, 0.3, 0], m: 'light' }, { g: 'rbox', s: [0.36, 0.16, 0.08, 0.06], p: [0, 0.32, 0.23], m: 'gloss' }] },
  dome:   { h: 0.38, eyeY: 0.17, eyeZ: 0.29, eyeDX: 0.09, earX: 0.33, earY: 0.14, specs: [{ g: 'lathe', s: ['dome'], m: 'light' }, { g: 'torus', s: [0.34, 0.028], p: [0, 0.04, 0], r: [Math.PI / 2, 0, 0], m: 'accent' }, { g: 'rbox', s: [0.36, 0.14, 0.08, 0.05], p: [0, 0.17, 0.26], m: 'gloss' }] },
  bucket: { h: 0.46, eyeY: 0.24, eyeZ: 0.25, eyeDX: 0.09, earX: 0.28, earY: 0.22, grille: true, stripe: true, specs: [{ g: 'lathe', s: ['bucket'], m: 'light' }, { g: 'rbox', s: [0.36, 0.16, 0.08, 0.05], p: [0, 0.24, 0.22], m: 'gloss' }] },
  visor:  { h: 0.36, eyeY: 0.19, eyeZ: 0.24, eyeDX: 0.15, earX: 0.32, earY: 0.18, grille: true, stripe: true, specs: [{ g: 'rbox', s: [0.62, 0.36, 0.44, 0.15], p: [0, 0.18, 0], m: 'light' }, { g: 'rbox', s: [0.56, 0.17, 0.1, 0.07], p: [0, 0.19, 0.19], m: 'gloss' }] },
};
const ANTENNAS = {
  none: [],
  single: [{ g: 'cyl', s: [0.016, 0.02, 0.24, 12], p: [0, 0.12, 0], m: 'dark' }, { g: 'sph', s: [0.055], p: [0, 0.26, 0], m: 'bulb', name: 'bulb' }],
  double: [{ g: 'cyl', s: [0.014, 0.018, 0.22, 12], p: [-0.12, 0.1, 0], r: [0, 0, 0.35], m: 'dark' }, { g: 'sph', s: [0.045], p: [-0.19, 0.2, 0], m: 'bulb', name: 'bulb' }, { g: 'cyl', s: [0.014, 0.018, 0.22, 12], p: [0.12, 0.1, 0], r: [0, 0, -0.35], m: 'dark' }, { g: 'sph', s: [0.045], p: [0.19, 0.2, 0], m: 'bulb', name: 'bulb' }],
  dish: [{ g: 'cyl', s: [0.016, 0.02, 0.16, 12], p: [0, 0.08, 0], m: 'dark' }, { g: 'cyl', s: [0.17, 0.05, 0.07, 28], p: [0, 0.2, 0], r: [-0.6, 0, 0], m: 'metal', name: 'dish' }, { g: 'sph', s: [0.03], p: [0, 0.26, 0.06], m: 'red', name: 'bulb' }],
};
const hardhat = [{ g: 'sph', s: [0.36, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2], p: [0, -0.06, 0], sc: [1, 0.8, 1], m: 'accent' }, { g: 'torus', s: [0.38, 0.03], p: [0, -0.06, 0], r: [Math.PI / 2, 0, 0], m: 'accent' }];
const HATS = {
  none: [], hardhat,
  lamp: [...hardhat, { g: 'cyl', s: [0.05, 0.05, 0.06, 16], p: [0, 0.08, 0.32], r: [Math.PI / 2, 0, 0], m: 'dark' }, { g: 'sph', s: [0.04], p: [0, 0.08, 0.36], m: 'lampOff', name: 'lamp' }],
  gradcap: [{ g: 'rbox', s: [0.5, 0.035, 0.5, 0.015], p: [0, 0.05, 0], r: [0, Math.PI / 4, 0], m: 'black' }, { g: 'cyl', s: [0.22, 0.25, 0.09, 28], p: [0, 0, 0], m: 'black' }, { g: 'cyl', s: [0.01, 0.01, 0.26, 8], p: [0.24, -0.06, 0.18], m: 'accent' }, { g: 'sph', s: [0.025], p: [0.24, -0.19, 0.18], m: 'accent' }],
  beret: [{ g: 'sph', s: [0.34, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2], p: [0.06, -0.02, 0], sc: [1, 0.35, 1], r: [0, 0, -0.25], m: 'red' }, { g: 'sph', s: [0.03], p: [0.06, 0.1, 0], m: 'red' }],
  straw: [{ g: 'cyl', s: [0.28, 0.3, 0.16, 28], p: [0, 0.06, 0], m: 'straw' }, { g: 'cyl', s: [0.52, 0.52, 0.03, 40], p: [0, -0.02, 0], m: 'straw' }, { g: 'torus', s: [0.29, 0.025], p: [0, 0.02, 0], r: [Math.PI / 2, 0, 0], m: 'red' }],
  headset: [{ g: 'torus', s: [0.34, 0.035, 12, 40, Math.PI], p: [0, -0.28, 0], m: 'dark' }, { g: 'sph', s: [0.075], p: [-0.34, -0.3, 0], m: 'dark' }, { g: 'sph', s: [0.075], p: [0.34, -0.3, 0], m: 'dark' }, { g: 'cyl', s: [0.012, 0.012, 0.32, 8], p: [0.25, -0.42, 0.2], r: [0.9, 0, 0.9], m: 'dark' }, { g: 'sph', s: [0.03], p: [0.12, -0.5, 0.33], m: 'red' }],
  visorcap: [{ g: 'torus', s: [0.31, 0.03, 12, 40, Math.PI], p: [0, -0.02, 0], r: [Math.PI / 2, 0, 0], m: 'green' }, { g: 'rbox', s: [0.5, 0.03, 0.32, 0.01], p: [0, -0.02, 0.3], m: 'green' }],
  crown: [{ g: 'cyl', s: [0.24, 0.22, 0.16, 28], p: [0, 0.08, 0], m: 'gold' }, ...[0, 1, 2, 3].map((k) => ({ g: 'cone', s: [0.05, 0.12, 12], p: [Math.cos(k * Math.PI / 2) * 0.2, 0.2, Math.sin(k * Math.PI / 2) * 0.2], m: 'gold' })), { g: 'sph', s: [0.03], p: [0, 0.18, 0.24], m: 'red' }],
  cap: [{ g: 'sph', s: [0.33, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2], p: [0, -0.1, 0], sc: [1, 0.7, 1], m: 'main' }, { g: 'rbox', s: [0.36, 0.03, 0.26, 0.01], p: [0, -0.1, 0.36], m: 'main' }],
  deerstalker: [{ g: 'sph', s: [0.34, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2], p: [0, -0.08, 0], sc: [1, 0.7, 1], m: 'leather' }, { g: 'rbox', s: [0.3, 0.03, 0.22, 0.01], p: [0, -0.08, 0.34], m: 'leather' }, { g: 'rbox', s: [0.3, 0.03, 0.22, 0.01], p: [0, -0.08, -0.34], m: 'leather' }, { g: 'rbox', s: [0.12, 0.05, 0.3, 0.01], p: [0, 0.14, 0], m: 'leather' }],
  capback: [{ g: 'sph', s: [0.33, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2], p: [0, -0.1, 0], sc: [1, 0.7, 1], m: 'accent' }, { g: 'rbox', s: [0.36, 0.03, 0.26, 0.01], p: [0, -0.1, -0.36], m: 'accent' }, { g: 'sph', s: [0.035], p: [0, 0.14, 0], m: 'accent2' }],
  fedora: [{ g: 'cyl', s: [0.27, 0.29, 0.22, 24], p: [0, 0.06, 0], m: 'navy' }, { g: 'cyl', s: [0.45, 0.45, 0.03, 32], p: [0, -0.04, 0], m: 'navy' }, { g: 'torus', s: [0.28, 0.02, 8, 24], p: [0, 0.0, 0], r: [Math.PI / 2, 0, 0], m: 'accent' }],
  glasses: null, // built from eye positions
};
const TOOLS = {
  none: [],
  hammer: [{ g: 'cyl', s: [0.03, 0.035, 0.55, 14], p: [0, 0, 0.2], r: [Math.PI / 2, 0, 0], m: 'wood' }, { g: 'rbox', s: [0.3, 0.15, 0.15, 0.04], p: [0, 0, 0.45], m: 'metalDark' }],
  wrench: [{ g: 'rbox', s: [0.07, 0.05, 0.5, 0.02], p: [0, 0, 0.2], m: 'metal' }, { g: 'cyl', s: [0.11, 0.11, 0.05, 28], p: [0, 0, 0.47], m: 'metal' }, { g: 'box', s: [0.08, 0.06, 0.1], p: [0, 0, 0.53], m: 'dark' }],
  drill: [{ g: 'rbox', s: [0.16, 0.16, 0.32, 0.04], p: [0, 0.02, 0.12], m: 'accent' }, { g: 'cyl', s: [0.028, 0.028, 0.34, 12], p: [0, 0.02, 0.44], r: [Math.PI / 2, 0, 0], m: 'metal', name: 'bit' }, { g: 'rbox', s: [0.08, 0.16, 0.08, 0.02], p: [0, -0.12, 0.06], m: 'dark' }],
  torch: [{ g: 'cyl', s: [0.03, 0.035, 0.34, 14], p: [0, 0, 0.17], r: [Math.PI / 2, 0, 0], m: 'metal' }, { g: 'cone', s: [0.045, 0.1, 14], p: [0, 0, 0.38], r: [Math.PI / 2, 0, 0], m: 'dark' }, { g: 'sph', s: [0.035], p: [0, 0, 0.45], m: 'blue', name: 'tip' }],
  envelope: [{ g: 'rbox', s: [0.3, 0.02, 0.2, 0.005], p: [0, 0, 0.15], m: 'paper' }, { g: 'box', s: [0.3, 0.006, 0.02], p: [0, 0.012, 0.15], m: 'red' }],
  megaphone: [{ g: 'cyl', s: [0.05, 0.05, 0.14, 16], p: [0, 0, 0.05], r: [Math.PI / 2, 0, 0], m: 'dark' }, { g: 'cyl', s: [0.17, 0.06, 0.34, 28], p: [0, 0, 0.3], r: [Math.PI / 2, 0, 0], m: 'red', name: 'mouth' }],
  stamp: [{ g: 'rbox', s: [0.2, 0.08, 0.2, 0.03], p: [0, -0.16, 0.12], m: 'wood' }, { g: 'cyl', s: [0.04, 0.05, 0.16, 16], p: [0, -0.06, 0.12], m: 'wood' }],
  coin: [{ g: 'cyl', s: [0.11, 0.11, 0.03, 32], p: [0, 0, 0.14], r: [Math.PI / 2, 0, 0], m: 'gold' }],
  phone: [{ g: 'rbox', s: [0.09, 0.2, 0.04, 0.02], p: [0, 0.02, 0.08], m: 'dark' }, { g: 'box', s: [0.075, 0.16, 0.005], p: [0, 0.02, 0.103], m: 'blue' }],
  camera: [{ g: 'rbox', s: [0.3, 0.2, 0.22, 0.04], p: [0, 0.08, 0.1], m: 'dark' }, { g: 'cyl', s: [0.08, 0.08, 0.14, 24], p: [0, 0.08, 0.28], r: [Math.PI / 2, 0, 0], m: 'metal' }, { g: 'cyl', s: [0.05, 0.05, 0.02, 24], p: [0, 0.08, 0.36], r: [Math.PI / 2, 0, 0], m: 'blue', name: 'lens' }, { g: 'rbox', s: [0.08, 0.06, 0.06, 0.02], p: [0, 0.21, 0.02], m: 'red' }],
  pen: [{ g: 'cyl', s: [0.02, 0.02, 0.28, 12], p: [0, 0, 0.14], r: [Math.PI / 2, 0, 0], m: 'blue' }, { g: 'cone', s: [0.02, 0.06, 12], p: [0, 0, 0.31], r: [Math.PI / 2, 0, 0], m: 'dark' }],
  book: [{ g: 'rbox', s: [0.32, 0.05, 0.24, 0.01], p: [0, 0, 0.15], m: 'red' }, { g: 'box', s: [0.29, 0.035, 0.21], p: [0, 0.03, 0.15], m: 'paper' }],
  magnifier: [{ g: 'cyl', s: [0.03, 0.03, 0.24, 12], p: [0, 0, 0.1], r: [Math.PI / 2, 0, 0], m: 'wood' }, { g: 'torus', s: [0.13, 0.03, 12, 32], p: [0, 0, 0.36], m: 'metalDark' }, { g: 'cyl', s: [0.11, 0.11, 0.01, 32], p: [0, 0, 0.36], r: [Math.PI / 2, 0, 0], m: 'glass' }],
  can: [{ g: 'cyl', s: [0.13, 0.15, 0.24, 24], p: [0, -0.04, 0.16], m: 'green' }, { g: 'cyl', s: [0.02, 0.02, 0.3, 12], p: [0, 0.06, 0.33], r: [Math.PI / 2 + 0.5, 0, 0], m: 'green', name: 'spout' }, { g: 'torus', s: [0.09, 0.02, 10, 24], p: [0, 0.1, 0.16], r: [0, Math.PI / 2, 0], m: 'green' }],
  roller: [{ g: 'cyl', s: [0.02, 0.02, 0.26, 12], p: [0, 0, 0.12], r: [Math.PI / 2, 0, 0], m: 'metal' }, { g: 'cyl', s: [0.07, 0.07, 0.28, 24], p: [0, 0, 0.3], r: [0, 0, Math.PI / 2], m: 'accent', name: 'roll' }],
  broom: [{ g: 'cyl', s: [0.025, 0.025, 1.0, 12], p: [0, -0.3, 0.05], r: [0.25, 0, 0], m: 'wood' }, { g: 'rbox', s: [0.32, 0.18, 0.08, 0.02], p: [0, -0.82, 0.18], r: [0.25, 0, 0], m: 'straw' }],
  pickaxe: [{ g: 'cyl', s: [0.035, 0.035, 0.6, 14], p: [0, 0, 0.25], r: [Math.PI / 2, 0, 0], m: 'wood' }, { g: 'rbox', s: [0.6, 0.07, 0.07, 0.02], p: [0, 0, 0.55], m: 'metalDark' }, { g: 'cone', s: [0.04, 0.1, 12], p: [-0.34, 0, 0.55], r: [0, 0, Math.PI / 2], m: 'metalDark' }, { g: 'cone', s: [0.04, 0.1, 12], p: [0.34, 0, 0.55], r: [0, 0, -Math.PI / 2], m: 'metalDark' }],
  mic: [{ g: 'cyl', s: [0.03, 0.035, 0.26, 16], p: [0, 0, 0.1], r: [Math.PI / 2, 0, 0], m: 'dark' }, { g: 'sph', s: [0.08], p: [0, 0, 0.3], m: 'metal' }],
  wand: [{ g: 'cyl', s: [0.018, 0.018, 0.36, 12], p: [0, 0, 0.17], r: [Math.PI / 2, 0, 0], m: 'dark' }, { g: 'star', s: [0.12, 0.05, 0.04], p: [0, 0, 0.42], m: 'gold', name: 'star' }],
  sticks: [{ g: 'cyl', s: [0.02, 0.02, 0.36, 12], p: [0, 0, 0.16], r: [Math.PI / 2, 0, 0], m: 'wood' }, { g: 'sph', s: [0.03], p: [0, 0, 0.35], m: 'wood' }],
};
const leg = (x, z) => ({ g: 'cyl', s: [0.025, 0.025, 0.5, 10], p: [x, 0.25, z], m: 'wood' });
const table = (z) => [{ g: 'rbox', s: [0.76, 0.05, 0.48, 0.015], p: [0, 0.5, z], m: 'wood' }, leg(-0.32, z - 0.18), leg(0.32, z - 0.18), leg(-0.32, z + 0.18), leg(0.32, z + 0.18)];
const PROPS = {
  none: [],
  anvil: [{ g: 'rbox', s: [0.55, 0.16, 0.24, 0.04], p: [0.1, 0.4, 0.72], m: 'metalDark' }, { g: 'rbox', s: [0.22, 0.32, 0.22, 0.03], p: [0.1, 0.16, 0.72], m: 'dark' }, { g: 'cone', s: [0.09, 0.2, 16], p: [0.42, 0.4, 0.72], r: [0, 0, -Math.PI / 2], m: 'metalDark' }],
  engine: [{ g: 'rbox', s: [0.55, 0.38, 0.42, 0.06], p: [0, 0.19, 0.78], m: 'metal' }, { g: 'cyl', s: [0.07, 0.07, 0.2, 16], p: [-0.15, 0.46, 0.78], m: 'dark' }, { g: 'cyl', s: [0.07, 0.07, 0.2, 16], p: [0.15, 0.46, 0.78], m: 'dark' }],
  block: [{ g: 'rbox', s: [0.44, 0.34, 0.44, 0.05], p: [0, 0.17, 0.78], m: 'grey' }],
  plate: [{ g: 'rbox', s: [0.7, 0.06, 0.44, 0.015], p: [0, 0.48, 0.78], m: 'metal' }, { g: 'cyl', s: [0.03, 0.03, 0.46, 10], p: [-0.28, 0.23, 0.65], m: 'dark' }, { g: 'cyl', s: [0.03, 0.03, 0.46, 10], p: [0.28, 0.23, 0.65], m: 'dark' }, { g: 'cyl', s: [0.03, 0.03, 0.46, 10], p: [-0.28, 0.23, 0.91], m: 'dark' }, { g: 'cyl', s: [0.03, 0.03, 0.46, 10], p: [0.28, 0.23, 0.91], m: 'dark' }],
  laptop: [...table(0.78), { g: 'rbox', s: [0.5, 0.03, 0.34, 0.01], p: [0, 0.535, 0.78], m: 'dark' }, { g: 'rbox', s: [0.5, 0.34, 0.025, 0.01], p: [0, 0.7, 0.62], r: [-0.3, 0, 0], m: 'dark' }, { g: 'plane', s: [0.44, 0.28], p: [0, 0.7, 0.636], r: [-0.3, 0, 0], m: 'screen', name: 'screen' }],
  mailbag: [{ g: 'sph', s: [0.28], p: [0.5, 0.24, 0.6], sc: [1, 0.85, 1], m: 'brown' }, { g: 'torus', s: [0.1, 0.03, 10, 24], p: [0.5, 0.5, 0.6], r: [Math.PI / 2, 0, 0], m: 'brown' }],
  desk: [...table(0.78), { g: 'box', s: [0.32, 0.015, 0.22], p: [0.05, 0.53, 0.78], m: 'paper' }],
  register: [{ g: 'rbox', s: [0.5, 0.32, 0.4, 0.05], p: [0, 0.16, 0.78], m: 'dark' }, { g: 'rbox', s: [0.26, 0.16, 0.02, 0.01], p: [0, 0.4, 0.66], r: [-0.35, 0, 0], m: 'green' }, { g: 'rbox', s: [0.3, 0.04, 0.2, 0.01], p: [0, 0.33, 0.84], m: 'metalDark' }],
  clapper: [{ g: 'cyl', s: [0.02, 0.02, 0.4, 10], p: [0.55, 0.2, 0.7], m: 'dark' }, { g: 'rbox', s: [0.36, 0.28, 0.03, 0.01], p: [0.55, 0.54, 0.7], r: [0, -0.5, 0], m: 'dark' }, { g: 'rbox', s: [0.36, 0.06, 0.035, 0.01], p: [0.55, 0.7, 0.7], r: [0, -0.5, 0.25], m: 'white' }],
  calendar: [{ g: 'cyl', s: [0.02, 0.02, 1.0, 10], p: [0.55, 0.5, 0.7], m: 'dark' }, { g: 'rbox', s: [0.5, 0.56, 0.04, 0.01], p: [0.55, 1.05, 0.7], r: [0, -0.35, 0], m: 'paper' }, { g: 'rbox', s: [0.5, 0.12, 0.045, 0.01], p: [0.55, 1.27, 0.7], r: [0, -0.35, 0], m: 'red' }],
  calculator: [...table(0.78), { g: 'rbox', s: [0.26, 0.04, 0.34, 0.015], p: [0, 0.54, 0.78], m: 'dark' }, { g: 'box', s: [0.2, 0.005, 0.08], p: [0, 0.565, 0.68], m: 'green' }],
  plant: [{ g: 'cyl', s: [0.16, 0.12, 0.24, 24], p: [0.5, 0.12, 0.7], m: 'terracotta' }, { g: 'sph', s: [0.2], p: [0.5, 0.4, 0.7], m: 'leaf' }, { g: 'sph', s: [0.14], p: [0.63, 0.5, 0.66], m: 'leaf' }, { g: 'sph', s: [0.05], p: [0.45, 0.55, 0.76], m: 'red' }],
  easel: [{ g: 'cyl', s: [0.02, 0.02, 1.3, 10], p: [0.35, 0.65, 0.85], r: [0.15, 0, 0.2], m: 'wood' }, { g: 'cyl', s: [0.02, 0.02, 1.3, 10], p: [0.75, 0.65, 0.85], r: [0.15, 0, -0.2], m: 'wood' }, { g: 'rbox', s: [0.5, 0.44, 0.03, 0.01], p: [0.55, 0.85, 0.78], r: [-0.15, 0, 0], m: 'paper' }],
  rock: [{ g: 'dodeca', s: [0.36, 1], p: [0.1, 0.3, 0.8], m: 'grey' }, { g: 'dodeca', s: [0.16, 1], p: [0.5, 0.14, 0.6], m: 'grey' }],
  micstand: [{ g: 'cyl', s: [0.15, 0.18, 0.03, 28], p: [0, 0.015, 0.6], m: 'dark' }, { g: 'cyl', s: [0.012, 0.012, 1.2, 10], p: [0, 0.6, 0.6], m: 'metal' }, { g: 'cyl', s: [0.012, 0.012, 0.3, 10], p: [0, 1.2, 0.72], r: [1.2, 0, 0], m: 'metal' }],
  drum: [{ g: 'cyl', s: [0.32, 0.32, 0.36, 32], p: [0, 0.18, 0.8], m: 'red' }, { g: 'cyl', s: [0.33, 0.33, 0.02, 32], p: [0, 0.37, 0.8], m: 'paper' }, { g: 'torus', s: [0.33, 0.02, 10, 40], p: [0, 0.37, 0.8], r: [Math.PI / 2, 0, 0], m: 'metal' }],
};

// ---------- outfits (per trade) ----------
// Specs are functions of the body dims b = { h, w, f (front z), k (back z) } and target a group: torso | head | top | armL | armR.
const tie = (b, m = 'accent') => [{ at: 'torso', g: 'rbox', s: [0.08, 0.34, 0.03, 0.015], p: [0, b.h * 0.6, b.f + 0.03], m }, { at: 'torso', g: 'sph', s: [0.05], p: [0, b.h * 0.84, b.f + 0.03], m }];
const collar = (b, m = 'white') => [{ at: 'torso', g: 'torus', s: [0.19, 0.045, 10, 28], p: [0, b.h - 0.02, 0], r: [Math.PI / 2, 0, 0], m }];
const bowtie = (b, m = 'accent') => [{ at: 'torso', g: 'rbox', s: [0.11, 0.07, 0.03, 0.01], p: [-0.07, b.h * 0.86, b.f + 0.03], r: [0, 0, 0.35], m }, { at: 'torso', g: 'rbox', s: [0.11, 0.07, 0.03, 0.01], p: [0.07, b.h * 0.86, b.f + 0.03], r: [0, 0, -0.35], m }, { at: 'torso', g: 'sph', s: [0.035], p: [0, b.h * 0.86, b.f + 0.04], m: 'accent2' }];
const apron = (b, m = 'leather') => [{ at: 'torso', g: 'rbox', s: [0.5, 0.58, 0.05, 0.03], p: [0, b.h * 0.4, b.f + 0.02], m }, { at: 'torso', g: 'rbox', s: [0.05, 0.3, 0.04, 0.01], p: [-0.15, b.h * 0.82, b.f], m }, { at: 'torso', g: 'rbox', s: [0.05, 0.3, 0.04, 0.01], p: [0.15, b.h * 0.82, b.f], m }];
const overalls = (b, m = 'accent', pocket = 'accent2') => [{ at: 'torso', g: 'rbox', s: [0.44, 0.5, 0.05, 0.03], p: [0, b.h * 0.38, b.f + 0.02], m }, { at: 'torso', g: 'rbox', s: [0.06, 0.36, 0.04, 0.01], p: [-0.14, b.h * 0.8, b.f], m }, { at: 'torso', g: 'rbox', s: [0.06, 0.36, 0.04, 0.01], p: [0.14, b.h * 0.8, b.f], m }, { at: 'torso', g: 'rbox', s: [0.18, 0.12, 0.03, 0.01], p: [0, b.h * 0.5, b.f + 0.05], m: pocket }, { at: 'torso', g: 'sph', s: [0.022], p: [-0.14, b.h * 0.62, b.f + 0.03], m: 'gold' }, { at: 'torso', g: 'sph', s: [0.022], p: [0.14, b.h * 0.62, b.f + 0.03], m: 'gold' }];
const scarf = (b, m = 'accent') => [{ at: 'torso', g: 'torus', s: [0.2, 0.065, 10, 28], p: [0, b.h - 0.01, 0], r: [Math.PI / 2, 0, 0], m }, { at: 'torso', g: 'rbox', s: [0.1, 0.3, 0.05, 0.02], p: [0.14, b.h * 0.7, b.f + 0.02], r: [0, 0, -0.2], m }];
const wristband = (b, at, m = 'accent') => [{ at, g: 'torus', s: [0.08, 0.025, 8, 20], p: [0, -ARM_LEN + 0.12, 0], r: [Math.PI / 2, 0, 0], m }];
const OUTFITS = {
  smith: (b) => [...apron(b), { at: 'head', g: 'torus', s: [0.29, 0.035, 8, 28], p: [0, 0.4, 0], r: [Math.PI / 2, 0, 0], m: 'accent' }],
  mechanic: (b) => [...overalls(b), { at: 'armR', g: 'rbox', s: [0.12, 0.05, 0.12, 0.02], p: [0, -0.2, 0], m: 'metal' }],
  driller: (b) => [{ at: 'torso', g: 'rbox', s: [0.52, 0.5, 0.05, 0.03], p: [0, b.h * 0.42, b.f + 0.02], m: 'gold' }, { at: 'torso', g: 'rbox', s: [0.52, 0.05, 0.06, 0.01], p: [0, b.h * 0.5, b.f + 0.03], m: 'white' }, { at: 'torso', g: 'rbox', s: [0.52, 0.05, 0.06, 0.01], p: [0, b.h * 0.3, b.f + 0.03], m: 'white' }],
  welder: (b) => [...apron(b), { at: 'armL', g: 'rbox', s: [0.17, 0.2, 0.17, 0.05], p: [0, -0.32, 0], m: 'metal' }, { at: 'armR', g: 'rbox', s: [0.17, 0.2, 0.17, 0.05], p: [0, -0.32, 0], m: 'metal' }],
  coder: (b) => [{ at: 'head', g: 'sph', s: [0.36, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2], p: [0, 0.08, -0.14], sc: [1, 0.8, 1], r: [-0.5, 0, 0], m: 'accent' }, { at: 'torso', g: 'rbox', s: [0.3, 0.13, 0.04, 0.02], p: [0, b.h * 0.28, b.f + 0.02], m: 'accent2' }, { at: 'torso', g: 'cyl', s: [0.012, 0.012, 0.22, 6], p: [-0.06, b.h * 0.7, b.f + 0.03], m: 'white' }, { at: 'torso', g: 'cyl', s: [0.012, 0.012, 0.22, 6], p: [0.06, b.h * 0.7, b.f + 0.03], m: 'white' }],
  mailer: (b) => [{ at: 'torso', g: 'rbox', s: [0.09, b.h * 1.05, 0.04, 0.015], p: [0, b.h * 0.5, b.f], r: [0, 0, 0.55], m: 'leather' }, { at: 'torso', g: 'rbox', s: [0.28, 0.22, 0.12, 0.03], p: [-0.34, b.h * 0.22, 0.06], m: 'leather' }, { at: 'torso', g: 'rbox', s: [0.2, 0.05, 0.13, 0.01], p: [-0.34, b.h * 0.34, 0.06], m: 'woodDark' }],
  broadcaster: (b) => [...scarf(b), { at: 'torso', g: 'rbox', s: [0.13, 0.17, 0.03, 0.01], p: [0.2, b.h * 0.6, b.f + 0.03], m: 'white' }, { at: 'torso', g: 'rbox', s: [0.09, 0.03, 0.035, 0.005], p: [0.2, b.h * 0.63, b.f + 0.05], m: 'accent' }],
  professor: (b) => [...collar(b), ...tie(b), { at: 'armL', g: 'rbox', s: [0.16, 0.14, 0.06, 0.02], p: [0, -0.26, -0.07], m: 'leather' }, { at: 'armR', g: 'rbox', s: [0.16, 0.14, 0.06, 0.02], p: [0, -0.26, -0.07], m: 'leather' }],
  cashier: (b) => [{ at: 'torso', g: 'rbox', s: [0.46, 0.52, 0.05, 0.03], p: [0, b.h * 0.42, b.f + 0.02], m: 'navy' }, { at: 'torso', g: 'sph', s: [0.025], p: [0, b.h * 0.3, b.f + 0.05], m: 'gold' }, { at: 'torso', g: 'sph', s: [0.025], p: [0, b.h * 0.42, b.f + 0.05], m: 'gold' }, { at: 'torso', g: 'sph', s: [0.025], p: [0, b.h * 0.54, b.f + 0.05], m: 'gold' }, ...bowtie(b)],
  operator: (b) => [...tie(b), { at: 'torso', g: 'rbox', s: [0.14, 0.13, 0.03, 0.01], p: [-0.15, b.h * 0.6, b.f + 0.03], m: 'cream' }, { at: 'torso', g: 'cyl', s: [0.012, 0.012, 0.1, 6], p: [-0.12, b.h * 0.64, b.f + 0.05], m: 'accent' }],
  cameraman: (b) => [{ at: 'torso', g: 'rbox', s: [0.48, 0.52, 0.05, 0.03], p: [0, b.h * 0.42, b.f + 0.02], m: 'accent2' }, { at: 'torso', g: 'rbox', s: [0.14, 0.12, 0.04, 0.01], p: [-0.13, b.h * 0.34, b.f + 0.05], m: 'accent' }, { at: 'torso', g: 'rbox', s: [0.14, 0.12, 0.04, 0.01], p: [0.13, b.h * 0.34, b.f + 0.05], m: 'accent' }, { at: 'torso', g: 'rbox', s: [0.14, 0.12, 0.04, 0.01], p: [-0.13, b.h * 0.58, b.f + 0.05], m: 'accent' }, { at: 'torso', g: 'rbox', s: [0.14, 0.12, 0.04, 0.01], p: [0.13, b.h * 0.58, b.f + 0.05], m: 'accent' }],
  scheduler: (b) => [...tie(b), { at: 'armL', g: 'torus', s: [0.08, 0.02, 8, 20], p: [0, -0.36, 0], r: [Math.PI / 2, 0, 0], m: 'dark' }, { at: 'armL', g: 'rbox', s: [0.1, 0.06, 0.1, 0.02], p: [0, -0.36, 0.07], m: 'gold' }],
  librarian: (b) => [{ at: 'torso', g: 'rbox', s: [0.46, 0.56, 0.05, 0.03], p: [0, b.h * 0.42, b.f + 0.02], m: 'accent' }, { at: 'torso', g: 'sph', s: [0.025], p: [0, b.h * 0.28, b.f + 0.05], m: 'white' }, { at: 'torso', g: 'sph', s: [0.025], p: [0, b.h * 0.42, b.f + 0.05], m: 'white' }, { at: 'torso', g: 'sph', s: [0.025], p: [0, b.h * 0.56, b.f + 0.05], m: 'white' }, ...collar(b, 'cream')],
  inspector: (b) => [{ at: 'torso', g: 'rbox', s: [0.52, 0.64, 0.05, 0.03], p: [0, b.h * 0.4, b.f + 0.02], m: 'leather' }, { at: 'torso', g: 'rbox', s: [0.17, 0.13, 0.06, 0.02], p: [-0.14, b.h * 0.88, b.f], r: [0, 0, 0.6], m: 'leather' }, { at: 'torso', g: 'rbox', s: [0.17, 0.13, 0.06, 0.02], p: [0.14, b.h * 0.88, b.f], r: [0, 0, -0.6], m: 'leather' }, { at: 'torso', g: 'rbox', s: [0.34, 0.06, 0.05, 0.01], p: [0, b.h * 0.3, b.f + 0.04], m: 'woodDark' }],
  accountant: (b) => [...tie(b, 'navy'), { at: 'armL', g: 'torus', s: [0.08, 0.02, 8, 20], p: [0, -0.16, 0], r: [Math.PI / 2, 0, 0], m: 'dark' }, { at: 'armR', g: 'torus', s: [0.08, 0.02, 8, 20], p: [0, -0.16, 0], r: [Math.PI / 2, 0, 0], m: 'dark' }, { at: 'head', g: 'torus', s: [0.085, 0.014, 6, 16], p: [-0.1, 0.23, 0.31], m: 'gold' }, { at: 'head', g: 'torus', s: [0.085, 0.014, 6, 16], p: [0.1, 0.23, 0.31], m: 'gold' }],
  gardener: (b) => [...overalls(b, 'accent', 'accent2'), { at: 'top', g: 'sph', s: [0.05], p: [0.2, 0.12, 0.18], m: 'red' }, { at: 'top', g: 'sph', s: [0.03], p: [0.26, 0.15, 0.2], m: 'gold' }],
  painter: (b) => [...apron(b, 'cream'), { at: 'torso', g: 'sph', s: [0.03], p: [-0.12, b.h * 0.5, b.f + 0.05], m: 'red' }, { at: 'torso', g: 'sph', s: [0.03], p: [0.1, b.h * 0.34, b.f + 0.05], m: 'blue' }, { at: 'torso', g: 'sph', s: [0.03], p: [0.04, b.h * 0.58, b.f + 0.05], m: 'gold' }, { at: 'torso', g: 'sph', s: [0.03], p: [-0.06, b.h * 0.26, b.f + 0.05], m: 'green' }],
  janitor: (b) => [...overalls(b, 'accent2', 'accent'), { at: 'torso', g: 'rbox', s: [0.12, 0.07, 0.03, 0.01], p: [0.16, b.h * 0.66, b.f + 0.04], m: 'white' }],
  miner: (b) => [{ at: 'torso', g: 'rbox', s: [0.06, b.h * 0.9, 0.04, 0.01], p: [-0.14, b.h * 0.5, b.f], m: 'dark' }, { at: 'torso', g: 'rbox', s: [0.06, b.h * 0.9, 0.04, 0.01], p: [0.14, b.h * 0.5, b.f], m: 'dark' }, { at: 'torso', g: 'rbox', s: [0.44, 0.1, 0.05, 0.02], p: [0, b.h * 0.12, b.f + 0.02], m: 'leather' }, { at: 'torso', g: 'rbox', s: [0.1, 0.08, 0.06, 0.02], p: [0, b.h * 0.12, b.f + 0.05], m: 'gold' }],
  singer: (b) => [...scarf(b), { at: 'torso', g: 'star', s: [0.08, 0.035, 0.02], p: [0.18, b.h * 0.62, b.f + 0.03], m: 'gold' }],
  critic: (b) => [{ at: 'torso', g: 'rbox', s: [0.64, 0.72, 0.05, 0.03], p: [0, b.h * 0.38, b.k - 0.04], m: 'accent' }, { at: 'torso', g: 'rbox', s: [0.66, 0.1, 0.07, 0.02], p: [0, b.h * 0.78, b.k - 0.06], m: 'gold' }, ...bowtie(b, 'gold')],
  drummer: (b) => [{ at: 'head', g: 'torus', s: [0.3, 0.035, 8, 28], p: [0, 0.3, 0], r: [Math.PI / 2, 0, 0], m: 'accent' }, ...wristband(b, 'armL'), ...wristband(b, 'armR')],
};

// ---------- rig ----------
export const LEG_H = 0.34, ARM_LEN = 0.48;
export function buildRig(designKey, pal, sink, seed = Math.random() * 10, { props = true } = {}) {
  const d = DESIGNS[designKey];
  const rig = { designKey, design: d, pal, named: {}, parts: [], visible: true, propsVisible: true, health: 'ok', tgt: restPose(), cur: restPose(), phase: seed, lastU: 0, squash: 1, flashT: 0, blinkT: 2 + Math.random() * 3 };
  const ctx = { sink, pal, rig, named: rig.named, parts: rig.parts, isProp: false };
  const root = new THREE.Group(); rig.root = root;
  const body = BODIES[d.body], head = HEADS[d.head];
  const front = body.w * 0.86 + 0.16, back = -(body.w * 0.86 + 0.1);
  const b = { h: body.h, w: body.w, f: front, k: back };

  rig.blob = prim({ g: 'circle', s: [0.5], p: [0, 0.012, 0], r: [-Math.PI / 2, 0, 0], m: 'shadow' }, ctx, root);

  // legs: hip joint, thigh capsule, knee pad, boot with an accent toe cap
  const hip = new THREE.Group(); hip.position.y = LEG_H; root.add(hip); rig.hip = hip;
  rig.legs = [-1, 1].map((sgn) => {
    const g = new THREE.Group(); g.position.set(sgn * 0.17, 0, 0); hip.add(g);
    prim({ g: 'sph', s: [0.095], p: [0, 0, 0], m: 'light' }, ctx, g);
    prim({ g: 'capsule', s: [0.085, 0.14], p: [0, -0.12, 0], m: 'dark' }, ctx, g);
    prim({ g: 'rbox', s: [0.14, 0.1, 0.08, 0.03], p: [0, -0.16, 0.09], m: 'accent' }, ctx, g);
    prim({ g: 'rbox', s: [0.26, 0.12, 0.32, 0.055], p: [0, -0.29, 0.04], m: 'dark' }, ctx, g);
    prim({ g: 'rbox', s: [0.24, 0.07, 0.12, 0.03], p: [0, -0.3, 0.16], m: 'accent' }, ctx, g);
    return g;
  });
  // torso: shell, belt with buckle, chest console, backpack, neck ring
  const torso = new THREE.Group(); hip.add(torso); rig.torso = torso;
  build(body.specs, ctx, torso);
  prim({ g: 'torus', s: [body.w * 0.97, 0.03, 8, 40], p: [0, 0.12, 0], r: [Math.PI / 2, 0, 0], sc: [1, body.d || 0.86, 1], m: 'dark' }, ctx, torso);
  prim({ g: 'rbox', s: [0.14, 0.1, 0.05, 0.02], p: [0, 0.12, front - 0.05], m: 'gold' }, ctx, torso);
  prim({ g: 'rbox', s: [0.3, 0.2, 0.05, 0.04], p: [0, body.h * 0.5, front], m: 'dark' }, ctx, torso);
  prim({ g: 'rbox', s: [0.3, 0.03, 0.06, 0.01], p: [0, body.h * 0.5 + 0.11, front], m: 'accent' }, ctx, torso);
  rig.screen = prim({ g: 'rbox', s: [0.17, 0.1, 0.04, 0.03], p: [-0.04, body.h * 0.5, front + 0.02], m: 'screen' }, ctx, torso);
  rig.screen.userData.setColor(SCREEN.ok);
  prim({ g: 'sph', s: [0.02], p: [0.1, body.h * 0.5 + 0.04, front + 0.02], m: 'accent' }, ctx, torso);
  prim({ g: 'sph', s: [0.02], p: [0.1, body.h * 0.5 - 0.04, front + 0.02], m: 'gold' }, ctx, torso);
  prim({ g: 'rbox', s: [0.34, 0.38, 0.16, 0.05], p: [0, body.h * 0.5, back], m: 'dark' }, ctx, torso);
  prim({ g: 'sph', s: [0.03], p: [0, body.h * 0.6, back - 0.08], m: 'bulb', name: 'bulb' }, ctx, torso);
  prim({ g: 'cyl', s: [0.03, 0.03, 0.2, 8], p: [-0.1, body.h * 0.62, back - 0.02], r: [0.3, 0, 0], m: 'metalDark' }, ctx, torso);
  prim({ g: 'cyl', s: [0.09, 0.1, 0.09, 24], p: [0, body.h + 0.02, 0], m: 'dark' }, ctx, torso);
  prim({ g: 'torus', s: [0.12, 0.02, 8, 24], p: [0, body.h + 0.05, 0], r: [Math.PI / 2, 0, 0], m: 'accent' }, ctx, torso);

  // arms: shoulder pad, ball joint, upper arm with an accent sleeve stripe, elbow, hand
  const shoulderY = body.h * 0.8;
  rig.arms = [-1, 1].map((sgn) => {
    const g = new THREE.Group(); g.position.set(sgn * (body.w + 0.07), shoulderY, 0); torso.add(g);
    prim({ g: 'sph', s: [0.095], m: 'light' }, ctx, g);
    prim({ g: 'sph', s: [0.15, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2], p: [0, 0.03, 0], sc: [1, 0.55, 1], m: 'accent' }, ctx, g);
    prim({ g: 'capsule', s: [0.065, 0.3], p: [0, -ARM_LEN / 2 + 0.02, 0], m: 'dark' }, ctx, g);
    prim({ g: 'torus', s: [0.072, 0.02, 8, 20], p: [0, -0.15, 0], r: [Math.PI / 2, 0, 0], m: 'accent' }, ctx, g);
    prim({ g: 'sph', s: [0.075], p: [0, -0.27, 0], m: 'light' }, ctx, g);
    const hand = new THREE.Group(); hand.position.y = -ARM_LEN; g.add(hand);
    prim({ g: 'sph', s: [0.105], p: [0, 0, 0], m: 'light' }, ctx, hand);
    prim({ g: 'torus', s: [0.09, 0.022, 8, 20], p: [0, 0.07, 0], r: [Math.PI / 2, 0, 0], m: 'dark' }, ctx, hand);
    g.userData.hand = hand; return g;
  });
  rig.handL = rig.arms[0].userData.hand; rig.handR = rig.arms[1].userData.hand;
  rig.toolR = build(TOOLS[d.tool] || [], ctx, rig.handR);
  rig.toolL = build(TOOLS[d.toolL] || [], ctx, rig.handL);

  // head: shell, visor, eyes, ear discs, mouth grille, stripe or fin, antenna, hat
  const neck = new THREE.Group(); neck.position.y = body.h + 0.05; torso.add(neck);
  const headG = new THREE.Group(); headG.position.y = 0.02; neck.add(headG); rig.headG = headG;
  build(head.specs, ctx, headG);
  rig.eyes = [-1, 1].map((sgn) => { const e = prim({ g: 'sph', s: [0.055, 20, 14], p: [sgn * head.eyeDX, head.eyeY, head.eyeZ + 0.045], sc: [1.35, 1, 0.55], m: 'screen' }, ctx, headG); e.userData.setColor(EYE.ok); return e; });
  for (const sgn of [-1, 1]) { prim({ g: 'cyl', s: [0.075, 0.075, 0.05, 20], p: [sgn * head.earX, head.earY, 0], r: [0, 0, Math.PI / 2], m: 'accent' }, ctx, headG); prim({ g: 'cyl', s: [0.04, 0.04, 0.03, 12], p: [sgn * (head.earX + 0.03), head.earY, 0], r: [0, 0, Math.PI / 2], m: 'dark' }, ctx, headG); }
  if (head.grille) for (const gx of [-0.06, 0, 0.06]) prim({ g: 'rbox', s: [0.028, 0.055, 0.03, 0.008], p: [gx, head.eyeY - 0.13, head.eyeZ - 0.01], m: 'dark' }, ctx, headG);
  if (head.stripe && d.hat === 'none') prim({ g: 'rbox', s: [0.12, 0.03, 0.42, 0.01], p: [0, head.h - 0.01, 0], m: 'accent' }, ctx, headG);
  if (head.fin && d.hat === 'none') prim({ g: 'rbox', s: [0.03, 0.12, 0.28, 0.01], p: [0, head.h - 0.02, -0.02], m: 'accent' }, ctx, headG);
  const top = new THREE.Group(); top.position.y = head.h; headG.add(top);
  build(ANTENNAS[d.antenna] || [], ctx, top);
  if (d.hat === 'glasses') {
    for (const sgn of [-1, 1]) prim({ g: 'torus', s: [0.085, 0.014, 10, 28], p: [sgn * head.eyeDX, head.eyeY, head.eyeZ + 0.075], m: 'dark' }, ctx, headG);
    prim({ g: 'cyl', s: [0.01, 0.01, 0.08, 8], p: [0, head.eyeY, head.eyeZ + 0.075], r: [0, 0, Math.PI / 2], m: 'dark' }, ctx, headG);
  } else build(HATS[d.hat] || [], ctx, top);

  // outfit
  const targets = { torso, head: headG, top, armL: rig.arms[0], armR: rig.arms[1] };
  for (const spec of (OUTFITS[designKey] ? OUTFITS[designKey](b) : [])) prim(spec, ctx, targets[spec.at] || torso);

  ctx.isProp = true; rig.props = build(props ? (PROPS[d.prop] || []) : [], ctx, root); ctx.isProp = false;

  const hit = new THREE.Mesh(G('hit', () => new THREE.BoxGeometry(0.95, 1.9, 0.9)), HIT_MAT); hit.position.y = 0.95; root.add(hit); rig.hit = hit;
  hit.userData.rig = rig;
  return rig;
}
function restPose() { return { sL: { x: 0.08, z: -0.12 }, sR: { x: -0.08, z: 0.12 }, head: { x: 0, y: 0, z: 0 }, toolR: { x: 0, y: 0, z: 0 }, toolL: { x: 0, y: 0, z: 0 }, lean: 0, yaw: 0, hip: 0, breathe: 0 }; }

// ---------- palette / health application ----------
export function applyPalette(rig, pal) { for (const o of rig.parts) o.userData.setColor(pal[o.userData.role]); }
export function applyHealth(rig, health) {
  if (rig.health === health) return;
  rig.health = health;
  applyPalette(rig, health === 'off' ? GREY : health === 'idle' ? mutedPalette(rig.pal.hex) : rig.pal);
  setEyes(rig, rig.dimmed);
  rig.screen.userData.setColor(SCREEN[health]);
}
/** Docked robots rest with dimmed eyes. */
export function setEyes(rig, dimmed) {
  rig.dimmed = !!dimmed;
  const c = dimmed ? mix(EYE[rig.health], '#000000', 0.6) : EYE[rig.health];
  for (const e of rig.eyes) e.userData.setColor(c);
}

// ---------- houses, docks, stations ----------
// Architectural styles share one material set (plaster, stone, brick, wood, metal, glass); the district hue only paints roofs, signs and shutters.
export const HOUSES = {
  smith: { style: 'forge', glyph: '🔨' }, mechanic: { style: 'garage', glyph: '🔧' }, driller: { style: 'depot', glyph: '🛠️' }, welder: { style: 'foundry', glyph: '🔥' },
  coder: { style: 'office', glyph: '💻' }, mailer: { style: 'postoffice', glyph: '✉️' }, broadcaster: { style: 'tower', glyph: '📣' }, professor: { style: 'school', glyph: '🎓' },
  cashier: { style: 'shop', glyph: '💰' }, operator: { style: 'callcenter', glyph: '☎️' }, cameraman: { style: 'studio', glyph: '🎬' }, scheduler: { style: 'clocktower', glyph: '📅' },
  librarian: { style: 'library', glyph: '📚' }, inspector: { style: 'agency', glyph: '🔍' }, accountant: { style: 'bank', glyph: '💵' }, gardener: { style: 'greenhouse', glyph: '🌱' },
  painter: { style: 'atelier', glyph: '🎨' }, janitor: { style: 'shed', glyph: '🧹' }, miner: { style: 'mine', glyph: '⛏️' }, singer: { style: 'stage', glyph: '🎤' },
  critic: { style: 'theater', glyph: '⭐' }, drummer: { style: 'musichall', glyph: '🥁' },
};
export const HOUSE_W = 3.2, HOUSE_D = 2.1;
const WINDOW_LIT = '#ffd68a', WINDOW_DIM = '#7f9dc4';
const STYLES = {
  forge:      { wall: 'stone', roof: 'gable', H: 1.7, extras: ['frames', 'chimneyBig', 'lantern', 'step', 'woodpile'] },
  garage:     { wall: 'metal', roof: 'flat', H: 1.8, extras: ['rolldoor', 'tank', 'lamp'] },
  depot:      { wall: 'metal', roof: 'flat', H: 1.8, extras: ['rolldoor', 'stripes', 'cone'] },
  foundry:    { wall: 'brick', roof: 'flat', H: 1.9, extras: ['frames', 'chimneyBig', 'tank', 'step'] },
  office:     { wall: 'plaster', roof: 'flat', H: 2.0, extras: ['windowband', 'antenna', 'step', 'planterSmall'] },
  postoffice: { wall: 'brick', roof: 'gable', H: 1.7, extras: ['frames', 'shutters', 'awning', 'mailbox', 'step'] },
  tower:      { wall: 'stone', roof: 'dome', H: 2.9, shape: 'round', extras: ['dish', 'ring', 'lantern', 'step'] },
  school:     { wall: 'brick', roof: 'gable', H: 1.8, extras: ['frames', 'bell', 'step', 'lantern'] },
  shop:       { wall: 'wood', roof: 'flat', H: 1.7, extras: ['frames', 'awning', 'crate', 'step'] },
  callcenter: { wall: 'plaster', roof: 'flat', H: 1.9, extras: ['windowband', 'antenna', 'lamp', 'step'] },
  studio:     { wall: 'plaster', roof: 'round', H: 1.8, extras: ['frames', 'spotlight', 'clapper', 'step'] },
  clocktower: { wall: 'plaster', roof: 'gable', H: 2.9, W: 2.4, extras: ['clock', 'frames', 'lantern', 'step', 'beams'] },
  library:    { wall: 'brick', roof: 'gable', H: 1.9, extras: ['columns', 'frames', 'step', 'lantern'] },
  agency:     { wall: 'wood', roof: 'flat', H: 1.7, extras: ['frames', 'lamp', 'step', 'blind'] },
  bank:       { wall: 'stone', roof: 'flat', H: 2.0, extras: ['columns', 'pediment', 'frames', 'step'] },
  greenhouse: { wall: 'glass', roof: 'gable', H: 1.7, extras: ['planter', 'step', 'frameGlass'] },
  atelier:    { wall: 'plaster', roof: 'gable', H: 1.7, extras: ['frames', 'skylight', 'cans', 'step', 'beams'] },
  shed:       { wall: 'wood', roof: 'gable', H: 1.6, extras: ['frames', 'broom', 'step', 'bucket'] },
  mine:       { wall: 'stone', roof: 'round', H: 1.7, extras: ['beam', 'cart', 'lamp'] },
  stage:      { wall: 'plaster', roof: 'dome', H: 1.8, extras: ['curtains', 'spotlight', 'step', 'frames'] },
  theater:    { wall: 'plaster', roof: 'dome', H: 1.9, extras: ['marquee', 'star', 'step', 'frames'] },
  musichall:  { wall: 'wood', roof: 'round', H: 1.8, extras: ['drumsign', 'frames', 'step', 'lantern'] },
};
const WALL_MAT = { plaster: 'plaster', stone: 'stone', wood: 'wood', brick: 'brick', metal: 'metal', glass: 'glass' };
function roofSpecs(kind, H, W, D) {
  const y = H;
  switch (kind) {
    case 'gable': return [{ g: 'rbox', s: [W + 0.5, 0.12, D * 0.74, 0.02], p: [0, y + 0.42, -D * 0.28], r: [0.62, 0, 0], m: 'accent2' }, { g: 'rbox', s: [W + 0.5, 0.12, D * 0.74, 0.02], p: [0, y + 0.42, D * 0.28], r: [-0.62, 0, 0], m: 'accent2' }, { g: 'rbox', s: [W + 0.52, 0.16, 0.34, 0.04], p: [0, y + 0.78, 0], m: 'dark' }, { g: 'box', s: [W, 0.9, D - 0.1], p: [0, y + 0.3, 0], m: 'plaster' }];
    case 'flat': return [{ g: 'rbox', s: [W + 0.3, 0.22, D + 0.3, 0.05], p: [0, y + 0.1, 0], m: 'accent2' }, { g: 'rbox', s: [W + 0.4, 0.1, D + 0.4, 0.03], p: [0, y + 0.25, 0], m: 'dark' }];
    case 'dome': return [{ g: 'sph', s: [W * 0.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2], p: [0, y, 0], sc: [1, 0.75, D / W], m: 'accent2' }, { g: 'torus', s: [W * 0.49, 0.06, 10, 40], p: [0, y + 0.02, 0], r: [Math.PI / 2, 0, 0], sc: [1, D / W, 1], m: 'dark' }, { g: 'sph', s: [0.12], p: [0, y + W * 0.38, 0], m: 'gold' }];
    case 'round': return [{ g: 'cyl', s: [D * 0.55, D * 0.55, W + 0.3, 28], p: [0, y, 0], r: [0, 0, Math.PI / 2], sc: [1, 0.55, 1], m: 'accent2' }, { g: 'box', s: [W + 0.32, 0.5, D * 0.98], p: [0, y - 0.25, 0], m: 'dark' }];
  }
  return [];
}
function extraSpecs(name, H, W, D) {
  const f = D / 2, wx = W / 2;
  switch (name) {
    case 'frames': return [-1, 1].flatMap((sx) => [{ g: 'rbox', s: [0.58, 0.58, 0.06, 0.02], p: [sx * (wx - 0.7), H * 0.62, f + 0.02], m: 'white' }, { g: 'rbox', s: [0.46, 0.46, 0.08, 0.04], p: [sx * (wx - 0.7), H * 0.62, f + 0.06], m: 'screen', name: 'window' }, { g: 'rbox', s: [0.64, 0.05, 0.16, 0.01], p: [sx * (wx - 0.7), H * 0.62 - 0.32, f + 0.08], m: 'white' }, { g: 'box', s: [0.02, 0.44, 0.02], p: [sx * (wx - 0.7), H * 0.62, f + 0.1], m: 'white' }]);
    case 'frameGlass': return [{ g: 'rbox', s: [W + 0.06, 0.1, D + 0.06, 0.02], p: [0, H, 0], m: 'dark' }, { g: 'box', s: [0.06, H, 0.06], p: [-wx + 0.03, H / 2, f - 0.03], m: 'dark' }, { g: 'box', s: [0.06, H, 0.06], p: [wx - 0.03, H / 2, f - 0.03], m: 'dark' }, { g: 'box', s: [W, 0.06, 0.06], p: [0, H * 0.55, f], m: 'dark' }];
    case 'shutters': return [-1, 1].flatMap((sx) => [{ g: 'rbox', s: [0.16, 0.56, 0.05, 0.01], p: [sx * (wx - 0.7) - sx * 0.4, H * 0.62, f + 0.03], m: 'accent2' }, { g: 'rbox', s: [0.16, 0.56, 0.05, 0.01], p: [sx * (wx - 0.7) + sx * 0.4, H * 0.62, f + 0.03], m: 'accent2' }]);
    case 'windowband': return [{ g: 'rbox', s: [W - 0.6, 0.55, 0.06, 0.02], p: [0, H * 0.62, f + 0.02], m: 'white' }, { g: 'rbox', s: [W - 0.72, 0.43, 0.08, 0.04], p: [0, H * 0.62, f + 0.06], m: 'screen', name: 'window' }, { g: 'box', s: [0.02, 0.43, 0.02], p: [-0.45, H * 0.62, f + 0.1], m: 'white' }, { g: 'box', s: [0.02, 0.43, 0.02], p: [0.45, H * 0.62, f + 0.1], m: 'white' }];
    case 'lantern': return [{ g: 'box', s: [0.05, 0.05, 0.3], p: [0.62, H * 0.75, f + 0.15], m: 'dark' }, { g: 'rbox', s: [0.14, 0.2, 0.14, 0.02], p: [0.62, H * 0.75 - 0.15, f + 0.3], m: 'dark' }, { g: 'sph', s: [0.055], p: [0.62, H * 0.75 - 0.15, f + 0.3], m: 'lantern', name: 'lantern' }];
    case 'lamp': return [{ g: 'cyl', s: [0.04, 0.05, 1.5, 10], p: [wx + 0.45, 0.75, f + 0.45], m: 'dark' }, { g: 'rbox', s: [0.22, 0.22, 0.22, 0.03], p: [wx + 0.45, 1.6, f + 0.45], m: 'dark' }, { g: 'sph', s: [0.09], p: [wx + 0.45, 1.6, f + 0.45], m: 'lantern', name: 'lantern' }];
    case 'step': return [{ g: 'rbox', s: [1.1, 0.1, 0.5, 0.03], p: [0, 0.05, f + 0.35], m: 'stone' }, { g: 'rbox', s: [0.9, 0.08, 0.34, 0.02], p: [0, 0.14, f + 0.24], m: 'stone' }];
    case 'beams': return [{ g: 'box', s: [0.08, H * 0.75, 0.04], p: [-wx + 0.35, H * 0.5, f + 0.02], r: [0, 0, 0.45], m: 'woodDark' }, { g: 'box', s: [0.08, H * 0.75, 0.04], p: [wx - 0.35, H * 0.5, f + 0.02], r: [0, 0, -0.45], m: 'woodDark' }, { g: 'box', s: [W, 0.08, 0.04], p: [0, H * 0.94, f + 0.02], m: 'woodDark' }, { g: 'box', s: [0.08, H, 0.04], p: [-wx + 0.05, H * 0.5, f + 0.02], m: 'woodDark' }, { g: 'box', s: [0.08, H, 0.04], p: [wx - 0.05, H * 0.5, f + 0.02], m: 'woodDark' }];
    case 'chimneyBig': return [{ g: 'rbox', s: [0.6, 1.4, 0.6, 0.04], p: [wx - 0.7, H + 0.5, -0.3], m: 'stone', name: 'chimney' }, { g: 'rbox', s: [0.72, 0.14, 0.72, 0.02], p: [wx - 0.7, H + 1.2, -0.3], m: 'dark' }];
    case 'tank': return [{ g: 'cyl', s: [0.36, 0.36, 1.5, 24], p: [-wx - 0.55, 0.85, 0.3], m: 'metal' }, { g: 'sph', s: [0.36], p: [-wx - 0.55, 1.6, 0.3], m: 'metal' }, { g: 'torus', s: [0.37, 0.03, 8, 28], p: [-wx - 0.55, 1.1, 0.3], r: [Math.PI / 2, 0, 0], m: 'metalDark' }, { g: 'rbox', s: [0.9, 0.1, 0.9, 0.02], p: [-wx - 0.55, 0.08, 0.3], m: 'dark' }];
    case 'antenna': return [{ g: 'cyl', s: [0.03, 0.04, 1.3, 10], p: [wx - 0.5, H + 0.75, -0.5], m: 'dark' }, { g: 'sph', s: [0.09], p: [wx - 0.5, H + 1.43, -0.5], m: 'screen', name: 'beacon' }, { g: 'box', s: [0.5, 0.02, 0.02], p: [wx - 0.5, H + 1.1, -0.5], m: 'dark' }];
    case 'dish': return [{ g: 'cyl', s: [0.06, 0.06, 0.5, 10], p: [0, H + W * 0.35 + 0.2, -0.2], m: 'dark' }, { g: 'cyl', s: [0.7, 0.16, 0.22, 28], p: [0, H + W * 0.35 + 0.55, -0.1], r: [-0.75, 0, 0], m: 'metal' }, { g: 'sph', s: [0.07], p: [0, H + W * 0.35 + 0.75, 0.12], m: 'screen', name: 'beacon' }];
    case 'ring': return [{ g: 'torus', s: [W * 0.52, 0.05, 10, 40], p: [0, H * 0.45, 0], r: [Math.PI / 2, 0, 0], m: 'accent2' }, { g: 'torus', s: [W * 0.52, 0.05, 10, 40], p: [0, H * 0.8, 0], r: [Math.PI / 2, 0, 0], m: 'accent2' }];
    case 'awning': return [{ g: 'rbox', s: [1.9, 0.06, 0.9, 0.02], p: [0, H * 0.78, f + 0.45], r: [0.32, 0, 0], m: 'accent' }, ...[-0.6, 0, 0.6].map((x) => ({ g: 'rbox', s: [0.22, 0.07, 0.92, 0.01], p: [x, H * 0.78, f + 0.45], r: [0.32, 0, 0], m: 'white' })), { g: 'cyl', s: [0.03, 0.03, H * 0.7, 8], p: [-0.9, H * 0.4, f + 0.86], m: 'dark' }, { g: 'cyl', s: [0.03, 0.03, H * 0.7, 8], p: [0.9, H * 0.4, f + 0.86], m: 'dark' }];
    case 'columns': return [{ g: 'cyl', s: [0.14, 0.16, H, 20], p: [-wx + 0.35, H / 2, f + 0.3], m: 'plaster' }, { g: 'cyl', s: [0.14, 0.16, H, 20], p: [wx - 0.35, H / 2, f + 0.3], m: 'plaster' }, { g: 'rbox', s: [0.4, 0.08, 0.4, 0.01], p: [-wx + 0.35, H - 0.02, f + 0.3], m: 'plaster' }, { g: 'rbox', s: [0.4, 0.08, 0.4, 0.01], p: [wx - 0.35, H - 0.02, f + 0.3], m: 'plaster' }, { g: 'rbox', s: [W, 0.16, 0.6, 0.02], p: [0, H + 0.02, f + 0.3], m: 'plaster' }];
    case 'pediment': return [{ g: 'cone', s: [W * 0.62, 0.55, 4], p: [0, H + 0.36, f + 0.3], r: [0, Math.PI / 4, 0], sc: [1, 1, 0.32], m: 'plaster' }];
    case 'bell': return [{ g: 'rbox', s: [0.7, 0.8, 0.6, 0.06], p: [0, H + 1.1, 0], m: 'plaster' }, { g: 'sph', s: [0.15], p: [0, H + 1.05, 0.31], m: 'gold' }, { g: 'cone', s: [0.55, 0.5, 4], p: [0, H + 1.72, 0], r: [0, Math.PI / 4, 0], m: 'accent2' }];
    case 'spotlight': return [{ g: 'cyl', s: [0.04, 0.05, 1.7, 10], p: [wx + 0.4, 0.85, f + 0.4], m: 'dark' }, { g: 'cyl', s: [0.2, 0.12, 0.3, 20], p: [wx + 0.4, 1.8, f + 0.28], r: [0.9, 0, 0], m: 'dark' }, { g: 'sph', s: [0.12], p: [wx + 0.4, 1.72, f + 0.4], m: 'screen', name: 'beacon' }];
    case 'clock': return [{ g: 'cyl', s: [0.42, 0.42, 0.08, 32], p: [0, H * 0.72, f + 0.04], r: [Math.PI / 2, 0, 0], m: 'white' }, { g: 'torus', s: [0.42, 0.035, 8, 32], p: [0, H * 0.72, f + 0.06], m: 'dark' }, { g: 'box', s: [0.05, 0.3, 0.02], p: [0, H * 0.72 + 0.12, f + 0.1], m: 'dark' }, { g: 'box', s: [0.22, 0.05, 0.02], p: [0.09, H * 0.72, f + 0.1], m: 'dark' }, { g: 'sph', s: [0.04], p: [0, H * 0.72, f + 0.11], m: 'gold' }];
    case 'mailbox': return [{ g: 'cyl', s: [0.04, 0.04, 0.8, 8], p: [wx + 0.45, 0.4, f + 0.3], m: 'dark' }, { g: 'rbox', s: [0.34, 0.42, 0.34, 0.06], p: [wx + 0.45, 0.95, f + 0.3], m: 'accent' }, { g: 'box', s: [0.26, 0.03, 0.05], p: [wx + 0.45, 1.02, f + 0.48], m: 'white' }];
    case 'star': return [{ g: 'star', s: [0.45, 0.19, 0.1], p: [0, H + W * 0.38 + 0.45, 0], m: 'gold', name: 'star' }, { g: 'cyl', s: [0.03, 0.03, 0.5, 8], p: [0, H + W * 0.38 + 0.12, 0], m: 'dark' }];
    case 'skylight': return [{ g: 'rbox', s: [1.3, 0.08, 0.9, 0.02], p: [0, H + 0.36, 0.5], r: [-0.62, 0, 0], m: 'glass' }, { g: 'rbox', s: [1.36, 0.1, 0.96, 0.02], p: [0, H + 0.33, 0.5], r: [-0.62, 0, 0], m: 'dark' }];
    case 'planter': return [{ g: 'rbox', s: [1.4, 0.36, 0.42, 0.05], p: [0, 0.18, f + 0.5], m: 'terracotta' }, { g: 'sph', s: [0.22], p: [-0.4, 0.48, f + 0.5], m: 'leaf' }, { g: 'sph', s: [0.2], p: [0.05, 0.5, f + 0.5], m: 'leaf' }, { g: 'sph', s: [0.22], p: [0.45, 0.47, f + 0.5], m: 'leaf' }, { g: 'sph', s: [0.06], p: [0.05, 0.66, f + 0.57], m: 'red' }, { g: 'sph', s: [0.05], p: [-0.4, 0.66, f + 0.55], m: 'gold' }];
    case 'planterSmall': return [{ g: 'cyl', s: [0.14, 0.11, 0.24, 14], p: [-wx - 0.4, 0.12, f + 0.2], m: 'terracotta' }, { g: 'sph', s: [0.18], p: [-wx - 0.4, 0.38, f + 0.2], m: 'leaf' }];
    case 'rolldoor': return [{ g: 'rbox', s: [1.6, H * 0.72, 0.1, 0.04], p: [0, H * 0.37, f + 0.02], m: 'metalDark' }, ...[0.25, 0.5, 0.75].map((k) => ({ g: 'box', s: [1.5, 0.03, 0.12], p: [0, H * 0.72 * k, f + 0.05], m: 'dark' })), { g: 'rbox', s: [1.7, 0.12, 0.2, 0.02], p: [0, H * 0.75, f + 0.06], m: 'dark' }];
    case 'stripes': return [{ g: 'box', s: [0.8, 0.12, 0.05], p: [-wx + 0.5, H * 0.3, f + 0.03], m: 'gold' }, { g: 'box', s: [0.8, 0.12, 0.05], p: [-wx + 0.5, H * 0.5, f + 0.03], m: 'dark' }, { g: 'box', s: [0.8, 0.12, 0.05], p: [-wx + 0.5, H * 0.7, f + 0.03], m: 'gold' }];
    case 'cone': return [{ g: 'cone', s: [0.2, 0.5, 12], p: [wx + 0.5, 0.25, f + 0.4], m: 'red' }, { g: 'box', s: [0.45, 0.04, 0.45], p: [wx + 0.5, 0.02, f + 0.4], m: 'red' }, { g: 'torus', s: [0.13, 0.03, 6, 14], p: [wx + 0.5, 0.3, f + 0.4], r: [Math.PI / 2, 0, 0], m: 'white' }];
    case 'beam': return [{ g: 'rbox', s: [1.5, 0.2, 0.3, 0.02], p: [0, H * 0.82, f + 0.05], m: 'woodDark' }, { g: 'rbox', s: [0.2, H * 0.8, 0.3, 0.02], p: [-0.66, H * 0.4, f + 0.05], m: 'woodDark' }, { g: 'rbox', s: [0.2, H * 0.8, 0.3, 0.02], p: [0.66, H * 0.4, f + 0.05], m: 'woodDark' }, { g: 'rbox', s: [1.1, H * 0.7, 0.1, 0.05], p: [0, H * 0.38, f + 0.02], m: 'black' }];
    case 'cart': return [{ g: 'rbox', s: [0.7, 0.4, 0.45, 0.04], p: [wx + 0.6, 0.45, f + 0.2], m: 'woodDark' }, { g: 'cyl', s: [0.14, 0.14, 0.06, 16], p: [wx + 0.35, 0.16, f + 0.45], r: [Math.PI / 2, 0, 0], m: 'dark' }, { g: 'cyl', s: [0.14, 0.14, 0.06, 16], p: [wx + 0.85, 0.16, f + 0.45], r: [Math.PI / 2, 0, 0], m: 'dark' }, { g: 'dodeca', s: [0.16, 1], p: [wx + 0.5, 0.72, f + 0.2], m: 'grey' }, { g: 'dodeca', s: [0.12, 1], p: [wx + 0.75, 0.7, f + 0.1], m: 'gold' }];
    case 'curtains': return [-1, 1].map((sx) => ({ g: 'rbox', s: [0.34, 1.3, 0.12, 0.05], p: [sx * 0.62, 0.66, f + 0.04], m: 'red' })).concat([{ g: 'rbox', s: [1.6, 0.16, 0.16, 0.03], p: [0, 1.36, f + 0.04], m: 'gold' }]);
    case 'marquee': return [{ g: 'rbox', s: [2.0, 0.5, 0.14, 0.03], p: [0, H * 0.9, f + 0.12], m: 'white' }, { g: 'rbox', s: [2.06, 0.08, 0.16, 0.02], p: [0, H * 0.9 + 0.26, f + 0.12], m: 'accent' }, { g: 'rbox', s: [2.06, 0.08, 0.16, 0.02], p: [0, H * 0.9 - 0.26, f + 0.12], m: 'accent' }, ...[-0.8, -0.4, 0, 0.4, 0.8].map((x) => ({ g: 'sph', s: [0.04], p: [x, H * 0.9 + 0.26, f + 0.22], m: 'lantern' }))];
    case 'cans': return [{ g: 'cyl', s: [0.12, 0.12, 0.26, 16], p: [wx + 0.35, 0.13, f + 0.2], m: 'red' }, { g: 'cyl', s: [0.12, 0.12, 0.26, 16], p: [wx + 0.6, 0.13, f + 0.35], m: 'blue' }, { g: 'cyl', s: [0.12, 0.12, 0.26, 16], p: [wx + 0.45, 0.39, f + 0.28], m: 'gold' }];
    case 'broom': return [{ g: 'cyl', s: [0.025, 0.025, 1.3, 8], p: [-wx - 0.25, 0.65, f + 0.1], r: [0, 0, 0.22], m: 'wood' }, { g: 'rbox', s: [0.3, 0.2, 0.08, 0.02], p: [-wx - 0.12, 0.12, f + 0.1], m: 'straw' }];
    case 'bucket': return [{ g: 'cyl', s: [0.16, 0.13, 0.28, 16], p: [wx + 0.4, 0.14, f + 0.3], m: 'metal' }, { g: 'torus', s: [0.15, 0.015, 6, 16], p: [wx + 0.4, 0.3, f + 0.3], r: [0, Math.PI / 2, 0], m: 'metalDark' }];
    case 'drumsign': return [{ g: 'cyl', s: [0.32, 0.32, 0.18, 24], p: [wx - 0.6, H * 0.62, f + 0.1], r: [Math.PI / 2, 0, 0], m: 'red' }, { g: 'cyl', s: [0.33, 0.33, 0.02, 24], p: [wx - 0.6, H * 0.62, f + 0.2], r: [Math.PI / 2, 0, 0], m: 'paper' }];
    case 'crate': return [{ g: 'rbox', s: [0.5, 0.5, 0.5, 0.03], p: [wx + 0.45, 0.25, f + 0.15], m: 'wood' }, { g: 'rbox', s: [0.4, 0.4, 0.4, 0.03], p: [wx + 0.3, 0.7, f + 0.2], r: [0, 0.4, 0], m: 'wood' }];
    case 'woodpile': return [{ g: 'cyl', s: [0.1, 0.1, 0.7, 10], p: [-wx - 0.4, 0.1, 0.2], r: [Math.PI / 2, 0, 0], m: 'woodDark' }, { g: 'cyl', s: [0.1, 0.1, 0.7, 10], p: [-wx - 0.62, 0.1, 0.2], r: [Math.PI / 2, 0, 0], m: 'woodDark' }, { g: 'cyl', s: [0.1, 0.1, 0.7, 10], p: [-wx - 0.51, 0.27, 0.2], r: [Math.PI / 2, 0, 0], m: 'woodDark' }];
    case 'blind': return [{ g: 'rbox', s: [0.6, 0.3, 0.06, 0.01], p: [wx - 0.7, H * 0.62 + 0.14, f + 0.1], m: 'cream' }, ...[0, 1, 2].map((k) => ({ g: 'box', s: [0.56, 0.02, 0.02], p: [wx - 0.7, H * 0.62 + 0.24 - k * 0.09, f + 0.14], m: 'dark' }))];
  }
  return [];
}
/** A themed workshop for a district. Returns { group, named, glyph } — named.window / named.beacon / named.chimney / named.lantern / named.star. */
export function buildHouse(designKey, pal, sink, parent) {
  const h = HOUSES[designKey] || HOUSES.smith, st = STYLES[h.style] || STYLES.forge;
  const H = st.H, W = st.W || HOUSE_W, D = HOUSE_D;
  const named = {}; const ctx = { sink, pal, rig: STATIC, named, parts: [], isProp: false };
  const g = new THREE.Group(); parent.add(g);
  prim({ g: 'rbox', s: [W + 0.5, 0.12, D + 0.5, 0.03], p: [0, 0.06, 0], m: 'stone' }, ctx, g);
  if (st.shape === 'round') prim({ g: 'cyl', s: [W * 0.5, W * 0.52, H, 32], p: [0, H / 2, 0], sc: [1, 1, D / W], m: WALL_MAT[st.wall] }, ctx, g);
  else prim({ g: 'rbox', s: [W, H, D, 0.06], p: [0, H / 2, 0], m: WALL_MAT[st.wall] }, ctx, g);
  if (st.wall === 'brick') { for (let y = 0.35; y < H - 0.2; y += 0.45) prim({ g: 'box', s: [W + 0.02, 0.03, D + 0.02], p: [0, y, 0], m: 'plaster' }, ctx, g); }
  if (st.wall === 'wood') { for (let y = 0.3; y < H - 0.15; y += 0.32) prim({ g: 'box', s: [W + 0.02, 0.025, D + 0.02], p: [0, y, 0], m: 'woodDark' }, ctx, g); }
  if (st.wall === 'stone') { for (let y = 0.45; y < H - 0.2; y += 0.6) prim({ g: 'box', s: [W + 0.02, 0.035, D + 0.02], p: [0, y, 0], m: 'grey' }, ctx, g); }
  const extras = st.extras || [];
  if (!extras.includes('rolldoor') && !extras.includes('beam')) {
    prim({ g: 'rbox', s: [0.86, 1.26, 0.08, 0.05], p: [0, 0.63, D / 2 + 0.02], m: 'white' }, ctx, g);
    prim({ g: 'rbox', s: [0.72, 1.16, 0.1, 0.05], p: [0, 0.58, D / 2 + 0.06], m: 'woodDark' }, ctx, g);
    prim({ g: 'sph', s: [0.04], p: [0.24, 0.6, D / 2 + 0.13], m: 'gold' }, ctx, g);
    prim({ g: 'rbox', s: [0.3, 0.2, 0.04, 0.02], p: [0, 0.98, D / 2 + 0.12], m: 'screen', name: 'window' }, ctx, g).userData.setColor(WINDOW_DIM);
  }
  const sign = prim({ g: 'rbox', s: [1.5, 0.36, 0.1, 0.04], p: [0, Math.min(H - 0.15, 1.55), D / 2 + 0.1], m: 'screen', name: 'sign' }, ctx, g); sign.userData.setColor(pal.accent);
  prim({ g: 'rbox', s: [1.58, 0.44, 0.06, 0.02], p: [0, Math.min(H - 0.15, 1.55), D / 2 + 0.06], m: 'dark' }, ctx, g);
  build(roofSpecs(st.roof, H, W, D), ctx, g);
  for (const e of extras) build(extraSpecs(e, H, W, D), ctx, g);
  for (const w of named.window || []) w.userData.setColor(WINDOW_DIM);
  return { group: g, named, glyph: h.glyph, height: H + (st.roof === 'dome' ? W * 0.4 : st.roof === 'gable' ? 0.9 : 0.4) };
}
export function setHouseLit(house, lit) { for (const w of house.named.window || []) w.userData.setColor(lit ? WINDOW_LIT : WINDOW_DIM); }
/** Charging bay: pad + ring. Returns the ring placeholder so it can be lit. */
export function buildDock(pal, sink, parent, x, z) {
  const ctx = { sink, pal, rig: STATIC, named: {}, parts: [], isProp: false };
  prim({ g: 'cyl', s: [0.55, 0.6, 0.06, 32], p: [x, 0.03, z], m: 'stone' }, ctx, parent);
  const ring = prim({ g: 'torus', s: [0.5, 0.03, 8, 40], p: [x, 0.07, z], r: [Math.PI / 2, 0, 0], m: 'screen' }, ctx, parent);
  ring.userData.setColor(mix(pal.accent, '#000000', 0.55));
  return ring;
}
export function setDockLit(ring, pal, lit) { ring.userData.setColor(lit ? pal.accent : mix(pal.accent, '#000000', 0.55)); }
/** Workbench station: a mat plus the trade's prop, placed so a robot standing at (x, z) faces it. */
export function buildStation(designKey, pal, sink, parent, x, z) {
  const d = DESIGNS[designKey];
  const ctx = { sink, pal, rig: STATIC, named: {}, parts: [], isProp: true };
  const g = new THREE.Group(); g.position.set(x, 0, z); parent.add(g);
  prim({ g: 'rbox', s: [1.5, 0.05, 1.9, 0.04], p: [0, 0.025, 0.4], m: 'stone' }, ctx, g);
  build(PROPS[d.prop] || [], ctx, g);
  return g;
}

// ---------- animation ----------
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t = Math.max(0, Math.min(1, t)), t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const _v = new THREE.Vector3();
const _c = new THREE.Color();

function makeApi(ctx) {
  return {
    rig: null, u: 0, lastU: 0, dt: 0, ctx,
    cross(th) { const a = this.lastU, b = this.u; return b >= a ? (a < th && b >= th) : (a < th || b >= th); },
    anchor(kind, x = 0, y = 0, z = 0) {
      const r = this.rig;
      if (kind === 'tool' && typeof x === 'string') { const m = r.named[x] && r.named[x][0]; if (m) return m.getWorldPosition(_v.set(0, 0, 0)); x = 0; }
      if (kind === 'tool') { r.handR.getWorldPosition(_v); return _v; }
      if (kind === 'toolL') { r.handL.getWorldPosition(_v); return _v; }
      return r.root.localToWorld(_v.set(x, y, z));
    },
    spawn(kind, pos, n = 1, opts) { this.ctx.spawn(kind, pos, n, opts); },
    squash(s) { this.rig.squash = s; },
    sfx(k) { this.ctx.sfx(k); },
    spin(name, speed, axis = 'y') { const list = this.rig.named[name]; if (!list) return; for (const m of list) { if (axis === 'y') m.rotateY(this.dt * speed); else m.rotateZ(this.dt * speed); } },
    flash() { this.rig.flashT = 0.12; },
    screenFlicker() { const s = this.rig.named.screen; if (!s) return; s[0].userData.setColor('#' + _c.setHSL(0.6, 0.85, 0.45 + Math.random() * 0.2).getHexString()); },
  };
}

export const ACTIONS = {
  hammer: { period: 1.1, fn(T, u, a) { T.head.x = 0.35; T.sL.x = 0.3; T.sL.z = -0.25; if (u < 0.55) { const k = ease(u / 0.55); T.sR.x = lerp(-1.1, -2.4, k); T.toolR.x = lerp(1.15, 0.25, k); } else { const k = ease((u - 0.55) / 0.12); T.sR.x = lerp(-2.4, -1.1, k); T.toolR.x = lerp(0.25, 1.15, k); } if (a.cross(0.67)) { a.spawn('spark', a.anchor('root', 0.1, 0.55, 0.72), 8); a.squash(0.9); a.sfx('clank'); } } },
  wrench: { period: 0.9, fn(T, u, a) { T.sR.x = -1.35; T.head.x = 0.45; T.toolR.z = Math.sin(u * Math.PI * 2) * 0.7; T.sL.x = -1.2; T.sL.z = 0.4; if (a.cross(0.25) || a.cross(0.75)) a.spawn('spark', a.anchor('root', 0, 0.5, 0.78), 2); } },
  drill: { period: 0.5, fn(T, u, a) { T.sR.x = -1.4; T.head.x = 0.4; T.sL.x = -1.1; T.sL.z = 0.5; a.spin('bit', 40); T.hip = Math.sin(u * Math.PI * 6) * 0.012; if (a.cross(0.5)) a.spawn('dust', a.anchor('root', 0, 0.4, 0.78), 3); } },
  weld: { period: 0.6, fn(T, u, a) { T.sR.x = -1.15; T.sR.z = -0.15; T.head.x = 0.5; T.sL.x = -0.9; T.sL.z = 0.5; if (Math.random() < 0.5) a.spawn('sparkBlue', a.anchor('tool', 'tip'), 1); if (a.cross(0.5)) a.flash('tip'); } },
  type: { period: 0.25, fn(T, u, a) { T.sR.x = -1.0; T.sL.x = -1.0; T.sR.z = -0.25 + Math.sin(u * Math.PI * 2) * 0.12; T.sL.z = 0.25 - Math.sin(u * Math.PI * 2) * 0.12; T.head.x = 0.25; a.screenFlicker(); if (a.cross(0.5) && Math.random() < 0.25) a.spawn('code', a.anchor('root', 0, 0.95, 0.7), 1); } },
  mail: { period: 1.5, fn(T, u, a) { T.head.x = -0.1; T.sL.x = 0.2; if (u < 0.4) { const k = ease(u / 0.4); T.sR.x = lerp(-0.6, -2.6, k); T.sR.z = lerp(-0.1, -0.4, k); } else if (u < 0.55) { const k = ease((u - 0.4) / 0.15); T.sR.x = lerp(-2.6, -1.4, k); T.sR.z = lerp(-0.4, -0.1, k); } else { const k = ease((u - 0.55) / 0.45); T.sR.x = lerp(-1.4, -0.6, k); } if (a.cross(0.5)) a.spawn('envelope', a.anchor('tool'), 1); } },
  shout: { period: 1.0, fn(T, u, a) { T.sR.x = -2.35; T.sR.z = -0.35; T.head.x = -0.2 + Math.sin(u * Math.PI * 2) * 0.08; T.lean = -0.12; T.sL.x = -0.4; T.sL.z = 0.6; if (a.cross(0.1) || a.cross(0.6)) a.spawn('ring', a.anchor('tool', 'mouth'), 1); } },
  stamp: { period: 1.2, fn(T, u, a) { T.head.x = 0.4; T.sL.x = -1.0; T.sL.z = 0.5; if (u < 0.5) { const k = ease(u / 0.5); T.sR.x = lerp(-1.1, -1.9, k); } else { const k = ease((u - 0.5) / 0.15); T.sR.x = lerp(-1.9, -1.05, k); } if (a.cross(0.62)) { a.spawn('check', a.anchor('root', 0.05, 0.62, 0.78), 1); a.squash(0.94); } } },
  coins: { period: 1.0, fn(T, u, a) { T.head.x = 0.2; T.sL.x = -1.0; T.sL.z = 0.5; T.sR.x = -1.2 - Math.max(0, Math.sin(u * Math.PI * 2)) * 0.9; if (a.cross(0.2)) a.spawn('coin', a.anchor('tool'), 1); if (a.cross(0.7) && Math.random() < 0.5) a.spawn('dollar', a.anchor('root', 0, 0.7, 0.78), 1); } },
  call: { period: 1.3, fn(T, u, a) { T.sR.x = -2.3; T.sR.z = -0.75; T.head.z = 0.28; T.head.x = Math.sin(u * Math.PI * 4) * 0.06; T.sL.x = -0.8 + Math.sin(u * Math.PI * 2) * 0.4; T.sL.z = 0.5; if (a.cross(0.15)) a.spawn('ringSmall', a.anchor('tool'), 1); } },
  film: { period: 3.0, fn(T, u, a) { T.sR.x = -1.7; T.sR.z = -0.2; T.head.y = Math.sin(u * Math.PI * 2) * 0.5; T.yaw = Math.sin(u * Math.PI * 2) * 0.35; T.sL.x = -1.3; T.sL.z = 0.6; if (a.cross(0.5)) a.spawn('flash', a.anchor('tool', 'lens'), 1); } },
  schedule: { period: 1.2, fn(T, u, a) { T.sR.x = -1.6 + Math.max(0, Math.sin(u * Math.PI * 2)) * 0.5; T.sR.z = -0.5; T.head.x = 0.15; T.head.y = -0.3; T.sL.x = 0.2; if (a.cross(0.75)) a.spawn('page', a.anchor('root', 0.5, 1.1, 0.7), 1); } },
  read: { period: 2.0, fn(T, u, a) { T.sR.x = -1.35; T.sR.z = -0.3; T.sL.x = -1.35; T.sL.z = 0.3; T.head.x = 0.45 + Math.sin(u * Math.PI * 2) * 0.05; T.lean = 0.05; if (a.cross(0.5)) a.spawn('page', a.anchor('tool'), 1); } },
  inspect: { period: 1.8, fn(T, u, a) { T.sR.x = -1.4; T.sR.z = Math.sin(u * Math.PI * 2) * 0.6; T.head.y = Math.sin(u * Math.PI * 2) * 0.5; T.head.x = 0.25; T.sL.x = 0.3; if (a.cross(0.25) || a.cross(0.75)) a.spawn('sparkle', a.anchor('tool'), 2); } },
  calc: { period: 0.3, fn(T, u, a) { T.sR.x = -1.1; T.sR.z = -0.15 + Math.sin(u * Math.PI * 2) * 0.1; T.head.x = 0.35; T.sL.x = -0.9; T.sL.z = 0.35; if (a.cross(0.5) && Math.random() < 0.3) a.spawn('dollar', a.anchor('root', 0, 0.8, 0.7), 1); } },
  water: { period: 1.4, fn(T, u, a) { T.sR.x = -1.5; T.sR.z = -0.45; T.toolR.x = 0.7 + Math.sin(u * Math.PI * 2) * 0.15; T.head.x = 0.4; T.head.y = -0.35; T.sL.x = 0.2; if (Math.random() < 0.6) a.spawn('drop', a.anchor('tool', 'spout'), 1); } },
  paint: { period: 1.6, fn(T, u, a) { T.sR.x = -1.9 + Math.sin(u * Math.PI * 2) * 0.5; T.sR.z = -0.55; T.head.y = -0.4; T.head.x = -0.1; T.sL.x = 0.15; if (a.cross(0.25)) a.spawn('splat', a.anchor('root', 0.55, 0.95, 0.75), 1); } },
  sweep: { period: 1.6, fn(T, u, a) { T.sR.x = -1.0; T.sR.z = -0.2; T.sL.x = -1.3; T.sL.z = 0.25; T.yaw = Math.sin(u * Math.PI * 2) * 0.45; T.head.x = 0.35; if (a.cross(0.25) || a.cross(0.75)) a.spawn('dust', a.anchor('root', 0.3 * Math.sign(Math.cos(u * Math.PI * 2)), 0.1, 0.9), 2); } },
  pick: { period: 1.4, fn(T, u, a) { T.head.x = 0.3; if (u < 0.55) { const k = ease(u / 0.55); T.sR.x = lerp(-1.0, -2.6, k); T.toolR.x = lerp(1.0, 0.1, k); } else { const k = ease((u - 0.55) / 0.12); T.sR.x = lerp(-2.6, -1.0, k); T.toolR.x = lerp(0.1, 1.0, k); } T.sL.x = T.sR.x; T.sL.z = 0.35; T.sR.z = -0.35; if (a.cross(0.67)) { a.spawn('chip', a.anchor('root', 0.1, 0.55, 0.8), 6); a.squash(0.92); a.sfx('clank'); } } },
  sing: { period: 0.9, fn(T, u, a) { T.sR.x = -2.2; T.sR.z = -0.45; T.head.x = -0.15 + Math.sin(u * Math.PI * 2) * 0.1; T.head.z = Math.sin(u * Math.PI) * 0.12; T.sL.x = -1.6 + Math.sin(u * Math.PI * 2) * 0.5; T.sL.z = 0.8; T.lean = -0.05; if (a.cross(0.2) || a.cross(0.7)) a.spawn('note', a.anchor('tool'), 1); } },
  stars: { period: 1.1, fn(T, u, a) { T.sR.x = -2.0 + Math.sin(u * Math.PI * 2) * 0.35; T.sR.z = -0.4 + Math.cos(u * Math.PI * 2) * 0.45; T.head.x = -0.25; T.sL.x = 0.3; a.spin('star', 6, 'z'); if (a.cross(0.3) || a.cross(0.8)) a.spawn('star', a.anchor('tool', 'star'), 2); } },
  drum: { period: 0.5, fn(T, u, a) { T.head.x = 0.15 + Math.sin(u * Math.PI * 2) * 0.08; T.sR.x = -1.3 + Math.max(0, Math.sin(u * Math.PI * 2)) * 0.6; T.sL.x = -1.3 + Math.max(0, -Math.sin(u * Math.PI * 2)) * 0.6; T.sR.z = -0.35; T.sL.z = 0.35; if (a.cross(0.25) || a.cross(0.75)) a.spawn('ringSmall', a.anchor('root', 0, 0.45, 0.8), 1); } },
};

const apis = new WeakMap();
/** Per-frame update. mode: 'work' | 'rest' | 'broken' | 'off'. speed scales the action tempo. */
export function updateRig(rig, dt, t, mode, speed, ctx, reduced) {
  let api = apis.get(ctx); if (!api) { api = makeApi(ctx); apis.set(ctx, api); }
  const T = rig.tgt, R = restPose();
  Object.assign(T.sL, R.sL); Object.assign(T.sR, R.sR); Object.assign(T.head, R.head); Object.assign(T.toolR, R.toolR); Object.assign(T.toolL, R.toolL); T.lean = 0; T.yaw = 0; T.hip = 0;
  const amp = reduced ? 0.4 : 1;
  if (mode === 'work') {
    const A = ACTIONS[rig.design.action];
    rig.phase += dt * speed;
    const u = (rig.phase / A.period) % 1;
    api.rig = rig; api.u = u; api.lastU = rig.lastU; api.dt = dt;
    A.fn(T, u, api);
    rig.lastU = u;
  } else if (mode === 'broken') {
    T.sL.x = -2.3 + Math.sin(t * 9) * 0.1; T.sL.z = -0.5; T.sR.x = -2.3 - Math.sin(t * 9) * 0.1; T.sR.z = 0.5; T.head.y = Math.sin(t * 22) * 0.16 * amp; T.head.x = -0.15;
  } else if (mode === 'off') {
    T.head.x = 0.55; T.lean = 0.14; T.sL.x = 0.12; T.sR.x = -0.12;
  } else if (mode === 'walk') {
    const w = rig.walkPhase || 0;
    T.sL.x = Math.sin(w) * 0.55; T.sR.x = -Math.sin(w) * 0.55; T.sL.z = -0.1; T.sR.z = 0.1; T.head.x = 0.06; T.lean = 0.07;
  } else if (mode === 'dock') {
    T.sL.x = 0.16; T.sR.x = -0.16; T.sL.z = -0.12; T.sR.z = 0.12;
    T.head.x = 0.14 + Math.sin(t * 0.6 + rig.phase) * 0.03; T.head.y = Math.sin(t * 0.25 + rig.phase) * 0.28 * amp;
  } else {
    const ph = t * 0.9 + rig.phase;
    T.sL.x = 0.1 + Math.sin(ph) * 0.09 * amp; T.sR.x = -0.1 - Math.sin(ph) * 0.09 * amp;
    T.sL.z = -0.14 + Math.sin(ph * 0.7) * 0.03; T.sR.z = 0.14 - Math.sin(ph * 0.7) * 0.03;
    T.head.y = Math.sin(t * 0.45 + rig.phase) * 0.3 * amp; T.head.x = 0.04 + Math.sin(t * 0.8 + rig.phase * 2) * 0.04;
  }
  T.breathe = mode === 'off' ? 0 : Math.sin(t * 1.7 + rig.phase) * (mode === 'dock' ? 0.007 : 0.012) * amp;
  // smooth toward targets (critically damped feel)
  const k = 1 - Math.exp(-dt * 10), C = rig.cur;
  C.sL.x = lerp(C.sL.x, T.sL.x, k); C.sL.z = lerp(C.sL.z, T.sL.z, k); C.sR.x = lerp(C.sR.x, T.sR.x, k); C.sR.z = lerp(C.sR.z, T.sR.z, k);
  C.head.x = lerp(C.head.x, T.head.x, k); C.head.y = lerp(C.head.y, T.head.y, k); C.head.z = lerp(C.head.z, T.head.z, k);
  C.toolR.x = lerp(C.toolR.x, T.toolR.x, k); C.toolR.z = lerp(C.toolR.z, T.toolR.z, k); C.lean = lerp(C.lean, T.lean, k); C.yaw = lerp(C.yaw, T.yaw, k); C.hip = lerp(C.hip, T.hip, k * 2); C.breathe = T.breathe;
  rig.arms[0].rotation.set(C.sL.x, 0, C.sL.z); rig.arms[1].rotation.set(C.sR.x, 0, C.sR.z);
  rig.headG.rotation.set(C.head.x, C.head.y, C.head.z);
  rig.toolR.rotation.set(C.toolR.x, 0, C.toolR.z);
  rig.torso.rotation.set(C.lean, C.yaw, 0);
  rig.hip.position.x = C.hip;
  rig.squash = lerp(rig.squash, 1, 1 - Math.exp(-dt * 8));
  const sy = rig.squash + C.breathe, sxz = 1 / Math.sqrt(sy);
  rig.torso.scale.set(sxz, sy, sxz);
  // blink
  rig.blinkT -= dt;
  const closed = rig.health === 'off' || rig.blinkT < 0.1;
  for (const e of rig.eyes) e.scale.y = closed ? 0.12 : 1;
  if (rig.blinkT < 0) rig.blinkT = 2.5 + Math.random() * 3.5;
  // bulbs / lamp / flash
  const bulbs = rig.named.bulb || [];
  const on = mode === 'work' && Math.sin(t * 9 + rig.phase) > 0;
  if (on !== rig.bulbOn) { rig.bulbOn = on; for (const b of bulbs) b.userData.setColor(on ? BULB_ON : b.userData.baseHex); if (rig.named.lamp) for (const l of rig.named.lamp) l.userData.setColor(on ? LAMP_ON : l.userData.baseHex); }
  if (rig.flashT > 0) { rig.flashT -= dt; const tip = rig.named.tip && rig.named.tip[0]; if (tip) tip.scale.setScalar(rig.flashT > 0 ? 2.2 : 1); }
  if (rig.named.dish) for (const d of rig.named.dish) d.rotation.y += dt * (mode === 'work' ? 2.5 : 0.5);
}

/** Legs: walk cycle driven by the caller (phase in radians, amount 0..1). */
export function setLegs(rig, phase, amount) {
  rig.legs[0].rotation.x = Math.sin(phase) * 0.6 * amount;
  rig.legs[1].rotation.x = -Math.sin(phase) * 0.6 * amount;
}
