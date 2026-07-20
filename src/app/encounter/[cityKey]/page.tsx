import { redirect } from "next/navigation";

export default async function LegacyEncounterPage({ params }: { params: Promise<{ cityKey: string }> }) {
  const { cityKey } = await params;
  redirect(`/visit/${encodeURIComponent(decodeURIComponent(cityKey))}`);
}
