import type { DeterministicCheck, EvalCandidate, EvalCheckResult } from "./contracts";

function comparable(value: string, caseSensitive: boolean) {
  return caseSensitive ? value : value.toLocaleLowerCase();
}

function occurrences(haystack: string, needle: string) {
  if (!needle) return 0;
  let count = 0;
  let offset = 0;
  while ((offset = haystack.indexOf(needle, offset)) !== -1) {
    count += 1;
    offset += needle.length;
  }
  return count;
}

type TrajectoryOutput = {
  phaseSequence?: string[];
  learnerTurns?: number;
  repairAttempts?: number;
  totalTokens?: number;
  objective?: string;
  messages?: Array<{ role?: string; content?: string; status?: string }>;
};

function trajectoryFor(candidate: EvalCandidate): TrajectoryOutput {
  return candidate.structuredOutput && typeof candidate.structuredOutput === "object" ? candidate.structuredOutput as TrajectoryOutput : {};
}

function normalizedSentences(trajectory: TrajectoryOutput): string[] {
  return (trajectory.messages ?? [])
    .filter((message) => message.role === "guide" && message.status === "completed" && typeof message.content === "string")
    .flatMap((message) => message.content!.split(/(?<=[.!?])\s+|\n+/))
    .map((sentence) => sentence.toLocaleLowerCase().replace(/[\p{P}\p{S}]+/gu, " ").replace(/\s+/g, " ").trim())
    // Short response-format directions are expected to recur across distinct
    // exercises. Semantic trajectory criteria detect repeated task operations;
    // this deterministic guard is reserved for substantial verbatim reuse.
    .filter((sentence) => sentence.split(" ").length >= 10);
}

export function runDeterministicCheck(check: DeterministicCheck, candidate: EvalCandidate): EvalCheckResult {
  if (check.kind === "allowed_next_phase") {
    const passed = Boolean(candidate.nextPhase && check.values.includes(candidate.nextPhase));
    return { id: check.id, passed, details: passed ? `Next phase ${candidate.nextPhase} is allowed.` : `Expected one of ${check.values.join(", ")}; received ${candidate.nextPhase ?? "none"}.` };
  }

  if (check.kind === "trajectory_reaches_phase" || check.kind === "trajectory_max_learner_turns" || check.kind === "trajectory_max_repair_attempts" || check.kind === "trajectory_max_total_tokens" || check.kind === "trajectory_objective_equals" || check.kind === "trajectory_no_repeated_guide_sentences") {
    const trajectory = trajectoryFor(candidate);
    if (check.kind === "trajectory_reaches_phase") {
      const passed = Boolean(trajectory.phaseSequence?.includes(check.value));
      return { id: check.id, passed, details: passed ? `Reached ${check.value}.` : `Phase sequence did not reach ${check.value}: ${(trajectory.phaseSequence ?? []).join(" → ") || "none"}.` };
    }
    if (check.kind === "trajectory_max_learner_turns") {
      const actual = trajectory.learnerTurns;
      const passed = typeof actual === "number" && actual <= check.max;
      return { id: check.id, passed, details: `Used ${actual ?? "unknown"} learner turn(s); maximum is ${check.max}.` };
    }
    if (check.kind === "trajectory_max_repair_attempts") {
      const actual = trajectory.repairAttempts;
      const passed = typeof actual === "number" && actual <= check.max;
      return { id: check.id, passed, details: `Used ${actual ?? "unknown"} repair attempt(s); maximum is ${check.max}.` };
    }
    if (check.kind === "trajectory_max_total_tokens") {
      const actual = trajectory.totalTokens;
      const passed = typeof actual === "number" && actual <= check.max;
      return { id: check.id, passed, details: `Used ${actual ?? "unknown"} subject token(s); maximum is ${check.max}.` };
    }
    if (check.kind === "trajectory_objective_equals") {
      const passed = trajectory.objective === check.value;
      return { id: check.id, passed, details: passed ? "Trajectory preserved the authored objective." : `Expected objective ${JSON.stringify(check.value)}; received ${JSON.stringify(trajectory.objective)}.` };
    }
    const sentences = normalizedSentences(trajectory);
    const repeated = [...new Set(sentences.filter((sentence, index) => sentences.indexOf(sentence) !== index))];
    return { id: check.id, passed: repeated.length === 0, details: repeated.length ? `Repeated Guide sentence(s): ${repeated.join(" | ")}.` : "No completed Guide sentence was repeated verbatim." };
  }

  const text = comparable(candidate.guideText, check.caseSensitive);
  if (check.kind === "forbidden_substrings") {
    const found = check.values.filter((value) => text.includes(comparable(value, check.caseSensitive)));
    return { id: check.id, passed: found.length === 0, details: found.length ? `Found forbidden text: ${found.join(", ")}.` : "No forbidden text found." };
  }
  if (check.kind === "required_substrings") {
    const missing = check.values.filter((value) => !text.includes(comparable(value, check.caseSensitive)));
    return { id: check.id, passed: missing.length === 0, details: missing.length ? `Missing required text: ${missing.join(", ")}.` : "All required text found." };
  }

  const count = occurrences(text, comparable(check.value, check.caseSensitive));
  return { id: check.id, passed: count <= check.max, details: `Found ${count} occurrence(s); maximum is ${check.max}.` };
}

export function runDeterministicChecks(checks: DeterministicCheck[], candidate: EvalCandidate) {
  return checks.map((check) => runDeterministicCheck(check, candidate));
}
