import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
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

function sandbox(t) {
 let root = fs.mkdtempSync(path.join(os.tmpdir(), "bc-engine-")); t.after(() => fs.rmSync(root, { recursive: true, force: true }));
 const sh = (c, a, input, env) => { const r = spawnSync(c, a, { cwd: root, encoding: "utf8", input, env: env ? { ...process.env, ...env } : process.env }); return { code: r.status, out: (r.stdout || "") + (r.stderr || "") }; };
 const git = (...a) => sh("git", ["-c", "user.name=t", "-c", "user.email=t@localhost", "-c", "core.autocrlf=false", ...a]);
 const write = (p, s) => { fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true }); fs.writeFileSync(path.join(root, p), s); };
 fs.cpSync(path.join(PACKAGE_ROOT,"engine"),path.join(root,".bridgecode/engine"),{recursive:true});
 write("agentic/rubric.md", "TOKENS_USED: ~1\n## Goals\n## Drop\n## Vetoes\n## Backlog\n"); write("add.mjs", module("0", "x")); write("other.mjs", "export const other = 1;\n"); write(".gitignore", "node_modules\n");
 write("g1.mjs", 'import { add } from "./add.mjs";\nconsole.log(add(2,3)===5 ? "G1.C1 PASS" : "G1.C1 FAIL");\nconsole.log("greeting: hello friend");\n');
 write("law.mjs", 'import { abs } from "./add.mjs";\nconsole.log([-3,0,4].every(x=>abs(x)>=0) ? "G2.C1 PASS" : "G2.C1 FAIL");\n');

 git("init", "-q", "-b", "main"); git("config", "core.autocrlf", "false"); git("config","user.name","walk"); git("config","user.email","walk@localhost"); git("add", "-A"); git("commit", "-q", "-m", "base");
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
 return { root, setRoot: p=>root=p, E, ok, refused, step, write, git, state, head };
}
const read = p => fs.readFileSync(path.join(PACKAGE_ROOT,p),"utf8");
const results = new Map();
const cleanup = [];
let refusal = "";
function check(n, fn) {
  try { fn(); results.set(n,"PASS G24.C"+n); }
  catch (err) { results.set(n,"FAIL G24.C"+n+" "+err.message.replace(/\s+/g," ").slice(0,500)); }
}

