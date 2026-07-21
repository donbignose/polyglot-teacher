import type { ApiProvider, CallApiContextParams, ProviderResponse } from "promptfoo";
import type { GenerationRun } from "@/domain/models/openai-model";
import { evalScenarioSchema, type EvalScenario } from "./contracts";
import { loadEvalDocuments } from "./loader";
import { OpenAiVisitEvalSubject } from "./subject";

type UsageSummary = { prompt: number; completion: number; total: number; numRequests: number; latencyMs: number };

export function summarizeEvalRuns(runs: GenerationRun[]): { subject: UsageSummary; harness: UsageSummary } {
  const summarize = (selected: GenerationRun[]): UsageSummary => {
    const prompt = selected.reduce((sum, run) => sum + (run.inputTokens ?? 0), 0);
    const completion = selected.reduce((sum, run) => sum + (run.outputTokens ?? 0), 0);
    return {
      prompt,
      completion,
      total: prompt + completion,
      numRequests: selected.length,
      latencyMs: selected.reduce((sum, run) => sum + run.latencyMs, 0),
    };
  };
  return {
    subject: summarize(runs.filter(({ role }) => role !== "learner_turn_selection")),
    harness: summarize(runs.filter(({ role }) => role === "learner_turn_selection")),
  };
}

let scenariosPromise: Promise<Map<string, EvalScenario>> | undefined;

async function scenarios(): Promise<Map<string, EvalScenario>> {
  scenariosPromise ??= loadEvalDocuments(`${process.cwd()}/evals`).then((documents) => new Map(
    documents.flatMap(({ document }) => {
      const parsed = evalScenarioSchema.safeParse(document);
      return parsed.success ? [[parsed.data.id, parsed.data] as const] : [];
    }),
  ));
  return scenariosPromise;
}

export default class PolyglotVisitProvider implements ApiProvider {
  id(): string {
    return "polyglot-visit:city-visit-v9-terminal-turn-contract";
  }

  async callApi(_prompt: string, context?: CallApiContextParams): Promise<ProviderResponse> {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) return { error: "OPENAI_API_KEY is required for live evals." };
    const scenarioId = context?.vars.scenarioId;
    if (typeof scenarioId !== "string") return { error: "Promptfoo scenarioId variable is missing." };
    const scenario = (await scenarios()).get(scenarioId);
    if (!scenario) return { error: `Unknown or non-executable eval scenario '${scenarioId}'.` };

    const generationRuns: GenerationRun[] = [];
    const subject = new OpenAiVisitEvalSubject(
      apiKey,
      { record: async (run) => { generationRuns.push(run); } },
      process.env.POLYGLOT_EVAL_TUTOR_MODEL,
      process.env.POLYGLOT_EVAL_ARCHITECT_MODEL,
    );
    const startedAt = performance.now();
    try {
      const candidate = await subject.run(scenario);
      const telemetry = summarizeEvalRuns(generationRuns);
      if (scenario.role === "visit_trajectory" && candidate.structuredOutput && typeof candidate.structuredOutput === "object") {
        candidate.structuredOutput = { ...candidate.structuredOutput, totalTokens: telemetry.subject.total };
      }
      return {
        output: JSON.stringify(candidate),
        latencyMs: telemetry.subject.latencyMs,
        tokenUsage: {
          prompt: telemetry.subject.prompt,
          completion: telemetry.subject.completion,
          total: telemetry.subject.total,
          numRequests: telemetry.subject.numRequests,
        },
        metadata: { scenarioId, role: scenario.role, generationRuns, telemetry, wallClockLatencyMs: Math.round(performance.now() - startedAt) },
      };
    } catch (error) {
      return {
        error: error instanceof Error ? error.message : "Unknown Visit evaluation error.",
        latencyMs: Math.round(performance.now() - startedAt),
        metadata: { scenarioId, role: scenario.role, generationRuns },
      };
    }
  }
}
