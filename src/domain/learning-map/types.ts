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
  explanationLanguageCode: z.string().min(2).max(12),
  journeyGoal: z.string().trim().min(12).max(500),
}).superRefine((value, context) => {
  if (!value.repertoire.some((language) => language.code.toLowerCase() === value.targetLanguage.code.toLowerCase())) {
    context.addIssue({ code: "custom", path: ["targetLanguage"], message: "The target language must be part of the repertoire." });
  }
  if (!value.repertoire.some((language) => language.code === value.explanationLanguageCode)) {
    context.addIssue({ code: "custom", path: ["explanationLanguageCode"], message: "Choose an explanation language from the repertoire." });
  }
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

export const mapHypothesisSchema = z.object({
  id: z.string(),
  cityKey: z.string(),
  anchorLanguageCode: z.string(),
  facet: z.enum(["vocabulary", "grammar", "pronunciation", "pragmatics"]),
  summary: z.string().min(8).max(240),
  confidence: z.enum(["tentative", "likely", "supported", "rejected"]),
  referenceNoteIds: z.array(z.string()).default([]),
});

export const learnerOverlaySchema = z.object({
  route: z.array(z.string()).length(6),
  placeStates: z.record(z.string(), z.object({
    discovery: discoverySchema,
    familiarity: familiaritySchema,
  })),
  hypotheses: z.array(mapHypothesisSchema).max(18),
  revision: z.number().int().nonnegative(),
});
export type LearnerOverlay = z.infer<typeof learnerOverlaySchema>;

export type LearnerProfile = OnboardingInput & { learnerId: string; journeyId: string };

export type MapView = {
  learnerId: string;
  journeyId: string;
  journeyGoal: string;
  targetLanguage: { code: string; name: string };
  cities: Array<z.infer<typeof citySchema> & {
    discovery: z.infer<typeof discoverySchema>;
    familiarity: z.infer<typeof familiaritySchema>;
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
  profile: OnboardingInput;
  hypotheses: Array<z.infer<typeof mapHypothesisSchema>>;
  verifiedNotes: VerifiedReferenceNote[];
};

export type VerifiedReferenceNote = {
  id: string;
  languages: string[];
  claim: string;
  source: string;
  verificationStatus: "verified" | "needs_human";
};

export const evidenceProposalSchema = z.object({
  outcome: z.enum(["correct_independent", "correct_supported", "partial", "needs_repair", "unclear"]),
  observation: z.string().min(4).max(500),
  hypothesisId: z.string().nullable(),
  learnerRelation: z.enum(["confirmed", "rejected", "unknown"]),
});
export type EvidenceProposal = z.infer<typeof evidenceProposalSchema>;

export type LearningEvidence = EvidenceProposal & {
  id: string;
  learnerId: string;
  journeyId: string;
  encounterId: string;
  cityKey: string;
  learnerResponse: string;
};

export type MapUpdate = {
  evidenceId: string;
  cityKey: string;
  discovery: z.infer<typeof discoverySchema>;
  familiarity: z.infer<typeof familiaritySchema>;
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
