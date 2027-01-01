import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { installBridgecode } from "../src/install.mjs";
import { EDITIONS } from "../src/manifest.mjs";
import { fixture, PACKAGE_ROOT, EDITION_LIST, read } from "./helpers.mjs";

const VERSION=JSON.parse(await readFile(path.join(PACKAGE_ROOT,"package.json"),"utf8")).version;
const ENGINE=".bridgecode/engine/engine.mjs";
const git=(root,...args)=>{const r=spawnSync("git",["-c","user.name=t","-c","user.email=t@localhost",...args],{cwd:root,encoding:"utf8"});assert.equal(r.status,0,r.stderr);return r.stdout.trim();};
async function installed(t,edition){
 const root=await fixture(t);await installBridgecode({project:root,packageRoot:PACKAGE_ROOT,edition});
 const hook=e=>{const r=spawnSync(process.execPath,[path.join(root,EDITIONS[edition].hookPath)],{input:JSON.stringify({cwd:root,...e}),encoding:"utf8",cwd:root});assert.equal(r.status,0,r.stderr);return r.stdout?JSON.parse(r.stdout):null;};
 const engine=(args,cwd=root)=>{const r=spawnSync(process.execPath,[path.join(root,ENGINE),...args],{cwd,encoding:"utf8"});assert.equal(r.status,0,r.stderr);return r.stdout.replace(/\n$/,"");};
 return {root,hook,engine,
  say:prompt=>hook({hook_event_name:"UserPromptSubmit",prompt,session_id:"s1"})?.hookSpecificOutput?.additionalContext??"",
  start:(source="startup")=>hook({hook_event_name:"SessionStart",source})?.hookSpecificOutput.additionalContext??""};
}
const texts=async file=>(await readFile(file,"utf8")).trim().split("\n").map(l=>JSON.parse(l).text);

