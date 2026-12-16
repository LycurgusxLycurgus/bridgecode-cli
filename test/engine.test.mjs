import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { PACKAGE_ROOT } from "./helpers.mjs";
// The engine on a scripted task in a disposable git repository: DEFINE → shots → GATE → ACCEPT → DONE,
// each guard asserted once by its refusal, then satisfied.
const RUBRIC = `TOKENS_USED: ~1
## Goals
### G1 Adding works
- G1.C1 | CORE | tags: | add returns the sum for small integers | scope: ints | unsupported: floats | evidence: hybrid, the goal run prints it
- G1.C2 | NON-CORE | tags: | the greeting reads friendly | scope: cli | unsupported: none | evidence: hybrid, the root reads the greeting
### G2 Never negative
- G2.C1 | CORE | tags: law | abs never returns a negative number | scope: ints | unsupported: none | evidence: deterministic law check
## Drop
## Vetoes
## Backlog
`;
const STEP = `STEP BACK · KNOWN_SOLUTION · LOOP · CORE 0/2 · NON-CORE 0/1
- Problem (the whole): add and abs are wrong
- Cause/class: missing implementation
- Default practices:
  - Remove first: nothing to remove
  - The whole, not the detail: both functions in one module
  - The goal, not the measure: the goal script prints the sum
  - The decision's kind: deterministic sums, a judged greeting
  - The source, not memory: the rubric quoted
  - Great capabilities: both built in one sitting
- Real property: the printed sum; excludes a constant
- Core specialists:
  - best-agent: the user wants a working adder
  - bertram-gilfoyle: one module, nothing more
  - tony-stark: the law check guards abs
  - signal (cheapest first): the cheap check runs first
- Full specialists:
  - none used
  - Not used: taste, design, writing, copywriting, imagegen, monoprompting, distillation, memory: no such work
- Local: none
- Objection: floats, out of scope
- Next: build add and abs
`;
const module = (add, abs) => `export const add = (a, b) => ${add};\nexport const abs = (x) => ${abs};\n`;

function repo(t) {
 const root = fs.mkdtempSync(path.join(os.tmpdir(), "bc-engine-")); t.after(() => fs.rmSync(root, { recursive: true, force: true }));
 const sh = (c, a, input, env) => { const r = spawnSync(c, a, { cwd: root, encoding: "utf8", input, env: env ? { ...process.env, ...env } : process.env }); return { code: r.status, out: (r.stdout || "") + (r.stderr || "") }; };
 const git = (...a) => sh("git", ["-c", "user.name=t", "-c", "user.email=t@localhost", "-c", "core.autocrlf=false", ...a]);
 const write = (p, s) => { fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), s); };
 fs.cpSync(path.join(PACKAGE_ROOT,"engine"),path.join(root,".bridgecode/engine"),{recursive:true});
 write("agentic/rubric.md", "TOKENS_USED: ~1\n## Goals\n## Drop\n## Vetoes\n## Backlog\n"); write("add.mjs", module("0", "x")); write("other.mjs", "export const other = 1;\n"); write(".gitignore", "node_modules\n");
 write("g1.mjs", 'import { add } from "./add.mjs";\nconsole.log(add(2,3)===5 ? "G1.C1 PASS" : "G1.C1 FAIL");\nconsole.log("greeting: hello friend");\n');
 write("law.mjs", 'import { abs } from "./add.mjs";\nconsole.log([-3,0,4].every(x=>abs(x)>=0) ? "G2.C1 PASS" : "G2.C1 FAIL");\n');
 write("sb.md", STEP);
 git("init", "-q", "-b", "main");
 // Engine subprocesses commit in this fixture without inheriting the helper's -c flags.
 git("config", "user.name", "Fixture");
 git("config", "user.email", "fixture@localhost");
 git("config", "core.autocrlf", "false"); git("add", "-A"); git("commit", "-q", "-m", "base");
 const E=(...a)=>{const o=typeof a.at(-1)==="object"?a.pop():{};return sh(process.execPath,[".bridgecode/engine/engine.mjs",...a],o.input,o.env);};
 const ok = (...a) => { const r = E(...a); assert.equal(r.code, 0, `${a.filter((x) => typeof x === "string").join(" ")}:\n${r.out}`); return r.out; };
 const refused = (re, ...a) => { const r = E(...a); assert.equal(r.code, 2, `${a.filter((x) => typeof x === "string").join(" ")} should be refused:\n${r.out}`); assert.match(r.out, re); return r.out; };
 const step = (block) => { // under the header the engine prints for this task (card stepback)
  const h = ok("card", "stepback").split("\n").find((l) => l.startsWith("STEP BACK ·"));
  fs.writeFileSync(path.join(root, ".git", "sb-now.md"), [h, ...STEP.replace(/^- Next:.*/m, "- Next: " + block).split("\n").slice(1)].join("\n"));
  ok("stepback", "--file", ".git/sb-now.md"); ok("block", block);
 };
 const state = () => JSON.parse(fs.readFileSync(path.join(root, "agentic/tasks/demo/state.json"), "utf8"));
 const head = () => git("rev-parse", "HEAD").out.trim();
 return { root, E, ok, refused, step, write, git, state, head };
}

