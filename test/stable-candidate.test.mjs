import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { resolveExtensions } from "../src/extensions.mjs";
import { fixture, PACKAGE_ROOT } from "./helpers.mjs";

const engine = ".bridgecode/engine/engine.mjs";
const stepBody = `
- Problem (the whole): return the integer sum
- Cause/class: subtraction instead of addition
- Default practices:
  - Remove first: replace subtraction
  - The whole, not the detail: all integers
  - The goal, not the measure: print the sum
  - The decision's kind: deterministic
  - The source, not memory: the rubric
  - Great capabilities: one function
- Real property: two plus three gives five
- Core specialists:
  - best-agent: add integers
  - bertram-gilfoyle: one function
  - tony-stark: check the output
  - signal (cheapest first): syntax first
- Full specialists:
  - Not used: taste, design, writing, copywriting, imagegen, monoprompting, distillation, memory: no such work
- Local: none
- Objection: floats are out of scope
- Next: check the sum
`;

async function project(t, edition = "exp", extensions = []) {
 const root = await fixture(t, "bc-stable-");
 const read = file => fs.readFileSync(path.join(root, file), "utf8");
 const write = (file, text) => fs.writeFileSync(path.join(root, file), text);
 const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trimEnd();
 const state = () => JSON.parse(read("agentic/tasks/demo/state.json"));
 const run = (...args) => {
  const r = spawnSync(process.execPath, [engine, ...args], { cwd: root, encoding: "utf8" });
  if (r.error) throw r.error;
  return { code: r.status, out: r.stdout + r.stderr };
 };
 const ok = (...args) => {
  const r = run(...args);
  assert.equal(r.code, 0, args.join(" ") + "\n" + r.out);
  return r.out;
 };
 const step = next => {
  const header = ok("card", "stepback").split(/\r?\n/).find(l => l.startsWith("STEP BACK ·"));
  write(".git/step.md", header + stepBody.replace(/^- Next:.*/m, "- Next: " + next));
  ok("stepback", "--file", ".git/step.md");
  ok("block", "check the sum");
 };
 const review = () => {
  const id = /call (\w+) \(reviewer\)/.exec(ok("call", "reviewer"))[1];
  const verdicts = state().calls[id].ids.map(id => ({ id, verdict: "MET", evidence: "2+3 gives 5", counterfeit: "a constant", boundary: "zero", case: "" }));
  const result = { verdicts, fixes: [], rubric: [], ambiguities: [], optional: [] };
  write(`temporary/demo/runs/${id}/out.md`, read(".git/step.md") + "\n```json\n" + JSON.stringify(result) + "\n```\n");
  return id;
 };
 fs.cpSync(path.join(PACKAGE_ROOT, "engine"), path.join(root, ".bridgecode/engine"), { recursive: true });
 const { rolesJson } = resolveExtensions(edition, extensions, file => fs.readFileSync(path.join(PACKAGE_ROOT, file), "utf8"));
 write(".bridgecode/engine/roles.json", JSON.stringify(rolesJson));
 fs.mkdirSync(path.join(root, "agentic"));
 const empty = "TOKENS_USED: ~1\n## Goals\n## Drop\n## Vetoes\n## Backlog\n";
 write("agentic/rubric.md", empty);
 for (const name of ["spec", "architecture"]) write("agentic/" + name + ".md", "TOKENS_USED: ~1\n# Integer addition in a single module\n");
 write("add.mjs", "export const add = (a,b) => a-b;\n");
 write("goal.mjs", 'import { add } from "./add.mjs"; console.log(add(2,3) === 5 ? "G1.C1 PASS" : "G1.C1 FAIL");\n');
 git("init", "-q", "-b", "main");
 git("config", "user.name", "fixture");
 git("config", "user.email", "fixture@localhost");
 git("config", "core.autocrlf", "false");
 git("add", "-A");
 git("commit", "-qm", "base");
 ok("init", "KNOWN_SOLUTION", "demo", "check the sum");
 write("agentic/rubric.md", empty.replace("## Drop", `### G1 Adding works
- G1.C1 | CORE | tags: | add returns the sum | scope: integers | unsupported: floats | evidence: the goal run prints the result
## Drop`));
 step("draft the sum rubric");
 ok("draft", "sum");
 return { root, git, read, write, state, run, ok, step, review, rolesJson };
}

