---
card: redefine
state: REDEFINE
role: root
---
Record the full step back through stdin or stepback --file temporary/<slug>/stepback.md, never in a product file.
REDEFINE: the plan, not the builder, is at fault: a forced re-plan (a recipe changed again and again), a conflict, or the user's no to the result. The planner re-plans; the user decides once, on the whole plan.
1. `{{cmd}} call planner` (with two planner seats, call both and give them the identical assignment; launch both before reading either reply, read both, and decide each difference with its basis in the one-block); append what was tried, what keeps failing and why (the goal runs, the judgings, the debug records, the falsified premises), the conflict if there is one, and the user's comment if they gave one. Label your own theory an unverified hypothesis.
2. Record the planner's step back from its reply, then its re-plan as the one-block (`{{cmd}} block "<the step at fault, what changes, what is removed, where it resumes>"`). DEFINE when the finish line changes (goals, criteria or recipes), LOOP when only the way to the same finish line changes.
3. Prefer subtraction: a rubric change counts as zero progress. First decide whether a conflicting test or recipe is simply stale.
4. The user's one decision: the re-plan in plain words, what differs from their comment and anything it newly commits to, the options, the trade-offs and your recommendation: `{{cmd}} question --kind replan "<…>"`, then `{{cmd}} answer --q <n> yes|no|yes-but|no-but --quote "<their words>"`. Yes → `{{cmd}} advance DEFINE|LOOP` as re-planned. No → `{{cmd}} advance DEFINE|LOOP` keeping the current plan, or the planner re-plans with their comment. A "yes, but…" or "no, but…" revises the re-plan, asked again.
5. The user may stop the task instead: `{{cmd}} question --kind stop "<stop the task?>"`, their yes, then `{{cmd}} advance STOPPED`.
