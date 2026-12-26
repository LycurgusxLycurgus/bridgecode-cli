import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { run } from "../src/cli.mjs";
import { installBridgecode } from "../src/install.mjs";
import { inspectInstallation } from "../src/doctor.mjs";
import { fixture, PACKAGE_ROOT, read } from "./helpers.mjs";
// The real upgrade: the 4.6.6 CLI, taken from its tag, installs the exp edition with both extensions and starts a
// task with its own engine; this CLI updates it to fusion in place and the task continues after migrate.
const VERSION = JSON.parse(fs.readFileSync(path.join(PACKAGE_ROOT, "package.json"), "utf8")).version;
const PERM = "Bash(codex exec:*)";
const json = (root, p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));

function checkout(tag, dir) { // the tag's files through git's object store: reads only, never the work tree or the index
  const git = (args, input) => execFileSync("git", ["-c", "safe.directory=*", "-C", PACKAGE_ROOT, ...args], { input, maxBuffer: 1 << 28 });
  const entries = git(["ls-tree", "-r", "-z", tag]).toString("utf8").split("\0").filter(Boolean).map((e) => { const [meta, p] = e.split("\t"); return { sha: meta.split(" ")[2], p }; });
  const out = git(["cat-file", "--batch"], entries.map((e) => e.sha).join("\n") + "\n");
  let at = 0;
  for (const e of entries) {
    const nl = out.indexOf(10, at), size = Number(out.subarray(at, nl).toString().split(" ")[2]);
    const file = path.join(dir, e.p); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, out.subarray(nl + 1, nl + 1 + size));
    at = nl + 1 + size + 1;
  }
}
const hasTag = (tag) => spawnSync("git", ["-c", "safe.directory=*", "-C", PACKAGE_ROOT, "rev-parse", "-q", "--verify", `refs/tags/${tag}`]).status === 0;

