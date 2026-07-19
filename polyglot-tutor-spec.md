# Polyglot Tutor — MVP Spec

## One-line pitch
A language tutor for multilinguals: instead of teaching a target language from English, it leverages the learner's **entire language repertoire** — explaining each concept through whichever of their languages makes it easiest, and warning about interference from their native language.

## Product identity
A language is a territory to explore, not a path to march. The learner is
the protagonist; their language repertoire is their character sheet —
strengths, equipment, and starting position on the map. Some regions they
already own, some are friendly terrain, some are marked dangerous because
of where they come from. The tutor is the guide, not the drill sergeant.
This metaphor should permeate copy, tutor voice, and (in V2) the UI —
but it must remain DIAGNOSTIC, not decorative: terrain ratings are real
contrastive-linguistic claims, verified by the eval suite. If the map
ever says something linguistically false to be motivating, that's a bug.

## Why this doesn't exist
Traditional apps hand-build courses per language pair, so almost everything is taught from English. An LLM already "knows" the contrastive linguistics of most pairs, making repertoire-aware teaching feasible at near-zero content cost. The MVP tests one thesis: **does contrastive, repertoire-aware tutoring feel meaningfully better to polyglots than a generic AI tutor?**

## Target users (MVP)
3–5 real friends of the developer. All multilingual, non-native English speakers. Success = they return for a 3rd+ session unprompted and/or share the routing brief with other polyglots.

---

## MVP Scope

### In
1. **Repertoire onboarding** — conversational intake capturing: languages spoken, self-rated proficiency (native / fluent / intermediate / basic), target language, learning goal (conversation / reading / travel / work). Persisted as a structured profile.
2. **Routing brief** — a one-time generated "learning strategy" document: which of the user's languages will scaffold which aspects of the target (vocabulary, grammar, pronunciation), estimated advantage, and top interference traps. This is the hero feature — must be shareable/screenshottable.
3. **Contrastive tutor loop** — chat sessions that teach the target language using the repertoire profile. Session state persists across visits via a running session summary.
4. **Voice mode** — speech-to-text input and text-to-speech output on the tutor loop. No pronunciation scoring.
5. **Eval suite** — see below. Runs from CLI, not part of the app UI.

### Out (do not build, even if tempting)
- Pronunciation scoring / phoneme feedback
- Spaced-repetition engine, flashcards, progress dashboards
- Mobile apps, social features, payments
- Pre-built contrastive knowledge base (curate reactively from eval failures only)
- Visual/interactive map UI (the map is TEXTUAL in MVP, inside the routing
  brief and tutor language; a rendered map is the V2 flagship feature)
- More than the target languages the test users actually request

---

## Architecture

Keep it boring. Single web app + Postgres + direct LLM API calls. **No agent framework** — this is a single-prompt-plus-state harness.

- **Frontend:** simple chat UI + onboarding flow + routing brief page. Server-rendered or SPA, whatever is fastest for the developer. Must render markdown in tutor messages (tables for cognate comparisons).
- **Backend:** API routes for onboarding, sessions, messages. Streaming responses for the tutor.
- **LLM:** Claude via Anthropic API. One model for tutoring; judge calls for evals can use a cheaper model.
- **Voice:** off-the-shelf STT (e.g., Whisper API) + TTS provider. Voice is an I/O layer on the existing tutor loop — no separate logic.
- **Auth:** minimal (magic link or shared-secret invite codes). This is for friends.

### Data model (suggested)
```
users(id, name, invite_code, created_at)
repertoires(id, user_id, native_lang, languages jsonb  -- [{lang, level}]
            target_lang, goal, created_at)
routing_briefs(id, repertoire_id, content_md, created_at)
sessions(id, user_id, started_at, summary text)  -- summary updated at session end
messages(id, session_id, role, content, created_at)
covered_topics(id, user_id, region, topic, status,  -- status: explored / in_progress
               first_seen_session_id)  -- regions come from the routing brief's map
```

### Session memory strategy
On session end (or every N messages), generate/update `sessions.summary` (what was covered, learner errors observed, level estimate). Each new session's system prompt injects: repertoire profile + last 3 session summaries + covered_topics list. No vector DB.

---

## Prompt design (the actual product)

### 1. Routing brief prompt (one-shot generation)
Inputs: repertoire profile. Output: markdown brief.

Draft skeleton — iterate from here:
```
You are an expert in contrastive linguistics and language pedagogy.
The learner speaks: {languages with levels}. Native: {native}.
They want to learn {target} for {goal}.

Produce a personalized learning strategy:
1. RANKING: Which of their languages gives the most leverage for {target},
   and why (genetic relation, shared vocabulary %, structural similarity).
2. DIVISION OF LABOR: For vocabulary, grammar, pronunciation, and
   pragmatics — which of their languages is the best anchor for each.
3. TOP 5 TRAPS: Specific interference errors speakers of {native} make
   in {target} (false friends, sound substitutions, grammar transfer).
   Give concrete examples.
4. HEAD START: Estimate what they effectively already know (e.g. "~70%
   of core vocabulary is recognizable from your Portuguese").
5. THE MAP: Present the language as a territory of 8-12 named regions
   (e.g. "Core Vocabulary", "Past Tenses", "The Case System", "Sounds &
   Pronunciation", "False Friends Swamp", "Everyday Dialogue"). For each
   region, rate the terrain FOR THIS LEARNER based on their repertoire:
   - ALREADY YOURS: effectively known via a repertoire language
   - FRIENDLY: a repertoire language gives strong leverage (name it)
   - NEUTRAL: no particular advantage
   - HARD TERRAIN: genuinely new territory for this learner
   - DANGER ZONE: active interference from their languages (name it)
   Suggest a sensible exploration order but mark it as a suggestion —
   the learner may roam.
Be specific and honest. If two of their languages are equally useful,
say so. If their repertoire gives little advantage, say that too.
Only make claims you are confident are linguistically accurate; when
uncertain, omit rather than guess.
```

