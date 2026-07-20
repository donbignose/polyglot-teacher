import { NextResponse } from "next/server";
import { z } from "zod";
import { createCityVisits, createLearningMap, localLearnerId } from "@/infrastructure/application";
import { VisitConflictError } from "@/domain/city-visit/city-visit";

const schema = z.object({ cityKey: z.string().min(1).max(160) });

export async function POST(request: Request) {
  try {
    const input = schema.parse(await request.json());
    const learnerId = localLearnerId();
    const map = await createLearningMap().getView({ learnerId });
    const visit = await createCityVisits().start({ learnerId, journeyId: map.journeyId, cityKey: input.cityKey });
    return NextResponse.json(visit, { status: 201 });
  } catch (error) {
    const conflict = error instanceof VisitConflictError;
    return NextResponse.json({ error: error instanceof Error ? error.message : "City Visit unavailable." }, { status: conflict ? 409 : 400 });
  }
}
