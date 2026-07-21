# Voice Mode Design

## MVP Decision

Implement voice as short, turn-based, direct-audio interactions with an audio-capable LLM around the existing application-owned tutoring pipeline:

```text
Learner audio + exercise context
        -> spoken-turn assessment
        -> derived transcript + structured observations
        -> existing Visit, evidence, and map policies
        -> tutor response text
        -> speech output
```

The original learner audio is the source evidence for a spoken turn. A transcript is a useful model interpretation of that evidence, not the source of truth and not a prerequisite for understanding the turn.

Begin with one general audio-capable LLM for conversational understanding, transcript derivation, and conservative delivery assessment. Do not put a separate speech-to-text or pronunciation service in the production MVP unless evaluation demonstrates a learner-visible gap that the general model cannot meet.

Do not begin with a continuously open realtime audio-to-audio session. First establish reliable recorded-turn capture, structured assessment, application-owned state, evidence policy, and audio evals. The boundary is turn-taking and state ownership, not whether the model receives audio directly.

## Learner-Visible Behavior

Voice mode should let the learner speak and hear the target language while preserving the same Guide, Interlocutor, Visit, map, and evidence behavior as text interactions.

For a spoken response, the system should keep separate:

1. what the learner probably intended to say;
2. what the model could actually hear, including uncertainty;
3. whether the response satisfied the exercise meaning and language requirements;
4. whether any clearly supported delivery issue affected intelligibility;
5. whether the observation is reliable enough to influence lesson progress or pronunciation evidence.

Understanding an intended word does not prove that it was pronounced accurately. Conversely, a strong accent or hesitation is not automatically a pronunciation mistake.

## Why Audio Is the Primary Input

A conventional speech-to-text-first pipeline can normalize learner speech before the tutor sees it. That is useful for recovering meaning but can erase evidence about pronunciation, hesitation, fluency, or ambiguity.

Sending audio directly to a multimodal model preserves more of the available signal. It does not guarantee accurate phonetic reasoning: an audio-capable LLM may also infer the expected words, overlook subtle contrasts, or produce overconfident explanations. Direct audio therefore improves the evidence available to the system but does not make every audio judgment trustworthy.

Use prompts and structured output to force the model to distinguish intended meaning from observed delivery. Use evaluation, not provider claims, to determine which observations are safe.

## Application-Owned State

Voice must not become a separate tutor implementation or leave provider session state as the only interaction record. The application continues to own:

- conversation persistence;
- Guide and Interlocutor context;
- Visit phase and progression policy;
- Challenge evaluation;
- Learner Evidence proposals;
- Interference Hazard handling;
- Map Revisions;
- session summaries;
- eval replay and debugging.

Each completed spoken turn must produce a durable transcript candidate and structured assessment that can cross the same tutoring and learning-map interfaces as a typed turn. Store the audio only according to the retention policy below.

## Spoken-Turn Contract

The exact schema may evolve, but the boundary should express at least:

```ts
type SpokenTurnAssessment = {
  attemptedText: string | null;
  transcriptConfidence: "low" | "medium" | "high";
  heardObservation: string | null;

  meaning: {
    understood: boolean;
    satisfiesTask: boolean | null;
    observation: string;
  };

  delivery: {
    intelligibility: "clear" | "mostly_clear" | "difficult" | "unclear";
    fluencyObservation: string | null;
  };

  pronunciationIssues: Array<{
    segment: string | null;
    observation: string;
    affectedIntelligibility: boolean;
    confidence: "low" | "medium" | "high";
  }>;

  evidencePolicy: {
    safeForLessonProgress: boolean;
    safeForPronunciationEvidence: boolean;
  };
};
```

The audio model fills the interpretive fields. Deterministic application policy fills `evidencePolicy` and decides which observations may affect progress or durable evidence. A model confidence label alone must not authorize a map update.

Record provider, model version, prompt/contract version, expected learner language, exercise kind, latency, token or audio usage, and assessment outcome for evaluation and debugging.

## Exercise-Specific Context

