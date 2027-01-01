// What `bridgecode metrics` and `bridgecode doctor` compute about a project: its size, its checks, and the shape of the memory files of earlier versions.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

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
function listFiles(root) {
  const g = spawnSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 });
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
  if (ratio > THRESHOLDS.testRatio) crossed.push(`test volume ${pct}% of production LOC (> 90%): keep the checks that protect the goal and remove the rest, toward 30%`);
  else if (ratio >= THRESHOLDS.testAlert) alerts.push(`test volume ${pct}% of production LOC (alert band 60-90%): keep only the checks that protect the goal`);
  for (const f of ['architecture', 'rubric', 'spec']) {
    const n = tokens[f];
    if (n > THRESHOLDS.memoryTokens) crossed.push(`agentic/${f}.md ~${n} tokens (> 30k): distill it toward 9k`);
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
