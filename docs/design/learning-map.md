# Individual Learning Map Design

## Purpose

Implement one interconnected Language World per target language while giving every learner a personal map experience. Shared geography captures stable relationships within the language; learner overlays capture terrain, familiarity, evidence, journeys, discovery, and navigation.

The map is structured state. Markdown routing briefs, prompt context, and future visual maps are projections of that state rather than authoritative copies of it.

## Model

```text
Shared Language World
  Regions, Cities, and semantic connections
                 +
Learner Overlay
  terrain, familiarity, evidence, discovery, and personal routes
                 +
Journey Overlay
  purposes, quests, and suggested routes
```

### Shared Language World

Create a Language World reactively when a language first becomes active, then reuse and extend it for later learners. Do not attempt to enumerate an entire language in advance.

Store stable place identifiers independently from display names. For example:

```text
it.past-narration.event-sequencing
```

The shared world owns:

- Region and City identity, names, and descriptions.
- City capability outcomes and relevant facets.
- Region membership.
- Semantic connections such as `supports`, `contrasts_with`, and `commonly_combined_with`.
- Links to verified target-language reference notes.

Use a graph rather than a strict tree. A City has a primary Region but may connect to Cities in other Regions.

Do not store fixed lessons, global difficulty, learner progress, or unsupported generated linguistic claims in the shared world.

### Learner Overlay

The overlay owns the learner's changing relationship with the shared world:

- Familiarity by capability, such as recognition, comprehension, supported production, and independent production.
- Repertoire Links scoped to a City and facet.
- Interference Hazards and Repair Encounters.
- Discovery and travel history.
- Journey relevance.
- Learner-specific shortcuts, preferred routes, and hazardous roads.
- Map Hypotheses and the Learner Evidence supporting or challenging them.

Terrain is not a single City enum. Several repertoire languages may provide different leverage or interference in the same City.

Track recognition, comprehension, supported production, independent production, and contextual variation separately. Each uses `unobserved`, `encountered`, `emerging`, and `reliable`; the UI projects these as qualitative City stages rather than numerical mastery.

### Journey Overlay

Journeys and Quests reference places in the shared world; they do not own copies of those places. Multiple Journeys can improve familiarity with the same City.

A Quest Route selects and orders relevant places for a purpose. It is learner-specific, revisable, and optional. A learner may attempt the Quest Challenge without completing the suggested route.

## Personalized Navigation

Keep the semantic World Topology shared. Personalize navigation rather than regenerating a different ontology for every learner.

Shared connections answer: "Which language capabilities are related?"

Learner connections answer: "Which roads are useful or hazardous for this learner?"

Learner-specific connection effects include:

- `preferred_route`
- `shortcut`
- `hazard`

Each learner connection records whether it is `hypothesized`, `supported`, or `confirmed`, together with its evidence. A Repertoire Shortcut may reveal a City earlier, allow entry from a different direction, or justify a more advanced first Encounter. It never silently marks that City as learned.

An unexpected personal relationship may remain in the learner overlay. Promote it into the shared world only after determining that it is a verified, generally applicable language relationship.

## Fog of War and Travel

Use discovery states that do not imply mastery:

| State | Meaning |
|---|---|
| `hidden` | Not currently relevant enough to show |
| `rumored` | Visible through a Journey, connection, or Repertoire Shortcut |
| `discovered` | The learner has had a meaningful first Encounter there |
| `visited` | The learner has accumulated experience there |
| `well_navigated` | The learner has repeatedly used its capabilities successfully |

Apply these rules:

1. A learner cannot silently pass through an undiscovered City; first passage includes a meaningful Encounter.
2. Once discovered, a learner may travel through a City without stopping.
3. Fast travel may cross the connected network of discovered Cities without requiring repeated clicks or Encounters.
4. Geography controls discovery, not permission. Quest Challenges remain attemptable at any time.
5. Choosing a new Journey may reveal a distant trailhead without requiring a grind across the entire map.
6. A successful early Quest Challenge may reveal Cities and recalibrate the map; an unsuccessful attempt may expose a useful preparation route.

## Evidence and Revisions

Retain observations in an append-only evidence ledger instead of storing only the latest conclusion. Evidence records its source, affected place and capability, observed outcome, support used, candidate repertoire connection, and whether the learner confirmed that connection.

Distinguish:

- verified Language Facts,
- provisional Map Hypotheses,
- Learner Evidence.

The tutor model may propose structured observations but must not rewrite the map. The map module validates observations, stores evidence, updates its derived projection conservatively, and decides whether accumulated evidence warrants a visible Map Revision.

## City Visits and Encounter Generation

A City is a teaching coordinate, not a lesson. A bounded City Visit uses several compact Encounters and is generated from four inputs:

| Input | Question answered |
|---|---|
| City definition | What capability is being explored? |
| Learner overlay | What helps, interferes, or remains unfamiliar? |
| Journey and Quest | Why does it matter now? |
| Evidence and references | What is known, and with what confidence? |

The resulting teaching context first goes to a Lesson Architect. The Architect creates one compact Visit Plan: the objective, micro-pattern, Candidate Bridges, teaching progression, validation scenario, and repair ladder. The application persists that plan before learner-facing generation so retries can reuse it and future linguistic verification can enrich it outside the conversational critical path.

A separate low-latency Tutor streams the opening from the Visit Plan and conducts subsequent Encounters. It may adapt support and propose Visit transitions, but it does not replace the plan's objective or rediscover the lesson from scratch on every turn. The application owns the objective, phase, turn budget, evidence acceptance, and map state.

## Map Module

Place the behavior behind a deep map module. Chat, onboarding, routing briefs, quests, evals, and future visualizations should not manipulate persistence records directly.

Conceptual interface:

```ts
interface LearningMap {
  getView(input: MapViewRequest): Promise<MapView>;
  prepareEncounter(input: EncounterRequest): Promise<TeachingContext>;
  recordEvidence(input: LearningEvidence): Promise<MapUpdate>;
}
```

The module owns world structure, learner overlays, evidence accumulation, familiarity derivation, navigation, prompt-ready context, and visible revision rules. Its interface is also the primary test surface.

## Persistence Shape

Begin with three essential distinctions: stable places, learner-specific projections, and append-only evidence. A likely relational shape is:

```text
language_worlds
map_places
map_connections

learner_maps
learner_place_state
learner_connections
repertoire_links
interference_hazards
learner_evidence
map_revisions

journeys
quests
quest_places
quest_attempts
```

Do not implement every table preemptively. Introduce them as the first vertical product slice requires them, while preserving the module interface and the separation between shared world, learner overlay, and evidence.

## Invariants

- A Language World has shared semantic topology.
- A learner overlay never rewrites shared topology.
- Personal navigation may add shortcuts, preferences, and hazards.
- Discovery never means mastery.
- Familiarity gained through one Journey remains available to all Journeys in the same Language World.
- A Quest Challenge is never locked behind completion of its suggested route.
- The LLM proposes observations; the map module validates and records state.
- Learner-facing prose and visuals are projections, not sources of truth.
