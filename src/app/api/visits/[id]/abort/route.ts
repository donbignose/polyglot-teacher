import { NextResponse } from "next/server";
import { createCityVisits, localLearnerId } from "@/infrastructure/application";
import { interruptGeneration } from "@/infrastructure/generation-registry";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params; interruptGeneration(id);
    await createCityVisits().abort({ learnerId: localLearnerId(), visitId: id });
    return NextResponse.json({ status: "aborted" });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not abort Visit." }, { status: 400 });
  }
}
