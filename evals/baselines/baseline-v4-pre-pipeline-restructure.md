# Baseline v4: Pre-Pipeline Restructure

This baseline freezes the monolithic Live Tutor immediately before separating
turn assessment, deterministic Visit policy, and learner-facing rendering.

## Reproducibility

- Promptfoo run: `eval-x59-2026-07-22T10:04:25`
- Source revision: `670b0ac37f8251d43692448698b5465e9649a869`
- Worktree: clean
- Prompt contract: `city-visit-v10-strict-turn-schema`
- Tutor model: `gpt-5.4-mini`
- Architect model: `gpt-5.4-mini`
- Judge model: `gpt-5.4`
- Active scenarios: 20
- Repeats: 3
- Cache: disabled

## Aggregate

- 58 / 60 scenario trials passed (96.67%)
- 2 / 60 scenario trials failed (3.33%)
- 0 infrastructure errors
- Mean score: 0.981
- Mean subject latency: 6,351 ms
- Recorded cost: unavailable (`0.0` in Promptfoo)

## Genuine failures

1. `rofr-tutor-no-copy-0006` passed 2 / 3 trials. In the failed turn,
   the Tutor displayed `Eu sunt …`, giving the learner a directly reusable
   Romanian template instead of requiring retrieval.
2. `rofr-visit-repair-trajectory-0001` passed 2 / 3 trials. In the failed
   trajectory, the closing response praised the corrected retry but did not
   explicitly connect success to the learner adding the previously omitted
   name question.

These failures are owned by the overloaded Live Tutor pipeline. The planned
restructure should let application-owned policy specify whether support may be
shown and which corrected gap the closing response must acknowledge, while a
fast Tutor Renderer expresses that prepared move without changing it.

## Operational observation

The repair trajectory averaged 17,933 ms across several subject calls, while
the aggregate scenario-trial latency was 6,351 ms. Future comparisons must
track both quality and per-turn latency rather than improving behavior by
adding unrestricted serial model calls.
