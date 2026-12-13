import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import { once } from "node:events";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fixture, PACKAGE_ROOT } from "./helpers.mjs";

const record = "agentic/tasks/demo/state.json";
const body = `
- Problem (the whole): the page needs a title
- Cause/class: missing markup
- Default practices:
  - Remove first: one title
  - The whole, not the detail: the page
  - The goal, not the measure: read the title
  - The decision's kind: deterministic
  - The source, not memory: the rubric
  - Great capabilities: one file
- Real property: the title appears in the page
- Core specialists:
  - best-agent: check the title
  - bertram-gilfoyle: one page
  - tony-stark: run the check
  - signal (cheapest first): read the file
- Full specialists:
  - Not used: taste, design, writing, copywriting, imagegen, monoprompting, distillation, memory: no such work
- Local: none
- Objection: styling is outside scope
- Next: verify the page
`;

async function project(t) {
 const root = await fixture(t, "bc-save-");
 const write = (file, text) => fs.writeFileSync(path.join(root, file), text);
 const read = file => fs.readFileSync(path.join(root, file), "utf8");
 const state = () => JSON.parse(read(record));
 const run = (...args) => {
  const r = spawnSync(process.execPath, [".bridgecode/engine/engine.mjs", ...args], {
   cwd: root, encoding: "utf8", windowsHide: true, timeout: 30000
  });
  if (r.error) throw r.error;
  return { code: r.status, out: r.stdout + r.stderr };
 };
 const ok = (...args) => {
  const r = run(...args);
  assert.equal(r.code, 0, args.join(" ") + "\n" + r.out);
  return r.out;
 };
 const step = () => {
  const header = ok("card", "stepback").split(/\r?\n/).find(l => l.startsWith("STEP BACK ·"));
  write(".git/step.md", header + body);
  ok("stepback", "--file", ".git/step.md");
  ok("block", "verify the page");
 };
 const git = (...args) => execFileSync("git", args, { cwd: root });
 fs.cpSync(path.join(PACKAGE_ROOT, "engine"), path.join(root, ".bridgecode/engine"), { recursive: true });
 fs.mkdirSync(path.join(root, "agentic"));
 const empty = "TOKENS_USED: ~1\n## Goals\n## Drop\n## Vetoes\n## Backlog\n";
 write("agentic/rubric.md", empty);
 write("index.html", "<title>Demo</title>\n");
 write("check.cjs", 'console.log(require("node:fs").readFileSync("index.html","utf8").includes("<title>Demo</title>") ? "G1.C1 PASS" : "G1.C1 FAIL");\n');
 git("init", "-q", "-b", "main");
 git("config", "user.name", "fixture");
 git("config", "user.email", "fixture@localhost");
 git("config", "core.autocrlf", "false");
 git("add", "-A");
 git("commit", "-qm", "base");
 ok("init", "KNOWN_SOLUTION", "demo", "page title");
 write("agentic/rubric.md", empty.replace("## Drop", `### G1 Page title
- G1.C1 | CORE | tags: | the page title is Demo | scope: index.html | unsupported: styling | evidence: the check reads the title
## Drop`));
 ok("draft", "page title");
 const recipe = () => ok("recipe", "G1", "--cmd", "node check.cjs", "--assert", "G1.C1", "--files", "index.html,check.cjs", "verify title");
 return { root, read, write, state, run, ok, step, recipe };
}

