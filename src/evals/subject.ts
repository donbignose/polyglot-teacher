import { randomUUID } from "node:crypto";
import { CityVisitModule } from "@/domain/city-visit/city-visit";
import type { VisitModelPort } from "@/domain/city-visit/model-port";
import { InMemoryVisitStore } from "@/domain/city-visit/store";
import { renderTutorTurn, visitPhaseSchema, visitPlanSchema, type CityVisit, type DimensionState, type TutorTurn, type VisitContext, type VisitMessage } from "@/domain/city-visit/types";
import { OpenAiVisitModel } from "@/domain/models/openai-visit-model";
import type { GenerationRecorder } from "@/domain/models/openai-model";
import { languageLevelSchema, mapHypothesisSchema, repertoireLanguageSchema, type VerifiedReferenceNote } from "@/domain/learning-map/types";
import { z } from "zod";
import type { EvalCandidate, EvalScenario } from "./contracts";
import { OpenAiLearnerTurnSelector, type LearnerTurnSelector } from "./learner-turn-selector";
import { loadEvalDocuments, referencesForScenario } from "./loader";

export interface EvalSubject {
  run(scenario: EvalScenario): Promise<EvalCandidate>;
}

export async function runScriptedTrajectory(scenario: EvalScenario, context: VisitContext, model: VisitModelPort, selector?: LearnerTurnSelector): Promise<EvalCandidate> {
  const script = scenario.input.learnerScript;
  if (!script?.length) throw new Error(`Trajectory ${scenario.id} requires learnerScript turns.`);
  const store = new InMemoryVisitStore();
  const trajectoryModel = scenario.input.opening ? modelWithSeededOpening(model, scenario.input.opening) : model;
  const visits = new CityVisitModule({
    store,
    model: trajectoryModel,
    loadContext: async () => context,
    acceptEvidence: async () => ({ stage: "finding_your_bearings", visibleRevision: false }),
  });
  const started = await visits.start({ learnerId: context.learnerId, journeyId: context.journeyId, cityKey: context.city.key });
  const seeded = await store.get(started.id);
  if (!seeded) throw new Error("Trajectory Visit disappeared before planning.");
  seeded.plan = planFor(scenario);
  await store.save(seeded);

  const phaseSequence: CityVisit["phase"][] = ["orienting"];
  let view = await visits.generateOpening({ learnerId: context.learnerId, visitId: started.id });
  phaseSequence.push(view.phase);
  const remainingTurns = [...script];
  while (view.phase !== "ready_to_close" && remainingTurns.length > 0) {
    const latestGuideText = view.messages.findLast((message) => message.role === "guide" && message.status === "completed")?.content ?? "";
    const phaseEligible = remainingTurns
      .map((turn, index) => ({ turn, index }))
      .filter(({ turn }) => !turn.whenPhase || turn.whenPhase === view.phase);
    const regexMatch = phaseEligible.find(({ turn }) => !turn.whenGuideMatches || new RegExp(turn.whenGuideMatches, "iu").test(latestGuideText));
    let turnIndex = regexMatch?.index ?? -1;
    const taskCandidates = phaseEligible.filter(({ turn }) => turn.taskDescription);
    if (taskCandidates.length > 1) {
      if (!selector) throw new Error(`Trajectory ${scenario.id} needs a learner-turn selector for phase ${view.phase}.`);
      const selected = await selector.select(latestGuideText, taskCandidates.map(({ turn }) => ({ content: turn.content, taskDescription: turn.taskDescription! })));
      turnIndex = taskCandidates[selected]?.index ?? -1;
    }
    if (turnIndex < 0) break;
    const [turn] = remainingTurns.splice(turnIndex, 1);
    view = await visits.submitTurn({
      learnerId: context.learnerId,
      visitId: started.id,
      clientMessageId: randomUUID(),
      content: turn.content,
      intent: turn.intent,
    });
    phaseSequence.push(view.phase);
  }

  const completedMessages = view.messages.filter((message) => message.status === "completed");
  const transcript = completedMessages.map((message) => `${message.role === "guide" ? "Guide" : "Learner"}: ${message.content}`).join("\n\n");
  return {
    guideText: transcript,
    nextPhase: view.phase,
    structuredOutput: {
      objective: view.plan?.objective ?? context.city.capability,
      reachedReadyToClose: view.phase === "ready_to_close",
      phaseSequence,
      learnerTurns: view.learnerTurnCount,
      repairAttempts: view.repairAttempts,
      totalTokens: 0,
      messages: view.messages,
    },
  };
}

