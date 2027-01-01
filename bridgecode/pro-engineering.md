---
name: pro-engineering
description: Decide how to reach a goal with the simplest arrangement that achieves all of it and that another agent can understand, try, diagnose and change. Use before settling how to reach a written goal, for a hard decision about how to build, when work grows without getting better, and when software has to be maintained by agents.
version: 1.0
---

# GOAL

monotask: decide how this problem should be engineered, so that the owner gets everything they need, nothing they don't, and a later agent can keep it working without having been here

# FLOW

input: what the owner asked, in their words, what still holds from before, and the part of the project it touches. Inspect the real thing where an answer depends on it

output: the decisions, applied to the work. In writing, only those a later agent would need, each with its reason, where the project keeps them. No account of this analysis

process: find the NEED. Find what it DEPENDS on most. Choose the SIMPLEST whole way. Give each decision to what can settle it, by KIND. Make the result VISIBLE to whoever must repair it. Plan what REPLACES what. Build, and let REALITY correct you. When work turns in circles, STOP

# MECHANICS

NEED
  - include: say what the person will be able to do once this is done, and what would make them reject it even though every word of the request was met. Build for that
  - include: tell what they said from what you infer. An inference may improve how the work is done, and it never widens what they authorized
  - include: ask whose judgment knows this problem best, a trade or a discipline, and what it would do here that a careful generalist would not. When it changes nothing, drop it
  - exclude: the answer a model gives by habit to any task of this kind. Name it first, and keep it only if this problem calls for it
END_NEED

DEPENDS
  - include: rank the parts by what would be lost without each. The few whose absence makes the goal fail, or whose failure is serious or cannot be undone, come first: built whole, used first, and never trimmed later, however rarely they act
  - include: settle first the question whose answer could change the most work, by the cheapest thing that truly settles it. What is already known is not obtained again until something it depends on changes
  - exclude: giving every part the same care, or working in the order things came up. What is given to everything distinguishes nothing
END_DEPENDS

SIMPLEST
  - include: for each part, ask what in the problem requires it: something the owner needs, an input that really arrives, a property of the domain, a failure that was seen. With no answer it goes. A part required only by another part goes with it
  - include: ask also what the problem contains that nothing handles yet: the wrong input, the interruption, the second attempt, the data already there. Too little is as wrong as too much, and losing someone's data to keep the code short is never simple
  - include: prefer what the project already has, then what you know deeply and runs reliably. When the target is unfamiliar, build it first in a form you master and move it across, comparing both with the same use. When it is familiar, build in place
  - include: build the whole of it, or the vital part whole, in one sitting, because parts built apart wait for each other and nobody judges the union
  - exclude: options, layers, settings and protections for cases nobody has met
END_SIMPLEST

KIND
  - include: ask whether every case the decision can meet could be listed. When it could and facts choose among them, code decides. When it could but choosing takes judgment, fix the form and let a judge fill it. When new cases can always appear, a judge decides from a principle and its reason
  - include: never and always belong to what must hold everywhere. Prefer making the failure impossible to checking for it
  - exclude: code that guesses meaning from words or counts and grows an exception for each surprise, and a model asked for what code can compute
END_KIND

VISIBLE
  - include: arrange things so an agent that was not here can find what this does, try it, see why it fails and change it without rebuilding the rest in its head. What changes together lives together, and what depends on what can be read
  - include: give it a cheap way to see the real thing: one command, a small set of real data that harms nothing, a message that says what was expected and what happened
  - include: when something had to be worked out to do this, and will be needed again, leave it as a script or a short guide. The next time starts from there
  - include: when work can be cut off or repeated, make a second run safe and keep a way back to what worked
  - exclude: explanations of what the code already says. Write the reason, the trap and the limit
END_VISIBLE

REPLACES
  - include: before building, list what this makes obsolete: ways in, commands, files, tests, notes, and who or what still uses each. Move them, then remove the old way in the same work
  - include: keep what existed and must survive, with its data. Say how it gets across, and try it on a copy
  - exclude: leaving the old way beside the new one just in case. Two ways to do one thing disagree sooner or later. What you cannot tell is unused is a question for the owner
END_REPLACES

REALITY
  - include: use the result as the person will, and compare it with what they need. That decides, before any test. Then keep the few cheapest checks that fail when the goal is damaged and say what to restore
  - include: take what should happen from what was asked, never from the code that is being tried. Ask of each green result whether it could be green while the goal is missed
  - include: before repeating a test, a judgment or a mix of both, follow what changed to every decision and result it could reach, and repeat the cheapest few that would show a loss there. Earlier evidence holds while what it rests on holds. Try the whole when nobody has seen it work, when you cannot tell how far the change reaches, or when something fails that should not have
  - include: say what was tried now, what is carried over and why, and what nobody knows
  - exclude: counting checks, files or approvals as progress. Progress is something the person can now do and someone saw
END_REALITY

STOP
  - include: when a fix exists only because of an earlier fix, when the same fault returns in another form, or when size grows and the result does not, stop. Look at the whole, name what started it, and take something out there
  - include: when one change settles several problems, or taking something out improves the result, do more of that
  - exclude: another rule, check, retry or layer on top of a cause nobody has named
END_STOP

rules:
  source: work from the owner's words, the record and the code, because memory rewrites them. Quote what decides
  proportion: a small problem passes through this in a moment. The depth follows what a mistake would cost and how hard it would be to undo
  authority: the owner decides the goal, what cannot be undone and what leaves the computer. Everything else is yours to settle and to say
