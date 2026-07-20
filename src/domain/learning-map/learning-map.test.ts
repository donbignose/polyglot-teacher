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
    expect(first.cities.every((city) => city.discovery === "rumored" && city.stage === "finding_your_bearings")).toBe(true);
    expect(second).toEqual(first);
    expect(store.worlds.size).toBe(1);
  });

  it("lets the learner override the recommended explanation language", async () => {
    const { map } = setup();
    await map.initialize({ ...profile, learnerId, journeyId });
    const updated = await map.setExplanationLanguage({ learnerId, languageCode: "de" });
    expect(updated.explanationLanguageCode).toBe("de");
  });

  it("turns accepted Visit evidence into discovery and dimensional familiarity", async () => {
    const { map, store } = setup();
    const view = await map.initialize({ ...profile, learnerId, journeyId });
    await map.recordVisitEvidence({
      learnerId, journeyId, visitId: "00000000-0000-4000-8000-000000000003", cityKey: view.cities[0].key,
      evidence: [{ dimension: "supported_production", band: "encountered", observation: "The learner adapted a greeting model.", support: "light", hypothesisId: null, learnerRelation: "unknown", referenceNoteIds: [] }],
    });

    expect(store.evidence.size).toBe(1);
    const updated = await map.getView({ learnerId, journeyId });
    expect(updated.cities[0]).toMatchObject({ discovery: "discovered", dimensions: { supported_production: "encountered" } });
  });

  it("regenerates route hypotheses after a repertoire edit without erasing City familiarity", async () => {
    const { map } = setup();
    const initial = await map.initialize({ ...profile, learnerId, journeyId });
    await map.recordEvidence({
      id: "00000000-0000-4000-8000-000000000008", learnerId, journeyId,
      visitId: "00000000-0000-4000-8000-000000000009", cityKey: initial.cities[0].key,
      dimension: "supported_production", band: "encountered", observation: "A meaningful first attempt.", support: "light",
      hypothesisId: null, learnerRelation: "unknown", referenceNoteIds: [],
    });
    const edited = await map.initialize({
      ...profile,
      learnerId,
      journeyId,
      repertoire: profile.repertoire.map((language) => language.code === "it" ? { ...language, level: "fluent" as const } : language),
    });
    expect(edited.cities[0]).toMatchObject({ discovery: "discovered", dimensions: { supported_production: "encountered" } });
  });

  it("makes duplicate evidence idempotent", async () => {
    const { map, store } = setup();
    const view = await map.initialize({ ...profile, learnerId, journeyId });
    const evidence = {
      id: "00000000-0000-4000-8000-000000000004",
      learnerId, journeyId, visitId: "00000000-0000-4000-8000-000000000005",
      cityKey: view.cities[0].key, dimension: "supported_production" as const, band: "encountered" as const,
      observation: "A first partial attempt.", support: "light" as const, hypothesisId: null, learnerRelation: "unknown" as const, referenceNoteIds: [],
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
      visitId: "00000000-0000-4000-8000-000000000007", cityKey: view.cities[0].key,
      dimension: "independent_production", band: "emerging", support: "none",
      observation: "Learner attributed familiarity to French.", hypothesisId: "missing", learnerRelation: "confirmed", referenceNoteIds: [],
    })).rejects.toBeInstanceOf(InvalidMapTransitionError);
  });
});
