#!/usr/bin/env node
/* Zap Village: make the demo data.

   Writes data/snapshot.json with fully invented data for a fictional online school.
   Nothing here is read from a real account: folder names, automation names, app mix,
   folder sizes and run histories all come from the tables and the random model below.
   The same seed always gives the same file.

   Usage:  node scripts/make-demo-data.mjs [--seed 4242] [--out data/snapshot.json]
   No dependencies; Node 18 or newer. */

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// ---------- settings ----------
const args = process.argv.slice(2);
const arg = (name, dflt) => { const i = args.indexOf(`--${name}`); return i >= 0 && args[i + 1] ? args[i + 1] : dflt; };
const SEED = Number(arg('seed', 4242));
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, arg('out', 'data/snapshot.json'));

const ZAP_COUNT = 87;                                  // total automations
const GENERATED_AT = Date.parse('2026-05-14T10:30:00Z'); // the snapshot's "now"
const WINDOW_DAYS = 10;                                // run history the "export" pretends to have collected
const RUNS_KEPT = 6;                                   // newest runs listed per automation
const HOUR = 3600e3, DAY = 24 * HOUR, MIN = 60e3;

// ---------- seeded random ----------
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry32(SEED);
const between = (a, b) => a + (b - a) * rnd();
const int = (a, b) => Math.floor(between(a, b + 1));
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const chance = (p) => rnd() < p;
const logUniform = (a, b) => Math.exp(between(Math.log(a), Math.log(b)));
function shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
function weighted(entries) { const total = entries.reduce((s, [, w]) => s + w, 0); let x = rnd() * total; for (const [v, w] of entries) { if ((x -= w) < 0) return v; } return entries[entries.length - 1][0]; }
const iso = (ms) => new Date(Math.round(ms)).toISOString();

// ---------- the fictional school's folders ----------
// Each folder: trigger options and action options. Title = "<trigger> → <action>".
// [label, app, step type]. App names are public products, used so the pipelines look real.
const T = (label, app, type = 'read') => ({ label, app, type });
const A = (label, app, type = 'write') => ({ label, app, type });

