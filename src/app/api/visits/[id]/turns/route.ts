import { z } from "zod";
import { createCityVisits, localLearnerId } from "@/infrastructure/application";
import { visitIntentSchema } from "@/domain/city-visit/types";
import { visitStream } from "../../stream-response";

const schema = z.object({ clientMessageId: z.string().uuid(), content: z.string().trim().min(1).max(2000), intent: visitIntentSchema.nullable() });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const [{ id }, input] = await Promise.all([context.params, request.json().then((body) => schema.parse(body))]);
  return visitStream(id, request, ({ signal, delta }) => createCityVisits().submitTurn({ learnerId: localLearnerId(), visitId: id, ...input, signal, onDelta: delta }));
}
