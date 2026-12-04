#!/usr/bin/env node
/* Zap Village: check data/snapshot.json.

   Loads the file the way the viewer does (JSON with a zaps array), checks every field the
   viewer reads, checks that the numbers add up, and checks that the counts quoted in
   README.md ("**N Zaps in M folders, using K apps**") match the data.

   Usage:  node scripts/check-data.mjs [path/to/snapshot.json]
   Exit code 1 if anything is wrong. No dependencies. */

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const file = resolve(ROOT, process.argv[2] || 'data/snapshot.json');
const problems = [];
const fail = (msg) => problems.push(msg);
const isStr = (v) => typeof v === 'string';
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isBool = (v) => typeof v === 'boolean';
const isIsoOrNull = (v) => v === null || (isStr(v) && !Number.isNaN(Date.parse(v)));
const isStrOrNull = (v) => v === null || isStr(v);

// Same entry check as js/game.js loadSnapshot()
const snap = JSON.parse(readFileSync(file, 'utf8'));
if (!snap || !Array.isArray(snap.zaps)) throw new Error('snapshot.json has no zaps array');

function need(obj, where, spec) {
  for (const [key, test] of Object.entries(spec)) {
    if (!(key in obj)) fail(`${where}: missing "${key}"`);
    else if (!test(obj[key])) fail(`${where}: bad "${key}" = ${JSON.stringify(obj[key])}`);
  }
}

need(snap, 'snapshot', { version: isNum, generated_at: isIsoOrNull, folders: Array.isArray, zaps: Array.isArray, summary: (v) => v && typeof v === 'object' });

const FOLDER = { id: isStr, name: isStr, kind: (v) => v === 'shared' || v === 'personal', zap_count: isNum, on: isNum, errors_24h: isNum, index: isNum };
const ZAP = {
  id: isNum, title: isStr, state: (v) => v === 'on' || v === 'off', on: isBool, paused: isBool,
  folder_id: isStr, folder_name: isStr, owner_id: (v) => v === null || isNum(v) || isStr(v), owner: isStr,
  trigger_app: isStr, apps: Array.isArray, step_count: isNum, steps: Array.isArray,
  last_live_at: isIsoOrNull, last_changed: isIsoOrNull, editor_url: isStr, history_url: isStr,
  health: (v) => ['ok', 'warn', 'error', 'idle', 'off'].includes(v), stats: (v) => v && typeof v === 'object', runs: Array.isArray,
};
const STATS = { last_run_at: isIsoOrNull, last_status: isStrOrNull, last_error_at: isIsoOrNull, last_error_message: isStrOrNull, runs_24h: isNum, errors_24h: isNum, success_24h: isNum, filtered_24h: isNum, runs_7d: isNum, errors_7d: isNum, known_runs: isNum };
const STEP = { app: isStr, type: (v) => ['read', 'write', 'search', 'search_or_write', 'filter'].includes(v) };
const RUN = {
  id: isStr, status: (v) => ['success', 'error', 'halted', 'filtered', 'delayed'].includes(v), start_time: isIsoOrNull, end_time: isIsoOrNull,
  duration_ms: (v) => v === null || isNum(v), tasks: (v) => v === null || isNum(v), message: isStrOrNull,
  failed_step: (v) => v === null || (v && isNum(v.index) && isStr(v.app)), steps_ok: (v) => v === null || isNum(v), steps_total: (v) => v === null || isNum(v), url: isStr,
};
const SUMMARY = { zaps: isNum, on: isNum, off: isNum, error_now: isNum, warn: isNum, idle: isNum, runs_24h: isNum, errors_24h: isNum, runs_in_window: isNum, oldest_run_in_window: isIsoOrNull };

