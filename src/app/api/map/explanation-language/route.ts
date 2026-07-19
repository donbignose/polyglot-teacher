import { NextResponse } from "next/server";
import { z } from "zod";
import { createLearningMap, localLearnerId } from "@/infrastructure/application";

const inputSchema = z.object({ languageCode: z.string().min(2).max(12) });

export async function PATCH(request: Request) {
  try {
    const input = inputSchema.parse(await request.json());
    return NextResponse.json(await createLearningMap().setExplanationLanguage({
      learnerId: localLearnerId(),
      languageCode: input.languageCode,
    }));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not change the explanation language." }, { status: 400 });
  }
}
