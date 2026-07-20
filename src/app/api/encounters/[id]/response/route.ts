import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ error: "This Encounter endpoint has been replaced by City Visit turns." }, { status: 410 });
}
