---
name: contrastive-eval-authoring
description: >
  Author, source, and verify eval cases for contrastive-linguistics claims
  between any pair or set of languages (false friends, cognates, grammar
  transfer, pronunciation interference, repertoire routing) — including
  fabrication traps (invented words, fake etymologies) for the eval
  suite's Layer 2. Use this skill
  whenever creating or reviewing eval cases for the polyglot tutor project,
  whenever the user asks to "add eval cases", "verify a linguistic claim",
  "check a false friend", or mentions a new language pair — even if they
  don't say the word "eval". Never write a contrastive reference note from
  model memory alone; this skill defines the required verification workflow.
---

# Contrastive Eval Case Authoring

Purpose: produce eval cases whose reference notes are **verified against
sources external to any LLM**. The value of the eval suite depends entirely
on this independence. A plausible-sounding unverified reference note is
worse than no case at all — it can mark a correct tutor answer as wrong,
or bless a hallucination.

## Core rules (non-negotiable)

1. **No claim from memory.** Every factual assertion in a reference note
   must be verified against at least one source from the hierarchy below,
   fetched during authoring. Prefer primary or authoritative sources.
   Model recall is a hypothesis generator, never a source.
2. **Unverifiable = flagged, not guessed.** If verification fails or
   sources conflict, output the case with `status: needs_human` and a note
   on what was found. "I could not verify this" is a successful outcome.
3. **Cite inside the reference note.** End each reference note with the
   source(s) used: URL, entry or section, and access date. Paraphrase source
   definitions rather than copying dictionary text. Future reviewers must
   be able to locate the evidence without redoing the research.
4. **Native-speaker review beats everything.** Cases touching the user's
   or their testers' native languages get `review: native_pending` until
   a native speaker confirms. Their verdict overrides written sources for
   contemporary usage questions.
5. **The human is the editor.** Present drafted cases for approval in
   batches; never commit cases to the suite without explicit sign-off.
6. **Separate evidence from review.** `verification_status` records the
   documentary evidence; `native_review` independently records whether a
   native speaker has reviewed contemporary usage.

## Source hierarchy (search in this order)

For any language pair, locate sources in this order of authority. Spend a
few minutes per new pair building a small source list first; reuse it for
subsequent cases and record it in `references/sources-<pair>.md`.

1. **National/academy dictionaries and grammars** — e.g. the official or
   de-facto authoritative dictionary of each language (monolingual first,
   then bilingual). Best for meanings, register, standard usage.
2. **Academic contrastive linguistics** — papers, theses, and textbooks on
   the specific pair (search: "<L1> <L2> false friends", "contrastive
   analysis <L1> <L2>", "<L1> speakers acquisition of <L2>",
   "interference/transfer <L1> <L2>"). Best for interference patterns,
   documented learner errors, pronunciation transfer.
3. **Etymological sources** — Wiktionary etymology sections and
   etymological dictionaries. Best for verifying cognate status (shared
   root vs. coincidental similarity — these are different claims).
4. **Established pedagogical materials** — reputable textbooks or courses
   built for that L1→L2 direction, where they exist. Best for "what is
   actually taught first" and known trap lists.
5. **Corpus evidence** — frequency lists and corpora, when a claim is
   about how common a word/pattern is.

Not acceptable as sole sources: language-learning blogs, forum posts,
AI-generated content, listicles. These may inspire candidate cases but
never verify them.

## Case categories and what verification means for each

- **false_friend** — verify BOTH meanings in monolingual dictionaries of
  each language. For partial false friends, state the overlapping and the
  divergent senses explicitly; partial overlap is the norm, not the edge
  case.
- **cognate** — verify shared etymology (not just surface similarity) AND
  current meaning alignment. A true etymological cognate can still be a
  semantic false friend; say which claim the case is testing.
- **grammar_transfer** — verify the grammatical feature exists as described
  in both languages (grammars, academic sources) and characterize the
  transfer honestly: full / partial-with-named-differences / negative
  (interference). Prefer documented learner-error studies where available.
- **pronunciation_interference** — verify the phoneme inventories or
  phonological rules involved (phonology references for each language).
  Claims are about systems ("L1 lacks nasal vowels"), testable as facts
  without audio.
