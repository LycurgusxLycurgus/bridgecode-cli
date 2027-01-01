---
name: migration
description: Move the memory of an earlier version of Bridgecode (rubric.md, spec.md, architecture.md) to the current form without losing an obligation.
---

# Moving an older memory

Do this when the owner wants it, as a goal of its own. Until then the old files count where they are, and `agentic/memory.md` can simply link them. The product does not change.

A requirement outlives the work that introduced it, so a long rubric is never summarized: it is sorted by what still depends on each line.

1. **Keep the original whole.** It stays in Git, or in a copy, until the end.
2. **Sort each line by what depends on it today,** keeping its identifier. Something the product must keep doing. Why it is built this way, or how it is run. Work still to do. Something finished. Something no longer true.
3. **Compare the living ones with the latest source:** the owner's own words, then the project's specification, then what the product really does. When two disagree and their words do not settle it, ask.
4. **Put each one where it will be looked for.** What must keep holding goes to `agentic/memory/product.md`, grouped by the part of the product it belongs to, beside the check that already guards it. Reasons, traps and ways of working go to `agentic/memory/architecture.md`. Pending work goes to `## Later` in `agentic/goals.md`, or to the project's own roadmap. What was finished goes to `agentic/done/`. `agentic/default-styles.md` stays where it is.
5. **Write `agentic/memory.md`:** one line for each part, so a later agent opens only the one it needs. Split a file when people would look for its halves at different times, never to reach a size.
6. **Account for every line:** where it went, or why it was retired. Before moving a file, find what reads it (checks, scripts, other notes) and change those references too, without touching what the project keeps locked.
7. **Remove the old file last,** once nothing reads it.
