import type { LessonLevel } from "./types";

/** Niveau de l'équipe (1 à 5) déduit du libellé de la compétition FFBB. */
export function levelFromCompetition(competition: string | null | undefined): { score: number; label: string } {
  const c = (competition ?? "").toLowerCase();
  if (!c) return { score: 2, label: "Niveau non précisé" };
  let score = 2;
  if (/nationale|championnat de france|\bnm\d|\bnf\d|\belite\b|élite masc|élite fém/.test(c) && !/départ/.test(c)) score = 5;
  else if (/pr[ée]\s?-?\s?nationale/.test(c)) score = 4;
  else if (/pr[ée]\s?-?\s?r[ée]gion/.test(c)) score = 3;
  else if (/r[ée]gion/.test(c)) score = 4;
  else if (/d[ée]partement/.test(c)) {
    const div = /division\s*(\d)/.exec(c)?.[1];
    score = div ? (Number(div) <= 1 ? 2 : 1) : 2;
    if (/excellence|[ée]lite/.test(c)) score = 3;
  }
  const label = ["", "Départemental (débutant)", "Départemental", "Pré-régional", "Régional", "National"][score];
  return { score, label };
}

export function categoryFromLabel(label: string | null | undefined): string | null {
  return /U\s?\d{1,2}\b/i.exec(label ?? "")?.[0].replace(/\s/g, "").toUpperCase() ?? (/senior/i.test(label ?? "") ? "Seniors" : null);
}

/** Niveau de leçons conseillé pour un niveau d'équipe. */
export function lessonLevelFor(score: number): LessonLevel {
  return score <= 2 ? "debutant" : score === 3 ? "intermediaire" : "pro";
}

export const OBJECTIVES: { id: string; label: string; keywords: string[] }[] = [
  { id: "attaque", label: "Attaque collective", keywords: ["attaque", "offensif"] },
  { id: "defense", label: "Défense", keywords: ["défense", "defens", "aide"] },
  { id: "transition", label: "Transition et contre-attaque", keywords: ["transition"] },
  { id: "ecrans", label: "Écrans et coupes", keywords: ["écran", "coupe", "mouvement"] },
  { id: "zones", label: "Jouer contre les zones", keywords: ["zone"] },
  { id: "lecture", label: "Règles et lecture du jeu", keywords: ["règle", "situation", "lecture"] },
  { id: "match", label: "Gestion de match et rôles", keywords: ["gestion", "manipulation", "poste", "rôle"] },
];

export function themeMatchesObjectives(theme: string, objectiveIds: string[]): boolean {
  const t = theme.toLowerCase();
  return OBJECTIVES.filter((o) => objectiveIds.includes(o.id)).some((o) => o.keywords.some((k) => t.includes(k)));
}
