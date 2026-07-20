# Multilingual models and linguistic grounding

_Research date: 2026-07-19. Scope: primary sources only. Prices and hosted model aliases change; pin snapshots during evaluation and recheck before launch._

## Bottom line

Qwen and Gemini both deserve places in a product-specific bake-off. Their official evidence supports broad multilingual competence, inexpensive hosted inference, structured/tool-mediated workflows, and specialist translation options. It does **not** establish that either is a good contrastive language teacher. The published multilingual benchmarks mostly test translated knowledge questions, reading comprehension, mathematics, or translation—not error diagnosis, pedagogical sequencing, register, false-cognate resistance, or whether an explanation correctly selects an anchor from a learner's repertoire.

For an MVP, evaluate at least:

- **Gemini 3.5 Flash** as the capable, latency-oriented Google tutor candidate, and **Gemini 3.1 Flash-Lite** as its low-cost baseline.
- **Qwen 3.7 Plus** as the current balanced hosted Qwen candidate, and **Qwen 3.6 Flash** as its low-cost baseline. Consider the open-weight Qwen family later if self-hosting becomes strategically useful.
- The previously proposed OpenAI candidates in the same application-owned test harness.

Do not infer a winner from vendor tables. Run identical, multi-turn teaching cases for the actual repertoire/target pairs, blind-grade them, measure latency and cost, and treat fabricated linguistic claims as gating failures.

## Qwen

### Evidence in its favor

