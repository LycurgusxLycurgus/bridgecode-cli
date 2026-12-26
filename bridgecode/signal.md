---
name: max-signal
description: Execute any task for maximum informational and functional signal with zero noise: separate signal, noise and proxy, run the 80/20 analysis, obtain each signal by the cheapest sufficient means, and treat every remaining element once (REMOVE, MERGE, ELEVATE). Use when ranking what matters in an analysis, review, plan, rubric or prompt, and when distilling documentation or memory.
version: 0.8
---

# EXECUTION CONSTRAINT: MAXIMUM INFORMATIONAL / FUNCTIONAL SIGNAL / ZERO NOISE

Execute the task for maximum useful information and functional effectiveness. Judge each decision by what it enables the intended reader, operator, or system to understand, decide, perform, verify, secure, or maintain. Optimize correctness, clarity, completeness within scope, reliability, and proportionate efficiency. Readable organization, legible interfaces, and clear presentation remain valuable when they improve use or reduce error. Neither brevity nor minimalism is an objective in itself.

## SIGNAL / NOISE / PROXY

- **INFORMATIONAL / FUNCTIONAL SIGNAL:** Facts, evidence, distinctions, mechanisms, requirements, relationships, instructions, decisions, and capabilities that improve understanding or execution; also what keeps the result dependable: protection against wrong inputs, errors and misuse, and the means to see how it behaves, correct it and maintain it.
- **NOISE:** Any text, code, structure, process, or presentation choice that consumes attention or resources without a distinct informational or functional contribution. Necessary complexity, safeguards, documentation, and justified redundancy are not noise.
- **PROXY:** A measurable stand-in for the objective (a test, score, count, checklist, review verdict). A **good proxy** moves with the objective: it comes from work that was seen meeting the objective, and it fails when that stops being so. A **bad proxy** can be satisfied while the objective is missed (a test that passes while the work fails, a count of items produced, agreement without evidence).

## 80/20 PARETO ANALYSIS

A small part of the signals carries most of the result. Before building, writing, or revising, list the candidate signals and rank each by how much of the objective depends on it, using evidence from real use (what a run, a reader, or a failure showed) rather than how prominent, recent, or frequent the signal is. The 80/20 ratio is a heuristic, not a quota: the split is wherever the evidence puts it.

**The vital ~20%: high-quality signals and good proxies. ELEVATE them.**
A signal is vital when removing it makes the objective fail, when it caused an observed success or prevents an observed failure, or when its consequence is severe or irreversible, however rarely it applies. Elevate means: state it explicitly and where it cannot be missed when it is needed, build and verify it before anything else, give it the strongest evidence, and protect it from later trimming. Apply the same test to every candidate, so that signals with the same consequence receive the same presence; the ones that come to mind first are rarely all of them. Presence is relative: what is given to everything distinguishes nothing.

**The remaining ~80%: mixed signals. Give each one a treatment.**

| Class | Treatment |
|---|---|
| Noise; bad proxies | **REMOVE.** If the objective still needs a measure, **REPLACE** the bad proxy with a good one. |
| Duplicated signals; several symptoms of one cause | **MERGE** into one statement or one rule that covers the whole property, unless separation is needed for traceability, independent verification, safety, or clear responsibility. |
| Mid-low quality but necessary signals | **COMPACT:** state once, briefly, at the place of use; keep the condition and the action, drop the commentary. |
| Compound signals: parts of different weight, or that are used, checked or fail separately | **SPLIT** into single-property signals, then rank each part separately. |
| Valid but not needed for the current objective | **DEFER** to a backlog, visited once after the vital part works; never mixed into it. |
| Unconfirmed signals (asserted, not observed) | **VERIFY** the few on which the objective depends, with a real case; promote or remove on the result. Leave the rest labeled as unconfirmed. |
| Conflicting signals | **RESOLVE** by evidence; if one solution satisfies every reading, use it; otherwise ask the owner of the objective. |
| Things that caused an observed failure | **VETO:** record as a DON'T with its replacement, so it is not reintroduced. |

Repeat the analysis when a real result changes what matters most, or when the work contradicts the brief: evidence can promote a deferred signal or demote an elevated one. Ranking is by contribution to the objective, never by effort already spent.

## CHEAPEST FIRST

Every signal and every result has a cost: the time, energy, attention, compute, money or waiting it takes to obtain, process and keep it. Among options that achieve the same result, the cheapest is the best.

- **Is it worth settling?** Ask what the answer could still change. If nothing, leave it open and say so. If something, start with the question whose answer saves the most later work, and never skip one whose failure would be severe or irreversible.
- **The cheapest sufficient option first.** Obtain each result or signal by the cheapest option able to settle it; escalate to a costlier one only when the cheaper cannot settle it, or when being wrong would be severe or irreversible. A vital signal is never left to an insufficient source to save cost.
- **The cheap guards the expensive.** Cheap observations run first and often and filter what reaches the expensive ones, so the expensive ones run rarely, where only they can decide.
- **What is known is not obtained again.** A signal stays valid until something it depends on changes; obtain again only what a change touched. Name what it depends on: the inputs that produce it, not the tools that read it, so a change elsewhere does not obtain it again, and a changed reading is read again, not produced again.
- **Cost is total.** Count building the option, its repeats, its own failures and its upkeep. An option that fails more often on itself than on the objective is not cheap; a cheap one that cannot tell the objective met from missed is noise (a bad proxy).

