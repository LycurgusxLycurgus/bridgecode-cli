CONSOLIDATE: it works; now make it lean. The same result with less: less code, fewer checks, less time, fewer resources. This is a build with a different aim, not an inspection.
1. STEP BACK on the whole, from the facts printed here: what in all this does the goal no longer need?
2. REMOVE AND SIMPLIFY, by the 80/20 of the goal:
- Every check, test and script that does not protect what the goal cannot do without goes away. Keep the cheapest one that would fail if a vital part stopped working. A check that only confirms how the code is written, repeats another or guards something nobody would miss is noise.
- Merge what does the same thing twice. Remove code, options, files and layers nothing uses. Make what is slow or heavy cheaper when a user would notice.
- When everything left is needed, change nothing and say why.
`{{cmd}} shot "<what becomes leaner>"`, then ratchet, as in LOOP. With nothing to change, no shot is needed.
3. TWO DECISIONS, once, on the lean version:
- The whole: did the parts ever work together, as the user will use them? If a run that still holds shows it, run nothing. If a part joined later, run that part. If they were never seen together, run everything once.
- A fresh reader: after using it, is something that matters still uncertain, which someone who did not build this could settle by reading? Name it. Costly or hard to notice errors are the usual case. When what you saw already settles it, no.
`{{cmd}} consolidate "<what became leaner or went away>" --whole "<everything|part|nothing>: <why>" --review "<yes|no>: <why>"`.
4. A reader, when you asked for one: `{{cmd}} call reviewer`; save its reply as out.md; `{{cmd}} check --call <id>`; `{{cmd}} judge --call <id>`. While it reads, continue with `{{cmd}} advance CONDENSE`. Each finding is yours to settle once: `{{cmd}} finding <n> fix|backlog|drop "<why>"`. Fix what damages the goal. After a fix, run what was fixed; the reader is not called again.
