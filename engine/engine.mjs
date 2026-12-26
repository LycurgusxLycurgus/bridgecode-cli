#!/usr/bin/env node
// Bridgecode engine 4.6.9: keeps the facts of a task (what changed, what each run showed and cost, what the user said), asks for the
// judgments, and refuses only what is never negotiable. What to run is the agent's decision; the user's decisions stay with the user.
// Vendored from cLoop 1.2.0 (github.com/Lycvrgvs/cLoop, cloop.mjs at 585f9c7afe66d53f37c92a221562021883ae1066) and adapted.
// Node standard library only. Installed as .bridgecode/engine/engine.mjs; run from the repository root.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const VERSION = '4.6.9';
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
    if (!c.evidence) problems.push('an evidence field');
    if (problems.length) { errors.push(`${line.slice(0, 70)}… lacks ${problems.join(', ')}`); continue; }
    if (crit.some((x) => x.id === id)) { errors.push(`${id}: duplicate ID`); continue; }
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
export function computeMetrics(root, checkFiles = new Set()) {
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
  if (ratio > THRESHOLDS.testRatio) crossed.push(`test volume ${pct}% of production LOC (> 90%): keep the checks that protect the goal and remove the rest, toward 30%, at CONSOLIDATE`);
  else if (ratio >= THRESHOLDS.testAlert) alerts.push(`test volume ${pct}% of production LOC (alert band 60-90%): keep only the checks that protect the goal`);
  for (const f of ['architecture', 'rubric', 'spec']) {
    const n = tokens[f];
    if (n > THRESHOLDS.memoryTokens) crossed.push(`agentic/${f}.md ~${n} tokens (> 30k): distill it toward 9k at CONDENSE`);
    else if (n >= THRESHOLDS.memoryAlert) alerts.push(`agentic/${f}.md ~${n} tokens (alert band 18k-30k): one line per entry, remove before adding`);
  }
  return { classified, result: { listing: source, production, tests, ratio: Number.isFinite(ratio) ? Math.round(ratio * 1000) / 1000 : null, tokens, criteria: countCriteria(readText(path.join(root, 'agentic/rubric.md'))), thresholds: THRESHOLDS, alerts, crossed } };
}
export function writeMetrics(root) { // metrics.json, and the TOKENS_USED line of each durable file
  const { result } = computeMetrics(root);
  fs.mkdirSync(path.join(root, '.bridgecode'), { recursive: true });
  fs.writeFileSync(path.join(root, METRICS_PATH), JSON.stringify({ t: now(), ...result }, null, 2) + '\n');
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

const ROLES_ALL = ['planner', 'reviewer', 'loop-breaker', 'explorer', 'builder-dynamic', 'builder-mechanical'];
const ROLE_CARD = { planner: 'planner', reviewer: 'judge', 'loop-breaker': 'breaker', explorer: 'explorer', 'builder-dynamic': 'dynamic', 'builder-mechanical': 'mechanical' };
const METHOD_PATHS = ['.bridgecode/', '.codex/', '.claude/', 'bridgecode/', 'agentic/', 'temporary/', 'AGENTS.md', 'CLAUDE.md', 'README_HUMAN.txt'];
const MIGRATES = ['4.6.3-exp', '4.6.5', '4.6.6', '4.6.7', '4.6.8']; // task records this engine continues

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

// ── Verdicts: the one shape a reader returns; the engine checks the shape, the root reads the content ──
export const VERDICT_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['verdicts', 'advice'],
  properties: {
    verdicts: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'verdict', 'evidence', 'case', 'clause'],
      properties: { id: { type: 'string' }, verdict: { type: 'string', enum: ['MET', 'NOT_MET', 'UNVERIFIED'] }, evidence: { type: 'string' }, case: { type: 'string' }, clause: { type: 'string' } } } },
    advice: { type: 'array', items: { type: 'string' } },
  },
};
const NEEDS = { MET: ['evidence'], NOT_MET: ['case', 'clause'], UNVERIFIED: ['case'] };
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
export function verdictContract(ids) { // the packet's reply contract, from the same rules the parser checks
  return ['Return your verdicts as one JSON object in one ```json block at the end of your reply:',
    '```json', JSON.stringify({ verdicts: [{ id: ids[0] || 'G1.C1', verdict: 'MET', evidence: '<what shows it: a result, an artifact or path:line>', case: '', clause: '' }, { id: ids[1] || 'G1.C2', verdict: 'NOT_MET', evidence: '', case: '<what a user does, and the wrong result they get>', clause: '<the words of the request or the criterion this breaks>' }], advice: ['<anything else worth saying, at most five>'] }, null, 1), '```',
    `- One entry for each of: ${ids.join(', ')}.`,
    '- MET needs evidence. NOT_MET needs a case and the clause it breaks. UNVERIFIED needs a case: what you could not see, and the smallest run that would show it.'].join('\n');
}
export function parseVerdicts(text, ids) { // → { v, fields, incomplete, advice }
  const out = { v: {}, fields: {}, incomplete: [], advice: [] };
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
    out.v[x.id] = x.verdict; out.fields[x.id] = { evidence: String(x.evidence || ''), case: String(x.case || ''), clause: String(x.clause || '') };
  }
  for (const id of ids) if (!seen[id]) out.incomplete.push(`${id}: no verdict`);
  out.advice = ['advice', 'fixes', 'rubric', 'ambiguities', 'optional'].flatMap((k) => (Array.isArray(obj[k]) ? obj[k] : [])).filter((s) => typeof s === 'string' && s.trim());
  return out;
}

// ══ 4.6.8: DEFINE → LOOP → CONSOLIDATE → CONDENSE → ACCEPT ══
// The engine keeps the facts: what changed, what each run showed, what it cost and whether what it rests on is still the same.
// The agent decides what a change could break and what to run about it. What the engine refuses is little and never negotiable:
// a shot without its step back, a save without its decision, a claim with no run behind it, a close with something open.
const STATES = ['DEFINE', 'LOOP', 'CONSOLIDATE', 'CONDENSE', 'ACCEPT', 'DONE', 'STOPPED'];
const CLOSED = ['DONE', 'STOPPED'];
const SOLUTIONS = ['KNOWN_SOLUTION', 'UNKNOWN_SOLUTION'];
const WHERE = { // where a failure's cause sits
  work: 'fix it at the cause. Once it works, keep a check only if the goal would be damaged by its return',
  method: 'the engine, the cards or the prompts are at fault: never bend the work to suit them. It is reviewed at CONDENSE',
  checks: 'the check, not the work, is wrong: derive it again from what the goal needs, or remove it',
  surroundings: 'the environment, platform or provider: note it and run again, with no fix in the work',
  other: 'name it and act by judgment',
};
const DECISIONS = ['yes', 'no', 'yes-but', 'no-but'];
const QUESTION_KINDS = ['accept', 'stop', 'replan', 'other'];
const STEP_LINES = [ // [label, needs content]
  ['STEP BACK', true], ['Problem', true], ['Cause/class', true], ['Default practices', false], ['Remove first', true],
  ['The whole, not the detail', true], ['The goal, not the measure', true], ["The decision's kind", true], ['The source, not memory', true], ['The fitting, not the usual', true], ['Great capabilities', true],
  ['Real property', true], ['Core specialists', false], ['best-agent', true], ['bertram-gilfoyle', true], ['tony-stark', true], ['signal', true],
  ['Full specialists', false], ['Not used', true], ['Local', true], ['Objection', true], ['Next', true],
];
const STEP_FORMAT = 'Each label of the template opens its own line, as a sub-bullet where the template indents it, and its conclusion follows the colon on that line or sits in sub-bullets under it; a label that concludes nothing says "none". The engine reads the labels line by line, so a label folded into a paragraph is read as missing.';
const TEMPLATE = `STEP BACK · <KNOWN_SOLUTION|UNKNOWN_SOLUTION> · <state> · CORE x/y · NON-CORE x/y
- Problem (the whole): <what the person needs reached, and what is failing or being decided against it>
- Cause/class: <the class of failure and its origin, never the last fix; "none" when nothing failed>
- Where it sits (only after a failure): <work | method | checks | surroundings | other> · <universal | local>
- Default practices:
  - Remove first: <what is deleted or not added>
  - The whole, not the detail: <the class fixed, not the instance>
  - The goal, not the measure: <the smallest real run that shows it, or why none is needed>
  - The decision's kind: <deterministic, hybrid or judgment, and the action matched to it>
  - The source, not memory: <what is quoted from the record rather than restated>
  - The fitting, not the usual: <what your habit would deliver here, and what this request calls for>
  - Great capabilities: <what this sitting builds whole>
- Real property: <what the result will establish about the goal>
- Core specialists:
  - best-agent: <conclusion>
  - bertram-gilfoyle: <conclusion>
  - tony-stark: <conclusion>
  - signal (cheapest first): <conclusion>
- Full specialists:
  - <each one used: name (loaded, or named by the engine, and why) → conclusion>
  - Not used: <the others, in one line>
- Local: <project rules and architecture vetoes applied → conclusion>
- Objection: <what the user or a judge would raise, and the answer>
- Next: <the one-block: the next action, whole>`;
const PRACTICES = 'Default practices to reject: addition over removal (remove or sharpen first) · the detail over the whole (fix the class at its origin) · the measure over the goal (use the real product and read how close it is) · the deterministic form over the decision\'s kind (match deterministic, hybrid or judgment) · reconstruction over the source (quote the record) · the specific over the universal (give a judgment its principle and reason) · the usual over the fitting (reject the habitual answer unless the task calls for it). Use the great capabilities: aim for 100%, build all or almost all, run it against the goal, keep what works, build the rest.';
const TAG_SPECIALISTS = { ui: 'design', prose: 'writing', copy: 'copywriting', image: 'imagegen', taste: 'taste', llm: 'tony-stark', prompt: 'monoprompting', law: 'tony-stark' };
// A prompt the harness wrote, not the user (a semi-open set: the known tags; one more that recurs joins them): never recorded, never quoted as the user's words
const HARNESS_PROMPT = /^\s*<(?:task-notification|system-reminder|local-command-stdout|local-command-stderr|local-command-caveat|bash-notification|bash-stdout|bash-stderr)\b/i;
const ID_RE =/\b(?:G\d+\.C\d+|RT\d+)\b/g;
const COSTLY = 60; // seconds: from here on, repeating a result that still holds needs its reason
const RUN_WORDS = ['everything', 'part', 'nothing'];

