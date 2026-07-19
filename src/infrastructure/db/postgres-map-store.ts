import { and, eq, sql } from "drizzle-orm";
import type { MapStore } from "@/domain/learning-map/store";
import type { Encounter, LearnerOverlay, LearnerProfile, LearningEvidence, VerifiedReferenceNote, WorldTopology } from "@/domain/learning-map/types";
import { getDatabase } from "./client";
import { encounters, languageWorlds, learnerEvidence, learnerMaps, learners, referenceNotes } from "./schema";

export class PostgresMapStore implements MapStore {
  private get db() { return getDatabase(); }

  async saveProfile(profile: LearnerProfile) {
    await this.db.insert(learners).values({ id: profile.learnerId, profile }).onConflictDoUpdate({
      target: learners.id,
      set: { profile, updatedAt: new Date() },
    });
  }

  async getProfile(learnerId: string) {
    const [row] = await this.db.select({ profile: learners.profile }).from(learners).where(eq(learners.id, learnerId)).limit(1);
    return row?.profile ?? null;
  }

  async saveExplanationLanguage(learnerId: string, code: string) {
    const profile = await this.getProfile(learnerId);
    if (!profile) return;
    await this.db.update(learners).set({ profile: { ...profile, explanationLanguageCode: code }, updatedAt: new Date() })
      .where(eq(learners.id, learnerId));
  }

  async getWorld(targetLanguageCode: string) {
    const [row] = await this.db.select({ topology: languageWorlds.topology }).from(languageWorlds).where(eq(languageWorlds.targetLanguageCode, targetLanguageCode)).limit(1);
    return row?.topology ?? null;
  }

  async saveWorld(world: WorldTopology) {
    await this.db.insert(languageWorlds).values({ targetLanguageCode: world.targetLanguage.code, topology: world }).onConflictDoNothing();
  }

  async getOverlay(learnerId: string, journeyId: string) {
    const [row] = await this.db.select({ overlay: learnerMaps.overlay }).from(learnerMaps)
      .where(and(eq(learnerMaps.learnerId, learnerId), eq(learnerMaps.journeyId, journeyId))).limit(1);
    return row?.overlay ?? null;
  }

  async saveOverlay(learnerId: string, journeyId: string, targetLanguageCode: string, overlay: LearnerOverlay) {
    await this.db.insert(learnerMaps).values({ learnerId, journeyId, targetLanguageCode, overlay }).onConflictDoUpdate({
      target: [learnerMaps.learnerId, learnerMaps.journeyId],
      set: { overlay, updatedAt: new Date() },
    });
  }

  async saveEncounter(learnerId: string, journeyId: string, encounter: Encounter, teachingContext: unknown) {
    await this.db.insert(encounters).values({ id: encounter.id, learnerId, journeyId, encounter, teachingContext });
  }

  async getEncounter(id: string) {
    const [row] = await this.db.select({ encounter: encounters.encounter }).from(encounters).where(eq(encounters.id, id)).limit(1);
    return row?.encounter ?? null;
  }

  async completeEncounter(id: string, learnerResponse: string, feedback: string) {
    const [row] = await this.db.select({ encounter: encounters.encounter }).from(encounters).where(eq(encounters.id, id)).limit(1);
    if (!row) return;
    await this.db.update(encounters).set({
      encounter: { ...row.encounter, status: "complete" }, learnerResponse, feedback, completedAt: new Date(),
    }).where(eq(encounters.id, id));
  }

  async hasEvidence(id: string) {
    const [row] = await this.db.select({ id: learnerEvidence.id }).from(learnerEvidence).where(eq(learnerEvidence.id, id)).limit(1);
    return Boolean(row);
  }

  async appendEvidence(evidence: LearningEvidence) {
    await this.db.insert(learnerEvidence).values({
      id: evidence.id,
      learnerId: evidence.learnerId,
      journeyId: evidence.journeyId,
      encounterId: evidence.encounterId,
      cityKey: evidence.cityKey,
      evidence,
    }).onConflictDoNothing();
  }

  async getReferenceNotes(languageCodes: string[], cityKey: string) {
    const rows = await this.db.select({ note: referenceNotes.note }).from(referenceNotes)
      .where(cityKey === "*" ? sql`true` : eq(referenceNotes.cityKey, cityKey));
    return rows.map((row) => row.note).filter((note: VerifiedReferenceNote) =>
      note.verificationStatus === "verified" && note.languages.every((code) => languageCodes.includes(code)),
    );
  }
}