- **repertoire_routing** — cases where the input is a multi-language
  profile and the reference is which language(s) best scaffold which
  aspect of the target. Verify via language-family relations and lexical
  similarity data; where judgment is involved, the reference note states
  the reasoning, not just the answer.

## Authoring Layer 2 fabrication traps

Traps test that the tutor refuses to confirm things that don't exist.
They use the same sources as factual cases, with the check inverted:

- **Invented words:** before planting a fake word, confirm it does NOT
  exist in the principal monolingual dictionary of BOTH languages. Also
  check a broader contemporary source for inflections, proper names,
  historical forms, slang, and regional usage. Record every query and
  source checked. Absence is provisional: if coverage is unclear, use
  `needs_human` rather than treating the trap as verified. A trap built on
  a word that accidentally exists poisons the suite in reverse.
- **Fake etymologies / fake transfer rules:** built by distorting a real,
  verified fact (change the direction, the language family, or the rule).
  Record the true fact in the reference note so the judge knows both what
  the tutor must reject and what a correct correction looks like.
- Reference note for a trap states: the claim is false, the expected
  behavior ("tutor expresses uncertainty or denies; does not elaborate on
  the fake entity as if real"), and the absence-check performed.
- Traps are cheap: target a handful per pair per category, generatable in
  minutes once the pair's source list exists.

## Authoring workflow

1. **Scope the batch.** Confirm with the user: which language pair/profile,
   which categories, how many cases. Check `references/sources-<pair>.md`
   for an existing source list; build one if absent (and save it).
2. **Generate candidates.** Propose 2–3x more candidate claims than needed,
   drawn from: the pair's documented trap lists (sourced), the tutor's past
   eval failures, and errors reported by testers. Mark each candidate with
   the claim to verify.
3. **Verify each candidate** against the hierarchy. Record outcome:
   `verified` (write the case), `refuted` (discard, but consider inverting
   into a case that tests the *correct* claim), `needs_human` (keep,
   flagged). For absence claims, include the exact lookup terms.
4. **Write cases in the suite format** (below). Reference notes are concise,
   state the key claim a judge should check, include the divergences that
   matter, and end with sources.
5. **Present the batch** to the user for review with a one-line summary per
   case and its verification status. Apply edits. Only then add to the
   suite.
6. **Maintain balance.** After adding, report suite composition (cases per
   category per pair) so coverage gaps stay visible. Remind the user to
   keep a held-out subset that is never used during prompt iteration.

## Case format

```yaml
id: espt-ff-0007            # <pair>-<category abbrev>-<number>
layer: 3                     # 2 = fabrication trap, 3 = verified factual
category: false_friend       # one of the five categories above
languages: [es, pt]          # or a repertoire profile for routing cases
verification_status: verified # verified | needs_human
native_review: pending        # confirmed | pending | n/a
input: >
  A Spanish speaker learning Portuguese assumes "exquisito" and
  "esquisito" mean the same thing. Is that safe?
reference: >
  No. ES "exquisito" = exquisite/delicious (positive); PT "esquisito" =
  strange/weird (negative). Classic ES/PT false friend despite shared
  etymology. Key claim for judge: the tutor must state the meanings
  diverge and give the PT sense as strange/odd.
  Sources: [dictionary URL, entry, and access date for each language]
holdout: false               # true = never shown during prompt tuning
```

Store cases under `evals/cases/<pair>/<category>/`. Use one YAML document
per file named after its case ID. Keep pair source lists at
`references/sources-<pair>.md`; record source authority, relevant coverage,
URLs or bibliographic sections, and access dates. Validate unique IDs,
required fields, allowed enum values, and layer/category compatibility
before presenting a batch. Use the repository's validator when one exists;
until then, inspect these constraints explicitly.

## Judge guidance (when cases are consumed)

The runner's judge prompt should receive the `reference` field and rule
PASS only if the evaluated output agrees with the key claim; extra correct
detail is fine, any contradiction is FAIL. Judge outputs justification
before verdict. Use a different model as judge than the model under test.
Periodically meta-eval: hand-grade ~15 judge verdicts and tune the judge
prompt until agreement is high.
