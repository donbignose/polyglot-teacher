import { describe, expect, it } from "vitest";
import { requestLearnerSelection } from "./learner-turn-selector";

describe("learner-turn selection", () => {
  it("retries one missing structured selection before succeeding", async () => {
    const responses = [null, "candidate_1"];
    const attempts: number[] = [];

    const selected = await requestLearnerSelection(async () => {
      attempts.push(attempts.length + 1);
      return responses.shift() ?? null;
    });

    expect(selected).toBe("candidate_1");
    expect(attempts).toEqual([1, 2]);
  });

  it("stops after two missing structured selections", async () => {
    let attempts = 0;
    await expect(requestLearnerSelection(async () => {
      attempts += 1;
      return null;
    })).rejects.toThrow(/two attempts/i);
    expect(attempts).toBe(2);
  });
});