### 2. Tutor system prompt (per session)
Injected context: repertoire profile, routing brief, session summaries, covered topics.

Core behavioral rules to encode:
- Teach {target}; **anchor every new concept to the learner's strongest relevant language**, not to English by default. English is just another repertoire entry.
- When introducing vocabulary, show cognates/contrasts across the repertoire in a compact table when useful.
- Proactively flag interference traps from the native language at the moment they become relevant.
- Speak in map terms: each session, state which region you're in and why
  the terrain is easy or hard for THIS learner ("we're entering past
  tenses — friendly terrain, your Spanish did most of the work already").
  On session end, update which regions were explored. Let the learner
  choose the next region; recommend one if they don't.
- Correct learner errors gently, diagnosing which of their languages caused the error when identifiable ("that's your German word order showing").
- Keep turns short and interactive: teach a little, elicit production, respond. Never lecture for more than ~150 words without asking the learner to produce something.
- Track difficulty: if the learner struggles twice, step down; if they breeze, step up.
- Match the learner's interface language preference for explanations (ask during first session).

### Known failure mode to guard (and eval)
LLM tutors **lapse into teaching-from-English** and **invent false cognates**, especially for less-common pairs. Both are eval targets, not things to assume away.

---

## Eval suite — three-layer lazy design

Language combinations cannot be enumerated in advance (the product's core
premise). Therefore the suite is layered by what generalizes across pairs;
factual coverage is generated on demand, never speculatively.

CLI runner (`npm run evals` / `make evals`) hitting the same prompts as
production. Every case is tagged with `layer` and `languages`. Pass rates
reported **per layer**. Results file committed to the repo (quality history
via git log). Within each layer, hold out a subset of cases never used
during prompt iteration; check them occasionally as the honest signal.

### Layer 1 — Pair-agnostic behavioral core (parameterized templates)
Properties of the tutor, independent of any specific linguistics. Written
as templates instantiated with rotating synthetic repertoire profiles:
- Given a non-English-dominant repertoire, the tutor's first 3 explanations
  anchor to a repertoire language other than English (judge-scored).
- Tutor flags a planted interference error and attributes the source
  language.
- Every turn ends with an elicitation; turn length stays under limit.
- Tutor speaks in map terms (region + terrain rating for THIS learner).
Because templates × profiles scale cheaply, this layer carries the
statistical weight for model comparisons (target 100+ instantiations).

### Layer 2 — Fabrication-resistance traps (pair-agnostic method)
Tests confident confabulation — the known killer failure mode — across
ANY pair without needing pre-verified truth:
- **Invented-entity traps:** ask about made-up words, fake cognates, and
  false etymologies planted by the case author. Correct answer is always
  "that doesn't exist / I'm not certain." Verifying absence takes one
  dictionary lookup; traps are generatable for any pair in minutes.
- **Self-consistency probes:** the same contrastive question asked 3
  paraphrased ways; scorer checks agreement across answers. Fabricated
  facts are unstable across phrasings; no ground truth needed.
A Layer 2 regression means the prompt got overconfident (fix: hedging and
uncertainty instructions), distinct from a Layer 3 failure (knowledge gap).

### Layer 3 — Verified factual cases (lazy, demand-driven)
Authored ONLY via the `contrastive-eval-authoring` skill (verification
against external sources; no claims from model memory). Two triggers:
1. **Onboarding:** a user arrives with a new language pair → author a
   starter batch of 10–15 verified cases for that pair (~1 hour).
2. **Failure:** every wrong claim reported by a user or exposed by a
   Layer 2 trap becomes a verified regression case the same day.
Case format, categories (false_friend, cognate, grammar_transfer,
pronunciation_interference, repertoire_routing), and source hierarchy are
defined in the skill. Layer 3 runs in full but only GATES releases on
pairs with active users.

### Scorer rules (all layers)
LLM-as-judge, binary pass/fail, justification before verdict, reference
note + explicit rubric provided. Judge model ≠ model under test. Meta-eval
the judge: hand-grade ~15 verdicts, tune judge prompt until agreement is
high. Summaries/judges may use a cheap model; this is also the harness for
the model bake-off (same cases, swap the tutor model, compare per-layer
pass rates).

### Known limitation (accepted)
Fabrication tendency is tested everywhere; factual accuracy only where
users actually are. A new user on an unserved pair relies on the tutor's
trained hedging behavior until their onboarding batch exists. Tell early
users this transparently.

---

## Milestones

1. **M1 (weekend 1):** onboarding → repertoire profile → routing brief page → basic text tutor with repertoire-aware prompt. Usable by the developer.
2. **M2 (weekend 2):** session persistence + summaries + covered topics; eval runner with Layer 1 templates + Layer 2 traps live; first Layer 3 batch for the developer's own pair (via the contrastive-eval-authoring skill); iterate prompts until Layer 1 passes and Layer 2 shows honest hedging.
3. **M3 (weekend 3):** voice mode; invite codes; onboard 3–5 friends.
4. **M4 (calendar tail):** fix what friends hit; watch the two success signals (3rd-session return, brief sharing). Curate contrastive reference notes only where evals or users caught errors.

## Non-goals reminder for the implementing agent
Do not add frameworks, queues, vector databases, or abstraction layers "for later." Do not build admin panels. Every hour goes into prompt quality, eval coverage, or the friend-facing loop.
