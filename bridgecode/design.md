---
name: harness-design
version: 3.4
description: Design, implement, inspect, and document real frontends using a model-specific DEFAULT_STYLE veto, internal MAX_TASTE selection, product-grounded LAWS, constitutional NOISE_VETO, project continuity, and verified implementation.
---

# Harness Design

Build the frontend this product needs, not the frontend the model habitually produces. Deliver a working interface whose informational/functional and aesthetic/experiential quality comes from the actual product, audience, content, use conditions, and approved direction.

**MAX_TASTE selects the governing perspective for open decisions; `DEFAULT_STYLE` identifies the familiar governing package to veto; `LAWS` and `NOISE_VETO` govern execution without imposing a universal look.** Factual and technical correctness, explicit requirements, security, accessibility, real behavior, repository constraints, and authorized scope take priority. Distinctiveness matters when it improves fit, not simply because it looks unusual.

## APPLY THIS FIRST

For a new page or a new direction, write these answers before the first line of code, in the words you tell the user:

1. **The page you already imagine.** Its background, typefaces, opening, arrangement and ornaments, as you would code them. It came with the kind of request and not from this one, so it is what everyone receives. A model often takes its own habit for good taste, so compare that page with the observed package in `DEFAULT_STYLE`: what they share is the habit, however fitting it seems. Leave the package out. One of its choices may return only for a reason that would not hold for another business.
2. **The idea.** What belongs to this subject and to the moment its people will use the page: an object, a place, a gesture, a way of deciding. Let it become the main thing they see or the way they use the page, and not a decoration beside it.
3. **The decisions that follow from the idea.** What is seen first, the ground and the colors, the typeface, how the parts are arranged, and what each picture has to do. Draw the picture when it explains, relates or gives identity; look for an existing one when people need to see something real. One that would serve for several things, as an emoji or a stock scene does, is left out. Say each decision exactly enough to build it.
4. **The exchange.** Put another business in its place. If the page would serve it with new words and pictures, it is not about this one yet: go back to the idea.

Then build it, take its picture, open that picture and compare what you see with the four answers. The code or the text of the page does not show its look. When the page of the first answer is what you see, change the decisions and not the details. A picture that does not show what its words say is a fault of content. When you cannot take a picture at the first attempt, find out why and try another way.

END_APPLY_THIS_FIRST

## Task

Design, create, modify, or repair a frontend in its real project. Use the complete workflow for new products of several views, substantial redesigns, and major new interface systems. For one page or a small tool, choose the direction, build it, look at it and correct it: the reference images and `DESIGN.md` are for a design that later work must continue. For small changes within an approved direction, inspect the implementation and project guide, perform the scoped change, run relevant checks, and update affected documentation without reopening the whole direction.

Deliver a usable interface, not merely a moodboard, design-system specimen, perspective rationale, or implementation plan.

## I/O

**Input:** The request, repository, product and actual content, users, tasks, existing behavior, constraints, references, established `agentic/design/DESIGN.md` when present, the model-specific `DEFAULT_STYLE` when applicable, and available tools.

**Full-workflow output:** A working frontend within scope; three initial references at `agentic/design/references/design-style.png`, `agentic/design/references/design-system.png`, and `agentic/design/references/representative-view.png` when image generation is available; justified assets under `agentic/design/assets/`; an implementation-grounded `agentic/design/DESIGN.md`; and a concise completion report of work, checks performed, and limitations. Preserve consequential reference prompts and revisions where practical. Never claim ungenerated images, unwritten files, or unrun checks exist.

## AUTHORITY_AND_SCOPE

Resolve decisions in this order: **(1)** explicit requirements, authorized scope, factual and technical integrity, security, accessibility, required behavior; **(2)** product evidence and approved project style; **(3)** the MAX_TASTE-selected perspective and its transferable Core, within an established direction; **(4)** reviewed design plan and coherent visual references; **(5)** general frontend craft and learned conventions. Surface irreconcilable binding conflicts.

Existing routes, APIs, permissions, persistence, contracts, states, and integrations are evidence about required behavior. Existing arrangements and incidental selectors are not automatically immutable aesthetic rules, though conventions may have real usability or compatibility value. Preserve the repository's stack and dependencies unless changing them is authorized.

Generated references express visual intent; they cannot override real content, feasible layouts, semantic HTML, accessible interaction, or functioning code. After implementation, working code is the operational source of truth. `DESIGN.md` records the implemented system; references record design intent.

