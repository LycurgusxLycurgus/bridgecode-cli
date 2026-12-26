---
name: memory
description: Create, edit, distill and prune a project's durable agentic memory (rubric, spec, architecture and default styles) with exact fixed-section templates and a final-state edit protocol. Use when creating the first memory in a project, adopting a project without this memory or with pre-existing plans, migrating legacy repository rules, condensing a finished task, or when a memory or test-volume budget alerts or is crossed.
version: 2.2
---

# Memory

Keep the user contract and its evaluation together in rubric.md. Keep implementation decisions in architecture.md.

## Task

Write and maintain the project's durable memory files under `agentic/` so that whoever continues it, knowing nothing else, learns what the user wants, what was decided and why, and what must not be tried again. The files match the code, keep their fixed sections, stay within budget, and carry no edit traces.

## I/O

**Input:** the project, its existing `agentic/` files, the task's outcome, and the latest output of `node .bridgecode/engine/engine.mjs metrics`.

**Output:** memory files that follow the templates below exactly, each durable file starting with the `TOKENS_USED` line that the engine writes.

## LAWS

1. **L1 Fixed sections.** The two durable files keep exactly their template's `##` sections, in order. No section is ever added, renamed or reordered; content changes only beneath them. A section with nothing to say stays empty: no placeholder, and no line saying that something is missing or not applicable.
2. **L2 Final state only.** No dates, "now", "changed from", version narrative or turn logs; history belongs in changelogs and commits.
3. **L3 Remove, modify, then add.** Every edit follows the edit protocol, so memory shrinks when the project does.
4. **L4 One line per entry, in one place.** Each thing is said once, in the section where the next reader would look for it, and with its reason when it is known, which lets them decide a case nobody foresaw. An entry that needs a paragraph should usually be a check in code.
5. **L5 Numbers are computed.** `TOKENS_USED`, test volume and criteria counts come from the engine's `metrics`, which writes the `TOKENS_USED` lines itself; never estimate them, nor write those lines yourself.
6. **L6 Whose decision it is.** What the user requires or confirms is binding; what an agent chose for them is a proposal, and says `proposed` wherever it appears, also inside a criterion, until the user confirms it; what nobody has decided is a question, and says who can answer it, what depends on the answer and what must not be assumed until then. Propose only what the next work needs in order to begin, and leave the rest as a question.

END_LAWS

## NOISE_VETO

1. **V1** DON'T append a new section or a dated note to a durable file → place the knowledge in its fixed section, modifying an existing entry where one covers it.
2. **V2** DON'T keep an entry the change made obsolete or false → remove it in the same edit.
3. **V3** DON'T change criteria or Drop items without a recorded reason → while the rubric is a DRAFT each change goes through the engine's `draft "<reason>"`; a change to what the user asked for is theirs to decide; lessons and backlog items found during a task are kept with `note` until CONDENSE.
4. **V4** DON'T shrink the rubric to meet a budget → the rubric has no memory pass; shrinking it is a rubric change with the user.
5. **V5** DON'T delete a test that is the only checker of a rubric criterion or of a repair-ledger defect → that floor wins over the test-volume target.
6. **V6** DON'T drop, soften or silently reinterpret an imported legacy rule → move it intact and keep it binding until reconciled.
7. **V7** DON'T turn a proposal, or your remedy for something that went wrong, into a requirement of the user → record what happened and its cause if it is known, and keep the remedy as `proposed` until they confirm it. When avoiding the failure depends on something still unknown, that is also a question.

END_NOISE_VETO

## SIGNALS

