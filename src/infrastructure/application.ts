import { LearningMapModule } from "@/domain/learning-map/learning-map";
import { DeterministicTutorModel } from "@/domain/models/fake-model";
import { OpenAiTutorModel } from "@/domain/models/openai-model";
import { PostgresMapStore } from "@/infrastructure/db/postgres-map-store";
import { PostgresGenerationRecorder } from "@/infrastructure/db/generation-recorder";

export function createLearningMap() {
  const store = new PostgresMapStore();
  const useOpenAi = process.env.POLYGLOT_MODEL_MODE === "openai";
  if (useOpenAi && !process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is required when POLYGLOT_MODEL_MODE=openai.");
  }
  const model = useOpenAi ? new OpenAiTutorModel(process.env.OPENAI_API_KEY!, new PostgresGenerationRecorder()) : new DeterministicTutorModel();
  return new LearningMapModule(store, model);
}

export function localLearnerId() {
  return process.env.POLYGLOT_LOCAL_LEARNER_ID ?? "00000000-0000-4000-8000-000000000001";
}
