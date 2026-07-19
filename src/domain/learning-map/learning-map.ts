import { randomUUID } from "node:crypto";
import type { TutorModelPort } from "@/domain/models/model-port";
import type { MapStore } from "./store";
import {
  evidenceProposalSchema,
  learnerOverlaySchema,
  onboardingSchema,
  worldTopologySchema,
  type Encounter,
  type EncounterResult,
  type LearningEvidence,
  type LearnerProfile,
  type MapUpdate,
  type MapView,
  type OnboardingInput,
  type TeachingContext,
} from "./types";

export class LearningMapError extends Error {}
export class MapNotFoundError extends LearningMapError {}
export class InvalidMapTransitionError extends LearningMapError {}

export interface LearningMap {
  initialize(input: OnboardingInput & { learnerId: string; journeyId?: string }): Promise<MapView>;
  getView(input: { learnerId: string; journeyId?: string }): Promise<MapView>;
  setExplanationLanguage(input: { learnerId: string; languageCode: string }): Promise<MapView>;
  prepareEncounter(input: { learnerId: string; journeyId?: string; cityKey: string }): Promise<{ encounter: Encounter; context: TeachingContext }>;
  respondToEncounter(input: { learnerId: string; encounterId: string; learnerResponse: string; evidenceId?: string }): Promise<EncounterResult>;
  recordEvidence(input: LearningEvidence): Promise<MapUpdate>;
}

export class LearningMapModule implements LearningMap {
  constructor(private readonly store: MapStore, private readonly model: TutorModelPort) {}

  async initialize(raw: OnboardingInput & { learnerId: string; journeyId?: string }): Promise<MapView> {
    const parsed = onboardingSchema.parse(raw);
    const input: OnboardingInput = {
      ...parsed,
      repertoire: [
        ...parsed.repertoire.filter((language) => language.code.toLowerCase() !== parsed.targetLanguage.code.toLowerCase()),
        parsed.targetLanguage,
      ],
    };
    const existing = await this.store.getProfile(raw.learnerId);
    const unchanged = existing?.explanationLanguageCode && JSON.stringify({
      learnerName: existing.learnerName,
      repertoire: existing.repertoire,
      targetLanguage: existing.targetLanguage,
      journeyGoal: existing.journeyGoal,
    }) === JSON.stringify(input);
    if (unchanged) return this.getView({ learnerId: raw.learnerId, journeyId: existing.journeyId });

    const continuingJourney = existing
      && existing.targetLanguage.code === input.targetLanguage.code
      && existing.journeyGoal === input.journeyGoal;
    const journeyId = raw.journeyId ?? (continuingJourney ? existing.journeyId : randomUUID());

    let world = await this.store.getWorld(input.targetLanguage.code);
    if (!world) {
      world = worldTopologySchema.parse(await this.model.generateWorld(input.targetLanguage, input.journeyGoal));
      this.validateTopology(world);
      await this.store.saveWorld(world);
    }

    const languageCodes = [...new Set([...input.repertoire.map((language) => language.code), input.targetLanguage.code])];
    const notes = await this.store.getReferenceNotes(languageCodes, "*");
    const overlay = learnerOverlaySchema.parse(await this.model.generateOverlay(input, world, notes));
    if (!input.repertoire.some((language) => language.code === overlay.explanationLanguageCode && language.level !== "new")) {
      throw new InvalidMapTransitionError("Generated explanation language must be one the learner already knows.");
    }
    if (continuingJourney) {
      const previous = await this.store.getOverlay(raw.learnerId, journeyId);
      if (previous) {
        overlay.placeStates = { ...overlay.placeStates, ...previous.placeStates };
        overlay.revision = previous.revision;
      }
    }
    this.validateOverlay(world, overlay);

    const profile: LearnerProfile = { ...input, learnerId: raw.learnerId, journeyId, explanationLanguageCode: overlay.explanationLanguageCode };
    await this.store.saveProfile(profile);
    await this.store.saveOverlay(raw.learnerId, journeyId, input.targetLanguage.code, overlay);
    return this.project(profile, world, overlay);
  }

  async getView(input: { learnerId: string; journeyId?: string }): Promise<MapView> {
    const state = await this.loadState(input.learnerId, input.journeyId);
    return this.project(state.profile, state.world, state.overlay);
  }

