# Polyglot Teacher — MVP Specification

## Product thesis

A language tutor for multilingual learners should use their whole Language Repertoire, not silently teach every target language through English. The product succeeds when this repertoire-aware teaching feels materially more personal and effective than a generic AI tutor.

The learner explores one interconnected Language World per target language. Their Learning Map is provisional: it reflects familiarity, discovery, useful repertoire routes, and interference hazards, then changes conservatively as tutoring produces Learner Evidence.

`CONTEXT.md` is authoritative for domain language. The designs under `docs/design/` are authoritative for map and voice behavior.

## Initial audience and success

The MVP serves the developer and 3–5 multilingual friends. Initial product signals are:

- learners voluntarily return for a third session;
- learners share or screenshot their Routing Brief;
- learners say the tutor made useful connections a generic tutor missed;
- concrete linguistic fabrication is rare enough that learners retain trust.

## Product experience

### Repertoire onboarding

Collect the learner's languages from a controlled language catalog, approximate ability in each, a separately selected target language, and one first Journey. The application merges the target into the internal repertoire even when it is entirely new; the learner should not have to model that distinction themselves.

The tutor recommends an initial explanation language based on the repertoire, target, and likely leverage. This is a provisional preference rather than an onboarding question, and the learner may override it from their map.

### Routing Brief and Learning Map

The Routing Brief is the initial presentation of structured map state, not a one-shot document that becomes authoritative. It shows a small connected trail of Regions and Cities, likely Anchor Languages, provisional terrain, meaningful hazards, and a suggested starting City.

The shared Language World owns stable capabilities and semantic topology. The learner overlay owns familiarity, discovery, route hypotheses, repertoire links, hazards, and evidence. Personalized navigation must never rewrite shared topology or silently mark a City as learned.

### Encounters and Quests

A City is a teaching coordinate that can host many Encounters at increasing depth. Encounters teach, elicit, repair, or confirm a small capability.

A City Visit is the bounded, resumable session that composes those Encounters into an adaptive arc: orient, connect, model, practise, validate, optionally repair and retry once, then close. The application owns the phase and objective; the model returns either an active turn with separate feedback and learner task, or a ready-to-close acknowledgement with no task or conversational intents. At ready to close, the application offers Return to Map, Continue on Trail, or Stay in City; every choice consolidates the current Visit before navigation or a follow-up Visit begins.

A Journey is a sustained real-world purpose. Quests are recognizable communicative pursuits within a Journey, culminating in an attemptable Quest Challenge. Quest preparation may recommend a route, but challenges are never locked behind completion gates.

The Guide teaches and debriefs. During a challenge, an Interlocutor responds naturally and does not simultaneously coach or grade.

### Evidence and map change

Tutor models may propose structured observations during a Visit; only completion consolidation accepted by the Learning Map module becomes durable Learner Evidence. Familiarity is tracked across recognition, comprehension, supported production, independent production, and contextual variation. Visible Map Revisions remain infrequent and require explicit learner feedback or repeated consistent evidence.

## First vertical slice

The first usable slice is:

1. Guided repertoire and Journey onboarding.
2. A persisted six-City shared world and learner overlay.
3. A shareable Routing Brief and connected City trail.
4. One streamed, bounded City Visit with connected teaching, practice, validation, optional repair, interruption, and resume.
5. Finish-only evidence consolidation and a qualitative City update.

It runs against local Supabase, supports one editable local learner without authentication, and uses deterministic model adapters by default. OpenAI can be enabled through environment configuration.

## Architecture

- Next.js App Router, strict TypeScript, React, and Tailwind.
- Local Supabase/Postgres with Drizzle and SQL migrations.
- Zod validation at every generated or external-data seam.
- Direct provider SDK adapters; no agent framework.
- A deep Learning Map module is the only interface allowed to manipulate map persistence.
- Provider/model/prompt/schema versions and operational metrics are recorded for live generation.
- Deterministic model and in-memory store adapters support fast tests.

Initial OpenAI roles use `gpt-5.4-mini` for structured world/overlay generation, Lesson Architect planning, and Guide interactions. A focused Tutor bake-off improved difficult progression and bridge-discipline cases compared with `gpt-5-mini`, while environment overrides keep model choice replaceable. A smaller structured extractor remains an option when evidence extraction becomes independent from the Tutor call; Gemini and Qwen remain future product-specific bake-off candidates.

## Linguistic truth and grounding

Personalized routes and anchor choices may begin as clearly labeled Map Hypotheses. The model may teach ordinary target-language vocabulary, examples, and grammar. Contrastive claims, false cognates, etymology, pronunciation transfer, and repertoire-linked interference require verified reference notes before being presented as facts.

Reference notes retain sources and verification status. New active language combinations receive a small verified eval batch authored through the contrastive-eval workflow. Retrieval begins with deterministic metadata lookup; vector retrieval and open-web search are not part of the first slice.

## Evaluation

The eventual CLI suite has three layers:

1. Pair-independent tutor behavior and role discipline.
2. Fabrication-resistance traps.
3. Source-verified contrastive facts for active language combinations.

The judge must differ from the tutor model. Fabricated linguistic claims are gating failures. Human speakers review contemporary usage cases when possible.

## Voice

Voice is deferred until the text Encounter and Quest loops are reliable. The first voice implementation wraps the same text tutor with independent STT and TTS adapters. Transcripts remain editable and no pronunciation judgment is inferred from speech recognition output. End-to-end realtime audio is a later option, not the initial architecture.

## Explicit non-goals for the first slice

- Authentication, payments, social features, or multiple learners.
- Full Quest Challenges, visible cross-City Detours, or a general-purpose chat loop.
- Voice, pronunciation scoring, or audio retention.
- Pan/zoom game-map navigation.
- Vector databases, agent frameworks, queues, or admin panels.
- Supporting every language pair with unverified generated facts.
