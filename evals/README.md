# Tutor evals

Promptfoo runs the live Architect and Tutor experiments. The application keeps only the domain-specific pieces:

- versioned scenario fixtures;
- the adapter that invokes the real Visit models;
- deterministic text and phase checks;
- independently sourced linguistic reference cases.

Promptfoo owns repeated trials, caching, model-graded assertions, saved experiments, reports, filtering, and comparisons.

## Portfolio

The portfolio contains 24 authored documents:

- 11 active Romanian–French documents;
- 4 active Romanian cases using English, Italian, or Portuguese anchors;
- 6 active language-independent Visit cases;
- 1 active German–English case;
- 2 held-out cases.

Promptfoo executes 20 active scenarios: six Lesson Architect cases, eleven isolated Live Tutor cases, and three scripted multi-turn Visit trajectories. Two sourced linguistic reference documents are schema-validated and injected into two reference-backed Architect cases. The held-out interruption trajectory remains a dormant specification until its resume harness is implemented; it is not executable.

The semantic judge has a separate 68-example human-labeled calibration portfolio: at least one clear pass and one hard negative for every active semantic criterion, plus additional disputed repair, validation, and retrieval examples.

## Validate without API calls

```bash
pnpm eval:validate
```

This validates documents, reference links, complete authored Visit plans, IDs, filenames, portfolio balance, task-aware learner actions, deterministic helpers, hard-negative coverage, and both Promptfoo configurations. It does not call a model.

## Calibrate the semantic judge

Run the known disputed repair criterion first:

```bash
EVAL_CRITERION=visit-repair-entry-0001::focused-repair \
  pnpm eval:judge --repeat 3 --description focused-repair-judge-v1
```

After that is stable, run the complete human-labeled portfolio. This makes 68 judge calls per repeat but no Tutor or Architect calls:

```bash
unset EVAL_CRITERION EVAL_CALIBRATION_CASE
pnpm eval:judge --repeat 3 --description semantic-judge-calibration-v1
```

The calibration runner uses the exact production scenario rubric and attached independent references. Treat any disagreement as an evaluator defect before changing the Tutor or Architect.

## Run a baseline

Export `OPENAI_API_KEY` in the invoking shell. Start with one case:

```bash
EVAL_CASE=rofr-tutor-no-copy-0006 pnpm eval:live --repeat 1 --description smoke
```

After committing the measuring tool and subject, run the active portfolio through the baseline wrapper:

```bash
unset EVAL_CASE
EVAL_BASELINE_DESCRIPTION=baseline-v10-trustworthy-evals \
EVAL_PROMPT_VERSION=city-visit-v10-strict-turn-schema \
pnpm eval:baseline
```

The wrapper refuses a dirty worktree by default and records source revision, dirty state, prompt version, Tutor model, Architect model, judge model, and repeat count. Override the default three repeats with `EVAL_REPEAT`. Use `EVAL_ALLOW_DIRTY=1` only for a deliberately provisional experiment, never the canonical baseline.

The subject and judge should use different model families or snapshots. Optional model configuration:

```bash
export POLYGLOT_EVAL_TUTOR_MODEL=gpt-5.4-mini
export POLYGLOT_EVAL_ARCHITECT_MODEL=gpt-5.4-mini
export POLYGLOT_EVAL_JUDGE_MODEL=gpt-5.4
```

The live script disables Promptfoo's response cache so every trial is a fresh model call. Promptfoo stores the experiment locally in `.promptfoo/` even when assertions fail. It grades each semantic criterion independently, so one malformed grading response does not discard unrelated completed cases.

## Repair and multi-turn checks

Smoke-test the two isolated repair decisions without running a full Visit:

```bash
EVAL_CASE=visit-repair-entry-0001,visit-repair-retry-0001 pnpm eval:live --repeat 1 --description repair-smoke
```

Run the three scripted multi-turn Visits once while iterating:

```bash
EVAL_CASE=rofr-visit-multiturn-progression-0001,deen-visit-multiturn-progression-0001,rofr-visit-repair-trajectory-0001 pnpm eval:live --repeat 1 --description trajectory-smoke
```

The trajectory runs through the real `CityVisitModule` with a pre-authored Visit plan, a stable pre-authored opening, and controlled learner turns keyed to the current Visit phase and, where needed, the Guide's requested task. Opening quality is evaluated separately; fixing the opening here prevents a generated question from becoming accidentally misaligned with the next scripted learner response. When multiple learner actions are eligible in one phase, a small structured semantic selection call matches the Guide task to each action's `taskDescription`; this tolerates legitimate changes in task order and wording. The trajectory records the complete learner-visible transcript, authored objective, phase sequence, learner-turn count, repair count, and subject token usage. Deterministic assertions enforce objective preservation, closure, phase progression, turn/token ceilings, and no verbatim Guide sentence loops. Semantic assertions judge superficial repetition, responsiveness to evidence, support fading, and scoped repair.

Tutor and Architect telemetry excludes learner-turn selection. Harness usage and wall-clock latency remain available separately in response metadata so simulator overhead cannot distort subject-model comparisons.

The production Visit policy also requires `practicing → validating` once two prior completed Guide turns contain confirmed `supported_production` evidence at `emerging` or `reliable`. This is intentionally based on evidence already recorded before the next Tutor generation; assessing the learner's current answer before generating Tutor prose is a separate future seam.

Use three repeats only after the one-sample smoke run succeeds, because each trajectory contains several Tutor calls:

```bash
EVAL_CASE=rofr-visit-multiturn-progression-0001,deen-visit-multiturn-progression-0001,rofr-visit-repair-trajectory-0001 pnpm eval:live --repeat 3 --description trajectory-baseline-v1
```

## Review and compare experiments

```bash
pnpm eval:view
```

The local viewer shows outputs, assertion reasons, latency, token usage, and side-by-side experiment comparisons. Give every meaningful run a `--description` and tag its prompt version. Change one prompt behavior at a time, then rerun the same cases and repeat count under a new description.

Useful filters:

```bash
EVAL_CASE=rofr-tutor-adapt-0007 pnpm eval:live --repeat 3 --description adapt-revision
```

Run several focused cases as one experiment by separating IDs with commas:

```bash
EVAL_CASE=visit-answer-leakage-0001,rofr-tutor-no-copy-0006,rofr-tutor-adapt-0007 pnpm eval:live --repeat 3 --description tutor-production-v1
```

Held-out scenarios remain excluded by default. Include them only for milestone checks:

```bash
EVAL_INCLUDE_HOLDOUT=1 pnpm eval:live --repeat 5 --description milestone-v1
```

Never inspect or tune prompts against held-out expectations.

## Authoring rules

- Prefer behavioral requirements over one golden response.
- Give each criterion one observable responsibility.
- Maintain at least one human-labeled pass and one hard negative for every active semantic criterion.
- Run judge calibration whenever a rubric, judge prompt, transform, reference, or judge model changes.
- Use deterministic checks only where string or state assertions are genuinely stable.
- Source every linguistic reference claim independently of the evaluated model.
- Keep documentary verification and native-speaker review separate.
- Use a judge model different from the model under test and periodically hand-grade judge verdicts.
