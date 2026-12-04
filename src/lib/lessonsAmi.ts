// Leçons réécrites pour un AILIER FORT (n°4) : édition « ami » (APK Android) seulement.
// Ce module n'est importé que derrière le test de compilation VITE_EDITION === "ami" : les autres éditions
// (site, IPA) ne l'embarquent pas.
import type { Etape, LessonVisuelle } from "./lessons";

export interface EtapesAmi { [id: string]: { titre: string; resume: string; etapes: Etape[] } }

export const ETAPES_AMI: (() => Promise<{ default: EtapesAmi }>)[] = [
  () => import("../data/lessons/af-etapes-debutant-1.json") as never, () => import("../data/lessons/af-etapes-debutant-2.json") as never,
  () => import("../data/lessons/af-etapes-intermediaire-1.json") as never, () => import("../data/lessons/af-etapes-intermediaire-2.json") as never,
  () => import("../data/lessons/af-etapes-pro-1.json") as never, () => import("../data/lessons/af-etapes-pro-2.json") as never,
];

export const PLUS_ETAPES_AMI: (() => Promise<{ default: Record<string, { etapes: Etape[] }> }>)[] = [
  () => import("../data/lessons/af-plusetapes-debutant-1.json") as never, () => import("../data/lessons/af-plusetapes-debutant-2.json") as never,
  () => import("../data/lessons/af-plusetapes-intermediaire-1.json") as never, () => import("../data/lessons/af-plusetapes-intermediaire-2.json") as never,
  () => import("../data/lessons/af-plusetapes-pro-1.json") as never, () => import("../data/lessons/af-plusetapes-pro-2.json") as never,
];

export const PRATIQUE_AMI: (() => Promise<{ default: Record<string, unknown[]> }>)[] = [
  () => import("../data/lessons/af-pratique-debutant-1.json") as never, () => import("../data/lessons/af-pratique-debutant-2.json") as never,
  () => import("../data/lessons/af-pratique-intermediaire-1.json") as never, () => import("../data/lessons/af-pratique-intermediaire-2.json") as never,
  () => import("../data/lessons/af-pratique-pro-1.json") as never, () => import("../data/lessons/af-pratique-pro-2.json") as never,
];

export type { LessonVisuelle };
