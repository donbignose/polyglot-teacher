import type { CityVisit, VisitMessage } from "./types";

export interface VisitStore {
  create(visit: CityVisit): Promise<void>;
  get(id: string): Promise<CityVisit | null>;
  getActive(learnerId: string): Promise<CityVisit | null>;
  save(visit: CityVisit): Promise<void>;
  appendMessage(message: VisitMessage): Promise<VisitMessage>;
  updateMessage(message: VisitMessage): Promise<void>;
  getMessages(visitId: string): Promise<VisitMessage[]>;
  acquireGeneration(visitId: string, generationId: string): Promise<boolean>;
  releaseGeneration(visitId: string, generationId: string): Promise<void>;
}

export class InMemoryVisitStore implements VisitStore {
  visits = new Map<string, CityVisit>();
  messages = new Map<string, VisitMessage[]>();
  async create(visit: CityVisit) {
    const active = await this.getActive(visit.learnerId);
    if (active) throw new Error("ACTIVE_VISIT_EXISTS");
    this.visits.set(visit.id, structuredClone(visit));
  }
  async get(id: string) { return structuredClone(this.visits.get(id) ?? null); }
  async getActive(learnerId: string) {
    return structuredClone([...this.visits.values()].find((visit) => visit.learnerId === learnerId && visit.status === "active") ?? null);
  }
  async save(visit: CityVisit) { this.visits.set(visit.id, structuredClone(visit)); }
  async appendMessage(message: VisitMessage) {
    const current = this.messages.get(message.visitId) ?? [];
    const duplicate = current.find((candidate) => candidate.id === message.id);
    if (duplicate) return structuredClone(duplicate);
    current.push(structuredClone(message)); this.messages.set(message.visitId, current); return structuredClone(message);
  }
  async updateMessage(message: VisitMessage) {
    const current = this.messages.get(message.visitId) ?? [];
    this.messages.set(message.visitId, current.map((candidate) => candidate.id === message.id ? structuredClone(message) : candidate));
  }
  async getMessages(visitId: string) { return structuredClone(this.messages.get(visitId) ?? []); }
  async acquireGeneration(visitId: string, generationId: string) {
    const visit = this.visits.get(visitId); if (!visit || visit.generationId) return false;
    this.visits.set(visitId, { ...visit, generationId }); return true;
  }
  async releaseGeneration(visitId: string, generationId: string) {
    const visit = this.visits.get(visitId); if (visit?.generationId === generationId) this.visits.set(visitId, { ...visit, generationId: null });
  }
}

