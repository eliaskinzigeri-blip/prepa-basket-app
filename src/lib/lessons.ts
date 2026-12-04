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
  cache ??= Promise.all(LEVELS.map((l) => LOADERS[l.id]())).then(async (all) => {
    const lessons = all.flatMap((m) => m.default);
    if (import.meta.env.VITE_EDITION !== "ami") return lessons;
    // Édition ailier fort : titres et résumés réécrits pour le poste 4
    const { ETAPES_AMI } = await import("./lessonsAmi");
    const af = Object.assign({}, ...(await Promise.all(ETAPES_AMI.map((l) => l()))).map((m) => m.default)) as Record<string, { titre?: string; resume?: string }>;
    return lessons.map((l) => ({ ...l, title: af[l.id]?.titre ?? l.title, resume: af[l.id]?.resume ?? l.resume }));
  });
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

import type { Exercise, Scene } from "./practice";
const PRACTICE: (() => Promise<{ default: Record<string, Exercise[]> }>)[] = [
  () => import("../data/lessons/pratique-debutant-1.json") as never, () => import("../data/lessons/pratique-debutant-2.json") as never,
  () => import("../data/lessons/pratique-intermediaire-1.json") as never, () => import("../data/lessons/pratique-intermediaire-2.json") as never,
  () => import("../data/lessons/pratique-pro-1.json") as never, () => import("../data/lessons/pratique-pro-2.json") as never,
];
let practiceCache: Promise<Record<string, Exercise[]>> | null = null;
/** Exercices pratiques par id de leçon, chargés à la demande. */
export function loadPractice(): Promise<Record<string, Exercise[]>> {
  practiceCache ??= Promise.all(PRACTICE.map((l) => l())).then(async (all) => {
    const base: Record<string, Exercise[]> = Object.assign({}, ...all.map((m) => m.default));
    if (import.meta.env.VITE_EDITION !== "ami") return base;
    // Édition ailier fort : exercices réécrits pour le 4
    const { PRATIQUE_AMI } = await import("./lessonsAmi");
    return Object.assign(base, ...(await Promise.all(PRATIQUE_AMI.map((l) => l()))).map((m) => m.default)) as Record<string, Exercise[]>;
  });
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
export function findWord(text: string, mot: string, from = 0): number {
  const t = text.toLowerCase(), m = mot.toLowerCase();
  for (let i = t.indexOf(m, from); i >= 0; i = t.indexOf(m, i + 1)) {
    if (!isLetter(t[i - 1]) && !isLetter(t[i + m.length])) return i;
  }
  return -1;
}

/** « Aller plus loin » : une mauvaise situation liée à la leçon et comment s'en sortir. */
export interface PlusSituation { titre: string; probleme: string; sortie: string[]; conseil: string }
const PLUS: (() => Promise<{ default: Record<string, PlusSituation> }>)[] = [
  () => import("../data/lessons/plus-debutant.json") as never,
  () => import("../data/lessons/plus-intermediaire.json") as never,
  () => import("../data/lessons/plus-pro.json") as never,
];
let plusCache: Promise<Record<string, PlusSituation>> | null = null;
export function loadPlus(): Promise<Record<string, PlusSituation>> {
  plusCache ??= Promise.all(PLUS.map((l) => l())).then((all) => Object.assign({}, ...all.map((m) => m.default)));
  return plusCache;
}

const BONUS_KEY = "pb-lessons-bonus";
export function bonusSet(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(BONUS_KEY) ?? "[]") as string[]); } catch { return new Set(); }
}
export function markBonus(id: string) {
  const s = bonusSet();
  if (s.has(id)) return;
  s.add(id);
  try { localStorage.setItem(BONUS_KEY, JSON.stringify([...s])); } catch { /* sans gravité */ }
}

/** Chapitres d'un niveau : les thèmes, dans l'ordre d'apparition ; leurs unités sont les leçons. */
export function chaptersOf(lessons: Lesson[]): { theme: string; units: Lesson[] }[] {
  const out: { theme: string; units: Lesson[] }[] = [];
  for (const l of lessons) {
    const c = out.find((x) => x.theme === l.theme);
    if (c) c.units.push(l); else out.push({ theme: l.theme, units: [l] });
  }
  return out;
}


/** Un écran de leçon visuelle : une scène sur le terrain + un court texte. */
export type EtapeType = "idee" | "mecanique" | "role" | "erreur" | "retenir" | "probleme" | "sortie" | "meneur" | "pivot" | "ailier" | "autre" | "conseil";
export interface Etape { type: EtapeType; texte: string; scene: Scene }
export interface LessonVisuelle { etapes: Etape[]; schemas?: Record<string, Scene> }
const ETAPES: (() => Promise<{ default: Record<string, LessonVisuelle> }>)[] = [
  () => import("../data/lessons/etapes-debutant-1.json") as never, () => import("../data/lessons/etapes-debutant-2.json") as never,
  () => import("../data/lessons/etapes-intermediaire-1.json") as never, () => import("../data/lessons/etapes-intermediaire-2.json") as never,
  () => import("../data/lessons/etapes-pro-1.json") as never, () => import("../data/lessons/etapes-pro-2.json") as never,
];
let etapesCache: Promise<Record<string, LessonVisuelle>> | null = null;
export function loadEtapes(): Promise<Record<string, LessonVisuelle>> {
  etapesCache ??= Promise.all(ETAPES.map((l) => l())).then(async (all) => {
    const base: Record<string, LessonVisuelle> = Object.assign({}, ...all.map((m) => m.default));
    if (import.meta.env.VITE_EDITION !== "ami") return base;
    // Édition ailier fort : écrans réécrits pour le 4, schémas du vocabulaire gardés
    const { ETAPES_AMI } = await import("./lessonsAmi");
    const af = Object.assign({}, ...(await Promise.all(ETAPES_AMI.map((l) => l()))).map((m) => m.default));
    for (const id of Object.keys(af)) base[id] = { ...base[id], etapes: af[id].etapes };
    return base;
  });
  return etapesCache;
}

/** « Aller plus loin » en écrans visuels : mauvaise situation, sortie pas à pas, autres postes, conseil. */
const PLUS_ETAPES: (() => Promise<{ default: Record<string, { etapes: Etape[] }> }>)[] = [
  () => import("../data/lessons/plusetapes-debutant-1.json") as never, () => import("../data/lessons/plusetapes-debutant-2.json") as never,
  () => import("../data/lessons/plusetapes-intermediaire-1.json") as never, () => import("../data/lessons/plusetapes-intermediaire-2.json") as never,
  () => import("../data/lessons/plusetapes-pro-1.json") as never, () => import("../data/lessons/plusetapes-pro-2.json") as never,
];
let plusEtapesCache: Promise<Record<string, { etapes: Etape[] }>> | null = null;
export function loadPlusEtapes(): Promise<Record<string, { etapes: Etape[] }>> {
  plusEtapesCache ??= Promise.all(PLUS_ETAPES.map((l) => l())).then(async (all) => {
    const base: Record<string, { etapes: Etape[] }> = Object.assign({}, ...all.map((m) => m.default));
    if (import.meta.env.VITE_EDITION !== "ami") return base;
    const { PLUS_ETAPES_AMI } = await import("./lessonsAmi");
    return Object.assign(base, ...(await Promise.all(PLUS_ETAPES_AMI.map((l) => l()))).map((m) => m.default));
  });
  return plusEtapesCache;
}
