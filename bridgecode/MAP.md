---
name: map
description: The manual and index of Bridgecode. What help there is, where it is, and when to open it.
---

# Map of Bridgecode

The main instruction file says how to work. This map says what else there is. Open a part when its moment comes, and read it whole. Most work needs one of them or none.

## Specialists, in `bridgecode/`

| File | Open it when |
| --- | --- |
| `pro-engineering.md` | you settle how to reach a written goal, face a hard decision about how to build, or the work grows without getting better |
| `auto-prompting.md` | the direction is open and the owner lets you explore alone (`explore: auto`) |
| `trek-prompting.md` | the direction is open and the owner wants to explore with you (`explore: together`) |
| `monoprompting.md` | you write or change a prompt |
| `distillation.md` | a long text or prompt must become short without losing what matters; the project's writing rule |
| `taste.md` | the direction itself is the work (an identity, a voice, options to choose from), or a craft without its own specialist; also to create a default style |
| `design.md` | an interface, a page, a chart or anything with a layout. It holds its own choice of direction, so `taste.md` is not needed too |
| `writing.md` | prose people will read: documents, articles, messages, help texts |
| `copywriting.md` | words that must make someone act: landing pages, offers, buttons, launches |
| `imagegen.md` | a generated image |

## Memory, in `agentic/`

| File | Answers | Until when |
| --- | --- | --- |
| `goals.md` | What are we trying to do now? The owner's lasting limits, the open goal and what waits. Private to this computer. | Each line until it is finished or changed |
| `memory.md` | What must future work know? An index, one line for each part: what it holds and where it is. A document the project already has is linked, not copied. A rule too small for a file of its own can be written here. | While it is true |
| `memory/product.md` | What must the product keep doing, for whom, with its limits and exceptions? | Until the owner changes it |
| `memory/architecture.md` | Why is it built this way, what was tried and failed, and how is it run, tried and updated? | Until the reason is gone |
| `default-styles.md` | What does this model do by habit in each craft? Written once a craft is calibrated. | Until the model changes |
| `done/` | What was finished, and where is the evidence? `index.md` lists it. Private to this computer. | Always |
| `temporary/` in the project | What are we using only to get there? | Until what matters has moved |

Write a file only when it has something to say. Keep each entry to a line or two with its reason, and remove what stopped being true. Read the least that decides the next step, and keep the whole source within reach: `where "<words>"` searches the owner's messages and the finished goals. Memory of an earlier version (`rubric.md`, `architecture.md`, `spec.md`, `tasks/`) still counts where it is; `bridgecode/migration.md` says how to move it.

## Commands

Each begins with `node .bridgecode/engine/engine.mjs`: `start`, `where`, `save`, `review`, `finish`. `help` explains them.

## Seeing the result

The product is seen the way its user meets it, with what the machine already has:
- A page: an installed Chrome or Edge takes its picture without opening a window: `<browser> --headless --user-data-dir=<a new empty folder outside the project> --window-size=1280,1600 --screenshot=<absolute path of the picture> <file or address>`. It needs that folder of its own when a browser is already open, and the picture appears when it finishes: PowerShell does not wait for it, so there use `Start-Process -Wait`. Look at the picture, and take one at a phone's width too. To click and type, use a browser tool the host offers, or a browser automation library when one is at hand.
- A command or an API: call it with a real input and read the answer.
- A document, an image or a sound: open it as it will be delivered.
One missing tool is not the end: look for another way before saying something stays unseen.
