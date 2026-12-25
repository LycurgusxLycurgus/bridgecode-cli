BRIDGECODE 4.6.8 — QUICK GUIDE — fusion edition (Claude Code root with Codex sub-agents, CLAUDE.md)

Tell your agent the outcome you want. Bridgecode picks one of four routes and states it on the first line of its reply:

  ASSESS            a review or an analysis: a judgment with evidence, no changes.
  DIRECT            a known change that fits in one sitting: a step back, the change, and seeing it work.
  KNOWN_SOLUTION    a task whose way of doing each feature is already known: built and judged through the engine.
  UNKNOWN_SOLUTION  anything uncertain, unfamiliar or driven by model output: built in place when the target is familiar. For an unfamiliar target the builder first works in a familiar form, then translates it under the same checks.

THE ENGINE

KNOWN_SOLUTION and UNKNOWN_SOLUTION work runs through a small engine in .bridgecode/engine/. It keeps the facts: what changed, what each run showed and how long it took, whether that still holds, and what you said. The agent decides what to build and what is worth running. The engine refuses very little: building without first stepping back to look at the whole, saving without saying what the change could break, claiming something nothing shows, or closing with something still open. Each task gets its own branch (bc/<task>) and its own record in agentic/tasks/<task>/.

THE FINISH LINE

The agent sets the goals from your request: the best version of it you would be glad to receive, with nothing it does not need. You see them with the finished work. It asks first only when two readings would lead to different products, or when a wrong choice would be serious or hard to undo. If you want to define the work together, say so. The goals live in agentic/rubric.md with a few criteria each, CORE (what the goal cannot do without) or NON-CORE. The decisions that are yours (a change to what you asked for, accepting the work, anything irreversible or public) come as one question with a recommendation. Answer yes, no, "yes, but…" or "no, but…"; the engine checks that the words are yours.

THE WORK

DEFINE decides what to reach. LOOP builds it, uses the real product the way you will, and saves what works. When something fails, the agent finds the cause before changing anything. CONSOLIDATE makes the finished work lean: code, checks and steps the goal does not need go away. There the agent decides, once, whether anything is left to run on the whole and whether a fresh reader should look. CONDENSE keeps what makes the next task cheaper: a rule, a line of memory, something for later. ACCEPT hands the work to you with one question.

MEMORY

agentic/rubric.md contains the Specification and the criteria that evaluate it, agentic/architecture.md how the code does it, and agentic/default-styles.md the model's taste defaults. The installer never overwrites agentic/. The engine measures test volume and memory size and tells the agent when a budget is crossed.

TASTE

Writing, copy, frontend design and image generation start from the root model's own default style. Until it is calibrated, the agent works with a labeled self-named default and offers the calibration with the finished work: it gives you a prompt to run in a fresh chat with the same model and paste back.

EXTENSIONS

Without extensions every role is your current model. The cheapGPT extension (cheap, cheap-100) gives the building to cheaper models; the cLoop extension (town, high) gives planning, judging, loop-breaking and exploring to a two-model council. They work alone or together, and only change who runs each role. In this edition they use Opus, Sonnet and Fable as Claude Code sub-agents and gpt-6.1-terra, gpt-6-luna and gpt-6.1-sol through codex exec. Install them with --extension.

REPORTING A METHOD PROBLEM

When Bridgecode itself got in the way (the engine, its cards, the policy or the hook), the agent prepares a report at the end of the task, or when you ask. It covers only a failure it recorded during the work as a method problem and that would recur in other projects; a bug in your product is not reported. It shows you the exact report, with private paths, emails and credentials refused, and its sha256, and asks once. Your next message decides; a no sends nothing. Nothing ever leaves the project unless you configure a sink in .bridgecode/report-sink.json, for example {"command":["node","<path>/issue-sink.mjs","submit","--sink","<folder>","--consent","temporary/report-consent.json"],"preview":["node","<path>/issue-sink.mjs","preview"]}; without one you get the approved report to file yourself.

HOOKS AND FILES

CLAUDE.md holds the policy; bridgecode/ holds the specialists and MAP.md, which says when to open each one; .bridgecode/engine/ holds the engine, its flow, its cards and the role assignment. The hooks in .claude/settings.json give the agent the map when a session starts, show the task's status line every turn, record your messages so the engine can check that a decision really came from you, and remind the agent after compaction (Claude Code re-reads CLAUDE.md itself). Review them with /hooks once. With an extension installed, the CLI also allows Bash(codex exec:*) so Codex models can run as sub-agents; you need a working Codex login. Bridgecode never writes into AGENTS.md in this edition, because the Codex sessions it launches would read it as their own policy. Start a fresh session after installing or updating.