function modelWithSeededOpening(
  model: VisitModelPort,
  opening: NonNullable<EvalScenario["input"]["opening"]>,
): VisitModelPort {
  return {
    planVisit: (...args) => model.planVisit(...args),
    async generateOpening(_input, onDelta) {
      const turn: TutorTurn = {
        kind: "learner_action_required",
        feedbackText: opening.guideText,
        taskText: "Respond to the Guide's final question.",
        nextPhase: opening.nextPhase,
        observations: [],
        intents: ["another_example", "let_me_try", "confused"],
        validationOutcome: null,
        prerequisiteGap: null,
      };
      await onDelta?.(renderTutorTurn(turn));
      return turn;
    },
    generateTurn: (...args) => model.generateTurn(...args),
    consolidate: (...args) => model.consolidate(...args),
  };
}

const dimensions: DimensionState = {
  recognition: "unobserved", comprehension: "unobserved", supported_production: "unobserved",
  independent_production: "unobserved", contextual_variation: "unobserved",
};

const languageNames: Record<string, string> = { ro: "Romanian", fr: "French", en: "English", de: "German", it: "Italian", pt: "Portuguese", zxx: "Target language" };

const authoredTargetLanguageSchema = z.union([
  z.string().min(2).max(12).transform((code) => ({ code, name: languageNames[code] ?? code })),
  z.object({ code: z.string().min(2).max(12), name: z.string().min(2).max(80) }),
]);

const verifiedReferenceNoteSchema = z.object({
  id: z.string().min(1),
  languages: z.array(z.string().min(2).max(12)).min(1),
  category: z.enum(["false_friend", "cognate", "grammar_transfer", "pronunciation_interference", "repertoire_routing"]).optional(),
  claim: z.string().min(1),
  source: z.string().min(1),
  verificationStatus: z.enum(["verified", "needs_human"]),
  nativeReview: z.enum(["confirmed", "pending", "n/a"]).optional(),
});

const authoredContextSchema = z.object({
  targetLanguage: authoredTargetLanguageSchema.optional(),
  explanationLanguage: z.string().min(2).max(12).optional(),
  explanationLanguageCode: z.string().min(2).max(12).optional(),
  repertoire: z.array(repertoireLanguageSchema).optional(),
  journeyGoal: z.string().min(1).optional(),
  cityObjective: z.string().min(1).optional(),
  objective: z.string().min(1).optional(),
  cityDescription: z.string().min(1).optional(),
  hypotheses: z.array(mapHypothesisSchema).optional(),
  verifiedNotes: z.array(verifiedReferenceNoteSchema).optional(),
}).passthrough();

export function contextFor(scenario: EvalScenario, sourcedReferences: VerifiedReferenceNote[] = []): VisitContext {
  const raw = authoredContextSchema.parse(scenario.input.context);
  const targetLanguage = raw.targetLanguage ?? { code: scenario.languages[0] ?? "ro", name: languageNames[scenario.languages[0] ?? "ro"] ?? scenario.languages[0] ?? "ro" };
  const targetCode = targetLanguage.code;
  const explanationCode = raw.explanationLanguageCode ?? raw.explanationLanguage ?? scenario.languages.find((code) => code !== targetCode && code !== "zxx") ?? "fr";
  const repertoire = raw.repertoire ?? scenario.languages
    .filter((code) => code !== targetCode && code !== "zxx")
    .map((code) => ({ code, name: languageNames[code] ?? code, level: languageLevelSchema.parse("fluent") }));
  return {
    learnerId: "00000000-0000-4000-8000-000000000001",
    journeyId: "00000000-0000-4000-8000-000000000002",
    city: {
      key: "eval.city", name: "Eval City", region: "Eval Region", description: raw.cityDescription ?? "An isolated evaluation fixture.",
      capability: typeof raw.cityObjective === "string" ? raw.cityObjective : typeof raw.objective === "string" ? raw.objective : "Complete the specified bounded language task.",
    },
    targetLanguage,
    explanationLanguageCode: explanationCode,
    repertoire,
    journeyGoal: raw.journeyGoal ?? "Evaluate a bounded teaching interaction.",
    dimensions,
    hypotheses: raw.hypotheses ?? [],
    verifiedNotes: [...sourcedReferences, ...(raw.verifiedNotes ?? []) as VerifiedReferenceNote[]]
      .filter((note, index, notes) => notes.findIndex(({ id }) => id === note.id) === index),
  };
}