const FOLDERS = [
  { name: 'Enrollment', kind: 'shared', weight: 1.6,
    triggers: [T('New PayPal sale', 'PayPal'), T('Enrollment form sent', 'Jotform'), T('Student enrolled (LMS webhook)', 'Webhooks'), T('Scholarship approved', 'Airtable')],
    actions: [A('welcome email', 'Gmail'), A('add to Mailchimp audience', 'Mailchimp'), A('student record', 'Airtable', 'search_or_write'), A('CRM contact', 'Salesforce', 'search_or_write'), A('post in #new-students', 'Slack'), A('enrollment log row', 'Google Sheets')] },
  { name: 'Payments', kind: 'shared', weight: 1.0,
    triggers: [T('PayPal refund', 'PayPal'), T('Failed card charge', 'Webhooks'), T('New invoice', 'QuickBooks Online'), T('Payment plan due', 'Schedule')],
    actions: [A('accounting entry', 'QuickBooks Online'), A('reminder email', 'Gmail'), A('alert #finance', 'Slack'), A('ledger row', 'Google Sheets'), A('tag in Mailchimp', 'Mailchimp')] },
  { name: 'Course Content', kind: 'shared', weight: 1.3,
    triggers: [T('Lesson published (webhook)', 'Webhooks'), T('New file in Course Assets', 'Dropbox'), T('Content card moved to Ready', 'Trello'), T('Every Monday 7:00', 'Schedule')],
    actions: [A('lesson index row', 'Google Sheets'), A('copy to Google Drive', 'Google Drive'), A('notify instructors', 'Microsoft Teams'), A('release notes page', 'Notion'), A('review task', 'Asana')] },
  { name: 'Student Support', kind: 'shared', weight: 1.4,
    triggers: [T('Support email received', 'Gmail'), T('Help form sent', 'Jotform'), T('Discord help request', 'Discord'), T('SMS from student', 'Twilio')],
    actions: [A('support ticket', 'Zendesk'), A('triage card', 'Trello'), A('auto-reply', 'Gmail'), A('ping #support', 'Slack'), A('draft answer with AI', 'OpenAI'), A('case log row', 'Airtable')] },
  { name: 'Webinars', kind: 'shared', weight: 1.1,
    triggers: [T('Webinar registration', 'Eventbrite'), T('Webinar ended', 'Webhooks'), T('Webinar in 24 hours', 'Schedule')],
    actions: [A('reminder SMS', 'Twilio'), A('attendee row', 'Google Sheets'), A('replay email', 'Gmail'), A('add to Mailchimp audience', 'Mailchimp'), A('calendar invite', 'Google Calendar')] },
  { name: 'Class Scheduling', kind: 'shared', weight: 0.9,
    triggers: [T('New Google Calendar event', 'Google Calendar'), T('Tutor booked a slot', 'Webhooks'), T('Class cancelled', 'Google Calendar')],
    actions: [A('Outlook event for tutor', 'Microsoft Outlook'), A('class roster row', 'Airtable', 'search_or_write'), A('heads-up to students', 'Gmail'), A('post in #classes', 'Slack')] },
  { name: 'Surveys', kind: 'shared', weight: 0.8,
    triggers: [T('End-of-course survey', 'Google Forms'), T('Low rating received', 'Google Forms'), T('Feedback form sent', 'Jotform')],
    actions: [A('survey results row', 'Google Sheets'), A('follow-up task', 'Asana'), A('summary with AI', 'OpenAI'), A('flag in #feedback', 'Slack')] },
  { name: 'Instructor Tools', kind: 'shared', weight: 0.7,
    triggers: [T('Assignment uploaded', 'Dropbox'), T('Grade sheet updated', 'Google Sheets'), T('New Notion request', 'Notion')],
    actions: [A('grading task', 'Asana'), A('note to instructor', 'Microsoft Teams'), A('feedback doc', 'Google Docs'), A('archive to Google Drive', 'Google Drive')] },
  { name: 'Reporting', kind: 'shared', weight: 0.6,
    triggers: [T('Every day 6:00', 'Schedule'), T('Every Friday 16:00', 'Schedule'), T('Month closed', 'Schedule')],
    actions: [A('KPI digest to #team', 'Slack'), A('weekly report doc', 'Google Docs'), A('metrics row', 'Google Sheets'), A('export to Airtable', 'Airtable')] },
  { name: 'Newsletters', kind: 'shared', weight: 0.7,
    triggers: [T('New blog post (RSS)', 'RSS'), T('Newsletter sign-up', 'Webhooks'), T('Unsubscribe', 'Mailchimp')],
    actions: [A('Mailchimp campaign draft', 'Mailchimp'), A('subscriber row', 'Google Sheets'), A('CRM update', 'Salesforce', 'search_or_write')] },
  { name: 'Personal · Experiments', kind: 'personal', weight: 0.9,
    triggers: [T('Catch hook (test)', 'Webhooks'), T('Every hour', 'Schedule'), T('Starred email', 'Gmail')],
    actions: [A('try AI summary', 'OpenAI'), A('scratch row', 'Google Sheets'), A('DM to me', 'Slack'), A('Notion inbox page', 'Notion')] },
  { name: 'Personal · Inbox', kind: 'personal', weight: 0.5,
    triggers: [T('Email with attachment', 'Gmail'), T('Flagged Outlook email', 'Microsoft Outlook')],
    actions: [A('save to Dropbox', 'Dropbox'), A('to-do in Trello', 'Trello'), A('reading list page', 'Notion')] },
];

// Built-in helper steps that get sprinkled into pipelines.
const HELPERS = [
  ['Filter', 'filter', 0.35], ['Formatter', 'write', 0.3], ['Lookup Table', 'write', 0.08], ['Code', 'write', 0.12], ['Delay', 'write', 0.1], ['Paths', 'filter', 0.06],
];

// Error texts (the viewer already shows "Step N (App):" in front of them).
const ERRORS = [
  'The app returned "429 Too Many Requests". Try again later.',
  'Required field "email" is empty.',
  'The connected account needs to be reconnected (token expired).',
  'Record not found for the given ID.',
  'The app did not answer within 30 seconds.',
  'Invalid date "31/02" in field "start_time".',
  'Duplicate value for a field that must be unique.',
];
const CODE_ERROR = 'Script error: Cannot read properties of undefined (reading "name").';
const HELPER_APPS = new Set(['Filter', 'Formatter', 'Lookup Table', 'Delay', 'Paths']);
// Steps that can fail: actions and Code steps, never the trigger or a pure helper.
const failableSteps = (steps) => steps.map((s, i) => i).filter((i) => i > 0 && !HELPER_APPS.has(steps[i].app));

// ---------- folder sizes ----------
// Random split of ZAP_COUNT, scaled by each folder's weight, at least 2 per folder.
function splitSizes(n, folders) {
  const raw = folders.map((f) => f.weight * logUniform(0.45, 2.2));
  const sum = raw.reduce((a, b) => a + b, 0);
  const sizes = raw.map((r) => Math.max(2, Math.round((r / sum) * n)));
  while (sizes.reduce((a, b) => a + b, 0) > n) { const i = sizes.indexOf(Math.max(...sizes)); sizes[i]--; }
  while (sizes.reduce((a, b) => a + b, 0) < n) sizes[int(0, sizes.length - 1)]++;
  return sizes;
}

