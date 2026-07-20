import { and, asc, eq, isNull } from "drizzle-orm";
import type { VisitStore } from "@/domain/city-visit/store";
import type { CityVisit, VisitMessage } from "@/domain/city-visit/types";
import { getDatabase } from "./client";
import { cityVisits, visitMessages } from "./schema";

export class PostgresVisitStore implements VisitStore {
  private get db() { return getDatabase(); }

  async create(visit: CityVisit) {
    try {
      await this.db.insert(cityVisits).values({ id: visit.id, learnerId: visit.learnerId, journeyId: visit.journeyId, cityKey: visit.cityKey, status: visit.status, generationId: visit.generationId, visit });
    } catch (error) {
      if (error instanceof Error && error.message.includes("one_active_city_visit_per_learner")) throw new Error("ACTIVE_VISIT_EXISTS");
      throw error;
    }
  }
  async get(id: string) {
    const [row] = await this.db.select({ visit: cityVisits.visit, generationId: cityVisits.generationId }).from(cityVisits).where(eq(cityVisits.id, id)).limit(1);
    return row ? { ...row.visit, generationId: row.generationId } : null;
  }
  async getActive(learnerId: string) {
    const [row] = await this.db.select({ visit: cityVisits.visit, generationId: cityVisits.generationId }).from(cityVisits)
      .where(and(eq(cityVisits.learnerId, learnerId), eq(cityVisits.status, "active"))).limit(1);
    return row ? { ...row.visit, generationId: row.generationId } : null;
  }
  async save(visit: CityVisit) {
    await this.db.update(cityVisits).set({ status: visit.status, generationId: visit.generationId, visit, updatedAt: new Date() }).where(eq(cityVisits.id, visit.id));
  }
  async appendMessage(message: VisitMessage) {
    await this.db.insert(visitMessages).values({ id: message.id, visitId: message.visitId, sequence: message.sequence, role: message.role, status: message.status, message }).onConflictDoNothing();
    const [row] = await this.db.select({ message: visitMessages.message }).from(visitMessages).where(eq(visitMessages.id, message.id)).limit(1);
    return row?.message ?? message;
  }
  async updateMessage(message: VisitMessage) {
    await this.db.update(visitMessages).set({ role: message.role, status: message.status, message, updatedAt: new Date() }).where(eq(visitMessages.id, message.id));
  }
  async getMessages(visitId: string) {
    const rows = await this.db.select({ message: visitMessages.message }).from(visitMessages).where(eq(visitMessages.visitId, visitId)).orderBy(asc(visitMessages.sequence));
    return rows.map((row) => row.message);
  }
  async acquireGeneration(visitId: string, generationId: string) {
    const rows = await this.db.update(cityVisits).set({ generationId }).where(and(eq(cityVisits.id, visitId), isNull(cityVisits.generationId))).returning({ id: cityVisits.id });
    return rows.length === 1;
  }
  async releaseGeneration(visitId: string, generationId: string) {
    const visit = await this.get(visitId);
    if (!visit) return;
    const updated = { ...visit, generationId: null };
    await this.db.update(cityVisits).set({ generationId: null, visit: updated, updatedAt: new Date() })
      .where(and(eq(cityVisits.id, visitId), eq(cityVisits.generationId, generationId)));
  }
}
