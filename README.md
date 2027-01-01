# Bridgecode 4.6.12

**Bridgecode makes excellent engineering the natural way for a model to work autonomously.** You ask for what you want. The agent finds what it depends on most, keeps what you said and decided from one conversation to the next, and uses the real result before telling you it works. The CLI requires Node.js 22+ and Git and adds no runtime dependencies to your project.
[Download the tested tarball](https://github.com/LycurgusxLycurgus/bridgecode-cli/releases/download/v4.6.12/bridgecode-cli-4.6.12.tgz) or clone the matching tag below. To use the archive, extract it with `tar -xzf bridgecode-cli-4.6.12.tgz` in an empty directory. In the commands below, `<package>` is the absolute path of the clone, or of the extracted `package` directory. Keep that folder: the hooks, updating, checking and uninstalling use it.

## For agents: install

Read this README completely and inspect the target project before acting. Install, update or uninstall only when the user asks. Preserve repository-owned content; stop on ownership or integrity conflicts. Use the same folder for the dry-run, the operation and doctor.

**1. Install from GitHub.** npm holds `@bridgecode/cli` up to 4.3.2 as a record; later versions are not published there.

```sh
git clone --branch v4.6.12 --depth 1 https://github.com/LycurgusxLycurgus/bridgecode-cli.git <package>
cd <the target project>
node <package>/bin/bridgecode.mjs install --project . --edition codex --dry-run
node <package>/bin/bridgecode.mjs install --project . --edition codex
node <package>/bin/bridgecode.mjs doctor --project .
```

**2. Which edition.** Determine the harness you are running in:

| Harness | Edition | Instruction file |
| --- | --- | --- |
| Codex | `codex` | `AGENTS.md` |
| Claude Code | `claude` | `CLAUDE.md` |
| Claude Code, updating a fusion installation | `fusion` (called `exp` before 4.6.7; `--edition exp` still works) | `CLAUDE.md` |

Ask the user when the harness cannot be determined. No other harness is supported in this release.

**If a standalone cheapGPT or cLoop is installed in the project** (`.cheapgpt/` or `.cloop/`, their `state.json`, or a `cheapgpt:managed` / `cloop:managed` block), `install` and `update` write nothing, print the removal plan (each file and each block the standalone installed, and its profile) and exit 2. Show the user that plan and ask whether to remove it. On a yes, `install --project . --replace-standalones` removes exactly that set, the way the standalone's own uninstaller does, verifies that nothing of it remains, writes nothing of Bridgecode and stops; then run the install again, without `--extension`. Memory and task records (`agentic/`, `cheapgpt/`, `cloop/`) are never touched, the permission a standalone added for itself is removed only when cLoop added it and Bridgecode does not record it, and the removal refuses, changing nothing, when the standalone's folder holds files it did not install or its markers are malformed.

**3. How to explore.** Some requests leave the direction open. Ask the user who should explore it before building:

| They prefer | Option |
| --- | --- |
| The agent explores alone, chooses and builds | `--explore auto` (default) |
| The agent explores with them, turn by turn, until they ask to build | `--explore together` |

Either can be changed later with `update --explore <choice>`.

**4. Hand over to the user.** Tell the user to trust the project, review the hooks (`/hooks`) and start a fresh session. After installing, read the complete instruction file and follow it within your host's instruction hierarchy.

### Update an existing installation

```sh
node <package>/bin/bridgecode.mjs update --project . --dry-run
node <package>/bin/bridgecode.mjs update --project .
node <package>/bin/bridgecode.mjs doctor --project .
```

`update` keeps the installed edition. This version has no extensions. Updating from 4.6.9 or earlier removes cheapGPT and cLoop, so if you use one, stay on 4.6.9 for now. Finish an unfinished task of 4.6.9 or earlier with its own version first: this one reads its memory and does not continue its task. An open task of 4.6.10 continues: the agent moves it to `agentic/goals.md`. `agentic/`, with its task records, stays. Changing the edition is an uninstall and a fresh install (`uninstall`, then `install --edition …`); both preserve `agentic/`. An installation that still says `exp` moves to `fusion` in place.

## How it works

Three things carry any work, and the agent uses the least of each that reliably delivers the whole result:

| | The agent | Without it |
| --- | --- | --- |
| **Direction** | finds what the result is for and what it depends on most, and the simplest way to reach all of it | it builds the wrong thing well |
| **Continuity** | brings back what you asked, what was decided and what was learned | it undoes what you agreed before |
| **Correction** | uses the real result and repairs the cause of what fails | it delivers what only looks right |

A small request needs only the instruction file. When work will not end in one conversation, the agent writes it as a goal and takes it through four phases: understand, make it work, make it lean, deliver. Close the conversation when you like and say "continue" in a new one.

**A second look at every phase.** Each phase of a goal ends with a fresh agent that has not seen the conversation and tries to show that the work falls short. When your agent is sure of the work, that look is quick. When it is not, it is thorough. A failure is repaired and looked at again, and the goal closes only once the four have passed. You are asked only when they cannot settle something between them. This needs a host that can start another agent; where none can start, your agent tells you and the goal stays open.

**Your words.** Every message is kept whole inside the repository's `.git` folder (in `.bridgecode/` until there is a repository), and `node .bridgecode/engine/engine.mjs where "<words>"` searches them all.

**The project's memory.** Each file answers one question, and is written only when it has something to say:

| File | Question |
| --- | --- |
| `agentic/goals.md` (private) | What are we trying to do now, and which of your limits always hold? |
| `agentic/memory.md` and `agentic/memory/` | What must future work know about this product and how it is built? |
| `agentic/done/` (private) | What was finished, and where is the evidence? |
| `temporary/` | What is used only to get there? |

Bridgecode keeps private files out of commits. If your repository already tracked one of them, your agent tells you and asks to take it out. You can correct any of them by hand.

## What is installed

| Path | Owner | Content |
| --- | --- | --- |
| `AGENTS.md` or `CLAUDE.md` | Package between managed markers | The policy |
| `MAP.md` | Package | The manual and index. A project with its own `MAP.md` keeps it, and this one goes to `bridgecode/MAP.md` |
| `bridgecode/*.md` | Package | The specialists, and how to move an older memory (`migration.md`) |
| `.bridgecode/engine/engine.mjs` | Package | Your words, the open goal and what was finished |
| `README_HUMAN.txt` | Package | The human guide for the edition |
| `.codex/hooks.json` + `.codex/hooks/bridgecode-turn.mjs` (codex) | Bridgecode entries only | Keeps each message and reminds how to work; brings back what you asked at a session's start, and the policy after compaction |
| `.claude/settings.json` + `.claude/hooks/bridgecode-turn.mjs` (claude, fusion) | Bridgecode entries only | The same; Claude Code re-reads CLAUDE.md itself |
| `.bridgecode/installation.json` | Package | Edition, how to explore, owned files and hashes, hook entries |
| `agentic/`, `temporary/`, `.bridgecode/metrics.json`, `config.json`, `reports/`, the words log | Project | Never owned, never overwritten |

Doctor checks hook configuration. Verify delivery in a live session.

## Commands

The CLI (`node <package>/bin/bridgecode.mjs <command> --project <path>`):

| Command | Does |
| --- | --- |
| `install [--edition codex\|claude\|fusion] [--explore auto\|together] [--no-hooks] [--dry-run]` | Projects, verifies and transactionally writes the installation |
| `update [--explore auto\|together] [--dry-run]` | Same lifecycle, keeping the recorded edition |
| `uninstall [--dry-run]` | Removes only what Bridgecode owns; `agentic/`, metrics, config and reports stay |
| `doctor` | Verifies the installation against the exact release; warns on drift in the memory files of earlier versions, disabled hooks, an orchestration block in `AGENTS.md` under fusion, unused files of earlier versions and standalone orchestrators |
| `metrics [--json]` | Test LOC ÷ production LOC (non-blank lines of git-tracked files), approximate tokens of the rubric, spec and architecture, criteria per goal and tag, alert bands (tests 60–90%, architecture or spec 18k–30k tokens) and crossed thresholds (tests > 90%: prune toward 30%; architecture or spec > 30k tokens: distill toward 9k); writes `.bridgecode/metrics.json` and each of those files' `TOKENS_USED` line. `.bridgecode/config.json` may set `tests` and `exclude` glob lists |
| `recover` | Rolls back an interrupted transaction from its journal |

For the curious, the agent uses these actions (each follows `node .bridgecode/engine/engine.mjs`):

| Action | Purpose |
| --- | --- |
| `start` | Open a goal for work that continues later |
| `where` | See where things stand, or search your words and the finished goals |
| `save` | Keep a version, and write in the goal what works |
| `review` | Prepare the fresh agent that looks at a phase, and record its answer |
| `finish` | Compare with everything you wrote, and close the goal |
| `roles` | List the agents it works with, for programs |

## Verification and recovery

Dry-run verifies canonical payload checksums, complete ownership metadata, markers, path containment, conflicts and the projected final installation with zero writes. Doctor checks the actual installation against the exact release, including when an update makes no changes. Editable metadata alone cannot redefine canonical content. Linked managed paths and ownership collisions are refused.

Writes use a journal, precondition checks and per-file atomic replacement; multi-file writes are not filesystem-atomic. A detected failure rolls back; if recovery cannot finish safely, the journal and original bytes stay in `.bridgecode/transaction.json`. After confirming no transaction owner is running, run `node <package>/bin/bridgecode.mjs recover --project .`, then doctor with the same folder. Absolute hook command paths bind installations to their location; moving a project or the package folder requires reinstalling the hooks.

## Development and release

From the repository root, run

```sh
npm run build:manifest
npm test
npm run test:release -- --output release
```

The release test packs once and tests the archive in disposable projects.

A `v<version>` tag that matches `package.json` triggers the GitHub workflow. It needs a `## <version>` section in `CHANGELOG.md` that is not marked candidate, and publishes that section as the release notes. A version without a `-` suffix (`v4.6.9`) becomes a stable release and the latest. A suffixed version (`v4.6.4-exp-build-11`) becomes a prerelease and never the latest. The release stays a draft until the tested archive is uploaded and downloads byte-identical, so no published release lacks its archive. Check the notes and the kind locally with `node scripts/release-plan.mjs v<version> <notes-file>`.
