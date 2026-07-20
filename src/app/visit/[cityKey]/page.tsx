import { VisitClient } from "./visit-client";

export default async function VisitPage({ params }: { params: Promise<{ cityKey: string }> }) {
  const { cityKey } = await params;
  return <VisitClient cityKey={decodeURIComponent(cityKey)} />;
}

