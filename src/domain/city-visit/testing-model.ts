import type { VisitModelPort } from "./model-port";
import type { TutorTurn, VisitPlan } from "./types";

const intents = ["another_example", "let_me_try", "confused"] as const;

export class DeterministicVisitModel implements VisitModelPort {
  planCalls = 0;
  openingCalls = 0;

  async planVisit(context: Parameters<VisitModelPort["planVisit"]>[0]): Promise<VisitPlan> {
    this.planCalls += 1;
    return {
      objective: context.city.capability, targetDimensions: ["comprehension", "supported_production", "independent_production"],
      existingKnowledge: "The Visit begins by checking what the learner can already use.", repertoireConnections: [],
      teachingExamples: [
        { targetText: "Bună!", translation: "Bonjour !", teachingPurpose: "Recognize a friendly greeting." },
        { targetText: "Sunt Leo.", translation: "Je suis Leo.", teachingPurpose: "Model a short introduction." },
      ],
      lessonOutline: ["Model a useful greeting", "Build a supported introduction", "Reuse it in a short interaction"],
      validationScenario: "Greet a Romanian-speaking friend and introduce yourself.", complexity: "introductory", support: "high",
      repairLadder: ["reduce_complexity", "explicit_model", "supported_reuse", "retry"],
    };
  }
  async generateOpening(input: Parameters<VisitModelPort["generateOpening"]>[0], onDelta?: Parameters<VisitModelPort["generateOpening"]>[1]): Promise<TutorTurn> {
    this.openingCalls += 1;
    const feedbackText = `Welcome to ${input.context.city.name}. Romanian uses “Bună” as a friendly greeting.`;
    const taskText = "In a short text exchange, which opening fits better: “Bună” or “La revedere”? Reply with your choice and what you think it does.";
    const guideText = `${feedbackText}\n\n${taskText}`;
    await onDelta?.(guideText);
    return {
      kind: "learner_action_required", feedbackText, taskText, nextPhase: "teaching", observations: [], intents: [...intents], validationOutcome: null, prerequisiteGap: null,
    };
  }
  async generateTurn(input: Parameters<VisitModelPort["generateTurn"]>[0], onDelta?: Parameters<VisitModelPort["generateTurn"]>[1]): Promise<TutorTurn> {
    const phase = input.visit.phase;
    const reachedTurnCeiling = input.visit.learnerTurnCount + 1 >= 12;
    const needsRepair = phase === "validating" && /help|confused|don't know/i.test(input.learnerMessage.content);
    const nextPhase = reachedTurnCeiling ? "ready_to_close" : needsRepair ? "repairing" : phase === "teaching" ? "practicing" : phase === "practicing" ? "validating" : "ready_to_close";
    const guideText = nextPhase === "practicing" ? "Model: Bună! Sunt Leo. Now adapt the model with your own name." : nextPhase === "validating" ? "Good. Now try the short interaction independently: greet me and introduce yourself." : nextPhase === "repairing" ? "Let’s reduce it: use Bună plus Sunt and your name, then retry once." : "You reused the introduction independently. The Visit is ready to finish.";
    await onDelta?.(guideText);
    if (nextPhase === "ready_to_close") return {
      kind: "visit_ready_to_close", closingText: guideText, nextPhase, intents: [],
      observations: [{ dimension: "independent_production", band: "emerging", observation: "The learner independently completed the validation interaction.", support: "none", hypothesisId: null, learnerRelation: "unknown", referenceNoteIds: [] }],
      validationOutcome: reachedTurnCeiling || phase === "repairing" ? "progressed" : "demonstrated", prerequisiteGap: null,
    };
    return {
      kind: "learner_action_required", feedbackText: "Let’s continue.", taskText: guideText, nextPhase,
      intents: [...intents, ...(nextPhase === "validating" ? ["attempt_challenge" as const] : [])], observations: [], validationOutcome: null, prerequisiteGap: null,
    };
  }
  async consolidate(input: Parameters<VisitModelPort["consolidate"]>[0]) {
    const evidence = input.messages.flatMap((message) => message.observations);
    return { outcome: input.visit.proposedOutcome ?? "progressed", demonstrated: ["A short greeting and introduction"], emerging: [], consequentialCorrection: null, suggestedCityKeys: [], evidence };
  }
}
