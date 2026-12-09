// Remplacement d'un exercice de la séance avec l'IA : le coach dit ce qu'il veut, l'IA choisit parmi les exercices proposés.
import { supabase } from "./supabase";
import type { Exercise } from "./types";

export interface ExoMsg { role: "user" | "assistant"; content: string }
export interface ExoChoice { id: string; raison: string }
export interface ExoAnswer { reply: string; choices: ExoChoice[] }

/** Ligne courte envoyée à l'IA pour chaque exercice (l'application affiche ensuite l'exercice complet). */
export const indexLine = (e: Exercise) => ({ id: e.id, titre: e.titre, type: e.type, difficulte: e.difficulte, duree_min: e.duree_min, resume: e.resume.slice(0, 45) });

/** Garde seulement les propositions qui existent vraiment dans la liste (jamais plus de 3, sans doublon). */
export function keepKnownChoices(raw: unknown, known: Set<string>): ExoChoice[] {
  if (!Array.isArray(raw)) return [];
  const out: ExoChoice[] = [];
  for (const c of raw) {
    const id = String((c as { id?: unknown })?.id ?? "");
    if (known.has(id) && !out.some((o) => o.id === id)) out.push({ id, raison: String((c as { raison?: unknown }).raison ?? "").slice(0, 220) });
    if (out.length === 3) break;
  }
  return out;
}

export async function askReplace(current: Exercise, candidates: Exercise[], messages: ExoMsg[]): Promise<ExoAnswer> {
  const { data, error } = await supabase.functions.invoke("ab-coach", {
    body: { action: "replace_exercise", current: indexLine(current), candidates: candidates.map(indexLine), messages },
  });
  if (error || data?.error) {
    let detail = data?.error ?? "";
    const ctx = (error as { context?: Response } | null)?.context;
    if (!detail && ctx && typeof ctx.json === "function") { const j = await ctx.json().catch(() => null); detail = [j?.error, j?.detail].filter(Boolean).join(" — "); }
    throw new Error(detail || (error as Error | null)?.message || "Le service d'IA ne répond pas.");
  }
  return { reply: String(data.reply ?? ""), choices: keepKnownChoices(data.choices, new Set(candidates.map((c) => c.id))) };
}
