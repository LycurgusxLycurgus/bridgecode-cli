---
name: map
description: The map of Bridgecode. What each part holds and when to open it. The hook and the engine deliver it when a session starts, after compaction and when a task opens.
---

# Map of Bridgecode

Bridgecode exists to reach an ambitious goal fast, better than it was asked for and easy to use. The main file says how to work. This map says where everything else is. Open a part when its moment comes, and read it whole.

## Specialists, in `bridgecode/`

| File | Open it when |
| --- | --- |
| `best-agent.md` | you must find what the person really wants, or whose judgment fits the problem: DEFINE, ASSESS, a changed intent |
| `default-practices.md` | you are about to do what a model does by habit: DEFINE, CONSOLIDATE, work that grows without getting better |
| `bertram-gilfoyle.md` | something may be more complex than its problem: choosing a mechanism, CONSOLIDATE, a fix that needs another fix |
| `signal.md` | you must decide what matters most, what goes first or what to remove, in any material |
| `tony-stark.md` | you build something an AI must understand, check and repair by itself, or a part that calls a model |
| `monoprompting.md` | you write or change a prompt |
| `taste.md` | the direction itself is the work (an identity, a voice, options to choose from), or a craft without its own specialist; also to create a default style |
| `design.md` | an interface, a page, a chart or anything with a layout. It holds its own choice of direction, so `taste.md` is not needed too |
| `writing.md` | prose people will read: documents, articles, messages, help texts |
| `copywriting.md` | words that must make someone act: landing pages, offers, buttons, launches |
| `imagegen.md` | a generated image |
| `distillation.md` | a long text must become short without losing what matters; the project's writing rule |
| `memory.md` | you write the project's rubric or architecture, at the first task of a project and at CONDENSE |

## Project memory, in `agentic/`

- `rubric.md`: what the user asked for (Specification), the goals and criteria, the rules the product must respect (Vetoes) and what waits (Backlog).
- `architecture.md`: how the product is built and why, with its own Vetoes.
- `default-styles.md`: the habits of each model in each craft, once they were calibrated.
- `tasks/<slug>/`: the engine's record of each task. Read it with `report` and `recall`, which searches every task ever recorded, in the words written then; never edit it.

## Cards, in `.bridgecode/engine/cards/`

The engine prints the card of each step when you enter it, and writes the card of each delegate into its packet, so there is nothing to look for. `define`, `loop`, `consolidate`, `condense`, `accept` and `done` are the steps; `flow` is the whole; `stepback` is the template. Delegates: `judge` (the fresh reader), `planner`, `breaker`, `explorer`, `dynamic` and `mechanical` (builders).

## Seeing the result

The product is seen the way its user meets it, with what the machine already has:
- A page: an installed Chrome or Edge takes its picture without opening a window: `<browser> --headless --user-data-dir=<a new empty folder> --window-size=1280,1600 --screenshot=<absolute path of the picture> <file or address>`. It needs that folder of its own when a browser is already open, and the picture appears when it finishes: PowerShell does not wait for it, so there use `Start-Process -Wait`. Look at the picture, and take one at a phone's width too. To click and type, use a browser tool the host offers, or a browser automation library when one is at hand.
- A command or an API: call it with a real input and read the answer.
- A document, an image or a sound: open it as it will be delivered.
One missing tool is not the end: look for another way before saying something stays unseen.

## Commands

A task, in order:

```
{{cmd}} init KNOWN_SOLUTION|UNKNOWN_SOLUTION <slug> "<reason>"     opens the task on its branch
{{cmd}} stepback                                 the full step back, through stdin
{{cmd}} draft "<reason>" [--reopen <IDs>]         records the rubric
{{cmd}} shot ["<what for>"]                       starts building
{{cmd}} run [<IDs>] [--files "<globs>"] [--artifacts "<paths>"] [--cwd <dir>] [--again "<why>"] -- "<command>"
                                                  runs the product and keeps what it showed; with IDs alone, their last command runs again
{{cmd}} judge <IDs> MET|NOT_MET "<what it shows about the goal>"
{{cmd}} ratchet "<what it could break, and what you ran or not>"   saves what works
{{cmd}} revert "<why>" [--close]                  puts the product back to BEST
{{cmd}} advance CONSOLIDATE|CONDENSE|DONE|LOOP|DEFINE --why "<…>"|STOPPED
{{cmd}} consolidate "<what became leaner>" --whole "<everything|part|nothing>: <why>" --review "<yes|no>: <why>"
{{cmd}} finding <n> fix|backlog|drop "<why>"      settles what a reader found
{{cmd}} condense "<what this task leaves>"        saves the memory and hands the work over
{{cmd}} answer --q <n> yes|no|yes-but|no-but --quote "<the user's words>"
```

To see and keep: `status`, `report [--friction]`, `recall <regex>`, `flow`, `card <name>`, `map`, `metrics`, `note "<text>"`, `solution KNOWN_SOLUTION|UNKNOWN_SOLUTION`.

Delegates: `call reviewer|planner|loop-breaker|explorer|builder-dynamic|builder-mechanical [--ids <IDs>] [--worktree] [--key <seat>] [--narrow "<the one question left>"]`, then `check --call <id>` and, for a reviewer, `judge --call <id>`.

Less often: `question --kind accept|stop|replan|other "<question>"`, `issue draft` (a failure of the method itself), `migrate --task <slug>` (a task of an earlier version), `recover --task <slug>` (the previous save), `merge-spec`.
