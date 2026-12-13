THE FUNDAMENTAL FLOW

    ROUTE  BRIDGECODE: <ASSESS|DIRECT|KNOWN_SOLUTION|UNKNOWN_SOLUTION> — <reason>
      ├─ no change ──────────────────────────▶ ASSESS: step back, judge with evidence
      ├─ KNOWN, one shot, recipe exists ─────▶ DIRECT: the loop once, no task record
      └─ otherwise ─▶ DEFINE ─▶ LOOP (shot × N) ─▶ GATE ─▶ ACCEPT ─▶ DONE
                        ▲         │  ▲              │        │
                        │         │  └─ fix, gate ◀─┘        │ no → LOOP
                        │         ▼     again (smaller)      │
                        │       DEBUG (any failure; a user's report)
                        └── REDEFINE (a conflict or a forced re-plan; the user decides) · STOPPED

THE FUNDAMENTAL LOOP: step back → build → cheap checks → goal run → ratchet

    STEP BACK (full) + ONE-BLOCK
      shot (aimed at every open criterion, CORE first)
      ─▶ build all or almost all in one sitting
      ─▶ run: typecheck/lint → affected existing tests → the locked law checks
      ─▶ run --goal: the recipes of the goals due; judge the named fields
      ─▶ ratchet: commit what is MET, BEST moves (--partial keeps what is MET)
      ─▶ a failure: STEP BACK (full) ─▶ the debug sub-loop ─▶ rerun only what failed or what the fix touched

Transitions: DEFINE→LOOP (rubric parses, a recipe per goal, laws locked) · LOOP→GATE (nothing required open) · GATE→LOOP (a failure, or a criterion reopened) · GATE→ACCEPT (the gate complete) · ACCEPT→DONE (the user's yes) · ACCEPT→LOOP · any→REDEFINE (--why) · REDEFINE→DEFINE|LOOP (the user's decision) · →STOPPED (the user's yes to stopping).