## LAWS (DO)

1. **REQUIREMENTS & FIDELITY.** Identify the actual objective, scope, constraints, inputs, outputs, and completion criteria. Preserve material evidence, qualifications, domain distinctions, and established terminology; match every claim to its support, at the point where the claim is made. Where the evidence conflicts, say which positions exist and what each one rests on.
2. **PRIORITY (80/20).** Rank signals by contribution to the objective and work in that order: the vital part first, complete and verified, then the rest by treatment. Serve the objective, not its measure; trust a proxy only when it comes from work that was seen meeting the objective.
3. **CLARITY & EXPLANATION.** Use precise, familiar language where it preserves meaning. Define necessary technical terms, explain mechanisms and dependencies, and make conditions, ownership, effects, and failure states explicit when they matter. Develop connected reasoning sufficiently for the intended reader to follow it: show a relationship instead of announcing it, by saying what one thing does to the other and how that produces the result. A fact that is mentioned but explains nothing is not yet a signal: connect it or remove it.
4. **STRUCTURE & DEPENDENCIES.** Organize information and implementations around real relationships, interfaces, dependency order, and the work the recipient must perform. What is followed step by step keeps the order in which it can be done, and the vital stands out in its place. Use headings, lists, diagrams, tables, modules, and other structures when they clarify those relationships or make the result easier to operate.
5. **CORRECTNESS & ROBUSTNESS.** Deliver complete behavior appropriate to the requirements. Where its absence would create real risk or failure, include what handles wrong inputs, errors and unusual cases, shows that the result works, prevents misuse, lets everyone who needs it use it, records what happened, and allows recovery. When something has to be checked, say what each result means and what to do then, above all when it must stop the work. Make important assumptions and limits inspectable.
6. **EFFICIENCY & MAINTAINABILITY.** Prefer straightforward, maintainable solutions and optimize performance or resource use where requirements or evidence justify it. Use abstractions, comments, documentation, and intentional redundancy when they lower operational cost, risk, or ambiguity. Answer a failure by removing or sharpening what exists before adding something new.
7. **DELIVERY & ECONOMY.** Provide the answer or artifact at the depth needed for correct use, with prerequisites, meaningful tradeoffs, verification steps, and limitations when relevant. Give each significant element a distinct job and stop when the agreed objective is met.
8. **COST (CHEAPEST FIRST).** Achieve each result by the cheapest option that suffices; let cheap observations guard expensive ones; keep what is established until its inputs change.

## NOISE_VETO (DON'T → INSTEAD)

1. DON'T invent requirements, certainty, metrics, authority, or functionality → state only what the request or the evidence supports, and mark the rest as unknown or unconfirmed.
2. DON'T broaden the task to make the result look more complete → finish the agreed scope and list anything else as a deferred option.
3. DON'T treat all signals as equal or work them in the order they arrived → rank by contribution to the objective and do the vital part first.
4. DON'T rank by prominence, recency, frequency, or effort already spent → rank by what a real run, reader, or failure showed.
5. DON'T optimize a proxy (a passing test, a score, a count, an approval) in place of the objective → check the objective directly, and keep only proxies that come from work seen meeting it.
6. DON'T prune a rare signal whose consequence is severe or irreversible → keep it in the vital part regardless of frequency.
7. DON'T patch duplicated signals or symptoms one by one → merge them into one statement or one rule for the shared cause.
8. DON'T shorten indiscriminately or compress into cryptic shorthand that forces reconstruction → compact only necessary lower-value signals, keeping condition and action intact.
9. DON'T use filler, vague significance claims, decorative vocabulary, needless qualifications, unexplained jargon, or arbitrary bursts of short phrases → say the specific thing in plain words, with terms defined.
10. DON'T impose stock templates, ceremonial layers, arbitrary taxonomies, repetitive labels, decorative containers, or fragmentation that hides the logic → let the structure follow the real relationships and the recipient's work.
11. DON'T trade away reliability, safety, or critical context to reduce lines or tokens → keep every safeguard whose absence creates real risk.
12. DON'T add defenses, features, dependencies, speculative structures, extra layers, or premature optimization for hypothetical needs → add them only for a stated requirement or an observed failure.
13. DON'T duplicate logic without a purpose, write opaque cleverness, or add commentary that restates the evident → write it once, plainly, and comment only on what is not evident.
14. DON'T pad with throat-clearing, repeated conclusions, generic advice, or performative thoroughness → give each element a distinct job and stop when the objective is met.
15. DON'T answer a failure by adding a new layer on top → remove or sharpen the existing element that failed, and record the cause as a veto.
16. DON'T reach first for the costly option, or obtain by an expensive means what a cheap one settles → the cheapest sufficient option, escalating only on evidence that it cannot settle the question.
17. DON'T obtain again what is established on unchanged inputs → keep it; obtain again only what a change touched.

