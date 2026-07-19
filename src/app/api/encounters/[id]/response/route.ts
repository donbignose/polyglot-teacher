import { NextResponse } from "next/server";
import { z } from "zod";
import { createLearningMap, localLearnerId } from "@/infrastructure/application";

const responseSchema = z.object({ learnerResponse: z.string().trim().min(1).max(2000), evidenceId: z.string().uuid() });

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const [{ id }, input] = await Promise.all([context.params, request.json().then((body) => responseSchema.parse(body))]);
    const result = await createLearningMap().respondToEncounter({
      learnerId: localLearnerId(), encounterId: id, learnerResponse: input.learnerResponse, evidenceId: input.evidenceId,
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not complete the Encounter." }, { status: 400 });
  }
}
