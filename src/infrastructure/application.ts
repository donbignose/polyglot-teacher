import { LearningMapModule } from "@/domain/learning-map/learning-map";
import { DeterministicTutorModel } from "@/domain/models/fake-model";
import { OpenAiTutorModel } from "@/domain/models/openai-model";
import { PostgresMapStore } from "@/infrastructure/db/postgres-map-store";
import { PostgresGenerationRecorder } from "@/infrastructure/db/generation-recorder";
import { CityVisitModule } from "@/domain/city-visit/city-visit";
import { DeterministicVisitModel } from "@/domain/city-visit/testing-model";
import { OpenAiVisitModel } from "@/domain/models/openai-visit-model";
import { PostgresVisitStore } from "@/infrastructure/db/postgres-visit-store";

export function createLearningMap() {
  const store = new PostgresMapStore();
  const useOpenAi = process.env.POLYGLOT_MODEL_MODE === "openai";
  if (useOpenAi && !process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is required when POLYGLOT_MODEL_MODE=openai.");
  }
  const model = useOpenAi ? new OpenAiTutorModel(process.env.OPENAI_API_KEY!, new PostgresGenerationRecorder()) : new DeterministicTutorModel();
  return new LearningMapModule(store, model);
}

export function createCityVisits() {
  const map = createLearningMap();
  const useOpenAi = process.env.POLYGLOT_MODEL_MODE === "openai";
  const recorder = new PostgresGenerationRecorder();
  const model = useOpenAi
    ? new OpenAiVisitModel(
      process.env.OPENAI_API_KEY!,
      recorder,
      process.env.POLYGLOT_TUTOR_MODEL,
      process.env.POLYGLOT_ARCHITECT_MODEL,
    )
    : new DeterministicVisitModel();
  return new CityVisitModule({
    store: new PostgresVisitStore(), model,
    loadContext: (input) => map.prepareVisitContext(input),
    acceptEvidence: (input) => map.recordVisitEvidence(input),
  });
}

export function localLearnerId() {
  return process.env.POLYGLOT_LOCAL_LEARNER_ID ?? "00000000-0000-4000-8000-000000000001";
}