test("G20.C1 a long run retains a concurrent judgment, block and question", async t => {
 const { root, ok, review, write, state } = await project(t);
 const id = review();
 // Signal from inside the check, after the engine has loaded state. Allow slow CI
 // to finish the concurrent writes, with a bound if a process stalls.
 write(".git/slow.cjs", `const fs = require("node:fs");
 fs.writeFileSync(".git/ready", "");
 const start = Date.now();
 const timer = setInterval(() => {
  if (Date.now()-start < 3000 || (!fs.existsSync(".git/release") && Date.now()-start < 20000)) return;
  clearInterval(timer);
  fs.writeFileSync(".git/finished", "");
 }, 50);`);
 const command = "node .git/slow.cjs";
 const child = spawn(process.execPath, [engine, "run", "--", command], { cwd: root });
 let output = "";
 for (const stream of [child.stdout, child.stderr]) stream.on("data", data => { output += data; });
 const closed = once(child, "close");
 const exists = name => fs.existsSync(path.join(root, ".git", name));
 try {
  const deadline = Date.now() + 30000;
  while (!exists("ready") && child.exitCode === null && Date.now() < deadline) await sleep(25);
  assert.ok(exists("ready"), "check never started: " + output);
  ok("judge", "--call", id);
  ok("block", "keep this concurrent block");
  ok("question", "Keep the sum?");
  const during = state();
  assert.ok(during.calls[id].judged);
  assert.equal(during.block.text, "keep this concurrent block");
  assert.equal(during.questions.at(-1).text, "Keep the sum?");
  assert.ok(!exists("finished"), "the writes must overlap the running check");
 } finally {
  write(".git/release", "");
  await closed;
 }
 assert.equal(child.exitCode, 0, output);
 const saved = state();
 assert.ok(saved.runs.some(r => r.cmd === command && r.exit === 0), output);
 assert.deepEqual({
  judged: Boolean(saved.calls[id].judged), established: saved.est,
  block: saved.block.text, question: saved.questions.at(-1)?.text
 }, { judged: true, established: ["G1.C1"], block: "keep this concurrent block", question: "Keep the sum?" });
});

test("G20.C2 metrics defers tracked headers through review and writes them after judgment", async t => {
 const { ok, git, review, read, run, state } = await project(t);
 const id = review();
 const headers = () => ["rubric", "spec", "architecture"].map(f => read("agentic/" + f + ".md").split(/\r?\n/)[0]);
 const before = headers();
 assert.deepEqual(before, Array(3).fill("TOKENS_USED: ~1"));
 assert.equal(git("diff", "HEAD", "--name-only"), "");
 const message = ok("metrics");
 const changed = git("diff", "HEAD", "--name-only");
 const during = headers();
 const judge = run("judge", "--call", id);
 const judged = Boolean(state().calls[id].judged);
 if (judged) ok("metrics");
 assert.deepEqual({ changed, during, judged, code: judge.code },
  { changed: "", during: before, judged: true, code: 0 }, judge.out);
 assert.match(message, /(?=.*(?:header|TOKENS_USED))(?=.*(?:wait|defer|postpon|after))(?=.*(?:call|review))/is);
 headers().forEach((h,i) => { assert.match(h, /^TOKENS_USED: ~\d+$/); assert.notEqual(h, before[i]); });
});

for (const mode of ["off", "on"]) {
 test(`G20.C3 debug ${mode} records one recallable refusal with command and first line`, async t => {
  const { ok, run, read } = await project(t);
  ok("debug", mode);
  const log = () => read("agentic/tasks/demo/log.jsonl").trimEnd().split("\n").map(line => JSON.parse(line));
  const start = log().length;
  const refusal = run("advance", "DONE");
  assert.equal(refusal.code, 2);
  const first = refusal.out.split(/\r?\n/).find(l => l.startsWith("REFUSED:"));
  assert.ok(first, refusal.out);
  const events = log().slice(start);
  const recalled = ok("recall", "REFUSED");
  assert.equal(events.length, 1);
  const event = Object.values(events[0]).join(" ");
  assert.match(event, /\badvance\b/);
  assert.ok(event.includes(first.slice("REFUSED: ".length)), event);
  assert.match(recalled, /REFUSED/i);
  assert.ok(recalled.includes(first.slice("REFUSED: ".length)), recalled);
 });
}

function ratchet(p, law) {
 const { ok, step, write, read } = p;
 if (law) {
  write("agentic/rubric.md", read("agentic/rubric.md").replace("## Drop",
   "- G1.C2 | CORE | tags: law | zero plus n returns n | scope: integers | unsupported: floats | evidence: deterministic law check\n## Drop"));
  ok("draft", "zero identity");
  write("law.mjs", 'import { add } from "./add.mjs"; console.log(add(0,2) === 2 ? "G1.C2 PASS" : "G1.C2 FAIL");\n');
  ok("law", "G1.C2", "--check", "node law.mjs", "--files", "law.mjs", "--covers", "add.mjs");
  ok("baseline", "G1.C2");
 }
 ok("recipe", "G1", "--cmd", "node goal.mjs", "--files", "add.mjs,goal.mjs", "--assert", "G1.C1", "check the sum");
 ok("advance", "LOOP");
 step("open the repair shot");
 ok("shot");
 write("add.mjs", "export const add = (a,b) => a+b;\n");
 ok("run", "--", "node --check add.mjs");
 ok("run", "--goal");
 ok("ratchet");
}

