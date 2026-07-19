import { integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { Encounter, LearnerOverlay, LearnerProfile, LearningEvidence, VerifiedReferenceNote, WorldTopology } from "@/domain/learning-map/types";

export const learners = pgTable("learners", {
  id: uuid("id").primaryKey(),
  profile: jsonb("profile").$type<LearnerProfile>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const languageWorlds = pgTable("language_worlds", {
  targetLanguageCode: text("target_language_code").primaryKey(),
  topology: jsonb("topology").$type<WorldTopology>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const learnerMaps = pgTable("learner_maps", {
  learnerId: uuid("learner_id").notNull().references(() => learners.id, { onDelete: "cascade" }),
  journeyId: uuid("journey_id").notNull(),
  targetLanguageCode: text("target_language_code").notNull().references(() => languageWorlds.targetLanguageCode),
  overlay: jsonb("overlay").$type<LearnerOverlay>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [{ pk: { columns: [table.learnerId, table.journeyId], isPrimaryKey: true } }]);

export const encounters = pgTable("encounters", {
  id: uuid("id").primaryKey(),
  learnerId: uuid("learner_id").notNull().references(() => learners.id, { onDelete: "cascade" }),
  journeyId: uuid("journey_id").notNull(),
  encounter: jsonb("encounter").$type<Encounter>().notNull(),
  teachingContext: jsonb("teaching_context").notNull(),
  learnerResponse: text("learner_response"),
  feedback: text("feedback"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const learnerEvidence = pgTable("learner_evidence", {
  id: uuid("id").primaryKey(),
  learnerId: uuid("learner_id").notNull().references(() => learners.id, { onDelete: "cascade" }),
  journeyId: uuid("journey_id").notNull(),
  encounterId: uuid("encounter_id").notNull().references(() => encounters.id),
  cityKey: text("city_key").notNull(),
  evidence: jsonb("evidence").$type<LearningEvidence>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const referenceNotes = pgTable("reference_notes", {
  id: text("id").primaryKey(),
  cityKey: text("city_key").notNull(),
  note: jsonb("note").$type<VerifiedReferenceNote>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const generationRuns = pgTable("generation_runs", {
  id: uuid("id").primaryKey(),
  provider: text("provider").notNull(),
  model: text("model").notNull(),
  role: text("role").notNull(),
  promptVersion: text("prompt_version").notNull(),
  schemaVersion: text("schema_version").notNull(),
  latencyMs: integer("latency_ms").notNull(),
  status: text("status").notNull(),
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});