Do not use one undifferentiated prompt for every spoken exercise. Every learner recording should contain one expected learner language, even when the tutor uses another language for explanations or examples.

### Repeat-After-Me and Read-Aloud

The exact target utterance is known. Provide:

- learner audio;
- expected utterance;
- expected learner language and locale when known;
- specific lesson pronunciation targets, but only when supported by verified notes;
- learner's explanation language for feedback.

Assess completeness, intelligibility, and only pronunciation differences clearly supported by the audio. The expected text is context, not permission to assume that the learner produced it.

### Constrained Production and Spoken Translation

The intended meaning is known, while several answers may be valid. Provide:

- learner audio;
- expected meaning or communicative goal;
- expected learner language;
- relevant lesson vocabulary and grammar;
- a small set of likely acceptable answers when useful;
- learner's explanation language.

First identify the construction the learner probably attempted. Judge meaning and grammar against the task. Assess delivery against that attempted construction rather than forcing alignment to one canonical answer.

This is the preferred first MVP exercise because the task supplies enough context to assess both meaning and delivery without pretending that only one sentence is valid.

### Contained Free Conversation

The exact response is not known. Provide the audio, current Visit state, expected learner language, recent conversation, and active objective.

Use the audio model for conversational understanding and derive a transcript candidate for persistence. Restrict pronunciation feedback to clear, high-confidence observations, with emphasis on intelligibility rather than fine-grained phonetic claims. Open conversation should initially produce weaker pronunciation evidence than a controlled exercise.

### Unexpected Language Switching

The learner is expected to use one language per recording. If they unexpectedly switch languages, the system should identify the turn as uncertain or off-task and recover conversationally. Mixed-language pronunciation assessment is not an MVP requirement.

## Assessment Prompt Policy

The spoken-turn assessor should receive explicit instructions equivalent to:

```text
Do not assume that understanding the intended word means it was pronounced accurately.

Separately report what the learner probably intended, what was actually audible,
whether the response satisfies the task, any pronunciation issue clearly supported
by the audio, whether it affected intelligibility, and confidence in each observation.

Do not invent phoneme-level explanations. If the audio does not support a specific
pronunciation claim, return no specific claim.
```

Language roles must be structured turn metadata, not inferred from the recording:

```ts
type SpokenTurnContext = {
  expectedLearnerLanguageCode: string;
  explanationLanguageCode: string;
  exerciseKind: "read_aloud" | "constrained_production" | "conversation";
  expectedUtterance?: string;
  expectedMeaning?: string;
  acceptableAnswers?: string[];
};
```

Specific cross-language pronunciation explanations remain consequential linguistic claims. The tutor may present them only when backed by a verified reference note. It must not improvise an explanation merely because the audio assessor flagged a segment; the raw acoustic observation and the linguistic explanation are separate responsibilities.

## Turn-Based MVP Interaction

Use short push-to-talk or tap-to-record utterances:

1. The learner records one target-language utterance.
2. The client submits the audio with structured exercise and language context.
3. The audio-capable model returns the interpretive fields of the spoken-turn contract.
4. Application policy completes the evidence-policy fields and determines which observations are safe for immediate feedback, Visit progress, and Learner Evidence.
5. The existing tutor pipeline produces and persists the learner-visible response and structured state changes.
6. Speech output renders the final tutor response.
7. The learner can inspect the transcript candidate, report or correct a misunderstanding, read the tutor response, and disable or replay its audio.

Transcript correction repairs the conversation record. It does not rewrite what was present in the audio and must not manufacture pronunciation evidence.

## Evaluation Before Pronunciation Evidence

The first architectural experiment is whether a general audio-capable LLM can distinguish understood meaning from observed pronunciation well enough for the intended learner experience.

Build a human-labelled audio portfolio covering the initial target languages and devices. Include paired or contrastive recordings with the same task context:

- clearly correct pronunciation versus one deliberate target error;
- understandable mispronunciation versus a meaning-changing production;
- clear pronunciation with incorrect grammar;
- a strong accent without a specific error;
- hesitation or self-correction without a pronunciation problem;
- expected-answer wording designed to bias the model toward imagined correctness;
- quiet, noisy, clipped, and low-volume recordings;
- names, unfamiliar vocabulary, and closely related words;
- unexpected use of the explanation language.

