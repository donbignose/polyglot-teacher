# Portfolio and Experiments

## Build a risk portfolio

Map cases across these axes:

- system layer: component, turn integration, trajectory, end to end;
- behavior: teaching, practice, validation, repair, closure, bridge use, language choice, interruption;
- learner evidence: correct, partial, incorrect, confused, advanced, off-topic;
- language relationship: close, distant, same-script, different-script, repertoire-supported;
- severity: safety/accuracy blocker, UX blocker, quality signal;
- provenance: synthetic capability, observed regression, held out, expert-reviewed.

Prefer representative risk coverage over a large set of near-duplicate examples. Add a new case when it isolates a distinct failure mode, population, language relationship, or state transition.

## Separate development and held-out sets

Use the active development portfolio for prompt and architecture iteration. Keep held-outs inaccessible during routine edits and run them only at milestones. Refresh held-outs when they have influenced implementation decisions enough to stop being genuinely held out.

Do not claim generalization from one language pair. Include targeted Romanian–French depth plus at least one meaningfully different pair for transfer checks. Use the contrastive eval authoring skill for all factual claims.

## Run controlled comparisons

For a model or provider comparison:

1. Freeze the scenario set and commit or identify its version.
2. Freeze prompt version, subject configuration, judge, repeat count, concurrency, and cache policy.
3. Change one intended independent variable.
4. Use enough repeats to expose instability.
5. Compare per-criterion results, not only total pass rate.
6. Record latency, tokens, calls, and estimated cost alongside quality.
7. Inspect a sample of both passes and failures manually.
8. Rerun surprising differences before drawing a conclusion.

If comparing subject models, avoid judging a model with the same model family or snapshot when practical. Keep the judge constant across candidates.

## Baselines

A baseline is an identified experiment, not merely “the suite passed once.” Record:

- source revision;
- prompt and contract version;
- subject and judge providers/models;
- active scenario IDs or portfolio version;
- repeat count;
- environment/configuration that affects output;
- Promptfoo eval ID;
- aggregate and per-metric results;
- variance across repeats;
- latency, token use, calls, and cost;
- known flaky or disputed verdicts.

Do not overwrite the interpretation of an older baseline after changing cases or rubrics. Establish a new baseline because the measuring instrument changed.

## Interpret repeated trials

One pass proves possibility, not reliability. One failure proves an observation, not its owner.

- Run once while debugging mechanics.
- Run three times for ordinary focused stability.
- Run five or more times for flaky behavior, evaluator changes, or milestone decisions.
- Increase trials when two candidates are close enough that normal variance could reverse the ranking.

Report `passes / trials` and criterion-level variance. Avoid declaring improvement from aggregate pass rate when the scenario mix or number of assertions changed.

## Latency and cost

For conversational tutoring, track:

- time to first token;
- total response latency;
- model calls per turn and per Visit;
- input and output tokens;
- retrieval/tool calls and cache hits;
- cost per completed successful Visit.

Evaluate quality and operational metrics together. A pipeline that needs a stronger model on every live turn may pass but still violate the product's latency or cost target. Componentization can move expensive reasoning to preparation or exceptional paths.

## Multi-turn trajectories

Use trajectories for behavior that only emerges over time:

- meaningful progression instead of paraphrased repetition;
- support fading after demonstrated success;
- transition into validation;
- repair diagnosis, scoped detour, retry, and resumed objective;
- closure without soliciting another answer;
- turn and token budgets.

Keep the learner simulation controlled but responsive to the task actually requested. A fixed learner message paired with an unexpected generated task measures fixture mismatch, not tutoring quality. Stabilize upstream artifacts when the trajectory is intended to isolate downstream Visit behavior; evaluate those upstream artifacts separately.
