import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ error: "Encounters are now created inside a City Visit." }, { status: 410 });
}
