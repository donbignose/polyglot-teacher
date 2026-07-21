import { describe, expect, it } from "vitest";
import { zodTextFormat } from "openai/helpers/zod";
import { tutorTurnSchema, type VisitContext } from "@/domain/city-visit/types";
import { defaultVisitArchitectModel, defaultVisitTutorModel, GuideTextDecoder, guideLanguageContract, optionalReferenceContract, phaseAwareTutorTurnSchema, phaseTaskContract, readyToCloseContract, textExerciseContract, tutorBridgeContract, visitOpeningGenerationSchema } from "./openai-visit-model";

describe("OpenAI Visit stream contract", () => {
  it("makes learner-action and ready-to-close turns mutually exclusive", () => {
    expect(tutorTurnSchema.safeParse({
      kind: "visit_ready_to_close", nextPhase: "ready_to_close", closingText: "Well done.",
      observations: [], intents: [], validationOutcome: "demonstrated", prerequisiteGap: null,
    }).success).toBe(true);
    expect(tutorTurnSchema.safeParse({
      kind: "visit_ready_to_close", nextPhase: "ready_to_close", closingText: "Try again.",
      observations: [], intents: ["attempt_challenge"], validationOutcome: "progressed", prerequisiteGap: null,
    }).success).toBe(false);
    expect(tutorTurnSchema.safeParse({
      kind: "learner_action_required", nextPhase: "repairing", feedbackText: "Repair the missing part.", taskText: "Retry the complete challenge.",
      observations: [], intents: ["attempt_challenge"], validationOutcome: null, prerequisiteGap: null,
    }).success).toBe(true);
  });

  it("sends the same mutually exclusive Tutor contract to the model for permitted phases", () => {
    const schema = phaseAwareTutorTurnSchema(["repairing", "ready_to_close"]);
    expect(schema.safeParse({ turn: {
      kind: "learner_action_required", nextPhase: "repairing", feedbackText: "Repair the missing part.", taskText: "Retry the challenge.",
      observations: [], intents: ["attempt_challenge"], validationOutcome: null, prerequisiteGap: null,
    } }).success).toBe(true);
    expect(schema.safeParse({ turn: {
      kind: "visit_ready_to_close", nextPhase: "ready_to_close", closingText: "Well done.",
      observations: [], intents: [], validationOutcome: "progressed", prerequisiteGap: null,
    } }).success).toBe(true);
    expect(schema.safeParse({ turn: {
      kind: "visit_ready_to_close", nextPhase: "repairing", closingText: "Try again.",
      observations: [], intents: [], validationOutcome: "progressed", prerequisiteGap: null,
    } }).success).toBe(false);
    expect(schema.safeParse({ turn: {
      kind: "learner_action_required", nextPhase: "repairing", feedbackText: "Continue.", taskText: "Try again.",
      observations: [], intents: [], validationOutcome: null, prerequisiteGap: null,
    } }).success).toBe(false);
    const providerFormat = zodTextFormat(schema, "visit_turn");
    expect(JSON.stringify(providerFormat)).not.toContain('"items":[]');
  });

  it("uses the evaluated stronger model for Tutor and Architect defaults", () => {
    expect(defaultVisitTutorModel).toBe("gpt-5.4-mini");
    expect(defaultVisitArchitectModel).toBe("gpt-5.4-mini");
  });

  it("emits only decoded Guide prose while structured JSON is still arriving", () => {
    const decoder = new GuideTextDecoder();
    const chunks = ['{"feedback', 'Text":"Bună', '!","taskText":"Spune ', '\\"salut\\"","nextPhase":"teaching"}'];
    expect(chunks.map((chunk) => decoder.push(chunk)).join("")).toBe('Bună!\n\nSpune "salut"');
  });

  it("does not allow an opening response to remain in orienting", () => {
    const candidate = {
      kind: "learner_action_required", feedbackText: "Welcome.", taskText: "Choose a greeting.", nextPhase: "orienting", observations: [], intents: ["let_me_try"], validationOutcome: null,
      prerequisiteGap: null, plan: {
        objective: "Open a friendly exchange", targetDimensions: ["comprehension"], existingKnowledge: "",
        teachingExamples: [
          { targetText: "Bună!", translation: "Bonjour !", teachingPurpose: "Recognize a greeting" },
          { targetText: "Sunt Ana.", translation: "Je suis Ana.", teachingPurpose: "Model an introduction" },
        ],
        repertoireConnections: [], lessonOutline: ["Greeting"], validationScenario: "Open a friendly exchange",
        complexity: "introductory", support: "high", repairLadder: ["explicit_model"],
      },
    };
    expect(visitOpeningGenerationSchema.safeParse(candidate).success).toBe(false);
  });

  it("keeps teaching prose in the selected explanation language", () => {
    const context = {
      explanationLanguageCode: "fr", targetLanguage: { code: "ro", name: "Romanian" },
      repertoire: [{ code: "fr", name: "French", level: "fluent" }],
    } as VisitContext;
    const contract = guideLanguageContract(context);
    expect(contract).toContain("natural French (fr) as the primary language");
    expect(contract).toContain("Romanian words, phrases, examples, forms, and grammatical terms are welcome");
    expect(contract).toContain("immediately explained or contextualized in French");
    expect(contract).toContain("Never switch the surrounding explanation");
  });

  it("treats verified repertoire notes as optional rather than a checklist", () => {
    expect(optionalReferenceContract).toContain("optional learning aids");
    expect(optionalReferenceContract).toContain("Never introduce a new topic");
    expect(optionalReferenceContract).toContain("grounding=model_proposed");
    expect(optionalReferenceContract).toContain("grounding=verified");
    expect(optionalReferenceContract).toContain("Apply a usefulness gate");
    expect(optionalReferenceContract).toContain("deliberately scan");
    expect(optionalReferenceContract).toContain("exact inflection or construction mapping");
    expect(optionalReferenceContract).toContain("eu sunt ↔ je suis");
    expect(optionalReferenceContract).toContain("shares only a broad communicative purpose");
    expect(optionalReferenceContract).toContain("Never say two words or phrases 'look alike'");
    expect(optionalReferenceContract).toContain("Grounding labels and uncertainty metadata are internal");
    expect(optionalReferenceContract).toContain("famille/familie lexical note is irrelevant");
  });

  it("keeps Architect bridge discovery out of the live Tutor loop", () => {
    expect(tutorBridgeContract).toContain("Do not scan for, invent, or substitute another bridge");
    expect(tutorBridgeContract).toContain("once in the entire Visit");
    expect(tutorBridgeContract).toContain("Inspect prior completed Guide messages");
  });

  it("keeps terminal Visit prose consistent with the closed state", () => {
    expect(readyToCloseContract).toContain("Assign no task");
    expect(readyToCloseContract).toContain("return no intent chips");
    expect(readyToCloseContract).toContain("do not offer optional extra practice");
    expect(readyToCloseContract).toContain("cannot accept another learner turn");
  });

  it("pairs teaching examples with translations without revealing task answers", () => {
    expect(textExerciseContract).toContain("immediately give its natural translation");
    expect(textExerciseContract).toContain("Do not include the exact target-language answer");
    expect(textExerciseContract).toContain("Examples teach; tasks elicit");
    expect(textExerciseContract).toContain("switch from modeling to elicitation");
    expect(textExerciseContract).toContain("perform a leakage check");
    expect(textExerciseContract).toContain("advance to a short independent validation");
    expect(textExerciseContract).toContain("independent recall, not copying");
    expect(textExerciseContract).toContain("Never require an arbitrary new name, place, noun, synonym, or sentence variant");
    expect(textExerciseContract).toContain("Tu ești Ana? means 'Are you Ana?'");
    expect(phaseTaskContract).toContain("Reserve the complete Visit objective");
    expect(phaseTaskContract).toContain("elicit exactly one component operation at a time");
    expect(phaseTaskContract).toContain("must use nextPhase=validating");
    expect(phaseTaskContract).toContain("every operation in the immutable Visit objective");
    expect(phaseTaskContract).toContain("Do not replace an untested objective component");
    expect(phaseTaskContract).toContain("retry of the complete validation scenario");
    expect(phaseTaskContract).toContain("missing component alone is not the retry task");
  });
});
