import { EncounterClient } from "./encounter-client";

export default async function EncounterPage({ params }: { params: Promise<{ cityKey: string }> }) {
  const { cityKey } = await params;
  return <EncounterClient cityKey={decodeURIComponent(cityKey)} />;
}
