import { NextResponse } from "next/server";
import { z } from "zod";
import { createLearningMap, localLearnerId } from "@/infrastructure/application";

const requestSchema = z.object({ cityKey: z.string().min(1) });

export async function POST(request: Request) {
  try {
    const input = requestSchema.parse(await request.json());
    const result = await createLearningMap().prepareEncounter({ learnerId: localLearnerId(), cityKey: input.cityKey });
    return NextResponse.json(result.encounter, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Encounter unavailable." }, { status: 400 });
  }
}