test("a task walks DEFINE → shots → GATE → ACCEPT → DONE; every guard refuses once, then passes", (t) => {
 const r = repo(t), { ok, refused, step, write, state } = r;
 assert.match(ok("init", "KNOWN_SOLUTION", "demo", "fixture"), /DEFINE; 0 criteria of earlier tasks inherited/);
 r.write("agentic/rubric.md", RUBRIC); step("define"); ok("draft", "first draft");
 refused(/run recipe/, "advance", "LOOP");
 ok("recipe", "G1", "--cmd", "node g1.mjs", "--artifacts", "stdout", "--files", "add.mjs,g1.mjs", "--assert", "G1.C1", "--field", "G1.C2=the greeting line", "the goal script prints both");
 ok("law", "G2.C1", "--check", "node law.mjs", "--files", "law.mjs");
 assert.match(ok("baseline", "G2.C1"), /fails as it should/);
 assert.match(ok("status"), /LAWS: G2\.C1 locked/);
 ok("advance", "LOOP");
 refused(/step back/i, "shot");
 step("shot 1"); assert.match(ok("shot"), /shot 1 opened/);
 refused(/cheap checks|run --/, "run", "--goal");
 write("add.mjs", module("a + b", "x"));
 ok("run", "--", "node --check add.mjs");
 refused(/goal run/, "ratchet");
 assert.match(ok("run", "--goal"), /G1\.C1 pass/);
 ok("judge", "G1.C2", "MET", "the greeting line reads hello friend; excludes an empty line");
 refused(/G2\.C1/, "ratchet");
 assert.match(ok("ratchet", "--partial"), /ADVANCED/);
 assert.deepEqual([...state().est].sort(), ["G1.C1", "G1.C2"]);

 step("shot 2"); ok("shot"); write("add.mjs", module("a + b", "Math.abs(x)"));
 ok("run", "--", "node --check add.mjs");
 refused(/G1/, "ratchet"); // G1's files changed: its goal run is due again
 ok("run", "--goal"); ok("judge", "G1.C2", "MET", "greeting unchanged: hello friend");
 assert.match(ok("ratchet"), /PASS/);

 step("shot 3"); ok("draft", "reopen G1.C1", "--reopen", "G1.C1"); ok("shot");
 write("add.mjs", module("a - b", "Math.abs(x)"));
 ok("run", "--", "node --check add.mjs"); ok("run", "--goal");
 step("revert"); assert.match(ok("revert", "wrong add", "--close"), /STALLED|REGRESSION/);
 assert.equal(fs.readFileSync(path.join(r.root, "add.mjs"), "utf8"), module("a + b", "Math.abs(x)"));
 step("shot 4"); ok("shot"); ok("run", "--", "node --check add.mjs"); ok("run", "--goal"); ok("judge", "G1.C2", "MET", "same");
 assert.match(ok("ratchet"), /PASS/);

 ok("advance", "GATE"); step("gate");
 const rubricBefore = fs.readFileSync(path.join(r.root,"agentic/rubric.md"),"utf8");
 ok("metrics");
 assert.equal(fs.readFileSync(path.join(r.root,"agentic/rubric.md"),"utf8"),rubricBefore);
 write("extra-fixture.json","[]");
 refused(/extra-fixture.json.*temporary/, "run","--","node --check add.mjs");
 fs.unlinkSync(path.join(r.root,"extra-fixture.json"));
 ok("run", "--", "node --check add.mjs"); // at the gate every locked law check runs whole, none carried
 assert.match(ok("run", "--kind", "suite", "--", "node -e 'process.exit(1)'"), /exit 1/);
 step("suite"); ok("run", "--kind", "suite", "--rerun", "the failed harness part", "--", "node g1.mjs");
 ok("recipe", "E2E", "--cmd", "node g1.mjs && node law.mjs", "--artifacts", "stdout", "the whole product"); ok("run", "--e2e");
 const call = /call (\w+) \(reviewer\)/.exec(ok("call", "reviewer"))[1];
 const verdict = (id) => ({ id, verdict: "MET", evidence: "the goal run prints it", counterfeit: "a constant", boundary: "2+3", case: "" });
 write(`temporary/demo/runs/${call}/out.md`, STEP + "\n```json\n" + JSON.stringify({ verdicts: ["G1.C1", "G1.C2", "G2.C1"].map(verdict), fixes: [], rubric: [], ambiguities: [], optional: [] }) + "\n```\n");
 ok("judge", "--call", call); ok("gate", "consolidate", "nothing obsolete"); ok("gate", "condense", "fixture");
 ok("advance", "ACCEPT"); step("accept");
 ok("question", "--kind", "accept", "Accept and merge?");
 refused(/quote/, "answer", "--q", "1", "yes", "--quote", "yes, ship it");
 ok("turn", { input: "yes, but rename it" });
 assert.match(ok("answer", "--q", "1", "yes-but", "--quote", "yes, but rename it"), /revise/);
 ok("question", "--kind", "accept", "Accept and merge, renamed?"); ok("turn", { input: "yes go" });
 ok("answer", "--q", "2", "yes", "--quote", "yes go"); ok("advance", "DONE");
 assert.equal(state().state, "DONE");
 assert.deepEqual(state().shots.map((s) => s.outcome), ["ADVANCED", "PASS", "STALLED", "PASS"]);
});

