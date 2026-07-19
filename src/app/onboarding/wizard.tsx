"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { LanguageLevel } from "@/domain/learning-map/types";
import { languageByCode, languageCatalog } from "@/domain/languages/catalog";

type LanguageDraft = { code: string; name: string; level: LanguageLevel };
const knownLevels: LanguageLevel[] = ["basic", "conversational", "fluent", "native"];
const targetLevels: LanguageLevel[] = ["new", ...knownLevels];

export function OnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [learnerName, setLearnerName] = useState("");
  const [languages, setLanguages] = useState<LanguageDraft[]>([{ code: "", name: "", level: "fluent" }]);
  const [targetCode, setTargetCode] = useState("");
  const [targetLevel, setTargetLevel] = useState<LanguageLevel>("new");
  const [goal, setGoal] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const completeLanguages = useMemo(() => languages.filter((language) => language.code), [languages]);

  function chooseLanguage(index: number, code: string) {
    const selected = languageByCode(code);
    setLanguages((current) => current.map((language, candidate) => candidate === index
      ? { ...language, code, name: selected?.name ?? "" }
      : language));
  }

  function updateLevel(index: number, level: LanguageLevel) {
    setLanguages((current) => current.map((language, candidate) => candidate === index ? { ...language, level } : language));
  }

  async function submit() {
    const target = languageByCode(targetCode);
    if (!target) return setError("Choose a target language.");
    setBusy(true); setError("");
    const response = await fetch("/api/onboarding", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        learnerName,
        repertoire: completeLanguages,
        targetLanguage: { ...target, level: targetLevel },
        journeyGoal: goal,
      }),
    });
    const body = await response.json();
    if (!response.ok) { setError(body.error ?? "Could not create your map."); setBusy(false); return; }
    router.push("/map"); router.refresh();
  }

  function continueFromRepertoire() {
    setError("");
    const codes = completeLanguages.map((language) => language.code);
    if (!learnerName.trim() || completeLanguages.length === 0) setError("Add your name and at least one language.");
    else if (new Set(codes).size !== codes.length) setError("Each language can appear only once.");
    else setStep(1);
  }

  return (
    <div ref={(node) => node?.setAttribute("data-hydrated", "true")} data-testid="onboarding-wizard" data-hydrated="false" className="rounded-[2rem] border border-[#17342e20] bg-[#fffaf0d9] p-6 shadow-[0_24px_80px_#406a5520] backdrop-blur sm:p-9">
      <div className="mb-8 flex gap-2" aria-label={`Step ${step + 1} of 3`}>
        {[0, 1, 2].map((value) => <span key={value} className={`h-1.5 flex-1 rounded-full ${value <= step ? "bg-[var(--moss)]" : "bg-[#17342e18]"}`} />)}
      </div>

      {step === 0 && <div>
        <p className="text-sm font-semibold text-[var(--coral)]">Your repertoire</p>
        <h2 className="font-display mt-1 text-3xl">What can you already draw upon?</h2>
        <label className="mt-6 block text-sm font-semibold">Your name
          <input value={learnerName} onChange={(event) => setLearnerName(event.target.value)} className="mt-2 w-full rounded-xl border border-[#17342e30] bg-white px-4 py-3 outline-none focus:border-[var(--moss)]" placeholder="Your name" />
        </label>
        <div className="mt-5 space-y-3">
          {languages.map((language, index) => <div key={index} className="grid grid-cols-[1fr_8.5rem_auto] gap-2">
            <select aria-label={`Language ${index + 1}`} value={language.code} onChange={(event) => chooseLanguage(index, event.target.value)} className="min-w-0 rounded-xl border border-[#17342e30] bg-white px-3 py-3">
              <option value="">Choose language</option>
              {languageCatalog.map((option) => <option key={option.code} value={option.code}>{option.name}</option>)}
            </select>
            <select aria-label={`Language ${index + 1} level`} value={language.level} onChange={(event) => updateLevel(index, event.target.value as LanguageLevel)} className="rounded-xl border border-[#17342e30] bg-white px-3 py-3 capitalize">
              {knownLevels.map((level) => <option key={level}>{level}</option>)}
            </select>
            <button type="button" aria-label={`Remove language ${index + 1}`} onClick={() => setLanguages((current) => current.filter((_, candidate) => candidate !== index))} disabled={languages.length === 1} className="rounded-xl px-2 text-[#72817b] disabled:opacity-20">×</button>
          </div>)}
        </div>
        <button type="button" onClick={() => setLanguages((current) => [...current, { code: "", name: "", level: "basic" }])} className="mt-4 text-sm font-semibold text-[var(--moss)]">+ Add another language</button>
      </div>}

      {step === 1 && <div>
        <p className="text-sm font-semibold text-[var(--coral)]">Your bearings</p>
        <h2 className="font-display mt-1 text-3xl">Which language are you exploring?</h2>
        <label className="mt-6 block text-sm font-semibold">Target language
          <select value={targetCode} onChange={(event) => {
            setTargetCode(event.target.value);
            const known = completeLanguages.find((language) => language.code === event.target.value);
            setTargetLevel(known?.level ?? "new");
          }} className="mt-2 w-full rounded-xl border border-[#17342e30] bg-white px-4 py-3">
            <option value="">Choose one</option>
            {languageCatalog.map((language) => <option key={language.code} value={language.code}>{language.name}</option>)}
          </select>
        </label>
        <label className="mt-5 block text-sm font-semibold">Your current level in the target
          <select value={targetLevel} onChange={(event) => setTargetLevel(event.target.value as LanguageLevel)} className="mt-2 w-full rounded-xl border border-[#17342e30] bg-white px-4 py-3 capitalize">
            {targetLevels.map((level) => <option key={level}>{level}</option>)}
          </select>
        </label>
        <p className="mt-4 text-sm leading-6 text-[#60716c]">Your Guide will recommend the explanation language that seems most useful for this target. You can change that recommendation from your map at any time.</p>
      </div>}

      {step === 2 && <div>
        <p className="text-sm font-semibold text-[var(--coral)]">Your first Journey</p>
        <h2 className="font-display mt-1 text-3xl">What do you want language to make possible?</h2>
        <textarea value={goal} onChange={(event) => setGoal(event.target.value)} className="mt-6 min-h-36 w-full resize-none rounded-xl border border-[#17342e30] bg-white px-4 py-3 leading-6" placeholder="I want to converse naturally with my Romanian friends and girlfriend…" />
        <p className="mt-3 text-sm leading-6 text-[#60716c]">This Journey shapes the first visible trail. It does not lock you into a course.</p>
      </div>}

      {error && <p role="alert" className="mt-5 rounded-xl bg-[#c86f5215] px-4 py-3 text-sm text-[#8d402d]">{error}</p>}
      <div className="mt-8 flex items-center justify-between gap-3">
        <button type="button" onClick={() => setStep((value) => Math.max(0, value - 1))} disabled={step === 0 || busy} className="rounded-full px-5 py-3 font-semibold disabled:opacity-0">Back</button>
        {step < 2
          ? <button type="button" onClick={() => step === 0 ? continueFromRepertoire() : targetCode ? setStep(2) : setError("Choose a target language.")} className="rounded-full bg-[var(--ink)] px-6 py-3 font-semibold text-white">Continue</button>
          : <button type="button" onClick={submit} disabled={busy || goal.trim().length < 12} className="rounded-full bg-[var(--ink)] px-6 py-3 font-semibold text-white disabled:opacity-50">{busy ? "Charting your world…" : "Create my map"}</button>}
      </div>
    </div>
  );
}