for(const edition of EDITION_LIST){
 test(`${edition}: the reminder, messages kept whole, the list plus later messages at a session's start, compaction and integrity`,async t=>{
  const {root,hook,engine,say,start}=await installed(t,edition);
  git(root,"init","-q");
  const instruction=path.join(root,EDITIONS[edition].instruction),policy=await readFile(instruction,"utf8");
  const always=/^\*\*Always\.\*\* (.+)$/m.exec(policy)[1];
  const first='añade "exportar" — keep the CSV’s \'name\' column, ¿sí?\nsecond line';
  const reminder=say(first);
  assert.ok(reminder.startsWith(`Bridgecode ${VERSION}. `));
  assert.ok(reminder.includes("Start this reply with text, before your first tool: BRIDGECODE · {Assess, Correct, Build or Explore} — {what you understood and what you will do}"));
  for(const pillar of ["Direction: {","Continuity: {","Correction: {","explore: auto"])assert.ok(reminder.includes(pillar),pillar);
  assert.ok(reminder.includes(always));
  say("<task-notification>a helper finished</task-notification>");say("second wish");
  const log=path.join(root,".git/bridgecode-words.jsonl");
  assert.deepEqual(await texts(log),[first,"second wish"]);
  assert.match(await read(root,".git/info/exclude"),/^agentic\/goals\.md$/m);
  const shown=start();
  assert.ok(shown.includes(first)&&shown.includes("second wish")&&!shown.includes("task-notification"));
  await mkdir(path.join(root,"agentic"),{recursive:true});
  await writeFile(path.join(root,"agentic/goals.md"),'# Goals\n\nReviewed through: 1\n\n## Always holds\n- #1 "keep the CSV"\n\n## Later\n');
  say("third wish");
  const listed=start("clear");
  assert.ok(listed.includes('#1 "keep the CSV"')&&listed.includes("second wish")&&listed.includes("third wish"));
  assert.ok(!listed.includes("second line"),"a reviewed message is not repeated");
  assert.equal(git(root,"status","--porcelain","agentic"),"","the list is private to this computer");
  const compact=start("compact");
  assert.ok(compact.includes("third wish"));
  assert.equal(compact.includes("**L5**"),edition==="codex","only Codex needs the policy back");
  assert.equal(hook({hook_event_name:"Stop"}),null);
  await writeFile(instruction,policy.replace("**Always.**","**Altered.**"));
  assert.match(hook({hook_event_name:"UserPromptSubmit",prompt:"after the change"}).systemMessage,/integrity mismatch/);
  assert.equal((await texts(log)).at(-1),"after the change");
  assert.ok(engine(["where","after the"]).includes("after the change"));
 });
 test(`${edition}: when the list and the later messages do not fit, the list is due and words gives everything in pages`,async t=>{
  const {engine,say,start}=await installed(t,edition);
  const all=Array.from({length:6},(_,i)=>`message ${i+1} begins ${String.fromCharCode(97+i).repeat(8000)} message ${i+1} ends`);
  assert.ok(!say(all[0]).includes("no longer fit"),"one message still fits");
  for(const m of all.slice(1))say(m);
  const context=start();
  assert.match(context,/do not all fit here\. Read them before you decide anything: node \.bridgecode\/engine\/engine\.mjs where/);
  assert.match(context,/messages #1 to #6 no longer fit/);assert.ok(context.length<9000);
  let whole="",page=1,out;
  do{out=engine(["where",String(page++)]);whole+=out.replace(/\n\nPage \d+ of \d+\. Continue: .*$/,"");}while(/Continue: .*where \d+$/.test(out));
  assert.ok(page>2,"more than one page");
  for(const m of all)assert.ok(whole.includes(m),m.slice(0,20));
 });
 test(`${edition}: words written before git move into .git, a second worktree shares them, and earlier versions' messages are found`,async t=>{
  const {root,engine,say,start}=await installed(t,edition);
  say("before there was a repository");
  assert.deepEqual(await texts(path.join(root,".bridgecode/words/log.jsonl")),["before there was a repository"]);
  git(root,"init","-q");git(root,"add","-A");assert.ok(!git(root,"ls-files").includes("words"),"a first commit never takes the owner's words");say("after git init");
  assert.equal(existsSync(path.join(root,".bridgecode/words/log.jsonl")),false);
  assert.deepEqual(await texts(path.join(root,".git/bridgecode-words.jsonl")),["before there was a repository","after git init"]);
  await writeFile(path.join(root,"app.txt"),"v1\n");git(root,"add","app.txt");git(root,"commit","-qm","base");
  const other=path.join(await fixture(t),"second");git(root,"worktree","add","-q",other);
  const r=spawnSync(process.execPath,[path.join(root,ENGINE),"turn"],{cwd:other,input:"said in the second worktree",encoding:"utf8"});assert.equal(r.status,0,r.stderr);
  for(const cwd of [root,other])assert.match(engine(["where"],cwd),/before there was a repository[\s\S]*after git init[\s\S]*said in the second worktree/);
  await mkdir(path.join(root,"agentic/tasks/old"),{recursive:true});
  await writeFile(path.join(root,"agentic/tasks/old/log.jsonl"),[{t:"2026-01-01T15:00:00Z",ev:"prompt",text:"an old wish about invoices"},{t:"2026-01-02T00:00:00Z",ev:"note",text:"not the owner"}].map(l=>JSON.stringify(l)).join("\n")+"\n");
  assert.match(start(),/1 earlier message\(s\) of the owner are in the records of an earlier version/);
  assert.match(engine(["where","invoices"]),/#earlier \[2026-01-01\] an old wish about invoices/);
  assert.equal(engine(["where","not the owner"]),"nothing matches");
 });
}
test("a project in a folder of a larger repository keeps its own words and its own private list",async t=>{
 const repo=await fixture(t);git(repo,"init","-q");const root=path.join(repo,"sub");await mkdir(root);
 await installBridgecode({project:root,packageRoot:PACKAGE_ROOT,edition:"claude"});
 const run=(cwd,args,input="")=>{const r=spawnSync(process.execPath,[path.join(root,ENGINE),...args],{cwd,input,encoding:"utf8"});assert.equal(r.status,0,r.stderr);return r.stdout;};
 run(root,["turn"],"said in sub");await mkdir(path.join(root,"agentic"),{recursive:true});await writeFile(path.join(root,"agentic/goals.md"),"Reviewed through: 0\n\n## Always holds\n- kept here\n");
 assert.match(run(root,["where"]),/said in sub[\s\S]*kept here/);assert.ok(!run(repo,["where"]).includes("said in sub"));
 assert.ok(!git(repo,"status","--short","-uall").includes("goals.md"));
});
