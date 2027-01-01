import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { cpSync, existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { installBridgecode, uninstallBridgecode, formatLifecycleSummary } from "../src/install.mjs";
import { updateBridgecode } from "../src/update.mjs";
import { inspectInstallation } from "../src/doctor.mjs";
import { run } from "../src/cli.mjs";
import { ROLES_PATH } from "../src/manifest.mjs";
import { fixture, PACKAGE_ROOT, snapshot, snapshotInstall, read } from "./helpers.mjs";
const options=root=>({project:root,packageRoot:PACKAGE_ROOT});
const PERM="Bash(codex exec:*)";

test("--extension is refused with a clear message, on install and on update, changing nothing",async t=>{
 const root=await fixture(t);
 await assert.rejects(installBridgecode({...options(root),extensions:["cloop:town"]}),/Extensions are not part of this version.*without --extension/);
 assert.deepEqual(await snapshot(root),{});
 await installBridgecode(options(root));const before=await snapshot(root);
 const refused=await run(["update","--project",root,"--extension","cheapgpt:cheap"]).catch(error=>({output:error.message}));
 assert.match(refused.output,/Extensions are not part of this version/);assert.deepEqual(await snapshot(root),before);
});
test("a 4.6.7 fusion installation with cheapgpt-cheap updates: the extension, roles.json and the permission it added go, agentic/ stays",async t=>{
 const root=await fixture(t);await snapshotInstall(root,"4.6.7",{edition:"fusion",extensions:["cheapgpt-cheap"]});
 await mkdir(path.join(root,"agentic/tasks/demo"),{recursive:true});await writeFile(path.join(root,"agentic/tasks/demo/state.json"),"{}\n");
 const allow=async()=>JSON.parse(await read(root,".claude/settings.json")).permissions?.allow??[];
 assert.deepEqual(await allow(),[PERM]);assert.ok(existsSync(path.join(root,ROLES_PATH)));
 const agentic=await snapshot(path.join(root,"agentic"));
 assert.match(formatLifecycleSummary(await updateBridgecode(options(root))),/Extensions removed: cheapgpt-cheap/);
 const state=JSON.parse(await read(root,".bridgecode/installation.json"));
 assert.deepEqual([state.extensions,state.permission],[[],null]);
 assert.equal(existsSync(path.join(root,ROLES_PATH)),false);assert.deepEqual(await allow(),[]);
 assert.equal(existsSync(path.join(root,".bridgecode/engine/cards/work.md")),false,"the task cards are retired");
 assert.deepEqual(await snapshot(path.join(root,"agentic")),agentic);
 assert.equal((await inspectInstallation(options(root))).ok,true);
 assert.equal((await updateBridgecode(options(root))).changes.length,0);
});
test("a permission the owner already had survives the update and uninstall",async t=>{
 const root=await fixture(t);await snapshotInstall(root,"4.6.7",{edition:"fusion",extensions:["cheapgpt-cheap"]});
 const p=path.join(root,".bridgecode/installation.json"),m=JSON.parse(await readFile(p,"utf8"));
 m.permission={added:false};await writeFile(p,JSON.stringify(m));
 await updateBridgecode(options(root));await uninstallBridgecode(options(root));
 assert.deepEqual(JSON.parse(await read(root,".claude/settings.json")).permissions.allow,[PERM]);
});
// Standalones: fixtures are each standalone's real install output (test/fixtures/standalones/README.md).
const FIXTURES=path.join(PACKAGE_ROOT,"test/fixtures/standalones");
async function standalone(t,names){
 const root=await fixture(t);
 for(const n of names)cpSync(path.join(FIXTURES,n),root,{recursive:true});
 const put=async(p,s)=>{await mkdir(path.dirname(path.join(root,p)),{recursive:true});await writeFile(path.join(root,p),s);};
 // the user's own content around the standalones: memory, task records, a hook and permission of their own
 await put("agentic/rubric.md","# Rubric\n");await put("agentic/tasks/t1/board.md","task\n");
 for(const f of ["AGENTS.md","CLAUDE.md"])if(existsSync(path.join(root,f)))await writeFile(path.join(root,f),await readFile(path.join(root,f),"utf8")+"\n## Later\n\nadded after the install\n");
 await put("cheapgpt/board.md","cheapGPT task record\n");await put("cloop/log.jsonl","{}\n");
 if(names.includes("cloop")){const p=path.join(root,".claude/settings.json"),c=JSON.parse(await readFile(p,"utf8"));
  c.hooks.UserPromptSubmit.push({hooks:[{type:"command",command:"node mine.mjs",statusMessage:"mine"}]});await writeFile(p,JSON.stringify(c,null,2)+"\n");}
 return root;
}
// What each standalone's own uninstaller leaves behind, from the fixtures: the user's text, key, hook and permission.
const LEFT={
 cheapgpt:{"AGENTS.md":"# My project\n\nuser text\n\n## Later\n\nadded after the install\n",".codex/config.toml":'model = "x"\n'},
 cloop:{"CLAUDE.md":"# Mine\n\n## Later\n\nadded after the install\n",".claude/settings.json":JSON.stringify({permissions:{allow:["Bash(ls:*)"]},hooks:{UserPromptSubmit:[{hooks:[{type:"command",command:"node mine.mjs",statusMessage:"mine"}]}]}},null,2)+"\n"},
};
const OWNED=/^(\.cheapgpt\/|\.cloop\/|\.codex\/hooks\/cheapgpt-turn\.mjs$|\.claude\/hooks\/cloop-turn\.mjs$|\.codex\/hooks\.json$)/;
for(const names of [["cheapgpt"],["cloop"],["cheapgpt","cloop"]])test(`standalone ${names.join(" + ")}: install prints the exact removal plan and exits 2 without writing; with --replace-standalones it removes exactly that, verifies, writes nothing of Bridgecode; a re-run installs cleanly`,async t=>{
 const root=await standalone(t,names),before=await snapshot(root);
 const plan=await run(["install","--project",root]);
 assert.equal(plan.code,2);assert.deepEqual(await snapshot(root),before,"the plan changes nothing");
 assert.match(plan.output,/--replace-standalones/);
 for(const n of names){const profile=n==="cheapgpt"?"cheap-100":"town";
  assert.match(plan.output,new RegExp(`${n} \\(${profile}\\)`));}
 for(const p of Object.keys(before).filter(p=>OWNED.test(p)&&!p.includes("/cards/")))assert.match(plan.output,new RegExp(`(remove|edit) ${p.replace(/\./g,"\\.")}:`),`the plan names ${p}`);
 const dry=await installBridgecode({...options(root),replaceStandalones:true,dryRun:true});
 assert.equal(dry.verified,false);assert.deepEqual(await snapshot(root),before,"a dry run changes nothing");

 const done=await run(["install","--project",root,"--replace-standalones"]);
 assert.equal(done.code,0);
 assert.match(done.output,new RegExp(`^${names.map(n=>`Removed standalone ${n} \\((cheap-100|town)\\)\\.`).join(" ")} `));
 const after=await snapshot(root),left=Object.assign({},...names.map(n=>LEFT[n]));
 // nothing else removed or changed: every path is either the standalone's (gone), an edited instruction/config (exact text), or untouched
 for(const [p,h] of Object.entries(before)){
  if(Object.hasOwn(left,p))assert.equal(await read(root,p),left[p],`${p} keeps exactly the user's content`);
  else if(OWNED.test(p))assert.equal(after[p],undefined,`${p} is removed`);
  else assert.equal(after[p],h,`${p} is untouched`);
 }
 assert.deepEqual(Object.keys(after).sort(),Object.keys(before).filter(p=>!OWNED.test(p)).sort(),"no file added, none of the user's removed");
 for(const d of [".cheapgpt",".cloop"])assert.equal(existsSync(path.join(root,d)),false);
 assert.equal(existsSync(path.join(root,".bridgecode")),false,"nothing of Bridgecode is written");

 const installed=await installBridgecode({...options(root),edition:names.includes("cloop")?"claude":"codex"});
 assert.equal(installed.verified,true);
 const report=await inspectInstallation(options(root));
 assert.equal(report.ok,true);assert.ok(!report.warnings.some(w=>w.startsWith("Two orchestrators")));
 await assert.rejects(installBridgecode({...options(root),replaceStandalones:true}),/No standalone cheapGPT or cLoop is installed here; run bridgecode install without --replace-standalones/);
});
test("standalone removal keeps the owner's report sink in the standalone's folder, and a folder holding only it is no standalone",async t=>{
 const root=await standalone(t,["cloop"]),sink='{"command":["node","sink.mjs"]}\n';
 await writeFile(path.join(root,".cloop/report-sink.json"),sink);
 const plan=await run(["install","--project",root]);
 assert.equal(plan.code,2);assert.match(plan.output,/- keep \.cloop\/report-sink\.json: the owner's report sink/);assert.doesNotMatch(plan.output,/remove the folder \.cloop\/ once empty/);
 assert.equal((await run(["install","--project",root,"--replace-standalones"])).code,0);
 assert.equal(await read(root,".cloop/report-sink.json"),sink);
 const installed=await installBridgecode({...options(root),edition:"claude"});
 assert.equal(installed.verified,true);assert.equal(await read(root,".cloop/report-sink.json"),sink);
 assert.ok(!(await inspectInstallation(options(root))).warnings.some(w=>w.startsWith("Two orchestrators")));
});
test("standalone over an installed Bridgecode: update stops with the plan, doctor names --replace-standalones, and the codex permission Bridgecode records is kept",async t=>{
 const root=await fixture(t);await snapshotInstall(root,"4.6.7",{edition:"fusion",extensions:["cloop-town"]});
 cpSync(path.join(FIXTURES,"cloop/.cloop"),path.join(root,".cloop"),{recursive:true});
 const state=await snapshot(root),stopped=await updateBridgecode(options(root));
 assert.equal(stopped.stopped,"standalones");assert.deepEqual(await snapshot(root),state);
 const report=await inspectInstallation(options(root));
 assert.ok(report.warnings.some(w=>w.startsWith("Two orchestrators")&&w.includes("--replace-standalones")));
 await installBridgecode({...options(root),replaceStandalones:true});
 assert.ok(JSON.parse(await read(root,".claude/settings.json")).permissions.allow.includes(PERM),"Bridgecode's permission stays");
 await updateBridgecode(options(root));
 assert.equal((await inspectInstallation(options(root))).ok,true);
});
test("standalone removal refuses, changing nothing, when its folder holds files it does not install or its markers are malformed",async t=>{
 const root=await standalone(t,["cheapgpt"]);await writeFile(path.join(root,".cheapgpt/notes.md"),"mine\n");
 const before=await snapshot(root);
 await assert.rejects(installBridgecode({...options(root),replaceStandalones:true}),/\.cheapgpt\/ holds files cheapgpt does not install \(\.cheapgpt\/notes\.md\).*move them out of \.cheapgpt\/, then re-run bridgecode install --replace-standalones/);
 assert.deepEqual(await snapshot(root),before);
 const broken=await standalone(t,["cloop"]);await writeFile(path.join(broken,"CLAUDE.md"),"# Mine\n<!-- cloop:managed:start -->\nActive profile: `town`\n");
 const b=await snapshot(broken);
 await assert.rejects(installBridgecode({...options(broken),replaceStandalones:true}),/CLAUDE\.md holds malformed cloop markers.*re-run bridgecode install --replace-standalones/);
 assert.deepEqual(await snapshot(broken),b);
});
