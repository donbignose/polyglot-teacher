# Evaluation Strategy

## Purpose

The purpose of the evaluation suite is **not to optimize prompts**, but to evaluate the behaviour of the tutoring system as a whole.

The prompts, models and architecture are implementation details. The eval suite should remain largely stable even if these components evolve.

The primary question should always be:

> "Does the learner receive the tutoring experience we intend?"

---

# Evaluation Principles

## Evaluate behaviours, not wording

The tutor should not be expected to produce one exact response.

Instead, evaluate behaviours such as:

- Did it correctly understand the learner?
- Did it identify mistakes?
- Did it provide useful feedback?
- Did it make an appropriate language bridge?
- Did it maintain immersion?
- Did it progress the lesson correctly?
- Did it avoid unnecessary explanations?
- Did it adapt to learner ability?

Multiple responses can satisfy these requirements.

---

## Separate component and integration evaluations

The system should be evaluated at several levels.

### Component evaluations

Evaluate each component independently.

- Lesson Architect
- Bridge Service
- Bridge Validation
- Live Tutor

These make failures easy to diagnose.

---

### Integration evaluations

Evaluate how components work together.

Example:

Lesson Architect
↓

Bridge Service

↓

Prepared Lesson

↓

Live Tutor

Questions:

- Did the tutor receive enough information?
- Were bridges used naturally?
- Was lesson progression maintained?

---

### End-to-end evaluations

These simulate complete learner conversations.

They become the primary product quality metric.

---

## Every production issue becomes a regression test

Whenever users expose a weakness:

- incorrect bridge
- repetitive feedback
- wrong language choice
- hallucinated explanation
- forgotten lesson objective
- poor progression

the conversation should become a permanent regression evaluation.

Over time this becomes the highest value evaluation dataset.

---

## Measure latency

The tutor is conversational.

Evaluation should include:

- Time to first token
- Total response latency
- Number of model calls
- Tool usage
- Cache hit rate
- Cost per successful lesson

---

# Project-Specific Evaluation

## 1. Lesson Architect

Inputs:

- learner language repertoire
- target language
- learner level
- lesson topic

Evaluate:

- lesson objective
- scenario
- opening strategy
- vocabulary selection
- grammar progression
- bridge opportunities
- appropriate learner language usage

---

## 2. Bridge Service

Evaluate independently from tutoring.

Questions:

- Is the bridge linguistically correct?
- Is it pedagogically useful?
- Is it appropriate for the learner?
- Does it avoid false friends?
- Is it concise?

Bridge types include:

- cognate
- partial cognate
- grammar similarity
- grammar contrast
- pronunciation similarity
- semantic similarity
- pragmatic similarity
- mnemonic
- false friend

---

## 3. Live Tutor

Given:

- lesson state
- learner message

Evaluate:

- learner intent recognition
- mistake identification
- quality of feedback
- progression decisions
- bridge usage
- maintaining immersion
- encouragement
- clarification handling
- adapting difficulty
- conversation consistency

Important learner scenarios:

- correct answer
- partially correct answer
- repeated mistakes
- confusion
- asking for translation
- language switching
- frustration
- grammar questions
- off-topic conversation

---

## 4. End-to-End Lessons

Simulate complete lessons.

Evaluate:

- architect creates a coherent lesson
- tutor follows lesson plan
- bridges appear naturally
- learner progresses appropriately
- objectives are completed
- conversation remains coherent

---

# Future Evaluation Areas

Once speech is introduced:

- intended meaning versus actually observed speech
- derived-transcript uncertainty and learner correction
- pronunciation assessment precision, recall, calibration, and abstention
- paired correct/error recordings that expose acoustic normalization
- intelligibility and fluency without treating accent as failure
- advisory speech observations versus evidence safe for map updates
- general audio models compared with specialist speech services only when a stable gap is demonstrated
- spoken conversation flow
- recovery after audio-understanding mistakes

---

# Guiding Principle

Evaluate the tutoring system as a product, not the prompts that implement it.