for (const [label, edition, extensions] of [
 ["Codex root", "codex", ["cheapgpt-cheap"]],
 ["Claude root", "claude", ["cheapgpt-cheap"]],
 ["no recorded root", "exp", []]
]) {
 test(`G20.C4 draft, law and ratchet co-authors follow the roles record: ${label}`, async t => {
  const p = await project(t, edition, extensions);
  ratchet(p, true);
  const model = p.rolesJson.extensions[0]?.root.replace(/\s+\S+$/, "");
  const messages = p.git("log", "--reverse", "--format=%B%x00", "main..HEAD").split("\0").map(m => m.trim()).filter(Boolean);
  assert.deepEqual(messages.map(m => m.split(" ")[0]), ["Rubric", "Rubric", "Law", "Ratchet"]);
  for (const message of messages) {
   const trailers = message.match(/^Co-Authored-By:.*$/gim) || [];
   assert.equal(trailers.length, model ? 1 : 0, message);
   if (model) {
    const name = trailers[0].split(":")[1].split("<")[0].trim().replace(/^(Claude|Codex|OpenAI)\s+/i, "");
    assert.equal(name.replace(/\s+(low|medium|high|xhigh|max)$/i, "").toLowerCase(), model.toLowerCase(), message);
   }
  }
 });
}

test("G20.C5 status shows the planner spawn override, plain calls print it and app calls stay native", async t => {
 const { write, ok } = await project(t);
 // BridgecodeSpine decodes the last output line as EngineCall. Probe before
 // overriding the planner so a broken override cannot select its own expectation.
 const dispatch = output => {
  const line = output.trim().split(/\r?\n/).at(-1);
  if (!line.startsWith("{")) return null;
  const record = JSON.parse(line);
  for (const key of ["call", "role", "packet", "return", "model", "effort", "commit"]) {
   assert.equal(typeof record[key], "string", line);
  }
  assert.ok(record.worktree === null || typeof record.worktree === "string", line);
  return record;
 };
 const native = dispatch(ok("call", "planner"));
 write(".bridgecode/roles.override.json", JSON.stringify({ planner: { model: "gpt-6.1-sol", effort: "medium", spawn: "codex exec" } }));
 const status = ok("status");
 const call = ok("call", "planner");
 if (native) {
  const record = dispatch(call);
  assert.ok(record, call);
  assert.equal(record.call, /call (\w+) \(planner\)/.exec(call)[1]);
  assert.equal(record.role, "planner");
  assert.doesNotMatch(call, /^spawn:/m);
 } else {
  assert.match(call, /^spawn: .*\bcodex exec\b/m);
 }
 assert.match(status, /planner: .*via codex exec/);
});

test("G20.C6 GATE status and reviewer packet identify e2e and suite commands repeated from G1", async t => {
 const p = await project(t);
 ratchet(p, false);
 const { ok, step, review, read } = p;
 step("enter the gate");
 ok("advance", "GATE");
 step("run the end-to-end check and suite");
 ok("recipe", "E2E", "--cmd", "node goal.mjs", "--artifacts", "stdout", "the same walk");
 ok("run", "--e2e");
 ok("run", "--kind", "suite", "--", "node goal.mjs");
 const status = ok("status");
 const id = review();
 const packet = read(`temporary/demo/runs/${id}/packet.md`);
 const notes = text => ["e2e", "suite"].filter(kind => text.split("\n").some(line =>
  line.toLowerCase().includes(kind) && /\bG1\b/.test(line) && /same|repeat|duplicat|identical|matches|reuse/i.test(line)));
 const expected = ["e2e", "suite"];
 assert.deepEqual({ status: notes(status), packet: notes(packet) }, { status: expected, packet: expected });
});

test("G20.C6 judge card asks for a line on unchanged steps and repeated commands", () => {
 const card = fs.readFileSync(path.join(PACKAGE_ROOT, "engine/cards/judge.md"), "utf8");
 assert.match(card, /one line|a line (?:on|for|per)|line (?:each|per)/i);
 assert.match(card, /unchanged step back/i);
 assert.match(card, /(?:same|repeat\w*|duplicat\w*|identical) command/i);
});
