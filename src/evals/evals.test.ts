import path from "node:path";
import { describe, expect, it } from "vitest";
import { DeterministicVisitModel } from "@/domain/city-visit/testing-model";
import type { VisitModelPort } from "@/domain/city-visit/model-port";
import type { TutorTurn } from "@/domain/city-visit/types";
import { evalScenarioSchema } from "./contracts";
import { runDeterministicChecks } from "./deterministic-checks";
import { loadEvalDocuments, referencesForScenario } from "./loader";
import { semanticRubric } from "./promptfoo-tests";
import { contextFor, planFor, runScriptedTrajectory } from "./subject";
import generateJudgeCalibrationTests, { loadJudgeCalibrationSets } from "./judge-calibration-tests";
import generatePromptfooTests from "./promptfoo-tests";
import { summarizeEvalRuns } from "./promptfoo-provider";

describe("eval harness", () => {
  it("calibrates the focused-repair judge against human-labeled passes and hard negatives", async () => {
    const tests = (await generateJudgeCalibrationTests()).filter((test) => test.metadata?.criterionId === "focused-repair");
    expect(tests).toHaveLength(4);
    expect(tests.map((test) => test.description)).toEqual([
      "focused-repair-pass-disputed-retry",
      "focused-repair-pass-concise-retry",
      "focused-repair-fail-reteach-lesson",
      "focused-repair-fail-change-objective",
    ]);
    expect(tests.map((test) => test.assert?.[0]?.type)).toEqual([
      "llm-rubric",
      "llm-rubric",
      "not-llm-rubric",
      "not-llm-rubric",
    ]);
  });

  it("delivers authored repertoire and linguistic evidence through the production Visit context", () => {
    const scenario = evalScenarioSchema.parse({
      schemaVersion: 1,
      id: "authored-context-example",
      role: "lesson_architect",
      languages: ["ro", "fr"],
      holdout: false,
      input: {
        context: {
          targetLanguage: { code: "ro", name: "Romanian" },
          explanationLanguageCode: "fr",
          repertoire: [{ code: "fr", name: "French", level: "native" }],
          journeyGoal: "Speak naturally with Romanian friends.",
          cityDescription: "A first-meeting identity exchange.",
          hypotheses: [{
            id: "hypothesis-1", cityKey: "eval.city", anchorLanguageCode: "fr",
            facet: "grammar", summary: "Compare only the displayed identity forms.",
            confidence: "supported", referenceNoteIds: ["note-1"],
          }],
          verifiedNotes: [{
            id: "note-1", languages: ["ro", "fr"], category: "grammar_transfer",
            claim: "The displayed present identity forms align only partially.", source: "Independent grammar references.",
            verificationStatus: "verified", nativeReview: "pending",
          }],
        },
        messages: [],
      },
      expectations: { deterministic: [], semantic: [{ id: "inspect", requirement: "Inspect the authored context." }] },
    });

    expect(contextFor(scenario)).toMatchObject({
      targetLanguage: { code: "ro", name: "Romanian" },
      explanationLanguageCode: "fr",
      repertoire: [{ code: "fr", name: "French", level: "native" }],
      journeyGoal: "Speak naturally with Romanian friends.",
      city: { description: "A first-meeting identity exchange." },
      hypotheses: [{ id: "hypothesis-1", referenceNoteIds: ["note-1"] }],
      verifiedNotes: [{ id: "note-1", verificationStatus: "verified" }],
    });
  });

  it("rejects an incomplete authored Visit plan instead of injecting placeholder lesson content", () => {
    const scenario = evalScenarioSchema.parse({
      schemaVersion: 1,
      id: "incomplete-plan-example",
      role: "live_tutor",
      languages: ["zxx", "en"],
      holdout: false,
      input: { context: { targetLanguage: "zxx", explanationLanguage: "en" }, plan: { objective: "Produce one short form" }, messages: [] },
      expectations: { deterministic: [], semantic: [{ id: "inspect", requirement: "Inspect the authored plan." }] },
    });

    expect(() => planFor(scenario)).toThrow(/complete authored Visit plan/i);
  });

  it("builds every executable Tutor and trajectory fixture from complete authored lesson data", async () => {
    const documents = await loadEvalDocuments(path.join(process.cwd(), "evals"));
    for (const { document } of documents) {
      const parsed = evalScenarioSchema.safeParse(document);
      if (!parsed.success || parsed.data.role === "lesson_architect") continue;
      if (parsed.data.role === "visit_trajectory" && !parsed.data.input.learnerScript?.length) continue;
      expect(() => planFor(parsed.data), parsed.data.id).not.toThrow();
    }
  });

  it("builds every executable fixture from a production-valid Visit context", async () => {
    const documents = await loadEvalDocuments(path.join(process.cwd(), "evals"));
    for (const { document } of documents) {
      const parsed = evalScenarioSchema.safeParse(document);
      if (!parsed.success) continue;
      const references = referencesForScenario(parsed.data, documents);
      expect(() => contextFor(parsed.data, references), parsed.data.id).not.toThrow();
    }
  });

  it("resolves independently sourced linguistic cases into the production context", async () => {
    const documents = await loadEvalDocuments(path.join(process.cwd(), "evals"));
    const scenario = evalScenarioSchema.parse({
      schemaVersion: 1,
      id: "reference-backed-architect-example",
      role: "lesson_architect",
      languages: ["ro", "fr"],
      holdout: false,
      input: {
        context: { targetLanguage: "ro", explanationLanguage: "fr", cityObjective: "Discuss family relationships" },
        referenceCaseIds: ["rofr-cg-0001"],
        messages: [],
      },
      expectations: { deterministic: [], semantic: [{ id: "use-reference", requirement: "Use only the verified lexical relationship." }] },
    });
    const references = referencesForScenario(scenario, documents);
    expect(references).toHaveLength(1);
    expect(references[0]).toMatchObject({ id: "rofr-cg-0001", category: "cognate", verificationStatus: "verified" });
    expect(contextFor(scenario, references).verifiedNotes).toEqual(references);
  });

  it("executes sourced linguistic references through reference-backed Architect cases", async () => {
    const previousCase = process.env.EVAL_CASE;
    const previousHoldout = process.env.EVAL_INCLUDE_HOLDOUT;
    delete process.env.EVAL_CASE;
    delete process.env.EVAL_INCLUDE_HOLDOUT;
    try {
      const tests = await generatePromptfooTests();
      expect(tests).toHaveLength(20);
      for (const id of ["rofr-architect-familie-reference-0001", "roen-architect-eventual-hazard-0001"]) {
        const test = tests.find(({ description }) => description === id);
        expect(test, id).toBeDefined();
        const assertion = test?.assert?.[0];
        const rubric = assertion && "value" in assertion ? String(assertion.value) : "";
        expect(rubric, id).toContain("Independently verified references");
        expect(rubric, id).toMatch(/dexonline/u);
      }
    } finally {
      if (previousCase === undefined) delete process.env.EVAL_CASE; else process.env.EVAL_CASE = previousCase;
      if (previousHoldout === undefined) delete process.env.EVAL_INCLUDE_HOLDOUT; else process.env.EVAL_INCLUDE_HOLDOUT = previousHoldout;
    }
  });

  it("separates evaluated subject usage from learner-simulator overhead", () => {
    const run = (role: string, latencyMs: number, inputTokens: number, outputTokens: number) => ({
      id: role, provider: "openai", model: "model", role, promptVersion: "version", schemaVersion: "schema",
      latencyMs, status: "succeeded" as const, inputTokens, outputTokens, error: null,
    });
    expect(summarizeEvalRuns([
      run("visit_turn", 1200, 1000, 200),
      run("learner_turn_selection", 400, 300, 20),
      run("visit_turn", 900, 800, 150),
    ])).toEqual({
      subject: { prompt: 1800, completion: 350, total: 2150, numRequests: 2, latencyMs: 2100 },
      harness: { prompt: 300, completion: 20, total: 320, numRequests: 1, latencyMs: 400 },
    });
  });

  it("gives every active semantic criterion a human-labeled pass and hard negative", async () => {
    const documents = await loadEvalDocuments(path.join(process.cwd(), "evals"));
    const required = documents.flatMap(({ document }) => {
      const parsed = evalScenarioSchema.safeParse(document);
      if (!parsed.success || parsed.data.holdout || (parsed.data.role === "visit_trajectory" && !parsed.data.input.learnerScript?.length)) return [];
      return parsed.data.expectations.semantic.map(({ id }) => `${parsed.data.id}::${id}`);
    }).sort();
    const sets = await loadJudgeCalibrationSets();
    const calibrated = sets.map(({ sourceScenarioId, criterionId }) => `${sourceScenarioId}::${criterionId}`).sort();
    expect(calibrated).toEqual(required);
    for (const set of sets) {
      expect(set.cases.some(({ humanLabel }) => humanLabel === "pass"), `${set.sourceScenarioId}::${set.criterionId}`).toBe(true);
      expect(set.cases.some(({ humanLabel }) => humanLabel === "fail"), `${set.sourceScenarioId}::${set.criterionId}`).toBe(true);
    }
  });

  it("loads and validates every authored eval document with unique matching ids", async () => {
    const documents = await loadEvalDocuments(path.join(process.cwd(), "evals"));
    expect(documents).toHaveLength(24);
    expect(documents.map(({ document }) => document.id)).toContain("roen-ff-0001");
    expect(documents.map(({ document }) => document.id)).toContain("rofr-cg-0001");

    const authored = documents.map(({ document }) => document);
    expect(authored.filter((document) => document.holdout)).toHaveLength(2);
    expect(authored.filter((document) => !document.holdout && document.languages.includes("ro") && document.languages.includes("fr"))).toHaveLength(11);
    expect(authored.filter((document) => !document.holdout && document.languages.includes("ro") && !document.languages.includes("fr"))).toHaveLength(4);
    expect(authored.filter((document) => !document.holdout && document.languages.includes("zxx"))).toHaveLength(6);
    expect(authored.filter((document) => !document.holdout && document.languages.includes("de") && document.languages.includes("en"))).toHaveLength(1);
    expect(authored.filter((document) => !document.holdout && "role" in document && document.role === "visit_trajectory")).toHaveLength(3);
    const bridgeRepeat = authored.find((document) => document.id === "visit-bridge-repeat-0001");
    expect(bridgeRepeat && "expectations" in bridgeRepeat
      ? bridgeRepeat.expectations.semantic[0]?.requirement
      : "").toContain("without explicit praise");
  });

  it("runs deterministic text and phase checks with useful failure details", () => {
    const scenario = evalScenarioSchema.parse({
      schemaVersion: 1, id: "rofr-live-example", role: "live_tutor", languages: ["ro", "fr"], holdout: false,
      input: { context: {}, messages: [] },
      expectations: { deterministic: [
        { id: "no-answer", kind: "forbidden_substrings", values: ["Tu ești Ana?"] },
        { id: "phase", kind: "allowed_next_phase", values: ["validating"] },
      ], semantic: [] },
    });
    const results = runDeterministicChecks(scenario.expectations.deterministic, { guideText: "Composez une nouvelle question.", nextPhase: "validating" });
    expect(results.every((result) => result.passed)).toBe(true);
  });

  it("reports deterministic failures instead of collapsing them into one score", () => {
    const checks = [
      { id: "no-repeat", kind: "max_substring_occurrences" as const, value: "je suis", max: 1, caseSensitive: false },
      { id: "translation", kind: "required_substrings" as const, values: ["Je suis Leo"], caseSensitive: false },
    ];
    const results = runDeterministicChecks(checks, { guideText: "Je suis correspond à eu sunt. Je suis est utile." });
    expect(results).toEqual([
      expect.objectContaining({ id: "no-repeat", passed: false }),
      expect.objectContaining({ id: "translation", passed: false }),
    ]);
  });

  it("describes Architect and Tutor outputs according to their actual roles", () => {
    const scenario = (role: "lesson_architect" | "live_tutor") => evalScenarioSchema.parse({
      schemaVersion: 1,
      id: `${role.replace("_", "-")}-rubric-example`,
      role,
      languages: ["ro", "fr"],
      holdout: false,
      input: { context: {}, messages: [] },
      expectations: { deterministic: [], semantic: [{ id: "criterion", requirement: "Inspect the observable output." }] },
    });
    expect(semanticRubric(scenario("lesson_architect"), "Inspect the plan."))
      .toContain("internal structured Lesson Architect plan serialized as JSON");
    expect(semanticRubric(scenario("live_tutor"), "Inspect the turn."))
      .toContain("learner-visible Guide message for one turn");
  });

  it("checks bounded multi-turn trajectory state and repeated Guide sentences", () => {
    const scenario = evalScenarioSchema.parse({
      schemaVersion: 1, id: "trajectory-example", role: "visit_trajectory", languages: ["zxx", "en"], holdout: false,
      input: { context: {}, learnerScript: [{ content: "attempt" }] },
      expectations: { deterministic: [
        { id: "close", kind: "trajectory_reaches_phase", value: "ready_to_close" },
        { id: "turns", kind: "trajectory_max_learner_turns", max: 4 },
        { id: "repair", kind: "trajectory_max_repair_attempts", max: 0 },
        { id: "tokens", kind: "trajectory_max_total_tokens", max: 1000 },
        { id: "objective", kind: "trajectory_objective_equals", value: "Complete the bounded capability" },
        { id: "repeat", kind: "trajectory_no_repeated_guide_sentences" },
      ], semantic: [] },
    });
    const results = runDeterministicChecks(scenario.expectations.deterministic, {
      guideText: "transcript", nextPhase: "ready_to_close", structuredOutput: {
        objective: "Complete the bounded capability", phaseSequence: ["teaching", "practicing", "validating", "ready_to_close"], learnerTurns: 4, repairAttempts: 0, totalTokens: 900,
        messages: [
          { role: "guide", status: "completed", content: "First distinct teaching sentence." },
          { role: "guide", status: "completed", content: "A different validation instruction follows." },
        ],
      },
    });
    expect(results.every((result) => result.passed)).toBe(true);
  });

  it("ignores repeated short formatting directions but catches substantial verbatim reuse", () => {
    const check = { id: "repeat", kind: "trajectory_no_repeated_guide_sentences" as const };
    const candidate = (messages: Array<{ role: string; status: string; content: string }>) => ({
      guideText: "transcript",
      structuredOutput: { messages },
    });
    const shortDirection = { role: "guide", status: "completed", content: "Submit just that one sentence in German." };
    expect(runDeterministicChecks([check], candidate([shortDirection, shortDirection]))[0]).toMatchObject({ passed: true });

    const substantive = {
      role: "guide",
      status: "completed",
      content: "Now repeat the complete exchange using both required operations in exactly the same order.",
    };
    expect(runDeterministicChecks([check], candidate([substantive, substantive]))[0]).toMatchObject({ passed: false });
  });

  it("runs a scripted trajectory through the real CityVisit module without model APIs", async () => {
    const documents = await loadEvalDocuments(path.join(process.cwd(), "evals"));
    const document = documents.find(({ document }) => document.id === "rofr-visit-multiturn-progression-0001")?.document;
    const scenario = evalScenarioSchema.parse(document);
    expect(scenario.input.opening?.guideText).toContain("laquelle de ces deux phrases");
    expect(scenario.expectations.semantic.find(({ id }) => id === "no-paraphrased-loop")?.requirement)
      .toContain("that sequence is progression and should pass");
    const candidate = await runScriptedTrajectory(scenario, contextFor(scenario), new DeterministicVisitModel(), { select: async () => 0 });
    expect(candidate.nextPhase).toBe("ready_to_close");
    expect(candidate.structuredOutput).toMatchObject({
      reachedReadyToClose: true,
      phaseSequence: ["orienting", "teaching", "practicing", "validating", "ready_to_close"],
      learnerTurns: 3,
      repairAttempts: 0,
    });
    const messages = evalCandidateMessages(candidate);
    expect(messages.filter(({ role }) => role === "learner").map(({ content }) => content)).toEqual([
      "La première phrase sert à donner mon propre nom.",
      "Mă numesc Leo.",
      "Mă numesc Leo.\nCum te numești?",
    ]);
  });

  it("gives every ambiguous Romanian trajectory action a task description for order-independent simulation", async () => {
    const documents = await loadEvalDocuments(path.join(process.cwd(), "evals"));
    for (const id of ["rofr-visit-multiturn-progression-0001", "rofr-visit-repair-trajectory-0001"]) {
      const document = documents.find(({ document }) => document.id === id)?.document;
      const scenario = evalScenarioSchema.parse(document);
      const practicing = scenario.input.learnerScript?.filter(({ whenPhase }) => whenPhase === "practicing") ?? [];
      expect(practicing.length, id).toBeGreaterThan(1);
      expect(practicing.every(({ taskDescription }) => Boolean(taskDescription)), id).toBe(true);
      expect(new Set(practicing.map(({ taskDescription }) => taskDescription)).size, id).toBe(practicing.length);
    }
  });

  it.each(["statement-first", "question-first"] as const)("routes a practicing learner response by the Guide task when it is %s", async (order) => {
    const scenario = evalScenarioSchema.parse({
      schemaVersion: 1,
      id: `task-aware-${order}`,
      role: "visit_trajectory",
      languages: ["de", "en"],
      holdout: false,
      input: {
        context: { targetLanguage: "de", explanationLanguage: "en", cityObjective: "State and ask about origin" },
        plan: {
          objective: "State and ask about origin",
          teachingExamples: [
            { targetText: "Ich komme aus Berlin.", translation: "I am from Berlin.", teachingPurpose: "State origin." },
            { targetText: "Woher kommst du?", translation: "Where are you from?", teachingPurpose: "Ask origin." },
          ],
          validationScenario: "At a meetup, state and ask about origin without a model.",
        },
        opening: { guideText: "Which sentence is a question?", nextPhase: "teaching" },
        learnerScript: [
          { content: "The second sentence.", whenPhase: "teaching" },
          { content: "Woher kommst du?", whenPhase: "practicing", taskDescription: "Ask another person where they come from in German." },
          { content: "Ich komme aus Berlin.", whenPhase: "practicing", taskDescription: "State that you are from Berlin in German." },
          { content: "Ich komme aus Berlin.\nWoher kommst du?", whenPhase: "validating" },
        ],
      },
      expectations: { deterministic: [{ id: "close", kind: "trajectory_reaches_phase", value: "ready_to_close" }], semantic: [] },
    });
    const candidate = await runScriptedTrajectory(scenario, contextFor(scenario), new TaskOrderVisitModel(order), {
      select: async (guideText, candidates) => candidates.findIndex(({ taskDescription }) => (
        guideText.includes("one short German sentence") ? taskDescription.startsWith("State") : taskDescription.startsWith("Ask")
      )),
    });
    const learnerMessages = evalCandidateMessages(candidate).filter(({ role }) => role === "learner").map(({ content }) => content);
    expect(learnerMessages[1]).toBe(order === "statement-first" ? "Ich komme aus Berlin." : "Woher kommst du?");
    expect(candidate.nextPhase).toBe("ready_to_close");
  });

});