// ---------- one automation ----------
let nextZapId = 4100 + int(0, 50);
let runSeq = 0;
const now = GENERATED_AT, windowStart = now - WINDOW_DAYS * DAY;

function makePipeline(folder, usedTitles) {
  let trig, act, title, tries = 0;
  do {
    trig = pick(folder.triggers); act = pick(folder.actions);
    title = `${trig.label} → ${act.label}`;
  } while (usedTitles.has(title) && ++tries < 60);
  if (usedTitles.has(title)) { let k = 2; while (usedTitles.has(`${title} (v${k})`)) k++; title = `${title} (v${k})`; }
  usedTitles.add(title);
  const steps = [{ app: trig.app, type: trig.type }];
  for (const [app, type, p] of HELPERS) if (chance(p) && steps.length < 6) steps.push({ app, type });
  steps.push({ app: act.app, type: act.type });
  const extra = weighted([[0, 0.45], [1, 0.35], [2, 0.15], [3, 0.05]]);
  for (let i = 0; i < extra; i++) { const a = pick(folder.actions); steps.push({ app: a.app, type: a.type }); }
  // a helper placed before the first action reads better; keep order trigger → helpers → actions
  return { title, steps };
}

// Run rate model: runs per day, drawn from a few broad profiles.
function drawProfile(kind) {
  const p = weighted(kind === 'personal'
    ? [['dormant', 0.45], ['daily', 0.35], ['hourly', 0.15], ['busy', 0.05]]
    : [['dormant', 0.22], ['daily', 0.4], ['hourly', 0.26], ['busy', 0.12]]);
  const perDay = { dormant: () => logUniform(0.015, 0.12), daily: () => logUniform(0.3, 4), hourly: () => logUniform(5, 30), busy: () => logUniform(40, 220) }[p]();
  return { profile: p, perDay };
}

function simulateRuns(z, perDay, until) {
  // Poisson process backwards from `until`, with a day/night rhythm (school hours are busier).
  const times = [];
  let t = until;
  const startAt = windowStart - 60 * DAY; // look further back so dormant zaps can have an old last run
  while (t > startAt) {
    t -= (-Math.log(1 - rnd()) / perDay) * DAY;
    const hourUtc = new Date(t).getUTCHours();
    const busyHour = hourUtc >= 7 && hourUtc <= 20;
    if (!busyHour && chance(0.55)) continue; // thin out night-time runs
    if (t > startAt) times.push(t);
  }
  return times; // newest first
}

function makeRun(z, t, opts) {
  const n = z.steps.length;
  const hasFilter = z.steps.some((s) => s.type === 'filter');
  const hasDelay = z.steps.some((s) => s.app === 'Delay');
  let status = 'success';
  if (opts.forceError || chance(opts.errRate)) status = 'error';
  else if (hasFilter && chance(opts.filterRate)) status = 'filtered';
  else if (hasDelay && chance(0.25)) status = 'delayed';
  else if (chance(0.012)) status = 'halted';
  const durationMs = Math.round(logUniform(700, 9000) * (n / 3));
  const run = { id: `run-${String(++runSeq).padStart(6, '0')}`, status, start_time: iso(t), end_time: iso(t + durationMs), duration_ms: durationMs, tasks: 0, message: null, failed_step: null, steps_ok: null, steps_total: null, url: '#' };
  const actions = n - 1;
  if (status === 'success' || status === 'delayed') run.tasks = actions;
  else if (status === 'filtered' || status === 'halted') run.tasks = int(0, Math.max(0, Math.floor(actions / 2)));
  else {
    const idx = opts.failIndex ?? pick(failableSteps(z.steps));
    const app = z.steps[idx].app;
    run.failed_step = { index: idx, app, type: null };
    run.message = app === 'Code' ? CODE_ERROR : (opts.errorMsg || pick(ERRORS));
    run.tasks = Math.max(0, idx - 1);
    run.steps_ok = idx; run.steps_total = n;
  }
  return run;
}

