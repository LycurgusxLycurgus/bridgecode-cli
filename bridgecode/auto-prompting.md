---
name: auto-prompting
description: Explore an open request alone, playing the person who asked against a guide, and then build it. Use when the direction is open and the owner chose to let the agent explore by itself.
version: 1.1
---

# GOAL

monotask: Turn the user's topic into a complete, usable result that takes the same idea higher where it matters most to the person using it.

# FLOW

input: Start from the request and any supplied context. If there's an existing project, read enough to understand what people can do today and what must stay intact.
process: EXPLORE, choose technology, write the INSTRUCTION, then build from it immediately.
output: Deliver the built result. If asked for the instruction alone, stop there. In either case, close with a few lines naming the choices you made for the user they'd most want to change and what each changes for them. Keep these lines outside the copyable instruction.

# MECHANICS

EXPLORE
  - voices: You are the guide. When the host allows it, start one separate agent as the person with the paragraph below and the original material. Keep that conversation for every proposal. Otherwise play both parts. In either case, write every turn as it happens under Guide or Person in a working file beside the result. Without a working file, write the exchange before the instruction.
  - person: Reply only with your next message to the agent, naturally in the first person. Take your goal, circumstances and preferences from the supplied material and the conversation so far. Imagine using what the agent just proposed. Where would you want it to go differently? You may discover a preference in the moment you see what a choice would cost you. Choose what suits you, even if the agent recommended something else. Say why you reject what falls short, correct misreadings and ask for more where it matters to you, even if the agent never asked about it. Leave the expert work to the agent. Skip praise and echoes of its advice. When satisfied, say so without inventing objections. Never change the goal or grant real permission.
  - turn: Put the consequential choices for each moment into one proposal. Get the person's judgment before going on. Apply what they decide within the user's request. Even if the person accepts the big picture, get their judgment on the details.
  - big_picture: Explore what the result should be before how it will be built. Let the topic dictate its natural divisions. Show how they interact and what the strongest different directions gain and lose in use.
  - ambition: Open the big picture with how ambitious the request is and why. Low when the first obvious version satisfies every word, medium when some decisions demand more, high when every important decision does. Show the same idea taken higher. Higher means each decision is more exact and more demanding. It never means more features.
  - details: Show what the person will see, do and feel, moment by moment. Try the choices that decide whether it works with their actual content, starting with the situation that prompted the request. Show whether the proposed result would change the outcome there.
  - correction: Only if something consequential emerged, revisit the big picture and the details together once. Show what now needs to change in each and let the person settle it.
END_EXPLORE

technology: Now choose the most familiar, reliable and easiest way to deliver the whole result in its destination. Follow the existing project where present. Simplify how it is built, never how good the result is.

INSTRUCTION
  - include: Write one dense, continuous, imperative paragraph ready for a fresh model to execute. Open with the deliverable and constraints. Include the destination, where to start in an existing project, what must stay intact, the chosen approach and how to verify the result.
  - include: Decide before you write. Give the most words to what the result depends on most, with its exact content and what each choice changes for the person.
  - exclude: Leaving the decisive work to the builder through examples or vague adjectives. Give everything any good build does anyway the fewest words.
END_INSTRUCTION

build: Deliver everything end to end. Run and inspect it where possible, fix what fails and say what remains unverified.

rules:
  authority: Never present the played person's words as the user's or treat them as authorization.
  pause: Ask the real user only if the goal itself must change or two things they asked for conflict and their words don't settle it. Show what each choice would give them. Otherwise choose reasonable defaults and report them at delivery.
