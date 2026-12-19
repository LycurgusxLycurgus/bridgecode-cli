#!/usr/bin/env node
// Bridgecode engine 4.6.7: the fundamental flow and loop. Shots over the open criteria, goal runs by recorded run recipes,
// cheap checks guarding them, laws alone locked; enforces what code can compute and witnesses runs, verdicts, identities and the user's words.
// Judgment stays with the agents; the user's decisions stay with the user.
// Vendored from cLoop 1.2.0 (github.com/Lycvrgvs/cLoop, cloop.mjs at 585f9c7afe66d53f37c92a221562021883ae1066)
// and adapted to Bridgecode's III flow. Node standard library only. Installed as .bridgecode/engine/engine.mjs;
// run from the repository root: node .bridgecode/engine/engine.mjs <command> ...
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const VERSION = '4.6.7';
const NATIVE = { codex: 'spawn_agent', claude: 'Agent tool', fusion: 'Agent tool', exp: 'Agent tool' }; // exp: fusion's name in roles.json before 4.6.7
const HERE = path.dirname(fileURLToPath(import.meta.url));
const sha256 = (x) => crypto.createHash('sha256').update(x).digest('hex');
const now = () => new Date().toISOString();
const readText = (p) => { try { return fs.readFileSync(p, 'utf8'); } catch { return null; } };

