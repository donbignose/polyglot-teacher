import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { parse } from "yaml";
import type { VerifiedReferenceNote } from "@/domain/learning-map/types";
import { evalDocumentSchema, linguisticCaseSchema, type EvalDocument, type EvalScenario } from "./contracts";

async function yamlFiles(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map((entry) => {
    const resolved = path.join(directory, entry.name);
    if (entry.isDirectory()) return yamlFiles(resolved);
    return entry.isFile() && /\.ya?ml$/i.test(entry.name) ? [resolved] : [];
  }));
  return nested.flat();
}

export async function loadEvalDocuments(directory: string): Promise<Array<{ path: string; document: EvalDocument }>> {
  const files = (await yamlFiles(directory)).sort();
  const loaded = await Promise.all(files.map(async (file) => ({ path: file, document: evalDocumentSchema.parse(parse(await readFile(file, "utf8"))) })));
  const ids = new Set<string>();
  for (const item of loaded) {
    if (ids.has(item.document.id)) throw new Error(`Duplicate eval id ${item.document.id}.`);
    ids.add(item.document.id);
    if (path.basename(item.path, path.extname(item.path)) !== item.document.id) throw new Error(`Eval filename must match id ${item.document.id}: ${item.path}`);
  }
  for (const item of loaded) {
    if (!("role" in item.document)) continue;
    for (const referenceId of item.document.input.referenceCaseIds) {
      const referenced = loaded.find(({ document }) => document.id === referenceId)?.document;
      if (!referenced || !linguisticCaseSchema.safeParse(referenced).success) {
        throw new Error(`Eval scenario ${item.document.id} references missing linguistic case ${referenceId}.`);
      }
    }
  }
  return loaded;
}

export function referencesForScenario(
  scenario: EvalScenario,
  documents: Array<{ document: EvalDocument }>,
): VerifiedReferenceNote[] {
  return scenario.input.referenceCaseIds.map((referenceId) => {
    const parsed = linguisticCaseSchema.safeParse(documents.find(({ document }) => document.id === referenceId)?.document);
    if (!parsed.success) throw new Error(`Eval scenario ${scenario.id} references missing linguistic case ${referenceId}.`);
    const [claim, source = parsed.data.reference] = parsed.data.reference.split(/\bSources?:/u, 2);
    return {
      id: parsed.data.id,
      languages: parsed.data.languages,
      category: parsed.data.category,
      claim: claim.trim(),
      source: source.trim(),
      verificationStatus: parsed.data.verification_status,
      nativeReview: parsed.data.native_review,
    };
  });
}
