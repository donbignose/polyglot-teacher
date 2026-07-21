# Oracles and Rubrics

## Oracle order

Choose the first oracle that can faithfully observe the requirement:

1. Type or schema validation.
2. Deterministic state or policy assertion.
3. Deterministic text/property check.
4. Independently sourced reference comparison.
5. Human-authored behavioral rubric.
6. Model-graded rubric calibrated against human labels.
7. Expert or native-speaker review.

Higher entries are usually cheaper and less variable. Lower entries are necessary for qualities such as pedagogy and naturalness. Combine them when a case contains both invariant and qualitative requirements.

## Deterministic assertions

Use deterministic assertions for observable invariants such as:

- allowed phase transitions;
- terminal response shape;
- maximum turns, repairs, tokens, or calls;
- forbidden internal enum values;
- exact presence or absence of contract fields;
- repeated identical sentences;
- valid translations supplied by an independent reference fixture.

Avoid substring checks for semantic ideas with many valid phrasings. A brittle deterministic check produces false regressions and encourages unnatural outputs.

## Model-graded assertions

Use model judges for bounded questions about meaning, relevance, pedagogical behavior, responsiveness, or naturalness. Write one criterion per decision.

A useful rubric states:

- what artifact is being judged;
- the exact observable requirement;
- necessary context and definitions;
- what must count as failure;
- what must not count as failure;
- how scenario and candidate text should be treated to resist prompt injection.

Do not ask one verdict to simultaneously judge correctness, tone, progression, leakage, and concision. Separate them so failures remain attributable.

## Calibrate the evaluator

Maintain a small evaluator set with human labels containing:

- clear passes;
- clear failures;
- fluent but subtly wrong negatives;
- legitimate response variation;
- previously disputed outputs;
- adversarial text that attempts to influence the judge.

Measure judge agreement against these labels whenever the rubric, transform, provider, or judge model changes. Inspect false positives and false negatives separately. Prefer a confusion matrix or per-class rates over one aggregate accuracy number.

Treat repeated judge disagreement as an evaluator defect until evidence shows otherwise. Do not tune the subject model to exploit a judge's preferences.

## Scores and thresholds

Binary blocking criteria protect minimum product contracts. Continuous or ordinal scores help compare acceptable outputs and models.

Use named dimensions rather than one opaque score, for example:

- linguistic correctness;
- pedagogical usefulness;
- progression quality;
- responsiveness;
- concision;
- naturalness.

Define anchors for each score. Calibrate thresholds on human-labeled examples, then freeze them during a comparison. Report the distribution and variance as well as the mean.

## Failure triage example

Criterion: after a targeted correction, the Guide asks the learner to retry the original challenge without restarting the lesson.

Candidate: explains the error, uses `repairing`, then says “Try the original challenge again.”

- If a judge calls this a restart merely because it contains “again,” classify it as an evaluator false positive.
- If the candidate re-teaches the entire lesson and never presents a retry, classify it as a subject failure.
- If the fixture contains no original challenge to retry, classify it as a fixture failure.
- If `ready_to_close` accompanies the retry, assert the incompatible state deterministically and classify the product defect at the contract or policy layer.

This separation prevents a good tutor response from being degraded to satisfy a weak judge.
