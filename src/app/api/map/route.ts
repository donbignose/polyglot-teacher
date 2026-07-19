import { NextResponse } from "next/server";
import { createLearningMap, localLearnerId } from "@/infrastructure/application";

export async function GET() {
  try {
    return NextResponse.json(await createLearningMap().getView({ learnerId: localLearnerId() }));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Map unavailable." }, { status: 404 });
  }
}
