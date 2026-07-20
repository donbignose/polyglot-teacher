import { sql } from "drizzle-orm";
import { index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { LearnerOverlay, LearnerProfile, LearningEvidence, VerifiedReferenceNote, WorldTopology } from "@/domain/learning-map/types";
import type { CityVisit, VisitMessage } from "@/domain/city-visit/types";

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

export const cityVisits = pgTable("city_visits", {
  id: uuid("id").primaryKey(),
  learnerId: uuid("learner_id").notNull().references(() => learners.id, { onDelete: "cascade" }),
  journeyId: uuid("journey_id").notNull(),
  cityKey: text("city_key").notNull(),
  status: text("status").notNull(),
  generationId: uuid("generation_id"),
  visit: jsonb("visit").$type<CityVisit>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("one_active_city_visit_per_learner").on(table.learnerId).where(sql`${table.status} = 'active'`)]);

export const visitMessages = pgTable("visit_messages", {
  id: uuid("id").primaryKey(),
  visitId: uuid("visit_id").notNull().references(() => cityVisits.id, { onDelete: "cascade" }),
  sequence: integer("sequence").notNull(),
  role: text("role").notNull(),
  status: text("status").notNull(),
  message: jsonb("message").$type<VisitMessage>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [uniqueIndex("visit_message_sequence_idx").on(table.visitId, table.sequence)]);

export const learnerEvidence = pgTable("learner_evidence", {
  id: uuid("id").primaryKey(),
  learnerId: uuid("learner_id").notNull().references(() => learners.id, { onDelete: "cascade" }),
  journeyId: uuid("journey_id").notNull(),
  visitId: uuid("visit_id").notNull().references(() => cityVisits.id, { onDelete: "cascade" }),
  cityKey: text("city_key").notNull(),
  dimension: text("dimension").notNull(),
  evidence: jsonb("evidence").$type<LearningEvidence>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [index("learner_evidence_learner_city_idx").on(table.learnerId, table.cityKey)]);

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
