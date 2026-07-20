import { createCityVisits, localLearnerId } from "@/infrastructure/application";
import { visitStream } from "../../stream-response";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return visitStream(id, request, ({ signal, delta }) => createCityVisits().generateOpening({ learnerId: localLearnerId(), visitId: id, signal, onDelta: delta }));
}
