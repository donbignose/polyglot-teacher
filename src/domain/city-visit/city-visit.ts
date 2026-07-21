import { randomUUID } from "node:crypto";
import type { VisitModelPort } from "./model-port";
import type { VisitStore } from "./store";
import { completionSchema, renderTutorTurn, tutorTurnSchema, visitOpeningTurnSchema, visitPlanSchema, type CityVisit, type CompletionCard, type ProvisionalObservation, type VisitContext, type VisitIntent, type VisitMessage, type VisitPhase, type VisitView } from "./types";
import { allowedNextPhasesForTurn } from "./visit-policy";

export class CityVisitError extends Error {}
export class VisitNotFoundError extends CityVisitError {}
export class VisitConflictError extends CityVisitError {}
export class InvalidVisitTransitionError extends CityVisitError {}
export class GenerationInProgressError extends CityVisitError {}

type Dependencies = {
  store: VisitStore;
  model: VisitModelPort;
  loadContext(input: { learnerId: string; journeyId: string; cityKey: string }): Promise<VisitContext>;
  acceptEvidence(input: { learnerId: string; journeyId: string; visitId: string; cityKey: string; evidence: ProvisionalObservation[] }): Promise<{ stage: CompletionCard["stage"]; visibleRevision: boolean }>;
};

const allowed: Record<VisitPhase, VisitPhase[]> = {
  orienting: ["teaching", "practicing"],
  teaching: ["teaching", "practicing"],
  practicing: ["teaching", "practicing", "validating", "ready_to_close"],
  validating: ["repairing", "ready_to_close"],
  repairing: ["validating", "ready_to_close"],
  ready_to_close: ["ready_to_close"],
};

export class CityVisitModule {
  constructor(private readonly dependencies: Dependencies) {}

  async start(input: { learnerId: string; journeyId: string; cityKey: string }): Promise<CityVisit> {
    const active = await this.dependencies.store.getActive(input.learnerId);
    if (active) {
      if (active.cityKey === input.cityKey) return active;
      throw new VisitConflictError("Finish or abort the active City Visit before entering another City.");
    }
    const context = await this.dependencies.loadContext(input);
    const now = new Date().toISOString();
    const visit: CityVisit = {
      id: randomUUID(), ...input, status: "active", phase: "orienting", outcome: null, plan: null,
      startingEvidence: context.dimensions, learnerTurnCount: 0, generationId: null, proposedOutcome: null, suggestedIntents: [], repairAttempts: 0, phaseTurnCount: 0,
      detourStack: [], completion: null, createdAt: now, updatedAt: now,
    };
    try { await this.dependencies.store.create(visit); } catch (error) {
      if (error instanceof Error && error.message === "ACTIVE_VISIT_EXISTS") throw new VisitConflictError("Another City Visit is already active.");
      throw error;
    }
    return visit;
  }

  async get(input: { learnerId: string; visitId: string }): Promise<VisitView> {
    const visit = await this.requireVisit(input);
    const [context, messages] = await Promise.all([
      this.contextFor(visit),
      this.dependencies.store.getMessages(visit.id),
    ]);
    return { ...visit, city: context.city, messages };
  }

  async generateOpening(input: { learnerId: string; visitId: string; onDelta?: (delta: string) => void | Promise<void>; signal?: AbortSignal }) {
    const visit = await this.requireActive(input);
    if (visit.phase !== "orienting") return this.get(input);
    const context = await this.contextFor(visit);
    const generationId = await this.acquire(visit);
    let plannedVisit = visit;
    let message: VisitMessage | null = null;
    try {
      if (!plannedVisit.plan) {
        const plan = visitPlanSchema.parse(await this.dependencies.model.planVisit(context, input.signal));
        plannedVisit = { ...plannedVisit, plan, generationId, updatedAt: new Date().toISOString() };
        await this.dependencies.store.save(plannedVisit);
      }
      const plan = plannedVisit.plan;
      if (!plan) throw new InvalidVisitTransitionError("The Lesson Architect did not produce a Visit plan.");
      const guideMessage = this.message(visit.id, (await this.dependencies.store.getMessages(visit.id)).length, "guide", "", null, "pending");
      message = guideMessage;
      await this.dependencies.store.appendMessage(guideMessage);
      const generated = visitOpeningTurnSchema.parse(await this.dependencies.model.generateOpening({ context, plan }, async (delta) => {
        guideMessage.content += delta; await input.onDelta?.(delta);
      }, input.signal));
      this.assertTransition(plannedVisit.phase, generated.nextPhase);
      guideMessage.content = renderTutorTurn(generated); guideMessage.status = "completed"; guideMessage.observations = generated.observations;
      await this.dependencies.store.updateMessage(guideMessage);
      if ((await this.dependencies.store.get(visit.id))?.status !== "active") throw new InvalidVisitTransitionError("This City Visit ended while the Guide was responding.");
      const updated = { ...plannedVisit, generationId, phase: generated.nextPhase, suggestedIntents: generated.intents, updatedAt: new Date().toISOString() };
      await this.dependencies.store.save(updated);
      return this.get(input);
    } catch (error) {
      if (message) {
        message.status = input.signal?.aborted ? "interrupted" : "failed";
        await this.dependencies.store.updateMessage(message);
      }
      throw error;
    } finally { await this.dependencies.store.releaseGeneration(visit.id, generationId); }
  }

