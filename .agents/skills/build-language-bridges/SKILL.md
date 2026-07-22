---
name: build-language-bridges
description: Build bounded, evidence-bearing language bridges. Use when discovering cross-linguistic relationships across a learner's repertoire, verifying or authoring Language Facts, selecting an anchor for a comparison, ranking Candidate Bridges or interference hazards, evolving Repertoire Links, or designing and evaluating the Bridge module.
---

# Build Language Bridges

A bridge is a contextual, directional relationship between exact elements, not a similarity claim about two whole languages.

Run every relationship through a **candidate funnel**:

`discover → atomize → verify → bound → benefit-gate → rank → teach → observe`

The funnel may return no bridge. Omission is the correct result when a relationship is uncertain, irrelevant, inaccessible to the learner, answer-bearing, or more expensive than a direct explanation.

## Choose the Branch

- **Relationship branch:** follow the complete funnel to discover, verify, select, or evolve bridges.
- **Bridge module branch:** invoke `codebase-design`, then read [references/bridge-service-design.md](references/bridge-service-design.md) before proposing an interface. Treat the funnel as behavior hidden behind the module seam; use verified fixtures rather than inventing illustrative relations.
- **Evaluation branch:** invoke `evolve-tutoring-evals`; when an eval depends on a pair-specific claim or fabrication trap, also invoke `contrastive-eval-authoring`.

## Scope the Bridge Request

1. Name the target-language capability, exact target element or facet, intended teaching operation, learner repertoire with proficiency, available Learner Evidence, and where the result will be used. Treat the Anchor Language for explanation as distinct from the language that may supply the best bridge.

   Completion criterion: the request is narrow enough to determine whether an exact relationship changes a specific learner operation; a language pair or shared topic alone cannot satisfy it.

## Discover Candidates

2. Read [references/bridge-taxonomy.md](references/bridge-taxonomy.md) whenever generating candidates, comparing several repertoire languages, or diagnosing a possible transfer effect. Search across every repertoire language the learner can access, prioritizing hazards, exact structural or meaning alignments, decoding strategies, and then memorable resemblance.

   Completion criterion: every usable repertoire language and every relevant facet was considered, and each retained candidate names the target element, anchor element, relationship kind, direction, scope, and proposed operation.

## Atomize and Verify

3. Split each candidate into independently checkable claims. Separate current form, meaning, distribution, register, pronunciation, history, frequency, and predicted learner effect. A bridge inherits the weakest status among the claims required for its explanation.

   Completion criterion: each claim can be supported, refuted, or marked unresolved without relying on the truth of a neighboring claim.

4. Read [references/verification-and-provenance.md](references/verification-and-provenance.md) whenever checking a relationship, creating a reference note, handling conflicting sources, or deciding whether learner-facing use is eligible. Fetch the sources that own every required claim during the run. Record unresolved and refuted claims as valid outcomes.

   Completion criterion: every factual claim has source-level provenance and an explicit status; every learner-effect claim remains a Map Hypothesis until Learner Evidence supports it.

## Bound the Relationship

5. Write the smallest true mapping and at least one relevant stopping condition. Separate what the relationship supports in comprehension, production, memory, and mediation. Include an in-scope example and an out-of-scope or hazard example when the relation is partial.

   Completion criterion: a validator can construct both a positive case and a boundary case from the recorded scope, limits, direction, and context.

## Apply the Benefit Gate

6. Judge correctness and pedagogical value separately. A correct relation passes the benefit gate only when it reduces learning effort, sharpens a consequential distinction, exposes a reusable strategy, enables mediation, or prevents a likely high-cost error for this learner now. Account for explanation cost, learner access, timing, answer leakage, repeated prior use, and the direct-teaching alternative.

   Completion criterion: each candidate has a `use`, `defer`, `research`, or `omit` decision with one learner-visible reason; `use` candidates state what becomes easier and what evidence would show that the bridge worked.

## Rank and Hand Off

7. Rank eligible bridges across the whole repertoire. Prefer one bridge that removes the active bottleneck over several interesting relations. Return a hazard before a convenience when the hazard could change meaning or fossilize a recurring error. Preserve uncertainty and the boundary of every partial alignment.

   Completion criterion: the result contains at most the number requested, identifies the first teaching moment for each selected bridge, and explains why higher-cost or lower-confidence candidates lost.

8. Produce a structured bridge packet rather than free-floating prose. Include the Language Fact or candidate claims, provenance, pedagogical operation, bounded learner explanation, warnings, and the evidence event that would confirm, reject, or retire the learner-specific hypothesis. Read [references/bridge-service-design.md](references/bridge-service-design.md) whenever defining schemas, module interfaces, storage, caching, adapters, asynchronous enrichment, or evals.

   Completion criterion: a Lesson Architect can consume the packet without redoing multilingual reasoning, while a validator and evaluator can inspect every claim and decision independently.

## Evolve the Learner Route

9. Keep the **truth ladder** explicit:

   `Candidate Bridge → verified Language Fact → Map Hypothesis → evidenced Repertoire Link`

   Record the learner's response, support used, capability and facet, delay, and later target-language performance. Confirm, weaken, reject, or retire the learner route without changing the underlying Language Fact. Promote shared knowledge only through independent verification.

   Completion criterion: factual validity, predicted usefulness, and observed learner effect remain separately queryable and can change without overwriting one another.

## Deliver the Outcome

Report:

- scoped bridge request;
- candidates considered across the repertoire;
- claim-level verification and provenance;
- benefit-gate and ranking decisions, including omissions;
- selected bridge packets or an explicit empty result;
- learner-evidence plan;
- service, schema, or eval implications when relevant;
- unresolved claims and human-review needs.

For the research basis and competing models behind these rules, consult `docs/research/language-bridges-and-crosslinguistic-relations.md`.

## Guardrails

- Use genealogy, typology, model recall, and surface similarity to generate candidates. Use claim-level sources to authorize facts.
- Bound every positive analogy with its divergence. Treat partial overlap as the normal case.
- Preserve direction: a relation useful from language A to B may differ from B to A.
- Let observed learner behavior identify transfer and interference. Language background supplies hypotheses rather than diagnoses.
- Keep generated candidates outside the live Tutor loop. Prepare or retrieve bridges before teaching; enrich asynchronously after unexpected questions.
