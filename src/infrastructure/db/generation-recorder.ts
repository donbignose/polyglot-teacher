import type { GenerationRecorder, GenerationRun } from "@/domain/models/openai-model";
import { getDatabase } from "./client";
import { generationRuns } from "./schema";

export class PostgresGenerationRecorder implements GenerationRecorder {
  async record(run: GenerationRun) {
    await getDatabase().insert(generationRuns).values(run);
  }
}