const folderIds = new Map();
for (const f of snap.folders) {
  need(f, `folder ${f.id}`, FOLDER);
  if (folderIds.has(f.id)) fail(`folder ${f.id}: duplicate id`);
  folderIds.set(f.id, f);
}
const zapIds = new Set(), runIds = new Set();
for (const z of snap.zaps) {
  const w = `zap ${z.id}`;
  need(z, w, ZAP);
  if (zapIds.has(z.id)) fail(`${w}: duplicate id`); zapIds.add(z.id);
  const f = folderIds.get(z.folder_id);
  if (!f) fail(`${w}: folder_id ${z.folder_id} is not in folders`);
  else if (f.name !== z.folder_name) fail(`${w}: folder_name "${z.folder_name}" != "${f.name}"`);
  if (z.on !== (z.state === 'on')) fail(`${w}: on/state disagree`);
  if (z.stats) need(z.stats, `${w} stats`, STATS);
  (z.steps || []).forEach((s, i) => need(s, `${w} step ${i}`, STEP));
  if (z.step_count !== (z.steps || []).length) fail(`${w}: step_count ${z.step_count} != ${z.steps.length} steps`);
  if (z.steps && z.steps[0] && z.trigger_app !== z.steps[0].app) fail(`${w}: trigger_app is not the first step`);
  const stepApps = new Set((z.steps || []).map((s) => s.app));
  if (z.apps && (z.apps.length !== stepApps.size || z.apps.some((a) => !stepApps.has(a)))) fail(`${w}: apps do not match steps`);
  let prev = Infinity;
  for (const r of z.runs || []) {
    need(r, `${w} run ${r.id}`, RUN);
    if (runIds.has(r.id)) fail(`${w}: duplicate run id ${r.id}`); runIds.add(r.id);
    const t = Date.parse(r.start_time); if (t > prev) fail(`${w}: runs not newest first`); prev = t;
    if (r.failed_step && (r.failed_step.index < 0 || r.failed_step.index >= z.steps.length || z.steps[r.failed_step.index].app !== r.failed_step.app)) fail(`${w}: run ${r.id} failed_step does not point at a step`);
  }
  const s = z.stats || {};
  if (z.runs && z.runs[0] && s.last_run_at !== z.runs[0].start_time) fail(`${w}: stats.last_run_at is not the newest run`);
  if (s.errors_24h > s.runs_24h || s.success_24h + s.filtered_24h + s.errors_24h > s.runs_24h) fail(`${w}: 24h counts do not add up`);
  if (s.runs_24h > s.runs_7d || s.runs_7d > s.known_runs) fail(`${w}: runs_24h <= runs_7d <= known_runs broken`);
  // health must follow the rules in README.md
  const now = Date.parse(snap.generated_at);
  const expect = !z.on ? 'off' : s.last_status === 'error' ? 'error' : s.errors_24h > 0 ? 'warn' : (!s.last_run_at || now - Date.parse(s.last_run_at) >= 7 * 864e5) ? 'idle' : 'ok';
  if (z.health !== expect) fail(`${w}: health "${z.health}", rules say "${expect}"`);
}

// Folder totals
for (const f of snap.folders) {
  const mine = snap.zaps.filter((z) => z.folder_id === f.id);
  if (f.zap_count !== mine.length) fail(`folder ${f.id}: zap_count ${f.zap_count} != ${mine.length}`);
  if (f.on !== mine.filter((z) => z.on).length) fail(`folder ${f.id}: on count wrong`);
  if (f.errors_24h !== mine.reduce((a, z) => a + z.stats.errors_24h, 0)) fail(`folder ${f.id}: errors_24h wrong`);
  if (mine.length === 0) fail(`folder ${f.id}: empty`);
}
const idx = snap.folders.map((f) => f.index).sort((a, b) => a - b);
if (idx.some((v, i) => v !== i)) fail('folder index values are not 0..n-1');

// Summary
const sm = snap.summary; need(sm, 'summary', SUMMARY);
const count = (fn) => snap.zaps.filter(fn).length, sum = (k) => snap.zaps.reduce((a, z) => a + z.stats[k], 0);
const expectSummary = { zaps: snap.zaps.length, on: count((z) => z.on), off: count((z) => !z.on), error_now: count((z) => z.health === 'error'), warn: count((z) => z.health === 'warn'), idle: count((z) => z.health === 'idle'), runs_24h: sum('runs_24h'), errors_24h: sum('errors_24h'), runs_in_window: sum('known_runs') };
for (const [k, v] of Object.entries(expectSummary)) if (sm[k] !== v) fail(`summary.${k} = ${sm[k]}, data says ${v}`);

// README counts
const apps = new Set(snap.zaps.flatMap((z) => z.apps));
const readme = readFileSync(resolve(ROOT, 'README.md'), 'utf8');
const m = readme.match(/\*\*(\d+) Zaps in (\d+) folders, using (\d+) apps\*\*/);
if (!m) fail('README.md: sentence "**N Zaps in M folders, using K apps**" not found');
else {
  const [, rz, rf, ra] = m.map(Number);
  if (rz !== snap.zaps.length) fail(`README says ${rz} Zaps, data has ${snap.zaps.length}`);
  if (rf !== snap.folders.length) fail(`README says ${rf} folders, data has ${snap.folders.length}`);
  if (ra !== apps.size) fail(`README says ${ra} apps, data has ${apps.size}`);
}

console.log(`${file}`);
console.log(`${snap.zaps.length} zaps, ${snap.folders.length} folders, ${apps.size} apps, ${runIds.size} listed runs`);
console.log(`health: ${['ok', 'warn', 'error', 'idle', 'off'].map((h) => `${h} ${count((z) => z.health === h)}`).join(', ')}`);
if (problems.length) { console.log(`FAIL: ${problems.length} problem(s)`); for (const p of problems.slice(0, 50)) console.log('  - ' + p); process.exit(1); }
console.log('OK: schema, folder links, totals and README counts all match');
