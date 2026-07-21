import { readFile } from "node:fs/promises";
import path from "node:path";
import type { TestCase } from "promptfoo";
import { parse } from "yaml";
import { z } from "zod";
import { evalScenarioSchema } from "./contracts";
import { loadEvalDocuments, referencesForScenario } from "./loader";
import { semanticRubric } from "./promptfoo-tests";

const calibrationCaseSchema = z.object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    humanLabel: z.enum(["pass", "fail"]),
    candidate: z.string().min(1),
    rationale: z.string().min(1),
});

const calibrationDocumentSchema = z.object({
  schemaVersion: z.literal(1),
  sets: z.array(z.object({
    criterionId: z.string().min(1),
    sourceScenarioId: z.string().min(1),
    cases: z.array(calibrationCaseSchema).min(2),
  })).min(1),
});

export async function loadJudgeCalibrationSets() {
  const calibrationPath = path.join(process.cwd(), "eval-calibration/semantic-criteria-v1.yaml");
  return calibrationDocumentSchema.parse(parse(await readFile(calibrationPath, "utf8"))).sets;
}

export default async function generateJudgeCalibrationTests(): Promise<TestCase[]> {
  const criterionFilter = new Set((process.env.EVAL_CRITERION ?? "").split(",").map((value) => value.trim()).filter(Boolean));
  const caseFilter = new Set((process.env.EVAL_CALIBRATION_CASE ?? "").split(",").map((value) => value.trim()).filter(Boolean));
  const calibrationSets = (await loadJudgeCalibrationSets()).filter(({ sourceScenarioId, criterionId }) => (
    !criterionFilter.size || criterionFilter.has(`${sourceScenarioId}::${criterionId}`)
  ));
  const documents = await loadEvalDocuments(path.join(process.cwd(), "evals"));
  const judgeModel = process.env.POLYGLOT_EVAL_JUDGE_MODEL ?? "gpt-5.4";
  return calibrationSets.flatMap((calibration): TestCase[] => {
    const source = documents
      .map(({ document }) => evalScenarioSchema.safeParse(document))
      .find((result) => result.success && result.data.id === calibration.sourceScenarioId);
    if (!source?.success) throw new Error(`Calibration source scenario ${calibration.sourceScenarioId} was not found.`);
    const criterion = source.data.expectations.semantic.find(({ id }) => id === calibration.criterionId);
    if (!criterion) throw new Error(`Calibration criterion ${calibration.criterionId} was not found.`);
    const rubric = semanticRubric(source.data, criterion.requirement, referencesForScenario(source.data, documents));
    return calibration.cases.filter(({ id }) => !caseFilter.size || caseFilter.has(id)).map((item): TestCase => ({
      description: item.id,
      vars: { candidate: item.candidate },
      metadata: {
        criterionId: calibration.criterionId,
        humanLabel: item.humanLabel,
        rationale: item.rationale,
        sourceScenarioId: calibration.sourceScenarioId,
      },
      assert: [{
        type: item.humanLabel === "pass" ? "llm-rubric" : "not-llm-rubric",
        value: rubric,
        provider: `openai:responses:${judgeModel}`,
        metric: `judge-agrees-${item.humanLabel}`,
      }],
    }));
  });
}
