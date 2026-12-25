// What would hurt a user if the engine lost it: the way to a hand-over, their work, their words, and a task already begun.
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fixture, PACKAGE_ROOT } from "./helpers.mjs";

const STEP=(where="none")=>`STEP BACK
- Problem (the whole): a sum the user can trust
- Cause/class: ${where==="none"?"none":"text was joined, not added"}
- Where it sits: ${where}
- Default practices:
  - Remove first: nothing
  - The whole, not the detail: one file
  - The goal, not the measure: add two numbers
  - The decision's kind: deterministic
  - The source, not memory: the request
  - The fitting, not the usual: a command, not a page
  - Great capabilities: whole
- Real property: the sum is right
- Core specialists:
  - best-agent: quick use
  - bertram-gilfoyle: one file
  - tony-stark: one function
  - signal: the sum first
- Full specialists:
  - Not used: the others
- Local: none
- Objection: decimals
- Next: write it and use it
`;
const RUBRIC="## Specification\n\nAdd two numbers.\n\n## Goals\n\n### G1 A sum to trust\n\n- G1.C1 | CORE | two numbers give their sum | evidence: `node add.js 2 3`\n- G1.C2 | NON-CORE | a wrong use says what to type | evidence: a run\n\n## Vetoes\n\n## Backlog\n";
async function project(t){
 const root=await fixture(t,"bridgecode-flow-");
 const git=(...a)=>{const r=spawnSync("git",a,{cwd:root,encoding:"utf8"});assert.equal(r.status,0,r.stderr);return r.stdout.trim();};
 fs.cpSync(path.join(PACKAGE_ROOT,"engine"),path.join(root,".bridgecode/engine"),{recursive:true});
 fs.mkdirSync(path.join(root,"bridgecode"));fs.copyFileSync(path.join(PACKAGE_ROOT,"bridgecode/MAP.md"),path.join(root,"bridgecode/MAP.md"));
 const write=(f,s)=>{fs.mkdirSync(path.dirname(path.join(root,f)),{recursive:true});fs.writeFileSync(path.join(root,f),s);},file=f=>fs.readFileSync(path.join(root,f),"utf8");
 write("add.js","// empty\n");write(".gitignore","temporary/\n");
 git("init","-q");for(const [k,v] of [["user.name","t"],["user.email","t@localhost"],["core.autocrlf","false"]])git("config",k,v);git("add",".");git("commit","-q","-m","base");
 const bc=(...a)=>{const input=typeof a.at(-1)==="object"?a.pop().input:"";const r=spawnSync(process.execPath,[".bridgecode/engine/engine.mjs",...a],{cwd:root,input,encoding:"utf8"});return {code:r.status,out:r.stdout+r.stderr};};
 const ok=(...a)=>{const r=bc(...a);assert.equal(r.code,0,a.join(" ")+"\n"+r.out);return r.out;},no=(re,...a)=>{const r=bc(...a);assert.notEqual(r.code,0,a.join(" ")+" should be refused\n"+r.out);assert.match(r.out,re);};
 const step=where=>ok("stepback",{input:STEP(where)}),state=()=>JSON.parse(file("agentic/tasks/demo/state.json"));
 const begin=()=>{ok("init","KNOWN_SOLUTION","demo","a sum");write("agentic/rubric.md",RUBRIC);step();ok("draft","the goals");};
 const works=()=>{write("add.js","const [a,b]=process.argv.slice(2);console.log(b===undefined?'type two numbers':Number(a)+Number(b));\n");ok("run","G1","--","node add.js 2 3; node add.js");ok("judge","G1","MET","5, and the help");};
 return {root,git,write,file,bc,ok,no,step,state,begin,works};
}
test("a task goes from the request to the user's yes, and refuses only what is never negotiable",async t=>{
 const p=await project(t);p.ok("init","KNOWN_SOLUTION","demo","a sum");
 p.no(/step back/,"shot");p.write("agentic/rubric.md",RUBRIC);p.step();p.no(/draft/,"shot");p.ok("draft","the goals");p.ok("shot");
 p.no(/rests on a real run/,"judge","G1.C1","MET","it reads well");
 p.write("add.js","const [a,b]=process.argv.slice(2);console.log(a+b);\n");p.ok("run","G1","--","node add.js 2 3");p.ok("judge","G1.C1","NOT_MET","2 and 3 gave 23");
 p.no(/step back/,"run","G1");p.no(/Where it sits/,"stepback",{input:STEP()});p.step("work · local");p.works();
 p.no(/What could this change break/,"ratchet");p.ok("ratchet","nothing else uses it");assert.equal(p.git("log","-1","--format=%s").slice(0,6),"Shot 1");
 p.ok("advance","CONSOLIDATE");p.step();p.ok("consolidate","already lean","--whole","nothing: one part","--review","yes: money");
 const id=/call (\w{8})/.exec(p.ok("call","reviewer"))[1],packet=p.file(`temporary/demo/runs/${id}/packet.md`);
 assert.match(packet,/Add two numbers\.[\s\S]*G1\.C1 \| CORE[\s\S]*git diff[\s\S]*node add\.js 2 3[\s\S]*nothing else uses it/,"the reader gets the request, the change, the results and what was left out");
 p.ok("advance","CONDENSE");p.no(/reader's reply/,"condense","nothing");
 p.write(`temporary/demo/runs/${id}/out.md`,STEP()+"\n```json\n"+JSON.stringify({verdicts:[{id:"G1.C1",verdict:"NOT_MET",evidence:"",case:"0.1 and 0.2 give 0.30000000000000004",clause:"a sum to trust"},{id:"G1.C2",verdict:"MET",evidence:"run 2",case:"",clause:""}],advice:[]})+"\n```\n");
 p.ok("check","--call",id);p.ok("judge","--call",id);p.no(/settle finding 1/,"condense","nothing");
 p.ok("finding","1","fix","ordinary input");p.step("work · local");p.ok("shot");p.write("add.js",p.file("add.js").replace("Number(a)+Number(b)","+(Number(a)+Number(b)).toFixed(10)"));
 p.ok("run","G1.C1","--","node add.js 0.1 0.2");p.ok("judge","G1.C1","MET","0.3");p.ok("ratchet","one line");p.ok("condense","nothing: small");
 p.no(/yes/,"advance","DONE");p.ok("turn",{input:"yes, merge it"});p.ok("answer","--q","1","yes","--quote","yes, merge it");p.ok("advance","DONE");
 assert.equal(p.git("rev-parse","master"),p.state().best,"the starting branch holds the accepted work");
});
test("a costly result that still holds is reused, unless there is a reason to repeat it",async t=>{
 const p=await project(t);p.begin();p.ok("shot");p.works();const f="agentic/tasks/demo/state.json",s=p.state();s.runs[0].secs=240;p.write(f,JSON.stringify(s));
 p.no(/run 1 already showed this in 240 s/,"run","G1");p.ok("run","G1","--again","the account changed its answers");
 s.runs[0].secs=240;p.write(f,JSON.stringify(s));p.write("add.js",p.file("add.js")+"\n");p.ok("run","G1");
});
test("a later task finds the rule, and the story behind it; the hand-over tells what was promised and changed",async t=>{
 const p=await project(t);p.begin();p.write("agentic/rubric.md",RUBRIC.replace("two numbers give their sum","two or more numbers give their sum").replace("## Vetoes\n","## Vetoes\n\n- RV-01: joining text | gives 23 | add numbers | from: demo\n"));p.ok("draft","the user adds lists");
 p.ok("shot");p.works();p.ok("ratchet","joined text gave 23, so numbers are converted first");p.ok("advance","CONSOLIDATE");p.step();p.ok("consolidate","lean","--whole","nothing: one part","--review","no: seen");p.ok("advance","CONDENSE");
 const over=p.ok("condense","one rule");assert.match(over,/changed G1\.C1, CORE: two numbers give their sum → CORE: two or more numbers/);assert.doesNotMatch(over,/added|removed G1/);
 p.write("temporary/demo/mine.txt","x");p.ok("turn",{input:"yes"});p.ok("answer","--q","1","yes","--quote","yes");assert.match(p.ok("advance","DONE"),/still holds mine\.txt/);
 assert.match(p.ok("map"),/Rules of this project[\s\S]*from: demo/);assert.match(p.ok("recall","joined text"),/demo ratchet: joined text gave 23/);
});
test("the user's own edits survive an undo",async t=>{
 const p=await project(t);p.write("add.js","the user's work\n");p.begin();p.ok("shot");p.ok("revert","start over","--close");
 assert.equal(p.file("add.js"),"// empty\n");assert.equal(p.git("show",p.git("for-each-ref","--format=%(objectname)","refs/bridgecode")+":add.js"),"the user's work");
});
test("what was seen broken cannot be handed over",async t=>{
 const p=await project(t);p.begin();p.ok("shot");p.works();p.ok("ratchet","small");p.ok("advance","CONSOLIDATE");p.step();p.ok("consolidate","lean","--whole","nothing: one part","--review","no: seen");p.ok("advance","CONDENSE");
 p.ok("judge","G1.C1","NOT_MET","it broke");p.step("work · local");p.no(/still open: G1\.C1/,"condense","nothing");
});
test("a yes inside a no is not the user's yes",async t=>{
 const p=await project(t);p.begin();p.ok("question","--kind","stop","Stop here?");p.ok("turn",{input:"No, I cannot say yes"});
 p.no(/whole reply/,"answer","--q","1","yes","--quote","yes");p.ok("answer","--q","1","no","--quote","No, I cannot say yes");p.no(/answer/,"answer","--q","1","yes","--quote","No, I cannot say yes");p.no(/yes/,"advance","STOPPED");
});
test("a judgment recorded while a long run works is kept",async t=>{
 const p=await project(t);p.begin();p.ok("shot");p.works();
 const long=spawn(process.execPath,[".bridgecode/engine/engine.mjs","run","G1.C1","--","node -e \"setTimeout(()=>console.log('done'),2500)\""],{cwd:p.root}),end=new Promise(r=>long.on("close",r));
 await new Promise(r=>setTimeout(r,1000));p.ok("note","written meanwhile");p.ok("judge","G1.C2","MET","still helps");assert.equal(await end,0);
 const s=p.state();assert.deepEqual(s.notes,["written meanwhile"]);assert.equal(s.seen["G1.C2"].how,"still helps");assert.equal(s.runs.length,2);
});
test("two reviewer rows are two seats; a retry keeps its own",async t=>{
 const p=await project(t);p.write(".bridgecode/roles.override.json",JSON.stringify({reviewer:[{model:"one"},{model:"two"}]}));p.begin();
 assert.match(p.ok("call","reviewer"),/seat A[\s\S]*model one/);assert.match(p.ok("call","reviewer"),/seat B[\s\S]*model two/);assert.match(p.ok("call","reviewer","--key","A"),/replaced[\s\S]*seat A/);
});
test("a 4.6.7 task continues with what it had",async t=>{
 const p=await project(t);p.begin();const f="agentic/tasks/demo/state.json",base=p.git("rev-parse","HEAD");
 p.write(f,JSON.stringify({version:"4.6.7",slug:"demo",reason:"a sum",solution:"KNOWN_SOLUTION",state:"GATE",base,best:base,est:["G1.C1"],inherited:[],drafted:true,recipes:{G1:{cmd:"node add.js",files:["add.js"],assert:["G1.C1"],fields:{"G1.C2":"help"}}},laws:{},questions:[],notes:["a note"],backlog:["later"],calls:{},t:new Date().toISOString()}));
 p.no(/migrate/,"status");p.ok("migrate","--task","demo");const s=p.state();
 assert.equal(s.state,"CONSOLIDATE");assert.deepEqual(s.est,["G1.C1"]);assert.deepEqual(s.notes,["a note","backlog: later"]);p.step();assert.match(p.ok("run","G1"),/run 2 passed/);
});

async function withReader(root, save) {
 const reader = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `
  $ErrorActionPreference = 'Stop'
  $handle = [System.IO.File]::Open((Join-Path $PWD 'agentic/tasks/demo/state.json'), 'Open', 'Read', 'ReadWrite')
  try { [Console]::WriteLine('ready'); [Console]::ReadLine() | Out-Null }
  finally { $handle.Dispose() }
 `], { cwd: root, windowsHide: true });
 const closed = once(reader, "close");
 let errors = "";
 reader.stderr.on("data", data => { errors += data; });
 try {
  const [ready] = await Promise.race([once(reader.stdout, "data", { signal: AbortSignal.timeout(15000) }), closed]);
  assert.equal(String(ready).trim(), "ready", errors);
  save();
 } finally {
  reader.stdin.end();
  const [code] = await closed;
  assert.equal(code, 0, errors);
 }
}
test("a save works while another Windows program reads the record",{skip:process.platform!=="win32"},async t=>{
 const p=await project(t);p.begin();await withReader(p.root,()=>p.ok("shot"));assert.equal(p.state().shot.n,1);
});
test("legacy specification preview preserves criteria and refuses conflicting sources",async()=>{
 const {mergeSpecification,parseRubric,checkMemoryShape}=await import("../engine/engine.mjs");
 const RUBRIC="TOKENS_USED: ~0\n## Goals\n\n### G1 A sum\n\n- G1.C1 | CORE | the sum is right | evidence: a run\n\n## Drop\n\n## Vetoes\n\n## Backlog\n";
 const spec="TOKENS_USED: ~0\n## Intent\nExact arithmetic\n## Inputs\n## Behaviour\n## Outputs\n## Constraints\n## Directions\n## Open decisions\n";
 const merged=mergeSpecification(RUBRIC,spec);
 assert.deepEqual(parseRubric(merged).crit,parseRubric(RUBRIC).crit);
 assert.deepEqual(checkMemoryShape("agentic/rubric.md",merged),[]);
 assert.match(parseRubric(merged).specification,/Exact arithmetic/);
 assert.notEqual(parseRubric(merged).hash,parseRubric(RUBRIC).hash);
 assert.throws(()=>mergeSpecification(merged,spec));
 assert.throws(()=>mergeSpecification(RUBRIC,spec.replace("## Inputs","## Missing")));
});