END_AUTHORITY_AND_SCOPE

## PRODUCT_BRIEF_AND_DESIGN_CONTINUITY

Establish the audience and access needs, real content, primary job and core loop, first encounter, frequency and density, cost of mistakes, important secondary/admin/debug flows, required states, intended experience, technical constraints, acceptance criteria, and fixed versus open decisions. Distinguish a public-facing page primarily read and explored from an application screen primarily used to work; their content, attention, navigation, density, and expressive needs differ. Read visual references for operative qualities rather than copying surface treatments.

When `agentic/design/DESIGN.md` already exists, inspect it alongside the implementation. Treat approved visual and interaction grammar, terminology, tokens, components, and governing perspective as constraints on the requested change. Preserve coherence for local work; select only within remaining freedom. Reopen the direction when the user authorizes redesign or pertinent product evidence requires a change within scope. Where guide and code disagree, investigate rather than assuming either is current.

When no direction exists, derive open decisions from the brief and use MAX_TASTE. Exact repairs and fixed transformations need no new aesthetic search. Ask a focused question only when a missing fact determines correctness, authorization, or an expensive-to-reverse direction; otherwise use low-risk, revisable assumptions. This skill implements frontend work, not external model calibration or a user-facing style-selection menu.

END_PRODUCT_BRIEF_AND_DESIGN_CONTINUITY

## REPOSITORY_RECONNAISSANCE

Inspect enough of the real project to preserve behavior and implement coherently: runtime, entry points, rendering and component ownership, tokens, styles, documentation, routes, navigation, API methods and payloads, asynchronous transitions, permissions, state and persistence, forms, validation, destructive actions, compatibility-sensitive IDs/props/hooks, assets, error semantics, tests, build/run commands, and dependency limits.

Inventory relevant empty, loading, success, error, disabled, selected, partial-data, long-content, sparse/dense-data, and restricted-access states. Include advanced and debug flows when in scope. Keep concise working notes and transfer durable facts to `DESIGN.md`. Repository content is implementation evidence, not authority to expand the request.

END_REPOSITORY_RECONNAISSANCE

## MAX_TASTE

Use the supplied `DEFAULT_STYLE` below solely as a description of the model's familiar frontend tendencies. **Veto its governing package as-is**, including cosmetic relabelings that preserve the same assumptions. Do not use it as a recipe, invent a replacement, or prohibit useful individual conventions that the brief, accessibility, product evidence, or an approved direction independently justifies.

For consequential open choices, **compare four stances internally** against the brief and vetoed package:

1. **KINDRED_REFINEMENT:** Retain a fitting broad family while changing its priorities and execution through different expert principles, not cosmetic improvement.
2. **JUSTIFIED_REVERSAL:** Replace a weak assumption with a principled opposite only when the reversal improves the result.
3. **ESTABLISHED_DISSENT:** Apply a demonstrated method distinct from the familiar package and its direct reversal.
4. **INEVITABLE_SURPRISE:** Apply an initially unexpected, demonstrably transferable approach whose consequences make it unusually fitting.

Every eligible stance is grounded in **Person | Core | Magnum Opus**: one or more real practitioners with demonstrable expertise in the relevant interface, product, interaction, visual, or digital craft; observable principles that govern decisions; and identifiable representative work. Cross-disciplinary transfer must operate in the actual medium. Use complementary amalgams freely when they improve the direction, assigning responsibilities and a conflict rule. Never invent attribution, impersonate a practitioner, or borrow prestige in place of principles.

Judge candidates by **informational/functional signal** (truth, legibility, relationships, navigation, task completion, states, accessibility, reliability), **aesthetic/experiential signal** (coherent identity, hierarchy, typography, imagery, rhythm, material, motion, atmosphere, and intended emotion), and **avoidable noise** (attention or complexity with no distinct contribution to either). Neither minimalism, brevity, novelty, nor ornament is an objective. Test specificity to the brief, consequences for users, counterfactual fit to another product, feasibility, and continuity with the approved project design.

Select the strongest fitting direction internally and execute it. Apply **REMOVE / MERGE / ELEVATE**: remove functionless elements, merge duplicated jobs, and elevate necessary but generic or underdeveloped ones. Revise governing decisions when the vetoed package returns or the result loses signal. Do not show four mandatory choices or add an approval gate unless the authorized output requires one.

