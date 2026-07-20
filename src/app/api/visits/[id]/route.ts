import { NextResponse } from "next/server";
import { createCityVisits, localLearnerId } from "@/infrastructure/application";
import { hasLiveGeneration } from "@/infrastructure/generation-registry";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const visits = createCityVisits();
    let visit = await visits.get({ learnerId: localLearnerId(), visitId: id });
    if (visit.generationId && !hasLiveGeneration(id)) visit = await visits.recoverStaleGeneration({ learnerId: localLearnerId(), visitId: id });
    return NextResponse.json(visit);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Visit unavailable." }, { status: 404 });
  }
}