try {
  const config = ".bridgecode/config.json";
  const engine = "shipped/engine/engine.mjs";
  const installed = read("engine/engine.mjs");
  const warning = /warning: the shipped engine shipped\/engine\/engine.mjs differs from the installed .bridgecode\/engine\/engine.mjs; sync the install/;
  function setup(mode) {
    const r = sandbox({after: fn => cleanup.push(fn)});
    const {write, git, ok, step, refused} = r;
    write(engine,mode === "equal" ? installed : installed+"\n");
    if (mode !== "absent") write(config, JSON.stringify({packageRoot:"shipped"}));
    write("probe.mjs",'import fs from "node:fs"; if(fs.existsSync("temporary/silent")) console.log("   "); else await import("./g1.mjs");');
    git("add","-A"); git("commit","-qm","probe");
    ok("init","KNOWN_SOLUTION","demo","fixture");
    refusal = refused(/step back/i,"advance","LOOP");
    write("agentic/rubric.md",RUBRIC);
    step("define"); ok("draft","first draft");
    ok("recipe","G1","--cmd","node probe.mjs","--artifacts","stdout","--files","add.mjs,g1.mjs,probe.mjs","--assert","G1.C1","--field","G1.C2=the greeting line","addition");
    ok("law","G2.C1","--check","node law.mjs","--files","law.mjs","--covers","add.mjs");
    ok("baseline","G2.C1"); ok("advance","LOOP");
    return r;
  }
  const reverts = ["absent","equal","different"].map(mode=>{
    const {step,ok}=setup(mode);
    step(mode); ok("shot");
    return ok("revert","exercise drift","--close");
  });
  const {root,setRoot,ok,refused,step,write,git,state,head}=setup("different");
  const cheap = () => ok("run","--","node --check add.mjs");
  step("build"); ok("shot"); write("add.mjs",module("a+b","Math.abs(x)"));
  cheap();
  write("temporary/silent","");
  const silent = ok("run","--goal");
  const noCredit = refused(/goal run/i,"ratchet");
  refused(/goal run/i,"judge","G1.C2","MET","no greeting");
  fs.unlinkSync(path.join(root,"temporary/silent"));
  const loud = ok("run","--goal");
  ok("judge","G1.C2","MET","hello friend");
  const ratchet = ok("ratchet");
  check(5,()=>{
    for (const out of reverts.slice(0,2)) assert.doesNotMatch(out,/warning: the shipped engine/);
    assert.match(reverts[2],warning); assert.match(ratchet,warning);
  });
  ok("advance","GATE"); step("gate"); cheap();
  ok("run","--kind","suite","--","node g1.mjs");
  ok("recipe","E2E","--cmd","node probe.mjs","--artifacts","stdout","whole product");
  write("temporary/silent","");
  const emptyE2E = ok("run","--e2e"), credit = state().gate.e2e;
  fs.unlinkSync(path.join(root,"temporary/silent")); ok("run","--e2e");
  check(2,()=>{
    for(const out of [silent,emptyE2E]) assert.match(out,/not evidence: the run printed nothing/);
    assert.match(noCredit,/goal run/i); assert.match(loud,/G1.C1 PASS/);
    assert.ok(!credit && state().gate.e2e && state().est.includes("G1.C1"));
  });
  ok("gate","consolidate","nothing obsolete"); ok("gate","condense","fixture");
  function review(verdicts) {
    const call = /call (\w+) \(reviewer\)/.exec(ok("call","reviewer"))[1];
    const reply = state().calls[call].ids.map(id=>({id,verdict:verdicts[id] || "MET",case:verdicts[id]?"probe unavailable or output wrong":"",evidence:"goal output",counterfeit:"constant",boundary:"zero"}));
    write("temporary/demo/runs/"+call+"/out.md",STEP+"\n```json\n"+JSON.stringify({verdicts:reply,fixes:[],rubric:[],ambiguities:[],optional:[]})+"\n```\n");
    assert.match(ok("check","--call",call),/ OK:/);
    ok("judge","--call",call);
  }
  function fork(name, action) {
    const clone = fs.mkdtempSync(path.join(os.tmpdir(),"bc-"+name+"-"));
    cleanup.push(()=>fs.rmSync(clone,{recursive:true,force:true}));
    fs.cpSync(root,clone,{recursive:true});
    const original = root;
    try { setRoot(clone); action(clone); } finally { setRoot(original); }
  }
  fork("mixed",()=>{
    review({"G1.C1":"UNVERIFIED","G1.C2":"NOT_MET"});
    assert.ok(state().est.includes("G1.C1") && !state().est.includes("G1.C2"));
  });
  review({"G1.C1":"UNVERIFIED"});
  const pending = state(), scope = ok("status");
  refused(/reviewer.*G1.C1/,"advance","ACCEPT");
  review({}); ok("advance","ACCEPT");
  check(1,()=>{
    assert.ok(pending.est.includes("G1.C1") && !pending.failCount["G1.C1"] && !pending.regressions && !pending.gate.failed);
    assert.match(scope,/REVIEW SCOPE \(computed\): G1.C1\s*\n/);
    assert.equal(state().state,"ACCEPT");
  });
  ok("turn",{input:"yes"}); ok("answer","--q","1","yes","--quote","yes");
  const best = state().best;
  check(4,()=>{
    fork("dirty",(clone)=>{
      const file = path.join(clone,"agentic/rubric.md");
      const edited = fs.readFileSync(file,"utf8")+"\nGate edit\n";
      fs.writeFileSync(file,edited);
      assert.ok(ok("advance","DONE").includes("merged: main fast-forwarded to"));
      assert.equal(git("rev-parse","main").out.trim(),best);
      assert.equal(fs.readFileSync(file,"utf8"),edited);
      assert.equal(git("branch","--show-current").out.trim(),"bc/demo");
    });
    fork("occupied",()=>{
      const other = fs.mkdtempSync(path.join(os.tmpdir(),"bc-worktree-"));
      cleanup.push(()=>fs.rmSync(other,{recursive:true,force:true}));
      const before = git("rev-parse","main").out.trim();
      assert.equal(git("worktree","add",other,"main").code,0);
      assert.ok(ok("advance","DONE").includes("merge by hand: git checkout main && git merge --ff-only "+best));
      assert.equal(git("rev-parse","main").out.trim(),before);
      assert.equal(state().state,"DONE");
    });
    fork("unrecorded",(clone)=>{
      const file = path.join(clone,"agentic/tasks/demo/state.json"), read = () => JSON.parse(fs.readFileSync(file,"utf8")), s = read(); delete s.startBranch; fs.writeFileSync(file, JSON.stringify(s));
      const before = git("rev-parse","main").out.trim();
      assert.ok(ok("advance","DONE").includes("merge by hand (no starting branch was recorded): git checkout <your branch> && git merge --ff-only "+best));
      assert.equal(git("rev-parse","main").out.trim(),before); assert.equal(read().state,"DONE");
    });
    fork("diverged",()=>{
      git("checkout","main"); git("commit","--allow-empty","-qm","other"); const moved = head(); git("checkout","bc/demo");
      assert.ok(ok("advance","DONE").includes("merge by hand: git checkout main && git merge --ff-only "+best));
      assert.equal(git("rev-parse","main").out.trim(),moved); assert.equal(state().state,"DONE");
    });
    assert.ok(ok("advance","DONE").includes("merged: main fast-forwarded to "+best.slice(0,7)+" (still on bc/demo)"));
    assert.equal(git("rev-parse","main").out.trim(),best);
    assert.equal(git("branch","--show-current").out.trim(),"bc/demo");
    assert.match(ok("status","--line"),/DONE/);
  });
  check(6,()=>{
    ok("init","KNOWN_SOLUTION","next","check inheritance");
    assert.match(ok("status"),/G2.C1 locked/);
    const next = JSON.parse(fs.readFileSync(path.join(root,"agentic/tasks/next/state.json")));
    assert.deepEqual(next.laws["G2.C1"],state().laws["G2.C1"]);
    step("exercise the inherited law");
    write("add.mjs",module("a+b","x"));
    assert.match(cheap(),/G2.C1 FAIL/);
  });
} catch(err) {
  for (const n of [1,2,4,5,6]) if (!results.has(n)) check(n,()=>{throw err;});
} finally { for (const fn of cleanup) fn(); }

for(const n of [1,2,4,5,6]) {
  console.log(results.get(n));
  if(results.get(n).startsWith("FAIL")) process.exitCode=1;
}
const line = (p,match) => console.log(p,read(p).split(/\r?\n/).find(l=>l.toLowerCase().includes(match.toLowerCase())) || "missing");
console.log("STEPBACK-TEXT:");
for(const name of ["stepback","define","loop","redefine"]) line("engine/cards/"+name+".md","record the full step back");
console.log(refusal.trim());
const policies=["claude/CLAUDE","codex/AGENTS","fusion/CLAUDE"].map(p=>"editions/"+p+".md");
console.log("FINAL-LINES:");
for(const p of policies) line(p,"Routed.");
console.log("CONTINUE-TEXT:");
for(const p of policies) line(p,"Keep working until");
line("engine/cards/define.md","A run recipe exercises");
line("engine/cards/gate.md","After UNVERIFIED");
