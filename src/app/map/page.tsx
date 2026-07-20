import Link from "next/link";
import { redirect } from "next/navigation";
import { createLearningMap, localLearnerId } from "@/infrastructure/application";
import { ExplanationLanguageControl } from "./explanation-language-control";
import { PostgresVisitStore } from "@/infrastructure/db/postgres-visit-store";

export const dynamic = "force-dynamic";

export default async function MapPage() {
  let map;
  try {
    map = await createLearningMap().getView({ learnerId: localLearnerId() });
  } catch {
    redirect("/onboarding");
  }
  const firstRumored = map.cities.find((city) => city.discovery === "rumored");
  const activeVisit = await new PostgresVisitStore().getActive(localLearnerId());
  return (
    <main className="mx-auto min-h-screen max-w-6xl px-5 py-10 lg:px-10 lg:py-16">
      <header className="flex flex-col justify-between gap-6 border-b border-[#17342e20] pb-9 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-[var(--moss)]">Your {map.targetLanguage.name} world</p>
          <h1 className="font-display mt-2 text-5xl tracking-[-0.04em] sm:text-6xl">The first trail is visible.</h1>
        </div>
        <Link href="/onboarding" className="no-print text-sm font-semibold text-[var(--moss)]">Edit repertoire</Link>
      </header>

      <section className="mt-9 grid gap-8 lg:grid-cols-[0.88fr_1.12fr]">
        <article className="self-start rounded-[2rem] border border-[#17342e20] bg-[#fffaf0cc] p-7 shadow-[0_20px_60px_#406a5514] lg:sticky lg:top-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[var(--coral)]">Routing Brief · provisional</p>
          <h2 className="font-display mt-3 text-3xl">Your Journey</h2>
          <p className="mt-3 text-lg leading-8">{map.journeyGoal}</p>
          <div className="my-7 h-px bg-[#17342e18]" />
          <h3 className="font-display text-2xl">How to read this map</h3>
          <p className="mt-3 leading-7 text-[#4f655f]">
            These roads are a starting hypothesis, shaped by your repertoire. Cities become discovered through meaningful Encounters—not by silently passing through them.
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl bg-[#eadfbe70] p-3"><dt className="font-semibold">Rumored</dt><dd className="mt-1 text-[#63736e]">Visible, not yet encountered</dd></div>
            <div className="rounded-xl bg-[#8baa7230] p-3"><dt className="font-semibold">Discovered</dt><dd className="mt-1 text-[#63736e]">Meaningfully encountered</dd></div>
          </dl>
          <ExplanationLanguageControl current={map.explanationLanguageCode} repertoire={map.repertoire} />
          {map.revision > 0 && <p className="mt-6 rounded-xl bg-[#f0b85b30] p-4 text-sm font-semibold">Map revision {map.revision}: a repertoire link was explicitly confirmed or rejected.</p>}
        </article>

        <section aria-label="Recommended city trail" className="relative px-1 py-3 sm:px-8">
          <div className="absolute bottom-12 left-1/2 top-12 w-1 -translate-x-1/2 rounded-full bg-gradient-to-b from-[var(--sun)] via-[var(--leaf)] to-[#17342e28]" />
          <ol className="relative space-y-6">
            {map.cities.map((city, index) => {
              const discovered = city.discovery !== "rumored" && city.discovery !== "hidden";
              const active = firstRumored?.key === city.key;
              return <li key={city.key} className={`flex ${index % 2 ? "justify-end" : "justify-start"}`}>
                <article className={`relative w-[calc(50%-1rem)] min-w-0 rounded-2xl border p-4 shadow-sm transition sm:p-5 ${discovered ? "border-[#406a5550] bg-[#f5f6e8]" : "border-[#17342e22] bg-[#fffaf0]"}`}>
                  <span className={`absolute top-8 h-4 w-4 rounded-full border-4 border-[var(--paper)] ${index % 2 ? "-left-[1.55rem]" : "-right-[1.55rem]"} ${discovered ? "bg-[var(--moss)]" : active ? "bg-[var(--sun)]" : "bg-[#9aa39f]"}`} />
                  <p className="text-[0.68rem] font-bold uppercase tracking-[0.16em] text-[#72817b]">{city.region}</p>
                  <h2 className="font-display mt-1 text-xl leading-tight sm:text-2xl">{city.name}</h2>
                  <p className="mt-2 line-clamp-3 text-sm leading-6 text-[#5c6d68]">{city.description}</p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                    <span className="rounded-full bg-[#17342e0c] px-2.5 py-1 capitalize">{city.discovery.replace("_", " ")}</span>
                    <span className="rounded-full bg-[#17342e0c] px-2.5 py-1 capitalize">{city.stage.replaceAll("_", " ")}</span>
                    {activeVisit?.cityKey === city.key && <span className="rounded-full bg-[#f0b85b40] px-2.5 py-1">Visit in progress</span>}
                  </div>
                  {city.hypotheses[0] && <p className="mt-3 border-l-2 border-[var(--sun)] pl-3 text-xs leading-5 text-[#66736f]">Hypothesis: {city.hypotheses[0].summary}</p>}
                  {city.discovery !== "hidden" && (!activeVisit || activeVisit.cityKey === city.key) && <Link href={`/visit/${encodeURIComponent(city.key)}`} className="no-print mt-4 inline-flex rounded-full bg-[var(--ink)] px-4 py-2 text-sm font-semibold text-white">
                    {activeVisit?.cityKey === city.key ? "Resume Visit" : discovered ? "Revisit" : active ? "Begin here" : "Enter city"}
                  </Link>}
                  {activeVisit && activeVisit.cityKey !== city.key && <p className="mt-4 text-xs font-semibold text-[#8d402d]">Finish or abort your active Visit before entering.</p>}
                </article>
              </li>;
            })}
          </ol>
        </section>
      </section>
    </main>
  );
}
