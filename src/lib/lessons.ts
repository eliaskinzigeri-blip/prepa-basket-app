// Leçons stratégiques : types, niveaux et accès aux données (JSON chargés à la demande).
import type { Position } from "./types";

export type LessonLevel = "debutant" | "intermediaire" | "pro";

export interface Lesson {
  id: string;
  level: LessonLevel;
  /** Thème de regroupement dans la liste (ex. « Écrans », « Défense de zone »). */
  theme: string;
  title: string;
  resume: string;
  sections: { titre: string; texte: string }[];
  /** Ce que la leçon change pour chaque poste ; `arriere` est toujours présent. */
  postes: Partial<Record<Position, string>> & { arriere: string };
  erreurs: string[];
  retenir: string[];
}

export const LEVELS: { id: LessonLevel; label: string; sub: string }[] = [
  { id: "debutant", label: "Débutant", sub: "Les bases de la stratégie" },
  { id: "intermediaire", label: "Intermédiaire", sub: "Écrans, coupes, lectures" },
  { id: "pro", label: "Pro", sub: "Systèmes et manipulation" },
];

export const POSTE_LABEL: Record<Position, string> = {
  meneur: "Meneur", arriere: "Arrière", ailier: "Ailier", ailier_fort: "Ailier fort", pivot: "Pivot",
};

const LOADERS: Record<LessonLevel, () => Promise<{ default: Lesson[] }>> = {
  debutant: () => import("../data/lessons/debutant.json") as Promise<{ default: Lesson[] }>,
  intermediaire: () => import("../data/lessons/intermediaire.json") as Promise<{ default: Lesson[] }>,
  pro: () => import("../data/lessons/pro.json") as Promise<{ default: Lesson[] }>,
};

let cache: Promise<Lesson[]> | null = null;
/** Toutes les leçons, dans l'ordre débutant → pro. */
export function loadLessons(): Promise<Lesson[]> {
  cache ??= Promise.all(LEVELS.map((l) => LOADERS[l.id]())).then((all) => all.flatMap((m) => m.default));
  return cache;
}

const KEY = "pb-lessons-read";
export function readSet(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(KEY) ?? "[]") as string[]); } catch { return new Set(); }
}
export function markRead(id: string) {
  const s = readSet();
  if (s.has(id)) return;
  s.add(id);
  try { localStorage.setItem(KEY, JSON.stringify([...s])); } catch { /* stockage plein ou refusé : sans gravité */ }
}

import type { Exercise } from "./practice";
const PRACTICE: (() => Promise<{ default: Record<string, Exercise[]> }>)[] = [
  () => import("../data/lessons/pratique-debutant-1.json") as never, () => import("../data/lessons/pratique-debutant-2.json") as never,
  () => import("../data/lessons/pratique-intermediaire-1.json") as never, () => import("../data/lessons/pratique-intermediaire-2.json") as never,
  () => import("../data/lessons/pratique-pro-1.json") as never, () => import("../data/lessons/pratique-pro-2.json") as never,
];
let practiceCache: Promise<Record<string, Exercise[]>> | null = null;
/** Exercices pratiques par id de leçon, chargés à la demande. */
export function loadPractice(): Promise<Record<string, Exercise[]>> {
  practiceCache ??= Promise.all(PRACTICE.map((l) => l())).then((all) => Object.assign({}, ...all.map((m) => m.default)));
  return practiceCache;
}

export interface VocabEntry { mot: string; definition: string; situation: string }
const VOCAB: (() => Promise<{ default: Record<string, VocabEntry[]> }>)[] = [
  () => import("../data/lessons/vocab-debutant.json") as never,
  () => import("../data/lessons/vocab-intermediaire.json") as never,
  () => import("../data/lessons/vocab-pro.json") as never,
];
let vocabCache: Promise<Record<string, VocabEntry[]>> | null = null;
/** Vocabulaire difficile par id de leçon (définition courte + situation explicative), chargé à la demande. */
export function loadVocab(): Promise<Record<string, VocabEntry[]>> {
  vocabCache ??= Promise.all(VOCAB.map((l) => l())).then((all) => Object.assign({}, ...all.map((m) => m.default)));
  return vocabCache;
}

const isLetter = (c: string | undefined) => c !== undefined && /[\p{L}\p{N}]/u.test(c);
/** Position de la première occurrence de `mot` comme mot entier (sans lookbehind, pour les anciens iOS). */
export function findWord(text: string, mot: string): number {
  const t = text.toLowerCase(), m = mot.toLowerCase();
  for (let i = t.indexOf(m); i >= 0; i = t.indexOf(m, i + 1)) {
    if (!isLetter(t[i - 1]) && !isLetter(t[i + m.length])) return i;
  }
  return -1;
}
