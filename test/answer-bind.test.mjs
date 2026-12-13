import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fixture, PACKAGE_ROOT } from "./helpers.mjs";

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
 const root = await fixture(t, "bc-answer-bind-");
 fs.cpSync(path.join(PACKAGE_ROOT, "engine"), path.join(root, ".bridgecode/engine"), { recursive: true });
 fs.mkdirSync(path.join(root, "agentic"));
 fs.writeFileSync(path.join(root, "agentic/rubric.md"), "TOKENS_USED: ~1\n## Goals\n## Drop\n## Vetoes\n## Backlog\n");
 const git = (...args) => execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@localhost", ...args], { cwd: root });
 git("init", "-q", "-b", "main");
 git("commit", "-qm", "base", "--allow-empty");
 const run = (args, input, expected = 0) => {
  const r = spawnSync(process.execPath, [".bridgecode/engine/engine.mjs", ...args], {
   cwd: root, input, encoding: "utf8", windowsHide: true, timeout: 30000
  });
  if (r.error) throw r.error;
  assert.equal(r.status, expected, args.join(" ") + "\n" + r.stdout + r.stderr);
  return r.stdout + r.stderr;
 };
 const log = () => fs.readFileSync(path.join(root, "agentic/tasks/demo/log.jsonl"), "utf8")
  .trim().split(/\r?\n/).map(line => JSON.parse(line));
 const steps = () => log().filter(entry => entry.ev === "stepback");
 run(["init", "KNOWN_SOLUTION", "demo", "page title"]);
 const header = run(["card", "stepback"]).split(/\r?\n/).find(line => line.startsWith("STEP BACK ·"));
 assert.ok(header);
 const text = header + body;
 run(["stepback"], text);
 assert.equal(steps().length, 1);
 return { root, run, text, log, steps };
}

test("RT2 a label quoted inside another field is not taken as that field", async t => {
 const { root, run, text } = await project(t);
 const first = text.replace("the title appears in the page", "DONE status ends with: `next: -`.");
 const second = first.replace("- Next: verify the page", "- Next: suite rerun, e2e, reviewer.");
 const savedNext = () => JSON.parse(fs.readFileSync(path.join(root, "agentic/tasks/demo/state.json"), "utf8")).stepFields.Next;
 run(["stepback"], first);
 assert.equal(savedNext(), "verify the page");
 run(["stepback"], second);
 assert.equal(savedNext(), "suite rerun, e2e, reviewer.");
 assert.match(run(["status"]), /UNCHANGED STEP BACK: Problem, Cause\/class, Real property \(/);
 assert.match(run(["stepback"], second, 2), /UNCHANGED STEP BACK: Problem, Cause\/class, Real property, Next/);
});

test("G22.C2 an identical step back is refused naming all four unchanged fields", async t => {
 const { run, text, steps } = await project(t);
 const out = run(["stepback"], text, 2);
 for (const field of ["Problem", "Cause/class", "Real property", "Next"]) assert.ok(out.includes(field), out);
 run(["stepback"], text.replace("Local: none", "Local: use the project stylesheet"), 2);
 assert.equal(steps().length, 1);
});

test("G22.C2 an override records the repeated step back and its reason in the log", async t => {
 const { run, text, log, steps } = await project(t);
 const reason = "The external service recovered and the same check must run again";
 const before = log().length;
 run(["stepback", "--override", reason], text);
 assert.equal(steps().length, 2);
 assert.ok(JSON.stringify(log().slice(before)).includes(reason), "override reason missing from log.jsonl");
});

test("G22.C2 changing just one compared field permits a step back", async t => {
 const { run, text, steps } = await project(t);
 let current = text;
 for (const field of ["Problem (the whole)", "Cause/class", "Real property", "Next"]) {
  current = current.replace(field + ": ", field + ": revised ");
  run(["stepback"], current);
  assert.equal(steps().at(-1).text.trim(), current.trim());
 }
 assert.equal(steps().length, 5);
});
