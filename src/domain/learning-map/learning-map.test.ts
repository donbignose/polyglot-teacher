import { describe, expect, it } from "vitest";
import { DeterministicTutorModel } from "@/domain/models/fake-model";
import { InMemoryMapStore } from "./store";
import { InvalidMapTransitionError, LearningMapModule } from "./learning-map";
import type { OnboardingInput } from "./types";

const learnerId = "00000000-0000-4000-8000-000000000001";
const journeyId = "00000000-0000-4000-8000-000000000002";
const profile: OnboardingInput = {
  learnerName: "Leo",
  repertoire: [
    { code: "en", name: "English", level: "fluent" },
    { code: "de", name: "German", level: "fluent" },
    { code: "fr", name: "French", level: "fluent" },
    { code: "lb", name: "Luxembourgish", level: "fluent" },
    { code: "pt", name: "Portuguese", level: "conversational" },
    { code: "it", name: "Italian", level: "conversational" },
  ],
  targetLanguage: { code: "ro", name: "Romanian", level: "new" },
  journeyGoal: "Converse naturally with Romanian friends and my girlfriend.",
};

function setup() {
  const store = new InMemoryMapStore();
  return { store, map: new LearningMapModule(store, new DeterministicTutorModel()) };
}

describe("LearningMap interface", () => {
  it("initializes a six-city rumored route and is idempotent", async () => {
    const { map, store } = setup();
    const first = await map.initialize({ ...profile, learnerId, journeyId });
    const second = await map.initialize({ ...profile, learnerId, journeyId });

    expect(first.cities).toHaveLength(6);
    expect(first.explanationLanguageCode).toBe("fr");
    expect(first.cities.every((city) => city.discovery === "rumored" && city.familiarity === "unobserved")).toBe(true);
    expect(second).toEqual(first);
    expect(store.worlds.size).toBe(1);
  });

  it("lets the learner override the recommended explanation language", async () => {
    const { map } = setup();
    await map.initialize({ ...profile, learnerId, journeyId });
    const updated = await map.setExplanationLanguage({ learnerId, languageCode: "de" });
    expect(updated.explanationLanguageCode).toBe("de");
  });

  it("turns a meaningful first Encounter into discovery and familiarity evidence", async () => {
    const { map, store } = setup();
    const view = await map.initialize({ ...profile, learnerId, journeyId });
    const { encounter } = await map.prepareEncounter({ learnerId, journeyId, cityKey: view.cities[0].key });
    const result = await map.respondToEncounter({
      learnerId,
      encounterId: encounter.id,
      learnerResponse: "I would like a model, but I can try a greeting.",
      evidenceId: "00000000-0000-4000-8000-000000000003",
    });

    expect(result.mapUpdate).toMatchObject({ discovery: "discovered", familiarity: "encountered", visibleRevision: false });
    expect(store.evidence.size).toBe(1);
    const updated = await map.getView({ learnerId, journeyId });
    expect(updated.cities[0]).toMatchObject({ discovery: "discovered", familiarity: "encountered" });
  });

  it("regenerates route hypotheses after a repertoire edit without erasing City familiarity", async () => {
    const { map } = setup();
    const initial = await map.initialize({ ...profile, learnerId, journeyId });
    await map.recordEvidence({
      id: "00000000-0000-4000-8000-000000000008", learnerId, journeyId,
      encounterId: "00000000-0000-4000-8000-000000000009", cityKey: initial.cities[0].key,
      learnerResponse: "attempt", outcome: "partial", observation: "A meaningful first attempt.",
      hypothesisId: null, learnerRelation: "unknown",
    });
    const edited = await map.initialize({
      ...profile,
      learnerId,
      journeyId,
      repertoire: profile.repertoire.map((language) => language.code === "it" ? { ...language, level: "fluent" as const } : language),
    });
    expect(edited.cities[0]).toMatchObject({ discovery: "discovered", familiarity: "encountered" });
  });

  it("makes duplicate evidence idempotent", async () => {
    const { map, store } = setup();
    const view = await map.initialize({ ...profile, learnerId, journeyId });
    const evidence = {
      id: "00000000-0000-4000-8000-000000000004",
      learnerId, journeyId, encounterId: "00000000-0000-4000-8000-000000000005",
      cityKey: view.cities[0].key, learnerResponse: "attempt", outcome: "partial" as const,
      observation: "A first partial attempt.", hypothesisId: null, learnerRelation: "unknown" as const,
    };
    await map.recordEvidence(evidence);
    await map.recordEvidence(evidence);
    expect(store.evidence.size).toBe(1);
  });

  it("rejects evidence that claims an unknown repertoire hypothesis", async () => {
    const { map } = setup();
    const view = await map.initialize({ ...profile, learnerId, journeyId });
    await expect(map.recordEvidence({
      id: "00000000-0000-4000-8000-000000000006", learnerId, journeyId,
      encounterId: "00000000-0000-4000-8000-000000000007", cityKey: view.cities[0].key,
      learnerResponse: "French made that familiar", outcome: "correct_independent",
      observation: "Learner attributed familiarity to French.", hypothesisId: "missing", learnerRelation: "confirmed",
    })).rejects.toBeInstanceOf(InvalidMapTransitionError);
  });
});