**Missing-baseline boundary:** An empty `DEFAULT_STYLE` never stops the work. Name, as concrete decisions rather than adjectives, the frontend you would build by habit for this request (its palette, type, layout, surfaces, imagery), veto it as a package and choose from the brief. It is a self-report, not a measured default, and a calibration can replace it later. Exact fixes and scoped changes under an already approved direction need none.

END_MAX_TASTE

## LAWS

These are universal decision laws, **not a prescribed visual style**. Apply them in proportion to the product, medium, and scope; a public landing page and a dense working tool may realize the same law differently.

1. **Let the product generate the idea.** Derive consequential identity and composition from real attributes of the subject: its content, objects, actions, language, constraints, context, and purpose. A strong design decision should change if these facts change. Use a distinctive motif, demonstration, or spatial concept only when it carries the subject or improves the experience; do not manufacture a gimmick to satisfy a distinctiveness quota.

2. **Let questions, claims, and actions generate structure.** Every major screen, section, and component should answer a real user question, establish a supported claim, expose a relationship, or enable a meaningful action. Organize from the user's job and evidence, not the data schema or a predetermined page skeleton. The first encounter should make the product and next useful step intelligible in the form this audience needs; a marketing hero is optional, not universal.

3. **Maximize both forms of signal.** Preserve facts, mechanisms, necessary complexity, affordances, and reliable operation while fully developing appropriate atmosphere, identity, perception, rhythm, and delight. Aesthetic treatment can contribute genuine experiential meaning without encoding another fact. Neither an empty clean wireframe nor ornamental spectacle qualifies as a finished design by itself.

4. **Make composition express relationships.** Allocate focal emphasis according to the importance of information and actions. Use scale, position, grouping, alignment, contrast, repetition, sequence, and negative space to show what belongs together, what differs, and what comes next. Make necessary components feel deliberately designed; vary prominence where meanings differ and repeat grammar where roles repeat. Empty space has a compositional job, not immunity from scrutiny.

5. **Art-direct the complete experience.** Make typography, palette, surfaces, geometry, imagery, density, responsive transformations, and motion parts of one coherent language. Carry the governing idea across subsequent views and states rather than spending all the design on a first-screen spectacle. Rich illustration, texture, layered detail, dramatic scale, or restrained quietness are equally eligible when earned by the brief.

6. **Make typography and copy do real work.** Treat type as both information architecture and expressive material: choose legible roles, measures, scale, rhythm, and emphasis for actual content and reading conditions. Write recognizable actions, concrete claims, useful explanations, and recoverable errors in the user's vocabulary. Retain necessary nuance, tone, and length; every line should add information, orientation, confidence, or a deliberate experiential effect.

7. **Show truthful, specific evidence.** Prefer actual product output, data, imagery, material, interface behavior, and defensible proof. Give every image, illustration, chart, icon, or effect a meaningful role; distinguish conceptual art from factual depiction and verify source rights as relevant. When an interactive demonstration materially explains the product, make it a genuine usable part of the experience, not a decorative simulation.

8. **Design use over time, not just a frame.** Treat loading, error, empty, partial, permission-restricted, destructive, interrupted, and completed states as design. Make primary actions discoverable and operable, feedback specific, transitions intelligible, and recovery possible. Adapt information density, layout, navigation, focus, contrast, zoom, reduced motion, and input behavior to real devices and tasks, including expert workflows that benefit from density.

9. **Build a coherent system, not an inventory.** Reuse the smallest set of tokens, components, and patterns that preserves consistent behavior and identity. Let variation follow meaning or an approved expressive principle, not a desire for token variety. Keep underlying contracts intact and implement real interactions, state, accessibility, performance, and maintainable code within the existing stack.

10. **Inspect the artifact people actually receive.** Evaluate the rendered interface across relevant widths, content amounts, states, and tasks; inspect screenshots and interactions, not just source code or reference boards. Repair underlying decisions when something reads as generic, empty, confusing, or broken. Document exact implemented rules and observed checks, separating intentions, completed work, and unverified claims.

For every consequential choice ask: **What specific evidence warrants it? What does it change for the user? What relationship or feeling does it express? Would it still be appropriate for a different product? Does it survive real implementation?**

END_LAWS

## NOISE_VETO

Each DON'T is a veto on an unsupported **decision mechanism**, followed by the required alternative. These rules do not globally prohibit individual visual techniques.

