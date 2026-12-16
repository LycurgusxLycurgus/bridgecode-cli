# Changelog

## 4.6.5

Stable release. Consolidates the changes from the local evaluation build 12.

- The user's contract goes under `## Specification` at the top of `agentic/rubric.md`. `merge-spec` prints a reviewable merge of a legacy `agentic/spec.md` and changes no files. Changing the specification reopens established criteria.
- Gate evidence is reset on every rerun. The gate refuses runs and acceptance while HEAD differs from BEST or product files changed. Intended repairs go back through `advance LOOP --why`.
- `run --shared-gate` uses one fresh run for the E2E, full-suite and locked-law obligations, only when the three commands are identical. In the 108-case controlled trial, one shared run launched 108 CLI processes. Running the three identical gate obligations separately would launch 324, so the shared run launches 66.7% fewer. This is the only saving claimed. No overall time or cost saving is claimed.
- Two configured reviewers form a council. Each seat is judged once, and a disagreement leaves the criterion unverified.
- Git staging errors stop drafts, baselines and ratchets. Every checked delegate reply is kept, named by its digest. Metrics leave memory files untouched during GATE and ACCEPT. A UTF-8 BOM in `roles.override.json` is accepted.
- `baseline --mutant-files` refuses, before running anything, a file that does not exist at BEST. Restoring such a file used to fail after the check had run. The refusal suggests `--without` for new files.
- `gate waive-e2e` is refused once an e2e run has failed at the current gate. Repair the failure in LOOP instead.
- Releases: a stable tag publishes as the latest GitHub release and a prerelease tag stays a prerelease. Each release stays a draft until its tested archive downloads intact. The release notes are this file's section for the version.

## 4.6.4-exp-build-11 (iteration 11, experimental)

- Route tracked tasks by whether the solution is known. DEFINE records goal recipes and laws. LOOP checks open criteria and saves verified progress before GATE and ACCEPT.
- Record user decisions against a specific question and quoted reply.
- Generate the README diagram from the engine flow command and check it before release.
- Provide the tested CLI archive as a GitHub prerelease download.

## 4.6.1

A simpler, faster flow: fewer states, no needless rounds of approval, and what is decidable is decided by code when it is deterministic and by an independent judge when it is not. The states are DEFINE, EXPLORE, ONESHOT, LOOP, GATE, ACCEPT, CONDENSE and REDEFINE. Adoption is the start of DEFINE on code without memory. BREAK becomes the second rung of LOOP. There is one GATE, with the consolidation inside it, in place of the pre-release gate, CONSOLIDATE and the release gate. The user's decisions live in REDEFINE and ACCEPT, and the new `redefine` card holds the planner's re-plan. The outcomes are PASS, ADVANCED, STALLED and REGRESSION, which reverts to BEST and counts as STALLED; BLOCKED is gone. A contradiction is a CONFLICT and goes straight to REDEFINE. The ladder has three rungs: the root's step back, the loop-breakers', and the re-plan. The second re-plan without progress stops the task.

PREVENT is engine-enforced in every working state except ACCEPT. `flow.json` names each state's step back:
- full at DEFINE;
- small in EXPLORE and the one-shot;
- tiny on FOCUSED and small on FULL for loops, and the loop-breakers' at the second rung;
- tiny at GATE and CONDENSE;
- the re-plan at REDEFINE.

The one-block follows the step back. A full step back and its block carry into the next state when nothing was judged in between. The exit guard checks the prevent of the rung the entry opened on.

Changes to how the rubric, answers, verdicts and runs are handled:
- **The rubric freezes late.** It leaves DEFINE as a draft, and `draft "<reason>"` records each change. The engine freezes it once every required CORE criterion is established. `amend` is for typos only, and ACCEPT reports the finish-line diff against the first draft. Contradictions go to the user at DEFINE.
- **The engine reads the user's yes or no.** `question --yes <word> --no <word>` sets the question. `answer` takes no text: it reads the user's own reply from the prompts the hook recorded after the question. Any other reply gets a plain follow-up.
- **Reviewers reply in JSON.** The engine validates only the shape, and `check --call <id>` tests a reply before it is recorded. A failed reply is redispatched once, then replaced by a fresh call.
- **A run is tied to its tree.** Each run records the exact argv, the tree and the kept output. `run --before` needs the expected failure (`--expect`) and resolves the product under test from BEST. The passing control is the same argv on the current tree.

Fixes and additions:
- Reachability fixes:
  - a judged entry is over, so new runs and calls go to the next one;
  - a failed gate run sends the task back only while the entry is unjudged;
  - `run --before` refuses a command that names the main checkout instead of BEST's worktree.

  State writers share a lock, which a refusal releases.
- `.bridgecode/config.json` can declare a setup that runs in every checkout that produces evidence.
- The hook passes the session's permission mode. In plan mode, a writing delegate call is refused.
- `.bridgecode/roles.override.json` keeps project role overrides across updates; doctor reports one.
- Open calls are labelled returned, running, stalled or waiting.
- `clean` archives the task record, and `--help` is added.
- A test runs every command example in every card against the engine.

A task started by 4.6.0 is refused with the way out: finish it on 4.6.0, or `clean --force` it. Updates from 4.6.0 verify against a trusted snapshot (`legacy/4.6.0.json`), which carries its own install map. The README, the human guide and the generalists describe the new flow.

## 4.6.0

