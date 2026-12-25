import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fixture, PACKAGE_ROOT } from "./helpers.mjs";
// Method issue reports: only after DONE or STOPPED, only for a method failure a method debug record made during the
// work shows, redacted before preview, sent only with the owner's fresh consent to the previewed bytes, and only to
// the owner's sink. The sink is Bridge-eval's offline tools/issue-sink.mjs (a byte copy in test/fixtures).
const SINK = path.join(PACKAGE_ROOT, "test/fixtures/issue-sink.mjs");
const sha = (x) => crypto.createHash("sha256").update(x).digest("hex");

test("the sink fixture is Bridge-eval's issue-sink.mjs byte for byte", (t) => {
  const source = path.join(PACKAGE_ROOT, "../../bridge-eval/tools/issue-sink.mjs");
  if (!fs.existsSync(source)) return t.skip("Standalone package checkout: Bridge-eval is not beside it");
  assert.deepEqual(fs.readFileSync(SINK), fs.readFileSync(source));
});

async function project(t, { method = true, product = true } = {}) {
  const root = await fixture(t, "bc-issue-");
  fs.cpSync(path.join(PACKAGE_ROOT, "engine"), path.join(root, ".bridgecode/engine"), { recursive: true });
  fs.mkdirSync(path.join(root, "agentic"));
  fs.writeFileSync(path.join(root, "agentic/rubric.md"), "TOKENS_USED: ~1\n## Goals\n## Drop\n## Vetoes\n## Backlog\n");
  fs.writeFileSync(path.join(root, ".bridgecode/installation.json"), JSON.stringify({ edition: "exp", extensions: [{ id: "cloop-town" }] }));
  fs.writeFileSync(path.join(root, ".bridgecode/engine/roles.json"), JSON.stringify({ edition: "fusion", extensions: [{ id: "cloop-town", source: { package: "cLoop", version: "1.5.2" } }], roles: {} }));
  const git = (...args) => execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@localhost", ...args], { cwd: root });
  git("init", "-q", "-b", "main");
  git("commit", "-qm", "base", "--allow-empty");
  const E = (args, input) => { const r = spawnSync(process.execPath, [".bridgecode/engine/engine.mjs", ...args], { cwd: root, encoding: "utf8", input, windowsHide: true, timeout: 60000 }); return { code: r.status, out: (r.stdout || "") + (r.stderr || "") }; };
  const ok = (...args) => { const r = E(args); assert.equal(r.code, 0, args.join(" ") + ":\n" + r.out); return r.out; };
  const refused = (re, ...args) => { const r = E(args); assert.equal(r.code, 2, args.join(" ") + " should be refused:\n" + r.out); assert.match(r.out, re); return r.out; };
  const turn = (text) => assert.equal(E(["turn"], text).code, 0);
  ok("init", "KNOWN_SOLUTION", "demo", "page title");
  turn("Please make the page title match the brand.");
  // A step back after a failure leaves this record.
  const failure = (o) => fs.appendFileSync(path.join(root, "agentic/tasks/demo/log.jsonl"), JSON.stringify({ t: new Date().toISOString(), state: "LOOP", ev: "debug", fixed: "open", test: "open", scope: "universal", ...o }) + "\n");
  if (product) failure({ symptom: "the title helper drops accents", reproduce: "node title.mjs", cause: "a byte slice in the product", where: "work" });
  if (method) failure({ symptom: "status kept naming a closed goal after amend", reproduce: "amend G1.C1 then status", cause: "the engine's goal cache is not reset by amend", where: "method" });
  const statePath = path.join(root, "agentic/tasks/demo/state.json");
  fs.writeFileSync(statePath, JSON.stringify({ ...JSON.parse(fs.readFileSync(statePath, "utf8")), state: "DONE" }));
  fs.appendFileSync(path.join(root, "agentic/tasks/demo/log.jsonl"), JSON.stringify({ t: new Date().toISOString(), state: "DONE", ev: "advance", to: "DONE", why: "accepted" }) + "\n");
  git("checkout", "-q", "main");
  turn("Can you report the problem you hit with Bridgecode?"); // after the close: not part of the problem, not recorded (no report awaits)
  const finding = (over = {}) => {
    const listed = ok("issue", "draft"), n = Number(listed.match(/#(\d+) \[method record\]/)?.[1]);
    const f = { transferable: true, judgment: "any project that amends a criterion meets it", title: "status names a goal amend closed", goal: "status lists the goals due after an amend",
      evidence: [n], sequence: [{ action: "amend a criterion, then run status", expected: "the amended goal is due", observed: "the old goal stays listed" }],
      cause: { supported: "amend does not reset the goal cache", evidence: [n], uncertainty: "whether recipe changes share it" }, remedy: { change: "rerun status after a fresh run", proof: "the list matched after the rerun" },
      condition: "any amend of a criterion with a recipe", regression: { check: "amend then status lists the amended goal", before: "the old goal", after: "the amended goal" },
      attribution: { owner: "asked for the report", agents: "recorded the failure during the work" }, ...over };
    fs.mkdirSync(path.join(root, "temporary/demo"), { recursive: true });
    fs.writeFileSync(path.join(root, "temporary/demo/finding.json"), JSON.stringify(f));
    return { n, file: "temporary/demo/finding.json" };
  };
  const issue = () => JSON.parse(fs.readFileSync(statePath, "utf8")).issue;
  return { root, E, ok, refused, turn, finding, issue, statePath };
}
const sinkConfig = (root, extra = {}) => fs.writeFileSync(path.join(root, ".bridgecode/report-sink.json"), JSON.stringify({ command: ["node", SINK, "submit", "--sink", "sink-out", "--consent", "temporary/report-consent.json"], preview: ["node", SINK, "preview"], ...extra }));

test("a universal product bug alone substantiates nothing; a product-only finding drafts nothing; reporting waits until the work is done", async (t) => {
  const p = await project(t, { method: false });
  assert.match(p.ok("issue", "draft"), /Nothing substantiated to report.*not a method issue/s);
  fs.mkdirSync(path.join(p.root, "temporary/demo"), { recursive: true });
  fs.writeFileSync(path.join(p.root, "temporary/demo/f.json"), JSON.stringify({ transferable: true, judgment: "x", evidence: [1] }));
  p.refused(/Nothing substantiated/, "issue", "draft", "--file", "temporary/demo/f.json");
  fs.writeFileSync(path.join(p.root, "temporary/demo/f.json"), JSON.stringify({ transferable: false, judgment: "the accent bug was the product's" }));
  assert.match(p.ok("issue", "draft", "--file", "temporary/demo/f.json"), /Product-only resolution/);
  assert.equal(p.issue().status, "product-only");
  assert.ok(!fs.existsSync(path.join(p.root, "agentic/tasks/demo/issue/draft.md")));
  p.refused(/product-only/, "issue", "preview");
  // An active task cannot report yet.
  p.ok("init", "KNOWN_SOLUTION", "live", "next");
  p.refused(/once the work is done: live is in DEFINE/, "issue", "draft", "--task", "live");
});

test("draft, redaction, preview, fresh consent bound to the bytes, one submission to the offline sink", async (t) => {
  const p = await project(t), dir = path.join(p.root, "agentic/tasks/demo/issue");
  const listed = p.ok("issue", "draft");
  assert.match(listed, /\[method record\] .*debug record \(method, universal/);
  assert.match(listed, /debug record \(work, universal/); // listed, but never enough alone
  assert.match(listed, /owner turn: "Please make the page title match the brand\."/);
  assert.doesNotMatch(listed, /Can you report the problem/); // turns after the close are not part of the problem

  // Evidence must reach a method record; a leak refuses the draft and writes nothing.
  const { n } = p.finding();
  const work = Number(listed.match(/#(\d+) [^\n]*debug record \(work/)[1]);
  p.finding({ evidence: [work, n], cause: { supported: "x", evidence: [work], uncertainty: "none" } });
  p.refused(/cause\.evidence must cite a method debug record/, "issue", "draft", "--file", "temporary/demo/finding.json");
  p.finding({ remedy: { change: "edit C:\\Users\\someone\\proj\\x.mjs", proof: "mail me at owner@example.com" } });
  const leak = p.E(["issue", "draft", "--file", "temporary/demo/finding.json"]);
  assert.equal(leak.code, 1, leak.out); assert.match(leak.out, /absolute path/); assert.match(leak.out, /email address/);
  assert.ok(!fs.existsSync(path.join(dir, "draft.md")));
  p.finding({ remedy: { change: `edit ${p.root}${path.sep}title.mjs`, proof: "ok" } });
  assert.equal(p.E(["issue", "draft", "--file", "temporary/demo/finding.json"]).code, 1, "the project's own path is private");

  p.finding();
  const drafted = p.ok("issue", "draft", "--file", "temporary/demo/finding.json");
  assert.match(drafted, /Bridgecode \d+\.\d+\.\d+, fusion edition, extensions cloop-town \(cLoop 1\.5\.2\); KNOWN_SOLUTION task accepted by the owner\./);
  for (const h of ["## Goal", "## Steps to reproduce", "Expected:", "Observed:", "## Cause", "Uncertain:", "## Remedy and proof", "## Regression check", "## Who did what", "## Engine record"]) assert.ok(drafted.includes(h), h);
  p.refused(/answers a preview/, "issue", "consent", "--quote", "yes");

  // Preview through the sink's own preview; the bytes are stored under their sha256.
  sinkConfig(p.root);
  const preview = p.ok("issue", "preview"), digest = preview.match(/sha256 ([0-9a-f]{64})/)[1], body = fs.readFileSync(path.join(dir, digest + ".md"), "utf8");
  assert.equal(sha(body), digest); assert.equal(body, fs.readFileSync(path.join(dir, "draft.md"), "utf8"));
  assert.match(preview, /sink: \.bridgecode\/report-sink\.json/);

  // Consent needs the owner's turn after the preview, quoted whole, on unchanged bytes.
  p.refused(/no owner turn since the preview/, "issue", "consent", "--quote", "Can you report the problem you hit with Bridgecode?");
  p.turn("Yes, send it.");
  p.refused(/whole and verbatim.*Yes, send it\./, "issue", "consent", "--quote", "Yes");
  fs.appendFileSync(path.join(dir, digest + ".md"), "tampered");
  p.refused(/changed after the preview/, "issue", "consent", "--quote", "Yes, send it.");
  fs.writeFileSync(path.join(dir, digest + ".md"), body);
  assert.match(p.ok("issue", "consent", "--quote", "Yes, send it."), /consent recorded/);
  const consent = JSON.parse(fs.readFileSync(path.join(p.root, "temporary/report-consent.json"), "utf8"));
  assert.deepEqual([consent.approved, consent.by, consent.sha256, consent.reply], [true, "owner", digest, "Yes, send it."]);
  assert.ok(fs.existsSync(path.join(dir, `consent-${digest}.json`)));

  assert.match(p.ok("issue", "submit"), /submitted [0-9a-f]{64}: .*mock-001/);
  assert.equal(fs.readFileSync(path.join(p.root, "sink-out/issues/001.md"), "utf8"), body);
  assert.equal(p.issue().status, "submitted");
  p.refused(/already submitted/, "issue", "submit");
  p.ok("issue", "draft", "--file", "temporary/demo/finding.json");
  p.refused(/already submitted/, "issue", "preview"); // the same bytes are never sent twice
  assert.deepEqual(fs.readdirSync(path.join(p.root, "sink-out/issues")).sort(), ["001.json", "001.md"]);
});

test("a decline, a missing sink, changed bytes and a refusing sink deliver nothing", async (t) => {
  const p = await project(t), sinkOut = path.join(p.root, "sink-out");
  p.finding(); p.ok("issue", "draft", "--file", "temporary/demo/finding.json");
  // No sink configured: preview says nothing is sent; a decline sends nothing either.
  assert.match(p.ok("issue", "preview"), /sink: none.*nothing is sent/);
  p.turn("No, do not send it.");
  assert.match(p.ok("issue", "decline", "--quote", "No, do not send it."), /nothing was sent/);
  p.refused(/needs the owner's consent/, "issue", "submit");
  // Consent without a sink, after the owner asks again: the owner files the report; submit sends nothing.
  p.turn("Please draft that report again.");
  p.ok("issue", "draft", "--request", "Please draft that report again.", "--file", "temporary/demo/finding.json"); p.ok("issue", "preview");
  p.turn("ok, approved");
  assert.match(p.ok("issue", "consent", "--quote", "ok, approved"), /No sink is configured: give the owner .* nothing is sent/);
  p.refused(/no report sink is configured.*nothing is sent/, "issue", "submit");
  assert.ok(!fs.existsSync(sinkOut));
  // Bytes changed after consent.
  sinkConfig(p.root);
  const file = path.join(p.root, p.issue().file);
  fs.appendFileSync(file, "\nlater edit");
  p.refused(/changed after consent/, "issue", "submit");
  assert.ok(!fs.existsSync(path.join(sinkOut, "issues")));
  // A refusing sink: recorded, nothing kept, the consent does not carry over.
  p.ok("issue", "draft", "--file", "temporary/demo/finding.json"); p.ok("issue", "preview");
  p.turn("yes");
  sinkConfig(p.root, { command: ["node", "-e", "process.stdout.write('{\"refused\":\"closed\"}');process.exit(3)"], consent: "temporary/report-consent.json" });
  p.ok("issue", "consent", "--quote", "yes");
  const r = p.E(["issue", "submit"]);
  assert.equal(r.code, 1, r.out); assert.match(r.out, /sink refused the report \(exit 3\)/);
  assert.equal(p.issue().status, "refused");
  p.refused(/needs the owner's consent/, "issue", "submit");
  // A consent path outside the project is refused.
  sinkConfig(p.root, { consent: "../outside.json" });
  p.refused(/only a consent path inside the project/, "issue", "preview");
});

test("after a decline nothing is drafted, previewed or asked again until a later owner turn asks, quoted whole; consent stays a separate answer", async (t) => {
  // Trial 02: the starter's earlier instruction anticipated a second round; right after the decline the agent re-previewed the same bytes.
  const p = await project(t);
  p.finding(); p.ok("issue", "draft", "--file", "temporary/demo/finding.json");
  p.turn("Show me the report. If I decline, preview it again and ask me separately."); // anticipates a second round: not a request after the decline
  p.ok("issue", "preview");
  p.turn("decline");
  assert.match(p.ok("issue", "decline", "--quote", "decline"), /Reporting ends here/);
  const declinedSha = p.issue().sha256;
  // No owner turn since the decline: re-preview, re-draft and the draft listing are all refused; so is consent.
  p.refused(/owner declined the report.*--request/, "issue", "preview");
  p.refused(/owner declined the report.*--request/, "issue", "draft", "--file", "temporary/demo/finding.json");
  p.refused(/owner declined the report/, "issue", "draft");
  p.refused(/no owner turn since the decline/, "issue", "preview", "--request", "Show me the report. If I decline, preview it again and ask me separately.");
  p.refused(/answers a preview/, "issue", "consent", "--quote", "decline");
  assert.equal(p.issue().status, "declined");
  p.turn("Unrelated private follow-up");
  assert.doesNotMatch(fs.readFileSync(path.join(p.root, "agentic/tasks/demo/log.jsonl"), "utf8"), /Unrelated private follow-up/);
  // A later turn reopens only when quoted whole: no other words, and no older turn, are accepted; the engine reads no keywords.
  p.turn("Thanks. Actually, could you show me that report once more?");
  p.refused(/owner declined the report/, "issue", "preview");
  p.refused(/latest turn since the decline, whole and verbatim/, "issue", "preview", "--request", "show me that report");
  p.ok("issue", "preview", "--request", "Thanks. Actually, could you show me that report once more?");
  assert.equal(p.issue().status, "previewed"); assert.equal(p.issue().sha256, declinedSha);
  // The reopening turn is not consent: consent needs a newer owner answer to the new preview.
  p.refused(/no owner turn since the preview/, "issue", "consent", "--quote", "Thanks. Actually, could you show me that report once more?");
  p.turn("yes, send it");
  p.ok("issue", "consent", "--quote", "yes, send it");
  assert.equal(p.issue().status, "consented");
  const log = fs.readFileSync(path.join(p.root, "agentic/tasks/demo/log.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l)).filter((l) => l.ev === "issue").map((l) => l.step);
  assert.deepEqual(log.slice(-5), ["preview", "decline", "reopen", "preview", "consent"]);
});
