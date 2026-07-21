"use client";

import { useEffect, useRef, useState } from "react";
import type { VisitIntent, VisitView } from "@/domain/city-visit/types";
import type { MapView } from "@/domain/learning-map/types";

const intentLabels: Record<VisitIntent, string> = {
  another_example: "Another example", let_me_try: "Let me try", attempt_challenge: "Attempt challenge", confused: "I’m confused",
};

function GuideSkeleton() {
  return <article aria-label="The Guide is preparing a response" className="max-w-[88%] animate-pulse rounded-2xl bg-[#eadfbe70] px-5 py-5">
    <div className="h-3 w-[82%] rounded-full bg-[#17342e18]" />
    <div className="mt-3 h-3 w-[68%] rounded-full bg-[#17342e18]" />
    <div className="mt-3 h-3 w-[45%] rounded-full bg-[#17342e18]" />
  </article>;
}

export function VisitClient({ cityKey }: { cityKey: string }) {
  const started = useRef(false);
  const activeStream = useRef<Promise<void> | null>(null);
  const lastSubmission = useRef<{ clientMessageId: string; content: string; intent: VisitIntent | null } | null>(null);
  const [visit, setVisit] = useState<VisitView | null>(null);
  const [draft, setDraft] = useState("");
  const [streamed, setStreamed] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [canRetry, setCanRetry] = useState(false);
  const [optimisticLearner, setOptimisticLearner] = useState<{ id: string; content: string } | null>(null);

  useEffect(() => {
    if (started.current) return; started.current = true;
    void (async () => {
      setBusy(true);
      try {
        const response = await fetch("/api/visits", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ cityKey }) });
        const created = await response.json(); if (!response.ok) throw new Error(created.error);
        const snapshot = await fetch(`/api/visits/${created.id}`).then((result) => result.json()) as VisitView;
        setVisit(snapshot);
        if (snapshot.phase === "orienting") await stream(`/api/visits/${created.id}/opening`, {});
      } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not begin the Visit."); }
      finally { setBusy(false); }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cityKey]);

  async function consume(response: Response) {
    if (!response.ok || !response.body) throw new Error("The Guide could not respond.");
    const reader = response.body.getReader(); const decoder = new TextDecoder(); let buffer = "";
    while (true) {
      const { done, value } = await reader.read(); if (done) break; buffer += decoder.decode(value, { stream: true });
      const blocks = buffer.split("\n\n"); buffer = blocks.pop() ?? "";
      for (const block of blocks) {
        const event = block.match(/^event: (.+)$/m)?.[1]; const raw = block.match(/^data: (.+)$/m)?.[1]; if (!event || !raw) continue;
        const data = JSON.parse(raw);
        if (event === "guide_delta") setStreamed((current) => current + data.delta);
        if (event === "guide_complete") { setVisit(data); setStreamed(""); setOptimisticLearner(null); setCanRetry(false); }
        if (event === "guide_interrupted") { setStreamed(""); setError("The Guide stopped. Your Visit state was not advanced."); }
        if (event === "generation_error") { setStreamed(""); setCanRetry(Boolean(lastSubmission.current)); setError(data.error ?? "The Guide could not respond. Retry when ready."); }
      }
    }
  }

  async function stream(url: string, body: unknown) {
    setBusy(true); setError(""); setStreamed("");
    const promise = fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then(consume)
      .catch((reason) => setError(reason instanceof Error ? reason.message : "The Guide could not respond."))
      .finally(() => { setBusy(false); activeStream.current = null; });
    activeStream.current = promise; await promise;
  }

  async function submit(intent: VisitIntent | null = null, supplied?: string) {
    if (!visit) return;
    const content = (supplied ?? draft).trim(); if (!content) return;
    setDraft(""); const payload = { clientMessageId: crypto.randomUUID(), content, intent }; lastSubmission.current = payload;
    setOptimisticLearner({ id: payload.clientMessageId, content });
    if (activeStream.current) {
      await fetch(`/api/visits/${visit.id}/interrupt`, { method: "POST" });
      await activeStream.current;
    }
    await stream(`/api/visits/${visit.id}/turns`, payload);
  }

  async function retry() { if (visit && lastSubmission.current) await stream(`/api/visits/${visit.id}/turns`, lastSubmission.current); }

  async function closeAndTravel(destination: "map" | "trail" | "city") {
    if (!visit) return; setBusy(true); setError("");
    const response = await fetch(`/api/visits/${visit.id}/finish`, { method: "POST" }); const body = await response.json();
    if (!response.ok) { setError(body.error); setBusy(false); return; }
    if (destination === "city") { window.location.reload(); return; }
    if (destination === "trail") {
      const mapResponse = await fetch("/api/map");
      if (mapResponse.ok) {
        const map = await mapResponse.json() as MapView;
        const currentIndex = map.route.indexOf(cityKey);
        const visibleKeys = new Set(map.cities.filter((city) => city.discovery !== "hidden").map((city) => city.key));
        const nextCityKey = currentIndex >= 0 ? map.route.slice(currentIndex + 1).find((key) => visibleKeys.has(key)) : undefined;
        if (nextCityKey) { window.location.assign(`/visit/${encodeURIComponent(nextCityKey)}`); return; }
      }
    }
    window.location.assign("/map");
  }

  async function abortVisit() {
    if (!visit || !window.confirm("Abort this Visit? No proficiency evidence will be recorded.")) return;
    await fetch(`/api/visits/${visit.id}/abort`, { method: "POST" }); window.location.assign("/map");
  }

  const intents = visit?.phase !== "ready_to_close" ? visit?.suggestedIntents ?? [] : [];

  return <main className="mx-auto min-h-screen max-w-3xl px-5 py-10">
    <header className="flex items-center justify-between border-b border-[#17342e20] pb-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--coral)]">City Visit{visit ? ` · ${visit.city.region}` : " · Guide"}</p>
        <h1 className="font-display mt-1 text-3xl">{visit?.city.name ?? "Entering the city…"}</h1>
        <p className="mt-1 text-sm text-[#60716c]">A connected lesson</p>
      </div>
      {visit?.phase !== "ready_to_close" && <button onClick={abortVisit} className="text-sm font-semibold text-[#8d402d]">Abort Visit</button>}
    </header>

    <section aria-live="polite" className="space-y-4 py-7">
      {visit?.messages.filter((message) => message.status !== "pending").map((message) => <article key={message.id} className={`max-w-[88%] rounded-2xl px-5 py-4 leading-7 ${message.role === "learner" ? "ml-auto bg-[var(--ink)] text-white" : "bg-[#eadfbe70]"}`}>
        <p className="whitespace-pre-wrap">{message.content}</p>{message.status !== "completed" && <p className="mt-2 text-xs italic opacity-70">{message.status} response—not treated as completed instruction or evidence</p>}
      </article>)}
      {optimisticLearner && !visit?.messages.some((message) => message.id === optimisticLearner.id) && <article className="ml-auto max-w-[88%] rounded-2xl bg-[var(--ink)] px-5 py-4 leading-7 text-white">
        <p className="whitespace-pre-wrap">{optimisticLearner.content}</p>
      </article>}
      {busy && !streamed && !error && <GuideSkeleton />}
      {streamed && <article className="max-w-[88%] rounded-2xl bg-[#eadfbe70] px-5 py-4 leading-7"><p className="whitespace-pre-wrap">{streamed}<span className="animate-pulse">▍</span></p></article>}
      {error && <div role="alert" className="rounded-xl bg-[#c86f5215] px-4 py-3 text-sm text-[#8d402d]"><p>{error}</p>{canRetry && <button onClick={retry} className="mt-2 font-bold underline">Retry Guide response</button>}</div>}
    </section>

    {visit?.phase === "ready_to_close" ? <section className="sticky bottom-4 rounded-2xl border border-[#17342e20] bg-[#fffaf0f2] p-5 shadow-xl">
      <p className="font-semibold">This Visit is complete. Where would you like to go next?</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button disabled={busy} onClick={() => closeAndTravel("map")} className="rounded-full border border-[#17342e30] px-5 py-3 font-semibold disabled:opacity-50">Return to Map</button>
        <button disabled={busy} onClick={() => closeAndTravel("trail")} className="rounded-full bg-[var(--ink)] px-5 py-3 font-semibold text-white disabled:opacity-50">Continue on Trail</button>
        <button disabled={busy} onClick={() => closeAndTravel("city")} className="rounded-full bg-[var(--moss)] px-5 py-3 font-semibold text-white disabled:opacity-50">Stay in City</button>
      </div>
    </section> : <section className="sticky bottom-4 rounded-2xl border border-[#17342e20] bg-[#fffaf0f2] p-4 shadow-xl backdrop-blur">
      <div className="mb-3 flex flex-wrap gap-2">{intents.map((intent) => <button key={intent} disabled={busy} onClick={() => submit(intent, intentLabels[intent])} className="rounded-full border border-[#17342e30] px-3 py-1.5 text-sm font-semibold disabled:opacity-40">{intentLabels[intent]}</button>)}</div>
      <div className="flex gap-3"><textarea aria-label="Message your Guide" value={draft} onChange={(event) => setDraft(event.target.value)} className="min-h-20 flex-1 resize-none rounded-xl border border-[#17342e30] bg-white px-4 py-3" placeholder="Ask, answer, or interject…" />
        <button onClick={() => submit()} disabled={!draft.trim()} className="self-end rounded-full bg-[var(--ink)] px-5 py-3 font-semibold text-white disabled:opacity-40">{busy ? "Stop & send" : "Send"}</button></div>
      {busy && <button onClick={() => visit && fetch(`/api/visits/${visit.id}/interrupt`, { method: "POST" })} className="mt-3 text-sm font-semibold text-[#8d402d]">Stop generating</button>}
    </section>}
  </main>;
}