Bridgecode becomes a harness director with an engine. `.bridgecode/engine/engine.mjs` holds each FOCUSED or FULL task's state in `agentic/tasks/<slug>/`, walks it through `flow.json` (ADOPT, DEFINE, EXPLORE, ONESHOT, LOOP, BREAK, GATE, CONSOLIDATE, ASK, ACCEPT, CONDENSE), hands out a step card per state, runs the commands that count as evidence with their exit code and digest, writes delegate packets, and refuses any transition whose guard fails, naming the command that satisfies it. One features stage: FOCUSED builds in tiny loops in the target layout; FULL starts with a single-file one-shot that passes on CORE, then one next-shot loop judged on every required criterion. Every loop, shot and phase opens with PREVENT (the step back, tiny on FOCUSED and small on FULL, full in EXPLORE and for each loop-breaker, then the one-block); the engine refuses each working state's first work command until it is recorded. GATE has a pre-release kind on HEAD and a release kind on the frozen candidate, whose reviewer sees the consolidation diff. One outcome vocabulary (PASS, ADVANCED, STALLED, REGRESSION, BLOCKED) moves the task on a three-rung ladder: the root's first step back, the loop-breakers' full step back, and a re-define with the user, whose re-plan is shown in plain words with what differs from their comment and approved by any clear yes. BREAK with nothing left to fix is refused and names `advance GATE`. A task begun on the earlier two-stage flow migrates on load. When `.git` refuses the writes delegates need, the task moves to a separate store, `.bridgecode/git`, seeded from the checkout's history; `.git` is left untouched. Answers and approvals count only when the user's words appear in a prompt the hook recorded; a hand-edited task state is refused until `recover`.

The generalist is rewritten around the engine and inlines four core cards (best-agent, bertram-gilfoyle, tony-stark, signal 0.4). `loop-mechanics.md` dissolves into 22 step cards; `triggers.json` binds the other specialists to rubric tags, states, changed files and signals and routes them into each role's packet. Taste-bearing specialists ship empty defaults read from `agentic/default-styles.md`. The rubric's G0 Method criteria are retired in favour of the engine's guards.

Extensions are role data: `roles/<extension>-<profile>.json`, vendored from pinned cheapGPT 1.10.0 and cLoop 1.2.0 commits, resolved by the CLI into `.bridgecode/engine/roles.json` (not owned, rebuilt on every install and update). Extension Markdown and the `ACTIVE_EXTENSIONS:` line are removed. Standalone detection also covers `.cheapgpt/` and `.cloop/` folders; `install` prints the removal plan and exits 2, and `install --replace-standalones` removes exactly what the standalone installed, verifies it, and stops so the user chooses the extension. The hook passes each prompt to the engine and carries the task's status line; `metrics` delegates to the engine and writes the `TOKENS_USED` lines.

Distribution moves to GitHub: install from a clone of a `v4.6.0` tag; npm keeps versions up to 4.3.2 as a record. The README carries a flow diagram and ladder table generated from `flow.json`, with a drift test. Engine tests walk scripted tasks in disposable repositories and assert each of the 34 guards' refusals exactly once. 4.5.x was never released; updates come from 4.1.0–4.3.2.

## 4.3.2

Embed proportionate engineering and stable acceptance/relevance gates in shared research, planning, execution, review and condensation stages. Preserve supported-path correctness and safety while excluding speculative requirements and optional refinements.

Replace recursive review with a fresh same-model/same-effort first verdict, at most one coherent correction stage, and a terminal same-model/same-effort PASS/UNRESOLVED verdict. Recovery preserves the cycle budget; no third implementation reviewer or reviewer-driven correction pass. Update hook/guide wording and include the exact 4.3.1 migration snapshot.

## 4.3.1

Restore the explicit every-turn route and analysis-file pointer, with a first-block three-move Best-Agent decision brief before task work. Follow-ups update one temporary board; completion condenses durable knowledge and removes completed state while preserving unfinished work.

Remove the AGENTS.md size rejection. Updates transactionally transfer recognized repo rules into architecture.md as binding, initially unverified constraints, preserve existing memory, and retain unrelated AGENTS blocks after the core. Add the exact 4.3.0 migration snapshot alongside 4.1.0. Size diagnostics and installed-hook checks remain informational about host behavior.

## 4.3.0

A compact permanent core replaces the always-loaded multi-process payload. Six specialists load at their action boundaries. ROBUST pauses on unresolved user decisions or requested checkpoints; native question cards compare evidenced perspectives or minimal complementary amalgams. Direct frontend authorship retains three-reference design exploration, shared Taste, and real UI acceptance. One coordinated regression block and a fresh native same-model reviewer govern implemented work, with a persistent second-REPLAN stop.

Architecture memory now points to verified code, constraints, and regression protection. Causal defects are corrected in code, with architectural change when structurally warranted. Legacy rules remain temporarily visible and urgent until individually reconciled; schema-2 installation separates them from package-owned instructions.

CLI changes add bounded Codex heartbeat/compact hooks, exact canonical verification, complete ownership coverage, linked-path rejection, collision checks, clean obsolete-file retirement, projected dry-run verification, genuine no-op validation, journaled recovery, and exact-artifact release testing. Known 4.1.0 migrations are supported through a trusted snapshot. Live hook delivery and model compliance are not certified by installation.

## 4.1.0

Initial public CLI release with repo-local installation, bounded instruction blocks, legacy repo rules, dry-run, doctor, custom harness bootstraps, and checksum-based updates.
