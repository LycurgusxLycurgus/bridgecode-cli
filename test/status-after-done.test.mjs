import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fixture, PACKAGE_ROOT } from "./helpers.mjs";

// G19.C4: with no active task, the refusal names the last finished task; it stays a refusal, which the app and the hook read as no task.
test("G19.C4 the no-active-task refusal names the last finished task", async (t) => {
  const root = await fixture(t, "bc-status-after-done-");
  fs.cpSync(path.join(PACKAGE_ROOT, "engine"), path.join(root, ".bridgecode/engine"), { recursive: true });
  fs.mkdirSync(path.join(root, "agentic"));
  fs.writeFileSync(path.join(root, "agentic/rubric.md"), "TOKENS_USED: ~1\n## Goals\n## Drop\n## Vetoes\n## Backlog\n");
  const git = (...args) => execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@localhost", ...args], { cwd: root });
  git("init", "-q", "-b", "main");
  git("commit", "-qm", "base", "--allow-empty");
  const run = (...args) => spawnSync(process.execPath, [".bridgecode/engine/engine.mjs", ...args], { cwd: root, encoding: "utf8", windowsHide: true, timeout: 30000 });
  assert.equal(run("init", "KNOWN_SOLUTION", "demo", "page title").status, 0);
  const statePath = path.join(root, "agentic/tasks/demo/state.json");
  fs.writeFileSync(statePath, JSON.stringify({ ...JSON.parse(fs.readFileSync(statePath, "utf8")), state: "DONE" }));
  git("checkout", "-q", "main");

  for (const args of [["status", "--line"], ["status"], ["report"], ["shot"]]) {
    const r = run(...args);
    assert.notEqual(r.status, 0, args.join(" "));
    assert.match(r.stdout + r.stderr, /no active task/, args.join(" "));
    assert.match(r.stdout + r.stderr, /last finished task: BRIDGECODE demo .*DONE.*status --task demo/, args.join(" "));
  }
});

test("RT1 the refusal names the task that finished last, not the one saved last", async (t) => {
  const root = await fixture(t, "bc-status-after-note-");
  fs.cpSync(path.join(PACKAGE_ROOT, "engine"), path.join(root, ".bridgecode/engine"), { recursive: true });
  fs.mkdirSync(path.join(root, "agentic"));
  fs.writeFileSync(path.join(root, "agentic/rubric.md"), "TOKENS_USED: ~1\n## Goals\n## Drop\n## Vetoes\n## Backlog\n");
  const git = (...args) => execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@localhost", ...args], { cwd: root });
  git("init", "-q", "-b", "main");
  git("commit", "-qm", "base", "--allow-empty");
  const run = (...args) => spawnSync(process.execPath, [".bridgecode/engine/engine.mjs", ...args], { cwd: root, encoding: "utf8", windowsHide: true, timeout: 30000 });

  for (const [slug, state, time] of [["a", "DONE", "2026-01-01T00:00:00.000Z"], ["b", "STOPPED", "2026-01-02T00:00:00.000Z"]]) {
    const init = run("init", "KNOWN_SOLUTION", slug, "page title");
    assert.equal(init.status, 0, init.stderr);
    const dir = path.join(root, "agentic/tasks", slug);
    const statePath = path.join(dir, "state.json");
    fs.writeFileSync(statePath, JSON.stringify({ ...JSON.parse(fs.readFileSync(statePath, "utf8")), state }));
    fs.appendFileSync(path.join(dir, "log.jsonl"), JSON.stringify({ ev: "advance", to: state, t: time }) + "\n");
    git("checkout", "-q", "main");
  }

  const note = run("note", "--task", "a", "follow-up");
  assert.equal(note.status, 0, note.stderr);
  const result = run("status", "--line");
  assert.notEqual(result.status, 0);
  assert.match(result.stdout + result.stderr, /last finished task: BRIDGECODE b .*STOPPED.*status --task b/);
});
