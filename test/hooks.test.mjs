import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { installBridgecode } from "../src/install.mjs";
import { EDITIONS } from "../src/manifest.mjs";
import { fixture, PACKAGE_ROOT } from "./helpers.mjs";

const crossed=["test volume 95% of production LOC (> 90%): keep the checks that protect the goal","agentic/architecture.md ~31000 tokens (> 30k): distill it toward 9k at CONDENSE"];
const alerts=["agentic/spec.md ~20000 tokens (alert band 18k-30k): one line per entry, remove before adding"];
const git=(root,...args)=>{const r=spawnSync("git",["-c","user.name=t","-c","user.email=t@localhost",...args],{cwd:root,encoding:"utf8"});assert.equal(r.status,0,r.stderr);return r.stdout;};
for(const [edition,extensions] of [["codex",[]],["codex",["cloop:high","cheapgpt:cheap-100"]],["claude",["cheapgpt:cheap","cloop:town"]],["fusion",["cloop:high","cheapgpt:cheap"]]])
test(`${edition} hook with ${extensions.length?extensions.join("+"):"no extension"}: reminder, the active task's status line, the prompt recorded, compact recovery and fallback`,async t=>{
 const root=await fixture(t);await installBridgecode({project:root,packageRoot:PACKAGE_ROOT,edition,extensions});
 const script=path.join(root,EDITIONS[edition].hookPath);
 const run=e=>{const r=spawnSync(process.execPath,[script],{input:JSON.stringify({cwd:root,...e}),encoding:"utf8",cwd:root});assert.equal(r.status,0);return r.stdout?JSON.parse(r.stdout):null;};
 const plain=run({hook_event_name:"UserPromptSubmit",prompt:"hello"}).hookSpecificOutput.additionalContext;
 assert.ok(!plain.includes("Active task:"),"no task, no status line");
 await mkdir(path.join(root,".bridgecode"),{recursive:true});await writeFile(path.join(root,".bridgecode/metrics.json"),JSON.stringify({crossed,alerts}));
 // An active task: the hook prints its status line and records the user's words in its log.
 await writeFile(path.join(root,"app.txt"),"v1\n");git(root,"init","-q");git(root,"add","app.txt");git(root,"commit","-q","-m","base");
 const init=spawnSync(process.execPath,[".bridgecode/engine/engine.mjs","init","KNOWN_SOLUTION","demo","a demo task"],{cwd:root,encoding:"utf8"});assert.equal(init.status,0,init.stdout+init.stderr);
 const heart=run({hook_event_name:"UserPromptSubmit",prompt:"yes, keep the CSV format",permission_mode:"acceptEdits"}).hookSpecificOutput;
 assert.equal(heart.hookEventName,"UserPromptSubmit");
 assert.ok(heart.additionalContext.length<=2000,`${heart.additionalContext.length} characters`);
 for(const anchor of ["BRIDGECODE: <ASSESS|DIRECT|KNOWN_SOLUTION|UNKNOWN_SOLUTION>","node .bridgecode/engine/engine.mjs","never edit agentic/tasks/ by hand","step back"])assert.ok(heart.additionalContext.includes(anchor),anchor);
 const {version}=JSON.parse(await readFile(path.join(PACKAGE_ROOT,"package.json"),"utf8"));
 assert.equal(heart.additionalContext.match(/Active task: .*BRIDGECODE demo \(([^)]+)\): KNOWN_SOLUTION · DEFINE/)?.[1],version);
 const log=(await readFile(path.join(root,"agentic/tasks/demo/log.jsonl"),"utf8")).trim().split("\n").map(l=>JSON.parse(l));
 assert.ok(log.some(l=>l.ev==="prompt"&&l.text==="yes, keep the CSV format"&&l.digest),"the prompt is in the task's log");
 const state=JSON.parse(await readFile(path.join(root,".bridgecode/installation.json"),"utf8"));
 for(const e of state.extensions)assert.ok(heart.additionalContext.includes(e.turnLine),e.id);
 if(extensions.length){
   await writeFile(path.join(root,".bridgecode/roles.override.json"),JSON.stringify({reviewer:{model:"trial-override",effort:"medium"}}));
   const context=run({hook_event_name:"UserPromptSubmit",prompt:"check assignments"}).hookSpecificOutput.additionalContext;
   assert.match(context,/roles.override.json/);
   for(const e of state.extensions)assert.ok(!context.includes(e.turnLine));
   await import("node:fs/promises").then(fs=>fs.unlink(path.join(root,".bridgecode/roles.override.json")));
 }
 // Over the bound, alert details go first and crossing details second; base, task and extension lines always stay.
 const ctx=heart.additionalContext;
 if(ctx.includes("Budgets: 2 crossed, 1 in an alert band;"))assert.ok(!ctx.includes("Budget crossed: ")&&!ctx.includes("Budget alert"),"the one-line summary alone");
 else{for(const c of crossed)assert.ok(ctx.includes("Budget crossed: "+c),c);
  if(ctx.includes("Budget alerts: 1;"))assert.ok(!ctx.includes("Budget alert: "));
  else assert.ok(ctx.includes("Budget alert: "+alerts[0]));}
 const compact=run({hook_event_name:"SessionStart",source:"compact"}).hookSpecificOutput.additionalContext;
 assert.match(compact,/Active task: [\s\S]*BRIDGECODE RECOVERY/,"the status line and the recovery after compaction");
 if(edition==="codex")assert.match(compact,/## FLOW[\s\S]*END_SIGNALS/,"Codex gets the policy back");
 else{assert.match(compact,/DEFINE: decide/,"the active task's state and card");assert.ok(!compact.includes("## FLOW"),"Claude Code re-reads CLAUDE.md itself");}
 assert.match(compact,/Map of Bridgecode/);assert.match(run({hook_event_name:"SessionStart",source:"startup"}).hookSpecificOutput.additionalContext,/^# Map of Bridgecode/,"a session starts with the map");
 assert.equal(run({hook_event_name:"Stop"}),null);
 const p=path.join(root,EDITIONS[edition].instruction);await writeFile(p,(await readFile(p,"utf8")).replace("## LAWS","## Altered"));
 assert.match(run({hook_event_name:"UserPromptSubmit"}).systemMessage,/integrity mismatch/);
});
