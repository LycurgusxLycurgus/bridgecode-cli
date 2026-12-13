#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const index = args.indexOf('--readme');
const file = index < 0 ? new URL('../README.md', import.meta.url) : args[index + 1];
const readme = fs.readFileSync(file, 'utf8');
const start = '<!-- flow:start -->';
const end = '<!-- flow:end -->';
const a = readme.indexOf(start);
const b = readme.indexOf(end);
if (a < 0 || b < a || a !== readme.lastIndexOf(start) || b !== readme.lastIndexOf(end)) {
  throw new Error('Expected one README flow block');
}
const flow = execFileSync(process.execPath, ['engine/engine.mjs', 'flow'], {
  cwd: root, encoding: 'utf8'
}).trimEnd();
if (!flow) throw new Error('Engine returned an empty flow');
const newline = readme.includes('\r\n') ? '\r\n' : '\n';
const block = [start, '```text', flow, '```', ''].join('\n').replace(/\r?\n/g, newline);
const next = readme.slice(0, a) + block + readme.slice(b);
if (args.includes('--check')) {
  if (next !== readme) throw new Error('Run node tools/flow-diagram.mjs to refresh README.md');
} else if (next !== readme) {
  fs.writeFileSync(file, next);
}
