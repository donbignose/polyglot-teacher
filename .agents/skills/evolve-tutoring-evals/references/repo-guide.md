# Polyglot Teacher Eval Repo Guide

## Canonical files

- `evals/README.md` — current portfolio, commands, and authoring rules.
- `promptfooconfig.yaml` — Promptfoo provider and test configuration.
- `evals/scenarios/` — versioned active and held-out YAML fixtures.
- `src/evals/contracts.ts` — scenario, learner-script, assertion, and candidate schemas.
- `src/evals/loader.ts` — document discovery and parsing.
- `src/evals/promptfoo-tests.ts` — deterministic assertions and semantic rubric construction.
- `src/evals/promptfoo-provider.ts` — adapter that invokes the real tutoring pipeline.
- `src/evals/deterministic-checks.ts` — stable state/text/trajectory checks.
- `src/evals/subject.ts` — evaluation subject orchestration.
- `src/evals/evals.test.ts` — no-API portfolio and helper validation.
- `docs/architecture/evaluation-strategy.md` — intended evaluation layers and product measures.
- `docs/architecture/tutoring-pipeline.md` — intended tutoring component seams.

Read the implementation files relevant to the case rather than assuming this guide is current. Update this guide when paths or responsibilities change.

## Current commands

Validate without API calls:

```bash
pnpm eval:validate
```

Focused live run:

```bash
EVAL_CASE=<id>[,<id>] pnpm eval:live --repeat 1 --description <name>
```

Repeated active portfolio:

```bash
unset EVAL_CASE
pnpm eval:live --repeat 3 --description <baseline-name> --tag prompt=<version> --tag tutor=<model>
```

Milestone held-outs:

```bash
EVAL_INCLUDE_HOLDOUT=1 pnpm eval:live --repeat 5 --description <milestone>
```

Viewer:

```bash
pnpm eval:view
```

Subject and judge model environment variables:

```bash
export POLYGLOT_EVAL_TUTOR_MODEL=<model>
export POLYGLOT_EVAL_ARCHITECT_MODEL=<model>
export POLYGLOT_EVAL_JUDGE_MODEL=<different-model-or-snapshot>
```

## Current scenario shape

Scenario roles are `lesson_architect`, `live_tutor`, and `visit_trajectory`. Expectations combine deterministic checks with independently graded semantic criteria. Semantic criteria have `blocking` or `advisory` severity. Trajectories can select learner actions by phase, task description, or Guide pattern.

The existing deterministic vocabulary includes phase allowance, phase reachability, turn/repair/token ceilings, repeated Guide sentences, and substring checks. Add a new deterministic check kind when a stable structural invariant cannot be expressed faithfully by an existing one.

## Promptfoo storage

Promptfoo persists local experiments under `.promptfoo/`. Use the viewer as the authoritative interactive interface. From the repository root, use `.agents/skills/evolve-tutoring-evals/scripts/promptfoo-report.sh` for quick terminal triage; if Promptfoo changes its database schema, update or remove the script rather than treating it as a stable public API.
