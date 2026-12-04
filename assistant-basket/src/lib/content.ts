// Leçons coach et exercices : fichiers JSON chargés à la demande, puis gardés en mémoire.
import type { CoachLesson, Exercise, ExoSchemaStep } from "./types";

const lessonFiles = import.meta.glob("../data/coach/lessons/*.json", { import: "default" }) as Record<string, () => Promise<CoachLesson>>;
const exoFiles = import.meta.glob("../data/coach/exercises/*.json", { import: "default" }) as Record<string, () => Promise<Exercise[]>>;

const ORDER = { d: 0, i: 1, p: 2 } as const;
export function lessonSort(a: string, b: string): number {
  const k = (id: string) => (ORDER[id[0] as keyof typeof ORDER] ?? 9) * 1000 + Number(id.slice(1));
  return k(a) - k(b);
}
const idOf = (path: string) => path.split("/").pop()!.replace(".json", "");

let lessonsP: Promise<CoachLesson[]> | null = null;
export function loadLessons(): Promise<CoachLesson[]> {
  lessonsP ??= Promise.all(Object.entries(lessonFiles).map(([, f]) => f())).then((l) => l.sort((a, b) => lessonSort(a.id, b.id)));
  return lessonsP;
}

let exosP: Promise<Exercise[]> | null = null;
export function loadExercises(): Promise<Exercise[]> {
  exosP ??= Promise.all(Object.entries(exoFiles).map(([, f]) => f())).then((all) => all.flat());
  return exosP;
}

export async function loadExercisesOf(lessonId: string): Promise<Exercise[]> {
  const entry = Object.entries(exoFiles).find(([p]) => idOf(p) === lessonId);
  return entry ? entry[1]() : [];
}

export const LEVEL_LABEL = { debutant: "Débutant", intermediaire: "Intermédiaire", pro: "Pro" } as const;
export const DIFF_LABEL = { facile: "Facile", normal: "Normal", difficile: "Difficile" } as const;
export const TYPE_LABEL = { analytique: "Analytique", situation: "Situation", jeu_reduit: "Jeu réduit", match_a_theme: "Match à thème" } as const;
export const POSTE_LABEL: Record<string, string> = { meneur: "Meneur", arriere: "Arrière", ailier: "Ailier", ailier_fort: "Ailier fort", pivot: "Pivot" };

const sceneFilesEx = import.meta.glob("../data/coach/exercise-scenes/*.json", { import: "default" }) as Record<string, () => Promise<Record<string, ExoSchemaStep[]>>>;
/** Schémas de terrain des exercices d'une leçon (vide tant qu'ils ne sont pas produits). */
export async function loadExerciseSchemas(lessonId: string): Promise<Record<string, ExoSchemaStep[]>> {
  const entry = Object.entries(sceneFilesEx).find(([p]) => idOf(p) === lessonId);
  return entry ? entry[1]() : {};
}
