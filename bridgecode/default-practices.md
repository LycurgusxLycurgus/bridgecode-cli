---
name: default-practices
description: Names the default practices of language models (standing inclinations they follow wherever an instruction leaves room) and the counter-practice for each, and their counterpart, the great capabilities (one-shot prompting and one-shot outputs) the work is shaped to use, so that code, prompts, agentic flows and agentic apps that models write, run or judge correct the default instead of its symptoms. Use before writing or revising any of these, and when a result shows one of the signals below.
version: 1.2
---

# Default Practices: What Models Do Unless Told Otherwise

**A model's default practices are corrected by stating the counter-practice as a principle with its reason, at the point where the default would act; never by suppressing each symptom as it appears.** Defaults are standing tendencies, not occasional mistakes: they act at every decision an instruction leaves open, and they look like diligence (more rules, more checks, every case covered, nothing left to judgment), which is why they survive review. Their cost stays invisible to the model: time, waiting, maintenance, spirals, and a finish line never reached.

The recurring failure is symptom suppression: a default produces a bad result, and the designer adds a rule against that result. The rule is itself shaped by the same default (it adds, it fixes a detail, it targets a measure, it demands a deterministic answer, it restates the source), so the next result fails differently and another rule follows.

---

## 1. Foundation

### 1.1 The Principle: Five Core Defaults

> **Every default practice prefers the easier of two options where the task needs the harder one. Name the pair, and the counter-practice follows.**

