import { createHash, randomUUID } from "node:crypto";
import type { TutorModelPort } from "@/domain/models/model-port";
import type { ProvisionalObservation, VisitContext } from "@/domain/city-visit/types";
import type { MapStore } from "./store";
import {
  learnerOverlaySchema,
  onboardingSchema,
  worldTopologySchema,
  type LearningEvidence,
  type LearnerProfile,
  type MapUpdate,
  type MapView,
  type OnboardingInput,
} from "./types";

export class LearningMapError extends Error {}
export class MapNotFoundError extends LearningMapError {}
export class InvalidMapTransitionError extends LearningMapError {}

export interface LearningMap {
  initialize(input: OnboardingInput & { learnerId: string; journeyId?: string }): Promise<MapView>;
  getView(input: { learnerId: string; journeyId?: string }): Promise<MapView>;
  setExplanationLanguage(input: { learnerId: string; languageCode: string }): Promise<MapView>;
  prepareVisitContext(input: { learnerId: string; journeyId?: string; cityKey: string }): Promise<VisitContext>;
  recordVisitEvidence(input: { learnerId: string; journeyId: string; visitId: string; cityKey: string; evidence: ProvisionalObservation[] }): Promise<{ stage: "finding_your_bearings" | "getting_around" | "moving_freely"; visibleRevision: boolean }>;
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

  async prepareVisitContext(input: { learnerId: string; journeyId?: string; cityKey: string }): Promise<VisitContext> {
    const state = await this.loadState(input.learnerId, input.journeyId);
    const city = state.world.cities.find((candidate) => candidate.key === input.cityKey);
    if (!city) throw new MapNotFoundError("That city does not exist in this Language World.");
    const placeState = state.overlay.placeStates[city.key];
    if (!placeState || placeState.discovery === "hidden") {
      throw new InvalidMapTransitionError("A hidden city cannot be entered yet.");
    }
    const languageCodes = [...new Set([...state.profile.repertoire.map((language) => language.code), state.profile.targetLanguage.code])];
    return {
      learnerId: input.learnerId,
      journeyId: state.profile.journeyId,
      city,
      targetLanguage: state.profile.targetLanguage,
      explanationLanguageCode: state.profile.explanationLanguageCode,
      repertoire: state.profile.repertoire,
      journeyGoal: state.profile.journeyGoal,
      dimensions: placeState.dimensions,
      hypotheses: state.overlay.hypotheses.filter((hypothesis) => hypothesis.cityKey === city.key),
      verifiedNotes: await this.store.getReferenceNotes(languageCodes, city.key),
    };
  }

  async recordVisitEvidence(input: { learnerId: string; journeyId: string; visitId: string; cityKey: string; evidence: ProvisionalObservation[] }) {
    let visibleRevision = false;
    for (const [index, proposal] of input.evidence.entries()) {
      const update = await this.recordEvidence({ ...proposal, id: this.evidenceId(input.visitId, index), learnerId: input.learnerId, journeyId: input.journeyId, visitId: input.visitId, cityKey: input.cityKey });
      visibleRevision ||= update.visibleRevision;
    }
    const state = await this.loadState(input.learnerId, input.journeyId);
    const place = state.overlay.placeStates[input.cityKey];
    return { stage: this.stage(place.dimensions), visibleRevision };
  }

  async recordEvidence(evidence: LearningEvidence): Promise<MapUpdate> {
    const state = await this.loadState(evidence.learnerId, evidence.journeyId);
    if (await this.store.hasEvidence(evidence.id)) {
      const current = state.overlay.placeStates[evidence.cityKey];
      return { evidenceId: evidence.id, cityKey: evidence.cityKey, ...current, stage: this.stage(current.dimensions), visibleRevision: false, revision: state.overlay.revision };
    }
    const current = state.overlay.placeStates[evidence.cityKey];
    if (!current || current.discovery === "hidden") throw new InvalidMapTransitionError("Evidence cannot be recorded for this city.");
    if (evidence.referenceNoteIds.length) {
      const codes = [...new Set([...state.profile.repertoire.map((language) => language.code), state.profile.targetLanguage.code])];
      const notes = await this.store.getReferenceNotes(codes, evidence.cityKey);
      const allowedIds = new Set(notes.map((note) => note.id));
      if (evidence.referenceNoteIds.some((id) => !allowedIds.has(id))) throw new InvalidMapTransitionError("Evidence references an unavailable linguistic note.");
    }

    const meaningful = true;
    const nextOverlay = structuredClone(state.overlay);
    const previousEvidence = await this.store.getEvidence(evidence.learnerId, evidence.cityKey);
    const nextBand = this.acceptBand(current.dimensions[evidence.dimension], evidence.band, evidence.dimension, evidence.visitId, previousEvidence);
    nextOverlay.placeStates[evidence.cityKey] = {
      discovery: meaningful && current.discovery === "rumored" ? "discovered" : current.discovery === "discovered" && previousEvidence.some((item) => item.visitId !== evidence.visitId) ? "visited" : current.discovery,
      dimensions: { ...current.dimensions, [evidence.dimension]: nextBand },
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
    return { evidenceId: evidence.id, cityKey: evidence.cityKey, ...place, stage: this.stage(place.dimensions), visibleRevision, revision: nextOverlay.revision };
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
        const place = overlay.placeStates[key];
        return { ...city, ...place, stage: this.stage(place.dimensions), hypotheses: overlay.hypotheses.filter((hypothesis) => hypothesis.cityKey === key) };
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

  private stage(dimensions: VisitContext["dimensions"]) {
    if (dimensions.independent_production === "reliable" && dimensions.contextual_variation === "reliable") return "moving_freely" as const;
    if ([dimensions.comprehension, dimensions.supported_production, dimensions.independent_production].some((band) => band === "emerging" || band === "reliable")) return "getting_around" as const;
    return "finding_your_bearings" as const;
  }

  private acceptBand(current: import("./types").LearningEvidence["band"], proposed: import("./types").LearningEvidence["band"], dimension: import("./types").LearningEvidence["dimension"], visitId: string, previous: LearningEvidence[]) {
    const rank = { unobserved: 0, encountered: 1, emerging: 2, reliable: 3 } as const;
    if (rank[proposed] <= rank[current]) return current;
    if (proposed === "reliable") {
      const earlierVisit = previous.some((item) => item.dimension === dimension && item.visitId !== visitId && rank[item.band] >= rank.emerging);
      return earlierVisit ? "reliable" : "emerging";
    }
    return proposed;
  }

  private evidenceId(visitId: string, index: number) {
    const hex = createHash("sha256").update(`${visitId}:${index}`).digest("hex").slice(0, 32);
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`;
  }
}
