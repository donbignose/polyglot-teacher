"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { LanguageLevel } from "@/domain/learning-map/types";

type Language = { code: string; name: string; level: LanguageLevel };

export function ExplanationLanguageControl({ current, repertoire }: { current: string; repertoire: Language[] }) {
  const router = useRouter();
  const [value, setValue] = useState(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const choices = repertoire.filter((language) => language.level !== "new");

  async function change(languageCode: string) {
    const previous = value;
    setValue(languageCode); setBusy(true); setError("");
    const response = await fetch("/api/map/explanation-language", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ languageCode }),
    });
    const body = await response.json();
    if (!response.ok) { setValue(previous); setError(body.error ?? "Could not change language."); }
    else router.refresh();
    setBusy(false);
  }

  return <div className="mt-6 rounded-xl bg-[#eadfbe70] p-4">
    <label className="text-sm font-semibold">Guide explanations
      <select aria-label="Guide explanation language" value={value} disabled={busy} onChange={(event) => change(event.target.value)} className="mt-2 w-full rounded-lg border border-[#17342e25] bg-white px-3 py-2">
        {choices.map((language) => <option key={language.code} value={language.code}>{language.name}</option>)}
      </select>
    </label>
    <p className="mt-2 text-xs leading-5 text-[#63736e]">Recommended from your repertoire. You remain in control.</p>
    {error && <p className="mt-2 text-xs text-[var(--coral)]">{error}</p>}
  </div>;
}
