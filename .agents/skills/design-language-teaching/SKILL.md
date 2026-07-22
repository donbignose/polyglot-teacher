---
name: design-language-teaching
description: Design evidence-led language teaching at Encounter, City Visit, Quest, and Language World scale. Use when defining learner capabilities, choosing or sequencing exercises, planning validation and repair, adapting follow-up visits, structuring a spiral across the Learning Map, or deciding how the learner's Language Repertoire should support instruction.
---

# Design Language Teaching

Design backward from meaningful language use. Within a Visit, **scaffold–fade–transfer**; across Visits, build a **spiral** that retrieves, extends, varies, and integrates prior learning.

## Ground the Design

1. Read `CONTEXT.md` and the relevant product design or implementation contracts. Preserve the distinction between shared World Topology, learner-specific familiarity, and provisional repertoire hypotheses.

   Completion criterion: every proposed teaching decision has a named owner at Encounter, Visit, City, Quest, learner overlay, or shared-world level.

2. State one learner-visible capability as `can <do something communicative> <under named conditions>`. Name the familiarity dimension to observe: recognition, comprehension, supported production, independent production, or contextual variation. Use current Learner Evidence to identify the smallest productive stretch.

   Completion criterion: the capability, conditions, target dimension, prior evidence, and stretch are explicit; topic coverage alone cannot satisfy the objective.

3. Design the transfer task first. Specify a fresh situation, the learner response it elicits, permissible support, and observable success. A validation samples the capability rather than the practised wording.

   Completion criterion: success requires relevant meaning-making in a new prompt and yields evidence for the named familiarity dimension.

## Build the Teaching Arc

4. Choose the least support likely to produce a useful attempt. Read [references/micro-teaching.md](references/micro-teaching.md) whenever selecting exercises, examples, corrective feedback, validation, or repair. Give each Encounter one operation and one evidence purpose.

   Completion criterion: every Encounter specifies its stimulus, learner operation, response mode, support, feedback move, and evidence yielded; adjacent Encounters change the cognitive operation or reduce support.

5. Compose a bounded arc around the transfer task:

   `orient → connect/model → notice/comprehend → supported use → retrieval/recombination → transfer → focused repair and full-task retry when needed`

   Enter at the earliest stage justified by evidence. Fade models, cues, choices, and explanation as successful performance accumulates. Repair the diagnosed bottleneck, then return immediately to the complete transfer task.

   Completion criterion: the arc reaches independent transfer within its budget, or records exactly which support remained necessary; practice success cannot stand in for validation.

6. Route the learner's repertoire by instructional function. Read [references/repertoire-routing.md](references/repertoire-routing.md) whenever choosing an Anchor Language, mediation task, or explanation strategy. When the move depends on an exact cross-language relationship, also invoke `build-language-bridges` and consume its selected bridge packet. A repertoire move earns its place by reducing effort, improving noticing, enabling a strategy, or preventing a consequential error.

   Completion criterion: each repertoire move names the exact target element, exact repertoire resource, expected learner benefit, limitation, verification status, and evidence that could support or reject its usefulness for this learner.

## Design the Spiral

7. Read [references/macro-progression.md](references/macro-progression.md) whenever designing a Follow-up Visit, City depth, Quest Route, Region, World Topology, revisit schedule, or longer learner trajectory. Revisit capabilities through retrieval plus a new demand: wider context, less support, greater choice, increased fluency, a meaningful contrast, or integration with another City.

   Completion criterion: every later Visit states what is retrieved, what changes, why the timing fits the evidence, and what broader transfer becomes possible; the sequence contains both continuity and a genuine new demand.

## Deliver the Specification

8. Produce the smallest artifact that makes the design testable. For a Visit or larger design, include:

   - capability and transfer context;
   - learner evidence and chosen stretch;
   - teaching arc or revisit spiral;
   - Encounter operations with support and evidence;
   - repertoire strategy and verification dependencies;
   - validation, repair, and retry;
   - follow-up consequences for the Learning Map;
   - pedagogical rationale and important uncertainty.

   For the research basis and evidence limits behind these choices, consult `docs/research/language-teaching-pedagogy.md`.

   Completion criterion: another contributor can implement the design, distinguish teaching from validation, identify each claim requiring linguistic verification, and write an eval for the learner-visible behavior without inventing missing decisions.

## Guardrails

- Treat language-family and typological distance as candidate-generation signals. Promote only exact, verified relations into Language Facts and only learner-supported effects into Repertoire Links.
- Keep communicative purpose and attention to form in the same arc: meaning supplies the reason to act; focused form work removes a demonstrated bottleneck.
- Let difficulty come from the capability, conditions, support, and learner evidence. A language, City, or exercise has no useful global difficulty label.
- Preserve learner agency through meaningful choices, early Quest attempts, and explicit confirmation or rejection of repertoire connections.
- Separate exposure, assisted success, retrieval, and independent transfer in both state and evaluation.