  async setExplanationLanguage(input: { learnerId: string; languageCode: string }): Promise<MapView> {
    const profile = await this.store.getProfile(input.learnerId);
    if (!profile) throw new MapNotFoundError("Complete onboarding before choosing an explanation language.");
    const language = profile.repertoire.find((candidate) => candidate.code === input.languageCode && candidate.level !== "new");
    if (!language) throw new InvalidMapTransitionError("Choose an explanation language you already know.");
    await this.store.saveExplanationLanguage(input.learnerId, language.code);
    const overlay = await this.store.getOverlay(input.learnerId, profile.journeyId);
    if (overlay) {
      overlay.explanationLanguageCode = language.code;
      await this.store.saveOverlay(input.learnerId, profile.journeyId, profile.targetLanguage.code, overlay);
    }
    return this.getView({ learnerId: input.learnerId, journeyId: profile.journeyId });
  }

  async prepareEncounter(input: { learnerId: string; journeyId?: string; cityKey: string }) {
    const state = await this.loadState(input.learnerId, input.journeyId);
    const city = state.world.cities.find((candidate) => candidate.key === input.cityKey);
    if (!city) throw new MapNotFoundError("That city does not exist in this Language World.");
    const placeState = state.overlay.placeStates[city.key];
    if (!placeState || placeState.discovery === "hidden") {
      throw new InvalidMapTransitionError("A hidden city cannot be entered yet.");
    }
    const languageCodes = [...new Set([...state.profile.repertoire.map((language) => language.code), state.profile.targetLanguage.code])];
    const context: TeachingContext = {
      learnerId: input.learnerId,
      journeyId: state.profile.journeyId,
      city,
      profile: state.profile,
      hypotheses: state.overlay.hypotheses.filter((hypothesis) => hypothesis.cityKey === city.key),
      verifiedNotes: await this.store.getReferenceNotes(languageCodes, city.key),
    };
    const encounter: Encounter = {
      id: randomUUID(),
      cityKey: city.key,
      prompt: await this.model.generateEncounter(context),
      status: "awaiting_response",
    };
    await this.store.saveEncounter(input.learnerId, state.profile.journeyId, encounter, context);
    return { encounter, context };
  }

  async respondToEncounter(input: { learnerId: string; encounterId: string; learnerResponse: string; evidenceId?: string }): Promise<EncounterResult> {
    if (!input.learnerResponse.trim()) throw new InvalidMapTransitionError("A response is required.");
    const encounter = await this.store.getEncounter(input.encounterId);
    if (!encounter) throw new MapNotFoundError("Encounter not found.");
    if (encounter.status === "complete") throw new InvalidMapTransitionError("This Encounter is already complete.");
    const state = await this.loadState(input.learnerId);
    const city = state.world.cities.find((candidate) => candidate.key === encounter.cityKey);
    if (!city) throw new MapNotFoundError("Encounter city not found.");
    const languageCodes = [...new Set([...state.profile.repertoire.map((language) => language.code), state.profile.targetLanguage.code])];
    const context: TeachingContext = {
      learnerId: input.learnerId,
      journeyId: state.profile.journeyId,
      city,
      profile: state.profile,
      hypotheses: state.overlay.hypotheses.filter((hypothesis) => hypothesis.cityKey === city.key),
      verifiedNotes: await this.store.getReferenceNotes(languageCodes, city.key),
    };
    const generated = await this.model.respondToEncounter(context, encounter.prompt, input.learnerResponse);
    const proposal = evidenceProposalSchema.parse(generated.evidence);
    const evidence: LearningEvidence = {
      ...proposal,
      id: input.evidenceId ?? randomUUID(),
      learnerId: input.learnerId,
      journeyId: state.profile.journeyId,
      encounterId: encounter.id,
      cityKey: city.key,
      learnerResponse: input.learnerResponse,
    };
    const mapUpdate = await this.recordEvidence(evidence);
    await this.store.completeEncounter(encounter.id, input.learnerResponse, generated.feedback);
    return { encounterId: encounter.id, feedback: generated.feedback, mapUpdate };
  }