  async submitTurn(input: { learnerId: string; visitId: string; clientMessageId: string; content: string; intent: VisitIntent | null; onDelta?: (delta: string) => void | Promise<void>; signal?: AbortSignal }) {
    const visit = await this.requireActive(input);
    if (visit.phase === "orienting" || visit.phase === "ready_to_close") throw new InvalidVisitTransitionError("The Visit is not accepting learner turns now.");
    if (!input.content.trim() || input.content.length > 2000) throw new InvalidVisitTransitionError("A learner message between 1 and 2000 characters is required.");
    if (visit.learnerTurnCount >= 12) throw new InvalidVisitTransitionError("This Visit has reached its learner-turn limit.");
    const allMessages = await this.dependencies.store.getMessages(visit.id);
    const existing = allMessages.find((message) => message.id === input.clientMessageId && message.role === "learner");
    const failedGuide = existing ? allMessages.find((message) => message.sequence === existing.sequence + 1 && (message.status === "failed" || message.status === "interrupted")) : null;
    if (existing && !failedGuide) return this.get(input);
    const generationId = await this.acquire(visit);
    const before = existing ? allMessages.filter((message) => message.sequence < existing.sequence) : allMessages;
    const learnerMessage = existing ?? this.message(visit.id, before.length, "learner", input.content.trim(), input.intent, "completed", input.clientMessageId);
    if (!existing) await this.dependencies.store.appendMessage(learnerMessage);
    const guideMessage = failedGuide ?? this.message(visit.id, learnerMessage.sequence + 1, "guide", "", null, "pending");
    guideMessage.content = ""; guideMessage.status = "pending"; guideMessage.observations = [];
    if (failedGuide) await this.dependencies.store.updateMessage(guideMessage); else await this.dependencies.store.appendMessage(guideMessage);
    try {
      const context = await this.contextFor(visit);
      const generated = tutorTurnSchema.parse(await this.dependencies.model.generateTurn({ context, visit, messages: [...before, learnerMessage], learnerMessage }, async (delta) => {
        guideMessage.content += delta; await input.onDelta?.(delta);
      }, input.signal));
      const nextPhase = generated.nextPhase;
      if (!allowedNextPhasesForTurn(visit, [...before, learnerMessage]).includes(nextPhase)) throw new InvalidVisitTransitionError(`The Guide cannot move from ${visit.phase} to ${nextPhase} at this point in the Visit.`);
      this.assertTransition(visit.phase, nextPhase);
      if (nextPhase === "repairing" && visit.repairAttempts >= 1) throw new InvalidVisitTransitionError("A City validation allows only one repair and retry.");
      guideMessage.content = renderTutorTurn(generated); guideMessage.status = "completed"; guideMessage.observations = generated.observations;
      await this.dependencies.store.updateMessage(guideMessage);
      if ((await this.dependencies.store.get(visit.id))?.status !== "active") throw new InvalidVisitTransitionError("This City Visit ended while the Guide was responding.");
      await this.dependencies.store.save({
        ...visit, generationId, phase: nextPhase, learnerTurnCount: visit.learnerTurnCount + 1,
        phaseTurnCount: nextPhase === visit.phase ? (visit.phaseTurnCount ?? 0) + 1 : 0,
        suggestedIntents: generated.intents, repairAttempts: visit.repairAttempts + (nextPhase === "repairing" ? 1 : 0),
        proposedOutcome: nextPhase === "ready_to_close" ? generated.validationOutcome ?? "progressed" : null,
        updatedAt: new Date().toISOString(),
      });
      return this.get(input);
    } catch (error) {
      guideMessage.status = input.signal?.aborted ? "interrupted" : "failed";
      await this.dependencies.store.updateMessage(guideMessage); throw error;
    } finally { await this.dependencies.store.releaseGeneration(visit.id, generationId); }
  }