test("roles: several rows of a role take the calls in turn; status shows the rows and the project's override", (t) => {
 const r = repo(t), { ok, step, write } = r;
 write(".bridgecode/engine/roles.json", JSON.stringify({ edition: "exp", extensions: [], roles: { reviewer: [{ model: "a", effort: "high", spawn: "Agent tool" }, { model: "b", effort: "low", spawn: "codex exec" }] } }));
 ok("init", "KNOWN_SOLUTION", "demo", "fixture"); write("agentic/rubric.md", RUBRIC); step("define"); ok("draft", "first draft");
 assert.match(ok("status"), /ROLES \(roles\.json\)\n- reviewer: a high via Agent tool \+ b low via codex exec/);
 const models = [0, 1, 2].map(() => /model (\w+), effort|-m (\w+) |"model":"(\w+)"/.exec(ok("call", "reviewer", "--ids", "G1.C1")).slice(1).find(Boolean));
 assert.deepEqual(models, ["a", "b", "a"]);
 write(".bridgecode/roles.override.json", JSON.stringify({ reviewer: { effort: "max" } }));
 assert.match(ok("status"), /ROLES \(roles\.json \+ \.bridgecode\/roles\.override\.json\)\n- reviewer: a max via Agent tool \+ b max via codex exec/);
});

test("debug records group by where the cause sat", (t) => {
 const { ok, refused } = repo(t);
 ok("init", "KNOWN_SOLUTION", "demo", "fixture"); ok("debug", "on");
 const rec = (where) => ["debug", "record", "--symptom", "s", "--reproduce", "r", "--cause", "c", "--where", where, "--scope", "universal", "--fixed", "yes", "--test", "no"];
 ok(...rec("method"));
 refused(/instrument is split since 4\.6\.4: method or checks/, ...rec("instrument"));
 assert.match(ok("debug", "report"), /method[^\n]*1/);
});

