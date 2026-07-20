import { describe, expect, it } from "vitest";
import { zodTextFormat } from "openai/helpers/zod";
import { learnerOverlayGenerationSchema } from "./openai-model";

describe("OpenAI structured-output contracts", () => {
  it("generates a learner-overlay schema without unsupported propertyNames", () => {
    const schema = zodTextFormat(learnerOverlayGenerationSchema, "learner_overlay").schema;
    expect(JSON.stringify(schema)).not.toContain("propertyNames");
  });
});
