import type {
  Encounter,
  LearnerOverlay,
  LearnerProfile,
  LearningEvidence,
  VerifiedReferenceNote,
  WorldTopology,
} from "./types";

export interface MapStore {
  saveProfile(profile: LearnerProfile): Promise<void>;
  getProfile(learnerId: string): Promise<LearnerProfile | null>;
  saveExplanationLanguage(learnerId: string, code: string): Promise<void>;
  getWorld(targetLanguageCode: string): Promise<WorldTopology | null>;
  saveWorld(world: WorldTopology): Promise<void>;
  getOverlay(learnerId: string, journeyId: string): Promise<LearnerOverlay | null>;
  saveOverlay(learnerId: string, journeyId: string, targetLanguageCode: string, overlay: LearnerOverlay): Promise<void>;
  saveEncounter(learnerId: string, journeyId: string, encounter: Encounter, context: unknown): Promise<void>;
  getEncounter(encounterId: string): Promise<Encounter | null>;
  completeEncounter(encounterId: string, learnerResponse: string, feedback: string): Promise<void>;
  hasEvidence(evidenceId: string): Promise<boolean>;
  appendEvidence(evidence: LearningEvidence): Promise<void>;
  getReferenceNotes(languageCodes: string[], cityKey: string): Promise<VerifiedReferenceNote[]>;
}

export class InMemoryMapStore implements MapStore {
  profiles = new Map<string, LearnerProfile>();
  worlds = new Map<string, WorldTopology>();
  overlays = new Map<string, LearnerOverlay>();
  encounters = new Map<string, Encounter>();
  evidence = new Map<string, LearningEvidence>();
  referenceNotes: VerifiedReferenceNote[] = [];

  async saveProfile(profile: LearnerProfile) { this.profiles.set(profile.learnerId, structuredClone(profile)); }
  async getProfile(learnerId: string) { return structuredClone(this.profiles.get(learnerId) ?? null); }
  async saveExplanationLanguage(learnerId: string, code: string) {
    const profile = this.profiles.get(learnerId);
    if (profile) this.profiles.set(learnerId, { ...profile, explanationLanguageCode: code });
  }
  async getWorld(code: string) { return structuredClone(this.worlds.get(code) ?? null); }
  async saveWorld(world: WorldTopology) { this.worlds.set(world.targetLanguage.code, structuredClone(world)); }
  async getOverlay(learnerId: string, journeyId: string) { return structuredClone(this.overlays.get(`${learnerId}:${journeyId}`) ?? null); }
  async saveOverlay(learnerId: string, journeyId: string, _target: string, overlay: LearnerOverlay) {
    this.overlays.set(`${learnerId}:${journeyId}`, structuredClone(overlay));
  }
  async saveEncounter(_learnerId: string, _journeyId: string, encounter: Encounter) {
    this.encounters.set(encounter.id, structuredClone(encounter));
  }
  async getEncounter(id: string) { return structuredClone(this.encounters.get(id) ?? null); }
  async completeEncounter(id: string) {
    const encounter = this.encounters.get(id);
    if (encounter) this.encounters.set(id, { ...encounter, status: "complete" });
  }
  async hasEvidence(id: string) { return this.evidence.has(id); }
  async appendEvidence(evidence: LearningEvidence) { this.evidence.set(evidence.id, structuredClone(evidence)); }
  async getReferenceNotes(languageCodes: string[]) {
    return this.referenceNotes.filter((note) => note.languages.every((code) => languageCodes.includes(code)));
  }
}