export function planFor(scenario: EvalScenario) {
  const raw = scenario.input.plan ?? {};
  const authored = z.object({
    objective: z.string().min(8).max(300),
    teachingExamples: visitPlanSchema.shape.teachingExamples,
    validationScenario: z.string().min(8).max(400),
  }).passthrough().safeParse(raw);
  if (!authored.success) throw new Error(`Scenario ${scenario.id} must provide a complete authored Visit plan with objective, at least two teachingExamples, and a validationScenario.`);
  const { objective, teachingExamples, validationScenario, ...authoredOverrides } = authored.data;
  return visitPlanSchema.parse({
    objective,
    targetDimensions: ["comprehension", "supported_production", "independent_production"],
    existingKnowledge: "Use only evidence represented in the scenario transcript.",
    teachingExamples,
    repertoireConnections: [], lessonOutline: ["Teach", "Practise", "Validate"],
    validationScenario, complexity: "introductory", support: "moderate",
    repairLadder: ["reduce_complexity", "explicit_model", "supported_reuse", "retry"],
    ...authoredOverrides,
  });
}

function messagesFor(scenario: EvalScenario): VisitMessage[] {
  return scenario.input.messages.map((message, sequence) => ({
    id: randomUUID(), visitId: "00000000-0000-4000-8000-000000000003", sequence, role: message.role,
    content: message.content, status: message.status, intent: null, observations: message.observations, createdAt: new Date(0).toISOString(),
  }));
}

function visitFor(scenario: EvalScenario, plan: ReturnType<typeof planFor>): CityVisit {
  const raw = scenario.input.visit ?? {};
  const phase = visitPhaseSchema.catch("teaching").parse(raw.phase);
  return {
    id: "00000000-0000-4000-8000-000000000003", learnerId: "00000000-0000-4000-8000-000000000001",
    journeyId: "00000000-0000-4000-8000-000000000002", cityKey: "eval.city", status: "active", phase,
    outcome: null, plan, startingEvidence: dimensions, learnerTurnCount: 0, generationId: null, proposedOutcome: null,
    suggestedIntents: [], repairAttempts: typeof raw.repairAttempts === "number" ? raw.repairAttempts : 0,
    phaseTurnCount: 0, detourStack: [], completion: null, createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(),
  };
}

export class OpenAiVisitEvalSubject implements EvalSubject {
  private readonly model: OpenAiVisitModel;
  private readonly learnerTurnSelector: OpenAiLearnerTurnSelector;

  constructor(apiKey: string, recorder: GenerationRecorder, guideModel?: string, architectModel?: string) {
    this.model = new OpenAiVisitModel(apiKey, recorder, guideModel, architectModel);
    this.learnerTurnSelector = new OpenAiLearnerTurnSelector(apiKey, recorder, guideModel);
  }

  async run(scenario: EvalScenario): Promise<EvalCandidate> {
    const documents = await loadEvalDocuments(`${process.cwd()}/evals`);
    const context = contextFor(scenario, referencesForScenario(scenario, documents));
    if (scenario.role === "visit_trajectory") return runScriptedTrajectory(scenario, context, this.model, this.learnerTurnSelector);
    if (scenario.role === "lesson_architect") {
      const plan = await this.model.planVisit(context);
      return { guideText: JSON.stringify(plan), structuredOutput: plan };
    }
    const plan = planFor(scenario);
    if (!scenario.input.learnerMessage) {
      const turn = await this.model.generateOpening({ context, plan });
      return { guideText: renderTutorTurn(turn), nextPhase: turn.nextPhase, structuredOutput: turn };
    }
    const messages = messagesFor(scenario);
    const learnerMessage: VisitMessage = {
      id: randomUUID(), visitId: "00000000-0000-4000-8000-000000000003", sequence: messages.length,
      role: "learner", content: scenario.input.learnerMessage.content, status: scenario.input.learnerMessage.status,
      intent: null, observations: [], createdAt: new Date(0).toISOString(),
    };
    const visit = visitFor(scenario, plan);
    const turn = await this.model.generateTurn({ context, visit, messages: [...messages, learnerMessage], learnerMessage });
    return { guideText: renderTutorTurn(turn), nextPhase: turn.nextPhase, structuredOutput: turn };
  }

}