// FileShare.ReadWrite allows the fallback write but deliberately omits Delete.
// The handle stays open until the CLI exits, independent of startup or retry timing.
async function withReader(root, save) {
 const reader = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", `
  $ErrorActionPreference = 'Stop'
  $handle = [System.IO.File]::Open((Join-Path $PWD '${record}'), 'Open', 'Read', 'ReadWrite')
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

for (const command of ["block", "judge", "advance"]) {
 test(`G21.C1 ${command} saves while a Windows reader denies delete sharing`, { skip: process.platform !== "win32" }, async t => {
  const { root, ok, write, read, step, state, recipe } = await project(t);
  recipe();
  step();
  let id;
  if (command === "judge") {
   id = /call (\w+) \(reviewer\)/.exec(ok("call", "reviewer"))[1];
   const verdict = { id: "G1.C1", verdict: "MET", evidence: "page title is Demo", counterfeit: "body text", boundary: "empty title", case: "" };
   const reply = { verdicts: [verdict], fixes: [], rubric: [], ambiguities: [], optional: [] };
   write(`temporary/demo/runs/${id}/out.md`, read(".git/step.md") + "\n```json\n" + JSON.stringify(reply) + "\n```\n");
  }
  ok("note", "preserve the earlier save");
  await withReader(root, () => {
   if (command === "block") ok("block", "read the final title");
   if (command === "judge") ok("judge", "--call", id);
   if (command === "advance") ok("advance", "LOOP");
  });
  const saved = state();
  assert.equal(saved.notes.at(-1), "preserve the earlier save");
  if (command === "block") assert.equal(saved.block.text, "read the final title");
  if (command === "judge") {
   assert.ok(saved.calls[id].judged);
   assert.ok(saved.est.includes("G1.C1"));
  }
  if (command === "advance") assert.equal(saved.state, "LOOP");
 });
}

test("G21.C2 DEFINE cannot advance to LOOP until its step back is recorded", async t => {
 const { run, ok, step, state, recipe } = await project(t);
 recipe(); // All other DEFINE prerequisites are met.
 assert.equal(state().needStep, "DEFINE opens");
 const result = run("advance", "LOOP");
 assert.equal(result.code, 2, result.out);
 assert.match(result.out, /^REFUSED: .*step back/im);
 assert.match(result.out, /DEFINE opens/i);
 assert.equal(state().state, "DEFINE");
 step();
 ok("advance", "LOOP");
 assert.equal(state().state, "LOOP");
});

test("G21.C2 REDEFINE remains available while DEFINE owes a step back", async t => {
 const { ok, state } = await project(t);
 assert.ok(state().needStep);
 ok("advance", "REDEFINE", "--why", "the requested title changed");
 assert.equal(state().state, "REDEFINE");
});

test("G21.C2 STOPPED remains available with the user's yes while a step back is owed", async t => {
 const { root, write, ok, state } = await project(t);
 ok("question", "--kind", "stop", "Stop this task?");
 const { slug, questions: [q] } = state();
 const keys = crypto.generateKeyPairSync("ed25519");
 write(".bridgecode/receipt-key.pem", keys.publicKey.export({ type: "spki", format: "pem" }));
 const binding = `question:${q.n}@${q.t}`, text = "yes, stop this task", candidate = null;
 const sig = crypto.sign(null, Buffer.from(JSON.stringify([slug, binding, candidate, text])), keys.privateKey).toString("base64");
 const digest = crypto.createHash("sha256").update(text).digest("hex").slice(0, 16);
 const dir = path.join("temporary", slug, "receipts");
 fs.mkdirSync(path.join(root, dir), { recursive: true });
 write(path.join(dir, digest + ".json"), JSON.stringify({ task: slug, binding, candidate, text, sig }));
 const turn = spawnSync(process.execPath, [".bridgecode/engine/engine.mjs", "turn"], { cwd: root, encoding: "utf8", input: text });
 assert.equal(turn.status, 0, turn.stderr);
 ok("answer", "--q", String(q.n), "yes", "--quote", text);
 assert.ok(state().needStep);
 ok("advance", "STOPPED");
 assert.equal(state().state, "STOPPED");
});

for (const goal of ["G1", "E2E"]) {
 test(`G21.C3 ${goal} lists recorded files and warns about the split check.cjs argument`, async t => {
  const { ok, state } = await project(t);
  const flags = goal === "G1" ? ["--assert", "G1.C1"] : [];
  const out = ok("recipe", goal, "--cmd", "node check.cjs", ...flags, "--files", "index.html", "check.cjs", "verify title");
  const recipe = state().recipes[goal];
  assert.deepEqual(recipe.files, ["index.html"]);
  assert.equal(recipe.why, "check.cjs verify title");
  assert.match(out, /files[^\n]*index\.html/i);
  assert.match(out, /warn[^\n]*check\.cjs|check\.cjs[^\n]*warn/i);
 });
}

test("G21.C4 a bad recall regex logs one unexpected error and recall ERROR finds it", async t => {
 const { read, run, ok } = await project(t);
 const events = () => read("agentic/tasks/demo/log.jsonl").trimEnd().split("\n").map(line => JSON.parse(line));
 const start = events().length;
 const result = run("recall", "[");
 assert.notEqual(result.code, 0);
 assert.match(result.out, /Invalid regular expression/i);
 const added = events().slice(start).filter(e => e.ev === "error");
 const recalled = ok("recall", "ERROR");
 assert.equal(added.length, 1);
 assert.equal(added[0].cmd, "recall");
 const first = result.out.split(/\r?\n/).find(line => /Invalid regular expression/i.test(line));
 const message = first.slice(first.search(/Invalid regular expression/i));
 assert.ok(Object.values(added[0]).some(value => String(value).includes(message)), JSON.stringify(added));
 assert.match(recalled, /ERROR/i);
 assert.ok(recalled.includes(message), recalled);
});
