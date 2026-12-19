BRIDGECODE 4.6.7 — QUICK GUIDE — fusion edition (Claude Code root with Codex sub-agents, CLAUDE.md)

Tell your agent the outcome you want. Bridgecode picks one of four routes and states it on the first line of its reply:

  ASSESS            a review or an analysis: a judgment with evidence, no changes.
  DIRECT            a known change whose check already exists: the change and one real run, nothing else.
  KNOWN_SOLUTION    a task whose way of doing each feature is already known: built and judged through the engine.
  UNKNOWN_SOLUTION  anything uncertain, unfamiliar or driven by model output: built in place when the target is familiar. For an unfamiliar target the builder first works in a familiar form, then translates it under the same checks.

THE ENGINE

KNOWN_SOLUTION and UNKNOWN_SOLUTION work runs through a small engine in .bridgecode/engine/. It knows which step the task is in, tells the agent what that step needs, and refuses to skip a step the method requires: a step back before each attempt, the cheap checks before the real runs, a real run before progress is kept, or your answer to a question that is yours. It runs the checks itself and records what happened, so a claim in a report is something that ran. Each task gets its own branch (bc/<task>) and its own record in agentic/tasks/<task>/.

THE FINISH LINE

The agent first agrees the goals with you, then writes a rubric: one property per criterion, each tagged CORE (the vital few) or NON-CORE, each one decidable by a check, a real run read against the goal, or a reviewer. Each goal gets a run recipe: one command that runs the real product and the files that show the result. The rubric stays a draft while the core is built, every change logged with its reason, and freezes once every CORE criterion works; after that only a re-plan with you changes it, and at the end you see every CORE change against the first draft. You answer the decisions that are yours (goals, re-plans, acceptance, anything irreversible or public) as one question with a recommendation, answered yes, no, "yes, but…" or "no, but…", and the engine checks the words are yours; everything obvious and reversible the agent decides and logs.

THE WORK

The agent builds in shots: each one aims at every open criterion, core first, built in one sitting; cheap checks run first, then the goals' real runs, and what they show working is kept while the rest is the next shot's aim. A shot that breaks something already working is undone. When the same thing keeps failing, the engine calls for fresh loop-breakers or a re-plan you decide. One final gate runs everything end to end, has a fresh reviewer read what changed, and tidies the code and the memory. After every kept or undone shot you get one status line, a table per goal and the next action.

MEMORY

agentic/rubric.md contains the Specification and the criteria that evaluate it, agentic/architecture.md how the code does it, and agentic/default-styles.md the model's taste defaults. The installer never overwrites agentic/. The engine measures test volume and memory size and tells the agent when a budget is crossed.

TASTE

Writing, copy, frontend design and image generation start from the root model's own default style. The first time one of them matters, the agent asks your permission to calibrate it: it gives you a prompt to run in a fresh chat with the same model and paste back. Say no and it uses a labeled self-named default instead.

EXTENSIONS

Without extensions every role is your current model. The cheapGPT extension (cheap, cheap-100) gives the building to cheaper models; the cLoop extension (town, high) gives planning, judging, loop-breaking and exploring to a two-model council. They work alone or together, and only change who runs each role. In this edition they use Opus, Sonnet and Fable as Claude Code sub-agents and gpt-6.1-terra, gpt-6-luna and gpt-6.1-sol through codex exec. Install them with --extension.

REPORTING A METHOD PROBLEM

When Bridgecode itself got in the way (the engine, its cards, the policy or the hook), ask the agent to report it once the task is accepted or stopped. It reports only a failure it recorded during the work as a method problem and that would recur in other projects; a bug in your product is not reported. It shows you the exact report, with private paths, emails and credentials refused, and its sha256, and asks once. Your next message decides; a no sends nothing. Nothing ever leaves the project unless you configure a sink in .bridgecode/report-sink.json, for example {"command":["node","<path>/issue-sink.mjs","submit","--sink","<folder>","--consent","temporary/report-consent.json"],"preview":["node","<path>/issue-sink.mjs","preview"]}; without one you get the approved report to file yourself.

HOOKS AND FILES

CLAUDE.md holds the whole policy; bridgecode/ holds the specialists; .bridgecode/engine/ holds the engine, its flow, its cards and the role assignment. The hooks in .claude/settings.json show the task's status line every turn, record your messages so the engine can check that a decision really came from you, and remind the agent after compaction (Claude Code re-reads CLAUDE.md itself). Review them with /hooks once. With an extension installed, the CLI also allows Bash(codex exec:*) so Codex models can run as sub-agents; you need a working Codex login. Bridgecode never writes into AGENTS.md in this edition, because the Codex sessions it launches would read it as their own policy. Start a fresh session after installing or updating.