  async recordEvidence(evidence: LearningEvidence): Promise<MapUpdate> {
    const state = await this.loadState(evidence.learnerId, evidence.journeyId);
    if (await this.store.hasEvidence(evidence.id)) {
      const current = state.overlay.placeStates[evidence.cityKey];
      return { evidenceId: evidence.id, cityKey: evidence.cityKey, ...current, visibleRevision: false, revision: state.overlay.revision };
    }
    const current = state.overlay.placeStates[evidence.cityKey];
    if (!current || current.discovery === "hidden") throw new InvalidMapTransitionError("Evidence cannot be recorded for this city.");

    const meaningful = evidence.outcome !== "unclear";
    const nextOverlay = structuredClone(state.overlay);
    nextOverlay.placeStates[evidence.cityKey] = {
      discovery: meaningful && current.discovery === "rumored" ? "discovered" : current.discovery,
      familiarity: meaningful && current.familiarity === "unobserved" ? "encountered" : current.familiarity,
    };
    let visibleRevision = false;
    if (evidence.hypothesisId && evidence.learnerRelation !== "unknown") {
      const hypothesis = nextOverlay.hypotheses.find((candidate) => candidate.id === evidence.hypothesisId && candidate.cityKey === evidence.cityKey);
      if (!hypothesis) throw new InvalidMapTransitionError("Evidence references an unknown map hypothesis.");
      hypothesis.confidence = evidence.learnerRelation === "confirmed" ? "supported" : "rejected";
      nextOverlay.revision += 1;
      visibleRevision = true;
    }

    await this.store.appendEvidence(evidence);
    await this.store.saveOverlay(evidence.learnerId, state.profile.journeyId, state.profile.targetLanguage.code, nextOverlay);
    const place = nextOverlay.placeStates[evidence.cityKey];
    return { evidenceId: evidence.id, cityKey: evidence.cityKey, ...place, visibleRevision, revision: nextOverlay.revision };
  }

  private async loadState(learnerId: string, journeyId?: string) {
    const profile = await this.store.getProfile(learnerId);
    if (!profile) throw new MapNotFoundError("Complete onboarding to create a Learning Map.");
    const activeJourney = journeyId ?? profile.journeyId;
    const [world, overlay] = await Promise.all([
      this.store.getWorld(profile.targetLanguage.code),
      this.store.getOverlay(learnerId, activeJourney),
    ]);
    if (!world || !overlay) throw new MapNotFoundError("Learning Map state is incomplete.");
    return { profile: { ...profile, journeyId: activeJourney }, world, overlay };
  }

  private project(profile: LearnerProfile, world: import("./types").WorldTopology, overlay: import("./types").LearnerOverlay): MapView {
    return {
      learnerId: profile.learnerId,
      journeyId: profile.journeyId,
      journeyGoal: profile.journeyGoal,
      targetLanguage: world.targetLanguage,
      explanationLanguageCode: profile.explanationLanguageCode,
      repertoire: profile.repertoire,
      route: overlay.route,
      revision: overlay.revision,
      connections: world.connections,
      cities: overlay.route.map((key) => {
        const city = world.cities.find((candidate) => candidate.key === key);
        if (!city) throw new InvalidMapTransitionError(`Route references missing city ${key}.`);
        return { ...city, ...overlay.placeStates[key], hypotheses: overlay.hypotheses.filter((hypothesis) => hypothesis.cityKey === key) };
      }),
    };
  }

  private validateTopology(world: import("./types").WorldTopology) {
    const keys = new Set(world.cities.map((city) => city.key));
    if (keys.size !== world.cities.length || world.connections.some((edge) => !keys.has(edge.from) || !keys.has(edge.to))) {
      throw new InvalidMapTransitionError("Generated world contains invalid city references.");
    }
  }

  private validateOverlay(world: import("./types").WorldTopology, overlay: import("./types").LearnerOverlay) {
    const keys = new Set(world.cities.map((city) => city.key));
    if (new Set(overlay.route).size !== world.cities.length || overlay.route.some((key) => !keys.has(key))) {
      throw new InvalidMapTransitionError("Generated route must contain each city exactly once.");
    }
    if (world.cities.some((city) => !overlay.placeStates[city.key])) {
      throw new InvalidMapTransitionError("Generated overlay is missing a city state.");
    }
    if (overlay.hypotheses.some((hypothesis) => !keys.has(hypothesis.cityKey) || hypothesis.referenceNoteIds.length > 0)) {
      throw new InvalidMapTransitionError("Generated hypotheses cannot invent reference-note identifiers.");
    }
  }
}
