# Verification and Provenance

Use this reference for every factual relationship that may become learner-facing, enter shared bridge knowledge, or serve as an evaluator reference. Model output, genealogy, typology, and surface resemblance propose claims; sources establish them.

## Verify the Claims a Bridge Actually Needs

Decompose a bridge explanation and verify each required claim independently:

| Claim | Preferred evidence owners |
|---|---|
| Current lexical meaning, sense, register | Authoritative monolingual dictionaries for both languages; contemporary corpora for distribution |
| Form and inflection | Authoritative dictionaries, reference grammars, official language resources, attested corpora |
| Morphosyntactic function and limits | Descriptive/reference grammars for both languages; contrastive or learner studies for transfer claims |
| Pronunciation or phonological system | Authoritative phonetic/phonological descriptions, pronunciation dictionaries, audio corpora; human review for contemporary realization |
| Orthography or transliteration | Official orthographic rules and standards |
| Pragmatics, discourse, frequency, acceptability | Empirical studies and appropriate corpora; competent-speaker review where judgment remains contextual |
| Cognacy, borrowing, or historical origin | Etymological dictionaries and historical linguistic sources, separate from current-meaning evidence |
| Documented learner transfer or interference | Studies of the relevant learner population and task; product Learner Evidence for the individual effect |
| Genealogy or coarse typology | Glottolog, WALS, Grambank, or other versioned datasets within their stated coverage |

For pair-specific verification, preserve an exact source list and lookup trail using the repository's `references/sources-<pair>.md` convention. When turning a relation into an eval case or fabrication trap, also invoke `contrastive-eval-authoring`.

## Maintain Claim-Level Provenance

Record for each claim:

- normalized claim text and claim type;
- target and anchor languages, elements, direction, scope, and context;
- source authority, title, edition/version, entry/page/feature, URL or stable identifier;
- retrieval date and quoted location or compact paraphrase;
- what the source supports and what it leaves unresolved;
- verifier and method;
- status: `proposed`, `sourced`, `verified`, `needs_human`, `refuted`, or `stale`;
- review status and reviewer's language competence when human judgment applies;
- supersedes/superseded-by links when a claim changes.

Store provenance with the Language Fact, not only in generated prose. A bridge packet references the fact and selects the subset of its claims needed for one teaching operation.

Keep confidence multidimensional:

- factual confidence in the named relationship;
- scope confidence in its boundary, variety, register, and direction;
- pedagogical confidence in the proposed operation;
- learner confidence from observed individual evidence;
- provenance quality from source authority, directness, agreement, and freshness.

A scalar rank may be derived for ordering, but it retains and exposes these dimensions and its policy version.

## Resolve Evidence Outcomes

- **Verified:** every required factual claim is supported at the right level of specificity and sources agree within the stated boundary.
- **Needs human:** documentary coverage is incomplete, acceptability is contextual, sources conflict, or contemporary usage requires competent-speaker judgment.
- **Refuted:** a required claim conflicts with authoritative evidence. Preserve the failed candidate for audit and possible hazard generation.
- **Unresolved:** search coverage is insufficient. Preserve the search trail and withhold fact status.
- **Stale:** a source, standard, corpus version, or contemporary-usage claim needs rechecking.

Absence claims require broader coverage than presence claims. Record every authoritative and broad lookup used to support “not attested,” and keep the result provisional when coverage is uncertain.

## Separate Validity from Usefulness

Verification establishes Language Facts. It does not establish that:

- the learner perceives the relationship;
- the relationship will transfer in the predicted direction;
- the learner has enough access to the anchor language;
- the explanation reduces effort in this task;
- an observed error came from a named repertoire language.

Represent those statements as Map Hypotheses and test them through Learner Evidence.

## Make Learner-Facing Eligibility Explicit

An eligible bridge packet identifies:

1. the verified fact claims used;
2. the natural-language limitation;
3. any remaining uncertainty;
4. the teaching operation and target-evidence boundary;
5. the review requirement for pronunciation, pragmatics, dialect, or contemporary acceptability;
6. the source and schema versions used to build it.

Generated candidates can enter research queues and offline evaluation. Learner-facing systems consume packets that satisfy the product's declared eligibility policy.
