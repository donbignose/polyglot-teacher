# Voice Mode Design

## Decision for the MVP

Implement voice as two replaceable I/O steps around the existing text tutor:

```text
Learner audio
    -> speech-to-text
    -> editable transcript
    -> text tutor pipeline
    -> tutor text response
    -> text-to-speech
```

Do not begin with an end-to-end audio-to-audio model. Revisit realtime audio-to-audio after the text Quest loop, evidence capture, and evaluation harness are reliable.

This is not a pronunciation-scoring feature. Voice allows the learner to speak and hear the target language while preserving the same Guide, Interlocutor, Quest, map, and evidence behavior as text interactions.

## Why Keep Text as the Center

The text transcript is the durable interaction record used by:

- conversation persistence;
- Guide and Interlocutor prompts;
- Quest Challenge evaluation;
- Learner Evidence extraction;
- Interference Hazard detection;
- Map Revisions;
- session summaries;
- eval replay and debugging.

Keeping speech as I/O prevents voice mode from becoming a separate tutoring implementation. Text and voice interactions cross the same tutoring and learning-map module interfaces.

## Transcript Integrity

Speech recognition errors must not become Learner Evidence.

Apply these rules:

1. Display the transcript before or alongside submission.
2. Allow the learner to correct it.
3. Preserve whether the transcript was edited.
4. Never infer pronunciation quality from the transcript.
5. Never treat a suspected transcription error as a learner mistake.
6. Keep the original audio ephemeral unless the learner explicitly consents to retention for a defined purpose.

Normal word-error rate is insufficient for selecting an STT model. Evaluate whether it preserves meaningful learner mistakes rather than silently correcting them.

Test active languages and repertoire combinations with:

- accented speech;
- code-switching;
- deliberate grammatical errors;
- false cognates;
- hesitations and self-corrections;
- names and unfamiliar vocabulary;
- closely related languages;
- relevant regional varieties.

## Model Selection

Treat STT and TTS as independent model roles. Do not assume that the provider used for tutoring should also provide speech.

Initial STT candidates:

- GPT-4o mini Transcribe;
- ElevenLabs Scribe v2;
- Whisper as the baseline and possible future self-hosted option.

Initial TTS candidates:

- ElevenLabs Flash for low-latency responses;
- ElevenLabs Multilingual or equivalent higher-quality models for natural target-language speech.

Select models using the actual languages and accents requested by early users. Record provider, model version, language, latency, cost, transcript edits, and relevant evaluation results.

TTS evaluation should include:

- native naturalness;
- regional suitability;
- intelligibility;
- pronunciation of lesson vocabulary;
- latency;
- consistent voice across sessions;
- supported-language coverage.

## Turn-Based MVP Interaction

Use short recorded utterances:

1. The learner records an utterance.
2. STT produces a transcript.
3. The learner may correct the transcript.
4. The text is sent through the existing tutor pipeline.
5. The tutor response is persisted and streamed as text.
6. TTS renders that final response as audio.

The learner must always be able to read the tutor response and disable or replay its audio.

## Future Realtime Audio-to-Audio

Realtime audio-to-audio may later improve Quest Challenges through natural timing, interruption, turn-taking, and prosody. It also introduces meaningful complexity:

- weaker transcript and audit guarantees;
- harder evidence attribution;
- interruption and partial-turn handling;
- more difficult separation of Guide and Interlocutor roles;
- provider-specific session state;
- harder deterministic replay and evals;
- higher operational cost;
- less control over what becomes map evidence.

Consider audio-to-audio only when:

1. The text and turn-based voice Quest loops are already effective.
2. Realtime interaction addresses an observed user need rather than a speculative preference.
3. Complete or sufficiently reliable transcripts remain available.
4. Audio sessions can still emit the same structured tutoring and evidence outcomes.
5. Interruption, recovery, cost, privacy, and eval behavior have explicit acceptance criteria.

Even with audio-to-audio, the application-owned tutoring and learning-map modules remain authoritative. Provider conversation state must not become the only record of the interaction.

## Invariants

- Voice is an I/O mode, not a separate tutor.
- STT, tutor reasoning, and TTS are independently replaceable model roles.
- The learner can inspect and correct transcribed input.
- Transcription uncertainty is not learner failure.
- Text and structured evidence remain available for every map-affecting interaction.
- No pronunciation assessment is inferred from STT output.
- Audio retention requires an explicit purpose and learner consent.
- Realtime audio-to-audio must preserve application-owned state and evalability.