  async finish(input: { learnerId: string; visitId: string }): Promise<CompletionCard> {
    const visit = await this.requireVisit(input);
    if (visit.status === "completed" && visit.completion) {
      const context = await this.contextFor(visit);
      return { ...visit.completion, stage: this.stage(context.dimensions), visibleRevision: false };
    }
    if (visit.status !== "active") throw new InvalidVisitTransitionError("This City Visit has ended.");
    if (visit.phase !== "ready_to_close" || !visit.plan) throw new InvalidVisitTransitionError("Complete the Visit validation before finishing.");
    if (visit.completion) return { ...visit.completion, stage: "finding_your_bearings", visibleRevision: false };
    const context = await this.contextFor(visit);
    const messages = await this.dependencies.store.getMessages(visit.id);
    const completion = completionSchema.parse(await this.dependencies.model.consolidate({ context, visit, messages }));
    const map = await this.dependencies.acceptEvidence({ learnerId: visit.learnerId, journeyId: visit.journeyId, visitId: visit.id, cityKey: visit.cityKey, evidence: completion.evidence });
    await this.dependencies.store.save({ ...visit, status: "completed", outcome: completion.outcome, completion, updatedAt: new Date().toISOString() });
    return { ...completion, ...map };
  }

  async abort(input: { learnerId: string; visitId: string }) {
    const visit = await this.requireActive(input);
    await this.dependencies.store.save({ ...visit, status: "aborted", outcome: "left_early", generationId: null, updatedAt: new Date().toISOString() });
  }

  async recoverStaleGeneration(input: { learnerId: string; visitId: string }) {
    const visit = await this.requireVisit(input);
    if (!visit.generationId) return this.get(input);
    const messages = await this.dependencies.store.getMessages(visit.id);
    const pending = messages.findLast((message) => message.status === "pending");
    if (pending) { pending.status = "failed"; await this.dependencies.store.updateMessage(pending); }
    await this.dependencies.store.releaseGeneration(visit.id, visit.generationId);
    return this.get(input);
  }

  private async contextFor(visit: CityVisit) { return this.dependencies.loadContext({ learnerId: visit.learnerId, journeyId: visit.journeyId, cityKey: visit.cityKey }); }
  private async requireVisit(input: { learnerId: string; visitId: string }) {
    const visit = await this.dependencies.store.get(input.visitId);
    if (!visit || visit.learnerId !== input.learnerId) throw new VisitNotFoundError("City Visit not found.");
    return visit;
  }
  private async requireActive(input: { learnerId: string; visitId: string }) {
    const visit = await this.requireVisit(input);
    if (visit.status !== "active") throw new InvalidVisitTransitionError("This City Visit has ended.");
    return visit;
  }
  private async acquire(visit: CityVisit) {
    const generationId = randomUUID();
    if (!await this.dependencies.store.acquireGeneration(visit.id, generationId)) throw new GenerationInProgressError("The Guide is already responding.");
    return generationId;
  }
  private assertTransition(from: VisitPhase, to: VisitPhase) {
    if (!allowed[from].includes(to)) throw new InvalidVisitTransitionError(`Invalid Visit transition from ${from} to ${to}.`);
  }
  private stage(dimensions: VisitContext["dimensions"]): CompletionCard["stage"] {
    if (dimensions.independent_production === "reliable" && dimensions.contextual_variation === "reliable") return "moving_freely";
    if ([dimensions.comprehension, dimensions.supported_production, dimensions.independent_production].some((band) => band === "emerging" || band === "reliable")) return "getting_around";
    return "finding_your_bearings";
  }
  private message(visitId: string, sequence: number, role: "learner" | "guide", content: string, intent: VisitIntent | null, status: VisitMessage["status"], id: string = randomUUID()): VisitMessage {
    return { id, visitId, sequence, role, content, status, intent, observations: [], createdAt: new Date().toISOString() };
  }
}