test("a real 4.6.6 exp installation with an active task updates to fusion in place, and the task continues after migrate", async (t) => {
  if (!hasTag("v4.6.6")) return t.skip("No v4.6.6 tag in this checkout");
  const old = await fixture(t, "bc-466-cli-"), root = await fixture(t, "bc-466-project-");
  checkout("v4.6.6", old);
  assert.equal(json(old, "package.json").version, "4.6.6");
  const node = (args, cwd = root, input) => spawnSync(process.execPath, args, { cwd, input, encoding: "utf8", windowsHide: true, timeout: 120000 });
  const git = (...args) => execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@localhost", "-c", "core.autocrlf=false", ...args], { cwd: root });
  git("init", "-q", "-b", "main");
  fs.writeFileSync(path.join(root, "README.md"), "# Product\n");
  git("add", "-A"); git("commit", "-qm", "base");

  const installed = node([path.join(old, "bin/bridgecode.mjs"), "install", "--project", root, "--edition", "exp", "--extension", "cloop:town", "--extension", "cheapgpt:cheap"]);
  assert.equal(installed.status, 0, installed.stdout + installed.stderr);
  const before = json(root, ".bridgecode/installation.json");
  assert.deepEqual([before.version, before.edition, before.permission?.added], ["4.6.6", "exp", true]);
  git("add", "-A"); git("commit", "-qm", "Bridgecode 4.6.6");
  const begun = node([".bridgecode/engine/engine.mjs", "init", "KNOWN_SOLUTION", "demo", "started on 4.6.6"]);
  assert.equal(begun.status, 0, begun.stdout + begun.stderr);
  assert.equal(node([".bridgecode/engine/engine.mjs", "note", "kept across the update"]).status, 0);
  const task = json(root, "agentic/tasks/demo/state.json"), log = fs.readFileSync(path.join(root, "agentic/tasks/demo/log.jsonl"), "utf8");
  assert.equal(task.version, "4.6.6");
  const settings = json(root, ".claude/settings.json");

  const dry = await run(["update", "--project", root, "--dry-run"]);
  assert.equal(dry.code, 0, dry.output); assert.match(dry.output, /Edition renamed/);
  assert.deepEqual(json(root, ".bridgecode/installation.json"), before, "a dry run writes nothing");
  const done = await run(["update", "--project", root]);
  assert.equal(done.code, 0, done.output);
  assert.match(done.output, /Edition renamed/);

  const after = json(root, ".bridgecode/installation.json");
  assert.deepEqual([after.version, after.edition, after.migratedFrom], [VERSION, "fusion", { edition: "exp", version: "4.6.6" }]);
  assert.deepEqual(after.extensions.map((e) => e.id), before.extensions.map((e) => e.id));
  assert.deepEqual([after.hooksEnabled, after.permission], [before.hooksEnabled, before.permission]);
  const now = json(root, ".claude/settings.json");
  assert.ok(now.permissions.allow.includes(PERM));
  assert.deepEqual(Object.keys(now.hooks).sort(), Object.keys(settings.hooks).sort());
  const roles = json(root, ".bridgecode/engine/roles.json");
  assert.equal(roles.edition, "fusion");
  assert.match(await read(root, "CLAUDE.md"), new RegExp(`version="${VERSION.replaceAll(".", "\\.")}"[\\s\\S]*Edition: \\*\\*fusion\\*\\*`));
  const doctor = await inspectInstallation({ project: root, packageRoot: PACKAGE_ROOT });
  assert.equal(doctor.ok, true, JSON.stringify(doctor.checks.filter((c) => !c.ok)));
  assert.equal(doctor.edition, "fusion");
  assert.deepEqual(json(root, "agentic/tasks/demo/state.json"), task, "update never touches task records");
  assert.equal(fs.readFileSync(path.join(root, "agentic/tasks/demo/log.jsonl"), "utf8"), log);

  const status = node([".bridgecode/engine/engine.mjs", "status"]);
  assert.equal(status.status, 2); assert.match(status.stderr, /4\.6\.6 record: .*migrate --task demo/);
  const migrated = node([".bridgecode/engine/engine.mjs", "migrate", "--task", "demo"]);
  assert.equal(migrated.status, 0, migrated.stdout + migrated.stderr);
  assert.match(migrated.stdout, /migrated demo from 4\.6\.6: DEFINE/);
  const continued = json(root, "agentic/tasks/demo/state.json");
  assert.deepEqual([continued.version, continued.migratedFrom], [VERSION, "4.6.6"]);
  for (const k of ["state", "best", "base", "notes", "est", "questions", "startBranch"]) assert.deepEqual(continued[k], task[k], k);
  assert.deepEqual(json(root, "agentic/tasks/demo/state-4.6.6.json"), task);
  assert.equal(node([".bridgecode/engine/engine.mjs", "status"]).status, 0);

  // The updated hook reports fusion and the task, and records the prompt in the continued task.
  const hook = node([".claude/hooks/bridgecode-turn.mjs"], root, JSON.stringify({ hook_event_name: "UserPromptSubmit", cwd: root, prompt: "carry on" }));
  assert.equal(hook.status, 0, hook.stderr);
  const context = JSON.parse(hook.stdout).hookSpecificOutput.additionalContext;
  assert.ok(context.startsWith(`BRIDGECODE ${VERSION} (fusion) ACTIVE`)); assert.match(context, /Active task: BRIDGECODE demo/);
  assert.match(fs.readFileSync(path.join(root, "agentic/tasks/demo/log.jsonl"), "utf8"), /"ev":"prompt"[^\n]*"text":"carry on"/);

  // A second update changes nothing and keeps the rename recorded once.
  const again = await run(["update", "--project", root]);
  assert.equal(again.code, 0, again.output); assert.doesNotMatch(again.output, /Edition renamed/);
  assert.deepEqual(json(root, ".bridgecode/installation.json").migratedFrom, { edition: "exp", version: "4.6.6" });
});

test("--edition exp installs fusion, its former name", async (t) => {
  const root = await fixture(t);
  const r = await installBridgecode({ project: root, packageRoot: PACKAGE_ROOT, edition: "exp", extensions: ["cloop:town"] });
  assert.equal(r.verified, true);
  const m = json(root, ".bridgecode/installation.json");
  assert.deepEqual([m.edition, m.migratedFrom, m.permission?.added], ["fusion", undefined, true]);
  assert.equal(json(root, ".bridgecode/engine/roles.json").edition, "fusion");
  await assert.rejects(installBridgecode({ project: root, packageRoot: PACKAGE_ROOT, edition: "nope" }), /use codex, claude or fusion; exp is the former name of fusion/);
});
