import path from 'node:path';
import { readOptional } from './manifest.mjs';
export async function oldInstructions(root, instruction) {
  const found = new Map(), scripts = new Set();
  const pattern = /\b(?:bc|engine(?:\.mjs)?)\s+(?:status|card|kit|ratchet|judge|words|find|goal\s+run)\b|STEP[ -]BACK|Routed\.|bridgecode\/workflow\.md/gi;
  const scan = (file, text) => { const hits = [...text.matchAll(pattern)].map(m => m[0]); if (hits.length) found.set(file, [...new Set(hits)]); };
  for (const file of ['.claude/settings.json', '.claude/settings.local.json', '.codex/hooks.json']) {
    const bytes = await readOptional(root, file); if (!bytes) continue;
    let config; try { config = JSON.parse(bytes.toString('utf8')); } catch { continue; }
    for (const entries of Object.values(config.hooks ?? {})) for (const entry of Array.isArray(entries) ? entries : []) for (const hook of entry.hooks ?? []) {
      const command = hook.command; if (typeof command !== 'string' || command.includes('bridgecode-turn.mjs')) continue;
      scan(file, command);
      for (const token of command.match(/(?:"[^"]+"|'[^']+'|[^\s;&|]+)/g) ?? []) {
        const name = token.replace(/^["']|["']$/g, ''), absolute = path.resolve(root, name), rel = path.relative(root, absolute);
        if (rel && !rel.startsWith('..') && !path.isAbsolute(rel) && !/^(?:\.bridgecode|bridgecode)(?:[\\/]|$)/.test(rel)) scripts.add(rel);
      }
    }
  }
  for (const file of scripts) { try { const bytes = await readOptional(root, file); if (bytes) scan(file.replaceAll('\\', '/'), bytes.toString('utf8')); } catch {} }
  for (const file of ['CLAUDE.local.md', instruction]) {
    const bytes = await readOptional(root, file); if (!bytes) continue;
    let text = bytes.toString('utf8');
    if (file === instruction) text = text.replace(/<!-- bridgecode:managed:start[^>]*-->[\s\S]*?<!-- bridgecode:managed:end -->/g, '');
    scan(file, text);
  }
  return found.size ? 'Earlier instructions outside Bridgecode were left as they are and may contradict the new instructions: ' + [...found].map(([file, words]) => file + ' (' + words.join(', ') + ')').join('; ') + '.' : '';
}
