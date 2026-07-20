import { describe, expect, it } from "vitest";
import type { VisitContext } from "@/domain/city-visit/types";
import { GuideTextDecoder, guideLanguageContract, optionalReferenceContract, textExerciseContract, tutorBridgeContract, visitOpeningGenerationSchema } from "./openai-visit-model";

describe("OpenAI Visit stream contract", () => {
  it("emits only decoded Guide prose while structured JSON is still arriving", () => {
    const decoder = new GuideTextDecoder();
    const chunks = ['{"guide', 'Text":"Bună', '!\\nSpune \\"salut\\"', '","nextPhase":"teaching"}'];
    expect(chunks.map((chunk) => decoder.push(chunk)).join("")).toBe('Bună!\nSpune "salut"');
  });

  it("does not allow an opening response to remain in orienting", () => {
    const candidate = {
      guideText: "Welcome.", nextPhase: "orienting", observations: [], intents: [], validationOutcome: null,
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
    expect(contract).toContain("in French (fr)");
    expect(contract).toContain("Use Romanian only for");
    expect(contract).toContain("grammatical label");
    expect(contract).toContain("Never code-switch ordinary teaching terminology");
    expect(contract).toContain("never switch the surrounding teaching prose into it");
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

  it("pairs teaching examples with translations without revealing task answers", () => {
    expect(textExerciseContract).toContain("immediately give its natural translation");
    expect(textExerciseContract).toContain("Do not include the exact target-language answer");
    expect(textExerciseContract).toContain("Examples teach; tasks elicit");
    expect(textExerciseContract).toContain("Tu ești Ana? means 'Are you Ana?'");
  });
});
