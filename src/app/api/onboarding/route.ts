import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { createLearningMap, localLearnerId } from "@/infrastructure/application";
import { onboardingSchema } from "@/domain/learning-map/types";

export async function POST(request: Request) {
  try {
    const input = onboardingSchema.parse(await request.json());
    const view = await createLearningMap().initialize({ ...input, learnerId: localLearnerId() });
    return NextResponse.json(view, { status: 201 });
  } catch (error) {
    const message = error instanceof ZodError
      ? error.issues.map((issue) => issue.message).join(" ")
      : error instanceof Error ? error.message : "Could not create the Learning Map.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
