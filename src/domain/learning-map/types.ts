import { z } from "zod";

export const languageLevelSchema = z.enum(["new", "basic", "conversational", "fluent", "native"]);
export type LanguageLevel = z.infer<typeof languageLevelSchema>;

export const repertoireLanguageSchema = z.object({
  code: z.string().min(2).max(12),
  name: z.string().min(2).max(80),
  level: languageLevelSchema,
});

export const onboardingSchema = z.object({
  learnerName: z.string().trim().min(1).max(80),
  repertoire: z.array(repertoireLanguageSchema).min(1).max(12).superRefine((items, context) => {
    const codes = items.map((item) => item.code.toLowerCase());
    if (new Set(codes).size !== codes.length) {
      context.addIssue({ code: "custom", message: "Each language can appear only once." });
    }
  }),
  targetLanguage: repertoireLanguageSchema,
  journeyGoal: z.string().trim().min(12).max(500),
});

export type OnboardingInput = z.infer<typeof onboardingSchema>;

export const citySchema = z.object({
  key: z.string().regex(/^[a-z0-9]+(?:[.-][a-z0-9]+)*$/),
  name: z.string().min(2).max(80),
  region: z.string().min(2).max(80),
  description: z.string().min(12).max(300),
  capability: z.string().min(8).max(240),
});

export const connectionSchema = z.object({
  from: z.string(),
  to: z.string(),
  kind: z.enum(["supports", "contrasts_with", "commonly_combined_with"]),
});

export const worldTopologySchema = z.object({
  targetLanguage: repertoireLanguageSchema.pick({ code: true, name: true }),
  cities: z.array(citySchema).length(6),
  connections: z.array(connectionSchema).min(5).max(12),
});
export type WorldTopology = z.infer<typeof worldTopologySchema>;

export const discoverySchema = z.enum(["hidden", "rumored", "discovered", "visited", "well_navigated"]);
export const familiaritySchema = z.enum(["unobserved", "encountered", "emerging", "reliable"]);
export const familiarityDimensionSchema = z.enum(["recognition", "comprehension", "supported_production", "independent_production", "contextual_variation"]);
export const familiarityBandSchema = familiaritySchema;
export const dimensionStateSchema = z.object({
  recognition: familiarityBandSchema,
  comprehension: familiarityBandSchema,
  supported_production: familiarityBandSchema,
  independent_production: familiarityBandSchema,
  contextual_variation: familiarityBandSchema,
});

export const mapHypothesisSchema = z.object({
  id: z.string(),
  cityKey: z.string(),
  anchorLanguageCode: z.string(),
  facet: z.enum(["vocabulary", "grammar", "pronunciation", "pragmatics"]),
  summary: z.string().min(8).max(240),
  confidence: z.enum(["tentative", "likely", "supported", "rejected"]),
  referenceNoteIds: z.array(z.string()).default([]),
});
export type MapHypothesis = z.infer<typeof mapHypothesisSchema>;

export const learnerOverlaySchema = z.object({
  explanationLanguageCode: z.string().min(2).max(12),
  route: z.array(z.string()).length(6),
  placeStates: z.record(z.string(), z.object({
    discovery: discoverySchema,
    dimensions: dimensionStateSchema,
  })),
  hypotheses: z.array(mapHypothesisSchema).max(18),
  revision: z.number().int().nonnegative(),
});
export type LearnerOverlay = z.infer<typeof learnerOverlaySchema>;

export type LearnerProfile = OnboardingInput & { learnerId: string; journeyId: string; explanationLanguageCode: string };

export type MapView = {
  learnerId: string;
  journeyId: string;
  journeyGoal: string;
  targetLanguage: { code: string; name: string };
  explanationLanguageCode: string;
  repertoire: OnboardingInput["repertoire"];
  cities: Array<z.infer<typeof citySchema> & {
    discovery: z.infer<typeof discoverySchema>;
    dimensions: Record<z.infer<typeof familiarityDimensionSchema>, z.infer<typeof familiarityBandSchema>>;
    stage: "finding_your_bearings" | "getting_around" | "moving_freely";
    hypotheses: Array<z.infer<typeof mapHypothesisSchema>>;
  }>;
  connections: Array<z.infer<typeof connectionSchema>>;
  route: string[];
  revision: number;
};

export type TeachingContext = {
  learnerId: string;
  journeyId: string;
  city: z.infer<typeof citySchema>;
  profile: LearnerProfile;
  hypotheses: Array<z.infer<typeof mapHypothesisSchema>>;
  verifiedNotes: VerifiedReferenceNote[];
};

export type VerifiedReferenceNote = {
  id: string;
  languages: string[];
  category?: "false_friend" | "cognate" | "grammar_transfer" | "pronunciation_interference" | "repertoire_routing";
  claim: string;
  source: string;
  verificationStatus: "verified" | "needs_human";
  nativeReview?: "confirmed" | "pending" | "n/a";
};

export const evidenceProposalSchema = z.object({
  outcome: z.enum(["correct_independent", "correct_supported", "partial", "needs_repair", "unclear"]),
  observation: z.string().min(4).max(500),
  hypothesisId: z.string().nullable(),
  learnerRelation: z.enum(["confirmed", "rejected", "unknown"]),
});
export type EvidenceProposal = z.infer<typeof evidenceProposalSchema>;

export type LearningEvidence = {
  id: string;
  learnerId: string;
  journeyId: string;
  visitId: string;
  cityKey: string;
  dimension: z.infer<typeof familiarityDimensionSchema>;
  band: z.infer<typeof familiarityBandSchema>;
  observation: string;
  support: "none" | "light" | "heavy";
  hypothesisId: string | null;
  learnerRelation: "confirmed" | "rejected" | "unknown";
  referenceNoteIds: string[];
};

export type MapUpdate = {
  evidenceId: string;
  cityKey: string;
  discovery: z.infer<typeof discoverySchema>;
  dimensions: Record<z.infer<typeof familiarityDimensionSchema>, z.infer<typeof familiarityBandSchema>>;
  stage: "finding_your_bearings" | "getting_around" | "moving_freely";
  visibleRevision: boolean;
  revision: number;
};

export type Encounter = {
  id: string;
  cityKey: string;
  prompt: string;
  status: "awaiting_response" | "complete";
};

export type EncounterResult = {
  encounterId: string;
  feedback: string;
  mapUpdate: MapUpdate;
};
