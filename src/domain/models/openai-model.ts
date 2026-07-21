import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import type { TutorModelPort } from "./model-port";
import {
  evidenceProposalSchema,
  dimensionStateSchema,
  discoverySchema,
  learnerOverlaySchema,
  mapHypothesisSchema,
  worldTopologySchema,
  type OnboardingInput,
  type TeachingContext,
  type VerifiedReferenceNote,
  type WorldTopology,
} from "@/domain/learning-map/types";

const encounterSchema = z.object({ prompt: z.string().min(20).max(800) });
const responseSchema = z.object({ feedback: z.string().min(20).max(1000), evidence: evidenceProposalSchema });
export const learnerOverlayGenerationSchema = learnerOverlaySchema.omit({ placeStates: true }).extend({
  placeStates: z.array(z.object({
    cityKey: z.string(),
    discovery: discoverySchema,
    dimensions: dimensionStateSchema,
  })).length(6),
  hypotheses: z.array(mapHypothesisSchema).max(18),
});

export class OpenAiTutorModel implements TutorModelPort {
  private readonly client: OpenAI;

  constructor(apiKey: string, private readonly recorder: GenerationRecorder = { record: async () => undefined }) {
    this.client = new OpenAI({ apiKey });
  }

  async generateWorld(targetLanguage: OnboardingInput["targetLanguage"], journeyGoal: string) {
    return this.parse("gpt-5.4-mini", worldTopologySchema, "language_world", [
      "Create exactly six stable teaching coordinates for an initial target-language world.",
      "Cities describe communicative capabilities, not fixed lessons or learner difficulty.",
      "Use stable lowercase keys prefixed with the target language code. Build a connected graph.",
      "Do not include contrastive claims, etymologies, false friends, or unsupported language facts.",
      `Target: ${JSON.stringify(targetLanguage)}. The first reactive expansion is motivated by: ${journeyGoal}`,
    ].join("\n"));
  }

  async generateOverlay(input: OnboardingInput, world: WorldTopology, notes: VerifiedReferenceNote[]) {
    const generated = await this.parse("gpt-5.4-mini", learnerOverlayGenerationSchema, "learner_overlay", [
      "Create a provisional learner overlay for the supplied six-city world.",
      "Choose one explanationLanguageCode from the learner repertoire. Prefer a language the learner knows well that offers useful leverage for the target; do not default to English merely because it is available.",
      "Include each city exactly once in a connected suggested route and initialize every place as rumored/unobserved.",
      "Personalized anchor choices are hypotheses, not facts. Use tentative or likely confidence only.",
      "Never invent reference note IDs. Keep referenceNoteIds empty; supplied notes are context only.",
      `Learner: ${JSON.stringify(input)}`,
      `World: ${JSON.stringify(world)}`,
      `Verified notes: ${JSON.stringify(notes)}`,
    ].join("\n"));
    return learnerOverlaySchema.parse({
      ...generated,
      placeStates: Object.fromEntries(generated.placeStates.map(({ cityKey, ...state }) => [cityKey, state])),
    });
  }

  async generateEncounter(context: TeachingContext) {
    const result = await this.parse("gpt-5.4-mini", encounterSchema, "encounter", [
      "Act as a concise, encouraging language Guide. Produce one beginner-sized elicitation for this City.",
      "Specific vocabulary, grammar, pronunciation, etymology, or cross-language claims may appear only when directly supported by a verified note below.",
      "If notes are absent, run a diagnostic attempt without teaching a concrete form. Do not pretend uncertainty is fact.",
      `Context: ${JSON.stringify(context)}`,
    ].join("\n"));
    return result.prompt;
  }

  async respondToEncounter(context: TeachingContext, prompt: string, learnerResponse: string) {
    return this.parse("gpt-5.4-mini", responseSchema, "encounter_response", [
      "Respond as the Guide in under 130 words, then propose conservative structured evidence.",
      "Do not attribute an error to a repertoire language without explicit learner evidence.",
      "Concrete linguistic corrections must be supported by the verified notes in context; otherwise acknowledge the attempt and say what needs verification.",
      "Set hypothesisId only when the learner explicitly confirms or rejects that exact link.",
      `Context: ${JSON.stringify(context)}`,
      `Prompt: ${prompt}`,
      `Learner response: ${learnerResponse}`,
    ].join("\n"));
  }

  private async parse<T extends z.ZodType>(model: string, schema: T, name: string, input: string): Promise<z.infer<T>> {
    let lastError: unknown;
    const startedAt = performance.now();
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await this.client.responses.parse({
          model,
          input,
          text: { format: zodTextFormat(schema, name) },
        });
        if (!response.output_parsed) throw new Error(`Model returned no parsed ${name}.`);
        await this.recorder.record({
          id: randomUUID(), provider: "openai", model, role: name, promptVersion: "first-slice-v1",
          schemaVersion: "first-slice-v1", latencyMs: Math.round(performance.now() - startedAt), status: "succeeded",
          inputTokens: response.usage?.input_tokens ?? null, outputTokens: response.usage?.output_tokens ?? null, error: null,
        });
        return response.output_parsed as z.infer<T>;
      } catch (error) {
        lastError = error;
      }
    }
    await this.recorder.record({
      id: randomUUID(), provider: "openai", model, role: name, promptVersion: "first-slice-v1",
      schemaVersion: "first-slice-v1", latencyMs: Math.round(performance.now() - startedAt), status: "failed",
      inputTokens: null, outputTokens: null, error: lastError instanceof Error ? lastError.message.slice(0, 1000) : "Unknown model error",
    });
    throw lastError;
  }
}

export type GenerationRun = {
  id: string;
  provider: string;
  model: string;
  role: string;
  promptVersion: string;
  schemaVersion: string;
  latencyMs: number;
  status: "succeeded" | "failed" | "cancelled";
  inputTokens: number | null;
  outputTokens: number | null;
  error: string | null;
};

export interface GenerationRecorder {
  record(run: GenerationRun): Promise<void>;
}
