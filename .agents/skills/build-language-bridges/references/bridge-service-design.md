# Bridge Module Design

Use this reference when implementing or reviewing Bridge generation, verification, retrieval, ranking, storage, asynchronous enrichment, or evaluation. Apply the deep-module vocabulary from `codebase-design`.

## Put the Seam Around the Lifecycle

Expose a small Bridge module interface and keep generation, validation, ranking, caching, and provenance behind it:

```ts
interface BridgeModule {
  prepare(input: BridgeRequest): Promise<PreparedBridgeSet>;
  recordEvidence(input: BridgeEvidence): Promise<BridgeUpdate>;
}
```

`prepare` may return selected packets, an explicit empty result, or research/review needs. `recordEvidence` updates learner-specific routes while preserving shared Language Facts.

Callers should supply:

- target capability, exact element/facet, and teaching operation;
- target language and complete accessible repertoire with proficiency, facet-specific access, literacy/modality constraints, and recent activation;
- relevant Map Hypotheses, prior bridge exposures, and Learner Evidence;
- constraints such as maximum bridges, latency class, answer-leakage policy, and required eligibility status.

Callers should not choose source hierarchy, construct search prompts, compare every repertoire language, calculate rank, or interpret verification metadata.

## Keep Domain Objects Distinct

| Object | Owner and lifetime |
|---|---|
| `RelationClaim` | Atomic factual assertion with provenance and status |
| `LanguageFact` | Verified, bounded relationship independent of a learner |
| `CandidateBridge` | Proposed application of claims to one target operation; may be unverified |
| `PreparedBridge` | Eligible, benefit-gated, ranked packet for a teaching context |
| `MapHypothesis` | Learner-specific prediction about help or interference |
| `RepertoireLink` | Learner-specific effect supported by evidence |
| `BridgeEvidence` | Append-only observation connecting bridge use, support, capability, and later performance |

Shared facts and learner effects have different cache keys, invalidation rules, and privacy requirements. Preserve them in separate records.

## Suggested Packet Shape

```ts
type PreparedBridge = {
  id: string;
  factIds: string[];
  target: { language: string; element: string; facet: string };
  anchor: { language: string; element: string };
  relation: { kind: string; direction: string; alignment: string; limitation: string };
  pedagogy: {
    operation: "predict" | "notice" | "decode" | "discriminate" | "produce" | "repair" | "mediate";
    benefit: string;
    learnerExplanation: string;
    evidencePrompt: string;
    answerBearing: boolean;
  };
  eligibility: { status: string; sourceVersion: string; reviewStatus: string };
  confidence: {
    factual: number;
    scope: number;
    pedagogical: number;
    learner: number;
    provenance: number;
  };
  decision: {
    rank: number;
    noBridgeDelta: number;
    policyVersion: string;
    reason: string;
    alternativesConsidered: string[];
  };
};
```

Treat this as a design target, not a mandate to preserve current field names. Keep source details behind `factIds` while making eligibility and limitations visible to the caller.

## Internal Seams

The implementation may use:

- a relation repository for verified facts and provenance;
- retrieval over target elements, facets, languages, and capability context;
- a candidate generator for uncovered areas;
- a linguistic validator and human-review queue;
- a deterministic eligibility policy;
- a contextual benefit evaluator and ranker;
- a learner-link updater;
- cached prepared packets and asynchronous enrichment.

Model providers, remote linguistic datasets, and human-review systems enter through injected ports with production and test adapters. Keep these internal seams private to the Bridge module; the external interface remains the test surface.

Generation, validation, ranking, and rendering keep distinct internal contracts and evals even when deployed in one process. Generator confidence supplies no authority to the validator. The ranker consumes validated claims and cannot rewrite them. The renderer may change explanation language or length while preserving scope and limits.

## Separate Offline and Live Paths

```text
Offline enrichment
candidate generation → source retrieval → claim validation → human review → fact store

Visit preparation
fact retrieval → learner/task benefit gate → ranking → prepared bridge packet

Live Tutor
consume prepared packet once → collect evidence
```

Unexpected learner comparisons create an asynchronous enrichment request. The live Tutor responds within its available knowledge and the new packet becomes eligible for a later turn or Visit according to policy.

## Cache and Version Deliberately

- Cache verified facts by normalized claim scope plus source/schema version.
- Cache prepared packets by fact version, target operation, learner-relevant state, and ranking-policy version.
- Invalidate learner rankings when repertoire, proficiency, evidence, or preferences change.
- Revalidate facts when their authoritative source, standard, or time-sensitive usage claim changes.
- Retain rejected and superseded candidates for audit without returning them as eligible facts.

## Rank Against No Bridge

Use an auditable expected-utility vector rather than a global language-distance score. Include task relevance, learner access, factual and scope confidence, expected operation benefit, learner evidence, hazard prevention, explanation load, interference risk, redundancy, and answer-bearing cost. Preserve the components and ranking-policy version.

Every candidate competes with direct teaching and `no_bridge`. Weights are product hypotheses learned from delayed and transfer outcomes, not universal acquisition constants.

Select the anchor per property and operation. A learner's globally strongest, first, most recent, or genealogically closest language may lose to another language that supplies a more exact and accessible relation for this facet. Keep explanation-language selection separate from bridge-anchor selection.

## Define Observable Outcomes

`prepare` distinguishes:

- `ready`: one or more eligible packets;
- `empty`: no candidate passed the benefit gate;
- `needs_research`: promising claims lack sufficient provenance;
- `needs_human`: documentary evidence cannot settle the required judgment;
- `degraded`: an internal dependency failed and cached verified facts were used.

Treat empty and research outcomes as ordinary results. Reserve errors for invalid requests, corrupted state, or unavailable required dependencies.

## Evaluate Through the Interface

- Deterministic checks: schema, claim boundaries, source IDs, eligibility state, language membership, maximum count, cache/version behavior.
- Factual evals: verified pair-specific reference cases and fabrication traps.
- Benefit evals: relevant bridge selected, useless but true bridge omitted, stronger repertoire route preferred, answer leakage rejected.
- Ranking evals: hazards outrank conveniences when meaning is at risk; an exact facet-level anchor can beat a globally stronger or closer language; empty beats a forced low-value bridge.
- Trajectory evals: bridge used once at the right moment, support recorded, later target retrieval assessed, rejected links retired.
- Human review: naturalness, pragmatic validity, pedagogical clarity, and contemporary usage.

Keep generation, validation, ranking, and rendering cases attributable even when end-to-end Visit trajectories also cover the full experience.
