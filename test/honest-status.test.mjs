import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test, { after, before } from "node:test";
import { fixture, PACKAGE_ROOT } from "./helpers.mjs";

const STEP = `
- Problem (the whole): the sum must be correct
- Cause/class: the function subtracts
- Default practices:
  - Remove first: replace subtraction
  - The whole, not the detail: all integer pairs
  - The goal, not the measure: print the sum
  - The decision's kind: deterministic
  - The source, not memory: the rubric
  - Great capabilities: one module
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

// The two copies share the fixture's public key. Only the test holds the signing key.
const keys = crypto.generateKeyPairSync("ed25519");

function project(root) {
 const write = (file, text) => fs.writeFileSync(path.join(root, file), text);
 const record = "agentic/tasks/demo/state.json";
 const state = () => JSON.parse(fs.readFileSync(path.join(root, record), "utf8"));
 const run = (...args) => {
  const input = args[0] === "turn" || args[0] === "stepback" ? args.pop() : undefined;
  const r = spawnSync(process.execPath, [".bridgecode/engine/engine.mjs", ...args], { cwd: root, encoding: "utf8", input });
  if (r.error) throw r.error;
  return { code: r.status, out: r.stdout + r.stderr };
 };
 const ok = (...args) => {
  const r = run(...args);
  assert.equal(r.code, 0, args.join(" ") + "\n" + r.out);
  return r.out;
 };
 const line = () => ok("status", "--line").trimEnd();
 const step = next => {
  const header = ok("card", "stepback").split(/\r?\n/).find(l => l.startsWith("STEP BACK ·"));
  const text = header + STEP.replace(/^- Next:.*/m, "- Next: " + next);
  ok("stepback", text);
  ok("block", "check the sum");
  return text;
 };
 const reply = (n, decision, words) => {
  // Match the app's receipt for the open question before recording the user's turn.
  const { slug, questions } = state();
  const q = questions.find(x => x.answer === null);
  const binding = `question:${q.n}@${q.t}`, candidate = null, text = words.slice(0, 20000);
  const payload = Buffer.from(JSON.stringify([slug, binding, candidate, text]));
  const sig = crypto.sign(null, payload, keys.privateKey).toString("base64");
  const digest = crypto.createHash("sha256").update(words).digest("hex").slice(0, 16);
  const dir = path.join("temporary", slug, "receipts");
  fs.mkdirSync(path.join(root, dir), { recursive: true });
  write(path.join(dir, digest + ".json"), JSON.stringify({ task: slug, binding, candidate, text, sig }));
  ok("turn", words);
  ok("answer", "--q", String(n), decision, "--quote", words);
  return line();
 };
 return { write, record, state, run, ok, line, step, reply };
}

// Capture each observation before asserting it so one wrong next action cannot mask the rest.
const seen = {};
before(async () => {
 const root = await fixture({ after }, "bc-status-");
 const git = (...args) => execFileSync("git", args, { cwd: root });
 const { write, record, state, run, ok, line, step, reply } = project(root);
 fs.cpSync(path.join(PACKAGE_ROOT, "engine"), path.join(root, ".bridgecode/engine"), { recursive: true });
 write(".bridgecode/receipt-key.pem", keys.publicKey.export({ type: "spki", format: "pem" }));
 fs.mkdirSync(path.join(root, "agentic"));
 const empty = "TOKENS_USED: ~1\n## Goals\n## Drop\n## Vetoes\n## Backlog\n";
 write("agentic/rubric.md", empty);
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
 ok("recipe", "G1", "--cmd", "node goal.mjs", "--files", "add.mjs,goal.mjs", "--assert", "G1.C1", "test the sum");
 ok("advance", "LOOP");
 step("run the failing suite");
 // Fail before opening a shot, so an already-open shot cannot explain the refusal.
 ok("run", "--kind", "suite", "--", "exit 1");
 assert.equal(state().runs.at(-1).exit, 1);
 seen.shot = run("shot");
 step("open the repair shot");
 ok("shot");
 write("add.mjs", "export const add = (a,b) => a+b;\n");
 ok("run", "--", "exit 1");
 assert.equal(state().runs.at(-1).exit, 1);
 seen.run = run("run", "--", "node --check add.mjs");
 seen.ratchet = run("ratchet");
 step("verify the repaired sum");
 ok("run", "--", "node --check add.mjs");
 ok("run", "--goal");
 ok("ratchet");
 step("enter the gate");
 ok("advance", "GATE");
 const review = step("review the sum");
 ok("run", "--kind", "suite", "--", "node goal.mjs");
 ok("gate", "waive-e2e", "only the fixture module");
 const id = /call (\w+) \(reviewer\)/.exec(ok("call", "reviewer"))[1];
 const verdict = { id: "G1.C1", verdict: "MET", evidence: "2+3 gives 5", counterfeit: "subtraction", boundary: "zero", case: "" };
 const result = { verdicts: [verdict], fixes: [], rubric: [], ambiguities: [], optional: [] };
 write(`temporary/demo/runs/${id}/out.md`, review + "\n```json\n" + JSON.stringify(result) + "\n```\n");
 ok("judge", "--call", id);
 ok("gate", "consolidate", "one function");
 ok("gate", "condense", "no backlog");
 ok("advance", "ACCEPT");
 seen.accept = state();
 seen.question = line();

 const copy = await fixture({ after }, "bc-decline-");
 fs.cpSync(root, copy, { recursive: true });
 const decline = project(copy);
 seen["no-but"] = decline.reply(1, "no-but", "no, but revise the report");
 decline.ok("question", "--kind", "accept", "Accept the revised report and merge?");
 seen.no = decline.reply(2, "no", "no");
 seen["yes-but"] = reply(1, "yes-but", "yes, but revise the report");
 ok("question", "--kind", "accept", "Accept the revised report and merge?");
 seen.yes = reply(2, "yes", "yes");
 ok("advance", "DONE");
 const done = state();
 assert.equal(done.state, "DONE");
 seen.done = line();
 for (const terminal of ["DONE", "STOPPED"]) {
  write(record, JSON.stringify({ ...done, state: terminal, needStep: "ACCEPT opens" }));
  seen[terminal] = line();
 }
});

for (const command of ["shot", "run", "ratchet"]) {
 test(`G19.C1 failed LOOP run requires a full step back before ${command}`, () => {
  assert.equal(seen[command].code, 2, seen[command].out);
  assert.match(seen[command].out, /^REFUSED: .*full step back/im);
 });
}
test("G19.C1 entering ACCEPT sets no pending step", () => {
 assert.equal(seen.accept.state, "ACCEPT");
 assert.ok(!seen.accept.needStep && !seen.accept.needBlock, seen.accept.needStep);
});
test("G19.C1 ACCEPT next asks the open acceptance question", () => {
 assert.match(seen.question, /next: .*(ask.*(accept|question 1)|accept this.*merge|answer --q 1)/i);
});
for (const decision of ["yes-but", "no-but"]) {
 test(`G19.C1 ${decision} next says to revise and ask again`, () => {
  assert.match(seen[decision], /next: .*(revis.*(ask|question)|ask.*revis)/i);
 });
}
test("G19.C1 no next advances LOOP", () => assert.match(seen.no, /next: .*advance LOOP/));
test("G19.C1 yes next advances DONE", () => assert.match(seen.yes, /next: .*advance DONE/));
test("G19.C1 DONE ends with next: -", () => assert.match(seen.done, /next: -$/));
for (const terminal of ["DONE", "STOPPED"]) {
 test(`G19.C1 saved ${terminal} ignores a stale pending step`, () => {
  assert.match(seen[terminal], new RegExp(terminal + ".*next: -$"));
 });
}
