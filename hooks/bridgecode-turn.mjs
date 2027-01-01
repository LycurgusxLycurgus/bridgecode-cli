#!/usr/bin/env node
// Installed at <project>/.codex/hooks/ (codex) or <project>/.claude/hooks/ (claude, fusion).
// Every message: keeps it through the engine and reminds how to work. A session's start and after compaction: what the owner asked before.
// After compaction under codex it also restores the policy; Claude Code reads CLAUDE.md again itself.
import { readFile, realpath, lstat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const hash = s => createHash('sha256').update(s).digest('hex');
const ENGINE = '.bridgecode/engine/engine.mjs';
function engine(root, command, input = '', session) {
  const r = spawnSync(process.execPath, [path.join(root, ENGINE), command], { cwd: root, input, encoding: 'utf8', timeout: 8000, env: { ...process.env, BRIDGECODE_SESSION: typeof session === 'string' ? session : '' } });
  if (r.status !== 0) throw new Error((r.stderr || r.error?.message || 'the engine did not answer').trim().split('\n')[0]);
  return r.stdout.trim();
}
async function main() {
  const chunks=[]; let size=0;
  for await (const chunk of process.stdin) { size+=chunk.length; if(size>8*1024*1024)throw new Error('oversized input'); chunks.push(chunk); }
  const event=JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}');
  const name=event.hook_event_name;
  if(name!=='UserPromptSubmit' && !(name==='SessionStart'&&['startup','clear','compact'].includes(event.source)))return;
  const root=await realpath(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'));
  const cwd=await realpath(event.cwd||process.cwd());
  const rel=path.relative(root,cwd);
  if(rel.startsWith('..')||path.isAbsolute(rel))throw new Error('event belongs to another project');
  for(const p of ['.bridgecode','.bridgecode/installation.json'])if((await lstat(path.join(root,p))).isSymbolicLink())throw new Error('linked instruction/state path');
  const state=JSON.parse(await readFile(path.join(root,'.bridgecode/installation.json'),'utf8'));
  const file=state.agents?.path;
  if(!['AGENTS.md','CLAUDE.md'].includes(file)||(await lstat(path.join(root,file))).isSymbolicLink())throw new Error('unexpected instruction file');
  // The owner's words are kept before anything else can fail.
  const due=name==='UserPromptSubmit'?engine(root,'turn',typeof event.prompt==='string'?event.prompt:'',event.session_id):'';
  if(due==='automatic')return; // a program wrote it, not the owner
  const text=await readFile(path.join(root,file),'utf8');
  const starts=[...text.matchAll(/<!-- bridgecode:managed:start version="([^"]+)" schema="2" -->/g)];
  const end='<!-- bridgecode:managed:end -->';
  if(starts.length!==1||text.split(end).length!==2)throw new Error('ambiguous core');
  const block=text.slice(starts[0].index,text.indexOf(end)+end.length);
  if(hash(block)!==state.agents?.managedHash||starts[0][1]!==state.version)throw new Error('core integrity mismatch');
  const before=name==='SessionStart'?engine(root,'begin'):'';
  const always=/^\*\*Always\.\*\* (.+)$/m.exec(block)?.[1]??'';
  const context=name==='UserPromptSubmit'
    // What it writes first comes last here: the nearest words are the ones a fast model follows.
    ?[`Bridgecode ${state.version}. ${always} When the direction is open (explore: ${state.explore==='together'?'together':'auto'}), when cleaning up or when it will not end in this conversation, follow that paragraph of ${file}.`,due,
      'Start this reply with text, before your first tool: BRIDGECODE · {Assess, Correct, Build or Explore} — {what you understood and what you will do}. When you will change something, your step back goes under it, in three short lines: Direction: {what the result depends on most, and the simplest way to reach all of it}; Continuity: {what they asked before that still holds, and what this replaces}; Correction: {the real use that will show whether it works}. Only a reply with nothing to do goes without it.']
    :[before,event.source==='compact'&&state.edition==='codex'?block:''];
  const out=context.filter(Boolean).join('\n\n');
  if(out)process.stdout.write(JSON.stringify({hookSpecificOutput:{hookEventName:name,additionalContext:out}}));
}
main().catch(error=>{process.stdout.write(JSON.stringify({systemMessage:`Bridgecode's reminder is unavailable: ${error.message}. Follow the instruction file; what came before: node ${ENGINE} where`}));});
