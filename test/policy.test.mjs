import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { PACKAGE_ROOT, PAYLOAD_PATHS, EDITION_LIST } from "./helpers.mjs";
import { SPECIALISTS, EDITIONS, CARDS } from "../src/manifest.mjs";
// Static anchors of the policy text: they do not certify model behaviour.
const text=p=>readFile(path.join(PACKAGE_ROOT,p),"utf8");
const generalists=()=>Promise.all(EDITION_LIST.map(e=>text(`editions/${e}/${EDITIONS[e].instruction}`)));
const specialists=async()=>Object.fromEntries(await Promise.all(SPECIALISTS.map(async n=>[n,await text(`bridgecode/${n}.md`)])));
const section=(g,name)=>g.split(`\n## ${name}\n`)[1].split(`END_${name}`)[0];

test("source and package payload are byte-identical",async t=>{
 const source=path.join(PACKAGE_ROOT,"../condensation");
 try{await access(source);}catch(e){if(e.code!=="ENOENT")throw e;t.skip("Standalone package checkout: source synchronization runs in the authoring workspace");return;}
 for(const p of PAYLOAD_PATHS){
  const from=p.startsWith("bridgecode/")||p.startsWith("engine/")?"shared/"+p:p.replace(/^editions\//,"");
  assert.deepEqual(await readFile(path.join(PACKAGE_ROOT,p)),await readFile(path.join(source,from)),p);
 }
});
test("the generalist's structure: front matter, purpose, FLOW, MECHANICS in order, LAWS L1-L10, NOISE_VETO V1-V18, SIGNALS, each closed",async()=>{
 for(const g of await generalists()){
  assert.match(g,/^---\nname: bridgecode\ndescription: .{40,}\nversion: [\w.-]+\n---\n\n# Bridgecode\n/);
  assert.deepEqual([...g.matchAll(/^## (.+)$/gm)].map(m=>m[1]),["APPLY THIS FIRST","FLOW","MECHANICS","LAWS","NOISE_VETO","SIGNALS"]);
  for(const s of ["FLOW","MECHANICS","LAWS","NOISE_VETO","SIGNALS"])assert.equal(g.split(`END_${s}`).length,2,s);
  assert.deepEqual([...section(g,"MECHANICS").matchAll(/^### (.+)$/gm)].map(m=>m[1]),["The engine","CORE CARDS","ROLES AND INVOCATION","MEMORY","DEFAULT STYLES","REPORTING"]);
  assert.deepEqual([...section(g,"LAWS").matchAll(/\*\*(L\d+) /g)].map(m=>m[1]),Array.from({length:10},(_,i)=>"L"+(i+1)));
  assert.deepEqual([...section(g,"NOISE_VETO").matchAll(/\*\*(V\d+)\*\*/g)].map(m=>m[1]),Array.from({length:18},(_,i)=>"V"+(i+1)));
 }
});
test("the three generalists are identical outside their edition line and delegate invocation; sizes are reported",async t=>{
 const all=await generalists();
 const strip=s=>s.replace(/^Edition: .*$/m,"").replace(/^Every role is you or a fresh clone.*$/m,"");
 for(const g of all.slice(1))assert.equal(strip(g),strip(all[0]));
 EDITION_LIST.forEach((e,i)=>t.diagnostic(`${e} generalist: ${Buffer.byteLength(all[i])} bytes`));
});
test("the map names every specialist and card that ships, and nothing else; the generalist points to the map",async()=>{
 const map=await text("bridgecode/MAP.md"),part=(a,b)=>map.split(`\n## ${a}`)[1].split(`\n## ${b}`)[0];
 assert.deepEqual([...part("Specialists","Project memory").matchAll(/^\| `([a-z-]+)\.md`/gm)].map(m=>m[1]).sort(),[...SPECIALISTS].sort());
 assert.deepEqual([...part("Cards","Seeing").matchAll(/`([a-z]+)`/g)].map(m=>m[1]).sort(),[...CARDS].sort());
 for(const g of await generalists())assert.match(g,/bridgecode\/MAP\.md/);
});
test("the engine prints the flow its cards describe",()=>{
 const out=execFileSync(process.execPath,[path.join(PACKAGE_ROOT,"engine/engine.mjs"),"flow"],{cwd:PACKAGE_ROOT,encoding:"utf8"});
 for(const st of ["DEFINE","LOOP","CONSOLIDATE","CONDENSE","ACCEPT","DONE","STOPPED"])assert.match(out,new RegExp(st),st);
});
test("no retired verdict set or mechanism anywhere",async()=>{
 const cardTexts=await Promise.all(CARDS.map(c=>text(`engine/cards/${c}.md`)));
 const payload=[...await Promise.all(PAYLOAD_PATHS.filter(p=>!p.endsWith(".mjs")).map(text)),await text("hooks/bridgecode-turn.mjs")];
 for(const s of [...payload,...cardTexts]){
  assert.doesNotMatch(s,/\b(FIX_NO_PLAN_CHANGES|UNRESOLVED|REPLAN|BLOCKED)\b/);
  assert.doesNotMatch(s,/pre-release gate|release gate|two gates/i);
  assert.doesNotMatch(s,/FIT\s*\/\s*REVISE|REVISE\s*\/\s*STOP|PASS\s*\/\s*FIX/);
  assert.doesNotMatch(s,/\bGATE\b|\bREDEFINE\b|--shared-gate|run recipe|counterfeit/);
  assert.doesNotMatch(s,/loop-mechanics|G0 Method|PREFLIGHT|CavePrompt|ACTIVE_EXTENSIONS|agentic\/analysis\.md/);
 }
});
test("no specialist points to another specialist, a generalist, a card or a persona; every one is in the standard format",async()=>{
 for(const [name,s] of Object.entries(await specialists())){
  const front=/^---\n([\s\S]*?)\n---\n\n# /.exec(s)?.[1]??"";
  for(const field of [/^name: \S+$/m,/^description: .{40,}$/m,/^version: [\d.]+$/m])assert.match(front,field,name);
  for(const other of SPECIALISTS)if(other!==name)assert.ok(!s.includes(other+".md"),`${name} points to ${other}.md`);
  assert.ok(!/\b(AGENTS|CLAUDE)\.md\b/.test(s),`${name} points to a generalist`);
  assert.doesNotMatch(s,/Gilfoyle|Tony Stark|Bertram/);
 }
});
test("taste-bearing specialists ship an empty default read from agentic/default-styles.md",async()=>{
 const all=await specialists();
 for(const n of ["writing","copywriting","design","imagegen"]){
  const s=all[n].split("## DEFAULT_STYLE\n")[1].split("END_DEFAULT_STYLE")[0];
  assert.match(s,/agentic\/default-styles\.md/);assert.ok(s.length<1500,n+" default is not empty");
 }
 const rule=all.monoprompting.split("### Writing rule\n")[1].split("\n### ")[0];
 assert.match(rule,/agentic\/default-styles\.md/);assert.match(rule,/writing rule/);assert.doesNotMatch(rule,/```/,"no shipped rule text");
});
