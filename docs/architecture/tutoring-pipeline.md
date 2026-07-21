# Tutoring Pipeline

## Design Philosophy

Each component should have one clear responsibility.

The live tutor should focus on conversation, not lesson planning or multilingual reasoning.

---

# High-Level Architecture

```text
Learner Profile
        │
        ▼
Lesson Architect
        │
        ▼
Bridge Service
        │
        ▼
Bridge Validation & Ranking
        │
        ▼
Prepared Lesson State
        │
        ▼
────────────────────────────
      Live Conversation
────────────────────────────
Learner Message
        │
        ▼
Context Selector
        │
        ▼
Live Tutor
        │
        ▼
Streaming Response
```

---

# Lesson Architect

Responsible for planning the lesson.

Produces:

- lesson objectives
- scenario
- vocabulary
- grammar targets
- expected learner difficulties
- bridge requests
- lesson progression
- opening strategy

The architect should not participate continuously during the lesson.

---

# Bridge Service

Responsible only for multilingual knowledge.

Input:

- target concept
- learner languages
- learner level

Output:

- bridge candidates
- relationship type
- learner explanation
- confidence
- warnings

The bridge service should not decide lesson flow.

---

# Bridge Validation

Bridge generation and validation should be separate.

Validation checks:

- linguistic correctness
- confidence
- pedagogical usefulness
- learner appropriateness
- false friends

Only validated bridges become available to the tutor.

---

# Prepared Lesson State

Before the lesson starts, build a compact lesson state containing:

- scenario
- objectives
- vocabulary
- grammar targets
- prepared bridges
- learner profile
- tutor instructions

This becomes the tutor's working memory.

---

# Live Tutor

Responsible only for conversation.

Responsibilities:

- understand learner messages
- provide feedback
- encourage learner
- advance lesson
- use prepared bridges naturally
- update lesson progress

The tutor should not rebuild the lesson every turn.

---

# Context Selector

Before each tutor inference:

Select only:

- current lesson objective
- current vocabulary
- active learner mistakes
- recent conversation
- 2–3 relevant bridges

Avoid providing the entire lesson context every turn.

---

# Exceptional Bridge Lookup

Normally:

The tutor only uses prepared bridges.

Only perform bridge lookup when:

- learner asks an unexpected comparison
- learner introduces another language
- conversation moves outside planned material
- repeated misunderstanding suggests a new bridge

These should be uncommon events.

---

# Asynchronous Enrichment

If a new bridge is required:

1. Tutor immediately responds to the learner.
2. Bridge lookup runs asynchronously.
3. New bridge becomes available for future turns.

Conversation should never wait for bridge generation.

---

# Long-Term Architecture

Offline:

LLM

↓

Bridge Generation

↓

Validation

↓

Bridge Database

Runtime:

Lesson Architect

↓

Bridge Retrieval

↓

Prepared Lesson

↓

Live Tutor

Over time, more bridges become retrieval instead of generation, improving latency and consistency.

---

# Bridge as a First-Class Object

Language bridges should become structured objects instead of prompt text.

Example:

```json
{
  "id": "bridge_00123",
  "concept": "polite_request",
  "target_language": "ro",
  "target_expression": "aș dori",
  "source_language": "fr",
  "source_expression": "je voudrais",
  "relationship": "pragmatic_parallel",
  "confidence": 0.96,
  "pedagogical_notes": "...",
  "learner_explanation": "...",
  "introduced": false,
  "reinforced": 0
}
```

Benefits:

- independently evaluable
- cacheable
- reusable
- analytics-friendly
- supports spaced repetition
- enables multilingual knowledge graph
- reduces prompt complexity

---

# Latency Goals

For a normal learner message:

- one main model inference
- no generative bridge lookup
- prepared or cached bridges
- streaming response

For exceptional cases:

- immediate tutor response
- asynchronous bridge generation
- bridge available for the next interaction

The learner should never experience additional latency because a bridge is being generated.

---

# Guiding Principle

Move expensive multilingual reasoning out of the live tutoring loop whenever possible.

The live tutor should behave like a teacher with a prepared lesson plan, not a teacher inventing the lesson from scratch during every interaction.