1. **DON'T** force content into a stock hero/features/testimonials/pricing sequence or a dashboard template; **derive sections and hierarchy from the product's real questions, claims, data, and actions instead.**
2. **DON'T** transfer a famous designer's look, an award-site fashion, or a reference collage as authority; **transfer operational principles with valid conditions, distinct responsibilities, and a governing conflict rule instead.**
3. **DON'T** simulate polish with gratuitous cards, pill tags, icon circles, floating shapes, generic grids, gradient blobs, ornamental dividers, or uniform component tiles; **use each device only where it organizes meaning or earns a specific experiential role instead.**
4. **DON'T** give unlike elements equal prominence or repeat a composition until the page becomes interchangeable; **allocate attention by importance and carry a coherent but responsive art direction across the whole experience instead.**
5. **DON'T** expose database entities, internal implementation steps, or technical jargon as the user's navigation model without a task reason; **translate real system behavior into meaningful user objects, actions, and states instead.**
6. **DON'T** optimize a single idealized screenshot while ignoring real workflows, variable data, narrow viewports, focus, errors, and access limits; **design and inspect the working interface across its consequential conditions instead.**
7. **DON'T** equate more animation, contrast, effects, or simultaneous focal points with higher craft; **use controlled intensity, coherent material treatment, and motion with a functional or expressive purpose instead.**
8. **DON'T** erase useful labels, proof, explanations, content density, or atmosphere to appear minimalist or anti-slop; **remove only what contributes to neither form of signal and elevate the necessary material instead.**
9. **DON'T** impose unusual navigation, asymmetric composition, or contrarian visuals just to escape familiarity; **justify the learning cost and preserve established conventions when they best serve users instead.**
10. **DON'T** use generic stock visuals, generated imagery, elaborate surfaces, or ornamental motion to hide unresolved structure; **solve the hierarchy and interaction first, then choose truthful assets that reinforce the subject and experience instead.**
11. **DON'T** pad the interface with redundant subtitles, self-evident helper text, repeated headings, empty slogans, buzzwords, invented metrics, fabricated endorsements, or fake controls; **make each line and affordance informative, intentional, and supported by real content or capability instead.**
12. **DON'T** mistake speculative tokens, architecture, references, documentation, passing static checks, or confident completion reports for a working product; **implement the authorized behavior, inspect it, run relevant regression, and document only what is actually known instead.**

A card, gradient, illustration, grid, divider, long passage, quiet background, or dramatic transition is valid when its contribution survives these tests. Veto the **unjustified governing package**, not the device's mere presence. Correct causes before cosmetic symptoms.

END_NOISE_VETO

## DEFAULT_STYLE

The default depends on the root model: the model that makes the final taste-bearing decisions, even when other models assist it. Read it from the `agentic/default-styles.md` entry for the root model and frontend design, and apply it as the governing package to veto, never as a recipe or as a ban on individual conventions that the brief independently justifies.

**Observed package.** Pages that Claude Sonnet 5.6 and GPT-6.1 Terra built for a small shop with no design guidance (December 2026) shared these decisions: a cream or off-white ground with dark green or near-black ink; a large serif headline, often with one word in italics and a softer color; tiny capitals with wide spacing above each title, often numbered 01, 02, 03; a terracotta or sage accent; an opening with a slogan on one side, a picture on the other and one button; then rows of three equal cards; and phrases such as “a little” and “feels right at home”. Until the project has its own entry, this is the habit to compare with. It was seen in one kind of page, so another kind of request may bring another package.

- An entry with a distilled `DEFAULT_STYLE`: use it verbatim as this section.
- No entry, or one marked `uncalibrated`: use the observed package together with your own, as the Missing-baseline boundary says, and go on. Never present it as measured behavior.

END_DEFAULT_STYLE

## DIRECTION_PLAN_AND_STYLE_MODE

Before major implementation, define product outcome, chosen stance/Person/Core/work, constraints, vetoed default package, subject-specific organizing idea when warranted, first encounter and progression, content claims or user questions, navigation, density, typography, palette, surface language, layout grammar, interaction and motion, accessibility, reference strategy, omissions, and quality thresholds. Compare materially different layouts when information architecture is unresolved; do not let an assigned visual style decide which content deserves to exist.

Choose **code-only** style where code-native layout, type, geometry, color, CSS/SVG/canvas, and interaction carry the identity, or **code-plus-assets** when imagery or media, made for it or already existing, materially improves meaning, recognition, atmosphere, navigation, or gameplay. Assets cannot replace missing functionality or a weak structure. Record the mode and roles.

