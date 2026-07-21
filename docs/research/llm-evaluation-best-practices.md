# LLM Evaluation Best Practices

Research date: 2026-07-21

## Executive summary

A useful eval suite measures product behavior rather than favored wording. It combines cheap deterministic checks with narrowly scoped model judgments, tests both individual components and complete trajectories, repeats stochastic trials, and calibrates every judge against human-labeled examples. Results should preserve criterion-level failures, latency, tokens, and cost; a single aggregate pass rate is insufficient.

For Polyglot Teacher, the existing direction is sound. The largest opportunity is to make emerging pipeline components independently evaluable—especially lesson operations, bridge selection and verification, turn assessment, Visit policy, and repair selection—while retaining end-to-end City Visit trajectories as the product-level measure.

## 1. Evaluate behaviors at several system boundaries

OpenAI recommends task-specific evals that reflect real usage, scoped tests throughout development, cases mined from logs, automated scoring where possible, and continuous evaluation. It also warns against generic metrics and datasets that do not resemble production traffic. [OpenAI: Evaluation best practices](https://developers.openai.com/api/docs/guides/evaluation-best-practices)

Anthropic distinguishes tasks, trials, graders, trajectories, outcomes, agent harnesses, and evaluation suites. For interactive systems, it recommends grading both the trajectory and the final outcome because a plausible final response does not prove that the underlying state is correct. [Anthropic: Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)

This supports three complementary layers:

1. **Component evals** isolate one decision boundary and make failures attributable: Architect output, bridge correctness/ranking, turn assessment, Visit-policy decision, or Tutor rendering.
2. **Integration evals** check contracts between neighboring components: whether structured lesson operations lead to the correct policy decision and whether the Tutor faithfully renders that decision.
3. **End-to-end trajectories** simulate a learner across a complete Visit and grade the final Visit state plus the path taken.

The layers answer different questions; end-to-end success cannot replace component diagnosis, and component success cannot establish product quality.

## 2. Use the narrowest reliable grader

Code-based graders are fast, cheap, reproducible, and easy to debug, but brittle for open-ended semantics. Model-based graders handle valid linguistic variation but are nondeterministic, costlier, and require human calibration. Human review remains the reference for subjective or expert judgments. [Anthropic: grader types](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)

Promptfoo supports deterministic assertions—including equality, containment, JSON/schema checks, custom code, latency, and cost—and model-assisted assertions such as rubrics, factuality, conversation relevance, and trajectory goal success. [Promptfoo: Assertions and metrics](https://www.promptfoo.dev/docs/configuration/expected-outputs/)

Apply graders in this order:

- Use deterministic assertions for schemas, phase transitions, intent legality, required operation IDs, turn ceilings, token/latency budgets, and durable Visit state.
- Use reference-based grading for claims with known linguistic evidence.
- Use a model judge only for genuinely semantic properties such as pedagogical usefulness, naturalness, or whether feedback correctly characterizes a learner error.
- Keep each semantic criterion single-purpose. Report its result separately before computing aggregates.

OpenAI notes that models are more reliable at discriminating between options than at open-ended generation and recommends pairwise comparison, classification, or pass/fail against specific criteria. [OpenAI: Evaluation best practices](https://developers.openai.com/api/docs/guides/evaluation-best-practices)

## 3. Treat the judge as another model under test

The foundational MT-Bench study found that capable LLM judges can agree strongly with humans, but also documented position, verbosity, self-enhancement, and reasoning biases. It validates LLM judging by comparing it with controlled expert and crowdsourced human preferences rather than assuming the judge is correct. [Zheng et al., *Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena*](https://proceedings.neurips.cc/paper_files/paper/2023/file/91f18a1287b398d378ef22505bf41832-Paper-Datasets_and_Benchmarks.pdf)

Maintain a **judge meta-eval**: a small, human-labeled corpus evaluated whenever a rubric, judge prompt, or judge model changes. It should contain:

- obvious passes and obvious failures;
- acceptable alternative responses;
- near-boundary examples;
- cases where one criterion passes and a neighboring criterion fails;
- known false positives and false negatives from prior runs;
- concise and verbose responses of equal quality;
- for pairwise grading, order-swapped answer pairs.

Measure judge agreement with the human labels and inspect false-positive and false-negative rates. A judge should not gate product changes until it passes its own calibration set. Promptfoo likewise recommends testing obvious cases, inspecting judge reasons, and comparing judge models when grades appear wrong. [Promptfoo: LLM-as-a-Judge guide](https://www.promptfoo.dev/docs/guides/llm-as-a-judge/)

Rubric contradictions are best prevented structurally: one assertion should encode one responsibility; its pass and fail boundaries should be explicit; and it should not silently require behavior owned by another assertion. When a surprising failure occurs, audit the fixture and grader before changing the product. The first-party τ-bench audit reports correcting more than 50 tasks involving ambiguous instructions, incorrect expected actions, and impossible constraints, demonstrating that benchmark defects can masquerade as model defects. [τ-bench audit](https://taubench.com/)

## 4. Measure stochastic reliability, not one lucky run

Anthropic defines each attempt as a trial and recommends multiple trials because the same task has a success distribution. It distinguishes `pass@k`—at least one success in `k` attempts—from `pass^k`—all `k` attempts succeed. Customer-facing interactions generally care more about consistency, making per-task success rate and `pass^k` particularly informative. [Anthropic: non-determinism in agent evals](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)

Promptfoo recommends repeated runs (for example, `--repeat 3`) to expose variance; fresh stochastic baselines should bypass cached responses. [Promptfoo: evaluating agents](https://www.promptfoo.dev/docs/guides/evaluate-coding-agents/), [Promptfoo: caching](https://www.promptfoo.dev/docs/configuration/caching/)

For each task and configuration, retain:

- successes / trials and confidence intervals when the sample is large enough;
- all-pass consistency across the chosen repeat count;
- criterion-level failure frequency;
- judge disagreement or rerun instability;
- errors separately from behavioral failures.

Three repeats are a practical smoke/stability signal, not statistical proof. Increase trials for model selection, close comparisons, and high-variance or high-impact behaviors.

## 5. Separate development, regression, and holdout corpora

Production failures should become permanent regression cases. Cases repeatedly used while changing prompts or architecture are development/regression data, not evidence against overfitting. Preserve an untouched holdout split and run it at release or decision gates. Promptfoo explicitly recommends validating judge rubrics on examples never used while tuning them. [Promptfoo: LLM-as-a-Judge guide](https://www.promptfoo.dev/docs/guides/llm-as-a-judge/)

A practical corpus lifecycle is:

1. Capture a real or manually observed failure with its full context.
2. Confirm the intended behavior and whether the fault lies in product, fixture, simulator, or judge.
3. Add a minimal component regression and, where relevant, an end-to-end trajectory.
4. Tag by capability, language pair, risk, source, layer, and development/holdout status.
5. Periodically audit for duplicates, obsolete contracts, accidental literalism, leakage, and impossible expectations.

Holdouts should include different language pairs, semantic slots, learner profiles, and paraphrases so passing cannot depend on memorizing the development examples.

## 6. Evaluate complete multi-turn trajectories

Interactive errors propagate: an early misassessment can cause repetition, irrelevant repair, incomplete validation, or premature closure. A trajectory should therefore record all messages, structured decisions, tool/model calls, observations, state transitions, and the final outcome. [Anthropic: Demystifying evals for AI agents](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents)

τ-bench evaluates dynamic user-agent-tool conversations and deterministically compares final environment state with the goal state; it also uses repeated-trial reliability to expose inconsistency hidden by pass@1. [Yao et al., *τ-bench*](https://arxiv.org/abs/2406.12045)

For a City Visit, combine:

- **Outcome checks:** required operations demonstrated, evidence consolidated, correct outcome, and legal terminal state.
- **Policy checks:** valid phase sequence, correct repair target, complete retry, no objective drift, and no work requested after `ready_to_close`.
- **Efficiency checks:** turns, repeated task similarity, tokens, calls, latency, and repair count.
- **Semantic checks:** feedback accuracy, useful bridge use, appropriate support, and natural task wording.

The simulated learner is part of the harness and must also be tested. It should follow the requested task without concealing Tutor errors or introducing unrelated failures.

## 7. Compare models and providers on a quality–latency–cost frontier

Anthropic recommends using the simplest architecture that meets the product requirement because agentic complexity trades cost and latency for performance. [Anthropic: Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)

Promptfoo exposes named/derived assertion scores and records latency, token usage, and cost, enabling the same test matrix to compare providers. [Promptfoo: Assertions and metrics](https://www.promptfoo.dev/docs/configuration/expected-outputs/), [Promptfoo: Output formats](https://www.promptfoo.dev/docs/configuration/outputs/)

Keep prompts, datasets, judge configuration, concurrency, repeats, caching, and runtime policy fixed while changing one model/provider variable. Compare:

- hard pass rate and all-repeat reliability;
- capability/category scores and failure severity;
- time to first token and total latency;
- input/output tokens, number of calls, and cost per successful Visit;
- provider errors and tail latency.

Prefer a Pareto view over one blended score. A cheaper model is a genuine improvement only if it remains within the product’s reliability floor; a stronger model is justified only when its quality gain warrants its latency and cost.

## Actionable implications for this repository

1. Preserve the current behavioral Promptfoo portfolio and its repeated full baselines; it is already functioning as a useful end-to-end and regression suite.
2. Add component suites as the tutoring pipeline gains explicit seams: Prepared Lesson operations, Bridge Service, Bridge Validation, Turn Assessor, Visit Policy, and Tutor Renderer.
3. Move every mechanically checkable invariant out of the semantic judge. Phase legality, terminal-turn shape, validation coverage, retry completeness, and turn ceilings should be code-graded.
4. Create a versioned, human-labeled judge meta-eval from the false positives already observed, including focused repair versus lesson restart and fresh validation versus repeated practice.
5. Track results by capability and layer, not only overall pass rate. Keep errors, product failures, simulator failures, and judge failures distinct.
6. Retain three-repeat focused stability runs, but use more trials for close model/provider decisions and report per-task consistency.
7. Maintain a never-tuned holdout portfolio across language pairs and learner backgrounds. Promote real failures into regression cases only after fault classification.
8. Grade City Visits on both durable outcome and trajectory quality. The product should pass because the learner was assessed and progressed correctly, not merely because the final Tutor prose sounded plausible.
9. Compare future Architect, Assessor, and Tutor model choices independently; each role has a different quality/latency/cost requirement.