| Default (prefers … over …) | How it shows | Counter-practice |
|---|---|---|
| **D1. Addition over removal** | A failure is met with a new rule, step, check, layer or part; oversized work is kept whole and split into parts instead of cut | Remove or sharpen first; trace each element to the problem; cut oversized work to its vital part (80/20) |
| **D2. The detail over the whole** | The symptom in front of it is fixed and the local fix becomes a general rule; long stretches of work without a step back | Step back on the whole; name the cause and its class; correct once at the origin, as a principle for the class |
| **D3. The measure over the goal** | Checks, counts, green tests or approvals stand in for the outcome; verification grows to feel certain; a criterion is reread to pass | Check the goal directly, by a goal run (§1.2); keep a measure only after seeing it fail on a known-bad case; progress is the outcome newly established |
| **D4. Determinization: the deterministic form over the decision's kind** | Every decision is treated as if it had one computable answer: models are asked for exact, exhaustive, code-like answers; code is asked to judge, then patched case by case | Classify each decision as deterministic, hybrid or judgment, and match the instruction, the expectation and the output to its kind (§1.3) |
| **D5. Reconstruction over the source** | The source (the user's words, a criterion, a decision, a record) is rebuilt from understanding or memory, and the decisive clause is lost; a check keeps the expectations of a contract that has since changed | Keep the long or decisive source verbatim and cite it; recall from the record, not from memory; infer intent only from what is short and not decisive; when a contract changes, re-derive its checks from the new contract |

The defaults reinforce each other: determinization produces work too large to finish (D4 → D1); unfinished work is split rather than cut (D1); the parts are checked instead of judged (D3); fixes target the part in front of the model (D2); handoffs paraphrase what each part was for (D5). Correct the default that started the chain, not the last one seen.

**The default test:** *Which of the two options does the task need here, and which one is the model inclined to take?*

**Where this comes from.** These are transferable foundations, not claims that their authors described language models:

- **Fred Brooks, *No Silver Bullet* (1986):** essential versus accidental complexity. His contribution is the **trace bound** against D1: keep what the problem requires, remove what the solution created.
- **Russell Ackoff, *Redesigning the Future* (1974):** a system's performance depends on how its parts interact, not on how each part performs alone. His contribution is the **whole first** against D2.
- **Charles Goodhart (1975), as generalized by Marilyn Strathern (1997):** when a measure becomes a target, it ceases to be a good measure. The contribution is the **goal over its measure** against D3.
- **C. A. R. Hoare (1969) and David Deutsch (2011):** mechanized obligations for what can be computed, criticizable judgment for what cannot. Their contribution is **decision by kind** against D4.
- **Frederic Bartlett, *Remembering* (1932):** recall is reconstruction shaped by the rememberer's schema, not retrieval. His contribution is **source fidelity** against D5.

Their principles explain the defaults; they are not evidence that a particular correction works. That still requires a real run.

### 1.2 The Counterpart: Great Capabilities

> **The defaults are the noise a model adds; its great capabilities are the signal it brings. Correcting the defaults makes room for the result; shaping the work for the capabilities is what produces it.**

The capabilities of current models reduce to two, and the work is shaped to use them:

- **One-shot prompting:** given one principle with its reason, or one example, a model applies it to cases it was never shown. The instruction is therefore the smallest set of principles, each with its reason, that decides the cases, not a rule per case (against D1 and D4).
- **One-shot outputs:** given one prompt, a model produces a whole coherent result (a program, a document, an analysis) in a single turn, work that once took dozens of turns. It does best what it holds whole, so the work is given whole, as large as one coherent sitting holds, not fed in small steps.

Reasoning and tool use extend these two rather than adding a third. Reasoning lets the model complete its own prompt before answering (the plan, the structure, the missing question); it is also what lets a model fill a structure field by field (hybrid decisions). Tool use and code execution carry that completion outside the text: code runs the deterministic part, and the model observes real output (deterministic decisions, and the goal run below). A conversation of many turns is one prompt extended by each turn. Multi-agent flows will extend the same two.

**The one-shot cycle.** Aim for 100%, build all or almost all, run it against the goal, keep what works, build the rest, repeat. A real attempt finds the limit of one sitting, never a guess; what it leaves undone becomes the next sitting.

**The goal run.** A reality check: a real run of the work, read against the goal it serves, showing how close or far the work is from that goal (for a product, the goal its spec defines: what it is meant to materialize). It is the counter-practice to D3 named as one act: it measures the distance to the goal, never to a check.

**The capability test:** *Is the work given whole for one sitting, instructed by principles with their reasons, and judged by a goal run?*

### 1.3 The Corollary: Decidability in Three Kinds

> **A decision is decidable when something capable can settle it: code computes it, a structure with judged fields settles it, or a judge decides it from principles and evidence. Match the instruction to the kind, not to how formal it should look.**

This is the counter-practice to D4. Decidable has three kinds, not two:

- **Deterministic:** one right answer that code can compute from objective inputs (a format, a state transition, an exit code, an identity, a permission, a count). Code decides it, with explicit failure behaviour, and decides nothing else.
- **Hybrid:** a fixed structure whose fields hold judgments: a verdict with named fields (the input, what was observed, the clause met or missed, the counterfeit excluded), or a structured output. Code owns the structure and checks its shape; the model fills each field. Matching applies inside it too: each field states what kind of answer it takes, and the structure never claims that a well-formed verdict is a true one.
- **Judgment:** meaning, fitness, cause, proportion, taste. The model decides from the goal, principles with their reasons, vetoes, cues and evidence that could show it wrong. A judgment instruction must be clear and free of contradiction; it need not be, and cannot be, as unambiguous as code.

**The test of kind:** anything with even one unit of ambiguity is hybrid or judgment, not deterministic. When a decision mixes kinds, split it: the unambiguous part goes to code, the ambiguous part to a field or to a judge. User-owned decisions (goals, approved outcomes, outward or irreversible acts) stay with the user whatever their kind.

**Set-matched decisions: the kind follows the set.** Before choosing a kind, ask how open the set of cases the decision must handle is, because a rule can only be as closed as its set.

- **Closed set** (known, few and stable: the states of a flow, an exit code, a signed answer): deterministic. It stays deterministic until evidence shows a case outside the set; the set is then semi-open, and that is recorded.
- **Semi-open set** (known cases plus ones not yet met: a project's tools and hooks, a platform's surfaces, which change touches which goal): deterministic for the known cases; when no known case fits, a hybrid decision, a judged override with its reason, recorded where the next decision reads it (the project's rules or configuration). An override that recurs becomes a known case, so the set closes with use; one that holds across projects becomes part of the method.
- **Open set** (a model's wording, a user's intent, a new environment): hybrid when a structure narrows it, so the result is less unpredictable; judgment when every case is new.

Determinization is most often a closed-set rule over a semi-open or open set: an exact match over wording, one rule for every environment, "any change" standing for "a relevant change".

**Absolutes are laws, not workloads.** "Every", "all", "always" and "never" are right for a property that must hold everywhere and that a check enforces ("a payment is never captured twice"). Over an amount of work, a scope or a frequency given to judgment ("handle every item in one pass"; "run every check at every step"), an absolute is determinization in one word: the model reads it literally and takes the safe-looking maximum. Replace it with the criterion that decides the amount, and its reason.

**Principles carry their reasons; lists match their set (set-matched lists).** A rule without its reason is followed literally and fails on the first case it did not foresee; a list is read as the whole set. Give the reason, and write each list by its set: a closed set listed completely; a semi-open set by the criterion that defines it, then its known cases; an open set by its criterion alone.

### 1.4 The Corollary: Evidence for Fast Self-Correction

> **A check exists so that a model can see and correct its own mistake cheaply. Choose it by the kind of the decision, and run it at the stage that needs it.**

This is the counter-practice to D3 and D1 applied to verification. The default it corrects, never to be followed: unsure of its own judgment, a model turns each claim into a permanent check and runs every check at every step, because a check feels like proof and its cost is invisible to it. The checks then outgrow the work and fail on themselves. Instead:

- **By kind:** a law-level check (a type, an invariant, a property test) for universal properties, observed failures and unsafe or irreversible effects, seen failing first; a goal run with a structured verdict for behaviour, kept as a permanent test only if it failed; reading named evidence for judgment.
- **By stage:** each step runs what its change could affect; what a run already showed is not run again until the whole is judged, unless a later change touches it; the whole runs once, where the whole is judged.
- **By size:** the work between two verdicts stays small enough that a verdict comes early; work too big for one coherent sitting is cut to its vital part, which is done whole, and the rest goes to the steps built for parts.

### 1.5 The tests every decision must pass

1. **Removal (R):** What can be removed or sharpened before anything is added, and does the work fit one coherent sitting? (D1)
2. **Whole (W):** Is the correction made at the cause, for the class, after a step back on the whole? (D2)
3. **Goal (G):** Does the evidence show the outcome itself, and has the measure been seen to fail when the outcome is missing? (D3)
4. **Kind (K):** Is each decision's kind stated and matched to how open its set of cases is, and do the instruction, the expectation and the output match it? (D4)
5. **Fidelity (F):** Are the long and decisive sources verbatim or cited, and is recall from the record? (D5)
6. **Capability (C):** Is the work given whole for one sitting, instructed by principles with their reasons, and judged by a goal run? (§1.2)

Every law below applies at least one of these tests.

---

## 2. Laws

**L1. Remove before adding. (R)** Answer a failure by removing or sharpening what failed. Size work by coherence; do whole what fits one sitting, otherwise the vital part whole.

**L2. See the whole before the detail. (W)** Step back when an event changes the plan, not only at fixed points. Name the cause from evidence and correct it once, at its origin, as a principle that holds for the class.

**L3. Serve the goal, not its measure. (G)** Progress is the outcome newly established on real output. Never reread a criterion, weaken a check or count checks to obtain a pass.

**L4. Match every decision to its kind. (K)** The kind follows the set: code computes closed sets and the known cases of semi-open ones, structures carry judged fields, judges decide from principles; an override past a known case is recorded and, when it recurs, becomes a known case; absolutes only for laws; every judgment instruction carries its reason.

**L5. Verify for fast self-correction. (G, K, R)** Each check is chosen by kind, run at the stage that needs it, and kept only while it lets a model see and correct a real mistake cheaply.

**L6. Keep the source. (F)** Long or decisive inputs stay verbatim and are cited, not restated; what was decided is recalled from the record; a check is re-derived from its contract whenever the contract changes.

**L7. Use the one-shot. (C)** Instruct by principles with their reasons; give the work whole for one sitting; judge it by a goal run; keep what works and build the rest.

---

## 3. NOISE_VETO

- **Accretion:** a failure produces another rule, check, step or part. **Instead:** trace the cause and remove or sharpen what failed (L1).
- **Splitting instead of cutting:** oversized work is cut into parts that wait on each other and merge unjudged. **Instead:** do the vital part whole and leave the rest to the steps built for parts (L1, L5).
- **Local rule:** a fix for one case becomes a general rule, or rules contradict each other. **Instead:** state the correction for the class, with its reason (L2).
- **Momentum:** long stretches of work without a verdict or a step back; plan-changing events absorbed silently. **Instead:** keep the next verdict close and step back on the event (L2, L5).
- **Counterfeit progress:** checks, counts or approvals reported as progress. **Instead:** count only outcomes newly established on real output (L3).
- **Verification by volume:** a check for every claim, every check at every step. **Instead:** check by kind, scale to the stage, run the whole once (L5).
- **Code-like judgment:** a model asked for exact, exhaustive or literal answers to a judgment. **Instead:** give the goal, the principle and its reason, and accept a judgment (L4).
- **Judging code:** code deciding meaning, progress or authorship through a proxy with a confound, then patched case by case. **Instead:** narrow code to what it can compute and move the rest to a field or a judge (L4).
- **Absolute workload:** "every", "all" or "always" over an amount of work or a scope. **Instead:** the criterion that decides the amount (L4).
- **Closed rule over an open set:** an exact rule decides a set that has cases it never met, then is patched case by case or blocks the work. **Instead:** deterministic for the known cases, a recorded judged override past them, and recurring overrides turned into known cases (L4).
- **Reasonless rule and unmatched lists:** a rule without its why; a list whose form does not match its set. **Instead:** the reason; the list written by its set (L4).
- **Paraphrase drift:** a handoff restates a long or decisive source in other words. **Instead:** keep it verbatim and cite it (L6).
- **Recall from memory:** after a context loss, what was decided is rebuilt from impression. **Instead:** read it back from the record (L6).
- **Stale check:** a check, fixture or walk keeps the expectations of a contract that has changed, and fails on correct work or passes on wrong work. **Instead:** re-derive it from the new contract when the contract changes (L6).
- **Under-use:** the work fed in small steps where one sitting holds it, instructed case by case where a principle decides the cases, or judged by checks without a goal run. **Instead:** the one-shot cycle (L7).

---

## 4. Signals

The two trajectory cues come first and take precedence over single-event cues.

1. **S1. Spiral.** The same problem returns in another form; checks or rules multiply while results do not; a rule is patched again for a case it misjudged; a fix is justified only by an earlier fix → apply **L1, L2, L4**; stop, find the default that started the chain, correct it there.
2. **S2. Virtuous cycle.** Matching a decision to its kind, or removing an element, resolves several problems; a principle decides a case it never named → elevate the pattern, and generalize it only after it holds on a materially different case.
3. **S3.** A failure is answered with something new before its cause is named → **L1**; *Accretion*.
4. **S4.** Work is too big for one sitting, or parts wait on each other or merge unjudged → **L1, L5**; *Splitting instead of cutting*.
5. **S5.** A fix names one case, or two rules contradict each other → **L2**; *Local rule*.
6. **S6.** Hours of work without a verdict; a stall, a reset, a broken assumption or a contradicted test passes without a step back → **L2**; *Momentum*.
7. **S7.** Checks take longer than building; a check is written for behaviour that already held; whole-system checks run before the stage that judges the whole; progress is reported as checks → **L3, L5**; *Verification by volume*, *Counterfeit progress*.
8. **S8.** A judgment instruction asks for exact wording or full coverage; code matches words, counts events or reads side effects to decide meaning; a rule's exceptions keep growing; a decision with ambiguity is handled as deterministic; an exact rule fails or blocks on a case it never met → **L4**; *Code-like judgment*, *Judging code*, *Closed rule over an open set*.
9. **S9.** "Every", "all", "always" or "never" governs a workload, a scope or a frequency → **L4**; *Absolute workload*.
10. **S10.** The model follows the letter of a rule into a wrong result, copies an example's surface, or a list ends in "etc." without the criterion that defines its set → **L4**; *Reasonless rule and unmatched lists*.
11. **S11.** Work matches a handoff and contradicts its source; a context was lost and what was decided is restated without reading the record; a check fails on work that meets the current contract → **L6**; *Paraphrase drift*, *Recall from memory*, *Stale check*.
12. **S12.** Many small steps where one sitting would hold the whole; an instruction listing cases a principle would decide; work judged without a real run → **L7**; *Under-use*.

---

## 5. Applying this document

To a prompt, flow, mechanism or check: classify each instruction and each check by kind first (§1.3), then read it against the five defaults with the default test. Correct where one line changes the decision; a default built into a mechanism (a wrong kind in code, a workload in an absolute) gets a structural correction, never a stack of lines. Concrete thresholds (how much work fits one sitting, which checks a stage runs) belong to the system that applies these principles, written as guides with their reasons and verified on real results before they are trusted. A correction is validated only when a real result shows the default no longer acting; until then it is a proposal.
