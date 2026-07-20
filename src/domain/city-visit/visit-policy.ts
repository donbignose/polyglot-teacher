import type { CityVisit, VisitPhase } from "./types";

export function allowedNextPhasesForTurn(visit: CityVisit): VisitPhase[] {
  if (visit.learnerTurnCount + 1 >= 12) return ["ready_to_close"];
  const phaseTurns = visit.phaseTurnCount ?? 0;
  switch (visit.phase) {
    case "teaching": return phaseTurns >= 1 ? ["practicing"] : ["teaching", "practicing"];
    case "practicing": return phaseTurns >= 2 ? ["validating"] : ["practicing", "validating"];
    case "validating": return ["repairing", "ready_to_close"];
    case "repairing": return ["ready_to_close"];
    default: return [];
  }
}