// ── Durable memory: fixed sections, rubric lines (also used by the CLI's doctor) ──────────────
export const MEMORY_SECTIONS = {
  'agentic/rubric.md': ['Specification', 'Goals', 'Drop', 'Vetoes', 'Backlog'],
  'agentic/spec.md': ['Intent', 'Inputs', 'Behaviour', 'Outputs', 'Constraints', 'Directions', 'Open decisions'],
  'agentic/architecture.md': ['Overview', 'Tree', 'Decisions', 'Vetoes', 'Budgets', 'Harness', 'Unverified rules'],
};
export const CLASSES = ['CORE', 'NON-CORE'];
export const TAGS = ['ui', 'prose', 'copy', 'image', 'taste', 'llm', 'prompt', 'law'];
function headings(text, level = 2) {
  const out = [], mark = '#'.repeat(level) + ' '; let fence = null;
  for (const line of text.split(/\r?\n/)) {
    const code = /^ {0,3}(`{3,}|~{3,})/.exec(line);
    if (code) { if (!fence) fence = code[1]; else if (code[1][0] === fence[0] && code[1].length >= fence.length) fence = null; continue; }
    if (!fence && line.startsWith(mark)) out.push(line.slice(mark.length).trim());
  }
  return out;
}
function sectionLines(text, name) { // the lines under "## <name>" up to the next "## "
  const lines = text.split(/\r?\n/), i = lines.findIndex((l) => l.trim() === '## ' + name);
  if (i < 0) return null;
  const rest = lines.slice(i + 1), end = rest.findIndex((l) => l.startsWith('## '));
  return end < 0 ? rest : rest.slice(0, end);
}
// A property names an outcome; a file, a flag, a call or quoted code in it is a mechanism (a warning, never a refusal).
export function mechanismIn(property) {
  const m = /`[^`]+`|(?:^|\s)--?[a-z][\w-]*|\b[\w-]+\.(?:m?js|cjs|tsx?|py|rb|go|rs|java|json|ya?ml|toml|sh|ps1|md|html|css|sql)\b|\b[\w.]+\(\)/i.exec(property || '');
  return m ? m[0].trim() : null;
}
export function parseRubric(text) { // ## Goals → ### G<n> <objective> → "- G1.C1 | CORE | tags: … | <property> | scope: … | unsupported: … | evidence: …"
  const crit = [], goals = [], errors = [], warnings = [];
  const gl = sectionLines(text, 'Goals');
  const spec = sectionLines(text, 'Specification');
  if (spec && (!spec.join('').trim() || headings(text).filter(h => h === 'Specification').length !== 1 || headings(text)[0] !== 'Specification'))
    errors.push('Use one nonempty ## Specification before ## Goals');
  if (!gl) return { crit, goals, errors: ['add a "## Goals" section'], warnings, hash: null };
  let goal = null;
  for (const raw of gl) {
    const line = raw.trim();
    const g = /^### (G\d+)\s+(\S.*)$/.exec(line);
    if (g) { goal = { id: g[1], objective: g[2] }; goals.push(goal); continue; }
    if (line.startsWith('### ')) { errors.push(`goal heading "${line.slice(0, 60)}" needs "### G<n> <objective>"`); continue; }
    if (!line.startsWith('- ')) continue;
    const parts = line.slice(2).split(' | ').map((p) => p.trim()), [id, cls] = parts;
    const field = (k) => { const p = parts.find((x) => x.startsWith(k + ':')); return p === undefined ? null : p.slice(k.length + 1).trim(); };
    const tagsField = field('tags'), tags = tagsField ? tagsField.split(/[,\s]+/).filter(Boolean) : [];
    const property = parts.slice(2).find((p) => !/^(tags|scope|unsupported|evidence):/.test(p)) || '';
    const c = { id, cls, tags, property, scope: field('scope'), unsupported: field('unsupported'), evidence: field('evidence'), goal: goal && goal.id, raw: line };
    const problems = [];
    if (!/^G\d+\.C\d+$/.test(id || '')) problems.push('an ID (G<n>.C<n>)');
    else if (!goal || !id.startsWith(goal.id + '.')) problems.push(`its goal heading (### ${(id || '').split('.')[0]} …)`);
    if (!CLASSES.includes(cls)) problems.push('a CORE/NON-CORE class');
    const unknown = tags.filter((t) => !TAGS.includes(t)); if (unknown.length) problems.push(`known tags (unknown: ${unknown.join(', ')}; known: ${TAGS.join(', ')})`);
    if (!property) problems.push('a property');
    if (!c.scope) problems.push('a scope');
    if (!c.unsupported) problems.push('an unsupported field');
    if (!c.evidence) problems.push('an evidence field');
    if (problems.length) { errors.push(`${line.slice(0, 70)}… lacks ${problems.join(', ')}`); continue; }
    if (crit.some((x) => x.id === id)) { errors.push(`${id}: duplicate ID`); continue; }
    if (/\band\b/i.test(property)) warnings.push(`${id}: "and" in the property; split it if it can be half-met`);
    const named = mechanismIn(property.split(/,\s*seen in\s/i)[0]); if (named) warnings.push(`${id}: the property names a mechanism (${named}); state the observable outcome and keep mechanisms in the evidence field`);
    crit.push(c);
  }
  for (const g2 of goals) if (!crit.some((c) => c.goal === g2.id)) warnings.push(`${g2.id}: no criteria under it`);
  if (crit.length && !crit.some((c) => c.cls === 'CORE')) errors.push('add a CORE criterion');
  const drop = sectionLines(text, 'Drop') || [];
  const norm = (ls) => ls.map((l) => l.trim()).filter((l) => l.startsWith('- ') || l.startsWith('### '));
  const specification = (spec || []).join('\n').trim();
  return { crit, goals, errors, warnings, specification, hash: sha256([...(specification ? ['##Specification', specification] : []), ...norm(gl), '##Drop', ...norm(drop)].join('\n')) };
}
export function mergeSpecification(rubricText, legacy) {
  const before = parseRubric(rubricText);
  if (before.errors.length || sectionLines(rubricText, 'Specification') || checkMemoryShape('agentic/spec.md', legacy).length)
    throw Error('Reconcile the existing specification or invalid legacy sections before converting.');
  const body = withoutTokenLine(legacy).replace(/^## /gm, '### ').trim();
  const merged = rubricText.replace(/^## Goals[ \t]*\r?$/m, () => '## Specification\n' + body + '\n\n## Goals');
  const after = parseRubric(merged);
  if (after.specification !== body.replaceAll('\r\n', '\n') || JSON.stringify(before.crit) !== JSON.stringify(after.crit) ||
      checkMemoryShape('agentic/rubric.md', merged).length) throw Error('Cannot preserve the legacy contract automatically.');
  return merged;
}
export function checkMemoryShape(file, text) {
  const sections = MEMORY_SECTIONS[file];
  const expected = file === 'agentic/rubric.md' && !headings(text).includes('Specification') ? sections.slice(1) : sections;
  const warnings = [];
  if (!/^TOKENS_USED: ~\d+\s*$/.test(text.split(/\r?\n/).find((l) => l.trim()) ?? '')) warnings.push(`${file}: first line must be TOKENS_USED: ~N (written by the engine's metrics)`);
  const found = headings(text), missing = expected.filter((h) => !found.includes(h)), extra = found.filter((h) => !expected.includes(h));
  if (missing.length) warnings.push(`${file}: missing section(s) ${missing.join(', ')}`);
  if (extra.length) warnings.push(`${file}: section(s) outside the template ${extra.join(', ')}`);
  if (!missing.length && !extra.length && found.join('|') !== expected.join('|')) warnings.push(`${file}: sections are reordered or repeated; expected ${expected.join(', ')}`);
  if (file === 'agentic/rubric.md') warnings.push(...parseRubric(text).errors.map((e) => `${file}: ${e}`));
  return warnings;
}

// ── Budgets (metrics): computed, never estimated ──────────────────────────────────────────────
export const METRICS_PATH = '.bridgecode/metrics.json';
export const CONFIG_PATH = '.bridgecode/config.json';
export const THRESHOLDS = { testAlert: 0.6, testRatio: 0.9, testTarget: 0.3, memoryAlert: 18000, memoryTokens: 30000, memoryTarget: 9000 };
const SOURCE = new Set(['js', 'mjs', 'cjs', 'jsx', 'ts', 'mts', 'cts', 'tsx', 'py', 'rb', 'go', 'rs', 'java', 'kt', 'kts', 'scala', 'swift', 'c', 'h', 'cc', 'cpp', 'cxx', 'hpp', 'hh', 'm', 'mm', 'cs', 'fs', 'vb', 'php', 'pl', 'pm', 'lua', 'dart', 'ex', 'exs', 'erl', 'hs', 'ml', 'mli', 'clj', 'cljs', 'r', 'jl', 'zig', 'nim', 'sh', 'bash', 'zsh', 'ps1', 'psm1', 'sql', 'vue', 'svelte', 'astro', 'html', 'css', 'scss', 'sass', 'less', 'elm', 'sol', 'tf']);
const TEST_PATTERNS = ['**/test/**', '**/tests/**', '**/__tests__/**', '**/*.test.*', '**/*.spec.*', '**/*_test.*', '**/test_*.py'];
const EXCLUDE_PATTERNS = ['**/node_modules/**', '**/vendor/**', '**/third_party/**', '**/dist/**', '**/build/**', '**/out/**', '**/coverage/**', '**/target/**', '**/.next/**', '**/__pycache__/**', '**/generated/**', '**/*.generated.*', '**/*.min.*', '**/*.map', '**/docs/**', '**/package-lock.json', '**/yarn.lock', '**/pnpm-lock.yaml', '**/Cargo.lock', '**/poetry.lock', '**/Gemfile.lock', '**/composer.lock', '**/go.sum', 'agentic/**', 'temporary/**', '.bridgecode/**', 'bridgecode/**', '.codex/**', '.claude/**'];
export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*' && glob[i + 1] === '*') { i++; if (glob[i + 1] === '/') { i++; re += '(?:.*/)?'; } else re += '.*'; }
    else if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`, 'i');
}
const matcher = (globs) => { const res = globs.map(globToRegExp); return (p) => res.some((r) => r.test(p)); };
export const STORE_PATH = '.bridgecode/git'; // the task's own Git store when the checkout's .git refuses writes
export const storeArgs = (root) => { const st = path.join(root, STORE_PATH); return fs.existsSync(st) ? ['--git-dir=' + st, '--work-tree=' + root] : []; };
function listFiles(root) {
  const g = spawnSync('git', [...storeArgs(root), 'ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
  if (g.status === 0) return { source: 'git', files: g.stdout.split('\0').filter(Boolean) };
  const files = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      if (files.length >= 20000) return;
      const p = dir ? `${dir}/${e.name}` : e.name;
      if (e.isDirectory()) { if (!['.git', 'node_modules'].includes(e.name)) walk(p); } else if (e.isFile()) files.push(p);
    }
  };
  walk('');
  return { source: 'walk', files };
}
const isCheckFile = (f) => matcher(TEST_PATTERNS)(f) || /(^|\/)(scripts?|checks?|tests?|e2e|spec)\//.test(f) || /\.(sh|bash|ps1|bat|cmd)$/.test(f); // a test or a script: what a law's check is made of
// A check's own helper (an oracle the check file loads) is check code, not production: reached by a relative require/import from a
// test or law check file, itself loading an assertion or test module, and loaded by no production file. The module under test
// loads no assertion module, so it stays production; names are never matched.
const JS_SOURCE = /\.(?:js|mjs|cjs|jsx|ts|mts|cts|tsx)$/i;
const LOCAL_IMPORT = /(?:\brequire\s*\(\s*|\bimport\s*\(\s*|\bfrom\s+|^\s*import\s+)(['"])(\.{1,2}\/[^'"\n]+)\1/gm;
const ASSERTION_IMPORT = /(?:\brequire\s*\(\s*|\bimport\s*\(\s*|\bfrom\s+|^\s*import\s+)(['"])(?:node:)?(?:assert(?:\/strict)?|test|chai|vitest|@jest\/globals|uvu\/assert|tap|ava)\1/m;
function checkHelpers(seen) {
  const imports = new Map(), importers = new Map();
  for (const [p, f] of seen) {
    if (!JS_SOURCE.test(p)) continue;
    const out = [];
    for (const m of f.text.matchAll(LOCAL_IMPORT)) {
      const base = path.posix.normalize(path.posix.join(path.posix.dirname(p), m[2]));
      const hit = [base, ...['.js', '.mjs', '.cjs', '.ts', '.mts', '.cts', '.jsx', '.tsx'].flatMap((e) => [base + e, base + '/index' + e])].find((c) => c !== p && seen.has(c));
      if (hit) { out.push(hit); if (!importers.has(hit)) importers.set(hit, new Set()); importers.get(hit).add(p); }
    }
    imports.set(p, out);
  }
  const helpers = new Set(), isCheck = (p) => seen.get(p).test || helpers.has(p);
  const queue = [...seen.keys()].filter((p) => seen.get(p).test);
  while (queue.length) for (const h of imports.get(queue.shift()) ?? []) {
    if (isCheck(h) || !ASSERTION_IMPORT.test(seen.get(h).text) || [...importers.get(h)].some((i) => !isCheck(i))) continue;
    helpers.add(h); queue.push(h);
  }
  return helpers;
}
const nonBlank = (t) => t.split(/\r?\n/).filter((l) => l.trim()).length;
export const approxTokens = (t) => Math.ceil((t ?? '').length / 4);
export function countCriteria(rubricText) {
  const goals = {};
  for (const c of parseRubric(rubricText ?? '').crit) { goals[c.goal] ??= { CORE: 0, 'NON-CORE': 0 }; goals[c.goal][c.cls]++; }
  return goals;
}
const withoutTokenLine = (t) => t.replace(/^\s*TOKENS_USED:[^\n]*\n?/, '');
function metricContext(root) {
  const checks = new Set();
  let protectedState = false;
  const dir = path.join(root, 'agentic/tasks');
  if (fs.existsSync(dir)) for (const task of fs.readdirSync(dir, {withFileTypes:true})) {
    if (!task.isDirectory()) continue;
    const file = path.join(dir, task.name, 'state.json');
    if (!fs.existsSync(file)) continue;
    try {
      const state = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (['GATE','ACCEPT'].includes(state.state) || Object.values(state.calls ?? {}).some(c => c.hashes && !c.judged && !c.replacedBy && !['DONE','STOPPED'].includes(state.state))) protectedState = true;
      for (const law of Object.values(state.laws ?? {})) if (law.lock) for (const p of law.files) checks.add(p);
    } catch { protectedState = true; }
  }
  return { checks, protectedState };
}
export function computeMetrics(root, checkFiles = metricContext(root).checks) {
  let config = {}; try { config = JSON.parse(readText(path.join(root, CONFIG_PATH)) ?? '{}'); } catch { config = {}; }
  const isTest = matcher(config.tests ?? TEST_PATTERNS), isExcluded = matcher([...EXCLUDE_PATTERNS, ...(config.exclude ?? [])]);
  const { source, files } = listFiles(root);
  const production = { files: 0, loc: 0 }, tests = { files: 0, loc: 0 }, classified = { production: [], tests: [] }, seen = new Map();
  for (const p of files.sort()) {
    const ext = /\.([^./]+)$/.exec(p)?.[1]?.toLowerCase();
    if (!ext || !SOURCE.has(ext) || isExcluded(p)) continue;
    let bytes; try { bytes = fs.readFileSync(path.join(root, p)); } catch { continue; }
    if (bytes.includes(0)) continue;
    const text = bytes.toString('utf8');
    seen.set(p, { text, loc: nonBlank(text), test: isTest(p) || (config.tests == null && checkFiles.has(p)) });
  }
  if (config.tests == null) for (const p of checkHelpers(seen)) seen.get(p).test = true;
  for (const [p, f] of seen) { const bucket = f.test ? tests : production; classified[f.test ? 'tests' : 'production'].push(p); bucket.files++; bucket.loc += f.loc; }
  const mem = (f) => { const t = readText(path.join(root, 'agentic', f + '.md')); return t === null ? null : approxTokens(withoutTokenLine(t)); };
  const ratio = production.loc ? tests.loc / production.loc : (tests.loc ? Infinity : 0), pct = Math.round(ratio * 100);
  const tokens = { rubric: mem('rubric'), spec: mem('spec'), architecture: mem('architecture') };
  const crossed = [], alerts = [];
  if (ratio > THRESHOLDS.testRatio) crossed.push(`test volume ${pct}% of production LOC (> 90%): run the prune pass toward 30% at the next GATE consolidation`);
  else if (ratio >= THRESHOLDS.testAlert) alerts.push(`test volume ${pct}% of production LOC (alert band 60-90%): give new properties law-level checks, not more examples`);
  for (const f of ['architecture', 'rubric', 'spec']) {
    const n = tokens[f];
    if (n > THRESHOLDS.memoryTokens) crossed.push(`agentic/${f}.md ~${n} tokens (> 30k): distill toward 9k at the next CONDENSE`);
    else if (n >= THRESHOLDS.memoryAlert) alerts.push(`agentic/${f}.md ~${n} tokens (alert band 18k-30k): one line per entry, remove before adding`);
  }
  return { classified, result: { listing: source, production, tests, ratio: Number.isFinite(ratio) ? Math.round(ratio * 1000) / 1000 : null, tokens, criteria: countCriteria(readText(path.join(root, 'agentic/rubric.md'))), thresholds: THRESHOLDS, alerts, crossed } };
}
export function writeMetrics(root, deferHeaders = false, checkFiles) { // metrics.json, and the TOKENS_USED line of each durable file
  const context = metricContext(root);
  const { result } = computeMetrics(root, checkFiles ?? context.checks);
  fs.mkdirSync(path.join(root, '.bridgecode'), { recursive: true });
  fs.writeFileSync(path.join(root, METRICS_PATH), JSON.stringify({ t: now(), ...result }, null, 2) + '\n');
  if (deferHeaders || context.protectedState) return result;
  for (const f of ['rubric', 'spec', 'architecture']) {
    const p = path.join(root, 'agentic', f + '.md'), t = readText(p); if (t === null) continue;
    const body = withoutTokenLine(t), next = `TOKENS_USED: ~${approxTokens(body)}\n` + body;
    if (next !== t) fs.writeFileSync(p, next);
  }
  return result;
}
export function formatMetrics(m) {
  const t = (v) => v === null ? 'absent' : `~${v} tokens`;
  const goals = Object.entries(m.criteria).map(([g, c]) => `${g}: CORE ${c.CORE}, NON-CORE ${c['NON-CORE']}`);
  return [
    `Production: ${m.production.files} files, ${m.production.loc} non-blank LOC`,
    `Tests: ${m.tests.files} files, ${m.tests.loc} non-blank LOC (ratio ${m.ratio === null ? 'n/a' : Math.round(m.ratio * 100) + '%'}; alert 60-90%, prune > 90% toward 30%)`,
    `Memory: rubric ${t(m.tokens.rubric)} · legacy spec ${t(m.tokens.spec)} · architecture ${t(m.tokens.architecture)} (alert 18k-30k, distill > 30k toward 9k)`,
    `Criteria: ${goals.length ? goals.join('; ') : 'no rubric criteria'}`,
    ...m.alerts.map((a) => 'ALERT: ' + a),
    ...(m.crossed.length ? m.crossed.map((c) => 'CROSSED: ' + c) : ['No budget crossed.']),
    `Written to ${METRICS_PATH}.`,
  ].join('\n');
}

// ── Cards, roles: data next to the engine ─────────────────────────────────────────────────────
export function readCards(dir) { // <id>.md: front matter (card, state, role, rung, route, loads), then the body
  const cards = {};
  if (!fs.existsSync(dir)) return cards;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md')).sort()) {
    const t = fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r\n/g, '\n'), m = t.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
    if (!m) { cards[f] = { file: f, bad: 'no front matter' }; continue; }
    const fm = Object.fromEntries(m[1].split('\n').map((l) => l.split(/:\s*/)).filter((x) => x.length >= 2).map(([k, ...v]) => [k.trim(), v.join(':').trim()]));
    const id = fm.card || fm.core || f;
    cards[id] = { file: f, ...fm, states: (fm.state || '').split(/,\s*/).filter(Boolean), roles: (fm.role || '').split(/,\s*/).filter(Boolean), body: m[2].trim() };
  }
  return cards;
}
const ROLES_ALL = ['planner', 'reviewer', 'loop-breaker', 'explorer', 'builder-dynamic', 'builder-mechanical'];
const ROLE_CARD = { planner: 'planner', reviewer: 'judge', 'loop-breaker': 'breaker', explorer: 'explorer', 'builder-dynamic': 'dynamic', 'builder-mechanical': 'mechanical' };
const METHOD_PATHS = ['.bridgecode/', '.codex/', '.claude/', 'bridgecode/', 'agentic/tasks/', 'temporary/', 'AGENTS.md', 'CLAUDE.md', 'README_HUMAN.txt'];
const FLOW_VERSIONS = ['4.6.3-exp']; // task records this engine migrates
const SAME_FORMAT = ['4.6.5', '4.6.6']; // task records in this engine's format: migrate stamps the version and keeps the rest

// ── Issue reports: a transferable method failure, reported only after the task is DONE or STOPPED and only with the
// owner's consent to the exact bytes they previewed. Nothing leaves the project without the owner's own sink. ──
export const ISSUE_SINK = '.bridgecode/report-sink.json';
const LEAKS = [ // what the offline sink (Bridge-eval tools/issue-sink.mjs) refuses, so a report it would refuse is never previewed
  ['absolute path', /(?:\b[A-Za-z]:[\\/](?:Users|home|Documents)|\/(?:Users|home)\/)[^\s'"`)]+/g],
  ['email address', /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g],
  ['credential', /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_\w{20,}|sk-[A-Za-z0-9_-]{16,}|AKIA[0-9A-Z]{16}|xox[abp]-[\w-]{10,})\b|-----BEGIN [A-Z ]*PRIVATE KEY-----/g],
  ['secret assignment', /\b(?:password|passwd|secret|token|api[_-]?key)\s*[:=]\s*\S{6,}/gi],
];
const SYSTEM_PATH = /(?<![\w.~-])\/(?:tmp|var|private|opt|mnt|srv|root|[a-z])\/[^\s'"`)]+/g; // other absolute paths, MSYS (/c/...) included
const localRoots = (root) => [...new Set([root, os.homedir(), os.tmpdir()].filter((p) => p && p.length > 3)
  .flatMap((p) => { const slash = p.replaceAll('\\', '/'); return [p, slash, slash.replace(/^([A-Za-z]):/, (_, d) => '/' + d.toLowerCase())]; }))].sort((x, y) => y.length - x.length);
export function leaks(text, root = process.cwd()) {
  const found = [];
  for (const [kind, re] of LEAKS) for (const m of text.matchAll(re)) found.push({ kind, at: m.index, sample: m[0].slice(0, 6) + '…' });
  for (const r of localRoots(root)) { const at = text.indexOf(r); if (at >= 0) found.push({ kind: 'local path', at, sample: r.slice(0, 6) + '…' }); }
  for (const m of text.matchAll(SYSTEM_PATH)) found.push({ kind: 'local path', at: m.index, sample: m[0].slice(0, 6) + '…' });
  return found;
}
export function redact(text, max = 240, root = process.cwd()) {
  let out = String(text ?? '');
  for (const r of localRoots(root)) out = out.split(r).join('<project>');
  for (const [kind, re] of LEAKS) out = out.replace(re, '<' + kind + '>');
  out = out.replace(SYSTEM_PATH, '<path>').replace(/\s+/g, ' ').trim();
  return out.length > max ? out.slice(0, max) + '…' : out;
}
const FINDING = {
  transferable: 'true only for a Bridgecode method failure (the engine, its cards, the policy, the specialists or the hook) that would recur in another project; false for a product-only resolution',
  judgment: 'why it transfers to other projects, or why it is product-only',
  title: 'one line naming the method failure',
  goal: 'what the method step was meant to achieve, stated without this project',
  evidence: ['numbers of the listed events that show it, including at least one method debug record (where method, scope universal) made during the work'],
  sequence: [{ action: 'what was done, in reproducible terms', expected: 'what the method should have done', observed: 'what it did' }],
  cause: { supported: 'the earliest cause the cited events support', evidence: ['subset of evidence, including that method debug record'], uncertainty: 'what the record leaves open, or none' },
  remedy: { change: 'the step, change or workaround that worked', proof: 'the observation showing it worked' },
  condition: 'the general condition under which it recurs',
  regression: { check: 'a check that tells the defect apart from its fix', before: 'its result with the defect', after: 'its result once fixed' },
  attribution: { owner: 'what the owner discovered or decided', agents: 'what the root and its delegates did' },
};

// ── Structured verdicts: the one shape a reviewer returns; the engine checks the shape, judges read the content ──
export const VERDICT_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['verdicts', 'fixes', 'rubric', 'ambiguities', 'optional'],
  properties: {
    verdicts: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'verdict', 'evidence', 'counterfeit', 'boundary', 'case'],
      properties: { id: { type: 'string' }, verdict: { type: 'string', enum: ['MET', 'NOT_MET', 'UNVERIFIED'] }, evidence: { type: 'string' }, counterfeit: { type: 'string' }, boundary: { type: 'string' }, case: { type: 'string' } } } },
    fixes: { type: 'array', items: { type: 'string' } }, rubric: { type: 'array', items: { type: 'string' } },
    ambiguities: { type: 'array', items: { type: 'string' } }, optional: { type: 'array', items: { type: 'string' } },
  },
};
const NEEDS = { MET: ['evidence', 'counterfeit', 'boundary'], NOT_MET: ['case'], UNVERIFIED: ['case'] };
const CAUSE_RE = /\bnot ok\b|\bfail(?:ed|s|ing|ure|ures)?\b|(?<![\w.])error(?![\w<(.])|\bexpected\b|\bactual\b|\bassert\w*|\bexception\b|\brefused\b|\bdenied\b|\bcannot\b|\bcan't\b|\bnot recognized\b|\bnot found\b|\bENOENT\b|\btimed out\b|\bAborted\b|core dumped|✖|✗|×/i;
const CAUSE_HARD = /\bnot ok\b|✖|✗|×/; // a failure marker outranks a severity word on the same line
const CAUSE_NOT = /\b(?:0|no) (?:failed|failures?|errors?)\b|\b(?:fail|failed|failures?|errors?)\W{0,3}0\b|\b(?:suggestion|warning|warn|hint|info)\b/i; // a zero count, or a diagnostic below failure severity
export function causeExcerpt(out, max = 40) { // a failed run's cause as the output states it: the lines that report failure, each with what follows (where observed and expected sit), repeats collapsed, the nearest the end kept; then the end
  const L = String(out || '').split(/\r?\n/), shape = (l) => l.replace(/\S*[\/]\S*/g, '<path>').replace(/\d+/g, '#').trim().slice(0, 80);
  const isCause = (l) => CAUSE_RE.test(l) && (!CAUSE_NOT.test(l) || CAUSE_HARD.test(l)), groups = new Map();
  L.forEach((l, i) => { if (!isCause(l)) return; const k = shape(l), g = groups.get(k); if (g) g.n++; else groups.set(k, { i, n: 1 }); });
  const blocks = [...groups.values()].sort((x, y) => x.i - y.i).map((g) => { const ix = [g.i]; for (let j = g.i + 1; j < Math.min(g.i + 4, L.length) && !isCause(L[j]) && !CAUSE_NOT.test(L[j]); j++) ix.push(j); return { ix, n: g.n }; });
  const shown = []; let size = 0; for (const b of [...blocks].reverse()) { if (size + b.ix.length + 1 > max) break; shown.unshift(b); size += b.ix.length + 1; }
  const seen = new Set(shown.flatMap((b) => b.ix)), tail = [...L.keys()].slice(-8).filter((i) => !seen.has(i)).map((i) => L[i]);
  const head = shown.flatMap((b) => [...b.ix.map((i, k) => (k || b.n < 2 ? L[i] : `${L[i]}   (×${b.n} similar)`)), '  ⋮']);
  if (shown.length < blocks.length) head.unshift(`(${blocks.length - shown.length} earlier failure line(s) not shown: the whole output is in the log)`, '  ⋮');
  return [...(head.length ? head : ['(no line reports a failure; the end of the output follows)', '  ⋮']), ...(tail.length ? ['(the end)', ...tail] : [])].join('\n');
}
export function verdictContract(ids) { // the packet's reply contract, generated from the same rules the parser checks
  return [`Return your verdicts as one JSON object, alone or in one \`\`\`json fenced block at the end of your reply (prose around it is ignored):`,
    '```json', JSON.stringify({ verdicts: [{ id: ids[0] || 'G1.C1', verdict: 'MET', evidence: '<the run, output or path:line that shows it>', counterfeit: '<the look-alike the evidence excludes>', boundary: '<the boundary case run, and its result>', case: '' }, { id: ids[1] || 'G1.C2', verdict: 'NOT_MET', evidence: '', counterfeit: '', boundary: '', case: '<input; command; observed output>' }], fixes: ['<ID> — <REMOVE|ADD|MOVE|MERGE|VERIFY the change>'], rubric: ['<a criterion to reword, retag, backlog or drop, and why>'], ambiguities: ['<ID> — <the two readings> — <the case that separates them>'], optional: [] }, null, 1), '```',
    `- One entry per ID in scope, each exactly once: ${ids.join(', ')}.`,
    `- MET needs non-empty ${NEEDS.MET.join(', ')}; NOT_MET and UNVERIFIED need a non-empty case. Leave the other fields "".`,
    '- A path:line cited in evidence or case must exist in your worktree. Lists may be empty.'].join('\n');
}
export function parseVerdicts(text, ids, cites) { // → { v, fields, incomplete, rubricLines, fixes }
  const out = { v: {}, fields: {}, incomplete: [], rubricLines: [], fixes: [] };
  if (!(text || '').trim()) { out.incomplete.push('the reply is empty'); return out; }
  let obj = null, err = null;
  const fenced = [...text.matchAll(/```(?:json)?\s*\n([\s\S]*?)\n\s*```/g)].map((m) => m[1]);
  for (const cand of [text.trim(), ...fenced.reverse()]) { try { obj = JSON.parse(cand); break; } catch (e) { err = err || e.message; } }
  if (!obj || typeof obj !== 'object') { out.incomplete.push(`no JSON verdict object found (${err || 'none'}): return one, as the packet's reply contract shows`); return out; }
  if (!Array.isArray(obj.verdicts)) { out.incomplete.push('"verdicts" must be an array'); return out; }
  const seen = {};
  for (const x of obj.verdicts) {
    if (!x || !ids.includes(x.id)) continue; // an ID out of scope is ignored
    if (seen[x.id]) { out.incomplete.push(`${x.id}: listed twice`); continue; } seen[x.id] = true;
    if (!Object.hasOwn(NEEDS, x.verdict)) { out.incomplete.push(`${x.id}: verdict must be MET, NOT_MET or UNVERIFIED`); continue; }
    const miss = NEEDS[x.verdict].filter((k) => !String(x[k] || '').trim()); if (miss.length) { out.incomplete.push(`${x.id}: ${x.verdict} needs ${miss.join(', ')}`); continue; }
    out.v[x.id] = x.verdict; out.fields[x.id] = { evidence: String(x.evidence || ''), case: String(x.case || '') };
    if (cites) for (const k of ['evidence', 'case']) out.incomplete.push(...cites(String(x[k] || '')).map((c) => `${x.id} ${k}: ${c}`));
  }
  for (const id of ids) if (!seen[id]) out.incomplete.push(`${id}: no verdict`);
  const strs = (k) => (Array.isArray(obj[k]) ? obj[k] : []).filter((s) => typeof s === 'string' && s.trim());
  out.rubricLines = strs('rubric'); out.fixes = strs('fixes');
  return out;
}

// ══ 4.6.5: the fundamental flow (DEFINE → LOOP → GATE → ACCEPT) and loop (step back → build → cheap checks → goal run → ratchet) ══
// Shots aim at all open criteria; each goal is shown by its goal run (a run recipe recorded at DEFINE); only laws get a check
// written first and locked. Cheap checks guard the goal runs; what is established is not run again until a change touches it.
// The expensive kit (reviewers, loop-breakers, EXPLORE, planner, full suite, e2e, prune, distill) by computed signal or at the gate.
const STATES = ['DEFINE', 'LOOP', 'GATE', 'ACCEPT', 'DONE', 'REDEFINE', 'STOPPED'];
const SOLUTIONS = ['KNOWN_SOLUTION', 'UNKNOWN_SOLUTION'];
const KIT = ['reviewer', 'breakers', 'explore', 'replan', 'e2e', 'suite', 'prune', 'distill', 'bertram', 'debug'];
const WHERE = { // where a failure's cause sits; a semi-open set: "other" past it, and a recurring "other" becomes a category
  work: 'fix at the cause, with one regression test written from the bug and seen failing first (law RT<n>)',
  method: 'the method itself (engine, cards, prompts): a semi-open refusal is met by --override "<why>"; never bend the work to suit the method',
  checks: 'the task\'s own checks (tests, scripts, recipes, law checks): re-derive the check from the contract it serves, never the work to suit it; a locked law check changes only through amend and a new failing baseline',
  surroundings: 'environment, platform, provider: note it and rerun, no fix in the work; a fact that recurs becomes a project fact (fact "<the fact>"), one that holds across projects an issue report',
  other: 'name it, then act by judgment; one that recurs becomes a category',
};
const WHERE_OLD = { instrument: 'method or checks' }; // records written before 4.6.4 keep their category
const DECISIONS = ['yes', 'no', 'yes-but', 'no-but'];
const QUESTION_KINDS = ['accept', 'stop', 'replan', 'other'];
const STEP_LINES = [ // [label, needs content]
  ['STEP BACK', true], ['Problem', true], ['Cause/class', true], ['Default practices', false], ['Remove first', true],
  ['The whole, not the detail', true], ['The goal, not the measure', true], ["The decision's kind", true], ['The source, not memory', true], ['Great capabilities', true],
  ['Real property', true], ['Core specialists', false], ['best-agent', true], ['bertram-gilfoyle', true], ['tony-stark', true], ['signal', true],
  ['Full specialists', false], ['Not used', true], ['Local', true], ['Objection', true], ['Next', true],
];
const STEP_FORMAT = 'Each label of the template opens its own line, as a sub-bullet where the template indents it, and its conclusion follows the colon on that line or sits in sub-bullets under it; a label that concludes nothing says "none". The engine reads the labels line by line, so a label folded into a paragraph is read as missing.';
const TEMPLATE = `STEP BACK · <KNOWN_SOLUTION|UNKNOWN_SOLUTION> · <state> · CORE x/y · NON-CORE x/y
- Problem (the whole): <what is failing or being decided, against the goal>
- Cause/class: <the class of failure and its origin, never the last fix>
- Default practices:
  - Remove first: <what is deleted or not added>
  - The whole, not the detail: <the class fixed, not the instance>
  - The goal, not the measure: <the goal run that shows it>
  - The decision's kind: <deterministic, hybrid or judgment, and the action matched to it>
  - The source, not memory: <what is quoted from the record rather than restated>
  - Great capabilities: <what this sitting builds whole>
- Real property: <the evidence that shows it, and the counterfeit it excludes>
- Core specialists:
  - best-agent: <conclusion>
  - bertram-gilfoyle: <conclusion>
  - tony-stark: <conclusion>
  - signal (cheapest first): <conclusion>
- Full specialists:
  - <each one used: name (loaded, or named by the engine, and why) → conclusion>
  - Not used: <every other one of taste, design, writing, copywriting, imagegen, monoprompting, distillation, memory, each with a brief reason>
- Local: <project rules and architecture vetoes applied → conclusion>
- Objection: <what the user or a judge would raise, and the answer>
- Next: <the one-block>`;
const PRACTICES = 'Default practices to reject: addition over removal (remove or sharpen first) · the detail over the whole (fix the class at its origin) · the measure over the goal (check the goal by a goal run) · the deterministic form over the decision\'s kind (match deterministic, hybrid or judgment) · reconstruction over the source (quote the record). Use the great capabilities: aim for 100%, build all or almost all, run it against the goal, keep what works, build the rest.';
const TAG_SPECIALISTS = { ui: 'design', prose: 'writing', copy: 'copywriting', image: 'imagegen', taste: 'taste', llm: 'tony-stark', prompt: 'monoprompting', law: 'tony-stark' };
// A prompt the harness wrote, not the user (a semi-open set: the known tags; one more that recurs joins them): never recorded, never quoted as the user's words
const HARNESS_PROMPT = /^\s*<(?:task-notification|system-reminder|local-command-stdout|local-command-stderr|local-command-caveat|bash-notification|bash-stdout|bash-stderr)\b/i;
const ID_RE =/\b(?:G\d+\.C\d+|RT\d+)\b/g;
const LAW_ID = /^(?:G\d+\.C\d+|RT\d+)$/;

function main(argv) {
  const ROOT = process.cwd();
  const CMD = 'node ' + (path.relative(ROOT, fileURLToPath(import.meta.url)).split(path.sep).join('/') || 'engine.mjs');
  let LIVE = null;
  let LOADED = null; // baseline for this command's changes
  const debugOn = () => fs.existsSync(path.join(ROOT, '.bridgecode', 'debug'));
  function logFailure(ev, message) {
    try {
      const slug = LIVE || activeSlug();
      if (!slug || !fs.existsSync(files(slug).state)) return;
      const msg = String(message).split(/\r?\n/, 1)[0];
      fs.appendFileSync(files(slug).log, JSON.stringify({ t: now(), ev, cmd, msg }) + '\n');
    } catch { /* An unavailable task log must not hide the original failure. */ }
  }
  const die = (msg) => {
    logFailure('refused', msg);
    console.error('REFUSED: ' + msg); process.exit(2);
  };
  const a = [...argv], cmd = a.shift();
  const flag = (f) => { const i = a.indexOf(f); if (i < 0) return false; a.splice(i, 1); return true; };
  const opt = (f) => { const i = a.indexOf(f); if (i < 0) return null; const v = a[i + 1]; a.splice(i, 2); return v ?? null; };
  const opts = (f) => { const out = []; for (let i = a.indexOf(f); i >= 0; i = a.indexOf(f)) { out.push(a[i + 1] ?? ''); a.splice(i, 2); } return out; };
  const shq = (w) => /^[\w@%+=:,./{}-]+$/.test(w) ? w : `'${w.replaceAll("'", "'\\''")}'`; // a word quoted for bash
  const list = (v) => (v || '').split(/[,\s]+/).filter(Boolean);
  const OVR = opt('--override'); // a semi-open refusal's override: the root's reason, recorded, reported, read at the gate
  const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');
  const sh = (c, args, o = {}) => { const r = spawnSync(c, args, { encoding: 'utf8', cwd: o.cwd || ROOT, maxBuffer: 1 << 28, input: o.input }); return { code: r.status ?? 1, out: r.stdout || '', err: r.stderr || '' }; };
  const git = (args, cwd, input) => sh('git', ['-c', 'safe.directory=*', ...args], { cwd, input });
  const head = () => git(['rev-parse', 'HEAD']).out.trim();
  const branch = () => git(['rev-parse', '--abbrev-ref', 'HEAD']).out.trim();
  const isMethod = (p) => METHOD_PATHS.some((m) => m.endsWith('/') ? p.startsWith(m) : p === m) || p.startsWith('agentic-prompts/') || p === '.bridgecode';
  const changed = () => { git(['update-index', '-q', '--refresh']); return git(['status', '--porcelain', '-uall']).out.split('\n').filter(Boolean).map((l) => l.slice(3).replace(/^"|"$/g, '').split(' -> ').pop()); };
  function mergeBest({ startBranch, best }) {
    if (!startBranch) return console.log(`merge by hand (no starting branch was recorded): git checkout <your branch> && git merge --ff-only ${best}`);
    const ref = 'refs/heads/' + startBranch;
    const old = git(['rev-parse', '--verify', ref]);
    const worktrees = git(['worktree', 'list', '--porcelain', '-z']);
    const sha = old.out.trim();
    if (!old.code && !worktrees.code && !worktrees.out.split('\0').includes('branch ' + ref) &&
        !git(['merge-base', '--is-ancestor', sha, best]).code &&
        !git(['update-ref', ref, best, sha]).code) {
      console.log(`merged: ${startBranch} fast-forwarded to ${best.slice(0, 7)} (still on ${branch()})`);
    } else console.log(`merge by hand: git checkout ${startBranch} && git merge --ff-only ${best}`);
  }
  function warnDrift() {
    try {
      const { packageRoot } = JSON.parse(readText(path.join(ROOT, CONFIG_PATH)) || '{}');
      if (!packageRoot) return;
      const shipped = path.posix.join(packageRoot, 'engine/engine.mjs'), installed = '.bridgecode/engine/engine.mjs';
      if (!fs.readFileSync(path.join(ROOT, shipped)).equals(fs.readFileSync(path.join(ROOT, installed))))
        console.log(`warning: the shipped engine ${shipped} differs from the installed ${installed}; sync the install`);
    } catch { /* Optional config or copy unavailable. */ }
  }
  const productChanged = () => changed().filter((p) => !isMethod(p));
  const sinceBest = (s) => [...new Set([...git(['diff', '--name-only', s.best]).out.split('\n'), ...git(['ls-files', '--others', '--exclude-standard']).out.split('\n')])].filter((p) => p && !isMethod(p) && fs.existsSync(path.join(ROOT, p)));
  function mojibake(s) { // UTF-8 read as Windows-1252 and written back (é → Ã©, · → Â·, … → â€¦): the first such line each file added since BEST
    const sig = /[ÃÂ][\u0080-\u00BF]|â€/, hits = [];
    for (const f of sinceBest(s)) {
      const tracked = git(['cat-file', '-e', `${s.best}:${f}`]).code === 0, txt = tracked ? git(['diff', '-U0', s.best, '--', f]).out : readText(path.join(ROOT, f)) || '';
      if (txt.includes('\0')) continue;
      const bad = txt.split('\n').filter((l) => !tracked || (l.startsWith('+') && !l.startsWith('+++'))).find((l) => sig.test(l));
      if (bad) hits.push(`${f}: ${bad.replace(/^\+/, '').trim().slice(0, 100)}`);
    }
    return hits;
  }
  const treeDigest = () => { // the product tree as it is now: HEAD, the diff and every untracked product file's bytes
    const untracked = git(['ls-files', '--others', '--exclude-standard']).out.split('\n').filter((p) => p && !isMethod(p)).sort();
    const parts = [head(), git(['diff', 'HEAD', '--binary', '--', '.', ...METHOD_PATHS.map((m) => ':(exclude)' + m.replace(/\/$/, ''))]).out];
    for (const p of untracked) parts.push(p, sha256(fs.existsSync(path.join(ROOT, p)) ? fs.readFileSync(path.join(ROOT, p)) : ''));
    return sha256(parts.join('\0')).slice(0, 16);
  };
  const hashFile = (f) => { const p = path.resolve(ROOT, f); return fs.existsSync(p) ? sha256(fs.readFileSync(p)) : 'absent'; };

  // ── File fingerprints: the product files a goal depends on, as Git blob ids (the same id before and after a commit) ──
  let TREE = null;
  function fingerprint(globs) {
    if (!TREE) { TREE = new Map(); for (const e of git(['ls-tree', '-r', '-z', 'HEAD']).out.split('\0').filter(Boolean)) { const i = e.indexOf('\t'); TREE.set(e.slice(i + 1), e.slice(0, i).split(' ')[2]); } }
    const m = globs && globs.length ? matcher(globs) : () => true, dirty = changed().filter((p) => !isMethod(p) && m(p));
    const present = dirty.filter((p) => fs.existsSync(path.join(ROOT, p))), ids = present.length ? git(['hash-object', '--stdin-paths'], null, present.join('\n') + '\n').out.split('\n') : [];
    const blob = new Map([...TREE].filter(([p]) => !isMethod(p) && m(p))); for (const p of dirty) blob.set(p, 'absent'); present.forEach((p, i) => blob.set(p, ids[i]));
    return sha256([...blob].sort(([x], [y]) => (x < y ? -1 : 1)).flat().join('\0')).slice(0, 16);
  }

  // ── The task record ──
  const TASKS = path.join(ROOT, 'agentic', 'tasks');
  const files = (slug) => { const d = path.join(TASKS, slug); return { dir: d, state: path.join(d, 'state.json'), log: path.join(d, 'log.jsonl'), board: path.join(d, 'board.md'), tmp: path.join(ROOT, 'temporary', slug) }; };
  const logLines = (slug) => (readText(files(slug).log) || '').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  function activeSlug() {
    const t = opt('--task'); if (t) return t;
    const b = branch(); if (b.startsWith('bc/') && fs.existsSync(files(b.slice(3)).state)) return b.slice(3);
    const live = fs.existsSync(TASKS) ? fs.readdirSync(TASKS).filter((d) => { try { const s = JSON.parse(fs.readFileSync(files(d).state, 'utf8')); return s.version === VERSION && !['DONE', 'STOPPED'].includes(s.state); } catch { return false; } }) : [];
    return live.length === 1 ? live[0] : null;
  }
  function latestFinished(terminal) { // a refusal for no active task still names what just finished; the exit stays a refusal, so the hook sees no active task
    try {
      const done = fs.readdirSync(TASKS).map((d) => {
        try {
          const state = files(d).state;
          const s = JSON.parse(fs.readFileSync(state, 'utf8'));
          if (s.version !== VERSION || !terminal.includes(s.state)) return null;
          const last = logLines(d).findLast((l) => l.ev === 'advance' && terminal.includes(l.to));
          const time = Date.parse(last?.t);
          const logged = Number.isFinite(time);
          return { s: { ...s, slug: s.slug || d }, logged, time: logged ? time : fs.statSync(state).mtimeMs };
        } catch { return null; }
      }).filter(Boolean).sort((x, y) => y.logged - x.logged || y.time - x.time)[0];
      return done?.s;
    } catch { return null; }
  }
  function lastFinished() {
    const s = latestFinished(['DONE', 'STOPPED']);
    if (!s) return '';
    let line; try { line = statusLine(s); } catch { line = `BRIDGECODE ${s.slug} (${VERSION}): ${s.state} · BEST ${(s.best || '').slice(0, 7)}`; }
    return `. The last finished task: ${line} (${CMD} status --task ${s.slug})`;
  }
  function load() {
    const slug = activeSlug(); if (!slug) die(`no active task: ${CMD} init <KNOWN_SOLUTION|UNKNOWN_SOLUTION> <slug> "<reason>", or --task <slug>${lastFinished()}`);
    LIVE = slug;
    // Short edits allocate numbers (questions, shots, etc.) from the current
    // record. External checks must leave it available until they publish results.
    if (!['run', 'baseline', 'status', 'report', 'recall', 'card'].includes(cmd) && fs.existsSync(files(slug).state)) lockState(files(slug).state);
    let s; try { LOADED = fs.readFileSync(files(slug).state, 'utf8'); s = JSON.parse(LOADED); } catch { die(`agentic/tasks/${slug}/state.json is unreadable: ${CMD} recover --task ${slug}`); }
    if (s.version !== VERSION) die(`agentic/tasks/${slug} is a ${s.version} record: ${CMD} migrate --task ${slug}`);
    if (!s.inherited) inherit(s); // records made before inheritance existed
    return s;
  }
  function inherit(s) { // the rubric at the task's base was established by earlier tasks: protected, not reopened; a recipe recorded for its goal settles it again
    const ids = parseRubric(git(['show', s.base + ':agentic/rubric.md']).out || '').crit.map((c) => c.id);
    s.inherited = ids; for (const id of ids) { if (!s.est.includes(id)) s.est.push(id); if (!(id in s.estFp)) s.estFp[id] = null; if (!(id in s.reviewedFp)) s.reviewedFp[id] = null; }
  }
  let heldLock;
  function unlockState() {
    if (heldLock) { fs.unlinkSync(heldLock); heldLock = null; }
  }
  process.once('exit', unlockState); // includes refusals
  function lockState(file) {
    const lock = file + '.lock', deadline = Date.now() + 30000;
    if (heldLock === lock) return;
    for (;;) {
      try { fs.writeFileSync(lock, String(process.pid), { flag: 'wx' }); break; }
      catch (err) {
        if (err.code !== 'EEXIST') throw err;
        const pid = Number(readText(lock));
        if (pid) {
          try { process.kill(pid, 0); }
          catch (e) {
            if (e.code === 'ESRCH' && Number(readText(lock)) === pid) { fs.rmSync(lock, { force: true }); continue; }
          }
        }
        if (Date.now() >= deadline) die(`state is busy: check the owner of ${lock}`);
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
      }
    }
    heldLock = lock;
  }
  function withStateLock(file, fn) {
    lockState(file);
    try { return fn(); } finally { unlockState(); }
  }

  // Keep the disk value wherever this command made no change. Merge edits to
  // separate keys and append both commands' new history entries in save order.
  function merge(base, local, disk) {
    if (JSON.stringify(local) === JSON.stringify(base)) return disk;
    if (JSON.stringify(disk) === JSON.stringify(base)) return local;
    // Runs and baselines only append to history arrays.
    if (Array.isArray(local) && Array.isArray(disk)) return disk.concat(local.slice(base?.length ?? 0));
    if (local && disk && typeof local === 'object' && typeof disk === 'object') {
      for (const key of new Set([...Object.keys(disk), ...Object.keys(base ?? {})])) {
        const value = merge(base?.[key], local[key], disk[key]);
        if (value === undefined) delete local[key]; else local[key] = value;
      }
    }
    return local;
  }
  // The caller holds the state lock. Windows readers may allow writes but deny replacement.
  function publishState(file, text) {
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, text);
    for (let attempt = 0; ; attempt++) {
      try { fs.renameSync(tmp, file); return; }
      catch (err) {
        if (!['EPERM', 'EBUSY', 'EACCES'].includes(err.code)) throw err;
        if (attempt === 3) break;
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 25 * 2 ** attempt);
      }
    }
    fs.writeFileSync(file, text);
    fs.rmSync(tmp, { force: true });
  }
  function save(s, ev) {
    const F = files(s.slug); fs.mkdirSync(F.dir, { recursive: true });
    withStateLock(F.state, () => {
      if (fs.existsSync(F.state)) {
        const disk = fs.readFileSync(F.state, 'utf8');
        if (LOADED !== null && disk !== LOADED) Object.assign(s, merge(JSON.parse(LOADED), s, JSON.parse(disk)));
        fs.writeFileSync(F.state + '.prev', disk);
      }
      const text = JSON.stringify(s, null, 2);
      publishState(F.state, text);
      LOADED = text;
      if (ev) fs.appendFileSync(F.log, JSON.stringify({ t: now(), state: s.state, ...ev }) + '\n');
    });
  }
  const board = (s, title, text) => fs.appendFileSync(files(s.slug).board, `\n## ${title} · ${now()}\n\n${text.trim()}\n`);

  // ── The rubric, the recipes, the laws ──
  const rubric = () => parseRubric(readText(path.join(ROOT, 'agentic', 'rubric.md')) || '');
  let CRIT = null; const required = () => (CRIT ??= rubric().crit);
  const critOf = (id) => required().find((c) => c.id === id);
  const SPEC_ROLES = ['reviewer', 'planner', 'loop-breaker', 'explorer', 'builder-dynamic']; // the roles that judge or choose against the user's request; a mechanical brief states its exact result
  const specSource = () => { // the user's contract, verbatim: ## Specification in the rubric, else a legacy agentic/spec.md (its headings one level down, as merge-spec writes them)
    const r = rubric(); if (r.specification) return { from: 'agentic/rubric.md', text: r.specification };
    const legacy = readText(path.join(ROOT, 'agentic', 'spec.md')), body = legacy && withoutTokenLine(legacy).replace(/\r\n/g, '\n').replace(/^## /gm, '### ').trim();
    return body ? { from: 'agentic/spec.md (legacy)', text: body } : null;
  };
  const specPart = (role) => { const sp = SPEC_ROLES.includes(role) && specSource(); return sp ? ['', `## Specification (the user's original request, quoted verbatim from ${sp.from}: the source the criteria, their scope and their exclusions answer to)`, sp.text] : []; };
  const isLaw = (c) => !!c && c.tags.includes('law');
  const byLaw = (s, c) => isLaw(c) && !(s.byGoal || {})[c.id]; // a law is settled by its check, unless the root recorded it as shown by its goal run
  const checked = (s, c) => isLaw(c) && !!s.laws[c.id]; // settled by a law check the engine holds
  const drafted = (s) => s.drafted !== false; // records from before this field drafted long ago
  const header = (s) => `STEP BACK · ${s.solution} · ${s.state} · ${counts(s)}`;
  const headerProblem = (s, t) => { const h = (String(t).split(/\r?\n/).find((l) => /STEP BACK/.test(l)) || '').replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim(), want = header(s), words = (x) => new RegExp(`(^|[^\\w])${x}([^\\w]|$)`).test(h);
    const ok = words(s.solution) && words(s.state) && (!drafted(s) || h.includes(counts(s))); return ok ? null : `the step back's header "${h.slice(0, 120)}" does not match this task's status "${want}" (a step back written for another task or state?); write it for this one`; };
  const counts = (s) => { if (!drafted(s)) return 'no rubric draft yet'; const c = required(), n = (k) => c.filter((x) => x.cls === k); return `CORE ${n('CORE').filter((x) => s.est.includes(x.id)).length}/${n('CORE').length} · NON-CORE ${n('NON-CORE').filter((x) => s.est.includes(x.id)).length}/${n('NON-CORE').length}`; };
  const openIds = (s) => { const c = required(), rank = (x) => (x.cls === 'CORE' ? 0 : 1); return c.filter((x) => !s.est.includes(x.id)).sort((x, y) => rank(x) - rank(y)).map((x) => x.id); };
  const specialists = (s) => { const ids = openIds(s), tags = required().filter((c) => ids.includes(c.id)).flatMap((c) => c.tags); return [...new Set(['best-agent', 'bertram-gilfoyle', 'tony-stark', 'signal', 'default-practices', ...tags.map((t) => TAG_SPECIALISTS[t]).filter(Boolean)])]; };
  const FP = {};
  const fpOf = (globs) => { const k = JSON.stringify(globs || []); return (FP[k] ??= fingerprint(globs)); };
  const resetFp = () => { TREE = null; for (const k of Object.keys(FP)) delete FP[k]; };
  // A goal run is valid while what it depends on is unchanged: its product files and command (producing), and its reader and the fields read (reading).
  const prodFp = (s, g) => { const r = s.recipes[g]; return r ? sha256(fpOf(r.files) + JSON.stringify([r.cmd, r.cwd])).slice(0, 16) : null; };
  const readFp = (s, g) => { const r = s.recipes[g]; return r ? sha256((r.read ? fpOf(r.readFiles) : '') + JSON.stringify([r.read || null, r.assert, r.fields])).slice(0, 16) : null; };
  const goalFp = (s, g) => (s.recipes[g] ? sha256(prodFp(s, g) + readFp(s, g)).slice(0, 16) : null);
  const lawFp = (s, id) => { const L = s.laws[id], c = critOf(id), r = c && s.recipes[c.goal]; return fpOf(L.covers && L.covers.length ? L.covers : r && r.files.length ? r.files : null); };
  const unplaced = (s) => { const rs = Object.values(s.recipes); if (!rs.length || rs.some((r) => !r.files.length)) return []; const ms = rs.map((r) => matcher(r.files)); return productChanged().filter((p) => !ms.some((m) => m(p))); };
  function soft(s, msg) { // a semi-open refusal: the rule covers the known cases; past them the root overrides with a reason, recorded and read at the gate
    if (!OVR) die(`${msg}\n(semi-open: when this case is outside what the rule foresaw, repeat the command with --override "<why this case is safe>"; it is recorded, counted in report and read by the gate's reviewer)`);
    (s.overrides ??= []).push({ t: now(), cmd: argv[0], refusal: String(msg).slice(0, 300), reason: OVR }); console.log(`[bridgecode] override recorded: ${OVR}`);
  }
  function recipeGaps(s, ids) { // goals whose criteria (of ids) not settled by a law check no recipe settles
    const out = [], need = required().filter((c) => ids.includes(c.id) && !byLaw(s, c));
    for (const g of [...new Set(need.map((c) => c.goal))]) {
      const r = s.recipes[g]; if (!r) { out.push(`${g} has no run recipe`); continue; }
      const miss = need.filter((c) => c.goal === g && !r.assert.includes(c.id) && !r.fields[c.id]).map((c) => c.id);
      if (miss.length) out.push(`${g}'s recipe settles neither by an assertion nor by a named field: ${miss.join(', ')}`);
    }
    return out;
  }
  const lawGaps = (s, ids) => required().filter((c) => ids.includes(c.id) && byLaw(s, c) && !(s.laws[c.id] && s.laws[c.id].lock)).map((c) => c.id);
  function goalsDue(s) { // goals with open criteria, + goals with established criteria whose files or recipe changed since
    const due = new Set(required().filter((c) => !s.est.includes(c.id) && !byLaw(s, c)).map((c) => c.goal));
    for (const c of required()) if (s.est.includes(c.id) && !checked(s, c) && s.recipes[c.goal] && s.estFp[c.id] !== goalFp(s, c.goal)) due.add(c.goal);
    return [...due].sort();
  }
  function relock(s, id, fl) { // hash and keep a law's check files as they are now (after the commit, so a hook's formatting is part of the lock)
    const L = s.laws[id], keep = path.join(files(s.slug).tmp, 'lock', id); L.lock = { ...(L.lock || {}) };
    for (const f of fl) { L.lock[f] = hashFile(f); const p = path.resolve(ROOT, f); if (fs.existsSync(p)) { fs.mkdirSync(path.dirname(path.join(keep, f)), { recursive: true }); fs.copyFileSync(p, path.join(keep, f)); } }
  }
  const facts = () => { try { return (JSON.parse(readText(path.join(ROOT, CONFIG_PATH)) || '{}').facts || []).map((f, i) => `${i + 1}. ${f.fact}`); } catch { return []; } };
  const coreCards = () => { for (const f of ['CLAUDE.md', 'AGENTS.md']) { const m = /^### CORE CARDS[^\n]*\n([\s\S]*?)(?=^#{2,3} )/m.exec((readText(path.join(ROOT, f)) || '').replace(/\r\n/g, '\n')); if (m) return m[1].trim(); } return null; }; // quoted from the policy, never restated
  function stageFiles(paths) {
    const staged = git(['add', '-A', '--', ...paths]);
    if (staged.code !== 0) die('Git staging failed for ' + paths.join(', ') + '. Resolve the Git error and retry this operation.\n' + (staged.err + staged.out).trim());
  }
  const commitRefused = (c, then) => die(`the commit was refused, by the repository's commit hook or by Git (the engine never skips hooks), not by a check: ${then}.\n${(c.out + c.err).trim().slice(-3000)}`);
  function locksIntact(s) {
    const moved = Object.entries(s.laws).filter(([, L]) => L.lock).flatMap(([id, L]) => Object.entries(L.lock).filter(([f, h]) => hashFile(f) !== h).map(([f]) => `${f} (${id})`));
    if (moved.length) die(`locked law check file(s) changed: ${moved.join(', ')}. Restore them, or ${CMD} amend <ID> --files <…> "<reason>" (reopens the law and needs a new failing baseline)`);
  }

  // ── Runs: the engine runs them; exit, digest, revision, tree and per-ID results recorded ──
  function perId(out) { // a result mark decides its line: the mark that opens the line, else the line's last mark (a status after a title); a word inside a test's title never does. A fail on any line of an ID fails it; never seen = unseen
    const r = {}, MARK = /(×|✗|✘|✖|\(fail\)|\bFAIL\b|\bnot ok\b|\bfailed\b|\bFAILED\b|\bNOT_MET\b)|(✓|✔|√|\(pass\)|\bPASS\b|\bok\b|\bpassed\b|\bPASSED\b|\bMET\b)/g;
    for (const line of out.split(/\r?\n/)) {
      const ids = line.match(ID_RE); if (!ids) continue;
      const marks = [...line.matchAll(MARK)]; if (!marks.length) continue;
      const opening = marks.find((m) => !line.slice(0, m.index).replace(/^[\s>|·-]*(\[[^\]]*\]\s*)?/, '').trim()), m = opening || marks[marks.length - 1], fail = !!m[1];
      for (const id of ids) { if (fail) r[id] = 'fail'; else if (r[id] !== 'fail') r[id] = 'pass'; }
    }
    return r;
  }
  let BASH; // the shell every run goes through: bash (models write it best, on every platform); "shell" in the config names another, "default" keeps the platform's
  function bash() {
    if (BASH !== undefined) return BASH;
    let cfg = {}; try { cfg = JSON.parse(readText(path.join(ROOT, CONFIG_PATH)) || '{}'); } catch {}
    if (cfg.shell === 'default') return (BASH = null);
    const gitBash = () => { const e = git(['--exec-path']).out.trim(); return e ? path.resolve(e, '..', '..', '..', 'bin', 'bash.exe') : ''; }; // Git for Windows' bash; System32's bash.exe is WSL, another system
    BASH = [cfg.shell, ...(process.platform === 'win32' ? [gitBash()] : ['/bin/bash', '/usr/bin/bash'])].find((c) => c && fs.existsSync(c)) || null;
    if (!BASH) console.log(`[bridgecode] no bash found: commands run under ${process.platform === 'win32' ? 'cmd.exe, where bash syntax (VAR=x cmd, $VAR, quotes) fails' : '/bin/sh'}. Install ${process.platform === 'win32' ? 'Git for Windows (it brings bash)' : 'bash'}, or name a shell: "shell" in ${CONFIG_PATH}.`);
    return BASH;
  }
  const shellHint = () => 'Execution shell for engine recipes: ' + (bash() || process.env.ComSpec || '/bin/sh') +
    '. The host shell can differ. For portable checks use a script such as node check.cjs. Replay the recorded shell or read the retained output directly.';
  function execute(s, kind, command, cwd) {
    const b = bash(), t0 = Date.now(), r = spawnSync(b || command, b ? ['-c', command] : [], { encoding: 'utf8', cwd: cwd || ROOT, maxBuffer: 1 << 28, shell: !b, timeout: 3 * 3600e3 });
    const out = (r.stdout || '') + (r.stderr || ''), code = r.status ?? 1, secs = Math.round((Date.now() - t0) / 100) / 10;
    const d = path.join(files(s.slug).tmp, 'out'); fs.mkdirSync(d, { recursive: true });
    const log = path.join(d, `${now().replace(/[:.]/g, '-')}-${kind}.log`); fs.writeFileSync(log, `$ ${command}\n${out}`);
    const rec = { t: now(), kind, cmd: command, shell: b ? 'bash' : 'platform', cwd: cwd ? rel(cwd) : '.', exit: code, secs, digest: sha256(out).slice(0, 16), head: head(), tree: treeDigest(), ids: perId(out), log: rel(log) };
    if ((kind === 'goal' || kind === 'e2e') && !out.trim()) {
      rec.empty = true;
      console.log('not evidence: the run printed nothing');
    }
    s.runs.push(rec);
    if (code === 0 && !Object.values(rec.ids).includes('fail')) console.log(out.split('\n').slice(-25).join('\n'));
    else console.log(`[bridgecode] ${kind} FAILED: the cause as the output states it (whole output: ${rec.log})\n${causeExcerpt(out)}`);
    console.log(`[bridgecode] ${kind} exit ${code} on ${rec.head.slice(0, 7)} in ${secs}s (digest ${rec.digest}; tree ${rec.tree}; output ${rec.log})`);
    const seen = Object.entries(rec.ids); if (seen.length) console.log('[bridgecode] per ID: ' + seen.map(([k, v]) => `${k} ${v}`).join(', '));
    return rec;
  }
  const lastRun = (s, pred) => [...s.runs].reverse().find(pred);
  const cheapGreen = (s, tree = treeDigest()) => { const r = lastRun(s, (x) => x.kind === 'check'); return r && r.ok && r.tree === tree && (!s.shot || r.t > s.shot.t) ? r : null; };
  const goalRun = (s, g) => { const p = prodFp(s, g), q = readFp(s, g), r = s.recipes[g]; const run = lastRun(s, (x) => x.kind === 'goal' && x.goal === g && x.fp === p && (!r.read || x.rfp === q)); return run?.empty ? null : run; };
  function settle(s, id, tree = treeDigest()) { // pass | fail | unseen | unjudged, from the runs valid now, by the criterion's kind
    const c = critOf(id);
    if (checked(s, c)) { const k = cheapGreen(s, tree) || lastRun(s, (x) => x.kind === 'check' && x.tree === tree), v = k && k.ids[id]; return { v: v || 'unseen', how: 'law check' }; }
    const r = s.recipes[c.goal]; if (!r) return { v: 'unseen', how: `${c.goal} has no recipe` };
    const run = goalRun(s, c.goal); if (!run) return { v: 'unseen', how: `no goal run of ${c.goal} valid for its current files` };
    if (r.assert.includes(id)) return { v: run.ids[id] || 'unseen', how: 'recipe assertion' };
    const j = s.shot && s.shot.verdicts[id]; if (!j || j.run !== run.log) return { v: 'unjudged', how: `read "${r.fields[id]}" in ${r.artifacts || run.log}` };
    return { v: j.v === 'MET' ? 'pass' : 'fail', how: 'judged' };
  }

  // ── The step back (full template, every shot and after every failure) ──
  function stepbackProblems(text, fields) { // content, not layout: each field present, opening a line or after a separator, in any nesting or markup, with its conclusion
    const flat = String(text || '').replace(/\*\*|__|`/g, ''), miss = [];
    for (const [label, content] of STEP_LINES) {
      const esc = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const field = `[\\s>#*+\\-\\d.)]*${esc}(?![\\w-])([^\\n]*)`;
      const m = new RegExp('^' + field, 'im').exec(flat) ?? new RegExp('[:·;|]' + field, 'i').exec(flat);
      if (!m) { miss.push(`"${label}" is missing`); continue; }
      const under = () => { const ls = flat.split('\n'), i = flat.slice(0, m.index + m[0].length).split('\n').length - 1, ind = (l) => l.match(/^\s*/)[0].length, out = []; for (const l of ls.slice(i + 1)) { if (l.trim() && ind(l) <= ind(ls[i])) break; out.push(l); } return out; };
      const conclusion = m[1].replace(/^[^:→]*?[:→]/, '').trim();
      if (content && label !== 'STEP BACK' && !conclusion && !under().some((l) => l.replace(/^[\s>*+\-\d.)]*/, '').trim())) miss.push(`"${label}" has no conclusion (write "none" when it concludes nothing)`);
      if (fields && ['Problem', 'Cause/class', 'Real property', 'Next'].includes(label)) {
        fields[label] = [conclusion, ...under()].join('\n').trim();
      }
    }
    return miss.length === STEP_LINES.length ? ['the step back is absent (the full template, as an analysis of the problem)'] : miss;
  }
  const unchangedNote = (s) => `UNCHANGED STEP BACK: ${s.unchangedFields.join(', ')} (same as the previous step back; the reviewer judges whether they still hold)`;
  const storage = (s) => `record the full step back through stdin or stepback --file temporary/${s.slug}/stepback.md, never in a product file`;
  const reminder = (phase) => `\nPHASE ${phase}. The step back before a shot and after a failure is the full template, written as an analysis of the problem, with the one-block (${CMD} card stepback). ${PRACTICES}`;
  function needPrevent(s, what) {
    if (s.needStep) die(`${what} needs the full step back first (${s.needStep}): write it in the reply as an analysis of the problem, then ${storage(s)}; then ${CMD} block "<the next action, whole>". The template: ${CMD} card stepback`);
    if (s.needBlock) die(`${what} needs the one-block after the step back: ${CMD} block "<the next action, whole>"`);
  }

  // ── Signals: computed; they propose a kit tool, and past a ceiling they force it ──
  function signals(s) {
    const out = [], fc = s.failCount || {};
    for (const [id, n] of Object.entries(fc)) if (n >= 2 && !s.est.includes(id)) {
      out.push({ key: 'fail:' + id, tool: 'breakers', force: n >= 3, text: `${id} not MET in ${n} shots` });
      if (s.solution === 'UNKNOWN_SOLUTION') out.push({ key: 'explore:' + id, tool: 'explore', force: false, text: `${id} not MET in ${n} shots, mechanism in doubt` });
    }
    if ((s.regressions || 0) >= 1) out.push({ key: 'regression', tool: 'breakers', force: s.regressions >= 2, text: `${s.regressions} regression(s) of established criteria` });
    if ((s.noNew || 0) >= 2) out.push({ key: 'nonew', tool: 'breakers', force: s.noNew >= 3, text: `${s.noNew} shots in a row with nothing new MET` });
    for (const [g, n] of Object.entries(s.recipeChanges || {})) if (n >= 2) out.push({ key: 'recipe:' + g, tool: 'replan', force: n >= 3, text: `${g}'s run recipe changed ${n} times` });
    const last = s.runs[s.runs.length - 1];
    if (last && last.kind === 'goal' && last.exit !== 0 && !Object.values(last.ids).includes('fail') && s.runs.some((r) => r.kind === 'check' && r.ok && r.tree === last.tree)) out.push({ key: 'green-goal:' + last.log, tool: 'debug', force: true, text: `cheap checks green while the goal run of ${last.goal} fails with no criterion failing (${last.log})` });
    if (s.shot) { const recs = logLines(s.slug).filter((l) => l.ev === 'debug' && l.shot === s.shot.n), n = (w) => recs.filter((r) => r.where === w).length; const m = n('method') + n('checks') + n('instrument'); if (m >= 2 && m > n('work')) out.push({ key: 'instrument:' + s.shot.n, tool: 'bertram', force: false, text: `debug records under the method and the task's checks (${m}) outnumber those under the work (${n('work')}) in shot ${s.shot.n}` }); }
    try { const m = JSON.parse(readText(path.join(ROOT, METRICS_PATH)) || '{}'); for (const c of m.crossed || []) out.push({ key: 'budget', tool: /test/.test(c) ? 'prune' : 'distill', force: false, text: c }); } catch {}
    const handled = s.kitHandled || [];
    return out.filter((x) => !handled.includes(x.key + (x.force ? '@f' : '@p')));
  }
  const forced = (s) => signals(s).filter((x) => x.force);

  // ── Cards ──
  const cardPath = (name) => path.join(HERE, 'cards', name + '.md');
  const card = (name) => { const t = readText(cardPath(name)); if (t === null) die(`card ${name} is missing from ${rel(path.join(HERE, 'cards'))}`); return t.replace(/\r\n/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '').replaceAll('{{cmd}}', CMD).replaceAll('{{template}}', TEMPLATE).replaceAll('{{format}}', STEP_FORMAT).trim(); };
  const STATE_CARD = { DEFINE: 'define', LOOP: 'loop', GATE: 'gate', ACCEPT: 'accept', REDEFINE: 'redefine', DONE: 'done', STOPPED: 'done' };

  // ── Status ──
  function phase(s) {
    if (s.state !== 'LOOP') return s.state;
    if (!s.shot) return 'between shots';
    return cheapGreen(s) ? `shot ${s.shot.n} goal runs` : `shot ${s.shot.n} build`;
  }
  function defineNeeds(s) {
    const ids = openIds(s), out = [], r = rubric(); // inherited criteria are protected, not defined again
    if (r.errors.length) out.push('the rubric parses: ' + r.errors.join('; '));
    if (!drafted(s)) out.push('the rubric draft in agentic/rubric.md (this task\'s criteria; the inherited ones stay established), then ' + CMD + ' draft "<reason>"');
    const gaps = recipeGaps(s, ids); if (gaps.length) out.push(`a run recipe per goal (${gaps.join('; ')}): ${CMD} recipe <G<n>> --cmd "<command>" --assert <IDs> --field "<ID>=<named field>" "<why>"`);
    const laws = lawGaps(s, ids); if (laws.length) out.push(`each law's check, seen failing then locked (${laws.join(', ')}): ${CMD} law <ID> --check "<command>" --files <f,…>, then ${CMD} baseline <ID>`);
    return out;
  }
  const openAccept = (s) => s.questions.find((q) => q.kind === 'accept' && !q.answer);
  function addQuestion(s, kind, text) {
    const q = { n: s.questions.length + 1, kind, text, t: now(), answer: null };
    s.questions.push(q);
    return q;
  }
  function nextAction(s) {
    if (s.state === 'DONE' || s.state === 'STOPPED') return '-';
    if (s.state === 'ACCEPT') {
      const q = s.questions.findLast((x) => x.kind === 'accept');
      if (q && !q.answer) return `ask question ${q.n}: ${q.text} Invite yes, no, "yes, but…" or "no, but…". Then ${CMD} answer --q ${q.n}`;
      if (q?.answer === 'yes') return `${CMD} advance DONE`;
      if (q?.answer === 'no') return `${CMD} advance LOOP`;
      return `revise the decision by their words and ask it again: ${CMD} question --kind accept "<revised question>"`;
    }
    if (s.needStep) return `the full step back (${s.needStep}), then the one-block`;
    if (s.needBlock) return 'the one-block';
    const f = forced(s); if (f.length) return `FORCED kit: ${f.map((x) => x.tool + ' (' + x.text + ')').join('; ')}: ${CMD} kit <tool> "<reason>", then kit done <n> "<result>"`;
    if (s.state === 'DEFINE') return defineNeeds(s).join('; ') || `${CMD} advance LOOP`;
    if (s.state === 'LOOP') {
      if (!s.shot) return openIds(s).length || goalsDue(s).length ? `${CMD} shot` : `${CMD} advance GATE`;
      const tree = treeDigest(); if (!cheapGreen(s, tree)) return `build, then ${CMD} run -- "<typecheck && lint && affected tests>" (the engine adds the law checks)`;
      const due = goalsDue(s), missing = due.filter((g) => !goalRun(s, g)); if (missing.length) return `${CMD} run --goal (due: ${missing.join(', ')})`;
      const lost = required().filter((c) => due.includes(c.goal) && s.est.includes(c.id) && settle(s, c.id, tree).v === 'fail').map((c) => c.id); if (lost.length) return `regression: ${lost.join(', ')} no longer hold on this tree: repair it (the debug sub-loop), or ${CMD} revert "<why>"`;
      const unjudged = required().filter((c) => due.includes(c.goal) && settle(s, c.id, tree).v === 'unjudged' && (!s.est.includes(c.id) || s.estFp[c.id] !== goalFp(s, c.goal))).map((c) => c.id);
      return unjudged.length ? `${CMD} judge <ID> MET|NOT_MET "<the named field read, and what it shows>" for ${unjudged.join(', ')}` : `${CMD} ratchet`;
    }
    if (s.state === 'GATE') return gateNeeds(s).join('; ') || `${CMD} advance ACCEPT`;
    return '-';
  }
  const openReadOnlyCalls = (s) => Object.entries(s.calls || {}).filter(([, c]) => (c.role === 'reviewer' || (c.role === 'planner' && !c.stepback)) && c.hashes && !c.worktree && !c.judged && !c.replacedBy && c.best === s.best && !['DONE', 'STOPPED'].includes(s.state)).map(([id]) => id);
  const statusLine = (s) => { const sig = signals(s); const ro = openReadOnlyCalls(s); return `${debugOn() ? 'DEBUG · ' : ''}${ro.length ? `READ-ONLY CALL ${ro.join(', ')} OPEN: edit no tracked file until the call closes · ` : ''}BRIDGECODE ${s.slug} (${VERSION}): ${s.solution} · ${phase(s)} · BEST ${(s.best || '').slice(0, 7)} · ${counts(s)}${sig.length ? ' · signals: ' + sig.map((x) => (x.force ? 'FORCED ' : '') + x.tool + ' (' + x.text + ')').join('; ') : ''} · next: ${nextAction(s)}`; };

  // ── The gate: one, entered when nothing required is open; later gates small by construction ──
  const reviewScope = (s) => required().filter((c) => !(c.id in s.reviewedFp) || (!checked(s, c) && s.reviewedFp[c.id] !== goalFp(s, c.goal))).map((c) => c.id);
  function repeatedCommands(s) {
    if (s.state !== 'GATE' || !s.gate) return [];
    const notes = [];
    for (const kind of ['e2e', 'suite']) {
      if (kind === 'e2e' && s.gate.e2e?.waived) continue;
      const run = lastRun(s, (r) => r.kind === kind && r.t >= s.gate.t);
      const command = run?.cmd ?? (kind === 'e2e' ? s.recipes.E2E?.cmd : null);
      if (!command) continue;
      for (const [goal, recipe] of Object.entries(s.recipes)) {
        if (goal !== 'E2E' && recipe.cmd === command) notes.push(`REPEATED COMMAND: ${kind} uses the same command as ${goal}: ${command}`);
      }
    }
    return notes;
  }
  function gateDrift(s) {
    if (head() !== s.best) return 'HEAD differs from BEST. Inspect the branch before verifying.';
    const paths = productChanged();
    return paths.length ? 'Changes outside BEST: ' + paths.join(', ') + '. Keep disposable gate inputs under temporary/gate-inputs/ and update the recipe. For intended product changes use ' + CMD + ' advance LOOP --why "<repair reason>".' : '';
  }
  function gateNeeds(s) {
    const g = s.gate, out = []; if (!g) return ['no gate open'];
    const drift = gateDrift(s); if (drift) return [drift];
    if (g.councilVoid) return [councilRecovery(s)];
    if (!g.e2e) out.push(s.recipes.E2E ? `the e2e goal run of the whole product on BEST: ${CMD} run --e2e, or ${CMD} gate waive-e2e "<why>"` : `the gate recipe: ${CMD} recipe E2E --cmd "<command>" --artifacts "<paths>" "<why>", then ${CMD} run --e2e; or ${CMD} gate waive-e2e "<why>"`);
    if (!g.laws && Object.values(s.laws).some((L) => L.lock)) out.push(`every locked law check run whole on BEST: ${CMD} run -- "<the cheap checks>" (at the gate no law is carried)`);
    if (!g.suite) out.push(s.runs.some((r) => r.kind === 'suite' && !r.rerun) ? `the suite green on BEST: only what failed or changed since its last green run (${CMD} run --kind suite --rerun "<what>" -- "<command>"), or whole (${CMD} run --kind suite -- "<command>")` : `the whole suite on BEST, once: ${CMD} run --kind suite -- "<command>"`);
    const scope = reviewScope(s); if (scope.length) out.push(`${roleRows('reviewer').length === 2 ? (s.gate.disputed ? `the narrowed council review of ${s.gate.disputed.ids.join(', ')} (new evidence, then call reviewer --narrow "<the point and the evidence>" for both seats, judge both)` : 'two fresh council reviewers (call reviewer --key A and --key B, judge both)') : 'one fresh reviewer'} over the computed scope (${scope.join(', ')}): ${CMD} call reviewer, then ${CMD} judge --call <id>`);
    if (!g.consolidate) out.push(`the consolidation: ${CMD} gate consolidate "<what was subtracted, or nothing and why>"`);
    if (!g.condense) out.push(`condensation: ${CMD} gate condense "<vetoes, backlog and memory written>"`);
    const o = openIds(s); if (o.length) out.push('criteria open again: ' + o.join(', ') + ` (${CMD} advance LOOP)`);
    return out;
  }

  // ── Calls: delegates of the kit; a worktree only when independence requires it ──
  let ROLESDATA = null; // roles.json (the edition and the extensions' rows) with the project's overrides applied to every row of a role
  function rolesData() {
    if (ROLESDATA) return ROLESDATA;
    let d = {}; try { d = JSON.parse(readText(path.join(HERE, 'roles.json')) || '{}'); } catch {} d.roles = d.roles || {};
    let o = null; try { o = JSON.parse((readText(path.join(ROOT, '.bridgecode', 'roles.override.json')) || 'null').replace(/^\uFEFF/, '')); } catch { die('.bridgecode/roles.override.json is not valid JSON: fix it ({"<role>": {"model": "…", "effort": "…", "spawn": "…"}}) or remove it'); }
    for (const [role, x] of Object.entries(o || {})) { if (!ROLES_ALL.includes(role) || !x || typeof x !== 'object') die(`.bridgecode/roles.override.json: unknown role ${role} (known: ${ROLES_ALL.join(', ')})`); d.roles[role] = roleRows(role, d).map((r) => ({ ...r, ...(x.model ? { model: x.model } : {}), ...(x.effort ? { effort: x.effort } : {}), ...(x.spawn ? { spawn: x.spawn } : {}), source: (r.source || 'core') + '+override' })); }
    d.override = !!o; return (ROLESDATA = d);
  }
  function coAuthor() {
    const root = rolesData().extensions?.find((x) => x.root?.trim())?.root.trim();
    if (!root) return '';
    const model = root.replace(/\s+(?:low|medium|high|xhigh|max)$/i, '');
    return `\n\nCo-Authored-By: ${model}`;
  }
  function roleRows(role, d = rolesData()) { const r = d.roles[role]; return r && r.length ? r : [{ model: 'root', effort: 'root', spawn: NATIVE[d.edition] || 'Agent tool', context: 'fresh', claim: 'core default', source: 'core' }]; }
  function packetDigest(s, id) { return sha256((readText(path.join(files(s.slug).tmp, 'runs', id, 'packet.md')) || '').split(id).join('<call>')); } // a seat's packet, its own call id aside
  function packetCtx(s, id) { if (s.calls[id]?.ctx) return s.calls[id].ctx; const t = readText(path.join(files(s.slug).tmp, 'runs', id, 'packet.md')) || '', i = t.indexOf('\n## Assignment\n'); return sha256((i < 0 ? t : t.slice(0, i + 15)).split(id).join('<call>')); } // the engine-authored part of a packet (the root's assignment aside), recorded at the call
  const councilRecovery = (s) => `the council's two packets were built on different evidence (${s.gate.councilVoid}), and a judged seat stays judged, so no retry can make them match. ${CMD} advance LOOP --why "<what changed between the seats>", then ${CMD} advance GATE again when LOOP's needs allow, for a fresh council pair on one packet`;
  function voidCouncil(s, why) { s.gate.councilVoid = why; s.gate.failed ??= 'council packets differ: ' + why; save(s, { ev: 'council-void', why }); die(councilRecovery(s)); }
  function roleRow(s, role) { const rows = roleRows(role); return rows[Object.values(s.calls).filter((c) => c.role === role).length % rows.length]; } // several rows of a role take the calls in turn
  const normModel = (m) => (m || '').toLowerCase().replace(/^claude-/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  function findFiles(dir, test, depth = 4, out = []) { if (depth < 0 || !fs.existsSync(dir)) return out; for (const e of fs.readdirSync(dir, { withFileTypes: true })) { const p = path.join(dir, e.name); if (e.isDirectory()) findFiles(p, test, depth - 1, out); else if (test(e.name, p)) out.push(p); } return out; }
  function identity(s, id) { // model and effort from the harness's own record, never from the delegate's reply
    const c = s.calls[id], run = path.join(files(s.slug).tmp, 'runs', id), packet = path.join(run, 'packet.md');
    const codexHome = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
    const fromCodex = (file) => { const tc = (readText(file) || '').split('\n').filter((l) => l.includes('"turn_context"')).pop(); if (!tc) return null; try { const p = JSON.parse(tc).payload; return { model: p.model, effort: p.effort || p.collaboration_mode?.settings?.reasoning_effort }; } catch { return null; } };
    const ev = readText(path.join(run, 'events.jsonl'));
    if (ev) { const m = /"thread_id"\s*:\s*"([^"]+)"/.exec(ev); if (m) { const f = findFiles(path.join(codexHome, 'sessions'), (n) => n.includes(m[1]))[0]; if (f) { const r = fromCodex(f); if (r) return { ...r, how: 'codex exec session log' }; } } return { how: 'events.jsonl without a session record' }; }
    const since = Date.parse(c.t) - 60e3, mine = (p) => { try { return fs.statSync(p).mtimeMs >= since; } catch { return false; } };
    const needle = packet.split(path.sep).join('/'), needle2 = JSON.stringify(packet).slice(1, -1);
    const hit = (p) => { const t = (readText(p) || '').slice(0, 20000); return t.includes(needle) || t.includes(needle2) || t.includes(rel(packet)); };
    const key = ROOT.replace(/[^A-Za-z0-9]/g, '-'), proj = path.join(os.homedir(), '.claude', 'projects', key);
    for (const f of findFiles(proj, (n, p) => n.endsWith('.jsonl') && p.includes('subagents') && mine(p), 3)) if (hit(f)) {
      const t = readText(f) || '', models = [...t.matchAll(/"model":"([^"]+)"/g)].map((x) => x[1]).filter((x) => !x.startsWith('<'));
      if (models.length) return { model: models[models.length - 1], how: 'Claude Code subagent transcript' };
    }
    return { how: 'no harness record found' };
  }
  function citesMissing(text, worktree) {
    const out = [];
    for (const m of text.matchAll(/(?:^|[\s(`'"])([\w./\\-]+\.[A-Za-z0-9]+):(\d+)/g)) {
      const [, p, ln] = m, f = [path.resolve(worktree || ROOT, p), path.resolve(ROOT, p)].find((x) => fs.existsSync(x) && fs.statSync(x).isFile());
      if (!f) out.push(`cites ${p}:${ln}, which does not exist`); else if ((readText(f) || '').split('\n').length < +ln) out.push(`cites ${p}:${ln}, past the end of the file`);
    }
    return out;
  }
  const recipeLine = (g, r) => `- ${g}: \`${r.cmd}\`${r.cwd ? ` (in ${r.cwd})` : ''}${r.artifacts ? ` · artifacts: ${r.artifacts}` : ''}${r.assert.length ? ` · asserted: ${r.assert.join(', ')}` : ''}${Object.keys(r.fields).length ? ' · named fields: ' + Object.entries(r.fields).map(([k, v]) => `${k} = ${v}`).join('; ') : ''}`;

  // ── Debug: the debug sub-loop's records (always), and, when debug is on, refusals and times per shot ──
  function debugReport(s) {
    const L = logLines(s.slug).filter((l) => l.t >= (s.migratedT || '')), out = [], mins = (ms) => Math.round(ms / 6e3) / 10;
    let cur = null; const shots = [];
    for (const l of L) {
      if (l.ev === 'shot') cur = { n: l.n, ids: l.ids, start: l.t, runs: 0, runSecs: 0, refusals: 0, kit: 0, debug: 0, end: null, outcome: null };
      if (!cur) continue;
      if (l.ev === 'run') { cur.runs++; cur.runSecs += l.secs || 0; }
      if (l.ev === 'refused') cur.refusals++;
      if (l.ev === 'kit') cur.kit++;
      if (l.ev === 'debug') cur.debug++;
      if (l.ev === 'ratchet' || l.ev === 'revert') { cur.end = l.t; cur.outcome = l.outcome; cur.newIds = l.newIds || []; shots.push(cur); cur = l.ev === 'revert' && !l.close ? { ...cur, start: l.t, runs: 0, runSecs: 0, refusals: 0, kit: 0, debug: 0, end: null } : null; }
    }
    out.push('DEBUG REPORT (since ' + (s.migratedT || 'the start') + ')');
    for (const x of shots) {
      const span = Date.parse(x.end) - Date.parse(x.start), waits = L.filter((p) => p.ev === 'prompt' && p.t > x.start && p.t < x.end).length, k = (x.newIds || []).length;
      out.push(`- shot ${x.n} (aimed at ${x.ids.length}): ${x.outcome}; ${mins(span)} min; runs ${x.runs} (${mins(x.runSecs * 1000)} min running); debug records ${x.debug}; refusals ${x.refusals}; kit calls ${x.kit}; user prompts during it ${waits}; newly MET ${k} → ${k && span ? Math.round((k / (span / 3.6e6)) * 10) / 10 : 0}/hour`);
    }
    const recs = L.filter((l) => l.ev === 'debug');
    if (recs.length) { out.push('Debug records by WHERE:'); for (const w of [...Object.keys(WHERE), ...Object.keys(WHERE_OLD)]) { const r = recs.filter((x) => x.where === w); if (r.length) out.push(`- ${w}: ${r.length}`, ...r.map((x) => `  - shot ${x.shot ?? '-'} · ${x.symptom} → ${x.cause} (fixed ${x.fixed}; regression test ${x.test}; ${x.scope})`)); } }
    const uni = recs.filter((x) => x.scope === 'universal'); if (uni.length) out.push('Universal (for the method\'s issue log):', ...uni.map((x) => `- ${x.t} · ${x.where} · ${x.symptom} → ${x.cause}`));
    const ref = L.filter((l) => l.ev === 'refused'); if (ref.length) out.push('Refusals:', ...ref.map((r) => `- ${r.t} ${r.cmd}: ${r.msg}`));
    const cand = citable(s.slug).filter((e) => e.kind === 'method');
    if (cand.length) out.push(`Method issue candidates (method records, universal; once the task is DONE or STOPPED: ${CMD} issue draft --task ${s.slug}):`, ...cand.map((e) => `- #${e.n} ${e.line}`));
    return out.join('\n');
  }

  // ── Issue reports: only a transferable method failure, evidenced by a method debug record made during the work ──
  const issueDir = (slug) => path.join(files(slug).dir, 'issue');
  const isMethodRecord = (l) => l.ev === 'debug' && l.where === 'method' && l.scope === 'universal';
  const filled = (v) => typeof v === 'string' && v.trim().length > 0;
  function citable(slug) { // numbered by the task log's line, up to the close: what happened during the work, never the turns that ask for the report
    const out = []; let closed = false;
    (readText(files(slug).log) || '').split('\n').forEach((line, i) => {
      if (closed || !line.trim()) return;
      let l; try { l = JSON.parse(line); } catch { return; }
      const put = (kind, txt) => out.push({ n: i + 1, kind, line: `${(l.t || '').slice(0, 19).replace('T', ' ')} ${txt}` });
      if (l.ev === 'debug') put(isMethodRecord(l) ? 'method' : 'debug', `debug record (${l.where}, ${l.scope}; fixed ${l.fixed}, regression test ${l.test}): ${redact(l.symptom, 200)} → cause: ${redact(l.cause, 200)} · reproduce: ${redact(l.reproduce, 160)}`);
      else if (l.ev === 'refused' || l.ev === 'error') put(l.ev, `the engine ${l.ev === 'refused' ? 'refused' : 'failed on'} \`${l.cmd}\`: ${redact(l.msg, 200)}`);
      else if (l.ev === 'run' && l.exit !== undefined && (l.exit !== 0 || l.ok === false)) put('run', `${l.kind} run${l.goal ? ' ' + l.goal : ''} exited ${l.exit}`);
      else if (l.ev === 'judge' && (l.notMet?.length || l.v === 'NOT_MET')) put('judge', `judged NOT_MET: ${(l.notMet?.length ? l.notMet : [l.id]).join(', ')}`);
      else if (l.ev === 'revert') put('revert', `shot ${l.n} reverted: ${redact(l.why, 200)}`);
      else if (l.ev === 'council-void' || l.ev === 'kit-abandon') put(l.ev, `${l.ev}: ${redact(l.why, 200)}`);
      else if (l.ev === 'advance' && ['REDEFINE', 'STOPPED'].includes(l.to)) put('advance', `advanced to ${l.to}: ${redact(l.why, 200)}`);
      else if (l.ev === 'prompt' && !HARNESS_PROMPT.test(l.text || '')) put('prompt', `owner turn: "${redact(l.text, 200)}"`);
      if (l.ev === 'advance' && ['DONE', 'STOPPED'].includes(l.to)) closed = true;
    });
    return out;
  }
  function installedLine() { // the installation the report names; a local roles override is named, so a report never credits it to a public profile
    let m = null; try { m = JSON.parse(readText(path.join(ROOT, '.bridgecode', 'installation.json')) || 'null'); } catch {}
    if (!m) return 'installation unrecorded';
    let r = null; try { r = JSON.parse(readText(path.join(HERE, 'roles.json')) || 'null'); } catch {}
    const ex = (r?.extensions?.length ? r.extensions : m.extensions || []).map((e) => e.id + (e.source?.version ? ` (${e.source.package} ${e.source.version})` : '')).join(', ');
    return `${m.edition === 'exp' ? 'fusion' : m.edition || 'codex'} edition, ${ex ? 'extensions ' + ex : 'no extensions'}${fs.existsSync(path.join(ROOT, '.bridgecode', 'roles.override.json')) ? ', a local roles.override.json' : ''}`;
  }
  function sinkConfig() { // the owner's own sink; without it nothing leaves the project
    const p = path.join(ROOT, ISSUE_SINK); if (!fs.existsSync(p)) return null;
    let c; try { c = JSON.parse(readText(p)); } catch (e) { die(`${ISSUE_SINK} is not valid JSON: ${e.message}`); }
    const argv = (x) => Array.isArray(x) && x.length > 0 && x.every(filled);
    if (!argv(c?.command)) die(`${ISSUE_SINK}: command must be a nonempty argument array; the report goes to its stdin`);
    if (c.preview !== undefined && !argv(c.preview)) die(`${ISSUE_SINK}: preview must be an argument array`);
    const i = c.command.indexOf('--consent'), consent = c.consent ?? (i >= 0 ? c.command[i + 1] : null);
    if (consent && !path.resolve(ROOT, consent).startsWith(ROOT + path.sep)) die(`${ISSUE_SINK} may name only a consent path inside the project: ${consent}`);
    return { command: c.command, preview: c.preview ?? null, consent };
  }
  const runSink = (argv, input, timeout) => { const r = spawnSync(argv[0] === 'node' ? process.execPath : argv[0], argv.slice(1), { cwd: ROOT, input, encoding: 'utf8', timeout, maxBuffer: 1 << 20 }); return { exit: r.status, stdout: r.stdout || '', stderr: r.stderr || '', error: r.error?.message }; };
  function finishedTask() {
    const t = opt('--task'), b = branch(), slug = t || (b.startsWith('bc/') && fs.existsSync(files(b.slice(3)).state) ? b.slice(3) : latestFinished(['DONE', 'STOPPED'])?.slug);
    if (!slug || !fs.existsSync(files(slug).state)) die(`issue reports a finished task: --task <slug>${t ? ` (agentic/tasks/${t} does not exist)` : ''}`);
    LIVE = slug; lockState(files(slug).state);
    let s; try { LOADED = fs.readFileSync(files(slug).state, 'utf8'); s = JSON.parse(LOADED); } catch { die(`agentic/tasks/${slug}/state.json is unreadable: ${CMD} recover --task ${slug}`); }
    if (s.version !== VERSION) die(`agentic/tasks/${slug} is a ${s.version} record: ${CMD} migrate --task ${slug}`);
    if (!['DONE', 'STOPPED'].includes(s.state)) die(`report a method problem only once the task is resolved: ${slug} is in ${s.state}; accept or stop it first`);
    return s;
  }
  function renderFinding(s, f, listed) {
    const say = (v, name) => { if (!filled(v)) die(`the finding needs ${name} (the schema: ${CMD} issue draft --task ${s.slug})`); return v.trim(); };
    const obj = (v, name) => { if (!v || typeof v !== 'object' || Array.isArray(v)) die(`the finding needs ${name} as an object`); return v; };
    const byN = new Map(listed.map((e) => [e.n, e]));
    const refs = (v, name) => {
      if (!Array.isArray(v) || !v.length || !v.every(Number.isInteger)) die(`the finding needs ${name} as a nonempty array of event numbers`);
      for (const n of v) if (!byN.has(n)) die(`${name} cites event ${n}, which is not a citable event of ${s.slug}: ${CMD} issue draft --task ${s.slug} lists them`);
      return [...new Set(v)];
    };
    const evidence = refs(f.evidence, 'evidence'), cause = obj(f.cause, 'cause'), causeRefs = refs(cause.evidence, 'cause.evidence');
    if (!causeRefs.every((n) => evidence.includes(n))) die('cause.evidence must be part of evidence');
    if (!causeRefs.some((n) => byN.get(n).kind === 'method')) die('cause.evidence must cite a method debug record made during the work (marked [method record] by issue draft): a refusal, failed run or universal product bug alone does not show that the method failed');
    if (!Array.isArray(f.sequence) || !f.sequence.length) die('the finding needs sequence as a nonempty array of {action, expected, observed}');
    const steps = f.sequence.map((x, i) => [`${i + 1}. ${say(x?.action, `sequence[${i}].action`)}`, `   Expected: ${say(x.expected, `sequence[${i}].expected`)}`, `   Observed: ${say(x.observed, `sequence[${i}].observed`)}`].join('\n'));
    const remedy = obj(f.remedy, 'remedy'), regression = obj(f.regression, 'regression'), who = obj(f.attribution, 'attribution');
    return ['# ' + say(f.title, 'title'), '',
      `Bridgecode ${VERSION}, ${installedLine()}; ${s.solution} task ${s.state === 'DONE' ? 'accepted by the owner' : 'stopped'}.`, '',
      '## Goal', say(f.goal, 'goal'), '',
      '## Steps to reproduce', ...steps, '',
      '## Cause', `Supported by events ${causeRefs.map((n) => '#' + n).join(', ')}: ${say(cause.supported, 'cause.supported')}`, `Uncertain: ${say(cause.uncertainty, 'cause.uncertainty')}`, '',
      '## Remedy and proof', say(remedy.change, 'remedy.change'), `Proof: ${say(remedy.proof, 'remedy.proof')}`, '',
      '## General condition', say(f.condition, 'condition'), `Why it transfers: ${say(f.judgment, 'judgment')}`, '',
      '## Regression check', say(regression.check, 'regression.check'), `With the defect: ${say(regression.before, 'regression.before')}`, `Once fixed: ${say(regression.after, 'regression.after')}`, '',
      '## Who did what', `Owner: ${say(who.owner, 'attribution.owner')}`, `Agents: ${say(who.agents, 'attribution.agents')}`, '',
      '## Engine record (task log events)', ...evidence.map((n) => `- #${n} ${byN.get(n).line}`), ''].join('\n');
  }
  const leakText = (found) => found.map((x) => `- ${x.kind}${x.by ? ' (by the sink)' : ''} at ${x.at}: ${x.sample}`).join('\n');
  function issueDraft(s) {
    reopenAfterDecline(s, 'draft');
    const listed = citable(s.slug), dir = issueDir(s.slug), draftFile = path.join(dir, 'draft.md'), src = opt('--file');
    const nothing = `Nothing substantiated to report: ${s.slug} holds no method debug record (debug record --where method --scope universal) made during the work. A product bug, even a universal one, is not a method issue, and a method failure noticed only now has no record to cite. Tell the owner there is nothing to report upstream; show no report preview.`;
    if (!src) {
      if (!listed.some((e) => e.kind === 'method')) return console.log(nothing);
      return console.log([`Citable events of ${s.slug} (task log line numbers, up to the close):`, ...listed.map((e) => `#${e.n} ${e.kind === 'method' ? '[method record] ' : ''}${e.line}`), '', 'Finding (JSON):', JSON.stringify(FINDING, null, 2), '',
        `Report only a transferable Bridgecode method failure: a defect in the engine, its cards, the policy, the specialists or the hook that would recur in another project. A product defect the task found and fixed is not reportable. Write the finding as JSON under temporary/${s.slug}/ and run ${CMD} issue draft --task ${s.slug} --file <it>. For a product-only resolution write {"transferable": false, "judgment": "why"}: nothing is drafted or previewed. State facts a maintainer can reproduce without this project: no absolute paths, emails, credentials, raw logs or transcripts.`].join('\n'));
    }
    let f; try { f = JSON.parse(readText(path.resolve(ROOT, src)) ?? ''); } catch (e) { die(`${src} is not readable JSON: ${e.message}`); }
    if (!f || typeof f !== 'object' || typeof f.transferable !== 'boolean') die('the finding needs "transferable": true or false');
    if (!filled(f.judgment)) die('the finding needs judgment: why it transfers, or why it is product-only');
    fs.rmSync(draftFile, { force: true });
    const keep = s.issue?.submitted ? { submitted: s.issue.submitted } : {};
    if (!f.transferable) {
      s.issue = { ...keep, status: 'product-only', judgment: redact(f.judgment, 400), t: now() }; save(s, { ev: 'issue', step: 'product-only' });
      return console.log('Product-only resolution: no transferable method failure. Tell the owner there is nothing to report upstream; show no report preview.');
    }
    if (!listed.some((e) => e.kind === 'method')) die(nothing);
    const body = renderFinding(s, f, listed), found = leaks(body, ROOT);
    if (found.length) { process.exitCode = 1; return console.log(`The draft holds private details:\n${leakText(found)}\nRedact them in the finding (project-relative terms; no emails, credentials, raw logs or transcripts) and draft again.`); }
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(draftFile, body);
    s.issue = { ...keep, status: 'drafted', draftSha: sha256(body), t: now() }; save(s, { ev: 'issue', step: 'draft', draftSha: s.issue.draftSha });
    console.log(`${body}\nDrafted ${rel(draftFile)}. Read it against the record; to change it, revise the finding and draft again. Then ${CMD} issue preview --task ${s.slug}.`);
  }
  function issuePreview(s) {
    reopenAfterDecline(s, 'preview');
    if (!s.issue?.draftSha || s.issue.status === 'product-only') die(s.issue?.status === 'product-only' ? 'product-only resolution: there is no method finding to preview; tell the owner nothing is reported' : `no method finding drafted: ${CMD} issue draft --task ${s.slug}, judge transfer, then issue draft --file <finding.json>`);
    const body = readText(path.join(issueDir(s.slug), 'draft.md')) || '', sha = sha256(body);
    if (sha !== s.issue.draftSha) die('the draft changed after issue draft: revise the finding and draft again');
    if ((s.issue.submitted || []).includes(sha)) die('this exact report was already submitted: one consent sends once');
    const found = leaks(body, ROOT), cfg = sinkConfig();
    if (cfg?.preview) {
      const r = runSink(cfg.preview, body, 30000);
      if (r.error || r.exit !== 0) die(`the sink preview failed: ${redact(r.error || r.stderr || 'exit ' + r.exit, 300)}`);
      let seen; try { seen = JSON.parse(r.stdout); } catch { die('the sink preview did not print JSON'); }
      if (seen.sha256 !== sha) die(`the sink preview hashed different bytes (${seen.sha256} != ${sha})`);
      for (const x of seen.leaks || []) found.push({ ...x, by: 'sink' });
    }
    if (found.length) { process.exitCode = 1; return console.log(`Not consentable: the report holds private details:\n${leakText(found)}\nRedact them in the finding, draft and preview again. Do not ask for consent on this text.`); }
    const file = path.join(issueDir(s.slug), sha + '.md'); fs.writeFileSync(file, body);
    s.issue = { ...(s.issue.submitted ? { submitted: s.issue.submitted } : {}), status: 'previewed', draftSha: s.issue.draftSha, sha256: sha, bytes: Buffer.byteLength(body), file: rel(file), previewT: now() };
    save(s, { ev: 'issue', step: 'preview', sha256: sha, bytes: s.issue.bytes });
    console.log([body, `sha256 ${sha} · ${s.issue.bytes} bytes · ${rel(file)}`, `sink: ${cfg ? `${ISSUE_SINK}: ${cfg.command.join(' ')}` : `none (${ISSUE_SINK} absent): nothing is sent; after consent the owner files this report themselves`}`,
      `Next: show the owner this exact report and its sha256, and ask once whether to send it. Their next message decides: ${CMD} issue consent --task ${s.slug} --quote "<their reply, verbatim>", or issue decline with the same --quote. Never submit without consent.`].join('\n'));
  }
  function reopenAfterDecline(s, sub) { // a decline ends reporting: only a later owner turn that asks again, quoted whole, reopens it
    const d = s.issue?.declined ?? (s.issue?.status === 'declined' && !s.issue.reopened ? { sha256: s.issue.decision?.sha256, replyT: s.issue.decision?.replyT ?? s.issue.decision?.at } : null);
    if (!d) return;
    const quote = opt('--request');
    if (!filled(quote)) die(`the owner declined the report (${String(d.sha256).slice(0, 12)}): draft, preview and ask nothing again on your own. An earlier instruction, the decline itself or your reading of the situation is not a request. Only if the owner later asks again for a report: ${CMD} issue ${sub} --task ${s.slug} --request "<that turn, verbatim>"; their consent to send stays a separate answer after the new preview.`);
    const last = logLines(s.slug).filter((l) => l.ev === 'prompt' && l.t > d.replyT && !HARNESS_PROMPT.test(l.text || '')).at(-1);
    if (!last) die('no owner turn since the decline: the owner has not asked again, so nothing is drafted, previewed or asked');
    const ws = (x) => String(x).replace(/\s+/g, ' ').trim();
    if (last.requestDigest ? last.requestDigest !== sha256(ws(quote)) : ws(last.text) !== ws(quote)) die(`--request quotes the owner's latest turn since the decline, whole and verbatim.`);
    const { declined, ...rest } = s.issue; s.issue = { ...rest, reopened: { by: 'owner', after: d.sha256, reply: quote, replyT: last.t, at: now() } };
    save(s, { ev: 'issue', step: 'reopen', after: d.sha256, reply: quote.slice(0, 400) });
  }
  function ownerReply(s, sub) { // fresh: the owner's latest turn after the preview, quoted whole; bound to the previewed bytes
    if (s.issue?.status !== 'previewed') die(`${sub} answers a preview: ${CMD} issue preview --task ${s.slug}, then ask the owner once`);
    const quote = opt('--quote'); if (!filled(quote)) die(`issue ${sub} --quote "<the owner's reply after the preview, verbatim>"`);
    const last = logLines(s.slug).filter((l) => l.ev === 'prompt' && l.t > s.issue.previewT && !HARNESS_PROMPT.test(l.text || '')).at(-1);
    if (!last) die('no owner turn since the preview: show the report and its sha256, ask once, and quote their reply');
    const ws = (x) => String(x).replace(/\s+/g, ' ').trim();
    if (ws(last.text) !== ws(quote)) die(`quote the owner's latest turn since the preview, whole and verbatim. Recorded: ${JSON.stringify(String(last.text).slice(0, 400))}`);
    const body = readText(path.resolve(ROOT, s.issue.file)); if (!body || sha256(body) !== s.issue.sha256) die('the previewed report changed after the preview: preview again and ask again');
    return { approved: sub === 'consent', by: 'owner', sha256: s.issue.sha256, at: now(), reply: last.text, replyT: last.t, task: s.slug };
  }
  function issueSubmit(s) {
    if (s.issue?.status !== 'consented') die(s.issue?.status === 'submitted' ? 'already submitted: one consent sends once' : `submit needs the owner's consent to the previewed report: ${CMD} issue preview, ask, then issue consent`);
    const cfg = sinkConfig();
    if (!cfg) die(`no report sink is configured (${ISSUE_SINK}), so nothing is sent: Bridgecode never contacts a tracker by itself. Give the owner ${s.issue.file} to file themselves.`);
    const body = readText(path.resolve(ROOT, s.issue.file)) || '', sha = sha256(body);
    if (sha !== s.issue.sha256 || s.issue.consent?.sha256 !== sha) die('the report changed after consent: preview again and ask again');
    if ((s.issue.submitted || []).includes(sha)) die('this exact report was already submitted: one consent sends once');
    if (leaks(body, ROOT).length) die('the report holds private details: redact, preview again and ask again');
    if (cfg.consent) { let given = null; try { given = JSON.parse(readText(path.resolve(ROOT, cfg.consent))); } catch {} if (given?.sha256 !== sha || given.approved !== true) die(`the consent record at ${cfg.consent} does not cover this report: ask again`); }
    const r = runSink(cfg.command, body, 60000), sink = { command: cfg.command, exit: r.exit, stdout: r.stdout.slice(0, 4000), stderr: r.stderr.slice(0, 4000), error: r.error };
    if (!r.error && r.exit === 0) {
      s.issue = { ...s.issue, status: 'submitted', submitted: [...(s.issue.submitted || []), sha], submittedT: now(), sink };
      save(s, { ev: 'issue', step: 'submit', sha256: sha, exit: 0 }); return console.log(`submitted ${sha}: ${r.stdout.trim()}`);
    }
    s.issue = { ...s.issue, status: 'refused', refusedT: now(), sink }; save(s, { ev: 'issue', step: 'sink-refused', sha256: sha, exit: r.exit });
    process.exitCode = 1; console.log(`The sink refused the report (exit ${r.exit}): ${redact(r.stdout || r.stderr || r.error || '', 600)}\nRedact what it names, draft and preview again, and ask the owner again: the earlier consent covers only the earlier bytes.`);
  }
  function issue() {
    const s = finishedTask(), sub = a[0]?.startsWith('--') ? null : a.shift();
    if (sub === 'draft') return issueDraft(s);
    if (sub === 'preview') return issuePreview(s);
    if (sub === 'consent') {
      const record = ownerReply(s, 'consent'), cfg = sinkConfig(), out = [path.join(issueDir(s.slug), `consent-${record.sha256}.json`), ...(cfg?.consent ? [path.resolve(ROOT, cfg.consent)] : [])];
      for (const p of out) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(record, null, 1) + '\n'); }
      s.issue = { ...s.issue, status: 'consented', consent: record, consentFiles: out.map(rel) }; save(s, { ev: 'issue', step: 'consent', sha256: record.sha256, reply: record.reply.slice(0, 400) });
      return console.log(`consent recorded for ${record.sha256} (${out.map(rel).join(', ')}). ${cfg ? `${CMD} issue submit --task ${s.slug} sends exactly the previewed bytes once.` : `No sink is configured: give the owner ${s.issue.file} to file themselves; nothing is sent.`}`);
    }
    if (sub === 'decline') {
      const record = ownerReply(s, 'decline'); s.issue = { ...s.issue, status: 'declined', decision: record, declined: { sha256: record.sha256, replyT: record.replyT } }; save(s, { ev: 'issue', step: 'decline', sha256: record.sha256, reply: record.reply.slice(0, 400) });
      return console.log(`declined ${record.sha256}: nothing was sent and no consent was recorded. Reporting ends here: draft, preview and ask nothing more, even if an earlier instruction anticipated a second round. Only a later owner turn that asks again reopens it (issue draft|preview --request "<that turn, verbatim>").`);
    }
    if (sub === 'submit') return issueSubmit(s);
    die('issue draft [--file <finding.json>] | preview (after a decline, either with --request "<the owner\'s later turn asking again>") | consent --quote "<owner reply>" | decline --quote "<owner reply>" | submit, each with [--task <slug>] of a DONE or STOPPED task');
  }

  // ── Commands ──
  const text = (what) => { const t = a.join(' ').trim(); if (!t) die(`give ${what}`); return t; };
  const fresh = () => ({ est: [], estFp: {}, reviewedFp: {}, failCount: {}, regressions: 0, noNew: 0, amends: {}, recipeChanges: {}, kitHandled: [], recipes: {}, laws: {}, shots: [], shot: null, needBlock: false, block: null, runs: [], kit: [], calls: {}, questions: [], gates: [], gate: null, notes: [], backlog: [], vetoes: [], proposals: [] });
  const COMMANDS = {
    'merge-spec'() {
      // Offer a reviewable conversion, leaving both user-owned inputs untouched.
      const rubricText = readText(path.join(ROOT, 'agentic/rubric.md'));
      const legacy = readText(path.join(ROOT, 'agentic/spec.md'));
      if (!rubricText || !legacy) die('Need both legacy memory files. New projects start with ## Specification in agentic/rubric.md.');
      try { process.stdout.write(mergeSpecification(rubricText, legacy)); }
      catch (error) { die(error.message); }
    },
    help() { console.log(`Bridgecode engine ${VERSION}. Commands: merge-spec (print combined rubric for review) · init <KNOWN_SOLUTION|UNKNOWN_SOLUTION> <slug> "<reason>" · migrate · status [--line] · stepback [--file f] · block "<text>" · solution KNOWN_SOLUTION|UNKNOWN_SOLUTION · draft "<reason>" [--reopen <IDs>] · recipe <G<n>|E2E> --cmd "<command>" [--cwd <dir>] [--artifacts "<paths>"] [--files <globs>] [--assert <IDs>] [--field "<ID>=<named field>"]… [--read "<command that reads the produced artifacts>" --read-files <globs>] "<why>" · law <ID|RT<n>> --check "<command>" --files <f,…> [--covers <globs>] · law <ID> --by-goal "<why its goal run settles it>" · baseline <ID> [--mutant "<what was broken>" --mutant-files <f,…> | --without <the fix's files: as at BEST, new ones absent, restored after>] · amend <ID> [--files <f,…>] "<reason>" · advance <STATE> [--why "<…>"] · shot · shot --reaim "<why the open criteria changed>" · run [--cwd <dir>] -- "<cheap checks; {changed} = product files changed since BEST>" · run --goal [<G,…>] · run --goal <G,…> --override "<why the change cannot affect them>" · run --kind suite [--rerun "<what>"] -- "<command>" · run --e2e · judge <ID> MET|NOT_MET "<evidence>" · ratchet [--partial] · revert "<why>" [--close] · kit <tool> "<reason>" · kit done <n> "<result>" · call <role> [--ids <IDs>] [--worktree] [--key k] [--narrow "<the contested point and the new evidence>"] · check --call <id> · judge --call <id> · gate waive-e2e|consolidate|condense "<…>" · question [--kind accept|stop|replan|other] "<text>" · answer --q <n> yes|no|yes-but|no-but --quote "<the user's words>" · report · recall <regex> · note|backlog|veto "<…>" · resolve <n> "<…>" · metrics · debug on|off|report · debug record --symptom … --reproduce … --cause … --where work|method|checks|surroundings|other --scope universal|local --fixed yes|no --test yes|no · issue draft [--file <finding.json>] | preview | consent --quote "<owner reply>" | decline --quote "<owner reply>" | submit [--task <slug>] (after DONE or STOPPED: a transferable method failure, sent only with the owner's consent to the previewed bytes and only to ${ISSUE_SINK}; after a decline, draft or preview only with --request "<the owner's later turn asking again, verbatim>") · card <name> · flow · fact "<the fact>" --why "<where it recurred>" · recover · turn (hook). A semi-open refusal names --override "<why>": it is recorded, counted in report and read by the gate's reviewer.`); },
    flow() { console.log(card('flow')); },
    card() { let t = card(a[0] || 'stepback'); if (activeSlug()) t = t.replace(TEMPLATE.split('\n')[0], header(load())); console.log(t); },
    init() {
      const [k, slug, ...why] = a; if (!SOLUTIONS.includes(k) || !/^[a-z0-9][a-z0-9-]*$/.test(slug || '') || !why.join(' ').trim()) die('init <KNOWN_SOLUTION|UNKNOWN_SOLUTION> <slug> "<reason>"');
      if (fs.existsSync(files(slug).state)) die(`agentic/tasks/${slug} exists`);
      // BEST is a commit: no task starts where Git has none to keep.
      if (git(['rev-parse', '-q', '--verify', 'HEAD']).code) die('this folder has no Git repository with a commit, and the engine keeps every task\'s best version as a commit. Ask the user first; on their yes: git init (if there is no repository), a .gitignore that keeps installed dependencies and secrets out, git add -A, git commit -m "Baseline before Bridgecode"; then init again.');
      const startBranch = git(['branch', '--show-current']).out.trim();
      const b = git(['checkout', '-q', '-b', 'bc/' + slug]); if (b.code) die((b.out + b.err).trim());
      const s = { version: VERSION, slug, reason: why.join(' '), solution: k, state: 'DEFINE', base: head(), best: head(), ...fresh(), needStep: 'DEFINE opens', drafted: false, t: now() }; inherit(s);
      if (startBranch) s.startBranch = startBranch;
      s.laws = Object.fromEntries(Object.entries(latestFinished(['DONE'])?.laws || {}).filter(([, law]) => law.lock));
      LIVE = slug; save(s, { ev: 'init', solution: k, reason: s.reason }); console.log(`task ${slug} on bc/${slug}, DEFINE; ${s.inherited.length} criteria of earlier tasks inherited as established (reopen one with draft --reopen).${reminder('DEFINE')}\n\n${card('define')}`);
    },
    migrate() { // a 4.6.3-exp record continues: BEST, the criteria established, questions, backlog, vetoes, notes, open proposals
      const slug = opt('--task') || (branch().startsWith('bc/') ? branch().slice(3) : null); if (!slug || !fs.existsSync(files(slug).state)) die('migrate --task <slug>');
      LIVE = slug; lockState(files(slug).state);
      const o = JSON.parse(fs.readFileSync(files(slug).state, 'utf8')); if (o.version === VERSION) die('already ' + VERSION); if (![...FLOW_VERSIONS, ...SAME_FORMAT].includes(o.version)) die(`this engine migrates ${[...FLOW_VERSIONS, ...SAME_FORMAT].join(', ')} records; ${slug} is ${o.version}`);
      fs.copyFileSync(files(slug).state, path.join(files(slug).dir, `state-${o.version}.json`));
      if (SAME_FORMAT.includes(o.version)) { // the same record format: everything continues as it was, under this engine's version
        LOADED = fs.readFileSync(files(slug).state, 'utf8'); const s = { ...o, version: VERSION, migratedFrom: o.version, migratedT: now() };
        save(s, { ev: 'migrate', from: o.version, best: s.best, est: (s.est || []).length }); return console.log(`migrated ${slug} from ${o.version}: the record continues unchanged in ${s.state}, BEST ${(s.best || '').slice(0, 7)}, ${counts(s)}; the old record is kept as state-${o.version}.json. Next: ${nextAction(s)}`);
      }
      const kindOf = (t) => (/accept/i.test(t) ? 'accept' : /stop/i.test(t) ? 'stop' : 'other');
      const s = { version: VERSION, slug, reason: o.reason, solution: o.known ? 'KNOWN_SOLUTION' : 'UNKNOWN_SOLUTION', state: ['DONE', 'STOPPED', 'ACCEPT', 'DEFINE', 'REDEFINE'].includes(o.state) ? o.state : 'LOOP', base: o.base, best: o.best || head(), ...fresh(), est: [...(o.est || [])], questions: (o.questions || []).map((q) => ({ n: q.n, kind: kindOf(q.text), text: q.text, t: q.t, answer: q.answer === 'revised' ? 'yes-but' : q.answer, quote: q.quote || null })), notes: [...(o.notes || [])], backlog: [...(o.backlog || [])], vetoes: [...(o.vetoes || [])], proposals: (o.proposals || []).filter((p) => !p.resolved), needStep: `migrated from ${o.version}`, t: o.t || now(), migratedFrom: o.version, migratedT: now() };
      LIVE = slug; save(s, { ev: 'migrate', from: o.version, best: s.best, est: s.est.length }); console.log(`migrated ${slug} from ${o.version}: ${s.state}, BEST ${s.best.slice(0, 7)}, ${counts(s)}; the old record is kept as state-${o.version}.json. Record a run recipe per goal with open criteria (${CMD} recipe). Next: ${nextAction(s)}`);
    },
    status() {
      const s = load();
      if (flag('--line')) return console.log(statusLine(s));
      const sig = signals(s), out = [statusLine(s), '', `STATE ${s.state} · ${s.solution}`];
      const rs = Object.entries(s.recipes); out.push('RUN RECIPES' + (rs.length ? ':' : ': none yet'), ...rs.map(([g, r]) => recipeLine(g, r)));
      const ls = Object.entries(s.laws); if (ls.length) out.push('LAWS: ' + ls.map(([id, L]) => `${id} ${L.lock ? 'locked' : 'not yet baselined'} (${L.check})`).join('; '));
      if (s.shot) out.push(`SHOT ${s.shot.n}: aimed at ${s.shot.ids.join(', ')} · judged: ${Object.entries(s.shot.verdicts).map(([k, v]) => `${k} ${v.v}`).join(', ') || 'none'}`);
      out.push(`OPEN (CORE first): ${openIds(s).join(', ') || 'none'}`);
      const fx = facts(); if (fx.length) out.push('PROJECT FACTS:', ...fx);
      if (s.state === 'LOOP') { out.push(`GOALS DUE (open, or touched since established): ${goalsDue(s).join(', ') || 'none'}`); const u = unplaced(s); if (u.length) out.push(`CHANGED OUTSIDE EVERY GOAL'S FILES (no goal reruns for them; judge whether one should: ${CMD} run --goal <G>): ${u.slice(0, 20).join(', ')}`); }
      if ((s.overrides || []).length) out.push(`OVERRIDES (${s.overrides.length}, read at the gate): ` + s.overrides.slice(-5).map((o) => `${o.cmd}: ${o.reason}`).join(' | '));
      if (s.state === 'GATE') out.push(`REVIEW SCOPE (computed): ${reviewScope(s).join(', ') || 'none'}`);
      out.push(`SPECIALISTS (read in full before the decision they govern): ${specialists(s).join(', ')}`);
      if (sig.length) out.push('SIGNALS (computed): ' + sig.map((x) => `${x.force ? 'FORCED ' : 'proposed '}${x.tool}: ${x.text}`).join('; '));
      if (s.unchangedFields?.length) out.push(unchangedNote(s));
      out.push(...repeatedCommands(s));
      const q = s.questions.filter((x) => !x.answer); if (q.length) out.push('OPEN QUESTIONS: ' + q.map((x) => `${x.n} (${x.kind}): ${x.text.slice(0, 120)}`).join(' | '));
      const pr = s.proposals.filter((p) => !p.resolved); if (pr.length) out.push('RUBRIC PROPOSALS: ' + pr.map((p, i) => `${i + 1}. ${p.text.slice(0, 160)}`).join(' | '));
      out.push(shellHint());
      const rd = rolesData(), rr = Object.entries(rd.roles); if (rr.length) out.push('', 'ROLES (roles.json' + (rd.override ? ' + .bridgecode/roles.override.json' : '') + ')', ...rr.map(([r, rows]) => `- ${r}: ${rows.map((x) => `${x.model} ${x.effort} via ${x.spawn}`).join(' + ')}`), '');
      out.push(`NEXT: ${nextAction(s)}`, reminder(phase(s)), '', 'CARD', card(STATE_CARD[s.state]));
      console.log(out.join('\n'));
    },
    stepback() {
      const s = load(), f = opt('--file'), inProject = f && path.relative(ROOT, path.resolve(ROOT, f)).split(path.sep).join('/');
      if (inProject && !inProject.startsWith('../') && !path.isAbsolute(inProject) && !/^(?:temporary|\.git)\//.test(inProject)) die(`${f} would sit among the product files and be committed by the ratchet: ${storage(s)}`);
      let t = f ? readText(path.resolve(ROOT, f)) : ''; if (!f) { try { t = fs.readFileSync(0, 'utf8'); } catch { t = ''; } }
      if (!t || !t.trim()) die(`${storage(s)}. The template:\n${TEMPLATE}`);
      const fields = {}, miss = stepbackProblems(t, fields); if (miss.length) die(`the step back is incomplete: ${miss.join('; ')}. ${storage(s)}. The template:\n${TEMPLATE}`);
      const hp = headerProblem(s, t); if (hp) soft(s, hp + ". " + storage(s));
      const previous = s.stepFields ?? {};
      if (!s.stepFields) stepbackProblems(logLines(s.slug).findLast((l) => l.ev === 'stepback')?.text, previous);
      s.unchangedFields = Object.keys(fields).filter((key) => fields[key] && fields[key] === previous[key]);
      if (s.unchangedFields.length === 4) soft(s, unchangedNote(s) + ". " + storage(s));
      s.stepFields = fields;
      const why = s.needStep; s.needStep = null; s.needBlock = true; board(s, 'STEP BACK', t);
      save(s, { ev: 'stepback', why, text: t.slice(0, 12000), override: OVR || undefined }); console.log(`step back recorded${why ? ' (' + why + ')' : ''}; now the one-block: ${CMD} block "<the next action, whole>"`);
    },
    block() { const s = load(); if (s.needStep) needPrevent(s, 'the one-block'); const t = text('the next action, whole'); s.block = { t: now(), text: t }; s.needBlock = false; board(s, 'ONE-BLOCK', t); save(s, { ev: 'block', text: t }); console.log('one-block recorded. Next: ' + nextAction(s)); },
    solution() { const s = load(), v = a[0]; if (!SOLUTIONS.includes(v)) die('solution KNOWN_SOLUTION|UNKNOWN_SOLUTION'); s.solution = v; save(s, { ev: 'solution', solution: v }); console.log('recorded: ' + v); },
    draft() {
      const s = load(), reopen = list(opt('--reopen')), why = text('the reason for the rubric change'), r = rubric(); if (r.errors.length) die('the rubric does not parse: ' + r.errors.join('; '));
      const bad = reopen.filter((id) => !s.est.includes(id)); if (bad.length) die(`--reopen takes established criteria; not established: ${bad.join(', ')}`);
      const prior = parseRubric(git(['show', 'HEAD:agentic/rubric.md']).out);
      if (prior.specification !== r.specification && s.est.some(id => !reopen.includes(id)))
        die('Specification changed. Reopen established criteria with --reopen ' + s.est.join(',') + ' and verify against the revised contract.');
      const was = prior.crit, reworded = s.est.filter((id) => !reopen.includes(id) && r.crit.some((c) => c.id === id && was.some((w) => w.id === id && w.raw.trim() !== c.raw.trim())));
      if (reworded.length) soft(s, `established criteria whose line changed: ${reworded.join(', ')}; their evidence was judged against the old wording: reopen them (--reopen ${reworded.join(',')}) so their goal runs settle the new one`);
      stageFiles(['agentic/rubric.md']);
      if (git(['diff', '--cached', '--quiet', '--', 'agentic/rubric.md']).code !== 0) { const c = git(['commit', '-q', '-m', `Rubric draft: ${why.slice(0, 72)}\n\n${why}${coAuthor()}`, '--', 'agentic/rubric.md']); if (c.code) commitRefused(c, 'the draft is not recorded; fix what it reports, then draft again'); s.best = head(); }
      s.drafted = true; const gone = s.est.filter((id) => !r.crit.some((x) => x.id === id)); s.est = s.est.filter((id) => !gone.includes(id) && !reopen.includes(id));
      for (const id of [...gone, ...reopen]) { delete s.estFp[id]; delete s.reviewedFp[id]; }
      const exclusions = r.crit.filter(c => c.unsupported && !/^(none|n\/a|—)$/i.test(c.unsupported)).map(c => [c.id, c.unsupported]);
      if (exclusions.length) console.log('Check each exclusion against the original request before locking. Remove unsupported assumptions: ' + JSON.stringify(exclusions));
      save(s, { ev: 'draft', why, hash: r.hash, reopen, exclusions }); console.log(`rubric draft recorded (${r.hash.slice(0, 12)})${gone.length ? '; no longer in the rubric: ' + gone.join(', ') : ''}${reopen.length ? '; reopened: ' + reopen.join(', ') : ''}. ${counts(s)}.`);
    },
    recipe() {
      const s = load(), g = a.shift(), command = opt('--cmd'), cwd = opt('--cwd'), artifacts = opt('--artifacts') || '', fl = list(opt('--files')), read = opt('--read'), rf = list(opt('--read-files')), assert = list(opt('--assert')), fieldArgs = opts('--field'), why = a.join(' ').trim();
      if (!/^(G\d+|E2E)$/.test(g || '') || !command || !why || (!!rf.length && !read)) die('recipe <G<n>|E2E> --cmd "<one command or walk that runs the real product on a real input>" [--cwd <dir>] [--artifacts "<what shows the result>"] [--files <globs the run depends on; none = every product file>] [--read "<the command that reads the saved artifacts and prints the per-ID results>" --read-files <its globs>] [--assert <IDs the run asserts>] [--field "<ID>=<the named field the root reads>"]… "<why>"');
      if (g !== 'E2E' && !rubric().goals.some((x) => x.id === g)) die(`${g} is not a goal in the rubric`);
      const fields = {}; for (const f of fieldArgs) { const m = /^(G\d+\.C\d+)\s*=\s*(\S.*)$/.exec(f); if (!m) die('--field "<ID>=<the named field the root reads>"'); fields[m[1]] = m[2]; }
      const own = required().filter((c) => c.goal === g).map((c) => c.id), stray = [...assert, ...Object.keys(fields)].filter((id) => !own.includes(id)); if (stray.length) die(`not criteria of ${g}: ${stray.join(', ')}`);
      const both = assert.filter((id) => fields[id]); if (both.length) die(`${both.join(', ')}: settled by an assertion or by a named field, not both`);
      const prev = s.recipes[g]; s.recipes[g] = { cmd: command, cwd, artifacts, files: fl, read: read || null, readFiles: rf, assert, fields, why, t: now() };
      if (prev && s.state !== 'DEFINE' && (prev.cmd !== command || JSON.stringify(prev.files) !== JSON.stringify(fl))) s.recipeChanges[g] = (s.recipeChanges[g] || 0) + 1; // a change to how it is read is not a re-plan
      save(s, { ev: 'recipe', goal: g, cmd: command, read, assert, fields, files: fl, readFiles: rf, why, changed: !!prev });
      const gaps = g === 'E2E' ? [] : recipeGaps(s, own); console.log(`run recipe ${g} ${prev ? 'changed' : 'recorded'}.${gaps.length ? ' Still unsettled: ' + gaps.join('; ') : ''}`);
      console.log(`Recorded files: ${fl.join(', ') || 'all product files'}${rf.length ? ' · read files: ' + rf.join(', ') : ''}`);
      const named = [...new Set(why.split(/\s+/))].filter((word) => {
        try { return fs.statSync(path.resolve(ROOT, word), { throwIfNoEntry: false })?.isFile(); }
        catch { return false; }
      });
      if (named.length) console.warn(`WARNING: the reason names existing files: ${named.join(', ')}. If the shell split --files, quote the entire comma-separated list.`);
    },
    law() {
      const s = load(), id = a.shift(), check = opt('--check'), lf = list(opt('--files')), covers = list(opt('--covers')), byGoal = opt('--by-goal');
      if (byGoal !== null) { // a law-tagged criterion shown by its goal run (a named field), not by a check: the root's recorded decision
        const c = critOf(id); if (!c || !isLaw(c) || !byGoal.trim()) die('law <G<n>.C<n> tagged law> --by-goal "<why its goal run shows it>"'); if (s.laws[id]) die(`${id} has a law check; amend it instead`);
        (s.byGoal ??= {})[id] = byGoal; save(s, { ev: 'law-by-goal', id, why: byGoal }); return console.log(`${id} is shown by ${c.goal}'s goal run: give it a named field (${CMD} recipe ${c.goal} … --field "${id}=<field>"), then judge it.`);
      }
      if (!LAW_ID.test(id || '') || !check || !lf.length) die('law <ID|RT<n>> --check "<command>" --files <the check files> [--covers <globs of the product files the property depends on; none = the goal\'s files, or every product file>] (RT<n>: a regression test written from a bug) · law <ID> --by-goal "<why>"');
      if (id.startsWith('G')) { const c = critOf(id); if (!c) die(`${id} is not in the rubric`); if (!isLaw(c)) die(`${id} is not tagged law: only laws (a universal property, or a failure that happened) get a check written first; tag it law in the rubric, or show it by its goal's goal run`); }
      const notCheck = lf.filter((f) => !check.includes(f) && !isCheckFile(f)); if (notCheck.length) soft(s, `--files locks what it lists, and ${notCheck.join(', ')} is neither named by --check nor a test or script: a product file locked here freezes code the shots must change. Name the check's own files in --files, and the product files the property depends on in --covers`);
      const ignored = lf.filter((f) => git(['check-ignore', '-q', '--', f]).code === 0); if (ignored.length) die(`check files must be committable, and these are git-ignored: ${ignored.join(', ')}`);
      if (s.laws[id] && s.laws[id].lock) die(`${id}'s check is locked: ${CMD} amend ${id} --files <…> "<reason>"`);
      s.laws[id] = { check, files: lf, covers, lock: null, lockT: null, baseline: null, passFp: null, t: now() }; if (s.byGoal) delete s.byGoal[id];
      save(s, { ev: 'law', id, check, files: lf, covers }); console.log(`law ${id} recorded. Write its check (assert ${id} by name, one line per ID: use a verbose reporter), then ${CMD} baseline ${id}.`);
    },
    baseline() {
      const s = load(), id = a.shift(), L = s.laws[id]; if (!L) die(`baseline <law ID> (record it first: ${CMD} law <ID> --check "<command>" --files <f,…>)`); if (L.lock) die(`${id} is locked already`);
      needPrevent(s, 'the baseline run');
      const mutant = opt('--mutant'), mf = list(opt('--mutant-files')), wo = list(opt('--without')); if (!!mutant !== !!mf.length) die('--mutant "<what was broken>" goes with --mutant-files <the files broken on purpose>');
      if (mutant && wo.length) die('one mutant per baseline: --mutant (a deliberate break in place) or --without <files> (the fix taken away: the files as at BEST, new ones absent)');
      const absent = mf.filter((f) => git(['cat-file', '-e', `HEAD:${f}`]).code !== 0); if (absent.length) die(`--mutant-files restores each file to BEST after the run, so each must exist there; not at BEST: ${absent.join(', ')}. Nothing was run. Break a file that exists at BEST, or take the new file away for the run with ${CMD} baseline ${id} --without ${absent.join(',')} (restored exactly after)`);
      const mfs = mutant ? mf : wo, dirty = changed(); if (mfs.length) { const clean = mfs.filter((f) => !dirty.includes(f)); if (clean.length) die(mutant ? `--mutant-files must hold the deliberate break; unchanged: ${clean.join(', ')}` : `--without takes away a change; unchanged since BEST: ${clean.join(', ')}`); }
      const keep = path.join(files(s.slug).tmp, `mutant-${id}`); // the working copies, kept: a break in place restores to BEST with them saved; --without restores them exactly
      const saved = mfs.map((f) => { const p = path.resolve(ROOT, f), there = fs.existsSync(p); if (there) { fs.mkdirSync(path.dirname(path.join(keep, f)), { recursive: true }); fs.copyFileSync(p, path.join(keep, f)); } return { f, p, there }; });
      const mutantDiff = mfs.length ? git(['diff', 'HEAD', '--', ...mfs]).out : null;
      if (wo.length) for (const { f, p } of saved) { const atBest = git(['cat-file', '-e', `${s.best}:${f}`]).code === 0; if (atBest) fs.writeFileSync(p, spawnSync('git', ['-c', 'safe.directory=*', 'show', `${s.best}:${f}`], { cwd: ROOT, maxBuffer: 1 << 28 }).stdout); else fs.rmSync(p, { force: true }); }
      let r; try { r = execute(s, 'baseline', L.check); } finally {
        if (wo.length) { for (const { f, p, there } of saved) if (there) { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.copyFileSync(path.join(keep, f), p); } else fs.rmSync(p, { force: true }); console.log(`the change is back: ${wo.join(', ')} (exactly as before the run)`); }
      }
      if (wo.length) r.mutant = { why: `without ${wo.join(', ')}`, files: wo, without: true };
      if (mutant) { const back = git(['checkout', 'HEAD', '--', ...mf]); if (back.code) die(`the mutant could not be restored (${(back.out + back.err).trim()}); restore ${mf.join(', ')} to HEAD by hand (the working copies are kept in ${rel(keep)}); no baseline was recorded`); r.mutant = { why: mutant, files: mf }; console.log(`mutant restored to BEST: ${mf.join(', ')} (only these; the working copies are kept in ${rel(keep)}, in case they held pending work)`); }
      if (mfs.length) fs.writeFileSync(path.join(files(s.slug).tmp, `mutant-${id}.diff`), mutantDiff);
      if (r.ids[id] !== 'fail') { save(s, { ev: 'run', kind: 'baseline', exit: r.exit, secs: r.secs, digest: r.digest }); die(`the baseline must show ${id} failing; got ${r.ids[id] || 'unseen'}. Assert it by name so the output prints it. When the property already holds, break it on purpose in files clean at BEST, then ${CMD} baseline ${id} --mutant "<what was broken>" --mutant-files <f,…>`); }
      let committed = false; // the locked check joins BEST first, so the lock holds what was committed (a commit hook may reformat it), a revert keeps it and the gate's tree stays clean
      if (head() === s.best) { stageFiles(L.files); if (git(['diff', '--cached', '--quiet', '--', ...L.files]).code !== 0) { const c = git(['commit', '-q', '-m', `Law ${id}: check seen failing, locked\n\n${L.check}${coAuthor()}`, '--', ...L.files]); if (c.code) commitRefused(c, `${id} stays unlocked; fix what it reports, then ${CMD} baseline ${id} again`); s.best = head(); committed = true; } }
      L.baseline = { t: r.t, digest: r.digest, log: r.log, mutant: r.mutant || null }; L.passFp = null; relock(s, id, L.files); L.lockT = now();
      save(s, { ev: 'baseline', id, exit: r.exit, secs: r.secs, digest: r.digest }); console.log(`baseline recorded: ${id} fails as it should; its check files are LOCKED${committed ? ' and committed to BEST' : ''}, and run with every cheap check from now on.`);
    },
    amend() {
      const s = load(), id = a.shift(), L = s.laws[id], fl = list(opt('--files')), why = text('the reason the locked check changes'); if (!L || !L.lock) die('amend <locked law ID> [--files <f,…>] "<reason>" (only laws are locked)');
      const notCheck = fl.filter((f) => !L.check.includes(f) && !isCheckFile(f)); if (notCheck.length) soft(s, `--files locks what it lists, and ${notCheck.join(', ')} is neither named by the check nor a test or script: a product file locked here freezes code the shots must change`);
      for (const f of fl) if (!L.files.includes(f)) L.files.push(f);
      s.amends[id] = (s.amends[id] || 0) + 1; L.lock = null; L.lockT = null; L.baseline = null; L.passFp = null; s.est = s.est.filter((x) => x !== id);
      save(s, { ev: 'amend', id, files: L.files, why }); console.log(`amended: ${id}'s lock is lifted and it is open again; ${CMD} baseline ${id} must show it failing again (--mutant when it already holds).`);
    },
    advance() {
      const s = load(), to = a[0], why = opt('--why');
      if (!STATES.includes(to)) die(`advance <${STATES.join('|')}>`);
      const refuse = (m) => die(`${s.state} → ${to}: ${m}`);
      const answered = (kind, since = '') => s.questions.filter((x) => x.kind === kind && x.t > since).pop();
      const pp = s.planPair; if (pp?.state === s.state && !['STOPPED', 'REDEFINE'].includes(to)) { const miss = ['A', 'B'].filter((k) => !s.calls[pp[k]]?.attempts?.length); if (miss.length) refuse(`planner seat ${miss.join(' and ')} has not returned: call and check both seats, read both plans and decide, before leaving ${s.state}`); }
      if (to === 'REDEFINE') { if (!why) refuse('--why "<what needs a re-plan>"'); }
      else if (to === 'STOPPED') { const q = answered('stop'); if (!q || q.answer !== 'yes') refuse(`the user's yes to stopping: ${CMD} question --kind stop "<stop the task?>"`); }
      else if (['DEFINE', 'LOOP', 'GATE', 'REDEFINE'].includes(s.state) && s.needStep === `${s.state} opens`) needPrevent(s, 'advance');
      else if (s.state === 'DEFINE' && to === 'LOOP') { const n = defineNeeds(s); if (n.length) refuse(n.join('; ')); }
      else if (s.state === 'LOOP' && to === 'GATE') { if (s.shot) refuse(`shot ${s.shot.n} is open: ratchet it, or ${CMD} revert "<why>" --close`); const o = openIds(s), due = goalsDue(s); if (!o.length && due.length) refuse(`established goals touched since BEST (${due.join(', ')}): ${CMD} shot, their goal runs, then ratchet; or ${CMD} revert "<why>"`); if (o.length) refuse('the gate is entered when no required criterion is open; open: ' + o.join(', ')); }
      else if (s.state === 'GATE' && to === 'LOOP') { if (!s.gate.failed && !openIds(s).length) {
          if (!why?.trim() || head() !== s.best || !productChanged().length) refuse(gateDrift(s) || 'nothing failed and nothing is open: complete the gate');
          s.gate.failed = 'repair changes after BEST: ' + why;
        } }
      else if (s.state === 'GATE' && to === 'ACCEPT') { const n = gateNeeds(s); if (n.length) refuse(n.join('; ')); }
      else if (s.state === 'ACCEPT' && to === 'DONE') { const q = answered('accept'); if (!q || q.answer !== 'yes') refuse(`the user's yes to acceptance: ${CMD} question --kind accept "<…>"`); }
      else if (s.state === 'ACCEPT' && to === 'LOOP') {}
      else if (s.state === 'REDEFINE' && ['DEFINE', 'LOOP'].includes(to)) { const q = answered('replan', s.redefineT || ''); if (!q || !['yes', 'no'].includes(q.answer)) refuse(`the user's one decision on the re-plan: ${CMD} question --kind replan "<…>", then ${CMD} answer`); }
      else refuse('no such transition; ' + CMD + ' flow');
      if (s.gate && to !== 'GATE') { s.gates.push(s.gate); s.gate = null; }
      if (to === 'GATE') s.gate = { n: s.gates.length + 1, t: now(), sha: s.best, suite: null, e2e: null, laws: null, review: null, consolidate: null, condense: null, failed: null };
      if (to === 'REDEFINE') s.redefineT = now();
      s.state = to;
      s.needStep = ['ACCEPT', 'DONE', 'STOPPED'].includes(to) ? null : `${to} opens`;
      s.needBlock = false;
      const question = to === 'ACCEPT' ? openAccept(s) || addQuestion(s, 'accept', 'Accept this, and merge it?') : undefined;
      save(s, { ev: 'advance', to, why, question });
      if (to === 'DONE') mergeBest(s);
      console.log(`${to}.${reminder(to)}\n\n${card(STATE_CARD[to])}`);
      if (question) console.log(`question ${question.n} (accept): ${question.text}`);
    },
    shot() {
      const s = load(), reaim = opt('--reaim'); if (s.state !== 'LOOP') die('shots are taken in LOOP');
      if (reaim !== null) { // the open criteria changed under an open shot (a draft re-worded, reopened or dropped some): aim it at what is open now
        if (!s.shot) die(`no shot is open: ${CMD} shot`); if (!reaim.trim()) die('shot --reaim "<why the open criteria changed>"');
        const open = openIds(s), gaps = [...recipeGaps(s, open), ...lawGaps(s, open)]; if (gaps.length) die(`the re-aimed shot needs each open criterion settled first: ${gaps.join('; ')}`);
        const was = s.shot.ids; s.shot.ids = open; for (const id of Object.keys(s.shot.verdicts)) if (!open.includes(id)) delete s.shot.verdicts[id];
        save(s, { ev: 'reaim', n: s.shot.n, was, ids: open, why: reaim }); return console.log(`shot ${s.shot.n} re-aimed at ${open.join(', ') || 'nothing'} (was ${was.join(', ')}): ${reaim}`);
      }
      if (s.shot) die(`shot ${s.shot.n} is open: ratchet it, or ${CMD} revert "<why>" --close; when the open criteria changed under it: ${CMD} shot --reaim "<why>"`);
      needPrevent(s, 'a shot');
      const f = forced(s); if (f.length) die(`a forced kit call comes first: ${f.map((x) => x.tool + ' (' + x.text + ')').join('; ')}: ${CMD} kit <tool> "<reason>", then ${CMD} kit done <n> "<result>"`);
      const lastGate = s.gates.at(-1), repair = !!(lastGate && lastGate.failed && !s.shots.some((x) => x.t > lastGate.t)); // a failed gate's repair: its fix lands in BEST through this shot's ratchet
      const open = openIds(s); if (!open.length && !goalsDue(s).length && !repair) die(`nothing is open: ${CMD} advance GATE`); // nothing open but established goals touched: the shot re-establishes them
      if (!open.length && repair) console.log(`[bridgecode] repair shot for gate ${lastGate.n} (${lastGate.failed}): the fix, its cheap checks, then the ratchet; then ${CMD} advance GATE`);
      const gaps = recipeGaps(s, open); if (gaps.length) die(`each open criterion is settled by its goal's run recipe: ${gaps.join('; ')}: ${CMD} recipe <G<n>> … "<why>"`);
      const laws = lawGaps(s, open); if (laws.length) die(`laws get their check first, seen failing then locked: ${laws.join(', ')}: ${CMD} law <ID> --check "<command>" --files <f,…>, then ${CMD} baseline <ID>`);
      const n = s.shots.length + 1; s.shot = { n, ids: open, t: now(), startSha: head(), verdicts: {} };
      save(s, { ev: 'shot', n, ids: open }); console.log(`shot ${n} opened, aimed at every open criterion, CORE first: ${open.join(', ')}. Build all or almost all in one sitting, then ${CMD} run -- "<typecheck && lint && affected tests>", ${CMD} run --goal, ${CMD} judge for the named fields, ${CMD} ratchet.${reminder('BUILD')}`);
    },
    run() {
      const share = a[0] === '--shared-gate' ? opt('--shared-gate') ?? '' : null;
      const suiteCmd = share === null ? null : opt('--suite-command');
      const s = load(), cwd = opt('--cwd'), kind = opt('--kind') || 'check', e2e = flag('--e2e'), rerun = opt('--rerun');
      let goals = null; const gi = a.indexOf('--goal'); if (gi >= 0) { const v = a[gi + 1]; goals = v && !v.startsWith('-') ? list(v) : []; a.splice(gi, v && !v.startsWith('-') ? 2 : 1); }
      if (a[0] === '--') a.shift(); const command = (a.length > 1 ? a.map(shq) : a).join(' ').trim(); // one string runs as given; several words keep their quoting (bash -c '<script>')
      needPrevent(s, 'a run');
      if (s.state === 'GATE') { const drift = gateDrift(s); if (drift) die(drift); }
      if (share !== null) {
        const recipe = s.recipes.E2E;
        const locked = Object.values(s.laws).filter(l => l.lock);
        if (s.state !== 'GATE' || !s.gate || !share.trim() || !suiteCmd || cwd || e2e || goals || rerun || kind !== 'check' ||
            !recipe || recipe.cwd || recipe.cmd !== suiteCmd || !locked.length || locked.some(l => l.check !== suiteCmd))
          die('Shared gate requires a reason and identical root E2E, full suite and locked law commands. Otherwise run separately.');
      }
      if (goals) { // the goal runs: the recipes, engine-run; the root then judges the named fields
        if (s.state !== 'LOOP' || !s.shot) die(`goal runs belong to an open shot: ${CMD} shot`); locksIntact(s);
        const targets = goals.length ? goals : goalsDue(s); if (!targets.length) die('no goal is due'); const none = targets.filter((g) => !s.recipes[g]); if (none.length) die(`no run recipe for ${none.join(', ')}`);
        if (OVR) { // carry: the root judges the change since a goal's last run cannot affect it; the last run's results stand for the current files, recorded with the reason
          if (!goals.length) die('--override carries named goals only: run --goal <G,…> --override "<why the change cannot affect them>"');
          for (const g of targets) { const last = lastRun(s, (x) => x.kind === 'goal' && x.goal === g && !x.exit); if (!last) die(`${g} has no passing goal run to carry: ${CMD} run --goal ${g}`);
            resetFp(); const rec = { ...last, t: now(), fp: prodFp(s, g), rfp: readFp(s, g), tree: treeDigest(), carried: { from: last.log, reason: OVR } }; s.runs.push(rec); (s.overrides ??= []).push({ t: now(), cmd: 'run --goal', refusal: `${g}'s files changed since ${last.log}`, reason: OVR });
            save(s, { ev: 'run', kind: 'goal', goal: g, carried: last.log, reason: OVR }); console.log(`[bridgecode] ${g}: the run ${last.log} carried to the current files (override: ${OVR})`); }
          return;
        }
        if (!cheapGreen(s)) soft(s, `the cheap checks guard the goal runs: ${CMD} run -- "<typecheck && lint && affected tests>" green on the current tree first`);
        let failed = null;
        for (const g of targets) {
          const r = s.recipes[g], at = r.cwd ? path.resolve(ROOT, r.cwd) : null, made = r.read && lastRun(s, (x) => x.kind === 'goal' && x.goal === g && x.fp === prodFp(s, g) && !x.produceExit && !x.carried);
          let rec;
          if (made) { rec = execute(s, 'goal', r.read, at); rec.produced = made.produced || made.log; rec.produceExit = 0; console.log(`[bridgecode] ${g}: the product run ${rec.produced} still holds for its files; read again only`); }
          else { const p = execute(s, 'goal', r.cmd, at); if (r.read && !p.exit) { s.runs.pop(); rec = execute(s, 'goal', r.read, at); rec.produced = p.log; rec.produceExit = 0; rec.secs += p.secs; } else { rec = p; rec.produceExit = p.exit; } }
          resetFp(); rec.goal = g; rec.artifacts = r.artifacts; rec.fp = prodFp(s, g); rec.rfp = readFp(s, g);
          if (rec.exit !== 0) failed = failed || `${g} exit ${rec.exit} (${rec.log})`;
          const read = Object.entries(r.fields).filter(([id]) => !s.est.includes(id) || s.estFp[id] !== goalFp(s, g)); if (!rec.empty && read.length) console.log(`[bridgecode] ${g}: read ${read.map(([id, f]) => `${id} → "${f}"`).join('; ')} in ${r.artifacts || rec.log}; then ${CMD} judge <ID> MET|NOT_MET "<what it shows>"`);
          save(s, { ev: 'run', kind: 'goal', goal: g, exit: rec.exit, secs: rec.secs, digest: rec.digest, tree: rec.tree, ids: rec.ids });
        }
        if (failed) { s.needStep = `goal run failed: ${failed}`; s.needBlock = false; save(s); console.log(`\nA goal run failed: the full step back on the failure, then the debug sub-loop (${CMD} card loop).${reminder('DEBUG')}`); }
        return;
      }
      if (e2e) { // the gate recipe
        const r = s.recipes.E2E; if (!r) die(`no gate recipe: ${CMD} recipe E2E --cmd "<command>" "<why>"`);
        const rec = execute(s, 'e2e', r.cmd, r.cwd ? path.resolve(ROOT, r.cwd) : null); rec.artifacts = r.artifacts;
        if (s.state === 'GATE' && s.gate) { s.gate.e2e = null; if (!rec.empty && rec.exit === 0 && rec.head === s.best && !productChanged().length) s.gate.e2e = { t: rec.t, digest: rec.digest, log: rec.log }; else if (rec.exit !== 0) s.gate.failed = `e2e exit ${rec.exit}`; }
        if (rec.exit !== 0) { s.needStep = `the e2e goal run failed (exit ${rec.exit}, ${rec.log})`; s.needBlock = false; }
        save(s, { ev: 'run', kind: 'e2e', exit: rec.exit, secs: rec.secs, digest: rec.digest, tree: rec.tree }); if (!rec.empty && !rec.exit) console.log(`Read the artifacts (${r.artifacts || rec.log}) against the goals.`); return;
      }
      if (!command) die('run [--cwd <dir>] -- "<cheap checks; {changed} = product files changed since BEST>" · run --goal [<G,…>] [--override "<why>"] · run --kind suite [--rerun "<what>"] -- "<command>" · run --e2e');
      if (kind === 'suite') {
        if (rerun && !s.runs.some((r) => r.kind === 'suite' && !r.rerun)) die('--rerun follows a whole suite run in this task: run the whole suite once first');
        const rec = execute(s, 'suite', command, cwd ? path.resolve(ROOT, cwd) : null); rec.rerun = rerun || null;
        if (s.state === 'GATE' && s.gate) { s.gate.suite = null; if (rec.exit === 0 && rec.head === s.best && !productChanged().length) s.gate.suite = { t: rec.t, digest: rec.digest, log: rec.log, rerun: rec.rerun }; else if (rec.exit !== 0) s.gate.failed = `suite exit ${rec.exit}`; }
        if (rec.exit !== 0) { s.needStep = `suite run failed (exit ${rec.exit}, ${rec.log})`; s.needBlock = false; }
        save(s, { ev: 'run', kind: 'suite', exit: rec.exit, secs: rec.secs, digest: rec.digest, tree: rec.tree, rerun: rec.rerun }); return;
      }
      if (kind !== 'check') die('--kind suite, or no --kind for the cheap checks');
      if (s.state === 'LOOP' && !s.shot) die(`cheap checks belong to an open shot: ${CMD} shot`); locksIntact(s);
      const at = cwd ? path.resolve(ROOT, cwd) : ROOT; let cmdline = command;
      if (command.includes('{changed}')) { // the change in scope: product files changed since BEST, relative to the command's directory
        const ch = sinceBest(s);
        cmdline = command.replaceAll('{changed}', ch.map((p) => JSON.stringify(path.relative(at, path.join(ROOT, p)).split(path.sep).join('/'))).join(' ')); console.log(`[bridgecode] {changed}: ${ch.length} file(s) changed since BEST`);
      }
      let sharedRun;
      const whole = s.state === 'GATE', rec = execute(s, 'check', cmdline, cwd ? at : null), bad = [], carried = [];
      if (rec.exit !== 0) bad.push(`exit ${rec.exit}`);
      const moj = mojibake(s), mojMsg = `text mis-encoded since BEST (UTF-8 read as Windows-1252 and written back; rewrite these lines as UTF-8): ${moj.join('; ')}`;
      if (moj.length && OVR) { (s.overrides ??= []).push({ t: now(), cmd: 'run', refusal: mojMsg.slice(0, 300), reason: OVR }); console.log(`[bridgecode] override recorded: ${OVR}`); } // semi-open: a line written on purpose (one that describes the pattern)
      else if (moj.length) bad.push(`${mojMsg} (semi-open: when these lines are meant, repeat the run with --override "<why>"; it is recorded and read at the gate)`);
      for (const [check, ids] of Object.entries(Object.entries(s.laws).filter(([, L]) => L.lock).reduce((m, [id, L]) => ((m[L.check] ??= []).push(id), m), {}))) {
        resetFp(); if (!whole && ids.every((id) => s.laws[id].passFp && s.laws[id].passFp === lawFp(s, id))) { for (const id of ids) rec.ids[id] = 'pass'; carried.push(...ids); continue; } // nothing it covers changed since it passed
        const lr = execute(s, 'law', check); s.runs.pop();
        if (share !== null) {
          sharedRun = lr;
          if (lr.exit !== 0 || ids.some(id => lr.ids[id] !== 'pass') || Object.values(lr.ids).includes('fail') ||
              lr.tree !== rec.tree || lr.head !== s.best || gateDrift(s)) bad.push('Shared gate needs every passing assertion on unchanged BEST');
        }
        for (const id of ids) { const v = lr.ids[id]; rec.ids[id] = v || 'unseen'; if (!v) bad.push(`${id} unseen (${lr.log})`); else if (v === 'fail' && (s.est.includes(id) || id.startsWith('RT'))) bad.push(`${id} fails (${lr.log})`); else if (v === 'pass') s.laws[id].passFp = lawFp(s, id); }
      }
      if (carried.length) console.log(`[bridgecode] law checks carried (nothing they cover changed since they passed): ${carried.join(', ')}`);
      if (sharedRun) {
        sharedRun.basis = share;
        rec.sharedGate = sharedRun;
        if (!bad.length) {
          const proof = { t: sharedRun.t, digest: sharedRun.digest, log: sharedRun.log, basis: share };
          s.gate.e2e = { ...proof };
          s.gate.suite = { ...proof, rerun: null };
          console.log('Fresh shared gate evidence: ' + sharedRun.log + '. Read the whole output against the goal.');
        } else {
          s.gate.e2e = s.gate.suite = s.gate.laws = null;
          s.gate.failed = 'shared gate evidence failed';
        }
      }
      rec.ok = !bad.length; rec.lawsWhole = whole;
      if (whole && s.gate) s.gate.laws = rec.ok && rec.head === s.best && !productChanged().length ? { t: rec.t, log: sharedRun?.log ?? rec.log } : null;
      if (!rec.ok) { s.needStep = `cheap checks failed: ${bad.join('; ')}`; s.needBlock = false; }
      save(s, { ev: 'run', kind: 'check', sharedGate: rec.sharedGate, exit: rec.exit, ok: rec.ok, secs: rec.secs, digest: rec.digest, tree: rec.tree, ids: rec.ids });
      console.log(rec.ok ? `\nCheap checks green. Next: ${nextAction(s)}` : `\nThe cheap checks failed (${bad.join('; ')}): the full step back on the failure, then the debug sub-loop. After the fix, rerun only what failed and what the fix touched. The whole runs again at the gate.${reminder('DEBUG')}`);
    },
    judge() {
      if (a.includes('--call')) return judgeCall();
      const s = load(), [id, v, ...ev] = a, evidence = ev.join(' ').trim();
      if (!s.shot) die('judge <ID> MET|NOT_MET "<evidence>" settles a criterion in an open shot; a reviewer\'s reply is judge --call <id>');
      const c = critOf(id); if (!c || !['MET', 'NOT_MET'].includes(v) || !evidence) die('judge <ID> MET|NOT_MET "<the named field read, what it shows, and the counterfeit it excludes>"');
      const r = s.recipes[c.goal];
      if (checked(s, c)) die(`${id} is settled by its law check, not by judgment`);
      const waiting = Object.entries(s.calls).filter(([k, x]) => x.kit && x.ids.includes(id) && !x.replacedBy && !x.abandoned && replyProblem(s, k)).map(([k, x]) => `${k} (kit call ${x.kit}), which ${replyProblem(s, k)}`);
      if (waiting.length) die(`${id} awaits reviewer call ${waiting.join('; ')}: no verdict may rest on it. ${CMD} check --call <id> once its reply is saved; or retry with ${CMD} call reviewer, or ${CMD} kit abandon <n> "<what happened>", then judge from the goal run alone`);
      if (!r || !r.fields[id]) die(r && r.assert.includes(id) ? `${id} is settled by its recipe's assertion, not by judgment` : `${id} has no named field in ${c.goal}'s recipe: ${CMD} recipe ${c.goal} … --field "${id}=<the named field>" "<why>"${isLaw(c) ? ` (a law shown by its goal run instead of a check: ${CMD} law ${id} --by-goal "<why>")` : ''}`);
      const run = goalRun(s, c.goal); if (!run) die(`judge from a goal run valid for ${c.goal}'s current files: ${CMD} run --goal ${c.goal}`);
      s.shot.verdicts[id] = { v, evidence, run: run.log, t: now() }; save(s, { ev: 'judge', id, v, evidence, run: run.log }); console.log(`${id} ${v} recorded from ${run.log}. Next: ${nextAction(s)}`);
    },
    ratchet() {
      const s = load(), sh0 = s.shot, partial = flag('--partial'); if (!sh0) die('no shot open');
      needPrevent(s, 'the ratchet'); locksIntact(s);
      const tree = treeDigest(); if (!cheapGreen(s, tree)) die(`the ratchet needs the cheap checks green on the current tree: ${CMD} run -- "<typecheck && lint && affected tests>"`);
      const due = goalsDue(s), missing = due.filter((g) => !goalRun(s, g)); if (missing.length) die(`goal runs missing for the goals' current files: ${missing.join(', ')}: ${CMD} run --goal (or, when the change cannot affect that goal, ${CMD} run --goal <G> --override "<why>" carries its last run)`);
      const scope = required().filter((c) => due.includes(c.goal) || checked(s, c)), st = Object.fromEntries(scope.map((c) => [c.id, settle(s, c.id, tree)]));
      const touched = (c) => s.est.includes(c.id) && (checked(s, c) || s.estFp[c.id] !== goalFp(s, c.goal));
      const reg = scope.filter((c) => touched(c) && st[c.id].v === 'fail').map((c) => c.id); if (reg.length) die(`regression: ${reg.join(', ')} no longer hold on this tree. Repair it (the debug sub-loop), or ${CMD} revert "<why>"`);
      const again = scope.filter((c) => touched(c) && st[c.id].v !== 'pass').map((c) => `${c.id} (${st[c.id].how})`); if (again.length) die(`established criteria whose goal changed are settled again on this run: ${again.join(', ')}`);
      for (const g of due) { const r = goalRun(s, g); if (r.exit !== 0 && s.recipes[g].assert.every((id) => s.est.includes(id) || (st[id] && st[id].v === 'pass'))) soft(s, `the goal run of ${g} exited ${r.exit} while its assertions pass: something else fails; read ${r.log}`); }
      const open = openIds(s), passed = open.filter((id) => st[id] && st[id].v === 'pass'), rest = open.filter((id) => !passed.includes(id));
      if (rest.length && !partial) die(`not every open criterion is MET: ${rest.map((id) => `${id} ${st[id] ? st[id].v + (st[id].v === 'unjudged' ? ' (' + st[id].how + ')' : '') : 'not run'}`).join(', ')}. Repair, or ${CMD} ratchet --partial to keep what is MET (the rest is what the next shot aims at)`);
      if (!passed.length && open.length) die(`nothing new is MET: repair, or ${CMD} revert "<why>"`);
      const paths = productChanged(), last = cheapGreen(s, tree);
      if (paths.length) {
        for (const p of paths) stageFiles([p]);
        const msg = `Ratchet shot ${sh0.n}: ${passed.join(', ')}${rest.length ? ' (partial; open: ' + rest.join(', ') + ')' : ''}\n\nGoal runs: ${due.map((g) => `${g} ${goalRun(s, g).digest}`).join(', ') || 'none'}; cheap checks ${last.digest}${coAuthor()}`;
        const held = Object.entries(s.laws).filter(([, L]) => L.lock).flatMap(([id, L]) => Object.entries(L.lock).filter(([f, h]) => paths.includes(f) && hashFile(f) === h).map(([f]) => [id, f]));
        const c = git(['commit', '-q', '-m', msg, '--', ...paths]); if (c.code) commitRefused(c, 'nothing was ratcheted; fix what it reports, then ratchet again');
        const moved = held.filter(([id, f]) => hashFile(f) !== s.laws[id].lock[f]); for (const [id, f] of moved) relock(s, id, [f]); // the hook reformatted a locked check while committing it: the lock follows what was committed
        if (moved.length) console.log('[bridgecode] the commit hook reformatted locked check file(s); their locks now hold what was committed: ' + moved.map(([id, f]) => `${f} (${id})`).join(', '));
      }
      s.best = head(); TREE = null; for (const k of Object.keys(FP)) delete FP[k];
      s.est.push(...passed); for (const c of scope) if (st[c.id].v === 'pass' && !checked(s, c)) s.estFp[c.id] = goalFp(s, c.goal);
      for (const id of rest) s.failCount[id] = (s.failCount[id] || 0) + 1;
      const outcome = rest.length ? 'ADVANCED' : 'PASS'; s.noNew = 0;
      s.shots.push({ n: sh0.n, ids: sh0.ids, passed, rest, outcome, sha: s.best, t: now() }); s.shot = null; s.needStep = `shot ${sh0.n} ${outcome}`; s.needBlock = false;
      save(s, { ev: 'ratchet', n: sh0.n, outcome, newIds: passed, rest, sha: s.best }); console.log(`RATCHET ${outcome}: ${passed.length ? passed.join(', ') + ' established' : 'goals ' + due.join(', ') + ' settled again'} at ${s.best.slice(0, 7)} (BEST)${paths.length ? '' : ', no product change to commit'}${rest.length ? '; still open, for the next shot: ' + rest.join(', ') : ''}. ${counts(s)}.${reminder('NEXT SHOT')}`);
      warnDrift();
    },
    revert() {
      const s = load(), sh0 = s.shot, close = flag('--close'), why = text('why'); if (!sh0) die('no shot open');
      if (head() !== s.best) die(`HEAD ${head().slice(0, 7)} is not BEST ${s.best.slice(0, 7)}: commits made outside the ratchet; resolve them first (the engine never resets history)`);
      const regression = s.est.some((id) => settle(s, id).v === 'fail');
      const touched = git(['diff', '--name-only', s.best]).out.split('\n').filter((p) => p && !isMethod(p));
      for (const p of touched) { if (git(['cat-file', '-e', `${s.best}:${p}`]).code === 0) git(['checkout', s.best, '--', p]); else { git(['rm', '-q', '--cached', '--', p]); try { fs.rmSync(path.resolve(ROOT, p), { force: true }); } catch {} } }
      for (const [id, L] of Object.entries(s.laws)) if (L.lock) for (const f of L.files) { const k = path.join(files(s.slug).tmp, 'lock', id, f); if (fs.existsSync(k)) { fs.mkdirSync(path.dirname(path.resolve(ROOT, f)), { recursive: true }); fs.copyFileSync(k, path.resolve(ROOT, f)); } }
      s.noNew = (s.noNew || 0) + 1; if (regression) s.regressions = (s.regressions || 0) + 1;
      const outcome = regression ? 'REGRESSION' : 'STALLED'; s.shots.push({ n: sh0.n, ids: sh0.ids, passed: [], rest: sh0.ids, outcome, why, t: now() });
      sh0.verdicts = {}; if (close) s.shot = null; s.needStep = `shot ${sh0.n} reverted (${outcome})`; s.needBlock = false;
      const left = git(['ls-files', '--others', '--exclude-standard']).out.split('\n').filter((p) => p && !isMethod(p) && !Object.values(s.laws).some((L) => L.files.includes(p)));
      save(s, { ev: 'revert', n: sh0.n, outcome, why, close, restored: touched }); console.log(`REVERT ${outcome}: product files restored to BEST ${s.best.slice(0, 7)} (${touched.length}; the method install untouched; the locked law checks restored)${close ? '' : '; the shot stays open'}.${left.length ? ' Untracked files left in place: ' + left.slice(0, 10).join(', ') : ''}${reminder('AFTER A FAILURE')}`);
      warnDrift();
    },
    kit() {
      const s = load();
      if (a[0] === 'abandon') { const n = +a[1], k = s.kit[n - 1], why = a.slice(2).join(' ').trim(); if (!k || !why) die('kit abandon <n> "<what happened>"'); if (k.done) die(`kit call ${n} is already closed`);
        const open = Object.entries(s.calls).filter(([k, c]) => c.kit === n && !c.replacedBy && !c.abandoned && replyProblem(s, k)).map(([id, c]) => (c.abandoned = now(), id));
        k.done = { t: now(), abandoned: why }; save(s, { ev: 'kit-abandon', n, why, calls: open }); return console.log(`kit call ${n} abandoned${open.length ? `; call ${open.join(', ')} counts for nothing` : ''}; it settles nothing and its signals stay open. Routine independent review is the gate's.`); }
      if (a[0] === 'done') { const n = +a[1], k = s.kit[n - 1], res = a.slice(2).join(' ').trim(); if (!k || !res) die('kit done <n> "<result>"'); if (k.done) die(`kit call ${n} is already closed`);
        if (k.tool === 'reviewer') { // every reviewer launched for this kit call is its own call, with its own checked reply
          const mine = Object.entries(s.calls).filter(([, c]) => c.kit === n && !c.replacedBy && !c.abandoned), recover = `retry with ${CMD} call reviewer --ids <IDs> (it replaces the call), or close it honestly with ${CMD} kit abandon ${n} "<what happened>"`;
          if (!mine.length) die(`kit call ${n} (reviewer) has no reviewer call: ${CMD} call reviewer --ids <IDs>, launch one reviewer per call, ${CMD} check --call <id>, then kit done; or ${CMD} kit abandon ${n} "<why>"`);
          const miss = mine.filter(([id]) => replyProblem(s, id)).map(([id]) => `${id} ${replyProblem(s, id)}`);
          if (miss.length) die(`kit call ${n} (reviewer): call ${miss.join('; ')}: no checked reply meeting the contract, so nothing it would say is evidence. Each launched reviewer is its own call, with its reply saved as its own out.md and checked (${CMD} check --call <id>). A reply that never came: ${recover}`); }
        k.done = { t: now(), result: res }; s.kitHandled.push(...k.signals); for (const id of Object.keys(s.failCount)) if (k.signals.some((x) => x.startsWith('fail:' + id + '@'))) s.failCount[id] = 0; if (k.signals.some((x) => x.startsWith('nonew'))) s.noNew = 0; if (k.signals.some((x) => x.startsWith('regression'))) s.regressions = 0; for (const g of Object.keys(s.recipeChanges)) if (k.signals.some((x) => x.startsWith('recipe:' + g + '@'))) s.recipeChanges[g] = 0; save(s, { ev: 'kit-done', n, result: res }); return console.log(`kit call ${n} closed`); }
      const tool = a.shift(), why = text('the reason (the signal, or why the root calls it early)'); if (!KIT.includes(tool)) die('kit <' + KIT.join('|') + '> "<reason>"');
      const sig = signals(s).filter((x) => x.tool === tool).map((x) => x.key + (x.force ? '@f' : '@p'));
      s.kit.push({ n: s.kit.length + 1, tool, why, t: now(), signals: sig, done: null }); save(s, { ev: 'kit', tool, why, signals: sig });
      const est = s.est.length, calls = s.kit.length; console.log(`kit call ${calls} (${tool}) recorded; kit calls so far ${calls} against ${est} criteria established. Close it with ${CMD} kit done ${calls} "<result>".${tool === 'breakers' ? ` Loop-breakers: ${CMD} call loop-breaker --ids <the stuck criteria> (--worktree only when several run in parallel).` : tool === 'reviewer' ? ` ${CMD} call reviewer --ids <IDs>: one call per reviewer launched, each reply checked before kit done. Routine independent review, a council the user asked for included, is the gate's, once: an early reviewer is for a judgment-only criterion the goal runs cannot settle.` : tool === 'debug' ? ` The debug sub-loop: ${CMD} card loop; record it with ${CMD} debug record.` : ''}`);
    },
    call() {
      const s = load(), role = a.shift(), wt = flag('--worktree'), narrow = opt('--narrow'); let key = opt('--key'), ids = list(opt('--ids'));
      if (!ROLES_ALL.includes(role)) die('call <' + ROLES_ALL.join('|') + '> [--ids <IDs>] [--worktree] [--key k] [--narrow "<the contested point and the new evidence>"]');
      if (role.startsWith('builder-') && s.state !== 'LOOP') die(`builders work in LOOP, on a settled rubric (now ${s.state}): ${s.state === 'GATE' ? `${CMD} advance LOOP --why "<the repair>"` : `${CMD} advance LOOP`} first`);
      if (role === 'reviewer' && s.state === 'GATE') { const scope = reviewScope(s), miss = scope.filter((id) => !ids.includes(id)); if (!ids.length) ids = scope; else if (miss.length) die(`the gate's reviewer covers the computed scope; missing: ${miss.join(', ')}`); }
      if (!ids.length) ids = s.shot ? s.shot.ids : openIds(s); if (!ids.length) die('--ids <IDs>');
      const council = role === 'reviewer' && s.state === 'GATE' && roleRows(role).length === 2;
      let seat;
      if (council) {
        if (s.gate.councilVoid) die(councilRecovery(s));
        const scope = reviewScope(s);
        if (!scope.length || ids.length !== scope.length) die('Use the exact outstanding council review scope');
        ids = scope;
        const pair = s.gate.pair ??= {};
        seat = Object.keys(pair).find(k => key && s.calls[pair[k]].key === key) ||
          (!pair.A ? 'A' : !pair.B ? 'B' : null);
        if (!seat || s.calls[pair[seat]]?.judged) die('Both council seats must be judged once. Retry an unfinished seat with its original --key.');
        const d = s.gate.disputed;
        if (d && !pair.A && !pair.B) { // the seats disagreed: a new pair answers the narrowed question on new evidence
          if (!s.runs.some((r) => r.t > d.t)) die(`the council disagreed on ${d.ids.join(', ')}: gather new evidence on that point first (${CMD} run …), then call both seats with --narrow "<the contested point and the new evidence>"`);
          if (!narrow?.trim()) die(`the council disagreed on ${d.ids.join(', ')}: call both seats with --narrow "<the contested point and the new evidence>"`);
          s.gate.narrow = narrow.trim();
        } else if (narrow?.trim() && narrow.trim() !== s.gate.narrow) die('both seats answer the same narrowed question: give the first seat\'s --narrow, or omit it');
      }
      const planSeats = role === 'planner' && roleRows(role).length === 2 && !council;
      if (planSeats) { // two planner seats plan apart on the identical packet; the root reads both and decides
        const done = (k) => s.calls[k]?.attempts?.length;
        if (!s.planPair || s.planPair.state !== s.state || (done(s.planPair.A) && done(s.planPair.B))) s.planPair = { state: s.state, t: now() };
        const pp = s.planPair;
        seat = ['A', 'B'].find((k) => pp[k] && key && s.calls[pp[k]].key === key) || (!pp.A ? 'A' : !pp.B ? 'B' : null);
        if (!seat) die('Both planner seats are open: retry an unfinished seat with its original --key');
        if (done(pp[seat])) die(`planner seat ${seat} has returned: call the other seat`);
      }
      const id = crypto.randomBytes(4).toString('hex'), dir = path.join(files(s.slug).tmp, 'runs', id); fs.mkdirSync(dir, { recursive: true });
      let worktree = null;
      if (wt) { worktree = path.join(files(s.slug).tmp, 'wt', id); const r = git(['worktree', 'add', '-q', '-b', `bc/${s.slug}-${id}`, worktree, s.best]); if (r.code) die((r.out + r.err).trim()); }
      let row = seat ? roleRows(role)[seat === 'A' ? 0 : 1] : roleRow(s, role); const crit = required().filter((c) => ids.includes(c.id)), goals = [...new Set(crit.map((c) => c.goal))];
      const parts = [card(ROLE_CARD[role]), '', shellHint(), ...specPart(role), '', '## Criteria in scope (quoted)', ...crit.map((c) => c.raw)];
      if (role === 'reviewer' && s.state === 'GATE') {
        if (s.unchangedFields?.length) parts.push('', unchangedNote(s));
        parts.push(...repeatedCommands(s));
        if (council && s.gate.narrow) parts.push('', `## The contested point (the seats disagreed on ${s.gate.disputed.ids.join(', ')}; answer this narrowed question on the new evidence, and add no obligation the criteria do not hold)`, s.gate.narrow);
      }
      const fx = facts(); if (fx.length) parts.push('', '## Project facts (environment, platform, provider: learned from recurring failures; work with them)', ...fx);
      const recipes = goals.filter((g) => s.recipes[g]).map((g) => recipeLine(g, s.recipes[g])); if (recipes.length) parts.push('', '## Run recipes (recorded at DEFINE: run them as written, never rebuilt from memory)', ...recipes);
      if (role === 'reviewer') { const runs = [...goals, 'E2E'].map((g) => lastRun(s, (r) => (g === 'E2E' ? r.kind === 'e2e' : r.kind === 'goal' && r.goal === g))).filter(Boolean); if (runs.length) parts.push('', '## The real runs to read (their evidence, never test results alone)', ...runs.map((r) => `- ${r.goal || 'E2E'}: exit ${r.exit} at ${r.head.slice(0, 7)} · output ${r.log}${r.artifacts ? ' · artifacts: ' + r.artifacts : ''}`)); }
      parts.push('', role === 'reviewer' ? '## Your reply: two parts, in this order\n1. The step back, at the start, as an analysis of what you judge, in the template below; its Next is the probes you run.\n2. The verdict JSON, at the end, in the shape the reply contract shows.\n\n## Part 1: the step back' : '## The step back (your analysis of the problem before you act, written in full at the start of your final reply: only the final reply is saved, so a step back left in an earlier message is lost; its Next is your one-block)', STEP_FORMAT, '```', TEMPLATE, '```', PRACTICES);
      const cc = coreCards(); if (cc) parts.push('', '## CORE CARDS (the principles every judgment in your step back applies; quoted from the policy)', cc);
      if (role === 'reviewer' && (s.overrides || []).length) parts.push('', '## Overrides the root recorded (a semi-open rule set aside; read each against its reason, and report one that hides a defect as NOT_MET with its case)', ...s.overrides.map((o) => `- ${o.t} · ${o.cmd} · refused: ${o.refusal} · reason: ${o.reason}`));
      const decided = (s.proposals || []).filter((p) => p.resolved); if (role === 'reviewer' && decided.length) parts.push('', '## Rubric proposals already decided (raise one again only with new evidence)', ...decided.map((p) => `- ${p.text.slice(0, 200)} → ${p.resolved.slice(0, 160)}`));
      if (role === 'reviewer') parts.push('', '## Part 2: the verdict JSON (the reply contract)', verdictContract(ids));
      parts.push('', `## Where`, worktree ? `Your worktree: ${worktree} (branch bc/${s.slug}-${id}, from BEST ${s.best.slice(0, 7)}).` : `The repository root ${ROOT} at BEST ${s.best.slice(0, 7)}. ${role === 'reviewer' || role === 'planner' ? 'Read-only: change no tracked file.' : 'Work in place; the root ratchets.'}`, '', '## Assignment');
      const ctx = sha256((parts.join('\n') + '\n').split(id).join('<call>')), status = role === 'reviewer' || role === 'planner' ? sha256(productChanged().join('\n') + treeDigest()) : null; let note = '';
      if (planSeats) { const other = seat === 'A' ? 'B' : 'A', prev = s.planPair[other];
        if (prev && packetCtx(s, prev) !== ctx) { // the engine's part of the packet moved (facts, criteria, recipes, BEST): the earlier pair can never match; it stops counting, its replies stay on record
          s.planPair = { state: s.state, t: now(), restarted: prev }; seat = 'A'; key = null; row = roleRows(role)[0];
          note = `\n[bridgecode] the engine's packet context changed since seat ${other}'s call ${prev} (project facts, criteria, recipes or BEST): that pair no longer counts, and its replies stay in temporary/${s.slug}/runs/. This call is a fresh seat A: append the assignment, then call planner again for seat B with the same assignment.`; } }
      if (council) { const other = seat === 'A' ? 'B' : 'A', prev = s.gate.pair[other], pc = prev && s.calls[prev];
        if (pc && (packetCtx(s, prev) !== ctx || pc.status !== status)) {
          if (pc.judged) { fs.rmSync(dir, { recursive: true, force: true }); if (worktree) { git(['worktree', 'remove', '--force', worktree]); git(['branch', '-D', `bc/${s.slug}-${id}`]); } voidCouncil(s, `seat ${other}'s judged call ${prev} read other evidence than seat ${seat} would now`); }
          note = `\n[bridgecode] seat ${other}'s call ${prev} was built on other evidence: call seat ${other} again with --key ${pc.key} before judging either, so both packets match`; } }
      const kitN = role === 'reviewer' && s.state !== 'GATE' ? [...s.kit].reverse().find((k) => k.tool === 'reviewer' && !k.done)?.n : undefined; // an early reviewer answers its open kit call
      if (role === 'reviewer') for (const [old, c] of Object.entries(s.calls || {})) if (c.role === 'reviewer' && (council ? c.seat === seat : s.state === 'GATE' || (c.key || null) === (key || null)) && !c.judged && !c.abandoned && !c.replacedBy && c.ids.some((x) => ids.includes(x))) { c.replacedBy = id; console.log(`[bridgecode] call ${old} is replaced by ${id} (same criteria; it is no longer open)`); }
      fs.writeFileSync(path.join(dir, 'packet.md'), parts.join('\n') + '\n');
      if (council) s.gate.pair[seat] = id;
      if (planSeats) s.planPair[seat] = id;
      s.calls[id] = { role, ids, key: seat ? key || seat : key, seat, t: now(), worktree, best: s.best, fps: Object.fromEntries(crit.map((c) => [c.id, checked(s, c) ? 'law' : goalFp(s, c.goal)])), status, ctx, head: head(), hashes: role === 'reviewer' || role === 'planner' ? Object.fromEntries(productChanged().map((f) => [f, hashFile(f)])) : null, requested: row, ...(kitN ? { kit: kitN } : {}) };
      save(s, { ev: 'call', id, role, ids, worktree: !!worktree });
      const spawn = /codex/i.test(row.spawn || '') ? `cd ${worktree || ROOT} && codex exec -m ${row.model} -c model_reasoning_effort=${row.effort} -s ${role === 'reviewer' || role === 'planner' ? 'read-only' : 'workspace-write'} --json -o "${path.join(dir, 'out.md')}" "Read ${path.join(dir, 'packet.md')} and follow it." < /dev/null > "${path.join(dir, 'events.jsonl')}"` : /spawn_agent/.test(row.spawn || '') ? `spawn_agent: model ${row.model}, reasoning_effort ${row.effort}, fork_turns "none", message "Read ${path.join(dir, 'packet.md')} and follow it."; save its final reply verbatim as ${path.join(dir, 'out.md')}` : `Agent tool: model ${row.model}, effort ${row.effort}, prompt "Read ${path.join(dir, 'packet.md')} and follow it."; save its final reply verbatim as ${path.join(dir, 'out.md')}`;
      const resume = /codex/i.test(row.spawn || '') ? `\nresume (to answer its question; codex keeps neither model nor sandbox unless given again): cd ${worktree || ROOT} && codex exec resume <thread_id from events.jsonl> -m ${row.model} -c model_reasoning_effort=${row.effort} -c sandbox_mode="${role === 'reviewer' || role === 'planner' ? 'read-only' : 'workspace-write'}" --json -o "${path.join(dir, 'out.md')}" - < <your message file> >> "${path.join(dir, 'events.jsonl')}"` : '';
      console.log(`call ${id} (${role}${seat ? ', seat ' + seat : ''}) at ${s.best.slice(0, 7)} over ${ids.join(', ')}\npacket: ${path.join(dir, 'packet.md')} (append the assignment)\nspawn: ${spawn}${resume}${note}${kitN ? `\nOne agent for this call (kit call ${kitN}); another reviewer is its own call, with --key so it does not replace this one.` : ''}`);
    },
    check() {
      const s = load(), id = opt('--call'), c = s.calls[id]; if (!c) die('check --call <id>');
      const out = readText(path.join(files(s.slug).tmp, 'runs', id, 'out.md')); if (!out) die(`no reply saved at temporary/${s.slug}/runs/${id}/out.md`);
      const pp = c.role === 'planner' && c.seat && s.planPair?.[c.seat] === id ? s.planPair : null, other = pp && pp[c.seat === 'A' ? 'B' : 'A'], peer = other && s.calls[other];
      if (peer?.attempts?.length && packetDigest(s, other) !== packetDigest(s, id)) {
        if (packetCtx(s, other) !== packetCtx(s, id)) { s.planPair = { state: s.state, t: now(), restarted: id }; save(s, { ev: 'planner-restart', calls: [other, id] }); die(`the engine's packet context differs between planner calls ${other} and ${id} (it changed between them): this pair no longer counts, and both replies stay in temporary/${s.slug}/runs/. ${CMD} call planner for a fresh seat A, then again for seat B with the same assignment`); }
        die(`the planner seats' packets differ in the root's assignment only: both seats get the identical packet and assignment. ${CMD} call planner --key ${c.key} again with seat ${peer.seat}'s assignment, then check that call`);
      }
      const stale = c.role === 'planner' && c.seat && !pp;
      const sb = stepbackProblems(out); c.stepback = sb.length ? sb : 'ok';
      const digest = sha256(out);
      const attempts = c.attempts ??= [];
      if (attempts.at(-1)?.digest !== digest) {
        const file = path.join(files(s.slug).tmp, 'runs', id, 'reply-' + digest + '.md');
        if (!fs.existsSync(file)) fs.writeFileSync(file, out, {flag:'wx'});
        if (sha256(fs.readFileSync(file, 'utf8')) !== digest) die('Saved reply differs from its digest');
        attempts.push({t:now(), digest, file:rel(file), stepback:c.stepback});
      }
      save(s, { ev: 'call-check', id, stepback: c.stepback, digest, file: attempts.at(-1).file });
      if (sb.length) console.log(`REPLY ${id} LACKS THE FULL STEP BACK: ${sb.join('; ')} (the packet asks for it: call again once with the assigned model)`);
      if (stale) console.log(`call ${id} is no longer a seat of the open planner pair (a retry or a context restart replaced it): its reply is kept and counts for nothing`);
      if (pp) console.log(peer?.attempts?.length ? `both planner seats have returned: read both plans in full, then decide each difference by its evidence and write the decision with its basis` : `planner seat ${c.seat} returned: the other seat plans apart; read neither plan into the other`);
      if (c.role !== 'reviewer') return console.log(`reply ${id} saved (${c.role})${sb.length ? '' : ', step back present'}`);
      const p = parseVerdicts(out, c.ids, null), warn = citesMissing(out, c.worktree);
      console.log(p.incomplete.length ? `REPLY ${id} FAILS THE CONTRACT\n- ${p.incomplete.join('\n- ')}` : `REPLY ${id} OK: ${Object.keys(p.v).length} verdict(s), ${p.rubricLines.length} rubric line(s)`);
      if (warn.length) console.log('Citation warnings (not refusals): ' + warn.join('; '));
    },
    gate() {
      const s = load(), sub = a.shift(), t = a.join(' ').trim(); if (s.state !== 'GATE' || !s.gate) die('no gate open');
      if (!['waive-e2e', 'consolidate', 'condense'].includes(sub) || !t) die('gate waive-e2e|consolidate|condense "<…>"');
      if (sub === 'waive-e2e') { const failed = s.runs.find((r) => r.t >= s.gate.t && ((r.kind === 'e2e' && r.exit !== 0) || (r.sharedGate && r.ok === false))); if (failed) die(`an e2e goal run failed at this gate (${failed.log}): a failure is not waived. Repair it in LOOP (${CMD} advance LOOP), or run ${CMD} run --e2e again on BEST`); }
      if (sub === 'waive-e2e') s.gate.e2e = { waived: t }; else s.gate[sub] = { t: now(), text: t };
      save(s, { ev: 'gate-' + sub, text: t }); console.log(`gate ${sub} recorded. Still needed: ${gateNeeds(s).join('; ') || 'nothing'}`);
    },
    question() {
      const s = load(), kind = opt('--kind') || 'other', q = text('the question'); if (!QUESTION_KINDS.includes(kind)) die('question [--kind accept|stop|replan|other] "<the question>"');
      const open = kind === 'accept' && openAccept(s);
      if (open) return console.log(`question ${open.n} (accept) is already open: ${open.text}`);
      const { n } = addQuestion(s, kind, q);
      save(s, { ev: 'question', n, kind, text: q }); console.log(`question ${n} (${kind}) recorded. Ask it now, in the user's terms, and tell them to answer yes, no, "yes, but…" or "no, but…". Then ${CMD} answer --q ${n} yes|no|yes-but|no-but --quote "<their words>".`);
    },
    answer() {
      const s = load(), n = +opt('--q'), quote = opt('--quote'), v = a[0], q = s.questions.find((x) => x.n === n); if (!q || !DECISIONS.includes(v) || !quote) die('answer --q <n> yes|no|yes-but|no-but --quote "<the user\'s words, verbatim>"');
      const norm = (x) => x.toLowerCase().replace(/\s+/g, ' ').trim(), hit = logLines(s.slug).filter((l) => l.ev === 'prompt' && l.t > q.t && !HARNESS_PROMPT.test(l.text || '')).find((p) => norm(p.text || '').includes(norm(quote)));
      if (!hit) die(`no prompt of the user after question ${n} holds those words; quote them verbatim`);
      q.answer = v; q.quote = quote; q.at = hit.t; save(s, { ev: 'answer', n, v, quote }); console.log(`question ${n}: ${v}${v.endsWith('-but') ? ': revise the decision by their words and ask it again as a new question' : ''}`);
    },
    report() {
      const s = load(), c = required(), goals = [...new Set(c.map((x) => x.goal))];
      const rows = goals.map((g) => { const k = (cls) => c.filter((x) => x.goal === g && x.cls === cls); const open = c.filter((x) => x.goal === g && !s.est.includes(x.id)).map((x) => x.id); return `| ${g} | ${k('CORE').filter((x) => s.est.includes(x.id)).length}/${k('CORE').length} | ${k('NON-CORE').filter((x) => s.est.includes(x.id)).length}/${k('NON-CORE').length} | ${open.join(', ') || '-'} |`; });
      const last = s.shots[s.shots.length - 1], recs = logLines(s.slug).filter((l) => l.ev === 'debug'), where = [...Object.keys(WHERE), ...Object.keys(WHERE_OLD)].map((w) => [w, recs.filter((r) => r.where === w).length]).filter(([w, k]) => k || WHERE[w]).map(([w, k]) => `${w} ${k}`).join(', ');
      console.log([statusLine(s), `Last: ${last ? `shot ${last.n} ${last.outcome}` : 'no shot yet'} · kit calls ${s.kit.length} · overrides ${(s.overrides || []).length} · established ${s.est.length} · debug records: ${where}`, '| Goal | CORE est./req. | NON-CORE est./req. | Open |', '| --- | --- | --- | --- |', ...rows, ...(s.proposals.filter((p) => !p.resolved).length ? ['Rubric proposals: ' + s.proposals.filter((p) => !p.resolved).map((p, i) => `${i + 1}. ${p.text}`).join(' | ')] : [])].join('\n'));
    },
    resolve() { const s = load(), i = +a.shift(), p = s.proposals.filter((x) => !x.resolved)[i - 1], how = a.join(' ').trim(); if (!p || !how) die('resolve <n> "<applied or dismissed, and why>"'); p.resolved = how; save(s, { ev: 'resolve', text: p.text, how }); console.log('resolved'); },
    recall() { const s = load(), re = new RegExp(a.join(' ') || '.', 'i'); for (const l of logLines(s.slug)) { const t = ['refused', 'error'].includes(l.ev) ? `${l.ev.toUpperCase()}: ${l.cmd}: ${l.msg}` : l.text || l.why || l.quote || l.symptom || ''; if (re.test(t)) console.log(`${l.t} ${l.ev}: ${t.slice(0, 2000)}`); } },
    note() { const s = load(), t = text('the note'); s.notes.push(t); save(s, { ev: 'note', text: t }); console.log('note recorded'); },
    backlog() { const s = load(), t = text('the backlog item'); s.backlog.push(t); save(s, { ev: 'backlog', text: t }); console.log('backlog item recorded (written at condensation)'); },
    veto() { const s = load(), t = text('the veto'); s.vetoes.push(t); save(s, { ev: 'veto', text: t }); console.log('veto recorded (written at condensation)'); },
    metrics() {
      const slug = activeSlug();
      if (slug && fs.existsSync(files(slug).state)) lockState(files(slug).state);
      const s = slug && JSON.parse(readText(files(slug).state) || 'null');
      const calls = s ? openReadOnlyCalls(s) : [];
      const protectedState = ['GATE', 'ACCEPT'].includes(s?.state);
      const m = writeMetrics(ROOT, protectedState || calls.length > 0);
      const notice = calls.length ? `TOKENS_USED header lines wait for read-only call ${calls.join(', ')} to close. Run metrics again afterwards.` : protectedState ? 'Metrics recorded without editing memory during verification or acceptance.' : '';
      console.log(flag('--json') ? JSON.stringify(notice ? { ...m, notice } : m, null, 2) : [formatMetrics(m), notice].filter(Boolean).join('\n'));
    },
    debug() {
      const sub = a.shift(), mark = path.join(ROOT, '.bridgecode', 'debug');
      if (sub === 'on') { fs.writeFileSync(mark, now()); return console.log('DEBUG on (method development and evaluation): refusals are logged and debug report shows times per shot'); }
      if (sub === 'off') { fs.rmSync(mark, { force: true }); return console.log('DEBUG off (the default)'); }
      if (sub === 'report') return console.log(debugReport(load()));
      if (sub !== 'record') die('debug on|off|report · debug record --symptom "<…>" --reproduce "<the real run>" --cause "<the class, its origin>" --where work|method|checks|surroundings|other --scope universal|local --fixed yes|no --test yes|no');
      const f = { symptom: opt('--symptom'), reproduce: opt('--reproduce'), cause: opt('--cause'), where: opt('--where'), scope: opt('--scope'), fixed: opt('--fixed'), test: opt('--test') };
      if (WHERE_OLD[f.where]) die(`--where ${f.where} is split since 4.6.4: ${WHERE_OLD[f.where]} (method = the engine, cards or prompts; checks = the task's tests, scripts, recipes or law checks)`);
      const bad = Object.entries(f).filter(([k, v]) => !v || (k === 'where' && !WHERE[v]) || (k === 'scope' && !['universal', 'local'].includes(v)) || (['fixed', 'test'].includes(k) && !['yes', 'no'].includes(v))).map(([k]) => '--' + k);
      if (bad.length) die(`debug record needs ${bad.join(', ')} (where: work|method|checks|surroundings|other; scope: universal|local; fixed, test: yes|no)`);
      const slug = activeSlug();
      if (slug) { const s = load(); const k = signals(s).filter((x) => x.tool === 'debug').map((x) => x.key + '@f'); s.kitHandled.push(...k); save(s, { ev: 'debug', shot: s.shot ? s.shot.n : null, ...f }); }
      else { fs.mkdirSync(path.join(ROOT, '.bridgecode'), { recursive: true }); fs.appendFileSync(path.join(ROOT, '.bridgecode', 'debug-records.jsonl'), JSON.stringify({ t: now(), ev: 'debug', ...f }) + '\n'); }
      console.log(`debug record kept (${f.where}, ${f.scope}). ${WHERE[f.where]}.${f.scope === 'universal' ? (f.where === 'method' ? ` Universal method failure: debug report lists it, and once the task is DONE or STOPPED it is the evidence an issue report cites (${CMD} issue draft); a report goes out only with the owner's consent.` : ' Universal: debug report lists it; a product or checks failure is not a method issue report.') :' Local: write the local rule where the project keeps its rules.'} Then rerun only what failed or what the fix touched.`);
    },
    issue,
    fact() { // a surroundings fact that recurred (or a recurring override): kept in the project's config, shown in status and in every packet
      const why = opt('--why'), text = a.join(' ').trim(); if (!text || !why) die('fact "<the fact about the environment, platform or provider>" --why "<the failures or overrides where it recurred>"');
      const p = path.join(ROOT, CONFIG_PATH); let c = {}; try { c = JSON.parse(readText(p) || '{}'); } catch { die(`${CONFIG_PATH} is not valid JSON: repair it first`); }
      (c.facts ??= []).push({ t: now(), fact: text, why }); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, JSON.stringify(c, null, 2) + '\n');
      console.log(`project fact ${c.facts.length} kept in ${CONFIG_PATH}; status and every packet show it. One that holds across projects is an issue report for the method.`);
    },
    recover() { const slug = activeSlug(); if (!slug || !fs.existsSync(files(slug).state + '.prev')) die('recover --task <slug> (needs state.json.prev)'); const file = files(slug).state; withStateLock(file, () => publishState(file, fs.readFileSync(file + '.prev'))); console.log('state.json restored from the previous save'); },
    turn() { // the hook: record the user's prompt in the active task's log (and in a finished task whose report awaits the owner's reply or was declined), then print the status line
      let input = ''; try { input = fs.readFileSync(0, 'utf8'); } catch {}
      const slug = activeSlug(), nonce = opt('--nonce');
      const awaiting = fs.existsSync(TASKS) ? fs.readdirSync(TASKS).filter((d) => { try { return d !== slug && ['previewed', 'declined'].includes(JSON.parse(readText(files(d).state) || '{}').issue?.status); } catch { return false; } }) : [];
      const record = (d) => fs.appendFileSync(files(d).log, JSON.stringify(JSON.parse(readText(files(d).state)).issue?.status === 'declined' ? { t: now(), ev: 'prompt', requestDigest: sha256(input.replace(/\s+/g, ' ').trim()) } : { t: now(), ev: 'prompt', digest: sha256(nonce ? nonce + input : input).slice(0, 16), text: input.slice(0, 20000) }) + '\n');
      if (input.trim() && !HARNESS_PROMPT.test(input)) for (const d of awaiting) try { record(d); } catch { /* A finished task's log must not block the turn. */ }
      if (!slug) return;
      if (input.trim() && !HARNESS_PROMPT.test(input)) record(slug);
      let s; try { s = JSON.parse(fs.readFileSync(files(slug).state, 'utf8')); } catch { return; }
      if (s.version !== VERSION || ['DONE', 'STOPPED'].includes(s.state)) return;
      console.log(statusLine(s));
    },
  };
  function replyProblem(s, id) { // a reviewer call is evidence only through its reply: saved, checked, unchanged since that check, and meeting the contract
    const c = s.calls[id], last = c.attempts?.at(-1); if (!last) return 'has no checked reply';
    const out = readText(path.join(files(s.slug).tmp, 'runs', id, 'out.md'));
    if (!out || sha256(out) !== last.digest) return `has no checked reply: its out.md ${out ? 'changed' : 'was removed'} after its last check (${CMD} check --call ${id} again)`;
    const p = parseVerdicts(out, c.ids, null), sb = stepbackProblems(out);
    if (p.incomplete.length) return `has no checked reply meeting the contract: ${p.incomplete.join('; ')}`;
    if (sb.length && /is absent/.test(sb[0])) return `has no checked reply meeting the contract: step back: ${sb.join('; ')}`;
    return null;
  }
  function judgeCall() { // a reviewer's reply: the shape checked, the identity checked, the verdicts recorded
    const s = load(), id = opt('--call'), c = s.calls[id]; if (!c || c.role !== 'reviewer') die('judge --call <reviewer call id>');
    if (c.abandoned) die(`${id} was abandoned with its kit call: it counts for nothing; call reviewer again for a fresh reading`);
    const out = readText(path.join(files(s.slug).tmp, 'runs', id, 'out.md')) || '', p = parseVerdicts(out, c.ids, null);
    const sb = stepbackProblems(out), absent = sb.length && /is absent/.test(sb[0]); if (p.incomplete.length || absent) die('the reply fails the contract: ' + [...p.incomplete, ...(absent ? sb.map((x) => 'step back: ' + x) : [])].join('; ') + ': call again once with the assigned model');
    if (c.replacedBy) die(`${id} was replaced by call ${c.replacedBy}: judge that one`);
    const unproven = c.kit && replyProblem(s, id); if (unproven) die(`reviewer call ${id} (kit call ${c.kit}) ${unproven}: no verdict may rest on it. ${CMD} check --call ${id} once its reply is saved; or retry with ${CMD} call reviewer, or ${CMD} kit abandon ${c.kit} "<what happened>"`);
    if (sb.length) console.log(`[bridgecode] ${id}'s step back is incomplete (${sb.join('; ')}); its verdicts are complete, and they decide`);
    if (!c.worktree && c.status && sha256(productChanged().join('\n') + treeDigest()) !== c.status) { const now = productChanged(), was = c.hashes || {}, moved = [...new Set([...now, ...Object.keys(was)])].filter((f) => was[f] !== (now.includes(f) ? hashFile(f) : undefined)); die(`the tree changed while read-only call ${id} ran${c.head && c.head !== head() ? ` (HEAD moved from ${c.head.slice(0, 7)})` : ''}${moved.length ? `: ${moved.slice(0, 12).join(', ')}` : ''}. Its reading may not match: call again; edit nothing while a read-only call is open`); }
    if (c.judged) die('Reviewer already judged: ' + id);
    const pair = s.gate?.pair;
    if (c.seat && (!pair || pair[c.seat] !== id || c.best !== s.best)) die('Stale council seat');
    if (!c.seat && s.state === 'GATE' && roleRows('reviewer').length === 2) die('Use fresh council calls for this gate');
    const who = identity(s, id); c.identity = who; c.judged = now(); let disputed = [];
    if (c.requested.model !== 'root' && who.model && normModel(who.model) !== normModel(c.requested.model)) die(`${id} ran ${who.model} (${who.how}); roles assign ${c.requested.model}: call again with the assigned model`);
    if (c.seat) {
      c.verdicts = {...p.v};
      const peer = s.calls[pair[c.seat === 'A' ? 'B' : 'A']];
      if (!peer?.judged) {
        for (const text of p.rubricLines) s.proposals.push({ text, resolved: null });
        save(s, {ev:'council-verdict', call:id, seat:c.seat, verdicts:c.verdicts, identity:who});
        console.log('Council verdict retained. Awaiting the other independent seat. Identity: ' + (who.model || who.how));
        return;
      }
      const other = pair[c.seat === 'A' ? 'B' : 'A'];
      if (peer.status !== c.status || JSON.stringify(peer.ids) !== JSON.stringify(c.ids) || packetCtx(s, other) !== packetCtx(s, id)) { delete c.judged; delete c.identity; voidCouncil(s, `seat ${peer.seat}'s call ${other} and seat ${c.seat}'s call ${id}`); }
      if (packetDigest(s, other) !== packetDigest(s, id)) die(`Council packets differ in the root's assignment only: ${CMD} call reviewer --key ${c.key} again with seat ${peer.seat}'s assignment, then judge that call`);
      disputed = c.ids.filter((k) => peer.verdicts[k] !== p.v[k]);
      for (const k of disputed) p.v[k] = 'UNVERIFIED';
    }
    const met = Object.entries(p.v).filter(([, v]) => v === 'MET').map(([k]) => k), notMet = Object.entries(p.v).filter(([, v]) => v === 'NOT_MET').map(([k]) => k);
    for (const [k, v] of Object.entries(p.v)) if (v === 'UNVERIFIED') delete s.reviewedFp[k];
    const lost = notMet.filter((k) => s.est.includes(k)); s.est = s.est.filter((k) => !lost.includes(k)); for (const k of notMet) { s.failCount[k] = (s.failCount[k] || 0) + 1; delete s.reviewedFp[k]; delete s.estFp[k]; } if (lost.length) s.regressions = (s.regressions || 0) + 1;
    for (const k of met) s.reviewedFp[k] = c.fps ? c.fps[k] : null;
    const gained = met.filter((k) => !s.est.includes(k)); s.est.push(...gained);
    for (const r of p.rubricLines) s.proposals.push({ text: r, resolved: null });
    if (s.state === 'GATE' && s.gate) { s.gate.review = { call: id, ...(c.seat ? { calls: [pair.A,pair.B] } : {}), met, notMet, t: now() };
      if (c.seat) {
        delete s.gate.pair; delete s.gate.narrow;
        if (disputed.length) { s.gate.disputed = { ids: disputed, t: now() }; console.log(`Council disagreed on ${disputed.join(', ')}: they stay UNVERIFIED. Gather new evidence on the contested point (${CMD} run …), then call both seats with --narrow "<the point and the evidence>". No third judge decides it.`); }
        else { delete s.gate.disputed; if (Object.values(p.v).includes('UNVERIFIED')) console.log('Both seats left claims UNVERIFIED: gather the evidence they lacked before calling both seats on the remaining scope.'); }
      } if (notMet.length) s.gate.failed = 'reviewer NOT_MET: ' + notMet.join(', '); }
    if (notMet.length) { s.needStep = 'the review found NOT_MET'; s.needBlock = false; }
    save(s, { ev: 'judge', call: id, met, notMet, lost, gained, identity: who, ...(disputed.length ? { disputed } : {}) });
    console.log(`judged ${id} (${who.model || 'model unverified: ' + who.how}): MET ${met.join(', ') || 'none'}; NOT_MET ${notMet.join(', ') || 'none'}${lost.length ? '; reopened: ' + lost.join(', ') : ''}${gained.length ? '; newly established: ' + gained.join(', ') : ''}. ${counts(s)}.`);
  }
  if (!COMMANDS[cmd] || a[0] === '--help' || a[0] === '-h') return COMMANDS.help(); // a help flag reads the usage and records nothing
  try { COMMANDS[cmd](); }
  catch (err) { logFailure('error', err.message ?? err); throw err; }
}


const self = fileURLToPath(import.meta.url), invoked = process.argv[1] ? path.resolve(process.argv[1]) : '';
const same = (x, y) => { try { const r = (p) => fs.realpathSync.native(p); return process.platform === 'win32' ? r(x).toLowerCase() === r(y).toLowerCase() : r(x) === r(y); } catch { return false; } };
if (invoked && same(invoked, self)) main(process.argv.slice(2));
