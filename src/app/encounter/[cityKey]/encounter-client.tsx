"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Encounter = { id: string; cityKey: string; prompt: string; status: string };
type Result = { feedback: string; mapUpdate: { discovery: string; familiarity: string; visibleRevision: boolean } };

export function EncounterClient({ cityKey }: { cityKey: string }) {
  const started = useRef(false);
  const [encounter, setEncounter] = useState<Encounter | null>(null);
  const [response, setResponse] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    fetch("/api/encounters", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ cityKey }) })
      .then(async (request) => ({ ok: request.ok, body: await request.json() }))
      .then(({ ok, body }) => { if (!ok) throw new Error(body.error); setEncounter(body); })
      .catch((reason) => setError(reason.message ?? "Could not begin the Encounter."))
      .finally(() => setBusy(false));
  }, [cityKey]);

  async function submit() {
    if (!encounter || !response.trim()) return;
    setBusy(true); setError("");
    const request = await fetch(`/api/encounters/${encounter.id}/response`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ learnerResponse: response, evidenceId: crypto.randomUUID() }),
    });
    const body = await request.json();
    if (!request.ok) setError(body.error ?? "Could not complete the Encounter."); else setResult(body);
    setBusy(false);
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl items-center px-5 py-12">
      <section className="w-full rounded-[2rem] border border-[#17342e20] bg-[#fffaf0df] p-7 shadow-[0_28px_90px_#406a5520] sm:p-11">
        <Link href="/map" className="text-sm font-semibold text-[var(--moss)]">← Return to map</Link>
        <p className="mt-10 text-xs font-bold uppercase tracking-[0.22em] text-[var(--coral)]">Encounter · Guide</p>
        <h1 className="font-display mt-2 text-4xl">A meaningful first passage</h1>

        {busy && !encounter && <p className="mt-8 animate-pulse text-lg text-[#60716c]">Your Guide is preparing the Encounter…</p>}
        {encounter && !result && <div className="mt-8">
          <div className="rounded-2xl bg-[#eadfbe70] p-5 text-lg leading-8">{encounter.prompt}</div>
          <label className="mt-7 block text-sm font-semibold">Your attempt
            <textarea value={response} onChange={(event) => setResponse(event.target.value)} className="mt-2 min-h-32 w-full resize-none rounded-2xl border border-[#17342e30] bg-white px-4 py-3 text-lg leading-7" placeholder="A partial attempt is welcome…" />
          </label>
          <button onClick={submit} disabled={busy || !response.trim()} className="mt-5 rounded-full bg-[var(--ink)] px-6 py-3 font-semibold text-white disabled:opacity-50">{busy ? "Listening…" : "Offer my attempt"}</button>
        </div>}

        {result && <div className="mt-8">
          <div className="rounded-2xl bg-[#8baa7225] p-5 text-lg leading-8">{result.feedback}</div>
          <p className="mt-5 text-sm leading-6 text-[#60716c]">The Encounter was recorded as Learner Evidence. This City is now <strong>{result.mapUpdate.discovery}</strong> with <strong>{result.mapUpdate.familiarity}</strong> familiarity.</p>
          {result.mapUpdate.visibleRevision && <p className="mt-3 rounded-xl bg-[#f0b85b30] p-4 text-sm font-semibold">Your explicit feedback produced a visible Map Revision.</p>}
          <Link href="/map" className="mt-6 inline-flex rounded-full bg-[var(--ink)] px-6 py-3 font-semibold text-white">See the changed map</Link>
        </div>}
        {error && <p role="alert" className="mt-6 rounded-xl bg-[#c86f5215] px-4 py-3 text-sm text-[#8d402d]">{error}</p>}
      </section>
    </main>
  );
}