test("shared gate runs one fresh oracle and protects BEST", t => {
 const {ok, refused, step, write, state, root} = repo(t);
 ok("init","KNOWN_SOLUTION","demo","shared proof");
 write("agentic/rubric.md", RUBRIC.replace(/## Goals[^]*?### G2/, "## Specification\nReturn the absolute value.\n## Goals\n### G2"));
 const oracle = fs.readFileSync(path.join(root,"law.mjs"),"utf8");
 write("law.mjs", "import fs from 'node:fs'; if(fs.existsSync('temporary/fail')) { console.log('G2.C1 FAIL'); process.exit(0); }\n"+oracle);
 step("define");ok("draft","contract");
 ok("law","G2.C1","--check","node law.mjs","--files","law.mjs");
 ok("baseline","G2.C1");ok("advance","LOOP");step("build");ok("shot");
 write("add.mjs",module("a + b","Math.abs(x)"));
 ok("run","--","node --check add.mjs");ok("ratchet");ok("advance","GATE");step("gate");
 ok("recipe","E2E","--cmd","node law.mjs","--artifacts","stdout","single public operation");
 const args = ["run","--shared-gate","one operation tested by the complete oracle","--suite-command"];
 refused(/identical/, ...args,"node other.mjs","--","node --check add.mjs");
 const run = [...args,"node law.mjs","--","node --check add.mjs"];
 assert.match(ok(...run), /Fresh shared gate evidence/);
 const {gate,runs}=state();
 assert.equal(gate.e2e.log,gate.suite.log);
 assert.equal(gate.e2e.log,runs.at(-1).sharedGate.log);
 assert.ok(gate.laws);
 assert.equal(JSON.parse(ok("metrics","--json")).tests.files,1);
 write("temporary/fail","control");
 assert.match(ok(...run),/Shared gate needs every passing assertion/);
 for(const k of ["laws","e2e","suite"])assert.equal(state().gate[k],null);
 fs.unlinkSync(path.join(root,"temporary/fail"));
 step("correct control");
 assert.match(ok(...run),/Fresh shared gate evidence/);
 const seat = {model:"root",effort:"medium"};
 write(".bridgecode/engine/roles.json",JSON.stringify({roles:{reviewer:[seat,seat]}}));
 const request = key => /call (\w+) \(reviewer\)/.exec(ok("call","reviewer","--key",key))[1];
 const stale=request("A"),second=request("B"),first=request("A");
 assert.equal(state().calls[stale].replacedBy,first);
 assert.equal(state().calls[second].replacedBy,undefined);
 assert.equal(state().calls[first].replacedBy,undefined);
 const reply=STEP+"\n```json\n"+JSON.stringify({verdicts:[{id:"G2.C1",verdict:"MET",evidence:"absolute value",counterfeit:"constant",boundary:"zero",case:""}],fixes:[],rubric:[],ambiguities:[],optional:[]})+"\n```\n";
 for(const id of [first,second])write("temporary/demo/runs/"+id+"/out.md",reply);
 ok("judge","--call",second);
 assert.equal(state().gate.review,null);
 refused(/already judged/,"judge","--call",second);
 write("temporary/demo/runs/"+first+"/out.md",reply.replace('"MET"','"UNVERIFIED"').replace('"case":""','"case":"unobserved input"'));
 ok("judge","--call",first);
 assert.deepEqual(state().gate.review.calls,[first,second]);
 assert.deepEqual(state().gate.review.met,[]);
 assert.match(ok("status"),/REVIEW SCOPE .*G2.C1/);
 const a=request("A"),b=request("B");
 for(const id of [a,b]){
   write("temporary/demo/runs/"+id+"/out.md",reply);
   ok("judge","--call",id);
 }
 assert.deepEqual(state().gate.review.met,["G2.C1"]);
 write("unexpected.json","[]");
 refused(/unexpected.json/, ...run);
 ok("advance","LOOP","--why","retain a required new file");
 assert.equal(state().state,"LOOP");
});

test("legacy specification preview preserves criteria and refuses conflicting sources",async()=>{
 const {mergeSpecification,parseRubric,checkMemoryShape}=await import("../engine/engine.mjs");
 const spec="TOKENS_USED: ~0\n## Intent\nExact arithmetic\n## Inputs\n## Behaviour\n## Outputs\n## Constraints\n## Directions\n## Open decisions\n";
 const merged=mergeSpecification(RUBRIC,spec);
 assert.deepEqual(parseRubric(merged).crit,parseRubric(RUBRIC).crit);
 assert.deepEqual(checkMemoryShape("agentic/rubric.md",merged),[]);
 assert.match(parseRubric(merged).specification,/Exact arithmetic/);
 assert.notEqual(parseRubric(merged).hash,parseRubric(RUBRIC).hash);
 assert.throws(()=>mergeSpecification(merged,spec));
 assert.throws(()=>mergeSpecification(RUBRIC,spec.replace("## Inputs","## Missing")));
});

test("Git staging errors cannot record drafts or lock baselines", t => {
 const {root, ok, refused, write, state, step}=repo(t);
 ok("init","KNOWN_SOLUTION","demo","staging");
 write("agentic/rubric.md",RUBRIC);
 step("define");
 assert.match(ok("status"),/Execution shell/);
 const locked = (...args) => {
   write(".git/index.lock","busy");
   try { refused(/Git staging failed.*index.lock/is,...args); }
   finally { fs.unlinkSync(path.join(root,".git/index.lock")); }
 };
 locked("draft","first draft");
 assert.ok(!state().drafted);
 ok("draft","first draft");
 ok("law","G2.C1","--check","node law.mjs","--files","law.mjs");
 locked("baseline","G2.C1");
 assert.ok(!state().laws["G2.C1"].lock);
 ok("baseline","G2.C1");
 assert.ok(state().laws["G2.C1"].lock);
 write(".bridgecode/roles.override.json","\uFEFF"+JSON.stringify({reviewer:{model:"test-bom"}}));
 assert.match(ok("status"),/test-bom/);
 const id=/call (\w+) /.exec(ok("call","builder-dynamic","--ids","G2.C1"))[1];
 const folder="temporary/demo/runs/"+id+"/";
 assert.match(fs.readFileSync(path.join(root,folder,"packet.md"),"utf8"),/Execution shell/);
 write(folder+"out.md","first reply");
 ok("check","--call",id);
 write(folder+"out.md",STEP);
 ok("check","--call",id);
 const attempts=state().calls[id].attempts;
 assert.equal(attempts.length,2);
 assert.equal(fs.readFileSync(path.join(root,attempts[0].file),"utf8"),"first reply");
 assert.equal(attempts[1].stepback,"ok");
});

test("a mutant in a file absent at BEST is refused before the check runs", t => {
 const {root, ok, refused, write, state, step}=repo(t);
 ok("init","KNOWN_SOLUTION","demo","mutant");
 write("agentic/rubric.md",RUBRIC); step("define"); ok("draft","first draft");
 ok("law","G2.C1","--check","node law.mjs","--files","law.mjs");
 write("helper.mjs","export const broken = true;\n");
 const runs=state().runs.length;
 refused(/not at BEST: helper\.mjs.*--without helper\.mjs/s,"baseline","G2.C1","--mutant","new helper broken","--mutant-files","helper.mjs");
 assert.equal(state().runs.length,runs);
 assert.equal(fs.readFileSync(path.join(root,"helper.mjs"),"utf8"),"export const broken = true;\n");
 assert.ok(!state().laws["G2.C1"].lock);
});

test("a failed e2e goal run cannot be waived at the same gate", t => {
 const {ok, refused, step, write}=repo(t);
 ok("init","KNOWN_SOLUTION","demo","waive");
 write("agentic/rubric.md",RUBRIC.replace(/## Goals[^]*?### G2/,"## Goals\n### G2")); step("define"); ok("draft","first draft");
 ok("law","G2.C1","--check","node law.mjs","--files","law.mjs"); ok("baseline","G2.C1"); ok("advance","LOOP");
 step("build"); ok("shot"); write("add.mjs",module("a + b","Math.abs(x)"));
 ok("run","--","node --check add.mjs"); ok("ratchet");
 ok("advance","GATE"); step("gate");
 ok("recipe","E2E","--cmd","node -e 'process.exit(1)'","--artifacts","stdout","the whole product");
 ok("run","--e2e");
 refused(/e2e goal run failed at this gate/,"gate","waive-e2e","no e2e possible");
 assert.match(ok("advance","LOOP"),/LOOP/);
 step("loop repair"); ok("advance","GATE"); step("gate again");
 ok("gate","waive-e2e","no e2e possible at this gate");
});
