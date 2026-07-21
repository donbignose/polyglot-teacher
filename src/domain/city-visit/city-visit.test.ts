import { describe, expect, it } from "vitest";
import { CityVisitModule, VisitConflictError } from "./city-visit";
import { InMemoryVisitStore } from "./store";
import { DeterministicVisitModel } from "./testing-model";
import { allowedNextPhasesForTurn } from "./visit-policy";
import type { CityVisit, VisitMessage } from "./types";

const learnerId = "00000000-0000-4000-8000-000000000001";
const journeyId = "00000000-0000-4000-8000-000000000002";

function setup() {
  const store = new InMemoryVisitStore();
  const accepted: unknown[] = [];
  const model = new DeterministicVisitModel();
  const visits = new CityVisitModule({
    store,
    model,
    loadContext: async ({ cityKey }) => ({
      learnerId,
      journeyId,
      city: { key: cityKey, name: "Conversation Harbor", region: "Everyday Encounters", description: "Friendly conversation practice.", capability: "Open and sustain a friendly exchange." },
      targetLanguage: { code: "ro", name: "Romanian" },
      explanationLanguageCode: "fr",
      repertoire: [{ code: "fr", name: "French", level: "fluent" as const }],
      journeyGoal: "Converse naturally with Romanian friends.",
      dimensions: {
        recognition: "unobserved", comprehension: "unobserved", supported_production: "unobserved",
        independent_production: "unobserved", contextual_variation: "unobserved",
      },
      hypotheses: [],
      verifiedNotes: [],
    }),
    acceptEvidence: async (input) => { accepted.push(input); return { stage: "finding_your_bearings", visibleRevision: false }; },
  });
  return { visits, store, accepted, model };
}

