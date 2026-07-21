import { z } from "zod";
import { familiarityBandSchema, familiarityDimensionSchema, type LearnerProfile, type MapHypothesis, type VerifiedReferenceNote } from "@/domain/learning-map/types";

export const visitPhaseSchema = z.enum(["orienting", "teaching", "practicing", "validating", "repairing", "ready_to_close"]);
export const visitStatusSchema = z.enum(["active", "completed", "aborted"]);
export const visitOutcomeSchema = z.enum(["demonstrated", "progressed", "left_early"]);
export const visitIntentSchema = z.enum(["another_example", "let_me_try", "attempt_challenge", "confused"]);

export type VisitPhase = z.infer<typeof visitPhaseSchema>;
export type VisitIntent = z.infer<typeof visitIntentSchema>;
export type FamiliarityDimension = z.infer<typeof familiarityDimensionSchema>;
export type FamiliarityBand = z.infer<typeof familiarityBandSchema>;
export type DimensionState = Record<FamiliarityDimension, FamiliarityBand>;

export const visitPlanSchema = z.object({
  objective: z.string().min(8).max(300),
  targetDimensions: z.array(familiarityDimensionSchema).min(1).max(5),
  existingKnowledge: z.string().max(500),
  teachingExamples: z.array(z.object({
    targetText: z.string().min(1).max(180),
    translation: z.string().min(1).max(240),
    teachingPurpose: z.string().min(4).max(200),
  })).min(2).max(5),
  repertoireConnections: z.array(z.object({
    summary: z.string().max(300),
    anchorLanguageCode: z.string().min(2).max(12),
    kind: z.enum(["lexical", "structural", "meaning", "usage", "hazard"]),
    targetElement: z.string().min(1).max(120),
    anchorElement: z.string().min(1).max(120),
    learnerBenefit: z.string().min(4).max(240),
    limitation: z.string().min(1).max(240),
    grounding: z.enum(["model_proposed", "verified"]),
    referenceNoteId: z.string().nullable(),
  })).max(5),
  lessonOutline: z.array(z.string().min(3).max(200)).min(1).max(6),
  validationScenario: z.string().min(8).max(400),
  complexity: z.enum(["introductory", "developing", "stretch"]),
  support: z.enum(["high", "moderate", "light"]),
  repairLadder: z.array(z.enum(["reduce_complexity", "contrast_examples", "explicit_model", "supported_reuse", "retry"])).min(1).max(5),
});
export type VisitPlan = z.infer<typeof visitPlanSchema>;

export const provisionalObservationSchema = z.object({
  dimension: familiarityDimensionSchema,
  band: familiarityBandSchema,
  observation: z.string().min(4).max(500),
  support: z.enum(["none", "light", "heavy"]),
  hypothesisId: z.string().nullable(),
  learnerRelation: z.enum(["confirmed", "rejected", "unknown"]),
  referenceNoteIds: z.array(z.string()).max(5),
});
export type ProvisionalObservation = z.infer<typeof provisionalObservationSchema>;

const tutorTurnEvidenceShape = {
  observations: z.array(provisionalObservationSchema).max(5),
};

export const activeTutorTurnSchema = z.object({
  kind: z.literal("learner_action_required"),
  nextPhase: z.enum(["teaching", "practicing", "validating", "repairing"]),
  feedbackText: z.string().min(1).max(800),
  taskText: z.string().min(1).max(600),
  ...tutorTurnEvidenceShape,
  intents: z.array(visitIntentSchema).min(1).max(4),
  validationOutcome: z.null(),
  prerequisiteGap: z.object({ summary: z.string().max(300), suggestedCityKey: z.string().nullable() }).nullable(),
});

export const readyToCloseTutorTurnSchema = z.object({
  kind: z.literal("visit_ready_to_close"),
  nextPhase: z.literal("ready_to_close"),
  closingText: z.string().min(1).max(800),
  ...tutorTurnEvidenceShape,
  intents: z.tuple([]),
  validationOutcome: z.enum(["demonstrated", "progressed"]),
  prerequisiteGap: z.null(),
});

export const tutorTurnSchema = z.discriminatedUnion("kind", [activeTutorTurnSchema, readyToCloseTutorTurnSchema]);
export type TutorTurn = z.infer<typeof tutorTurnSchema>;

export function renderTutorTurn(turn: TutorTurn): string {
  return turn.kind === "visit_ready_to_close" ? turn.closingText : `${turn.feedbackText}\n\n${turn.taskText}`;
}

export const visitOpeningTurnSchema = activeTutorTurnSchema.extend({ nextPhase: z.enum(["teaching", "practicing"]) });
export const visitOpeningSchema = z.object({ plan: visitPlanSchema, turn: visitOpeningTurnSchema });
export type VisitOpening = z.infer<typeof visitOpeningSchema>;

export const completionSchema = z.object({
  outcome: z.enum(["demonstrated", "progressed"]),
  demonstrated: z.array(z.string().max(300)).max(5),
  emerging: z.array(z.string().max(300)).max(5),
  consequentialCorrection: z.object({ summary: z.string().max(400), referenceNoteId: z.string() }).nullable(),
  suggestedCityKeys: z.array(z.string()).max(4),
  evidence: z.array(provisionalObservationSchema).max(10),
});
export type VisitCompletion = z.infer<typeof completionSchema>;

export type VisitMessage = {
  id: string; visitId: string; sequence: number; role: "learner" | "guide"; content: string;
  status: "pending" | "completed" | "interrupted" | "failed"; intent: VisitIntent | null;
  observations: ProvisionalObservation[]; createdAt: string;
};

export type CityVisit = {
  id: string; learnerId: string; journeyId: string; cityKey: string; status: "active" | "completed" | "aborted";
  phase: VisitPhase; outcome: "demonstrated" | "progressed" | "left_early" | null; plan: VisitPlan | null;
  startingEvidence: DimensionState; learnerTurnCount: number; generationId: string | null;
  proposedOutcome: "demonstrated" | "progressed" | null; suggestedIntents: VisitIntent[]; repairAttempts: number; phaseTurnCount: number; detourStack: unknown[];
  completion: VisitCompletion | null; createdAt: string; updatedAt: string;
};

export type VisitContext = {
  learnerId: string; journeyId: string;
  city: { key: string; name: string; region: string; description: string; capability: string };
  targetLanguage: { code: string; name: string };
  explanationLanguageCode: string; repertoire: LearnerProfile["repertoire"]; journeyGoal: string;
  dimensions: DimensionState; hypotheses: MapHypothesis[]; verifiedNotes: VerifiedReferenceNote[];
};

export type VisitView = CityVisit & { city: VisitContext["city"]; messages: VisitMessage[] };
export type CompletionCard = VisitCompletion & { stage: "finding_your_bearings" | "getting_around" | "moving_freely"; visibleRevision: boolean };