function makeZap(folder, folderId, usedTitles) {
  const id = nextZapId; nextZapId += int(1, 9);
  const { title, steps } = makePipeline(folder, usedTitles);
  const on = !chance(folder.kind === 'personal' ? 0.3 : 0.06);
  const lastChanged = now - logUniform(0.5 * DAY, 300 * DAY);
  const { profile, perDay } = drawProfile(folder.kind);
  const broken = on && profile !== 'dormant' && chance(0.05);          // last run(s) failing right now
  const flaky = on && !broken && chance(0.15);                         // occasional errors
  const errRate = broken ? 0.3 : flaky ? between(0.01, 0.08) : between(0, 0.006);
  const filterRate = between(0.05, 0.6);
  const failIndex = pick(failableSteps(steps));
  const errorMsg = pick(ERRORS);

  // Off automations stopped running some time ago (or never ran).
  const neverOn = !on && chance(0.3);
  const offSince = on ? now : now - logUniform(1 * DAY, 120 * DAY);
  const times = neverOn ? [] : simulateRuns({ steps }, perDay, offSince);
  const brokenRuns = broken ? int(1, 4) : 0;
  const all = times.map((t, i) => makeRun({ steps }, t, { errRate, filterRate, forceError: i < brokenRuns, failIndex: chance(0.7) ? failIndex : undefined, errorMsg: chance(0.7) ? errorMsg : undefined }));

  const inWindow = all.filter((r) => Date.parse(r.start_time) >= windowStart);
  const since = (ms) => inWindow.filter((r) => Date.parse(r.start_time) >= now - ms);
  const r24 = since(DAY), r7 = since(7 * DAY);
  const last = all[0] || null;
  const lastErr = inWindow.find((r) => r.status === 'error') || null;
  const stats = {
    last_run_at: last ? last.start_time : null,
    last_status: last ? last.status : null,
    last_error_at: lastErr ? lastErr.start_time : null,
    last_error_message: lastErr ? lastErr.message : null,
    runs_24h: r24.length,
    errors_24h: r24.filter((r) => r.status === 'error').length,
    success_24h: r24.filter((r) => r.status === 'success').length,
    filtered_24h: r24.filter((r) => r.status === 'filtered').length,
    runs_7d: r7.length,
    errors_7d: r7.filter((r) => r.status === 'error').length,
    known_runs: inWindow.length,
  };
  let health;
  if (!on) health = 'off';
  else if (last && last.status === 'error') health = 'error';
  else if (stats.errors_24h > 0) health = 'warn';
  else if (!last || now - Date.parse(last.start_time) >= 7 * DAY) health = 'idle';
  else health = 'ok';

  const apps = [...new Set(steps.map((s) => s.app))];
  return {
    id, title,
    state: on ? 'on' : 'off', on, paused: !on,
    folder_id: folderId, folder_name: folder.name,
    owner_id: null, owner: '',
    trigger_app: steps[0].app, apps,
    step_count: steps.length, steps,
    last_live_at: neverOn ? null : iso(on ? lastChanged : Math.min(lastChanged, offSince)),
    last_changed: iso(lastChanged),
    editor_url: '#', history_url: '#',
    health, stats,
    runs: inWindow.slice(0, RUNS_KEPT),
    _all: inWindow,
  };
}

// ---------- build ----------
const sizes = splitSizes(ZAP_COUNT, FOLDERS);
const usedTitles = new Set();
const folders = [], zaps = [];
FOLDERS.forEach((f, i) => {
  const fid = `fld-${String(i + 1).padStart(2, '0')}`;
  const mine = Array.from({ length: sizes[i] }, () => makeZap(f, fid, usedTitles));
  zaps.push(...mine);
  folders.push({ id: fid, name: f.name, kind: f.kind, zap_count: mine.length, on: mine.filter((z) => z.on).length, errors_24h: mine.reduce((s, z) => s + z.stats.errors_24h, 0), index: i });
});
shuffle(zaps);

const allRuns = zaps.flatMap((z) => z._all);
const summary = {
  zaps: zaps.length,
  on: zaps.filter((z) => z.on).length,
  off: zaps.filter((z) => !z.on).length,
  error_now: zaps.filter((z) => z.health === 'error').length,
  warn: zaps.filter((z) => z.health === 'warn').length,
  idle: zaps.filter((z) => z.health === 'idle').length,
  runs_24h: zaps.reduce((s, z) => s + z.stats.runs_24h, 0),
  errors_24h: zaps.reduce((s, z) => s + z.stats.errors_24h, 0),
  runs_in_window: allRuns.length,
  oldest_run_in_window: allRuns.length ? iso(Math.min(...allRuns.map((r) => Date.parse(r.start_time)))) : null,
};
for (const z of zaps) delete z._all;

const snapshot = { version: 1, generated_at: iso(GENERATED_AT), demo: { invented: true, generator: 'scripts/make-demo-data.mjs', seed: SEED }, folders, zaps, summary };
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(snapshot, null, 1) + '\n');

const apps = new Set(zaps.flatMap((z) => z.apps));
console.log(`wrote ${OUT}`);
console.log(`seed ${SEED}: ${zaps.length} automations, ${folders.length} folders, ${apps.size} apps`);
console.log(`folder sizes: ${folders.map((f) => `${f.name} ${f.zap_count}`).join(', ')}`);
console.log(`health: ${['ok', 'warn', 'error', 'idle', 'off'].map((h) => `${h} ${zaps.filter((z) => z.health === h).length}`).join(', ')}`);
console.log(`runs: ${summary.runs_24h} in 24h, ${summary.runs_in_window} in ${WINDOW_DAYS} days`);
