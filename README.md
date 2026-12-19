# Bridgecode 4.6.7

**Stable release.** Bridgecode directs Codex and Claude Code through a task from goal definition to acceptance. The engine records commands, evidence and decisions. Specialists load on demand. The CLI requires Node.js 22+ and Git and adds no runtime dependencies to your project.

[Download the tested tarball](https://github.com/LycurgusxLycurgus/bridgecode-cli/releases/download/v4.6.7/bridgecode-cli-4.6.7.tgz) or clone the matching tag below. To use the archive, extract it with `tar -xzf bridgecode-cli-4.6.7.tgz` in an empty directory and use the absolute path of the extracted `package` directory wherever the guide says `<clone>`. Keep that directory in place for hooks.

## For agents: install

Read this README completely and inspect the target project before acting. Install, update or uninstall only when the user asks. Preserve repository-owned content; stop on ownership or integrity conflicts. Use the same clone (the same version) for the dry-run, the operation and doctor.

**1. Install from GitHub.** Bridgecode 4.6 is installed from a clone of this repository. npm holds `@bridgecode/cli` up to 4.3.2 as a record; 4.6 and later are not published there.

```sh
git clone --branch v4.6.7 --depth 1 https://github.com/LycurgusxLycurgus/bridgecode-cli.git <clone>
cd <the target project>
node <clone>/bin/bridgecode.mjs install --project . --edition codex --dry-run
node <clone>/bin/bridgecode.mjs install --project . --edition codex
node <clone>/bin/bridgecode.mjs doctor --project .
```

Add `--extension cloop:town` and/or `--extension cheapgpt:cheap` (one profile per extension) to both install commands when the user chose extensions. Keep the clone: its absolute path is in the installed hook commands, and `update` runs from it.

**2. Which edition.** Determine the harness you are running in:

| Harness | Edition | Instruction file |
| --- | --- | --- |
| Codex | `codex` | `AGENTS.md` |
| Claude Code | `claude` | `CLAUDE.md` |
| Claude Code, and the user has a Codex login and wants Codex models as delegates | `fusion` (called `exp` before 4.6.7; `--edition exp` still works) | `CLAUDE.md` |

Ask the user when the harness cannot be determined. No other harness is supported in this release.

**3. Which extensions to recommend.** Without an extension, every role (planner, builder, reviewer, loop-breaker, explorer) is a fresh instance of the root model. The cheapGPT extension gives building to cheaper models (profiles `cheap`, `cheap-100`); the cLoop extension gives planning, judging, loop-breaking and exploring to a two-model council (profiles `town`, `high`). Recommend at most one profile per extension. Both may be installed together: cLoop runs the council and cheapGPT builds. Recommend the pair when the user wants cross-model judging and cheaper building. The CLI resolves overlapping claims itself and writes the result to `.bridgecode/engine/roles.json`, which the engine reads. The tables below are the shipped roles data (`roles/*.json`).

codex edition (root in Codex; native children):

| Extension · profile | Root (recommended) | Planner / loop-breaker | Reviewer | Builder dynamic | Builder mechanical | Explorer |
| --- | --- | --- | --- | --- | --- | --- |
| cheapgpt · cheap | gpt-6.1-sol medium | gpt-6.1-sol xhigh | gpt-6.1-terra medium | gpt-6.1-terra medium | gpt-6-luna max | (core) |
| cheapgpt · cheap-100 | gpt-6.1-sol medium | gpt-6-astra xhigh | gpt-6.1-terra medium | gpt-6.1-terra max | gpt-6-luna max | (core) |
| cloop · town | gpt-6.1-sol medium | 2: gpt-6.1-terra max + gpt-6.1-sol medium | the same 2 | (core) | (core) | gpt-6.1-terra medium |
| cloop · high | gpt-6.1-sol high | 2: gpt-6.1-sol max + gpt-6-astra xhigh | the same 2 | (core) | (core) | gpt-6.1-sol medium |

claude edition (root in Claude Code; native Agent tool):

| Extension · profile | Root (recommended) | Planner / loop-breaker | Reviewer | Builder dynamic | Builder mechanical | Explorer |
| --- | --- | --- | --- | --- | --- | --- |
| cheapgpt · cheap | Sonnet 5.5 medium | Opus 5.5 xhigh | Sonnet 5.5 medium | Sonnet 5.5 medium | Haiku 5.5 xhigh | (core) |
| cheapgpt · cheap-100 | Sonnet 5.5 medium | Fable 5.1 xhigh | Sonnet 5.5 medium | Sonnet 5.5 xhigh | Haiku 5.5 xhigh | (core) |
| cloop · town | Opus 5.5 medium | 2: Sonnet 5.5 xhigh + Opus 5.5 medium | the same 2 | (core) | (core) | Sonnet 5.5 medium |
| cloop · high | Opus 5.5 high | 2: Opus 5.5 xhigh + Fable 5.1 xhigh | the same 2 | (core) | (core) | Opus 5.5 medium |

fusion edition (root in Claude Code; Codex models through `codex exec`). On Claude Code, offer it as the option that adds Codex models: cheapGPT with Terra and Luna builders, cLoop with a cross-lab council.

| Extension · profile | Root (recommended) | Planner / loop-breaker | Reviewer | Builder dynamic | Builder mechanical | Explorer |
| --- | --- | --- | --- | --- | --- | --- |
| cheapgpt · cheap | Sonnet 5.5 medium | Opus 5.5 xhigh | Sonnet 5.5 medium | gpt-6.1-terra medium | gpt-6-luna max | (core) |
| cheapgpt · cheap-100 | Sonnet 5.5 medium | Fable 5.1 xhigh | Sonnet 5.5 medium | gpt-6.1-terra max | gpt-6-luna max | (core) |
| cloop · town | Opus 5.5 medium | 2: Opus 5.5 medium (Agent) + gpt-6.1-terra max (`codex exec`) | the same 2 | (core) | (core) | gpt-6.1-terra medium |
| cloop · high | Opus 5.5 high | 2: Opus 5.5 xhigh (Agent) + gpt-6.1-sol max (`codex exec`) | the same 2 | (core) | (core) | gpt-6.1-sol medium |

With both installed, planner, reviewer, loop-breaker and explorer come from the cLoop row and the builders from the cheapGPT row; recommend the stronger of the two roots. "(core)" means the role stays a root instance. cheapGPT has no loop-breaker of its own: its row takes the cheapGPT Planner's model. A cLoop "2:" role has seats A and B: the council plans and judges apart on identical packets, and a disagreement stays unverified until new evidence narrows it (`call reviewer --narrow`). `.bridgecode/roles.override.json` replaces the model, effort or spawn of every row of a role, so an override reaches both seats; the shipped defaults return when it is removed. Sources: cheapGPT 1.11.1 (tag v1.11.1, commit 9398f01, `editions/<edition>/profiles/roles.json`), cLoop 1.5.2 (tag v1.5.2, commit d3db62b, `editions/<edition>/profiles/catalog.json`). An extension only changes who runs a role; Bridgecode's engine, state, step backs, gate and acceptance stay the only flow.

**If a standalone cheapGPT or cLoop is installed in the project** (`.cheapgpt/` or `.cloop/`, their `state.json`, or a `cheapgpt:managed` / `cloop:managed` block), `install` and `update` write nothing, print the removal plan (each file and each block the standalone installed, and its profile) and exit 2. Show the user that plan and ask whether to remove it. On a yes, `install --project . --replace-standalones` removes exactly that set, the way the standalone's own uninstaller does, verifies that nothing of it remains, writes nothing of Bridgecode and stops, printing the install command with the extension choices and the detected profile marked suggested. Ask the user which extension they want, then run that install. Memory and task records (`agentic/`, `cheapgpt/`, `cloop/`) are never touched, a `Bash(codex exec:*)` permission is removed only when cLoop added it and Bridgecode does not record it, and the removal refuses, changing nothing, when the standalone's folder holds files it did not install or its markers are malformed.

**4. Hand over to the user.** Tell the user to trust the project, review the hooks (`/hooks`), set the recommended root model and start a fresh session. After installing, read the complete instruction file and follow it within your host's instruction hierarchy.

### Update an existing installation

```sh
git -C <clone> fetch --tags && git -C <clone> checkout v<new version>
node <clone>/bin/bridgecode.mjs update --project . --dry-run
node <clone>/bin/bridgecode.mjs update --project .
node <clone>/bin/bridgecode.mjs doctor --project .
```

`update` keeps the installed edition and extensions. `--extension` on `update` replaces the extension set and `--no-extensions` clears it. Changing the edition is an uninstall and a fresh install (`uninstall`, then `install --edition …`); both preserve `agentic/`. The rename of exp to fusion is not a change of edition: `update` moves an exp installation to fusion in place, keeps its hooks, its `Bash(codex exec:*)` permission, its extensions and `agentic/`, and records the former name once in `.bridgecode/installation.json` (`migratedFrom`).

Finish active tasks with their original engine before changing versions; this includes tasks started on 4.6.4-exp-build-11 or the local evaluation build 12. A task started on 4.6.5 or 4.6.6 continues after the update: run `node .bridgecode/engine/engine.mjs migrate --task <slug>` once, and it keeps its state, BEST and records. For an archive installation, keep the CLI at its original path and use the new version for both update and doctor.

## Reporting a method problem

When Bridgecode itself failed during a task (the engine, a card, the policy, a specialist or the hook) and the agent recorded it then as `debug record --where method --scope universal`, the owner can ask for an issue report once the task is DONE or STOPPED. A product bug, even a universal one, is not a method issue. Every step goes through the engine (`node .bridgecode/engine/engine.mjs issue …`, add `--task <slug>` when the task is not the latest finished one):

1. `issue draft` lists the task's citable log events, the method records marked, and the finding's JSON schema; with no method record from the work it reports nothing substantiated. `issue draft --file <finding.json>` renders the report: expected and observed behavior, the supported cause and what stays uncertain, the remedy and its proof, a regression check, who did what, and the cited events, redacted. `{"transferable": false, …}` records a product-only resolution and drafts nothing.
2. `issue preview` refuses text with an absolute or local path, an email address, a credential or a secret assignment, and runs the sink's own preview when one is configured. It stores the exact bytes under their sha256 in `agentic/tasks/<slug>/issue/`.
3. The owner reads that report and its sha256 and answers once. `issue consent --quote "<reply>"` or `issue decline --quote "<reply>"` must quote the owner's latest message since the preview, which the hook records. Consent binds to those bytes; a changed report needs a new preview and a new answer. A decline ends reporting. Only if you later ask to reopen it can the agent use `issue preview --request "<your new message>"` or `issue draft --request "<your new message>"`. The agent judges intent and the engine checks the quote against the latest turn. Sending still requires a separate answer after preview.
4. `issue submit` sends the consented bytes once to the sink's stdin. A second submit of the same bytes, a missing consent, or a missing sink sends nothing.

Nothing leaves the project by default. The owner may configure a sink in `.bridgecode/report-sink.json`; the offline sink Bridge-eval ships (`tools/issue-sink.mjs`) fits it:

```json
{
  "command": ["node", "<bridge-eval>/tools/issue-sink.mjs", "submit", "--sink", "<sink folder>", "--consent", "temporary/report-consent.json"],
  "preview": ["node", "<bridge-eval>/tools/issue-sink.mjs", "preview"]
}
```

`command` receives the report on stdin; `preview` (optional) must print `{"sha256", "leaks"}` for the same bytes. The consent path (`consent`, or the argument after `--consent`) must lie inside the project; the engine writes the owner's consent record there before submitting. List what arrived with `node <bridge-eval>/tools/issue-sink.mjs list --sink <sink folder>`. `install`, `update` and `uninstall` never write or remove this file.

## The flow

ASSESS handles read-only requests. DIRECT handles a known solution that fits one shot with an existing recipe. For tracked work, choose KNOWN_SOLUTION or UNKNOWN_SOLUTION. Define a recipe for each goal and record how to check each law. Each shot targets open criteria, starting with CORE. The ratchet saves verified progress. Acceptance requires the user's decision.

Run `node .bridgecode/engine/engine.mjs flow` to see this diagram.

<!-- flow:start -->
```text
THE FUNDAMENTAL FLOW

    ROUTE  BRIDGECODE: <ASSESS|DIRECT|KNOWN_SOLUTION|UNKNOWN_SOLUTION> — <reason>
      ├─ no change ──────────────────────────▶ ASSESS: step back, judge with evidence
      ├─ KNOWN, one shot, recipe exists ─────▶ DIRECT: the loop once, no task record
      └─ otherwise ─▶ DEFINE ─▶ LOOP (shot × N) ─▶ GATE ─▶ ACCEPT ─▶ DONE
                        ▲         │  ▲              │        │
                        │         │  └─ fix, gate ◀─┘        │ no → LOOP
                        │         ▼     again (smaller)      │
                        │       DEBUG (any failure; a user's report)
                        └── REDEFINE (a conflict or a forced re-plan; the user decides) · STOPPED

THE FUNDAMENTAL LOOP: step back → build → cheap checks → goal run → ratchet

    STEP BACK (full) + ONE-BLOCK
      shot (aimed at every open criterion, CORE first)
      ─▶ build all or almost all in one sitting
      ─▶ run: typecheck/lint → affected existing tests → the locked law checks
      ─▶ run --goal: the recipes of the goals due; judge the named fields
      ─▶ ratchet: commit what is MET, BEST moves (--partial keeps what is MET)
      ─▶ a failure: STEP BACK (full) ─▶ the debug sub-loop ─▶ rerun only what failed or what the fix touched

Transitions: DEFINE→LOOP (rubric parses, a recipe per goal, laws locked) · LOOP→GATE (nothing required open) · GATE→LOOP (a failure, or a criterion reopened) · GATE→ACCEPT (the gate complete) · ACCEPT→DONE (the user's yes) · ACCEPT→LOOP · any→REDEFINE (--why) · REDEFINE→DEFINE|LOOP (the user's decision) · →STOPPED (the user's yes to stopping).
```
<!-- flow:end -->

## Specification and gate

New projects put the user contract under `## Specification` before `## Goals` in `agentic/rubric.md`. Architecture stays separate. Changing the specification reopens established criteria. For a project with a legacy `agentic/spec.md`, run `node .bridgecode/engine/engine.mjs merge-spec` to print a proposed combined file for review. The command changes no files. Verify obligations and criterion IDs before adopting the proposal and retiring the old spec. Keep conflicting sources for reconciliation.

At the gate, follow the installed gate card and keep temporary inputs under `temporary/gate-inputs/`. `run --shared-gate` runs the E2E, full-suite and locked-law obligations once, fresh, and only when the three commands are identical, the scope is complete and every locked ID has a positive result. Run independent checks separately when they establish different properties. In the 108-case controlled trial, the shared run launched 108 CLI processes instead of 324, 66.7% fewer. No overall time or cost saving is claimed.

## What is installed

| Path | Owner | Content |
| --- | --- | --- |
| `AGENTS.md` or `CLAUDE.md` | Package between managed markers | Edition policy and invocation instructions |
| `bridgecode/*.md` | Package | Specialist guides and default practices |
| `.bridgecode/engine/` | Package | `engine.mjs` and task cards |
| `.bridgecode/engine/roles.json` | Written by the CLI on every install and update; not owned | The resolved role rows and turn lines of the active extensions |
| `README_HUMAN.txt` | Package | The human guide for the edition |
| `.codex/hooks.json` + `.codex/hooks/bridgecode-turn.mjs` (codex) | Bridgecode entries only | UserPromptSubmit reminder; SessionStart `compact` restores the policy |
| `.claude/settings.json` + `.claude/hooks/bridgecode-turn.mjs` (claude, fusion) | Bridgecode entries only | UserPromptSubmit reminder; SessionStart `compact` reminder (Claude Code re-reads CLAUDE.md itself). Under fusion, `Bash(codex exec:*)` when an extension needs it |
| `.bridgecode/installation.json` | Package | Edition, extensions, owned files and hashes, hook entries, permission ownership |
| `agentic/` (memory, `default-styles.md`, `tasks/`), `temporary/`, `.bridgecode/metrics.json`, `config.json`, `reports/`, `.bridgecode/git` (legacy storage, if present) | Project | Memory, task records, evidence, metrics cache, metrics configuration and field reports; never owned, never overwritten |

The prompt hook passes user input to the engine and returns a reminder. To record a decision, the agent identifies the question and quotes the reply. Doctor checks hook configuration. Verify delivery in a live session.

Bridgecode records whether it added `Bash(codex exec:*)` or found it, and removes it only when it added it and no active extension needs it.

## Commands

The CLI (`node <clone>/bin/bridgecode.mjs <command> --project <path>`):

| Command | Does |
| --- | --- |
| `install [--edition codex\|claude\|fusion] [--extension <name>:<profile>]... [--no-hooks] [--dry-run]` | Projects, verifies and transactionally writes the installation |
| `update [--extension …]... \| [--no-extensions] [--dry-run]` | Same lifecycle, keeping the recorded edition and extensions unless told otherwise |
| `uninstall [--dry-run]` | Removes only what Bridgecode owns and `roles.json`; `agentic/`, metrics, config and reports stay |
| `doctor` | Verifies the installation against the exact release; warns on memory-shape drift (fixed sections, `TOKENS_USED`, rubric line fields, unknown tags), disabled hooks, an orchestration block in `AGENTS.md` under fusion, a configured report sink, a `.bridgecode/roles.override.json`, and standalone orchestrators |
| `metrics [--json]` | Test LOC ÷ production LOC (non-blank lines of git-tracked files), approximate tokens of the rubric, spec and architecture, criteria per goal and tag, alert bands (tests 60–90%, architecture or spec 18k–30k tokens) and crossed thresholds (tests > 90%: prune toward 30%; architecture or spec > 30k tokens: distill toward 9k); writes `.bridgecode/metrics.json` for the hook and each memory file's `TOKENS_USED` line. `.bridgecode/config.json` may set `tests` and `exclude` glob lists |
| `recover` | Rolls back an interrupted transaction from its journal |

Run `node .bridgecode/engine/engine.mjs status` for the active task or `node .bridgecode/engine/engine.mjs help` for command syntax.

## Verification and recovery

Dry-run verifies canonical payload checksums, complete ownership metadata, markers, path containment, conflicts and the projected final installation with zero writes. Doctor checks the actual installation against the exact release, including when an update makes no changes. Editable metadata alone cannot redefine canonical content. Linked managed paths and ownership collisions are refused.

Writes use a journal, precondition checks and per-file atomic replacement; multi-file writes are not filesystem-atomic. A detected failure rolls back; if recovery cannot finish safely, the journal and original bytes stay in `.bridgecode/transaction.json`. After confirming no transaction owner is running, run `node <clone>/bin/bridgecode.mjs recover --project .`, then doctor with the same clone. Absolute hook command paths bind installations to their location; moving a project or the clone requires reinstalling the hooks.

## Development and release

From the repository root, run

```sh
npm run build:manifest
node tools/flow-diagram.mjs --check
npm test
npm run test:release -- --output release
```

After changing the engine flow, run `node tools/flow-diagram.mjs` to refresh the diagram. The release test packs once and tests the archive in disposable projects.

A `v<version>` tag that matches `package.json` triggers the GitHub workflow. It needs a `## <version>` section in `CHANGELOG.md` that is not marked candidate, and publishes that section as the release notes. A version without a `-` suffix (`v4.6.7`) becomes a stable release and the latest. A suffixed version (`v4.6.4-exp-build-11`) becomes a prerelease and never the latest. The release stays a draft until the tested archive is uploaded and downloads byte-identical, so no published release lacks its archive. Check the notes and the kind locally with `node scripts/release-plan.mjs v<version> <notes-file>`.
