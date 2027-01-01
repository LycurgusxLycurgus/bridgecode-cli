import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { releaseKind, releaseNotes, releasePlan } from "../scripts/release-plan.mjs";
import { PACKAGE_ROOT } from "./helpers.mjs";

const read = file => readFileSync(path.join(PACKAGE_ROOT, file), "utf8");
const pkg = JSON.parse(read("package.json"));
const changelog = read("CHANGELOG.md");

test("stable and prerelease versions are told apart", () => {
  assert.equal(releaseKind("4.6.5"), "stable");
  assert.equal(releaseKind("4.6.4-exp-build-11"), "prerelease");
  assert.equal(releaseKind("5.0.0-rc.1"), "prerelease");
  assert.throws(() => releaseKind("4.6"), /Not a release version/);
});

test("the current version releases with its own changelog section as notes", () => {
  assert.throws(() => releasePlan("v0.0.0", pkg, changelog), /does not match/);
  const heading = changelog.split(/\r?\n/).find(line => line.startsWith(`## ${pkg.version} `) || line === `## ${pkg.version}`);
  if (heading?.includes("(candidate)")) return assert.throws(() => releasePlan(`v${pkg.version}`, pkg, changelog), /candidate/);
  const plan = releasePlan(`v${pkg.version}`, pkg, changelog);
  assert.equal(plan.kind, releaseKind(pkg.version));
  assert.ok(!plan.notes.startsWith("## "));
  assert.ok(!/^## /m.test(plan.notes), "notes stop at the next section");
});

test("4.6.5 notes carry the shared-gate saving with its scope", () => {
  const notes = releaseNotes(changelog, "4.6.5");
  assert.match(notes, /108-case controlled trial/);
  assert.match(notes, /launched 108 CLI processes/);
  assert.match(notes, /would launch 324/);
  assert.match(notes, /66\.7% fewer/);
  assert.match(notes, /This is the only saving claimed\. No overall time or cost saving is claimed\./);
});

test("candidate, missing, duplicate and empty sections are refused", () => {
  assert.throws(() => releaseNotes("## 1.0.0 (candidate)\n\n- x\n", "1.0.0"), /candidate/);
  assert.throws(() => releaseNotes("## 1.0.1\n\n- x\n", "1.0.0"), /exactly one/);
  assert.throws(() => releaseNotes("## 1.0.0\n- a\n## 1.0.0\n- b\n", "1.0.0"), /exactly one/);
  assert.throws(() => releaseNotes("## 1.0.0\n\n## 0.9.0\n- x\n", "1.0.0"), /empty/);
  assert.equal(releaseNotes("## 1.0.0-exp (experimental)\r\n\r\n- x\r\n", "1.0.0-exp"), "- x\n");
});