Every pronunciation criterion needs human-labelled passes and hard negatives. Native-speaker review is required for fine-grained pronunciation labels. The assessor must demonstrate that it can reject a meaningful bad outcome before its observations affect learner state.

Evaluate separately:

- intended-meaning recognition;
- transcript usefulness without silent error attribution;
- task satisfaction and grammar;
- intelligibility classification;
- pronunciation issue detection precision and recall;
- unsupported or hallucinated explanations;
- calibration and abstention under ambiguous audio;
- consistency across repeated identical inputs;
- latency and cost.

Start with pronunciation observations as advisory feedback only. Promote them to durable pronunciation evidence only after the relevant exercise kind, language, model snapshot, and rubric meet an agreed human-labelled threshold. Meaning or production evidence may be promoted independently when its own evaluation is reliable.

## When to Add Specialized Speech Services

Speech-to-text, forced alignment, or pronunciation-assessment services are replaceable optional components, not required stages.

Benchmark a specialist against the same frozen, human-labelled recordings when the general audio model shows a stable gap, such as:

- repeated normalization of meaning-changing pronunciation errors;
- poor discrimination between paired correct and incorrect recordings;
- unreliable word or segment localization;
- unacceptable variance or overconfidence;
- insufficient performance for a priority language;
- a scripted exercise that clearly benefits from forced alignment.

Add a specialist to production only when it materially improves learner-visible behavior enough to justify its latency, cost, language coverage, privacy, and integration complexity. It may be used for only one exercise kind or language; the architecture must not require one universal speech pipeline.

## Speech Output

Treat speech output as a replaceable role. It may come from the same realtime model or a separate text-to-speech provider.

Evaluate speech output for:

- native naturalness;
- regional suitability;
- intelligibility;
- pronunciation of lesson vocabulary;
- latency;
- consistent voice across sessions;
- supported-language coverage.

Tutor output may mix the target and explanation languages when pedagogy requires it. This is separate from the one-language expectation for each learner recording.

## Audio Retention and Privacy

Keep original learner audio ephemeral by default. Retain it only with explicit consent for a defined purpose such as:

- allowing the learner to replay the turn;
- investigating a reported assessment error;
- contributing to a human-labelled evaluation set;
- tracking pronunciation development over time.

Consent, retention period, deletion behavior, and access must be explicit for each purpose. Persisting the derived transcript or structured assessment does not imply permission to retain the audio.

## Future Realtime Audio-to-Audio

Continuous realtime sessions may later improve natural timing, interruption, turn-taking, and prosody. They also introduce:

- partial-turn and interruption handling;
- harder evidence attribution;
- provider-specific session state;
- more difficult deterministic replay;
- higher operational and evaluation complexity;
- less control over what becomes map evidence.

Consider continuous realtime interaction only when:

1. recorded spoken turns are already effective;
2. realtime behavior addresses an observed learner need;
3. the session emits sufficiently reliable transcript and structured turn outcomes;
4. application-owned Visit and map state remain authoritative;
5. interruption, recovery, cost, privacy, and eval behavior have explicit acceptance criteria.

## Invariants

- Audio is the primary evidence for a spoken learner turn.
- A transcript is a derived, inspectable model interpretation, not ground truth.
- Voice uses the same application-owned tutor, Visit, evidence, and map modules as text.
- Understanding intended meaning does not prove pronunciation accuracy.
- Neither a transcript nor an unvalidated audio-LLM observation is pronunciation evidence.
- The learner can inspect and correct conversational misunderstandings.
- Transcript correction does not alter the historical audio evidence.
- Pronunciation feedback must abstain when the audio does not support a specific claim.
- Fine-grained cross-language explanations require verified linguistic support.
- One general audio model is the MVP default; specialists must earn their place through comparative evaluation.
- Audio retention requires explicit purpose and learner consent.
- Realtime provider state must never become the only record of the interaction.