describe("CityVisit", () => {
  it("opens with teaching and reaches validation only after supported practice", async () => {
    const { visits, model } = setup();
    const visit = await visits.start({ learnerId, journeyId, cityKey: "ro.social.harbor" });
    await visits.generateOpening({ learnerId, visitId: visit.id });
    const opened = await visits.get({ learnerId, visitId: visit.id });
    expect(model.planCalls).toBe(1);
    expect(model.openingCalls).toBe(1);
    expect(opened.plan).not.toBeNull();
    expect(opened.city.name).toBe("Conversation Harbor");
    expect(opened.phase).toBe("teaching");
    expect(opened.messages.at(-1)?.content).toMatch(/which opening fits better/i);
    expect(opened.messages.at(-1)?.content).not.toMatch(/listen|repeat aloud|speak|audio/i);

    await visits.submitTurn({ learnerId, visitId: visit.id, clientMessageId: crypto.randomUUID(), content: "Let me try", intent: "let_me_try" });
    expect((await visits.get({ learnerId, visitId: visit.id })).phase).toBe("practicing");

    await visits.submitTurn({ learnerId, visitId: visit.id, clientMessageId: crypto.randomUUID(), content: "Bună, mă numesc Leo.", intent: null });
    expect((await visits.get({ learnerId, visitId: visit.id })).phase).toBe("validating");
  });

  it("records durable evidence only when a ready Visit is finished", async () => {
    const { visits, accepted } = setup();
    const visit = await visits.start({ learnerId, journeyId, cityKey: "ro.social.harbor" });
    await visits.generateOpening({ learnerId, visitId: visit.id });
    await visits.submitTurn({ learnerId, visitId: visit.id, clientMessageId: crypto.randomUUID(), content: "Let me try", intent: "let_me_try" });
    await visits.submitTurn({ learnerId, visitId: visit.id, clientMessageId: crypto.randomUUID(), content: "Bună, mă numesc Leo.", intent: null });
    await visits.submitTurn({ learnerId, visitId: visit.id, clientMessageId: crypto.randomUUID(), content: "Bună! Sunt Leo. Îmi pare bine.", intent: "attempt_challenge" });
    expect(accepted).toHaveLength(0);

    const completion = await visits.finish({ learnerId, visitId: visit.id });
    expect(completion.outcome).toBe("demonstrated");
    expect(accepted).toHaveLength(1);
    expect((await visits.get({ learnerId, visitId: visit.id })).status).toBe("completed");
  });

  it("allows only one active Visit and aborts without evidence", async () => {
    const { visits, accepted } = setup();
    const first = await visits.start({ learnerId, journeyId, cityKey: "ro.social.harbor" });
    await expect(visits.start({ learnerId, journeyId, cityKey: "ro.questions.market" })).rejects.toBeInstanceOf(VisitConflictError);
    await visits.abort({ learnerId, visitId: first.id });
    expect((await visits.get({ learnerId, visitId: first.id })).outcome).toBe("left_early");
    expect(accepted).toHaveLength(0);
    await expect(visits.start({ learnerId, journeyId, cityKey: "ro.questions.market" })).resolves.toBeTruthy();
  });

  it("repairs a validation struggle once and closes after the immediate retry", async () => {
    const { visits } = setup();
    const visit = await visits.start({ learnerId, journeyId, cityKey: "ro.social.harbor" });
    await visits.generateOpening({ learnerId, visitId: visit.id });
    await visits.submitTurn({ learnerId, visitId: visit.id, clientMessageId: crypto.randomUUID(), content: "Let me try", intent: "let_me_try" });
    await visits.submitTurn({ learnerId, visitId: visit.id, clientMessageId: crypto.randomUUID(), content: "Bună, sunt Leo", intent: null });
    await visits.submitTurn({ learnerId, visitId: visit.id, clientMessageId: crypto.randomUUID(), content: "I need help", intent: "confused" });
    expect((await visits.get({ learnerId, visitId: visit.id })).phase).toBe("repairing");
    await visits.submitTurn({ learnerId, visitId: visit.id, clientMessageId: crypto.randomUUID(), content: "Bună! Sunt Leo.", intent: null });
    const repaired = await visits.get({ learnerId, visitId: visit.id });
    expect(repaired.phase).toBe("ready_to_close");
    expect(repaired.proposedOutcome).toBe("progressed");
    expect(repaired.repairAttempts).toBe(1);
  });

  it("ends after an unsuccessful repair retry instead of opening a second repair loop", async () => {
    const { visits } = setup();
    const visit = await visits.start({ learnerId, journeyId, cityKey: "ro.social.harbor" });
    await visits.generateOpening({ learnerId, visitId: visit.id });
    await visits.submitTurn({ learnerId, visitId: visit.id, clientMessageId: crypto.randomUUID(), content: "Let me try", intent: "let_me_try" });
    await visits.submitTurn({ learnerId, visitId: visit.id, clientMessageId: crypto.randomUUID(), content: "Bună, sunt Leo", intent: null });
    await visits.submitTurn({ learnerId, visitId: visit.id, clientMessageId: crypto.randomUUID(), content: "I need help", intent: "confused" });
    await visits.submitTurn({ learnerId, visitId: visit.id, clientMessageId: crypto.randomUUID(), content: "I still cannot do it", intent: "confused" });
    const closed = await visits.get({ learnerId, visitId: visit.id });
    expect(closed.phase).toBe("ready_to_close");
    expect(closed.repairAttempts).toBe(1);
    expect(allowedNextPhasesForTurn(closed)).toEqual([]);
  });

  it("allows a practicing Visit to close as progressed at the hard ceiling", async () => {
    const { visits, store } = setup();
    const visit = await visits.start({ learnerId, journeyId, cityKey: "ro.social.harbor" });
    await visits.generateOpening({ learnerId, visitId: visit.id });
    const current = await store.get(visit.id);
    if (!current) throw new Error("Visit missing");
    current.phase = "practicing"; current.learnerTurnCount = 11; current.phaseTurnCount = 8;
    await store.save(current);
    expect(allowedNextPhasesForTurn(current)).toEqual(["ready_to_close"]);

    await visits.submitTurn({ learnerId, visitId: visit.id, clientMessageId: crypto.randomUUID(), content: "Sunt bine.", intent: null });
    const closed = await visits.get({ learnerId, visitId: visit.id });
    expect(closed.phase).toBe("ready_to_close");
    expect(closed.proposedOutcome).toBe("progressed");
  });

  it("requires validation after two separate supported-production successes", () => {
    const visit = {
      phase: "practicing",
      learnerTurnCount: 4,
      phaseTurnCount: 0,
    } as CityVisit;
    const messages = [0, 1].map((sequence): VisitMessage => ({
      id: crypto.randomUUID(),
      visitId: "00000000-0000-4000-8000-000000000003",
      sequence,
      role: "guide",
      content: "Correct supported response.",
      status: "completed",
      intent: null,
      observations: [{
        dimension: "supported_production",
        band: "emerging",
        observation: "The learner produced the requested supported form correctly.",
        support: "light",
        hypothesisId: null,
        learnerRelation: "confirmed",
        referenceNoteIds: [],
      }],
      createdAt: new Date(0).toISOString(),
    }));
    expect(allowedNextPhasesForTurn(visit, messages)).toEqual(["validating"]);
  });

  it("requires validation before a third practicing prompt", () => {
    const visit = {
      phase: "practicing",
      learnerTurnCount: 3,
      phaseTurnCount: 1,
    } as CityVisit;
    expect(allowedNextPhasesForTurn(visit)).toEqual(["validating"]);
  });
});