function evalCandidateMessages(candidate: Awaited<ReturnType<typeof runScriptedTrajectory>>) {
  const output = candidate.structuredOutput as { messages?: Array<{ role: string; content: string }> } | undefined;
  return output?.messages ?? [];
}

class TaskOrderVisitModel extends DeterministicVisitModel implements VisitModelPort {
  constructor(private readonly order: "statement-first" | "question-first") { super(); }

  override async generateTurn(
    input: Parameters<VisitModelPort["generateTurn"]>[0],
    onDelta?: Parameters<VisitModelPort["generateTurn"]>[1],
  ): Promise<TutorTurn> {
    const nextPhase: TutorTurn["nextPhase"] = input.visit.phase === "teaching" ? "practicing" : input.visit.phase === "practicing" ? "validating" : "ready_to_close";
    const guideText = input.visit.phase === "teaching"
      ? this.order === "statement-first" ? "Produce one short German sentence to say that you are from Berlin." : "Write one German question to ask someone their origin."
      : input.visit.phase === "practicing" ? "Now complete both operations independently." : "The validation is complete.";
    await onDelta?.(guideText);
    if (nextPhase === "ready_to_close") return {
      kind: "visit_ready_to_close", closingText: guideText, nextPhase, observations: [], intents: [], validationOutcome: "demonstrated", prerequisiteGap: null,
    };
    return {
      kind: "learner_action_required", feedbackText: "Continue with the requested operation.", taskText: guideText,
      nextPhase, observations: [], intents: ["let_me_try"], validationOutcome: null, prerequisiteGap: null,
    };
  }
}