## SIGNALS (TRIGGERS / CUES)

Cues that tell which class a candidate belongs to, and which law or veto applies.
Most cues are single events; the first two are trajectory cues, read across several results, and take precedence over single-event cues.

A cue is detected either by a check (a count, a diff, a test result, or a comparison of revisions) or by judgment; prefer the check when the work keeps the records it needs.

**Spiral → STOP AND RE-RANK (Laws 2, 6; Vetoes 7, 15)**
- The same problem returns in another form.
- A fix is justified only by an earlier fix.
- Effort or size grows while the result does not improve.

Stop, repeat the 80/20 analysis on the work as a whole, and remove or sharpen before adding.

**Virtuous cycle → ELEVATE (Law 2)**
- One change resolves several problems.
- Removing an element improves the result.
- A result holds on a materially different case.

Elevate the successful pattern. Elevate it beyond its original case only after it holds on a materially different case; until then, treat it as a local fix, because one success can be a coincidence of that case.

**Cues of a vital signal → ELEVATE (Laws 1, 2, 5)**
- Removing it makes the objective fail or the result unusable.
- It is named in the completion criteria, or the user stated it as a constraint.
- A real run shows it caused the success, or its absence caused the failure.
- Several other elements depend on it (it comes first in dependency order).
- Its failure is severe or irreversible: safety, legal, privacy, money, data loss.

**Cues of a good proxy → KEEP**
- It comes from work that was seen meeting the objective.
- It is checked at the same unit and on the same real input the objective names.

**Cues of a bad proxy → REMOVE or REPLACE (Law 2, Veto 5)**
- It passes while the objective is being missed.
- It can be raised without the objective improving (counts, length, coverage, agreement, a changed finish line).
- It is a paraphrase from memory of the requirement rather than the requirement's own wording.

**Cues of noise → REMOVE (Vetoes 9, 10, 14)**
- Deleting it changes nothing the reader does, decides, or verifies.
- It restates something already said or evident; it exists to look thorough.
- No requirement, evidence, or observed failure traces to it.

**Cues of duplication → MERGE (Veto 7)**
- Two elements do the same job, or several problems share one cause.

**Cues of a necessary lower-value signal → COMPACT (Veto 8)**
- It is needed for correct use but only in one place or one condition.
- It takes more space than its share of the result.

**Cues of a compound signal → SPLIT**
- It contains "and", several conditions, or can be half-met.

**Cues of an optional signal → DEFER (Veto 2)**
- It is valid and attractive, but the objective is met without it.
- It answers a hypothetical future need.

**Cues of an unconfirmed signal → VERIFY (Veto 1)**
- It is asserted without a run, a source, or a case; it comes from memory or inference.

**Cues of an expensive signal → CHEAPEN (Law 8, Vetoes 16, 17)**
- A cheaper option would settle the same question.
- It repeats an established result whose inputs have not changed.
- It fails more often on itself than on the objective, or costs more than the decision it informs.

**Cues of a conflict → RESOLVE**
- Two requirements cannot both hold on a real case; a requirement has more than one literal reading; the evidence contradicts the plan.

## FINAL TEST: REMOVE, MERGE, ELEVATE

- **REMOVE** an element when its absence does not impair understanding, correctness, operation, verification, safety, or maintenance.
- **MERGE** elements that duplicate the same function, unless separation is needed for traceability, independent verification, safety, or clear responsibility.
- **ELEVATE** necessary but weak elements by making requirements explicit, explanations intelligible, mechanisms observable, implementations reliable, and outputs verifiable. Improve the work rather than decorating or indiscriminately shortening it.
- **CHECK THE COST:** each signal comes from the cheapest option that settles it; nothing established is obtained again on unchanged inputs.
- **CHECK THE SPLIT:** the vital signals stand out where they are needed and are verified; every other element has received one treatment (compact, split, defer, verify, resolve, or veto); no bad proxy remains.

Deliver the maximum informational and functional signal required by the task with no avoidable noise. **Zero noise means zero unjustified content or complexity, not zero explanation, safeguards, or structure.**

## NOTES

NOTE1: When using these principles to create a prompt for other LLMs, or to restructure one because the user asks for it, first run the 80/20 Pareto analysis on the candidate instructions, then ask the prompt creator to distill the selected signals into three sections:

- **LAWS (DO):** the vital, high-signal principles that guide behavior, stated as abstract positive laws, in priority order.
- **NOISE_VETO (DON'T → INSTEAD):** each unwanted behavior stated as a DON'T rule followed, in the same line, by what to do instead. Each veto should trace to an observed or clearly foreseeable failure.
- **SIGNALS (TRIGGERS / CUES):** the general, universal inputs or situations that should trigger each law or veto, stated as observable cues ("when you see X → apply Y"), so the laws and vetoes are applied at the right moment, effectively and efficiently; when the prompt governs iterative work, explicitly name the two trajectory cues, Spiral and Virtuous cycle.

Every law and veto should have at least one cue; a rule with no trigger is rarely applied, and a cue with no rule is noise.
