BRIDGECODE 4.6.12 — QUICK GUIDE — fusion edition (Claude Code, CLAUDE.md)

This edition works like the claude edition. It is kept so that fusion installations can update.

HOW TO ASK

Say what you want in your own words, small or large. Say what must stay as it is. If something is wrong, say what you saw.

THE FIRST LINES OF A REPLY

BRIDGECODE · ... says what the agent understood and what it will do. When it will change something, three short lines follow:
Direction: what the result depends on most.
Continuity: what you asked before that still holds, and what this replaces.
Correction: the real use that will show whether it works.
Correct it there if something is wrong.

WHAT IT ASKS YOU

Only what changes your request, cannot be undone or leaves this computer.

OPEN IDEAS

When you leave the direction open, the agent explores it alone and builds (auto), or explores it with you until you ask it to build (together). You chose when installing; "update --explore together" or "update --explore auto" changes it.

YOUR WORDS

Every message you send is kept whole inside the repository's .git folder. agentic/goals.md keeps your lasting limits in your words, what we are doing now and what waits. Read it and correct it when you like. Both stay on this computer.

WORK THAT CONTINUES

Ordinary work needs nothing special. For work over several days, the agent opens a goal and keeps what is settled, working, open and next. Come back in a new session and say "continue". When it is finished it moves to agentic/done/.

A SECOND LOOK

Each phase of a goal (understand, make it work, make it lean, deliver) ends with a fresh agent that tries to show what is wrong. It is quick when your agent is sure of the work and thorough when it is not. You are asked only when they cannot settle something.

PROJECT MEMORY

agentic/memory.md says what future work must know and where it is: what the product must keep doing, why it is built this way. Updates never overwrite agentic/.

SPECIALISTS AND TASTE

MAP.md lists the specialists (engineering, design, writing and others) that the agent opens before the decision their craft decides. For writing, copy, design and images, agentic/default-styles.md holds the model's default habits. Until it is calibrated, the agent names and avoids its own, and offers the calibration.

FOR THE CURIOUS

Action  What it does
start   Opens a goal
where   Shows where things stand, or searches your words and finished goals
save    Keeps a version and writes what works
review  Has a fresh agent look at a phase
finish  Compares with all you wrote and closes the goal

HOOKS

CLAUDE.md holds the policy. The hooks in .claude/settings.json keep your messages and remind the agent how to work. Trust the project and review them with /hooks once. Claude Code reads CLAUDE.md again itself after compaction.

AFTER UPDATING

Start a fresh Claude Code session.