- A file's `##` headings differ from its template, or `metrics` has run and its first line is not `TOKENS_USED: ~N` → L1, L5; the engine's `memory` command and `bridgecode doctor` report it.
- An entry reads as if the user had decided something they did not → L6, V7.
- The next agent could settle an open question alone and not notice → L6.
- The same thing appears in two sections → L4.
- A memory entry mentions a date, a version history or "previously" → L2, V1.
- `metrics` alerts architecture or rubric at 18k–30k tokens → keep entries to one line and remove before adding; over 30k → DISTILL at CONDENSE.
- `metrics` alerts test LOC at 60–90% of production LOC → keep only the checks that protect the goal; over 90% → PRUNE at CONSOLIDATE.
- The project holds plans, rubrics, specs or architecture notes written before these templates, or has no memory for the area a task touches → ADOPTION.
- An instruction file or an imported-constraints block holds repository rules → LEGACY_RULE_MIGRATION.
- A task reached CONDENSE → the edit protocol, then `metrics`.

END_SIGNALS

## TEMPLATES

Copy the headings exactly, without the file name comments or the `TOKENS_USED` line, which the engine writes. Text after a heading on the same template line is guidance, not file content: in the actual files each `##` line is the heading alone (for example `## Goals`).

```markdown
<!-- agentic/rubric.md — the finish line -->
TOKENS_USED: ~N
## Specification    user intent, inputs, behavior, outputs, constraints, each with its reason when there is one; then the proposals that no other section holds, and the questions still open: question | who answers | what depends on it | what not to assume. Cite the source for exclusions.
## Goals            per goal: ### G1 <objective>, a result the user can use on its own, the smallest first; criteria as
                    - G1.C1 | CORE | tags: ui | <what the user will see or be able to do> | evidence: …
## Drop             what is out and never judged: item | why | what would bring it in
## Vetoes           RV-01 …: mechanism tried and rejected | why | instead | from: <task>
## Backlog          supplementary items, never criteria, never blocking
```