function main(argv) {
  const ROOT = process.cwd();
  const CMD = 'node ' + (path.relative(ROOT, fileURLToPath(import.meta.url)).split(path.sep).join('/') || 'engine.mjs');
  let LIVE = null;
  let LOADED = null; // the record as this command found it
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
  const shq = (w) => /^[\w@%+=:,./{}-]+$/.test(w) ? w : `'${w.replaceAll("'", "'\\''")}'`; // a word quoted for bash
  const list = (v) => (v || '').split(/[,\s]+/).filter(Boolean);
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
  function mojibake(s) { // UTF-8 read as Windows-1252 and written back (é → Ã©): a fact to look at, read in one pass over the change
    const sig = /[ÃÂ][\u0080-\u00BF]|â€/, hits = []; let file = '';
    for (const l of git(['diff', '-U0', s.best]).out.split('\n')) { if (l.startsWith('+++ b/')) file = l.slice(6); else if (l.startsWith('+') && !isMethod(file) && sig.test(l)) hits.push(`${file}: ${l.slice(1).trim().slice(0, 80)}`); }
    for (const f of git(['ls-files', '--others', '--exclude-standard']).out.split('\n')) if (f && !isMethod(f)) { const t = readText(path.join(ROOT, f)) || '', bad = !t.includes('\0') && t.split('\n').find((l) => sig.test(l)); if (bad) hits.push(`${f}: ${bad.trim().slice(0, 80)}`); }
    return hits;
  }

  // ── File fingerprints: the files a result rests on, by content. A commit that changes no byte changes no fingerprint ──
  let TREE = null;
  function fingerprint(globs) {
    if (!TREE) { TREE = new Map(); for (const e of git(['ls-tree', '-r', '-z', 'HEAD']).out.split('\0').filter(Boolean)) { const i = e.indexOf('\t'); TREE.set(e.slice(i + 1), e.slice(0, i).split(' ')[2]); } }
    const m = globs && globs.length ? matcher(globs) : () => true, dirty = changed().filter((p) => !isMethod(p) && m(p));
    const present = dirty.filter((p) => fs.existsSync(path.join(ROOT, p))), ids = present.length ? git(['hash-object', '--stdin-paths'], null, present.join('\n') + '\n').out.split('\n') : [];
    const blob = new Map([...TREE].filter(([p]) => !isMethod(p) && m(p))); for (const p of dirty) blob.delete(p); present.forEach((p, i) => blob.set(p, ids[i]));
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
    // Short edits allocate numbers from the current record. A run leaves it available until it publishes its result.
    if (!['run', 'status', 'report', 'recall', 'card', 'map', 'help'].includes(cmd) && fs.existsSync(files(slug).state)) lockState(files(slug).state);
    let s; try { LOADED = fs.readFileSync(files(slug).state, 'utf8'); s = JSON.parse(LOADED); } catch { die(`agentic/tasks/${slug}/state.json is unreadable: ${CMD} recover --task ${slug}`); }
    if (s.version !== VERSION) die(`agentic/tasks/${slug} is a ${s.version} record: ${CMD} migrate --task ${slug}`);
    return s;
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
    // Runs only append to history arrays.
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

  // ── The rubric, and what each criterion rests on ──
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
  const drafted = (s) => s.drafted !== false; // records from before this field drafted long ago
  const header = (s) => `STEP BACK · ${s.solution} · ${s.state} · ${counts(s)}`;
  const isEst = (s, id) => s.est.includes(id) && s.seen[id]?.v !== 'NOT_MET'; // established, and not seen broken since
  const counts = (s) => { if (!drafted(s)) return 'no rubric draft yet'; const c = required(), n = (k) => c.filter((x) => x.cls === k); return `CORE ${n('CORE').filter((x) => isEst(s, x.id)).length}/${n('CORE').length} · NON-CORE ${n('NON-CORE').filter((x) => isEst(s, x.id)).length}/${n('NON-CORE').length}`; };
  const openIds = (s) => { const c = required(), rank = (x) => (x.cls === 'CORE' ? 0 : 1); return c.filter((x) => !isEst(s, x.id)).sort((x, y) => rank(x) - rank(y)).map((x) => x.id); };
  const specialists = (s) => { const ids = openIds(s), tags = required().filter((c) => ids.includes(c.id)).flatMap((c) => c.tags); return [...new Set(['best-agent', 'bertram-gilfoyle', 'tony-stark', 'signal', 'default-practices', ...tags.map((t) => TAG_SPECIALISTS[t]).filter(Boolean)])]; };
  const FP = {};
  const fpOf = (globs) => { const k = JSON.stringify(globs || []); return (FP[k] ??= fingerprint(globs)); };
  const resetFp = () => { TREE = null; for (const k of Object.keys(FP)) delete FP[k]; };
  const facts = () => { try { return (JSON.parse(readText(path.join(ROOT, CONFIG_PATH)) || '{}').facts || []).map((f) => `- ${f.fact}`); } catch { return []; } };
  const localRules = () => [...['agentic/rubric.md', 'agentic/architecture.md'].flatMap((f) => (sectionLines(readText(path.join(ROOT, f)) || '', 'Vetoes') || []).filter((l) => /^\s*- /.test(l)).map((l) => l.trim())), ...facts()];
  const coreCards = () => { for (const f of ['CLAUDE.md', 'AGENTS.md']) { const m = /^### CORE CARDS[^\n]*\n([\s\S]*?)(?=^#{2,3} )/m.exec((readText(path.join(ROOT, f)) || '').replace(/\r\n/g, '\n')); if (m) return m[1].trim(); } return null; }; // quoted from the policy, never restated
  const kept = (c) => /`([^`]+)`/.exec(c.evidence || '')?.[1] ?? null; // the check kept for a criterion: the command its evidence field quotes
  const holds = (x) => !!x && x.fp === fpOf(x.files); // what a result rests on is still the same
  const touched = (s) => required().filter((c) => s.est.includes(c.id) && s.seen[c.id] && !holds(s.seen[c.id])).map((c) => c.id);
  const lost = (s) => s.est.filter((id) => s.seen[id]?.v === 'NOT_MET');
  const some = (l, n = 12) => l.slice(0, n).join(', ') + (l.length > n ? ` and ${l.length - n} more` : '');
  function scopeOf(words) { // G1 is every criterion of G1
    const out = []; for (const w of words) { const hit = required().filter((c) => c.id === w || c.goal === w).map((c) => c.id); if (!hit.length) die(`${w} is neither a criterion nor a goal of agentic/rubric.md`); out.push(...hit); }
    return [...new Set(out)];
  }
  const ran = (s) => s.runs.filter((r) => r.exit !== null); // a command known from an earlier record has not run yet
  function runLines(s) { // each command once: how often it ran, what it cost, what it showed, and whether that still holds
    const by = new Map(); for (const r of ran(s)) by.set(r.cmd, [...(by.get(r.cmd) || []), r]);
    return [...by].map(([c, rs]) => { const r = rs.at(-1), ids = Object.entries(s.seen).filter(([, x]) => x.run && s.runs[x.run - 1]?.cmd === c).map(([id]) => id); return `- run ${r.n}: \`${c.length > 160 ? c.slice(0, 160) + '…' : c}\` · ${rs.length}× · ${r.secs} s · ${r.ok ? 'passed' : 'FAILED'}${ids.length ? ` · shows ${ids.join(', ')}` : ''} · ${holds(r) ? 'still holds' : 'its files changed since'}`; });
  }
  function changeFacts(s) { // what a decision about proof needs to know; never what to run
    const ch = productChanged(), t = touched(s), old = required().filter((c) => s.est.includes(c.id) && !s.seen[c.id]);
    return [`CHANGED since the last save: ${ch.length ? some(ch) : 'nothing'}`,
      ...(t.length ? [`ESTABLISHED, and what they rest on changed: ${t.join(', ')}`] : []),
      ...(old.length ? [`ESTABLISHED BY EARLIER TASKS: ${old.map((c) => c.id + (kept(c) ? ` (kept check: \`${kept(c)}\`)` : '')).join(', ')}`] : []),
      ...(ran(s).length ? ['RUNS of this task:', ...runLines(s)] : [])];
  }
  const PROOF = 'What could this change break that the goal needs? Decide: nothing more to run, something narrow, or everything. A result that still holds is reused. Run what is new and not yet seen working, or what is failing.';
  function stage(paths, msg) { // one Git call for the whole change, whatever its size
    const input = paths.join('\0') + '\0', from = ['--pathspec-from-file=-', '--pathspec-file-nul'];
    const add = git(['--literal-pathspecs', 'add', '-A', ...from], null, input); if (add.code) die('Git could not stage the change. Resolve its error and repeat.\n' + (add.err + add.out).trim());
    if (git(['diff', '--cached', '--quiet']).code === 0) return false;
    const c = git(['--literal-pathspecs', 'commit', '-q', '-m', msg + coAuthor(), ...from], null, input); if (c.code) die(`nothing was saved: the repository's commit hook or Git refused the commit (the engine never skips hooks). Run alone the part that failed, fix it, then repeat.\n${(c.out + c.err).trim().slice(-3000)}`);
    resetFp(); return true;
  }
  const memoryFiles = () => changed().filter((p) => /^agentic\/[^/]+\.md$/.test(p));

  // ── Runs: the engine runs them and keeps what they showed ──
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
  const shellHint = () => 'Commands run in ' + (bash() || process.env.ComSpec || '/bin/sh') + ', which can differ from your own shell.';
  function execute(s, command, cwd) {
    const b = bash(), t0 = Date.now(), r = spawnSync(b || command, b ? ['-c', command] : [], { encoding: 'utf8', cwd: cwd || ROOT, maxBuffer: 1 << 28, shell: !b, timeout: 3 * 3600e3 });
    const out = (r.stdout || '') + (r.stderr || ''), exit = r.status ?? 1, secs = Math.round((Date.now() - t0) / 100) / 10;
    const d = path.join(files(s.slug).tmp, 'out'); fs.mkdirSync(d, { recursive: true });
    const log = path.join(d, `${now().replace(/[:.]/g, '-')}.log`); fs.writeFileSync(log, `$ ${command}\n${out}`);
    const rec = { t: now(), cmd: command, cwd: cwd ? rel(cwd) : null, exit, secs, digest: sha256(out).slice(0, 16), head: head(), ids: perId(out), log: rel(log), silent: !out.trim() };
    if (!exit && !Object.values(rec.ids).includes('fail')) console.log(out.split('\n').slice(-25).join('\n'));
    else console.log(`[bridgecode] FAILED: the cause as the output states it (whole output: ${rec.log})\n${causeExcerpt(out)}`);
    return rec;
  }

  // ── The step back: the full template, before every shot and after every failure ──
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
  const template = (s) => TEMPLATE.replace(/^.*/, () => header(s));
  const storage = (s) => `give it through stdin, or stepback --file temporary/${s.slug}/stepback.md, never a product file`;
  const needStepNow = (s, what) => { if (s.needStep) die(`${what} needs the full step back first (${s.needStep}): ${CMD} stepback; ${storage(s)}. ${CMD} card stepback prints the template.`); };
  function failed(s, what) { s.needStep = what; s.failure = what; }

  // ── Signals: facts about the trajectory. The next shot answers them; none forces a tool ──
  function signals(s) {
    const out = [], add = (key, text) => { if (!(s.answered || []).includes(key)) out.push({ key, text }); };
    for (const [id, n] of Object.entries(s.failCount || {})) if (n >= 2 && !s.est.includes(id)) add(`fail:${id}:${n}`, `${id} was not reached in ${n} shots: is the cause known? A loop-breaker (call loop-breaker) starts from scratch; a planner (call planner) questions the goal itself`);
    if (s.regressions) add(`regression:${s.regressions}`, `${s.regressions} time(s) something established stopped holding`);
    if ((s.noNew || 0) >= 2) add(`nonew:${s.noNew}`, `${s.noNew} shots in a row reached nothing new`);
    const recs = logLines(s.slug).filter((l) => l.ev === 'debug'), n = (...w) => recs.filter((r) => w.includes(r.where)).length, proof = n('method', 'checks');
    if (proof >= 2 && proof > n('work')) add(`proof:${proof}`, `the checks or the method failed more often than the work (${proof} against ${n('work')}): simplify or remove checks`);
    const spent = ran(s).reduce((t, r) => t + (r.secs || 0), 0), age = (Date.now() - Date.parse(s.t)) / 1000; if (spent > 300 && spent > age / 2) add('cost:' + Math.floor(spent / 600), `running took ${Math.round(spent / 60)} of the ${Math.round(age / 60)} minutes of this task: proving costs more than building`);
    return out;
  }

  // ── Cards ──
  const cardPath = (name) => path.join(HERE, 'cards', name + '.md');
  const card = (name) => { const t = readText(cardPath(name)); if (t === null) die(`card ${name} is missing from ${rel(path.join(HERE, 'cards'))}`); return t.replace(/\r\n/g, '\n').replace(/^---\n[\s\S]*?\n---\n/, '').replaceAll('{{cmd}}', CMD).replaceAll('{{template}}', TEMPLATE).replaceAll('{{format}}', STEP_FORMAT).trim(); };
  const STATE_CARD = { DEFINE: 'define', LOOP: 'loop', CONSOLIDATE: 'consolidate', CONDENSE: 'condense', ACCEPT: 'accept', DONE: 'done', STOPPED: 'done' };
  const mapText = () => { const p = [path.join(ROOT, 'bridgecode', 'MAP.md'), path.join(HERE, '..', 'bridgecode', 'MAP.md')].find((x) => fs.existsSync(x)); return p ? readText(p).replace(/\r\n/g, '\n') : die('bridgecode/MAP.md is missing: restore the installation with bridgecode update'); };

  // ── What comes next ──
  const openAccept = (s) => s.questions.find((q) => q.kind === 'accept' && !q.answer);
  function addQuestion(s, kind, text) {
    const q = { n: s.questions.length + 1, kind, text, t: now(), answer: null };
    s.questions.push(q);
    return q;
  }
  function defineNeeds(s) {
    const r = rubric(), out = [];
    if (!drafted(s)) out.push(`write this task's goals and criteria in agentic/rubric.md, then ${CMD} draft "<reason>"`);
    else if (r.errors.length) out.push('correct agentic/rubric.md: ' + r.errors.join('; '));
    return out;
  }
  function closeNeeds(s) { // what is still open before the task can be handed over
    const out = s.needStep ? [`the full step back (${s.needStep})`] : [], o = openIds(s), f = s.findings.filter((x) => !x.as), since = (t) => t > s.consolidateT, seats = roleRows('reviewer').length === 2 ? 2 : 1;
    if (s.shot) out.push(`shot ${s.shot.n} is open: ${CMD} ratchet "<decision>", or ${CMD} revert "<why>" --close`);
    if (f.length) out.push(`settle finding ${f.map((x) => x.n).join(', ')}: ${CMD} finding <n> fix|backlog|drop "<why>"`);
    if (o.length && !s.shot) out.push(`still open: ${o.join(', ')} (${CMD} shot)`);
    if (!s.shot && productChanged().length) out.push(`changes outside BEST: ${some(productChanged())} (${CMD} shot "<what for>", then ratchet; or undo them)`);
    if (!s.consolidate) out.push(`${CMD} consolidate "<what became leaner or went away>" --whole "<${RUN_WORDS.join('|')}>: <why>" --review "<yes|no>: <why>"`);
    else {
      if (s.consolidate.whole !== 'nothing' && !ran(s).some((r) => since(r.t) && r.ok)) out.push(`you decided to run ${s.consolidate.whole}: ${CMD} run <IDs> -- "<command>"`);
      const calls = Object.entries(s.calls).filter(([, c]) => c.role === 'reviewer' && !c.replacedBy && since(c.t)), wait = calls.filter(([, c]) => !c.judged).map(([id]) => id);
      if (s.consolidate.review === 'yes' && wait.length) out.push(`the fresh reader's reply: ${wait.map((id) => `${CMD} check --call ${id}, then judge --call ${id}`).join('; ')}`);
      if (s.consolidate.review === 'yes' && calls.length < seats) out.push(`you asked for a fresh reader${seats > 1 ? ` (${seats} seats)` : ''}: ${CMD} call reviewer`);
    }
    return out;
  }
  function nextAction(s) {
    if (CLOSED.includes(s.state)) return '-';
    if (s.state === 'ACCEPT') {
      const q = s.questions.findLast((x) => x.kind === 'accept');
      if (q && !q.answer) return `ask question ${q.n}: ${q.text} Invite yes, no, "yes, but…" or "no, but…". Then ${CMD} answer --q ${q.n}`;
      if (q?.answer === 'yes') return `${CMD} advance DONE`;
      if (q?.answer === 'no') return `${CMD} advance LOOP`;
      return `revise the decision by their words and ask it again: ${CMD} question --kind accept "<revised question>"`;
    }
    if (s.needStep) return `the full step back (${s.needStep})`;
    if (s.shot) {
      const l = lost(s); if (l.length) return `${l.join(', ')} stopped holding: repair it, or ${CMD} revert "<why>"`;
      const left = s.shot.ids.filter((id) => s.seen[id]?.v !== 'MET');
      return left.length ? `build, see it work (${CMD} run <IDs> -- "<command>"; ${CMD} judge <IDs> MET|NOT_MET "<what it shows>"); not seen yet: ${left.join(', ')}` : `${CMD} ratchet "<what the change could break, and what you ran, reused or left out about it>"`;
    }
    if (s.state === 'DEFINE') return defineNeeds(s).join('; ') || `${CMD} shot`;
    if (s.state === 'LOOP') return openIds(s).length ? `${CMD} shot` : `${CMD} advance CONSOLIDATE`;
    if (s.state === 'CONSOLIDATE') return s.consolidate ? [...closeNeeds(s), `${CMD} advance CONDENSE (its writing needs no wait)`].join('; ') : closeNeeds(s).join('; ');
    return closeNeeds(s).join('; ') || `${CMD} condense "<what this task leaves for the next one>"`;
  }
  const statusLine = (s) => { const sig = signals(s); return `BRIDGECODE ${s.slug} (${VERSION}): ${s.solution} · ${s.state}${s.shot ? ` shot ${s.shot.n}` : ''} · BEST ${(s.best || '').slice(0, 7)} · ${counts(s)}${sig.length ? ' · signals: ' + sig.map((x) => x.text).join('; ') : ''} · next: ${nextAction(s)}`; };

  // ── Facts for the two closing decisions ──
  function consolidateFacts(s) {
    const stat = git(['diff', '--numstat', s.base, s.best]).out.split('\n').filter(Boolean).map((l) => l.split('\t')).filter(([, , p]) => !isMethod(p)), sum = (rows) => rows.reduce((t, [x, y]) => [t[0] + (+x || 0), t[1] + (+y || 0)], [0, 0]);
    const tests = stat.filter(([, , p]) => isCheckFile(p)), prod = stat.filter(([, , p]) => !isCheckFile(p)), [pa, pd] = sum(prod), [ta, td] = sum(tests), m = computeMetrics(ROOT).result;
    const tmp = path.join(ROOT, 'temporary'), old = fs.existsSync(tmp) ? fs.readdirSync(tmp).filter((n) => n !== s.slug) : [];
    return [`BUILT in this task: product +${pa} −${pd} lines in ${prod.length} file(s); checks and scripts +${ta} −${td} in ${tests.length} (${some(tests.map(([, , p]) => p), 8) || 'none'})`,
      ...(prod.length ? ['LARGEST: ' + [...prod].sort((x, y) => y[0] - x[0]).slice(0, 5).map(([x, , p]) => `${p} +${x}`).join(', ')] : []),
      `WHOLE PROJECT: tests are ${m.ratio === null ? 'n/a' : Math.round(m.ratio * 100) + '%'} of the product's lines${m.crossed.length ? '; ' + m.crossed.join('; ') : ''}`,
      ...changeFacts(s).slice(1), ...(old.length ? [`LEFT IN temporary/ BY EARLIER WORK: ${old.length} item(s): ${some(old, 8)}. Look before removing anything; ask about what is not yours`] : [])];
  }
  function friction(s) { // where the time and the trouble went, from the log
    const L = logLines(s.slug), n = (ev) => L.filter((l) => l.ev === ev).length, mins = (x) => Math.round(x / 6e3) / 10, out = [];
    const marks = [{ to: 'DEFINE', t: s.t }, ...L.filter((l) => l.ev === 'advance')]; out.push('MINUTES: ' + marks.map((x, i) => `${x.to} ${mins(Date.parse(marks[i + 1]?.t || now()) - Date.parse(x.t))}`).join(', ') + ` · commands run ${ran(s).length}, ${mins(ran(s).reduce((t, r) => t + (r.secs || 0), 0) * 1000)} min`);
    out.push(`FRICTION: failed runs ${L.filter((l) => l.ev === 'run' && l.ok === false).length}, reverts ${n('revert')}, refusals ${n('refused')}, user turns ${n('prompt')}`);
    const recs = L.filter((l) => l.ev === 'debug'); if (recs.length) out.push('FAILURES, by where the cause sat:', ...recs.map((r) => `- ${r.where} (${r.scope}): ${String(r.symptom).slice(0, 160)} → ${String(r.cause).slice(0, 200)}`));
    const ref = [...new Set(L.filter((l) => l.ev === 'refused').map((r) => `${r.cmd}: ${String(r.msg).slice(0, 140)}`))]; if (ref.length) out.push('REFUSED:', ...ref.slice(0, 8).map((x) => '- ' + x));
    if (s.notes.length) out.push('NOTES kept for now:', ...s.notes.map((x) => '- ' + x));
    const later = s.findings.filter((x) => x.as && x.as !== 'fix'); if (later.length) out.push('FINDINGS not fixed:', ...later.map((x) => `- ${x.as}: ${x.id} ${x.case} (${x.why})`));
    const m = computeMetrics(ROOT).result; out.push(`MEMORY: rubric ~${m.tokens.rubric ?? 0} tokens, architecture ~${m.tokens.architecture ?? 0}`);
    if (citable(s.slug).some((e) => e.kind === 'method')) out.push(`A failure of the method itself is on record: ${CMD} issue draft prepares the report. Nothing is sent without the user's yes.`);
    return out;
  }

  // ── Calls: a fresh delegate, and a worktree only when independence requires it ──
  let ROLESDATA = null; // roles.json (the edition and the extensions' rows) with the project's overrides applied to every row of a role
  function rolesData() {
    if (ROLESDATA) return ROLESDATA;
    let d = {}; try { d = JSON.parse(readText(path.join(HERE, 'roles.json')) || '{}'); } catch {} d.roles = d.roles || {};
    let o = null; try { o = JSON.parse((readText(path.join(ROOT, '.bridgecode', 'roles.override.json')) || 'null').replace(/^\uFEFF/, '')); } catch { die('.bridgecode/roles.override.json is not valid JSON: fix it ({"<role>": {"model": "…", "effort": "…", "spawn": "…"}}) or remove it'); }
    for (const [role, x] of Object.entries(o || {})) { if (!ROLES_ALL.includes(role) || !x || typeof x !== 'object') die(`.bridgecode/roles.override.json: unknown role ${role} (known: ${ROLES_ALL.join(', ')})`); const rows = roleRows(role, d); d.roles[role] = (Array.isArray(x) ? x.map((y, i) => [rows[i] || rows.at(-1), y]) : rows.map((r) => [r, x])).map(([r, x]) => ({ ...r, ...(x.model ? { model: x.model } : {}), ...(x.effort ? { effort: x.effort } : {}), ...(x.spawn ? { spawn: x.spawn } : {}), source: (r.source || 'core') + '+override' })); }
    d.override = !!o; return (ROLESDATA = d);
  }
  function coAuthor() {
    const root = rolesData().extensions?.find((x) => x.root?.trim())?.root.trim();
    if (!root) return '';
    const model = root.replace(/\s+(?:low|medium|high|xhigh|max)$/i, '');
    return `\n\nCo-Authored-By: ${model}`;
  }
  function roleRows(role, d = rolesData()) { const r = d.roles[role]; return r && r.length ? r : [{ model: 'root', effort: 'root', spawn: NATIVE[d.edition] || 'Agent tool', context: 'fresh', claim: 'core default', source: 'core' }]; }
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
      else if (l.ev === 'advance' && (l.to === 'STOPPED' || (l.to === 'DEFINE' && l.why))) put('advance', `advanced to ${l.to}: ${redact(l.why, 200)}`);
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
    if (!slug || !fs.existsSync(files(slug).state)) die(`issue reports a task whose work is done: --task <slug>${t ? ` (agentic/tasks/${t} does not exist)` : ''}`);
    LIVE = slug; lockState(files(slug).state);
    let s; try { LOADED = fs.readFileSync(files(slug).state, 'utf8'); s = JSON.parse(LOADED); } catch { die(`agentic/tasks/${slug}/state.json is unreadable: ${CMD} recover --task ${slug}`); }
    if (s.version !== VERSION) die(`agentic/tasks/${slug} is a ${s.version} record: ${CMD} migrate --task ${slug}`);
    if (!['CONDENSE', 'ACCEPT', 'DONE', 'STOPPED'].includes(s.state)) die(`report a method problem once the work is done: ${slug} is in ${s.state}; it is prepared at CONDENSE`);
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
    const nothing = `Nothing substantiated to report: ${s.slug} holds no step back that placed a failure in the method ("Where it sits: method · universal") during the work. A product bug, even a universal one, is not a method issue, and a method failure noticed only now has no record to cite. Tell the owner there is nothing to report upstream; show no report preview.`;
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
  const fresh = () => ({ est: [], inherited: [], seen: {}, good: {}, failCount: {}, regressions: 0, noNew: 0, answered: [], shots: [], shot: null, stepUsed: true, failure: null, block: null, runs: [], findings: [], calls: {}, questions: [], notes: [], consolidate: null, consolidateT: null });
  function enter(s, to) {
    s.state = to; s.needStep = null; s.failure = null;
    if (to === 'DEFINE' || to === 'CONSOLIDATE') s.needStep = `${to} opens`;
    if (to === 'CONSOLIDATE') { s.consolidate = null; s.consolidateT = now(); }
  }
  const COMMANDS = {
    'merge-spec'() {
      // Offer a reviewable conversion, leaving both user-owned inputs untouched.
      const rubricText = readText(path.join(ROOT, 'agentic/rubric.md'));
      const legacy = readText(path.join(ROOT, 'agentic/spec.md'));
      if (!rubricText || !legacy) die('Need both legacy memory files. New projects start with ## Specification in agentic/rubric.md.');
      try { process.stdout.write(mergeSpecification(rubricText, legacy)); }
      catch (error) { die(error.message); }
    },
    help() { console.log(`Bridgecode engine ${VERSION}\n\n` + (/## Commands\n([\s\S]*?)(?=\n## |$)/.exec(mapText())?.[1] || '').replaceAll('{{cmd}}', CMD).trim()); },
    map() { const rules = localRules(); console.log(mapText().replace(/^---\n[\s\S]*?\n---\n/, '').replaceAll('{{cmd}}', CMD).trim() + (rules.length ? '\n\n## Rules of this project\n\n' + rules.join('\n') : '')); },
    flow() { console.log(card('flow')); },
    card() { let t = card(a[0] || 'stepback'); if (activeSlug()) t = t.replace(TEMPLATE.split('\n')[0], header(load())); console.log(t); },
    init() {
      const [k, slug, ...why] = a; if (!SOLUTIONS.includes(k) || !/^[a-z0-9][a-z0-9-]*$/.test(slug || '') || !why.join(' ').trim()) die('init <KNOWN_SOLUTION|UNKNOWN_SOLUTION> <slug> "<reason>"');
      if (fs.existsSync(files(slug).state)) die(`agentic/tasks/${slug} exists`);
      // BEST is a commit: no task starts where Git has none to keep.
      if (git(['rev-parse', '-q', '--verify', 'HEAD']).code) die('this folder has no Git repository with a commit, and the engine keeps every task\'s best version as a commit. Ask the user first; on their yes: git init (if there is no repository), a .gitignore that keeps installed dependencies and secrets out, git add -A, git commit -m "Baseline before Bridgecode"; then init again.');
      const startBranch = git(['branch', '--show-current']).out.trim();
      const b = git(['checkout', '-q', '-b', 'bc/' + slug]); if (b.code) die((b.out + b.err).trim());
      const inherited = parseRubric(git(['show', 'HEAD:agentic/rubric.md']).out || '').crit.map((c) => c.id); // earlier tasks established them
      const s = { version: VERSION, slug, reason: why.join(' '), solution: k, state: 'DEFINE', base: head(), best: head(), ...fresh(), est: [...inherited], inherited, needStep: 'DEFINE opens', drafted: false, t: now() };
      if (startBranch) s.startBranch = startBranch;
      LIVE = slug; save(s, { ev: 'init', solution: k, reason: s.reason });
      let hooks = false; try { hooks = JSON.parse(readText(path.join(ROOT, '.bridgecode', 'installation.json'))).hooksEnabled !== false; } catch {}
      const dirty = productChanged(); if (dirty.length) console.log(`These files already had changes when the task opened. The first save includes them, and an undo keeps a copy: ${some(dirty)}\n`);
      if (!hooks) { COMMANDS.map(); console.log('\n---\n'); }
      console.log(`Task ${slug} on branch bc/${slug}, DEFINE${inherited.length ? `; ${inherited.length} criteria of earlier tasks count as established` : ''}.${hooks ? '' : ' No hook records the user\'s words here, so the engine cannot witness their yes: at ACCEPT hand the work over and leave the merge to them.'}\n\n${card('define')}\n\nFirst the step back: ${CMD} stepback, ${storage(s).replace(/^give it /, '')}. Its header: ${header(s)}`);
    },
    migrate() { // a task made by an earlier engine continues: what was established, its commands, questions and notes
      const slug = opt('--task') || (branch().startsWith('bc/') ? branch().slice(3) : null); if (!slug || !fs.existsSync(files(slug).state)) die('migrate --task <slug>');
      LIVE = slug; lockState(files(slug).state);
      const o = JSON.parse(LOADED = fs.readFileSync(files(slug).state, 'utf8')); if (o.version === VERSION) die('already ' + VERSION); if (!MIGRATES.includes(o.version)) die(`this engine migrates ${MIGRATES.join(', ')} records; ${slug} is ${o.version}`);
      fs.copyFileSync(files(slug).state, path.join(files(slug).dir, `state-${o.version}.json`));
      const state = { GATE: 'CONSOLIDATE', REDEFINE: 'DEFINE' }[o.state] || (STATES.includes(o.state) ? o.state : 'LOOP'), kindOf = (t) => (/accept/i.test(t) ? 'accept' : /stop/i.test(t) ? 'stop' : 'other');
      const known = [...Object.entries(o.recipes || {}).map(([g, r]) => ({ cmd: r.cmd, cwd: r.cwd || null, files: r.files || [], artifacts: r.artifacts || '', scope: g === 'E2E' ? [] : [...(r.assert || []), ...Object.keys(r.fields || {})] })), ...Object.entries(o.laws || {}).map(([id, l]) => ({ cmd: l.check, cwd: null, files: l.covers || [], artifacts: '', scope: id.startsWith('G') ? [id] : [] }))];
      const s = { version: VERSION, slug, reason: o.reason, solution: o.solution || (o.known ? 'KNOWN_SOLUTION' : 'UNKNOWN_SOLUTION'), base: o.base, best: o.best || head(), ...fresh(), state, startBranch: o.startBranch, est: [...(o.est || [])], inherited: o.inherited || [], drafted: o.drafted, runs: known.map((r, i) => ({ n: i + 1, t: o.t, exit: null, ids: {}, ...r })),
        questions: (o.questions || []).map((q) => ({ kind: kindOf(q.text), ...q, answer: q.answer === 'revised' ? 'yes-but' : q.answer })), notes: [...(o.notes || []), ...(o.backlog || []).map((x) => 'backlog: ' + x), ...(o.vetoes || []).map((x) => 'veto: ' + x), ...(o.proposals || []).filter((p) => !p.resolved).map((p) => 'rubric proposal: ' + p.text)], issue: o.issue, t: o.t || now(), migratedFrom: o.version };
      if (o.shot) s.notes.push(`shot ${o.shot.n} was open when the engine was updated: its changes are still in the files`);
      if (!CLOSED.includes(state) && state !== 'ACCEPT') { s.needStep = `continuing from ${o.version}`; if (state === 'CONSOLIDATE') s.consolidateT = now(); }
      save(s, { ev: 'migrate', from: o.version, best: s.best, est: s.est.length }); console.log(`migrated ${slug} from ${o.version}: ${s.state}, BEST ${s.best.slice(0, 7)}, ${counts(s)}. The earlier record is kept as state-${o.version}.json. Next: ${nextAction(s)}`);
    },
    status() {
      const s = load(); if (flag('--line')) return console.log(statusLine(s));
      const sig = signals(s), q = s.questions.filter((x) => !x.answer), f = s.findings.filter((x) => !x.as), rules = localRules(), rd = rolesData();
      console.log([statusLine(s), '', `OPEN (CORE first): ${openIds(s).join(', ') || 'none'}`, ...changeFacts(s),
        ...(f.length ? ['FINDINGS to settle:', ...f.map((x) => `- ${x.n}. ${x.id}: ${x.case}`)] : []), ...(sig.length ? ['SIGNALS, answered by the next shot:', ...sig.map((x) => '- ' + x.text)] : []),
        ...(rules.length ? ['LOCAL RULES:', ...rules] : []), ...(q.length ? ['OPEN QUESTIONS: ' + q.map((x) => `${x.n} (${x.kind}): ${x.text.slice(0, 120)}`).join(' | ')] : []),
        `SPECIALISTS, read in full before the decision they govern: ${specialists(s).join(', ')}`, ...(Object.keys(rd.roles).length ? ['ROLES' + (rd.override ? ' (with .bridgecode/roles.override.json)' : '') + ':', ...Object.entries(rd.roles).map(([r, rows]) => `- ${r}: ${rows.map((x) => `${x.model} ${x.effort} via ${x.spawn}`).join(' + ')}`)] : []), shellHint(),
        '', `NEXT: ${nextAction(s)}`, '', card(STATE_CARD[s.state])].join('\n'));
    },
    stepback() {
      const s = load(), f = opt('--file'), inProject = f && path.relative(ROOT, path.resolve(ROOT, f)).split(path.sep).join('/');
      if (inProject && !inProject.startsWith('../') && !path.isAbsolute(inProject) && !/^(?:temporary|\.git)\//.test(inProject)) die(`${f} would sit among the product files and be committed by the ratchet: ${storage(s)}`);
      let t = f ? readText(path.resolve(ROOT, f)) : ''; if (!f) { try { t = fs.readFileSync(0, 'utf8'); } catch { t = ''; } }
      if (!t || !t.trim()) die(`${storage(s)}. The template:\n${template(s)}`);
      const fields = {}, miss = stepbackProblems(t, fields), sits = /where it sits[^\n]*?[:→]\s*\**\s*([^\n]*)/i.exec(t)?.[1] || '', where = Object.keys(WHERE).find((w) => new RegExp(`\\b${w}\\b`, 'i').test(sits)), scope = /\b(universal|local)\b/i.exec(sits)?.[1].toLowerCase();
      if (s.failure && !(where && scope)) miss.push(`"Where it sits" after a failure: one of ${Object.keys(WHERE).join(', ')}, and universal or local`);
      if (miss.length) die(`the step back is incomplete: ${miss.join('; ')}. Add that and give it again.`);
      const why = s.needStep, was = s.failure; s.needStep = null; s.failure = null; s.stepUsed = false; s.block = { t: now(), text: fields.Next }; board(s, 'STEP BACK', t);
      save(s, { ev: 'stepback', why, text: t.slice(0, 12000) });
      if (was) save(s, { ev: 'debug', shot: s.shot?.n ?? null, symptom: fields.Problem, reproduce: was, cause: fields['Cause/class'], where, scope, fixed: 'open', test: 'open' });
      console.log(`step back recorded${was ? ` (the cause sits in the ${where}, ${scope}): ${WHERE[where]}` : ''}. Next: ${nextAction(s)}`);
    },
    solution() { const s = load(), v = a[0]; if (!SOLUTIONS.includes(v)) die('solution KNOWN_SOLUTION|UNKNOWN_SOLUTION'); s.solution = v; save(s, { ev: 'solution', solution: v }); console.log('recorded: ' + v); },
    draft() {
      const s = load(), reopen = list(opt('--reopen')), why = text('the reason for the change'), r = rubric(); if (r.errors.length) die('correct agentic/rubric.md: ' + r.errors.join('; '));
      const bad = reopen.filter((id) => !s.est.includes(id)); if (bad.length) die(`--reopen takes established criteria; not established: ${bad.join(', ')}`);
      const was = parseRubric(git(['show', 'HEAD:agentic/rubric.md']).out || ''), reworded = s.est.filter((id) => !reopen.includes(id) && r.crit.some((c) => c.id === id && was.crit.some((w) => w.id === id && (w.property !== c.property || w.scope !== c.scope))));
      const mem = memoryFiles(); if (mem.length && stage(mem, `Rubric: ${why.slice(0, 72)}`)) s.best = head();
      const gone = s.est.filter((id) => !r.crit.some((x) => x.id === id)); s.drafted = true; s.first ??= Object.fromEntries(r.crit.map((c) => [c.id, `${c.cls}: ${c.property}`])); s.est = s.est.filter((id) => !gone.includes(id) && !reopen.includes(id)); for (const id of [...gone, ...reopen]) { delete s.seen[id]; delete s.good[id]; }
      if (s.shot) s.shot.ids = openIds(s);
      save(s, { ev: 'draft', why, reopen }); console.log(`recorded. ${counts(s)}.${gone.length ? ` No longer in the rubric: ${gone.join(', ')}.` : ''}${reworded.length ? ` Reworded after being established: ${reworded.join(', ')}. If the new words ask for something their evidence does not show, reopen them (draft "<reason>" --reopen <IDs>).` : ''}${r.warnings.length ? '\n' + r.warnings.join('\n') : ''}\nNext: ${nextAction(s)}`);
    },
    advance() {
      const s = load(), to = a[0], why = opt('--why'); if (!STATES.includes(to)) die(`advance <${STATES.join('|')}>`);
      const refuse = (m) => die(`${s.state} → ${to}: ${m}`), last = (kind) => s.questions.filter((x) => x.kind === kind).pop();
      if (CLOSED.includes(s.state)) refuse('the task is closed');
      if (to === 'STOPPED') { if (last('stop')?.answer !== 'yes') refuse(`the user's yes to stopping: ${CMD} question --kind stop "<stop the task?>"`); }
      else if (to === 'DEFINE') { if (s.state === 'DEFINE' || !why) refuse('--why "<what the goal or the plan got wrong>"'); }
      else if (to === 'LOOP') { if (s.state === 'DEFINE') { needStepNow(s, 'LOOP'); const n = defineNeeds(s); if (n.length) refuse(n.join('; ')); } }
      else if (to === 'CONSOLIDATE' && s.state === 'LOOP') { const o = openIds(s); if (s.shot) refuse(`shot ${s.shot.n} is open: ratchet or revert it`); if (o.length) refuse(`still open: ${o.join(', ')}`); }
      else if (to === 'CONDENSE' && s.state === 'CONSOLIDATE') { needStepNow(s, 'CONDENSE'); if (!s.consolidate) refuse(closeNeeds(s).join('; ')); }
      else if (to === 'DONE' && s.state === 'ACCEPT') { if (last('accept')?.answer !== 'yes') refuse(`the user's yes: ${nextAction(s)}`); }
      else refuse(to === 'ACCEPT' ? `${CMD} condense hands the work over` : `no such step; ${CMD} flow`);
      enter(s, to); save(s, { ev: 'advance', to, why });
      if (to === 'DONE') { mergeBest(s); tidy(s); }
      const more = to === 'CONSOLIDATE' ? consolidateFacts(s) : to === 'CONDENSE' ? friction(s) : [];
      console.log([to, ...(more.length ? ['', ...more] : []), '', card(STATE_CARD[to]), '', s.needStep ? `First the step back: ${CMD} stepback, with the header "${header(s)}".` : `NEXT: ${nextAction(s)}`].join('\n'));
    },
    shot() {
      const s = load(), why = a.join(' ').trim();
      if (['ACCEPT', ...CLOSED].includes(s.state)) die(`no shots in ${s.state}: ${nextAction(s)}`); if (s.shot) die(`shot ${s.shot.n} is open: ${nextAction(s)}`);
      if (s.stepUsed && !s.needStep) s.needStep = 'a new shot'; needStepNow(s, 'a shot');
      if (s.state === 'DEFINE') { const n = defineNeeds(s); if (n.length) die(n.join('; ')); enter(s, 'LOOP'); save(s, { ev: 'advance', to: 'LOOP' }); }
      const ids = openIds(s), sig = signals(s); if (!ids.length && !why) die('every criterion is established: say what this shot is for, shot "<what for>"');
      if (sig.length && !why) die(`answer what the record shows before going on, shot "<what you conclude and do about it>":\n${sig.map((x) => '- ' + x.text).join('\n')}`);
      s.answered.push(...sig.map((x) => x.key)); s.stepUsed = true; s.shot = { n: s.shots.length + 1, ids, t: now() };
      save(s, { ev: 'shot', n: s.shot.n, ids, why }); console.log(`shot ${s.shot.n}${ids.length ? `, aimed at every open criterion, CORE first: ${ids.join(', ')}` : `: ${why}`}. Build it all in one sitting. Next: ${nextAction(s)}`);
    },
    run() {
      const at = a.indexOf('--'), words = at < 0 ? [] : a.splice(at).slice(1), given = (words.length > 1 ? words.map(shq) : words).join(' ').trim(); // one string runs as given; several words keep their quoting
      const cwd = opt('--cwd'), again = opt('--again'), art = opt('--artifacts'), globs = opt('--files'), s = load(), scope = scopeOf(list(a.join(',')));
      if (['ACCEPT', ...CLOSED].includes(s.state)) die(`nothing runs in ${s.state}`); needStepNow(s, 'a run');
      const prior = [...s.runs].reverse().find((r) => (given ? r.cmd === given : scope.length && scope.every((id) => r.scope.includes(id)))), command = given || prior?.cmd || scope.map((id) => kept(critOf(id))).find(Boolean);
      if (!command) die('run [<IDs or G1>] [--files "<globs the result rests on>"] [--artifacts "<paths>"] [--cwd <dir>] -- "<command>"; with IDs and no command, their last or kept one runs again');
      const done = ran(s).findLast((r) => r.cmd === command); if (done?.ok && done.secs >= COSTLY && holds(done) && !again) die(`run ${done.n} already showed this in ${done.secs} s and nothing it rests on has changed: judge from it (${done.log}). If something else makes it worth ${done.secs} s more, say what: run --again "<why>" …`);
      const dir = cwd ?? prior?.cwd, rec = execute(s, command, dir ? path.resolve(ROOT, dir) : null); resetFp();
      Object.assign(rec, { n: s.runs.length + 1, scope, files: globs !== null ? list(globs) : prior?.files || [], artifacts: art ?? prior?.artifacts ?? '' }); rec.fp = fpOf(rec.files);
      const ids = Object.fromEntries(Object.entries(rec.ids).filter(([id]) => critOf(id))), bad = Object.keys(rec.ids).filter((id) => rec.ids[id] === 'fail'), ok = !rec.exit && !bad.length; rec.ok = ok; s.runs.push(rec);
      for (const [id, v] of Object.entries(ids)) s.seen[id] = { v: v === 'pass' ? 'MET' : 'NOT_MET', how: `run ${rec.n} asserts it`, run: rec.n, fp: rec.fp, files: rec.files, t: rec.t };
      if (!ok && s.state !== 'DEFINE') failed(s, `run ${rec.n} failed: ${bad.join(', ') || 'exit ' + rec.exit} (${rec.log})`);
      save(s, { ev: 'run', n: rec.n, cmd: command.slice(0, 300), scope, again: again || undefined, exit: rec.exit, ok, secs: rec.secs, ids: rec.ids }); const read = scope.filter((id) => !ids[id]);
      console.log(`[bridgecode] run ${rec.n} ${ok ? 'passed' : 'FAILED'} in ${rec.secs} s${Object.keys(rec.ids).length ? ': ' + Object.entries(rec.ids).map(([k, v]) => `${k} ${v}`).join(', ') : ''} (${rec.log})${rec.silent && !rec.artifacts ? '\nIt printed nothing, so it shows nothing yet: make it say what it did.' : ''}${ok && read.length ? `\nRead ${rec.artifacts || 'the output'} for ${read.join(', ')}, then ${CMD} judge <IDs> MET|NOT_MET "<what it shows about the goal>".` : ''}\nNext: ${nextAction(s)}`);
    },
    judge() {
      if (a.includes('--call')) return judgeCall();
      const s = load(), [w, v, ...ev] = a, evidence = ev.join(' ').trim(), ids = scopeOf(list(w)); if (!ids.length || !['MET', 'NOT_MET'].includes(v) || !evidence) die('judge <IDs> MET|NOT_MET "<what the run or its artifacts show about the goal>"');
      for (const id of ids) {
        const run = ran(s).findLast((r) => r.scope.includes(id)) || ran(s).at(-1); if (v === 'MET' && !run?.ok) die(run ? `MET rests on a run that passed, and run ${run.n} failed: repair it and run it again` : `MET rests on a real run of the product: ${CMD} run ${id} -- "<command>"`);
        s.seen[id] = { v, how: evidence, run: run?.n ?? null, fp: run?.fp ?? fpOf([]), files: run?.files ?? [], t: now() };
      }
      if (v === 'NOT_MET' && s.state !== 'DEFINE') failed(s, `${ids.join(', ')} not met: ${evidence.slice(0, 200)}`);
      save(s, { ev: 'judge', ids, v, evidence }); const stale = ids.filter((id) => !holds(s.seen[id]));
      console.log(`${ids.join(', ')} ${v}.${stale.length ? ` Files changed after the run ${stale.join(', ')} rest on: judge whether that matters.` : ''} Next: ${nextAction(s)}`);
    },
    ratchet() {
      const s = load(), decision = a.join(' ').trim(), sh0 = s.shot; if (!sh0) die(`no shot is open: ${nextAction(s)}`); needStepNow(s, 'the ratchet');
      const l = lost(s); if (l.length) die(`${l.join(', ')} stopped holding. Repair it and see it work again, or ${CMD} revert "<why>"`);
      if (!decision) die(`say what you decided about proof: ratchet "<what this change could break, and what you ran, reused or left out about it>".\n${changeFacts(s).join('\n')}\n${PROOF}`);
      const open = openIds(s), met = open.filter((id) => s.seen[id]?.v === 'MET'), rest = open.filter((id) => !met.includes(id)), paths = productChanged(), moj = mojibake(s); if (!met.length && !paths.length) die(`nothing changed and nothing new was seen working: ${nextAction(s)}`);
      const t = touched(s); if (paths.length) stage(paths, `Shot ${sh0.n}: ${met.length ? met.join(', ') : 'no new criterion'}${rest.length ? ` (open: ${rest.join(', ')})` : ''}\n\n${decision}`);
      s.best = head(); resetFp(); s.est.push(...met); for (const id of s.est) if (s.seen[id]) s.good[id] = s.seen[id]; for (const id of rest) s.failCount[id] = (s.failCount[id] || 0) + 1; for (const id of met) delete s.failCount[id];
      s.noNew = met.length || !open.length ? 0 : (s.noNew || 0) + 1; const outcome = !rest.length ? 'PASS' : met.length ? 'ADVANCED' : 'STALLED'; s.shots.push({ n: sh0.n, ids: sh0.ids, met, rest, outcome, decision, sha: s.best, t: now() }); s.shot = null;
      save(s, { ev: 'ratchet', n: sh0.n, outcome, newIds: met, rest, decision, touched: t, sha: s.best }); warnDrift();
      console.log(`RATCHET ${outcome}: saved at ${s.best.slice(0, 7)} (BEST)${met.length ? `; established ${met.join(', ')}` : ''}${rest.length ? `; still open ${rest.join(', ')}` : ''}. ${counts(s)}.${moj.length ? `\nThese lines look mis-encoded (UTF-8 written back as Windows-1252); correct them unless they are meant: ${moj.slice(0, 5).join(' | ')}` : ''}\nNext: ${nextAction(s)}`);
    },
    revert() {
      const s = load(), sh0 = s.shot, close = flag('--close'), why = text('why'); if (!sh0) die('no shot is open');
      if (head() !== s.best) die(`HEAD ${head().slice(0, 7)} is not BEST ${s.best.slice(0, 7)}: a commit was made outside the engine. Resolve it first (the engine never resets history)`);
      const undone = git(['-c', 'user.name=bridgecode', '-c', 'user.email=bridgecode@localhost', 'stash', 'create']).out.trim(); if (productChanged().length && !undone && git(['diff', '--name-only', s.best]).out.trim()) die('Git could not keep a copy of what this would undo, so nothing was undone'); if (undone) git(['update-ref', `refs/bridgecode/${s.slug}/undone-${sh0.n}-${undone.slice(0, 7)}`, undone]); // nothing is lost: what a revert undoes stays reachable
      const back = git(['diff', '--name-only', '-z', s.best]).out.split('\0').filter((p) => p && !isMethod(p)), at = new Set(git(['ls-tree', '-r', '--name-only', '-z', s.best]).out.split('\0')), had = back.filter((p) => at.has(p));
      if (had.length) { const c = git(['--literal-pathspecs', 'checkout', s.best, '--pathspec-from-file=-', '--pathspec-file-nul'], null, had.join('\0') + '\0'); if (c.code) die(`nothing was undone: Git refused to restore BEST.\n${c.err.trim()}`); }
      for (const p of back.filter((x) => !at.has(x))) { git(['rm', '-q', '--cached', '--', p]); fs.rmSync(path.resolve(ROOT, p), { force: true }); }
      const regression = lost(s).length > 0; resetFp(); s.seen = { ...s.good }; if (regression) s.regressions = (s.regressions || 0) + 1; s.noNew = (s.noNew || 0) + 1; for (const id of sh0.ids) s.failCount[id] = (s.failCount[id] || 0) + 1;
      const outcome = regression ? 'REGRESSION' : 'STALLED'; s.shots.push({ n: sh0.n, ids: sh0.ids, met: [], rest: sh0.ids, outcome, why, t: now() }); if (close) s.shot = null; failed(s, `shot ${sh0.n} was undone: ${why}`);
      const left = productChanged(); save(s, { ev: 'revert', n: sh0.n, outcome, why, close }); console.log(`REVERT ${outcome}: ${back.length} product file(s) are back to BEST ${s.best.slice(0, 7)}.${undone ? ` What was undone is kept at ${undone.slice(0, 7)} (git show ${undone.slice(0, 7)}).` : ''}${left.length ? ` New files left in place: ${some(left)}.` : ''} Next: ${nextAction(s)}`);
    },
    consolidate() {
      const s = load(), whole = opt('--whole') || '', review = opt('--review') || '', t = a.join(' ').trim(); if (s.state !== 'CONSOLIDATE') die(`consolidate belongs to CONSOLIDATE: ${nextAction(s)}`); needStepNow(s, 'the consolidation');
      const w = /^\s*(everything|part|nothing)\b[\s:.,—-]*(\S.*)/is.exec(whole), r = /^\s*(yes|no)\b[\s:.,—-]*(\S.*)/is.exec(review);
      if (!t || !w || !r) die(`consolidate "<what became leaner or went away, and why what stays is needed>" --whole "<${RUN_WORDS.join('|')}>: <why>" --review "<yes|no>: <why>"\n${consolidateFacts(s).join('\n')}`);
      if (s.shot || productChanged().length) die(`save the leaner version first: ${s.shot ? `${CMD} ratchet "<decision>"` : `${CMD} shot "<what for>", then ratchet`}`);
      s.consolidate = { t: now(), text: t, whole: w[1].toLowerCase(), wholeWhy: w[2].trim(), review: r[1].toLowerCase(), reviewWhy: r[2].trim(), best: s.best }; save(s, { ev: 'consolidate', ...s.consolidate }); console.log(`recorded. Next: ${nextAction(s)}`);
    },
    condense() {
      const s = load(), t = text('what this task leaves for the next one: rules, reports, backlog, memory; or that it leaves nothing, and why'); if (s.state !== 'CONDENSE') die(`condense belongs to CONDENSE: ${nextAction(s)}`);
      const n = closeNeeds(s), r = rubric(); if (n.length) die(n.join('; ')); if (r.errors.length) die('correct agentic/rubric.md: ' + r.errors.join('; '));
      const m = writeMetrics(ROOT), mem = memoryFiles(); if (mem.length && stage(mem, `Memory: ${s.slug}\n\n${t}`)) s.best = head();
      enter(s, 'ACCEPT'); const q = openAccept(s) || addQuestion(s, 'accept', 'Accept this, and merge it?'); save(s, { ev: 'advance', to: 'ACCEPT', text: t });
      console.log(`${m.crossed.length ? m.crossed.join('\n') + '\n' : ''}ACCEPT\n\n${handover(s)}\n\n${card('accept')}\n\nquestion ${q.n} (accept): ${q.text}`);
    },
    finding() {
      const s = load(), f = s.findings[+a.shift() - 1], as = a.shift(), why = a.join(' ').trim(); if (!f || !['fix', 'backlog', 'drop'].includes(as) || !why) die('finding <n> fix|backlog|drop "<why: fix what damages the goal; backlog what is worth doing later; drop what the request never asked>"');
      if (f.as) die(`finding ${f.n} is settled: ${f.as} (${f.why})`); f.as = as; f.why = why;
      if (as === 'fix') { s.est = s.est.filter((id) => id !== f.id); delete s.good[f.id]; s.seen[f.id] = { v: 'NOT_MET', how: f.case, run: null, fp: fpOf([]), files: [], t: now() }; s.failCount[f.id] = (s.failCount[f.id] || 0) + 1; if (s.shot && !s.shot.ids.includes(f.id)) s.shot.ids.push(f.id); failed(s, `finding ${f.n} on ${f.id}: ${f.case.slice(0, 200)}`); }
      save(s, { ev: 'finding', n: f.n, id: f.id, as, why }); console.log(`finding ${f.n} (${f.id}): ${as}. Next: ${nextAction(s)}`);
    },
    call() {
      const s = load(), role = a.shift(), wt = flag('--worktree'), narrow = opt('--narrow'); let key = opt('--key'), ids = list(opt('--ids'));
      if (!ROLES_ALL.includes(role)) die('call <' + ROLES_ALL.join('|') + '> [--ids <IDs>] [--worktree] [--key <seat>] [--narrow "<the one question left, and the new evidence>"]');
      if (['ACCEPT', ...CLOSED].includes(s.state)) die(`no calls in ${s.state}`);
      const reads = role === 'reviewer' || role === 'planner', rows = roleRows(role), t = new Set(touched(s)), all = required().map((c) => c.id), open = openIds(s);
      if (ids.length) ids = scopeOf(ids); else ids = role === 'reviewer' && s.consolidateT ? all.filter((id) => !s.inherited.includes(id) || t.has(id)) : open.length ? open : all;
      if (!ids.length && role !== 'planner') die('--ids <IDs>');
      // Two rows of a role are two seats: each call takes the free one, and a retry with its key keeps its own.
      const live = Object.entries(s.calls).filter(([, c]) => c.role === role && !c.replacedBy && (!s.consolidateT || c.t > s.consolidateT)), mine = live.find(([, c]) => key && c.key === key && !c.judged), used = live.filter(([, c]) => !c.judged && !c.attempts).map(([, c]) => c.seat);
      const seat = rows.length === 2 && reads ? mine?.[1].seat || ['A', 'B'].find((x) => !used.includes(x)) || 'A' : null, row = seat ? rows[seat === 'A' ? 0 : 1] : roleRow(s, role);
      const id = crypto.randomBytes(4).toString('hex'), dir = path.join(files(s.slug).tmp, 'runs', id); fs.mkdirSync(dir, { recursive: true });
      let worktree = null;
      if (wt) { worktree = path.join(files(s.slug).tmp, 'wt', id); const r = git(['worktree', 'add', '-q', '-b', `bc/${s.slug}-${id}`, worktree, s.best]); if (r.code) die((r.out + r.err).trim()); }
      const crit = required().filter((c) => ids.includes(c.id)), rules = localRules(), settled = s.findings.filter((f) => f.as), skipped = [...s.shots.filter((x) => x.decision).map((x) => `- shot ${x.n}: ${x.decision}`), ...(s.consolidate ? [`- the whole: run ${s.consolidate.whole}, because ${s.consolidate.wholeWhy}`] : [])], outside = METHOD_PATHS.map((m) => ':(exclude)' + m.replace(/\/$/, ''));
      const parts = [card(ROLE_CARD[role]), '', shellHint(), ...specPart(role), '', '## Criteria in scope (quoted)', ...crit.map((c) => c.raw)];
      if (role === 'reviewer') parts.push('', '## The change to read', `git diff ${s.base.slice(0, 7)} ${s.best.slice(0, 7)} -- . ${outside.map((x) => `'${x}'`).join(' ')}`, git(['diff', '--stat', s.base, s.best, '--', '.', ...outside]).out.trimEnd() || '(nothing is saved yet: read the working files)');
      if (ran(s).length) parts.push('', '## What already ran, with its cost (read these results; repeat none)', ...runLines(s), ...Object.entries(s.seen).filter(([k]) => ids.includes(k)).map(([k, x]) => { const r = x.run && s.runs[x.run - 1]; return `- ${k} ${x.v}: ${x.how}${r ? ` (output: ${r.log}${r.artifacts ? '; artifacts: ' + r.artifacts : ''})` : ''}`; }));
      if (role === 'reviewer' && skipped.length) parts.push('', '## What the builder decided to run, reuse or leave out', ...skipped);
      if (settled.length) parts.push('', '## Findings already settled (raise one again only with new evidence)', ...settled.map((f) => `- ${f.id}: ${f.case.slice(0, 200)} → ${f.as}: ${f.why.slice(0, 160)}`));
      if (narrow) parts.push('', '## The one question left', narrow);
      if (rules.length) parts.push('', '## Local rules', ...rules);
      if (s.block?.text && !reads) parts.push('', '## The one-block of this action', s.block.text);
      parts.push('', '## The step back (write it first in your final reply: only that reply is saved)', STEP_FORMAT, '```', TEMPLATE, '```', PRACTICES);
      const cc = coreCards(); if (cc) parts.push('', '## Core cards (the principles your step back applies)', cc);
      if (role === 'reviewer') parts.push('', '## Part 2: the verdict JSON (the reply contract)', verdictContract(ids));
      parts.push('', '## Where', worktree ? `Your worktree: ${worktree} (branch bc/${s.slug}-${id}, from BEST ${s.best.slice(0, 7)}).` : `The repository root ${ROOT} at BEST ${s.best.slice(0, 7)}. ${reads ? 'Read-only: change no tracked file.' : 'Work in place; the root saves.'}`, '', '## Assignment');
      fs.writeFileSync(path.join(dir, 'packet.md'), parts.join('\n') + '\n');
      if (mine) { mine[1].replacedBy = id; console.log(`[bridgecode] call ${mine[0]} is replaced by ${id}`); }
      s.calls[id] = { role, ids, key: key || seat, seat, t: now(), worktree, best: s.best, fp: fpOf([]), requested: row };
      save(s, { ev: 'call', id, role, ids, worktree: !!worktree });
      const spawn = /codex/i.test(row.spawn || '') ? `cd ${worktree || ROOT} && codex exec -m ${row.model} -c model_reasoning_effort=${row.effort} -s ${role === 'reviewer' || role === 'planner' ? 'read-only' : 'workspace-write'} --json -o "${path.join(dir, 'out.md')}" "Read ${path.join(dir, 'packet.md')} and follow it." < /dev/null > "${path.join(dir, 'events.jsonl')}"` : /spawn_agent/.test(row.spawn || '') ? `spawn_agent: model ${row.model}, reasoning_effort ${row.effort}, fork_turns "none", message "Read ${path.join(dir, 'packet.md')} and follow it."; save its final reply verbatim as ${path.join(dir, 'out.md')}` : `Agent tool: model ${row.model}, effort ${row.effort}, prompt "Read ${path.join(dir, 'packet.md')} and follow it."; save its final reply verbatim as ${path.join(dir, 'out.md')}`;
      const resume = /codex/i.test(row.spawn || '') ? `\nresume (to answer its question; codex keeps neither model nor sandbox unless given again): cd ${worktree || ROOT} && codex exec resume <thread_id from events.jsonl> -m ${row.model} -c model_reasoning_effort=${row.effort} -c sandbox_mode="${role === 'reviewer' || role === 'planner' ? 'read-only' : 'workspace-write'}" --json -o "${path.join(dir, 'out.md')}" - < <your message file> >> "${path.join(dir, 'events.jsonl')}"` : '';
      console.log(`call ${id} (${role}${seat ? ', seat ' + seat : ''}) at ${s.best.slice(0, 7)} over ${ids.join(', ') || 'the whole'}\npacket: ${path.join(dir, 'packet.md')} (append the assignment)\nspawn: ${spawn}${resume}\nThen ${CMD} check --call ${id}${role === 'reviewer' ? ` and ${CMD} judge --call ${id}` : ''}.${seat ? ' Two seats: give both the same assignment, and launch both before reading either reply.' : ''}`);
    },
    check() {
      const s = load(), id = opt('--call'), c = s.calls[id]; if (!c) die('check --call <id>');
      const file = path.join(files(s.slug).tmp, 'runs', id, 'out.md'), out = readText(file); if (!out?.trim()) die(`no reply saved at ${rel(file)}`);
      const digest = sha256(out), sb = stepbackProblems(out), p = c.role === 'reviewer' ? parseVerdicts(out, c.ids) : null, warn = citesMissing(out, c.worktree); (c.attempts ??= []).push({ t: now(), digest });
      save(s, { ev: 'call-check', id, digest }); console.log([p?.incomplete.length ? `REPLY ${id} is incomplete: ${p.incomplete.join('; ')}. Call again once with the assigned model.` : `REPLY ${id} is saved${p ? `: ${Object.keys(p.v).length} verdict(s). Next: ${CMD} judge --call ${id}` : ''}`, ...(sb.length ? [`Its step back lacks: ${sb.join('; ')}`] : []), ...(warn.length ? ['It ' + warn.join('; ')] : [])].join('\n'));
    },
    question() {
      const s = load(), kind = opt('--kind') || 'other', q = text('the question'); if (!QUESTION_KINDS.includes(kind)) die('question [--kind accept|stop|replan|other] "<the question>"');
      const open = kind === 'accept' && openAccept(s);
      if (open) return console.log(`question ${open.n} (accept) is already open: ${open.text}`);
      const { n } = addQuestion(s, kind, q);
      save(s, { ev: 'question', n, kind, text: q }); console.log(`question ${n} (${kind}) recorded. Ask it now, in the user's terms, and tell them to answer yes, no, "yes, but…" or "no, but…". Then ${CMD} answer --q ${n} yes|no|yes-but|no-but --quote "<their words>".`);
    },
    answer() {
      const s = load(), n = +opt('--q'), quote = opt('--quote'), v = a[0], q = s.questions.find((x) => x.n === n && !x.answer); if (!q || !DECISIONS.includes(v) || !quote) die('answer --q <n> yes|no|yes-but|no-but --quote "<the user\'s words, verbatim>"');
      const norm = (x) => x.toLowerCase().replace(/\s+/g, ' ').trim(), hit = logLines(s.slug).filter((l) => l.ev === 'prompt' && l.t > q.t && !HARNESS_PROMPT.test(l.text || '')).find((p) => (norm(p.text || '') === norm(quote) || ((p.text || '').length > 400 && quote.length > 40 && norm(p.text).includes(norm(quote)))));
      if (!hit) die(`no prompt of the user after question ${n} is that reply; quote the whole reply (a long one: the full sentence that decides)`);
      q.answer = v; q.quote = quote; q.at = hit.t; save(s, { ev: 'answer', n, v, quote }); console.log(`question ${n}: ${v}${v.endsWith('-but') ? ': revise the decision by their words and ask it again as a new question' : ''}`);
    },
    report() { const s = load(), more = flag('--friction'); console.log(handover(s) + (more ? '\n\n' + friction(s).join('\n') : '')); },
    recall() { // the record of every task, in the words written then: a rule in memory names its task, and this opens it
      const only = opt('--task'), re = new RegExp(a.join(' ') || '.', 'i'), slugs = only ? [only] : fs.existsSync(TASKS) ? fs.readdirSync(TASKS) : [], hits = [];
      for (const d of slugs) for (const l of logLines(d)) { const t = ['refused', 'error'].includes(l.ev) ? `${l.ev.toUpperCase()}: ${l.cmd}: ${l.msg}` : l.text || l.decision || l.evidence || l.why || l.quote || l.symptom || ''; if (t && re.test(t)) hits.push({ at: l.t || '', line: `${l.t} ${d} ${l.ev}: ${t.slice(0, 2000)}` }); }
      hits.sort((x, y) => (x.at < y.at ? -1 : 1)); if (hits.length > 40) console.log(`${hits.length} matches; the latest 40 follow. A narrower expression, or --task <slug>, shows the others.`);
      console.log(hits.slice(-40).map((h) => h.line).join('\n') || 'no record matches');
    },
    note() { const s = load(), t = text('the note'); s.notes.push(t); save(s, { ev: 'note', text: t }); console.log('kept for CONDENSE'); },
    metrics() { const m = writeMetrics(ROOT); console.log(flag('--json') ? JSON.stringify(m, null, 2) : formatMetrics(m)); },
    issue,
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
  function moved(s) { // what the goals promised at the first draft, against what they promise now
    if (!s.first) return [];
    const now = Object.fromEntries(required().map((c) => [c.id, `${c.cls}: ${c.property}`])), out = [];
    for (const [id, was] of Object.entries(s.first)) if (!now[id]) out.push(`- removed ${id}, ${was}`); else if (now[id] !== was) out.push(`- changed ${id}, ${was} → ${now[id]}`);
    for (const id of Object.keys(now)) if (!s.first[id]) out.push(`- added ${id}, ${now[id]}`);
    return out.length ? ['What was promised changed since the first draft; tell the user:', ...out] : [];
  }
  function handover(s) { // the facts of what is being handed over; the agent tells the user in their own terms
    const c = required(), goals = [...new Set(c.map((x) => x.goal))], k = (g, cls) => { const l = c.filter((x) => x.goal === g && x.cls === cls); return `${l.filter((x) => s.est.includes(x.id)).length}/${l.length}`; }, last = s.shots.at(-1), later = s.findings.filter((x) => x.as && x.as !== 'fix');
    const read = Object.values(s.calls).filter((x) => x.role === 'reviewer' && x.judged).at(-1), after = read && read.best !== s.best ? git(['diff', '--name-only', read.best, s.best]).out.split('\n').filter((p) => p && !isMethod(p)) : [];
    return [statusLine(s), `Last shot: ${last ? `${last.n} ${last.outcome}` : 'none yet'}`, '| Goal | CORE | NON-CORE | Open |', '| --- | --- | --- | --- |', ...goals.map((g) => `| ${g} | ${k(g, 'CORE')} | ${k(g, 'NON-CORE')} | ${c.filter((x) => x.goal === g && !s.est.includes(x.id)).map((x) => x.id).join(', ') || '-'} |`),
      ...(s.consolidate ? [`Run on the whole: ${s.consolidate.whole} (${s.consolidate.wholeWhy}). Fresh reader: ${s.consolidate.review} (${s.consolidate.reviewWhy}).`] : []), ...moved(s), ...(after.length ? [`Changed after the reader finished: ${some(after)}`] : []), ...(later.length ? ['Found and not fixed:', ...later.map((x) => `- ${x.as}: ${x.id} ${x.case} (${x.why})`)] : [])].join('\n');
  }
  function tidy(s) { // what the engine itself left: run outputs, packets and replies, and the worktrees that hold nothing unsaved
    fs.rmSync(path.join(files(s.slug).tmp, 'out'), { recursive: true, force: true }); for (const c of Object.values(s.calls)) if (c.worktree && fs.existsSync(c.worktree)) git(['worktree', 'remove', c.worktree]);
    const dir = files(s.slug).tmp; for (const n of ['runs', 'stepback.md']) fs.rmSync(path.join(dir, n), { recursive: true, force: true });
    for (const d of [path.join(dir, 'wt'), dir]) if (fs.existsSync(d) && !fs.readdirSync(d).length) fs.rmdirSync(d);
    if (fs.existsSync(dir)) console.log(`temporary/${s.slug}/ still holds ${some(fs.readdirSync(dir))}: remove what you made and nobody needs.`);
  }
  function judgeCall() { // a reader's reply: its shape and its identity are checked; what it found is settled by the root, one by one
    const s = load(), id = opt('--call'), c = s.calls[id]; if (!c || c.role !== 'reviewer') die('judge --call <reviewer call id>');
    if (c.replacedBy) die(`${id} was replaced by call ${c.replacedBy}: judge that one`); if (c.judged) die('already judged: ' + id);
    const out = readText(path.join(files(s.slug).tmp, 'runs', id, 'out.md')) || '', p = parseVerdicts(out, c.ids); if (p.incomplete.length) die(`the reply is incomplete: ${p.incomplete.join('; ')}: call again once with the assigned model`);
    if (c.attempts?.length && c.attempts.at(-1).digest !== sha256(out)) die(`the reply changed after its check: ${CMD} check --call ${id} again`);
    const who = identity(s, id); c.identity = who; c.judged = now(); let disputed = [];
    if (c.requested.model !== 'root' && who.model && normModel(who.model) !== normModel(c.requested.model)) die(`${id} ran ${who.model} (${who.how}); roles assign ${c.requested.model}: call again with the assigned model`);
    c.verdicts = p.v; const by = (v) => Object.keys(p.v).filter((k) => p.v[k] === v), met = by('MET'), notMet = by('NOT_MET'), unsure = by('UNVERIFIED'), added = [];
    for (const k of notMet) { const f = { n: s.findings.length + 1, call: id, id: k, case: p.fields[k].case, clause: p.fields[k].clause, as: null, why: null }; s.findings.push(f); added.push(f); }
    for (const k of met) if (!s.est.includes(k) && s.seen[k]?.v !== 'NOT_MET') s.seen[k] = { v: 'MET', how: `reader ${id}: ${p.fields[k].evidence}`, run: null, fp: c.fp, files: [], t: now() };
    const peer = Object.entries(s.calls).find(([o, x]) => o !== id && x.role === 'reviewer' && x.verdicts && x.best === c.best); if (peer) disputed = c.ids.filter((k) => peer[1].verdicts[k] && peer[1].verdicts[k] !== p.v[k]);
    save(s, { ev: 'judge', call: id, met, notMet, unsure, identity: who });
    console.log([`reader ${id} (${who.model || 'model not verified: ' + who.how}): MET ${met.join(', ') || 'none'}; NOT_MET ${notMet.join(', ') || 'none'}; not shown ${unsure.join(', ') || 'none'}.`, ...added.map((f) => `FINDING ${f.n} · ${f.id}: ${f.case}\n  the words it breaks: ${f.clause}`), ...unsure.map((k) => `NOT SHOWN · ${k}: ${p.fields[k].case}`), ...(p.advice.length ? ['ADVICE (no obligation):', ...p.advice.map((x) => '- ' + x)] : []), ...(disputed.length ? [`The two readers differ on ${disputed.join(', ')}: a small run settles a fact; ask again only for what stays a matter of reading (call reviewer --narrow).`] : []), ...(fpOf([]) !== c.fp ? ['The product changed while it read: weigh each finding against the files as they are now.'] : []), `Next: ${nextAction(s)}`].join('\n'));
  }
  if (cmd && !cmd.startsWith('-') && !Object.hasOwn(COMMANDS, cmd)) die(`unknown command ${cmd}: ${CMD} help`);
  if (!cmd || cmd.startsWith('-') || a[0] === '--help' || a[0] === '-h') return COMMANDS.help();
  try { COMMANDS[cmd](); }
  catch (err) { logFailure('error', err.message ?? err); throw err; }
}


const self = fileURLToPath(import.meta.url), invoked = process.argv[1] ? path.resolve(process.argv[1]) : '';
const same = (x, y) => { try { const r = (p) => fs.realpathSync.native(p); return process.platform === 'win32' ? r(x).toLowerCase() === r(y).toLowerCase() : r(x) === r(y); } catch { return false; } };
if (invoked && same(invoked, self)) main(process.argv.slice(2));
