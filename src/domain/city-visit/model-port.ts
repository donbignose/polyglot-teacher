import type { CityVisit, VisitCompletion, VisitContext, VisitMessage, VisitPlan, TutorTurn } from "./types";

export type DeltaReceiver = (delta: string) => void | Promise<void>;

export interface VisitModelPort {
  planVisit(context: VisitContext, signal?: AbortSignal): Promise<VisitPlan>;
  generateOpening(input: { context: VisitContext; plan: VisitPlan }, onDelta?: DeltaReceiver, signal?: AbortSignal): Promise<TutorTurn>;
  generateTurn(input: { context: VisitContext; visit: CityVisit; messages: VisitMessage[]; learnerMessage: VisitMessage }, onDelta?: DeltaReceiver, signal?: AbortSignal): Promise<TutorTurn>;
  consolidate(input: { context: VisitContext; visit: CityVisit; messages: VisitMessage[] }): Promise<VisitCompletion>;
}
