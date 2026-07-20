import { NextResponse } from "next/server";
import { interruptGeneration } from "@/infrastructure/generation-registry";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return NextResponse.json({ interrupted: interruptGeneration(id) });
}

