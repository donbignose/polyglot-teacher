import { NextResponse } from "next/server";
import { createCityVisits, localLearnerId } from "@/infrastructure/application";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    return NextResponse.json(await createCityVisits().finish({ learnerId: localLearnerId(), visitId: id }));
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Could not finish Visit." }, { status: 400 });
  }
}

