import { NextResponse } from "next/server";
import { createCityVisits, localLearnerId } from "@/infrastructure/application";
import { PostgresVisitStore } from "@/infrastructure/db/postgres-visit-store";

export async function GET() {
  const active = await new PostgresVisitStore().getActive(localLearnerId());
  if (!active) return NextResponse.json(null);
  return NextResponse.json(await createCityVisits().get({ learnerId: localLearnerId(), visitId: active.id }));
}