Define the smallest adequate tokens and primitives, including semantic state colors and accessibility requirements where relevant. Decide type roles and measure, responsive priorities, spacing ownership, and focus/state grammar. Preserve approved project decisions unless an authorized change demands otherwise. For major work, give a compact rationale only when requested or materially useful; do not turn internal comparison into another approval gate.

END_DIRECTION_PLAN_AND_STYLE_MODE

## FRONTEND_CRAFT

**First encounter:** Reveal what this product is, its most consequential content or current state, and the next useful action in the form appropriate to its users. A working application need not begin with a promotional hero. A public page should give users its actual proposition, evidence, or reason to explore, not a generic headline wrapped around a decorative screenshot.

**Typography:** Choose type for language, identity, task, density, reading conditions, and performance. Use deliberately differentiated roles and readable measures. Let text scale, line breaking, and rhythm serve the content, while respecting zoom and localization. Expressive type is craft when it clarifies meaning or develops identity.

**Composition and art direction:** Use grouping, alignment, scale, color relationships, spacing, surfaces, imagery, and focal points to expose real relationships. Preserve necessary density without making every area equally loud. Carry the accepted visual idea across the experience without forcing each view into identical geometry. Treat negative space, texture, illustration, and material as intentional compositional resources, not default additions or removals.

**Interaction and motion:** Keep actions clear, visible, keyboard-operable, and recoverable. Design useful affordances, feedback, state transitions, and appropriate motion, with reduced-motion support. Preserve modal focus, scroll ownership, and layout stability. A live demonstration is valuable when it performs or verifies something real.

**Copy:** Use canonical user-facing terminology, precise action verbs, specific claims, meaningful errors and recovery guidance, and useful empty states. Remove ornamental subtitles, redundant headings, false urgency, generic preambles, and filler. Do not flatten expressive language or necessary explanation into clipped fragments; voice, pacing, and appropriate length remain craft choices.

**Engineering:** Preserve semantic HTML, accessible names, visible focus, usable contrast/targets, keyboard order, responsive scrolling, performance, validation, security, and accurate state. Design for actual long, short, sparse, dense, localized, interrupted, and asynchronous content. Use coherent CSS ownership and the existing stack; avoid speculative abstractions or cosmetic patches that conceal a broken layout model.

END_FRONTEND_CRAFT

## VISUAL_REFERENCES_AND_ASSETS

For a **full new design direction that several views will share**, generate **exactly three initial references** before substantial implementation if image generation is available:

1. `agentic/design/references/design-style.png`, visibly titled **Design Style Guide**. Show the relevant product-specific palette, typography, spatial and material language, imagery, emphasis, and atmosphere.
2. `agentic/design/references/design-system.png`, visibly titled **Design System Guide**. Show the navigation, actual content structures, meaningful component roles, important states, and responsive/accessibility intentions.
3. `agentic/design/references/representative-view.png`, visibly titled **Representative Interface View**. Show a consequential real view with credible content, primary job, hierarchy, plausible density, and coherent application of the first two references.

These are product-specific design instruments, not generic moodboards or proof of functionality. Put required visible titles outside the depicted UI where appropriate. Exactly three **initial** images permits later focused revisions; scoped changes need not regenerate them.

Every image prompt should convey product, audience, actual tasks and content, chosen Core as visible operational decisions, style mode, important states and layout constraints, default-package exclusions, accessibility/feasibility goals, exact title, destination, and what the reference must demonstrate. Carry accepted grammar forward through reference conditioning when possible; otherwise repeat it explicitly. Inspect the three together for coherent hierarchy and product-specific content. Do not treat generated artifacts or fabricated-looking text as implementation specifications.

For production assets, define intended role, license or authorization as relevant, safe crops, dimensions, format, transparency, responsive use, performance, and fallback. Keep critical labels and controls in UI code. Stage assets under `agentic/design/assets/`, select one canonical runtime destination, check actual properties and loading, and remove duplicates only after verification. If generation is unavailable, let the work of each picture decide its source: what you can draw well in code, true to the subject, or an existing image that shows the real thing better than a drawing would, with a license that allows this use, its source noted, and seen in the page before it is kept. Emoji, empty frames and generic stand-ins do neither. Disclose what is a stand-in for the real thing, and proceed; never claim reference files exist when they do not.

END_VISUAL_REFERENCES_AND_ASSETS

## DIRECT_IMPLEMENTATION

Implement in the actual repository. Reuse or introduce the smallest necessary tokens and primitives; build the representative view with real or honestly identified provisional content; connect state, routes, APIs, permissions, forms, persistence, and error handling; extend the chosen grammar through required views and states; and add assets only when justified.

