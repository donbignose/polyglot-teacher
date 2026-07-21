import type { CityVisit, VisitMessage, VisitPhase } from "./types";

export function allowedNextPhasesForTurn(visit: CityVisit, messages: VisitMessage[] = []): VisitPhase[] {
  if (visit.learnerTurnCount + 1 >= 12) return ["ready_to_close"];
  const phaseTurns = visit.phaseTurnCount ?? 0;
  switch (visit.phase) {
    case "teaching": return phaseTurns >= 1 ? ["practicing"] : ["teaching", "practicing"];
    case "practicing": return phaseTurns >= 1 || supportedProductionSuccesses(messages) >= 2 ? ["validating"] : ["practicing", "validating"];
    case "validating": return ["repairing", "ready_to_close"];
    case "repairing": return ["ready_to_close"];
    default: return [];
  }
}

function supportedProductionSuccesses(messages: VisitMessage[]) {
  return messages.filter((message) => (
    message.role === "guide"
    && message.status === "completed"
    && message.observations.some((observation) => (
      observation.dimension === "supported_production"
      && observation.learnerRelation === "confirmed"
      && (observation.band === "emerging" || observation.band === "reliable")
    ))
  )).length;
}
