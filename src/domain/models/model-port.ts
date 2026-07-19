import type {
  EvidenceProposal,
  LearnerOverlay,
  OnboardingInput,
  TeachingContext,
  VerifiedReferenceNote,
  WorldTopology,
} from "@/domain/learning-map/types";

export interface TutorModelPort {
  generateWorld(targetLanguage: OnboardingInput["targetLanguage"], journeyGoal: string): Promise<WorldTopology>;
  generateOverlay(input: OnboardingInput, world: WorldTopology, notes: VerifiedReferenceNote[]): Promise<LearnerOverlay>;
  generateEncounter(context: TeachingContext): Promise<string>;
  respondToEncounter(context: TeachingContext, prompt: string, learnerResponse: string): Promise<{ feedback: string; evidence: EvidenceProposal }>;
}