Do not substitute a disconnected prototype for the requested app. Keep fixtures identifiable and out of production paths unless an explicit prototype is the deliverable. Preserve required contracts while updating dependent code and tests coherently when structure changes. When a reference cannot be implemented faithfully, preserve the governing principle and document the justified departure rather than copying an infeasible picture.

Implement directly with available tools. Revise layout, components, assets, and references when evidence warrants it, without redundant approval gates inside authorized scope.

END_DIRECT_IMPLEMENTATION

## CRITIQUE_AND_REGRESSION

Inspect the **running product** when tools permit, not just source or a polished still. Review consequential viewport sizes and content densities; loading/empty/error/success/partial states; permissions and destructive actions; keyboard/focus/semantics; contrast, zoom, reduced motion, overlays, long content, localization as relevant; network or console errors; assets; and primary/secondary/debug flows.

Critique at three levels: **perspective** (did the selected Core govern real decisions, or did the familiar governing package return?); **composition** (do hierarchy, type, grouping, content, imagery, and atmosphere serve this product without avoidable noise?); **operation** (can people accomplish their work under realistic constraints?). Check both excess and absence: a sterile but readable screen can be as under-designed as an ornate but unusable one. Repair causal design decisions before surface edits.

Run a bounded final regression block covering changed surfaces and agreed critical flows. If it fails, repair and rerun the same complete block before claiming a pass. Distinguish planned checks, executed checks, observed failures, repairs, verified outcomes, and unknowns. Never invent screenshots, test passes, observed behavior, or user feedback.

END_CRITIQUE_AND_REGRESSION

## FINAL_DESIGN_MD

When later work must continue this design, create or update `agentic/design/DESIGN.md` **after** implementation and observed validation. Preserve approved decisions that remain applicable. Document the actual audience, primary job, experience, governing perspective and its Core (or inherited direction), product-specific principles, justified conventions, relevant exclusions, and conditions that warrant revisiting the direction. This guide describes the **approved, implemented product design**, not the general model `DEFAULT_STYLE` or the search process.

Record actual frontend architecture, rendering boundaries, data/state flows, routes and contracts, persistence and permissions, precise token names and values, typography, layout/spacing/responsive rules, components and variants, navigation, forms, interaction states, modal focus, motion and reduced-motion behavior, copy patterns, accessibility limitations, assets and their paths, and run/test commands. Include the three reference images as historical intent, consequential departures from them, observed regression results, and known gaps.

Do not paste raw audits, speculate about tokens, duplicate source files, or describe intended work as verified. If blocked, mark the guide provisional and distinguish implemented, inspected, and unresolved material.

END_FINAL_DESIGN_MD

## VALIDATION_GATE

Before final handoff, confirm that:

1. The product brief, authorized scope, existing stack, and real contracts were respected.
2. Any established `DESIGN.md` was inspected and its approved direction preserved except where changes were authorized.
3. For new taste selection, the governing package of the `DEFAULT_STYLE`, recorded or self-named, was vetoed, not used as a recipe or an individual-technique blacklist.
4. The four MAX_TASTE stances were compared internally for consequential open decisions, with real relevant Person/Core/Magnum Opus grounding.
5. `LAWS` governed meaningful choices, and `NOISE_VETO` corrected decision mechanisms rather than generating another fixed anti-slop look.
6. Product-specific evidence, content, user questions, and action priorities determined structure and any organizing design idea.
7. Informational/functional and aesthetic/experiential signal were both developed without deleting necessary substance or adding unearned decoration.
8. Typography, composition, imagery, copy, navigation, interactions, states, and responsiveness form a coherent system.
9. The three initial references and justified assets were created and inspected when supported and required by scope; missing resources were disclosed.
10. The frontend is integrated into the real project and critical actions have real behavior rather than dead controls or unmarked fixtures.
11. Accessibility, permissions, real data, content variability, and important workflows received appropriate inspection.
12. The bounded final regression block actually passed before any passing claim; unverified areas are explicit.
13. `DESIGN.md`, when the design has one, documents implemented reality and observed validation, not aspirational completeness.

For maintenance, apply only relevant checks and do not manufacture a new design direction or reference set. If completion or verification is blocked, deliver useful completed work and describe the exact limitation. Stop when the authorized outcome and relevant checks are satisfied.

END_VALIDATION_GATE

End Harness Design.
