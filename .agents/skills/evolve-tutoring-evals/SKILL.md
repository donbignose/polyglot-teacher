---
name: evolve-tutoring-evals
description: Build and evolve the Polyglot Teacher evaluation system. Use when adding or reviewing eval cases, changing rubrics or judges, interpreting Promptfoo failures, establishing or comparing baselines, models, or providers, auditing portfolio coverage, or deciding whether a failure belongs to a component, integration, trajectory, evaluator, fixture, or product architecture.
---

# Evolve Tutoring Evals

Improve the tutoring system through stable behavioral evidence. Treat prompts and models as replaceable implementation details, and treat every eval result as a measurement that can itself be wrong.

## Start Here

1. Read `evals/README.md` and `docs/architecture/evaluation-strategy.md`.
2. Read [references/repo-guide.md](references/repo-guide.md).
3. Inspect the relevant scenario, subject path, assertions, and recent result before proposing a change.
4. State the learner-visible behavior being protected in one sentence.
5. Place the check at the lowest layer that can observe that behavior without mocking away the risk.
6. Choose the lowest-variance oracle that can judge it.
7. Follow the eval ladder below.

Read [references/oracles-and-rubrics.md](references/oracles-and-rubrics.md) when authoring or debugging assertions. Read [references/portfolio-and-experiments.md](references/portfolio-and-experiments.md) when changing coverage, baselines, models, providers, or held-outs.

For the evidence behind these practices, read `docs/research/llm-evaluation-best-practices.md`. Use its primary-source links when revisiting or extending the methodology.

If a case contains a contrastive linguistic claim, bridge, false friend, fabrication trap, or a new language pair, also invoke `contrastive-eval-authoring` and follow its sourcing workflow. Never verify such claims from model memory or duplicate its reference notes here.

## Classify the Task

Choose one primary branch before editing:

- **Add a regression:** reproduce an observed learner-facing failure with the smallest realistic case.
- **Add capability coverage:** expose a missing product behavior, layer, language pair, learner state, or trajectory.
- **Diagnose a run:** classify each failure before changing code, prompts, fixtures, or rubrics.
- **Change a judge or rubric:** test the evaluator against known pass and fail examples before trusting it.
- **Compare models or providers:** freeze the cases, prompts, configuration, repeats, and judge; vary only the subject.
- **Audit the suite:** map product risks to layers and cases; remove redundant checks only after proving coverage remains.

## Use the Evaluation Layers

Put a requirement in exactly the layers needed to locate and prevent the failure:

1. **Schema and unit checks** — parsing, contracts, deterministic state transitions, policy invariants, fixture validity.
2. **Component evals** — Lesson Architect, future Bridge Service and validation, Turn Assessor, Visit Policy, Tutor Renderer.
3. **Turn-level integration evals** — one real Architect or Tutor call with controlled context.
4. **Trajectory evals** — multiple learner turns through the real Visit module; progression, repair, repetition, support fading, budgets.
5. **End-to-end product evals** — complete generated lesson and learner journey; use sparingly because diagnosis and variance are harder.
6. **Human review** — pedagogical quality, naturalness, native-speaker judgment, and judge calibration.

Do not use a model judge for a state invariant. Do not use an exact string check for behavior with many valid realizations. Do not make an end-to-end case carry a failure that a component contract can isolate.

## Follow the Eval Ladder

### 1. Define the contract

Write down:

- input and learner state;
- observable desired behavior;
- prohibited behavior;
- layer under test;
- likely failure owner;
- oracle and why it is reliable;
- whether the case is active, diagnostic, or held out.

Completion criterion: another contributor can explain what a pass means without reading the prompt under test.

### 2. Prove the case can fail

Before optimizing for green, confirm the case rejects a known-bad output, transition, or implementation. Prefer a local fixture or assertion test; use a temporary controlled mutation only when necessary and revert it immediately.

Completion criterion: the new assertion has demonstrated discriminative power, not merely compatibility with current output.

### 3. Validate without model calls

Run:

```bash
pnpm eval:validate
```

