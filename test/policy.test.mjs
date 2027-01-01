import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { PACKAGE_ROOT, PAYLOAD_PATHS, EDITION_LIST } from "./helpers.mjs";
import { SPECIALISTS, EDITIONS } from "../src/manifest.mjs";
// Static anchors of the policy text: they do not certify model behaviour.
const text=p=>readFile(path.join(PACKAGE_ROOT,p),"utf8");
const generalists=()=>Promise.all(EDITION_LIST.map(e=>text(`editions/${e}/${EDITIONS[e].instruction}`)));
const specialists=async()=>Object.fromEntries(await Promise.all(SPECIALISTS.map(async n=>[n,await text(`bridgecode/${n}.md`)])));

test("source and package payload are byte-identical",async t=>{
 const source=path.join(PACKAGE_ROOT,"../condensation");
 try{await access(source);}catch(e){if(e.code!=="ENOENT")throw e;t.skip("Standalone package checkout: source synchronization runs in the authoring workspace");return;}
 for(const p of PAYLOAD_PATHS){
  const from=p.startsWith("bridgecode/")||p.startsWith("engine/")?"shared/"+p:p.replace(/^editions\//,"");
  assert.deepEqual(await readFile(path.join(PACKAGE_ROOT,p)),await readFile(path.join(source,from)),p);
 }
});
test("the policy is the whole method: front matter, the three pillars, the four paragraphs, rules L1 to L5 in order, the owner's words",async()=>{
 for(const g of await generalists()){
  assert.match(g,/^---\nname: bridgecode\ndescription: .{40,}\nversion: [\w.-]+\n---\n\n# Bridgecode\n/);
  for(const head of ["Always","When the direction is open","When it will not end in this conversation","When cleaning up"])assert.match(g,new RegExp("^\\*\\*"+head+"\\.\\*\\* .+$","m"),head);
  assert.deepEqual([...g.matchAll(/^- \*\*(L\d+)\*\* /gm)].map(m=>m[1]),["L1","L2","L3","L4","L5"]);
  for(const s of ["**direction**","**continuity**","**correction**","agentic/goals.md","agentic/memory.md",'where "<words>"'])assert.ok(g.includes(s),s);assert.ok(!g.includes("{{"));
 }
});
test("the three generalists are identical outside their edition line and delegate invocation; sizes are reported",async t=>{
 const all=await generalists();
 const strip=s=>s.replace(/Edition: .*?(?= The files of Bridgecode)/m,"").replace(/^\*\*Helpers\*\*.*$/m,"");
 for(const g of all.slice(1))assert.equal(strip(g),strip(all[0]));
 EDITION_LIST.forEach((e,i)=>t.diagnostic(`${e} generalist: ${Buffer.byteLength(all[i])} bytes`));
});
test("the map names every specialist that ships, and nothing else; the generalist points to the map",async()=>{
 const map=await text("bridgecode/MAP.md"),part=map.split("\n## Specialists")[1].split("\n## Memory")[0];
 assert.deepEqual([...part.matchAll(/^\| `([a-z-]+)\.md`/gm)].map(m=>m[1]).sort(),[...SPECIALISTS].sort());
 for(const g of await generalists())assert.match(g,/`MAP\.md` lists them/);
});
test("no retired state, verdict set or mechanism anywhere",async()=>{
 const payload=[...await Promise.all(PAYLOAD_PATHS.filter(p=>!p.endsWith(".mjs")).map(text)),await text("hooks/bridgecode-turn.mjs")];
 for(const s of payload){
  assert.doesNotMatch(s,/\b(FIX_NO_PLAN_CHANGES|UNRESOLVED|REPLAN|BLOCKED)\b/);
  assert.doesNotMatch(s,/pre-release gate|release gate|two gates/i);
  assert.doesNotMatch(s,/FIT\s*\/\s*REVISE|REVISE\s*\/\s*STOP|PASS\s*\/\s*FIX/);
  assert.doesNotMatch(s,/\bGATE\b|\bREDEFINE\b|--shared-gate|run recipe|counterfeit/);
  assert.doesNotMatch(s,/\b(KNOWN_SOLUTION|CONSOLIDATE|CONDENSE|DEFINE)\b|\bratchet\b/);
  assert.doesNotMatch(s,/loop-mechanics|G0 Method|PREFLIGHT|CavePrompt|ACTIVE_EXTENSIONS|agentic\/analysis\.md/);
  assert.doesNotMatch(s,/workflow\.md|--extension|engine\/cards|roles\.json|\bissue (draft|preview|consent|submit)\b/);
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
});
