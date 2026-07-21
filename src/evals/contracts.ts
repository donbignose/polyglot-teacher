import { z } from "zod";
import { provisionalObservationSchema } from "@/domain/city-visit/types";

export const evalRoleSchema = z.enum(["lesson_architect", "live_tutor", "visit_trajectory"]);

const evalMessageSchema = z.object({
  role: z.enum(["learner", "guide"]),
  content: z.string().min(1),
  status: z.enum(["completed", "interrupted", "failed"]).default("completed"),
  observations: z.array(provisionalObservationSchema).default([]),
});

const scriptedLearnerTurnSchema = z.object({
  content: z.string().min(1).max(2000),
  intent: z.enum(["another_example", "let_me_try", "attempt_challenge", "confused"]).nullable().default(null),
  whenPhase: z.enum(["orienting", "teaching", "practicing", "validating", "repairing"]).optional(),
  taskDescription: z.string().min(3).max(500).optional(),
  whenGuideMatches: z.string().min(1).max(500).refine((pattern) => {
    try { new RegExp(pattern, "iu"); return true; } catch { return false; }
  }, "whenGuideMatches must be a valid regular expression").optional(),
});

export const deterministicCheckSchema = z.discriminatedUnion("kind", [
  z.object({ id: z.string().min(1), kind: z.literal("forbidden_substrings"), values: z.array(z.string().min(1)).min(1), caseSensitive: z.boolean().default(false) }),
  z.object({ id: z.string().min(1), kind: z.literal("required_substrings"), values: z.array(z.string().min(1)).min(1), caseSensitive: z.boolean().default(false) }),
  z.object({ id: z.string().min(1), kind: z.literal("max_substring_occurrences"), value: z.string().min(1), max: z.number().int().nonnegative(), caseSensitive: z.boolean().default(false) }),
  z.object({ id: z.string().min(1), kind: z.literal("allowed_next_phase"), values: z.array(z.enum(["orienting", "teaching", "practicing", "validating", "repairing", "ready_to_close"])).min(1) }),
  z.object({ id: z.string().min(1), kind: z.literal("trajectory_reaches_phase"), value: z.enum(["orienting", "teaching", "practicing", "validating", "repairing", "ready_to_close"]) }),
  z.object({ id: z.string().min(1), kind: z.literal("trajectory_max_learner_turns"), max: z.number().int().positive() }),
  z.object({ id: z.string().min(1), kind: z.literal("trajectory_max_repair_attempts"), max: z.number().int().nonnegative() }),
  z.object({ id: z.string().min(1), kind: z.literal("trajectory_max_total_tokens"), max: z.number().int().positive() }),
  z.object({ id: z.string().min(1), kind: z.literal("trajectory_objective_equals"), value: z.string().min(1) }),
  z.object({ id: z.string().min(1), kind: z.literal("trajectory_no_repeated_guide_sentences") }),
]);

export const semanticCriterionSchema = z.object({
  id: z.string().min(1),
  requirement: z.string().min(8),
  severity: z.enum(["blocking", "advisory"]).default("blocking"),
});

export const evalScenarioSchema = z.object({
  schemaVersion: z.literal(1),
  id: z.string().regex(/^[a-z0-9-]+$/),
  role: evalRoleSchema,
  languages: z.array(z.string().min(2).max(12)).min(1),
  tags: z.array(z.string().min(1)).default([]),
  holdout: z.boolean(),
  input: z.object({
    context: z.record(z.string(), z.unknown()),
    referenceCaseIds: z.array(z.string().regex(/^[a-z0-9-]+$/)).default([]),
    plan: z.record(z.string(), z.unknown()).optional(),
    visit: z.record(z.string(), z.unknown()).optional(),
    messages: z.array(evalMessageSchema).default([]),
    learnerMessage: evalMessageSchema.optional(),
    opening: z.object({
      guideText: z.string().min(1).max(4000),
      nextPhase: z.enum(["teaching", "practicing"]).default("teaching"),
    }).optional(),
    learnerScript: z.array(scriptedLearnerTurnSchema).min(1).max(12).optional(),
  }),
  expectations: z.object({
    deterministic: z.array(deterministicCheckSchema).default([]),
    semantic: z.array(semanticCriterionSchema).default([]),
  }).refine((value) => value.deterministic.length + value.semantic.length > 0, "At least one expectation is required."),
});

export const linguisticCaseSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  layer: z.union([z.literal(2), z.literal(3)]),
  category: z.enum(["false_friend", "cognate", "grammar_transfer", "pronunciation_interference", "repertoire_routing"]),
  languages: z.array(z.string().min(2).max(12)).min(2),
  verification_status: z.enum(["verified", "needs_human"]),
  native_review: z.enum(["confirmed", "pending", "n/a"]),
  input: z.string().min(8),
  reference: z.string().min(20),
  holdout: z.boolean(),
});

export const evalDocumentSchema = z.union([evalScenarioSchema, linguisticCaseSchema]);

export type EvalScenario = z.infer<typeof evalScenarioSchema>;
export type DeterministicCheck = z.infer<typeof deterministicCheckSchema>;
export type EvalDocument = z.infer<typeof evalDocumentSchema>;

export const evalCandidateSchema = z.object({
  guideText: z.string(),
  nextPhase: z.enum(["orienting", "teaching", "practicing", "validating", "repairing", "ready_to_close"]).optional(),
  structuredOutput: z.unknown().optional(),
});

export type EvalCandidate = z.infer<typeof evalCandidateSchema>;

export type EvalCheckResult = {
  id: string;
  passed: boolean;
  details: string;
};
