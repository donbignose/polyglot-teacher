import type {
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
  hasEvidence(evidenceId: string): Promise<boolean>;
  appendEvidence(evidence: LearningEvidence): Promise<void>;
  getEvidence(learnerId: string, cityKey: string): Promise<LearningEvidence[]>;
  getReferenceNotes(languageCodes: string[], cityKey: string): Promise<VerifiedReferenceNote[]>;
}

export class InMemoryMapStore implements MapStore {
  profiles = new Map<string, LearnerProfile>();
  worlds = new Map<string, WorldTopology>();
  overlays = new Map<string, LearnerOverlay>();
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
  async hasEvidence(id: string) { return this.evidence.has(id); }
  async appendEvidence(evidence: LearningEvidence) { this.evidence.set(evidence.id, structuredClone(evidence)); }
  async getEvidence(learnerId: string, cityKey: string) {
    return structuredClone([...this.evidence.values()].filter((item) => item.learnerId === learnerId && item.cityKey === cityKey));
  }
  async getReferenceNotes(languageCodes: string[]) {
    return this.referenceNotes.filter((note) => note.languages.every((code) => languageCodes.includes(code)));
  }
}