- The Qwen3 technical report says the family was pretrained on 36 trillion tokens across 119 languages and dialects, up from 29 in Qwen2.5. Its multilingual evaluation includes MGSM, MMMLU, and INCLUDE; the family also supports explicit thinking/non-thinking modes and thinking budgets. The released Qwen3 weights use Apache 2.0, creating a real self-hosting path. [Qwen3 Technical Report](https://arxiv.org/abs/2505.09388)
- Alibaba's current hosted lineup recommends `qwen3.7-plus` as a performance/cost balance and `qwen3.6-flash` for lower-cost generation. Model Studio exposes OpenAI-compatible APIs, reducing integration friction. [Model Studio model overview](https://www.alibabacloud.com/help/en/model-studio/models), [Model Studio overview](https://www.alibabacloud.com/help/en/model-studio/what-is-model-studio)
- For international deployment and requests up to 256K tokens, the current list prices shown for `qwen3.7-plus` are $0.40/M input and $1.60/M output; `qwen3.6-flash` is $0.165/M input and $0.99/M output. Region, context length, snapshot, and temporary discounts change those numbers. Frankfurt endpoints are documented, relevant to an EU-based product. [Alibaba Cloud model pricing](https://www.alibabacloud.com/help/en/model-studio/model-pricing)
- Qwen supports structured function calls, including parallel calls, and Model Studio offers OpenAI-compatible invocation. That is enough for retrieval tools and application-owned evidence extraction, though tool output must still be schema-validated. [Qwen function calling](https://www.alibabacloud.com/help/en/model-studio/qwen-function-calling)
- Qwen-MT is a useful specialist benchmark or subsystem: it supports 92 languages plus terminology intervention, domain prompts, and translation memory. It is single-turn and capped at 8,192 input tokens, so it is not itself a tutor. [Qwen-MT documentation](https://www.alibabacloud.com/help/en/model-studio/machine-translation)

### Important caveats

- "119 languages" describes training coverage, not equal quality. The Qwen3 multilingual benchmarks establish broad language handling but do not test contrastive linguistic explanation or language teaching.
- The newest hosted Qwen aliases move quickly (3.7/3.6 at research time), while the detailed public multilingual technical evidence found is for Qwen3. A product evaluation must therefore pin the exact hosted snapshot; family-level evidence cannot substitute for testing that snapshot.
- Open weights can lower vendor dependence and allow fine-tuning, but self-hosting adds GPU operations, scaling, observability, and privacy/security work. It is not automatically cheaper at MVP traffic.

## Gemini

### Evidence in its favor

- Google's Gemini 3.1 Flash-Lite model card reports 88.9% on MMMLU and 363 output tokens/second in Google's evaluation. Its published comparison includes GPT-5 mini, but this remains a Google-run table rather than a neutral, pedagogical comparison. [Gemini 3.1 Flash-Lite model card](https://deepmind.google/models/model-cards/gemini-3-1-flash-lite/)
- Google positions `gemini-3.1-flash-lite` for high-volume agentic work, translation, and simple processing. Standard paid pricing is $0.25/M text input and $1.50/M output; batch is half those rates. This makes it plausible for extraction, summaries, and possibly a cheap tutor baseline. [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- Gemini 3.5 Flash is Google's higher-capability, speed-oriented candidate and is evaluated on multilingual performance as part of its model-card suite. Its broader benchmark gains do not directly establish teaching skill, but it is a sensible bake-off candidate when Flash-Lite is too shallow. [Gemini 3.5 Flash model card](https://deepmind.google/models/model-cards/gemini-3-5-flash/)
- Gemini supports JSON-schema-constrained structured output (a documented subset of JSON Schema), custom function calling, parallel/compositional calls, and combining function calling with structured output. Those capabilities fit map proposals and evidence annotations. [Structured outputs](https://ai.google.dev/gemini-api/docs/structured-output), [Function calling](https://ai.google.dev/gemini-api/docs/function-calling)
- Google's original Gemini report evaluated multilingual capability using translation and other tasks, including WMT23 pairs at different resource levels. This supports taking Gemini seriously for cross-lingual work, but translation scores still do not demonstrate pedagogy. [Gemini technical report](https://deepmind.google/gemini/gemini_1_report.pdf)

### Important caveats

- MMMLU largely measures answering translated multiple-choice knowledge questions. A high result may reflect knowledge/reasoning and translation robustness without showing that the model can diagnose transfer, teach pragmatics, or conduct a coherent multi-turn lesson.
- Published speed is benchmark/harness-dependent; production first-token latency, regional availability, rate limits, thinking settings, and provider load must be measured in our application.
- Google's built-in File Search is unavailable in the Live API and cannot be combined with Google Search or URL Context in the same request. Provider-native convenience therefore creates orchestration constraints. [Gemini File Search](https://ai.google.dev/gemini-api/docs/file-search)

## What the bake-off must measure

Use exact, pinned model IDs and identical prompts/context. Separate model roles because the best tutor need not be the best extractor.

1. **Tutor/Guide:** multi-turn coherence; appropriate anchor selection; elicitation before explanation; useful correction; calibrated uncertainty; concise, encouraging interaction.
2. **Contrastive knowledge:** verified grammatical contrasts, false cognates, register and pragmatics, morphology, and pronunciation for named repertoire/target pairs, including lower-resource pairs.
3. **Interlocutor:** stays in role, repairs communication naturally, does not coach during the challenge unless asked.
4. **Structured work:** schema validity plus semantic accuracy of city/evidence/hazard annotations. JSON validity alone is not correctness.
5. **Operational:** first-token latency, output rate, full-turn latency, tokens, retries, context-cache behavior, and actual provider invoice cost.

Include adversarial cases where there is **no** valid cross-language link, invented forms, learner disagreement, dialectal ambiguity, and errors plausibly attributable to several repertoire languages. Human review by competent speakers remains necessary for calibrating the LLM judge.

## RAG and tools for linguistic accuracy

### Yes later—but selectively, and likely simpler than "RAG everywhere"

The original RAG paper found retrieval-augmented models generated more factual language than its parametric-only baseline and highlighted provenance/updateability as benefits. This supports external grounding for knowledge-intensive claims, not a guarantee of correctness. [Lewis et al., 2020](https://arxiv.org/abs/2005.11401)

For this product, retrieval is most valuable for **factual claims**:

- verified target-language rules and examples;
- pair-specific contrasts and interference hazards;
- dictionary senses, register labels, morphology, and pronunciation;
- claims used in Routing Briefs, map terrain, debriefs, and eval cases.

It is less useful for routine conversational scaffolding, encouragement, roleplay, or facts already represented in learner/map state. That state should come from deterministic application tools, not semantic document retrieval.

### Recommended progression

1. **MVP:** let the tutor propose directly relevant `candidate_bridge` comparisons from its multilingual knowledge and label them as provisional. A small reviewed `reference_note` bundle may support stronger claims, but it is optional grounding rather than an exhaustive prerequisite or a checklist. Never distort a lesson to use an available note.
2. **Growth:** add a `lookup_linguistic_notes(city, sourceLanguage, targetLanguage, facets)` tool using SQL/metadata filters and full-text search. Require the model to distinguish sourced facts from hypotheses and to return note IDs behind factual annotations.
3. **Only at corpus scale:** add hybrid retrieval (metadata + lexical + multilingual embeddings + reranking). Google's Gemini Embedding work reports strong results across 250+ languages on MMTEB, showing that multilingual semantic retrieval is feasible; it does not prove retrieval quality for linguistic reference notes. [Gemini Embedding report](https://deepmind.google/research/publications/157741/)
4. **Open-web search:** reserve for offline research/authoring or an explicit lookup flow. Google Search grounding supports all available languages and returns citations, but arbitrary web results are not automatically authoritative linguistic sources. [Grounding with Google Search](https://ai.google.dev/gemini-api/docs/google-search)

Provider-hosted RAG is available—Gemini File Search chunks, embeds, indexes, and retrieves documents, with stored embeddings and model-token charges—but the project should own canonical notes and provenance so model providers remain replaceable. [Gemini File Search](https://ai.google.dev/gemini-api/docs/file-search)

### Guardrails RAG does not remove

- Bad, ambiguous, incomplete, or irrelevant retrieval can make answers worse; a 2025 benchmark specifically tests RAG systems against misleading retrieved evidence. [RAGuard](https://proceedings.neurips.cc/paper_files/paper/2025/hash/ed25c00ff6900989116d3ba5d607d33d-Abstract-Datasets_and_Benchmarks_Track.html)
- Retrieved passages can be correct while the model's synthesis is wrong. Therefore validate retrieval coverage and answer faithfulness separately.
- Absence claims ("this word does not exist") remain difficult: dialects, inflections, historical forms, slang, and proper names make search failure weak evidence.
- Retrieval adds latency and tokens. Invoke it only when a factual linguistic claim is needed; cache compact verified notes per city/pair.

The practical principle is: **application state via tools; verified linguistic facts via curated retrieval; learner-facing generation via the selected tutor model.** RAG improves access to evidence, while the eval suite and provenance rules decide whether the resulting teaching claim is trustworthy.
