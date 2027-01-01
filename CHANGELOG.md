# Changelog

## 4.6.12

### Close the conversation and pick up tomorrow

You spend an evening with your agent and decide a lot. The next day you open a new conversation and explain it all again, or find that it undid something you had agreed.

Now you say "continue". Your agent starts from what you asked for, what you settled and what is still pending. Every message you wrote is kept whole on your computer, so a limit you set last week still holds.

**[Update to Bridgecode 4.6.12](https://github.com/LycurgusxLycurgus/bridgecode-cli/blob/v4.6.12/README.md#update-an-existing-installation)**

### Correct it before it builds the wrong thing

Before changing anything, your agent tells you in three short lines what the result depends on, what still holds from before and how it will see that it works. If it misunderstood you, you can say so before it costs you an afternoon.

### Have someone else look before you do

An agent that reviews its own work tends to like it. In larger work, a fresh agent now looks at each phase and tries to show what is wrong. The look is quick when your agent is sure and thorough when it is not. What fails is repaired and looked at again. You are asked only when they cannot settle it.

### Explore an idea your way

When you have an idea and no clear direction, choose who explores it. Your agent can do it alone and bring you the result, or go turn by turn with you until you say build.

### Before you update

- If you use cheapGPT or cLoop, stay on 4.6.9 for now. This version removes extensions, and they will return redesigned.
- Finish any open task with the version you have. Your project memory stays where it is and still counts.
- Update in place, then start a fresh session.

### Changelog

- One short way of working for small and large requests.
- `agentic/goals.md` keeps your lasting limits, the open goal and what waits. Finished goals move to `agentic/done/`. Both are private to your computer.
- One engineering specialist replaces five, for hard decisions about how to build.
- After a change, your agent tries again only what the change could affect, and tells you what it carried over.
- You can search everything you ever asked for in the project.
- Goals close after four reviews, one for each phase. `review` prepares them.

## 4.6.9

### Get an answer the size of your problem

You ask for a small change. Your agent gives you a plan for a much bigger project. Now you have to work out which parts you actually need.

Your agent now asks of each part: what goes wrong without it? If the answer is nothing, it leaves the part out. What you need stays, and you get something you can use sooner.

**[Update to Bridgecode 4.6.9](https://github.com/LycurgusxLycurgus/bridgecode-cli/blob/v4.6.9/README.md#update-an-existing-installation)**

### Get an answer where Claude used to refuse

You ask for help and Claude refuses to answer. There was nothing wrong with your request. The way Bridgecode asked Claude to think about your goal could cause the refusal.

Now Claude thinks about what you really need and gets to work. You see what it understood in the result.

### Before you update

Update in place. Your rules, project memory and open tasks stay. For each open task, run `node .bridgecode/engine/engine.mjs migrate --task <slug>` once and continue where you left off. The way of working and the commands are the same as in 4.6.8.

In your project's memory you may see the word `proposed`. It marks something your agent chose and you have not confirmed yet.

### Are the answers better than the model's own?

| Answers fitted to the problem vs. the same model alone | 4.6.8 | 4.6.9 |
|---|---|---|
| Preferred | 14 of 16 | **16 of 16** |
| Clearly preferred | 9 of 16 | **11 of 16** |

**Preferred every time, up from 14 of 16.**

Two judges compared the answers without knowing which was which. We tested this one part of Bridgecode by itself, on two models, with one run for each answer.

### Changelog

- Your agent questions every rule, step and check that adds work.
- Claude can work toward your goal without first writing an analysis of it.
- Key points stand out, steps follow the order you need them in and important claims say what supports them.
- Sales copy explains why someone would choose what you offer and flags missing facts.
- Your agent writes and reviews prompts in one go and explains its choices. Ask to plan together if you prefer.
- Pages can use existing photos when the license allows it and readers need to see the real thing.
- Project notes separate your decisions from your agent's suggestions and open questions.
- When two working principles conflict, your agent has clearer guidance on which to follow.

## 4.6.8

### Ask for something ambitious and see it working sooner

You ask your agent for a page, a fix or a feature. It plans, tests, reviews and tests again, and you are still waiting to see the thing you asked for.

Now it builds first. Your agent sets a goal you would be glad to receive, builds as much of it as it can in one go, and uses it the way you will. Then it corrects what it sees.

**[Update to Bridgecode 4.6.8](https://github.com/LycurgusxLycurgus/bridgecode-cli/blob/v4.6.8/README.md#update-an-existing-installation)**

### Start without a questionnaire

Your agent now chooses the goals itself and shows them to you with the finished work. It stops to ask only when two readings of your request would lead to different products, or when a wrong choice would be serious or hard to undo.

If you prefer to shape the goals together first, just say so.

### Keep only the checks that earn their place

A project can end up with more checks than product. Before handing over, your agent now makes the work lean. It removes the checks that don't protect what your goal depends on, and keeps the cheapest one that would notice a real failure.

It also stops paying twice. If a slow run already showed something and nothing it depends on has changed, your agent needs a reason to repeat it.

### Let your project remember why

When a task teaches your project a rule, the rule now names the task it came from. Months later, your agent can look up what was tried, what happened and what you said, across every task in the project.

### Before you update

Update in place. Your rules, project memory and open tasks stay. For each open task, run `node .bridgecode/engine/engine.mjs migrate --task <slug>` once and continue where you left off.

The final gate is gone. Where you used to see `GATE`, you will see `CONSOLIDATE` and `CONDENSE`: make it lean, then keep what was learned.

### How much time does Bridgecode add now?

We gave two models a real kind of problem: *"A customer says we charged them twice for order 1042. Find out what happened and make sure it cannot happen again."* Then we ran every fix against a fake payment account that answers late.

| Time to a tested fix | No Bridgecode | Bridgecode 4.6.7 | Bridgecode 4.6.8 |
|---|---|---|---|
| Claude Sonnet 5.6 | 78 s | 93 s | **68 s** |
| GPT-6.1 Terra | 91 s | 139 s | **100 s** |
| Average | 85 s | 116 s | **84 s** |

**28% less time than the previous version, and about the same as using no Bridgecode at all.**

All six fixes found the cause and charged a new order only once, even with a late answer. What Bridgecode adds in that same time is a way of working made for projects that grow: it prefers making a failure impossible over testing for it, looks for what can be removed, and on larger tasks keeps the last version that worked and the reason behind each decision. We have not measured that part on a large project yet.

It is also a much lighter Bridgecode:

| Size | 4.6.7 | 4.6.8 | |
|---|---|---|---|
| Engine | 1,753 lines | 1,280 lines | **27% smaller** |
| Main instructions your agent reads | 38,344 characters | 29,714 characters | **22% smaller** |
| Bridgecode's own tests | 2,735 lines | 1,375 lines | **50% smaller** |

Times are one run each, at medium effort. Repeating the request with 4.6.8 moved the time by up to 41 seconds, so read this as a direction. Longer work can still take more time than a model alone.

### Changelog

- New flow: define, build, make it lean, keep what was learned, hand it over. `GATE` and `REDEFINE` are gone.
- The engine records what changed and what each run showed and cost. Your agent decides what to run.
- Repeating a run of a minute or more that still holds now needs a reason.
- The hand-over lists any promise that changed since the goals were first written.
- Undoing work keeps a copy of what it removes, including edits you had before the task.
- Your approval counts only as your whole reply. A "yes" inside a "no" no longer passes.
- `recall` searches every task in the project, and rules name the task that taught them.
- A map of Bridgecode reaches your agent when a session starts and after compaction.
- When a task closes, the engine clears the temporary files it made.
- Small changes use Bridgecode's principles and specialists without opening a task in the engine.
- For pages, texts and images, your agent names the look it would give by habit and chooses one for your subject. A missing default style no longer stops the work.
- A smaller engine, main instructions and test suite.

## 4.6.7

### Give a maintainer enough to fix the problem

Your agent finished the task, but you had to step in because Bridgecode took a wrong turn. You remember what went wrong. The maintainer needs a way to make it happen again.

With Bridgecode 4.6.7, you can ask your agent to turn the task record into a bug report. You can leave the rest of the conversation private.

### What goes into a useful report?

Suppose a reviewer never answers, yet the agent marks the review complete. A useful report tells the maintainer which steps led there, what Bridgecode accepted and what it should have refused. It also gives them a check they can run after the repair.

We tried this with that exact defect in an older release. Given only the report and the affected source, a fresh maintainer reproduced the failure, wrote a failing test and fixed it.

### You decide what leaves your project

After a task finishes or stops, ask your agent to draft an issue. It needs a recorded problem with Bridgecode itself. A failing test in your application alone stays local.

Read the exact report before you decide. Bridgecode checks for common signs of sensitive information and ties your approval to the text you saw. If the text changes, you get another look. Nothing is sent unless you approve it and have configured a destination.

### Updating from 4.6.6

If you use Claude Code with Codex delegates, your edition is now called **Fusion**. Update in place to keep your hooks, permissions and extensions. The old `--edition exp` spelling still works.

Follow the [update guide](https://github.com/LycurgusxLycurgus/bridgecode-cli/blob/v4.6.7/README.md#update-an-existing-installation). For each active 4.6.6 task, run `node .bridgecode/engine/engine.mjs migrate --task <slug>` once to continue from the same saved work.

### Changelog

- Added issue drafts, previews and consent for a specific report. Declining ends the process until you ask again.
- Improved test helper counting and kept step-back files out of product directories.
- Reviewer kits now require a valid reply that still matches the one checked.
- Renamed EXP to Fusion and refreshed the role profiles from cheapGPT 1.11.1 and cLoop 1.5.2. Model assignments stay the same.

## 4.6.6

You should be able to hand off a task once and trust that the people reviewing it know what you asked for. Bridgecode 4.6.6 brings your recorded specification into the review and pairs cheapGPT 1.11.0 builders with the cLoop 1.5.1 council.

Before this release, a reviewer could judge the work without seeing your original request. A reviewer could be launched early in the loop and then again at the gate. A review that never came back could still be counted toward a verdict. Now routine review happens at the gate, and the engine checks that every requested reply arrived before giving the review credit.

### What changes for you

- **Roles from the latest releases.** cheapGPT `cheap` and `cheap-100` come from cheapGPT 1.11.0 (commit 7da89f6), and cLoop `town` and `high` from cLoop 1.5.1 (commit 281aff2). The reviewer, root and planner rows follow those profiles. cheapGPT has no loop-breaker, so that row takes the cheapGPT Planner's model. Each profile's turn line says how its roles work. `.bridgecode/roles.override.json` still applies to every row of a role, both council seats included, and removing it restores the shipped defaults.
- **Your words reach every judge.** Reviewers, council seats, planners, loop-breakers, explorers and dynamic builders get the specification recorded in `## Specification` in `agentic/rubric.md` (or the contents of a legacy `agentic/spec.md`). A mechanical builder's brief states its exact result instead.
- **Builders get a brief they can finish.** The brief quotes the criteria, the settled decisions and the proof that judges the work. An open choice goes back to the root. A mechanical builder does the unambiguous work and stops at the first ambiguous case. Builders are called in LOOP only. The full step back now goes in the builder's final reply, which is the reply that is saved. Before, a step back written only before acting was lost.
- **Review once, at the gate.** Routine independent review, including a council you asked for, belongs to the gate and happens once. A reviewer called in LOOP answers the open `kit reviewer` call as one agent. Any other reviewer is its own call, made with `--key` so it does not replace the first. In the evaluation trials, rerunning the same task on the same notice after this fix took the reviewer launches from four to two, and both verdicts were kept.
- **No verdict without a reply.** `kit done` on a reviewer kit call is refused until every reviewer it launched has a checked reply that meets the contract. A criterion that a launched reviewer has not answered cannot be judged. A reviewer that never replies is called again, or the call is closed with `kit abandon <n> "<what happened>"`, which settles nothing and leaves its signals open. This fixes a case seen in an evaluation trial: a reviewer call was launched twice and never saved a reply, yet the criterion was judged MET and the kit call was closed citing both reviewers.
- **A council that stays independent.** With two planner seats, both plan separately from the same packet, and the state waits for both before you leave it. Council reviewer packets must be identical. If the engine's part of the planner packet changes between seats (a project fact, the criteria, a recipe or BEST), the earlier pair stops counting but keeps its replies, and the next call is a fresh seat A. A seat whose assignment alone differs is retried with its `--key`. If the reviewer packet changes after one seat was judged, the gate's council is used up: run `advance LOOP --why`, then `advance GATE` again. When the seats disagree, the claims stay UNVERIFIED. A new pair is called only after a new run, with `--narrow` naming the contested point. No third judge decides.
- **The right launch form on Codex.** `call` prints the `spawn_agent` form for Codex rows. It used to print the Agent tool form.

### Update

Finish tasks started on 4.6.4-exp-build-11 or the local evaluation build 12 with their original engine first. A task started on 4.6.5 carries over. `update` checks the 4.6.5 installation against a trusted snapshot. After that, `migrate` continues the task record unchanged, with its state, BEST and records.

```sh
git -C <clone> fetch --tags && git -C <clone> checkout v4.6.6
node <clone>/bin/bridgecode.mjs update --project . --dry-run
node <clone>/bin/bridgecode.mjs update --project .
node <clone>/bin/bridgecode.mjs doctor --project .
node .bridgecode/engine/engine.mjs migrate --task <slug>
```

Run `migrate` once for each active 4.6.5 task. If you installed from the archive, keep the CLI at its original path and use 4.6.6 for both `update` and `doctor`.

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