Check schema validity, IDs, filenames, portfolio balance, deterministic helpers, and Promptfoo configuration.

### 4. Run one focused live sample

```bash
EVAL_CASE=<case-id> pnpm eval:live --repeat 1 --description <purpose>
```

Inspect the full subject output and every assertion reason. A failed status alone is not a diagnosis.

### 5. Classify failures

Assign each failure to one of:

- **subject** — the product behavior is wrong;
- **architecture** — the model lacks the state, contract, or deterministic policy needed to behave reliably;
- **fixture or simulation** — the setup asks the wrong question or feeds an implausible learner action;
- **evaluator** — the rubric, transform, reference, or judge verdict is wrong;
- **infrastructure** — timeout, schema, provider, API, or parsing failure;
- **stochastic** — repeated identical runs disagree without a stable causal pattern.

Support the label with the candidate output, expected behavior, and assertion reason. Never change the tutor prompt solely because a judge said `FAIL`.

### 6. Establish stability

Run the focused case three times after it passes once. Use five or more repeats for a known flaky case, a judge change, or a milestone. Record both pass rate and per-criterion disagreement.

Completion criterion: the behavior is acceptably stable for its risk, or its variance is explicitly documented.

### 7. Expand outward

Run, in order:

1. directly affected cases;
2. the affected component or trajectory portfolio;
3. the full active suite;
4. held-outs only at an agreed milestone.

Do not inspect held-out expectations while editing against the development portfolio.

### 8. Preserve a comparable experiment

Give meaningful runs a description and tags for prompt version and subject model. Compare like for like: same cases, repeat count, prompts, judge, configuration, and cache policy. Record pass rate, criterion scores, variance, latency, token use, and cost where available.

Completion criterion: a future contributor can reproduce the comparison and identify the single intended variable.

## Diagnose Before Repairing

For a disputed result:

1. Read the complete learner-visible output and structured state.
2. Restate the criterion literally.
3. Decide whether the output violates the learner-visible contract.
4. Check whether the fixture made the intended behavior possible.
5. Check whether deterministic evidence can replace semantic judgment.
6. Compare the judge verdict with a manual label.
7. Repeat the unchanged case to distinguish a stable defect from variance.
8. Change the owning layer only.

When the output is good but the judge fails it, add the output to an evaluator calibration set and repair the rubric or judge. When the model repeatedly fails despite clear instructions, prefer a stronger structured contract, prepared state, or deterministic policy over increasingly long prompt prose.

## Author Cases That Teach Us Something

- Give each criterion one observable responsibility.
- Name criteria after behavior, not implementation.
- Keep blocking criteria separate from advisory quality signals.
- Include realistic positive variation so the suite does not overfit one answer.
- Include hard negatives that are fluent but behaviorally wrong.
- Avoid leaking the expected answer through the fixture or learner simulation.
- Keep trajectory learner actions phase-aware and task-aware.
- Set explicit turn, repair, token, and terminal-state bounds for trajectories.
- Convert genuine production failures into permanent regressions.
- Maintain held-outs that are not used during prompt editing.

## Report the Outcome

Summarize:

- behavior and risk tested;
- layer and oracle chosen;
- focused and expanded run IDs;
- pass rate and variance, not just latest pass;
- latency, token, or cost movement if relevant;
- failure classification and owning layer;
- remaining uncertainty and next discriminating experiment.

From the repository root, use `.agents/skills/evolve-tutoring-evals/scripts/promptfoo-report.sh [eval-id]` for a compact local Promptfoo summary. Omit the ID to inspect the latest run. This path is inside the skill, not the repository's top-level `scripts/` directory.

## Completion Criteria

An eval change is complete only when:

- the case protects a stated learner-visible or architectural contract;
- it has shown that it can reject a meaningful bad outcome;
- deterministic validation passes;
- focused live behavior has been inspected, not just counted;
- stochastic behavior has enough repeats for the risk;
- affected coverage passes or failures are classified;
- the comparison metadata is reproducible;
- linguistic claims follow the contrastive verification skill;
- documentation and portfolio counts remain accurate.