Each criterion line carries its ID (`G<n>.C<n>`, under its goal's `### G<n>` heading), `CORE` or `NON-CORE`, optional `tags:` from `ui`, `prose`, `copy`, `image`, `taste`, `llm`, `prompt` (they decide which specialists the work loads), what the user will see or be able to do, and `evidence:`: what shows it, with the check that was kept, if one was, between backticks. Add `scope:` and `unsupported:` (what happens outside it) before the evidence only when they would change what is built. Write outcomes, never process: that tests exist or that the method was followed is not something the user receives. A term with two readings is a defect of the wording. When something must stay true everywhere, prefer making the failure impossible to checking for it, and one check of the property to many examples.

A rule names the task that taught it (`from: <task>`), because the rule is short and its reasons are not: `recall` opens what was tried, seen and said then. Before a rule is changed or removed, read its story.

For existing projects read legacy agentic/spec.md alongside the rubric. Preserve it during installation. Run node .bridgecode/engine/engine.mjs merge-spec for a read-only proposal. At an authorized migration, reconcile every obligation into Specification, keep criterion IDs and verify the mapping before retiring the legacy file. Never silently discard conflicts.

```markdown
<!-- agentic/architecture.md — how the code meets the rubric and the spec -->
TOKENS_USED: ~N
## Overview         ≤ 10 lines: stack, entry points, run and test commands
## Tree             load-bearing files only, one line each; generated and vendor trees grouped
## Decisions        A-01 …: decision | why | error it prevents (if corrective) | enforced by <check>
## Vetoes           AV-01 …: DON'T <structural pattern> | error it caused | instead | from: <task>
## Budgets          last metrics and pass results: production LOC, test LOC, ratio, suite time, floor reason if > 30%
## Harness          edition, active extensions, host notes
## Unverified rules imported legacy rules pending reconciliation (empty when done)
```

```markdown
<!-- agentic/default-styles.md — model-dependent defaults -->
## <model> · <craft>
<the distilled DEFAULT_STYLE, its coverage limits; or the word uncalibrated, when the user declined to calibrate>
## <model> · writing rule
<one paragraph: the model's writing guidance and its DEFAULT_STYLE distilled together>
```

`default-styles.md` has no other sections, and does not exist until a craft has an entry. An entry is added when a craft is calibrated, or when the user declines; switching the root model adds entries and removes none. Approved directions for the project are not model-dependent and go to the Specification of `rubric.md`.

The task record (`agentic/tasks/<slug>/`) is the engine's: it renders and checks it, and no one edits it by hand. It is not durable memory.

END_TEMPLATES

## EDIT_PROTOCOL

For `rubric.md` and `architecture.md`:
1. **REMOVE** first: delete entries the change made obsolete or false.
2. **MODIFY** next: rewrite an entry in place when the change refines it; keep its ID.
3. **ADD** last, only when no existing entry can absorb the knowledge.

Then run `metrics`, which rewrites each file's `TOKENS_USED` line. Criteria change through `draft`; vetoes and backlog are written at CONDENSE.

END_EDIT_PROTOCOL

## DISTILL

When `architecture.md` or `rubric.md` exceeds 30k tokens, rewrite it in place toward 9k tokens, section by section, under the edit protocol with four treatments: REMOVE entries the code no longer needs to explain (anything a reader can recover from one file or one command); MERGE entries that state one decision or behaviour; COMPACT each remaining entry to one line; ELEVATE an entry that needs a paragraph into a check in code with a one-line pointer. Keep every decision that prevents a recorded error, every veto and every unverified rule: protection, not the target, decides where the pass stops. Run `metrics` again.

END_DISTILL

## PRUNE

When test LOC exceeds 90% of production LOC, at CONSOLIDATE, optimize the suite toward 30% with four treatments, applied to every test: REMOVE tests that mirror the implementation, duplicate another test or check something trivial; MERGE overlapping tests, and the many examples of one property into one table-driven check or one verification law; COMPACT setup, fixtures and helpers; ELEVATE the vital checks (CORE properties, observed failures, real-input oracles) to real-input contract tests. The pass improves everything measurable about the suite, not only its size: run time, duplication, flakiness, setup cost and the strength of each check. The only floor is protection: a test that is the sole checker of a rubric property or of a repair-ledger defect is kept or merged, never dropped; the pass stops at that floor, not at the first redundancy removed. Measure before and after (LOC, test count, suite time, coverage of rubric properties unchanged), record them and any floor reason under Budgets in `architecture.md`, and rerun the affected tests and `metrics`.

END_PRUNE

## ADOPTION

For a project without this memory, in the first task that touches an area: reverse-derive the rubric criteria, spec and architecture for that area from the code and its real behaviour, apply the trace test (what in the problem requires this element?), say whether the current architecture can reach the rubric, and confirm them with the user. There is no up-front whole-repository rubric; memory grows area by area. An existing `architecture.md` in another shape is rewritten into the template, keeping every constraint it states; evidence already established stays valid unless a change invalidates it. Adoption of an existing rubric never raises the criterion count: splits are paid for by merges and removals, and criteria only a reading can judge start in Backlog. Class every existing criterion as CORE, NON-CORE, Backlog or Drop; make every required criterion one that a real run or a reader can settle; migrate legacy rules (LEGACY_RULE_MIGRATION); show the user the before and after criterion counts. Adoption changes no product behaviour.

END_ADOPTION

## LEGACY_RULE_MIGRATION

Repository rules found in an instruction file, or imported by the installer into `architecture.md` under an "Imported repository constraints" heading, move into the `Unverified rules` section, byte for byte. Each remains binding while unverified. For each rule: inspect the code and tests it constrains; if it is implemented, record it as a Decision (with the check that enforces it) or a Veto and delete it from `Unverified rules`; if it is not, implement the correction within the authorized scope, verify it, record it, then delete it. A rule that needs the user's decision stays in `Unverified rules` and goes to the user. The section is empty when the migration is done.

END_LEGACY_RULE_MIGRATION

## VALIDATION_GATE

Before finishing a memory edit, confirm: each durable file has exactly its template's `##` sections in order; every rubric criterion line has an ID under its goal, a class, known tags only, what the user gets and its evidence; nothing chosen by an agent reads as said by the user; each thing is in one place; nothing in memory carries a date, a history or a placeholder; obsolete entries were removed; no criterion or Drop item changed outside DEFINE or a re-define; imported rules were preserved until reconciled. The shape check does not check that memory is true, so read it against the code.

END_VALIDATION_GATE
