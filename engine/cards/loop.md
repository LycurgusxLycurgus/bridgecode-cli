LOOP: step back → build → see it work → save, one shot at a time.
1. STEP BACK, the full template, before each shot. Its Next is the one-block: the whole shot. DEFINE's step back serves the first shot.
2. BUILD. `{{cmd}} shot` aims at every open criterion, CORE first, so that if the sitting runs out, what exists is the vital part, whole. Build all or almost all of it in one sitting. Delete what it makes obsolete.
3. SEE IT WORK. Use the product the way the user will, on a real input: `{{cmd}} run <IDs> --files "<what the result rests on>" -- "<command>"`. Look at what came out, then `{{cmd}} judge <IDs> MET|NOT_MET "<what it shows about the goal>"`. A line of output such as `PASS G1.C1` settles that criterion by itself. There are two reasons to run something: it is new or changed and has not been seen working yet, or it is failing. One run may show many criteria. With several things to see, begin with the run whose answer can save the most: a short one that can make a long one unnecessary goes first, and one element of the product is enough when only that element is in doubt.
4. SAVE. Ask what this change could break that the goal needs, and decide: nothing more to run, something narrow, or everything. `{{cmd}} ratchet "<what you decided and why>"` saves what works; what is still open is what the next shot aims at. Without the text it prints the facts to decide with.
5. KEEP ONE CHECK only where losing the behaviour would damage the goal: the cheapest one that fails if it stops working, quoted between backticks in the criterion's evidence field.
THE DEBUG LOOP, after a failure and when the user reports one: the symptom → see it happen in a real run → the cause, as a class, at its origin → where it sits → the fix → see it work. The step back holds all of it, with its line `Where it sits: work|method|checks|surroundings|other · universal|local`:
- work: fix the cause once, where it begins.
- method: this engine, its cards or prompts are at fault. Never bend the work to suit them; it is reviewed at CONDENSE.
- checks: the check is wrong, and the work is not. Derive it again from the goal, or remove it.
- surroundings: the environment, the platform or a provider. Note it and run again.
- other: name it and act by judgment.
Then run what failed, and nothing else. `{{cmd}} revert "<why>"` puts the product back to BEST when starting over is cheaper than repairing.
SIGNALS are facts about the path so far (something keeps failing, nothing new is reached, proving costs more than building). Answer them in the next shot: `{{cmd}} shot "<what you conclude and do about it>"`. A loop-breaker, a planner or an explorer may help; you decide.
Nothing open: `{{cmd}} advance CONSOLIDATE`.
