import { randomUUID } from "node:crypto";
import type { TutorModelPort } from "./model-port";
import type { LearnerOverlay, OnboardingInput, TeachingContext, WorldTopology } from "@/domain/learning-map/types";

const romanianCities = [
  ["social.harbor", "Conversation Harbor", "Everyday Encounters", "Open, sustain, and close a friendly everyday exchange."],
  ["identity.square", "Identity Square", "Everyday Encounters", "Introduce yourself and ask someone about their life."],
  ["questions.market", "Question Market", "Building Meaning", "Form useful questions and understand their likely answers."],
  ["verbs.workshop", "Verb Workshop", "Building Meaning", "Use high-frequency verbs to express needs, plans, and preferences."],
  ["stories.bridge", "Story Bridge", "Shared Stories", "Connect events and tell a short personal story."],
  ["nuance.gardens", "Nuance Gardens", "Social Texture", "Recognize warmth, politeness, emphasis, and conversational register."],
] as const;

export class DeterministicTutorModel implements TutorModelPort {
  async generateWorld(target: OnboardingInput["targetLanguage"]): Promise<WorldTopology> {
    const cities = romanianCities.map(([key, name, region, capability]) => ({
      key: `${target.code}.${key}`,
      name,
      region,
      capability,
      description: `${name} develops a reusable part of ${target.name} for real conversation.`,
    }));
    return {
      targetLanguage: { code: target.code, name: target.name },
      cities,
      connections: cities.slice(0, -1).map((city, index) => ({
        from: city.key,
        to: cities[index + 1].key,
        kind: "supports" as const,
      })),
    };
  }

  async generateOverlay(input: OnboardingInput, world: WorldTopology): Promise<LearnerOverlay> {
    const romanceAnchor = input.repertoire.find((language) => ["fr", "it", "pt", "es"].includes(language.code));
    const explanationLanguage = romanceAnchor
      ?? input.repertoire.find((language) => language.code !== input.targetLanguage.code && ["native", "fluent"].includes(language.level))
      ?? input.repertoire.find((language) => language.code !== input.targetLanguage.code)
      ?? input.targetLanguage;
    return {
      explanationLanguageCode: explanationLanguage.code,
      route: world.cities.map((city) => city.key),
      placeStates: Object.fromEntries(world.cities.map((city) => [city.key, { discovery: "rumored", dimensions: {
        recognition: "unobserved", comprehension: "unobserved", supported_production: "unobserved",
        independent_production: "unobserved", contextual_variation: "unobserved",
      } }])),
      hypotheses: world.cities.slice(0, 3).map((city, index) => ({
        id: randomUUID(),
        cityKey: city.key,
        anchorLanguageCode: romanceAnchor?.code ?? explanationLanguage.code,
        facet: (["vocabulary", "grammar", "pragmatics"] as const)[index],
        summary: romanceAnchor
          ? `${romanceAnchor.name} may offer a useful first route here; the tutor will test that with you.`
          : "Your repertoire may offer a useful route here; the tutor will test that with you.",
        confidence: "tentative",
        referenceNoteIds: [],
      })),
      revision: 0,
    };
  }

  async generateEncounter(context: TeachingContext): Promise<string> {
    return `You have arrived at ${context.city.name}. Imagine meeting a ${context.profile.targetLanguage.name}-speaking friend for the first time. Try a greeting or introduction using anything you already know. A partial attempt—or “I need a model”—is welcome.`;
  }

  async respondToEncounter(_context: TeachingContext, _prompt: string, learnerResponse: string) {
    const attempted = learnerResponse.trim().length > 2;
    return {
      feedback: attempted
        ? "You made a meaningful first attempt. In live-model mode the Guide will respond using verified linguistic notes; this deterministic development adapter intentionally makes no language claim."
        : "You asked for support. In live-model mode the Guide will provide a source-backed model; this deterministic development adapter intentionally makes no language claim.",
      evidence: {
        outcome: attempted ? "correct_supported" as const : "needs_repair" as const,
        observation: attempted ? "The learner made a meaningful first Romanian production attempt." : "The learner needed a complete model for the first production attempt.",
        hypothesisId: null,
        learnerRelation: "unknown" as const,
      },
    };
  }
}
