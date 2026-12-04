export type LessonLevel = "debutant" | "intermediaire" | "pro";
export type Difficulty = "facile" | "normal" | "difficile";
export type ExoType = "analytique" | "situation" | "jeu_reduit" | "match_a_theme";
export type Feedback = "compris" | "moyen" | "difficile";

export interface CoachLesson {
  id: string; level: LessonLevel; theme: string; title: string; resume: string; objectif_equipe: string;
  sections: { titre: string; texte: string }[];
  vue_terrain: { temps: string; attaque: string; defense: string; regard_du_coach: string }[];
  roles: Record<string, string>;
  points_observation: string[];
  erreurs: { erreur: string; cause: string; correction_coach: string }[];
  retenir: string[];
  quiz: { question: string; options: string[]; bonne: number; explication: string }[];
  indicateurs_match: string[];
  duree_presentation_min: number;
}

export interface Exercise {
  id: string; lesson_id: string; difficulte: Difficulty; type: ExoType; titre: string; resume: string; duree_min: number;
  effectif: { min: number; ideal: number; max: number }; categories: string[]; materiel: string[]; organisation: string;
  deroulement: { etape: string; duree_min: number; description: string }[];
  consignes_coach: string[]; regles_et_score: string; criteres_reussite: string[]; erreurs_frequentes: string[];
  adaptation_effectif: { moins_de_joueurs: string; plus_de_joueurs: string };
  variante_plus_facile: string; variante_plus_difficile: string; progression: string;
}

/** Créneau d'entraînement : day 0 = lundi … 6 = dimanche. */
export interface Slot { day: number; start: string; duration: number }

export interface MatchInfo {
  external_id: string; date: string; start_min: number | null; opponent: string; home: boolean;
  venue: string | null; competition: string | null; score: { us?: number; them?: number };
}

export interface Team {
  id: string; name: string; category: string | null; division: string | null; level_score: number;
  club: { id: string; name: string; city?: string } | null; ffbb_team: { id: string; label: string } | null;
  matches: MatchInfo[]; players: number; objectives: string[]; objectives_note: string | null;
  trainings: Slot[]; ffbb_synced_at: string | null;
}

export interface ExerciseLog { id: string; exercise_id: string; lesson_id: string; feedback: Feedback; note: string | null; done_at: string }

export interface PlanBlock {
  kind: "echauffement" | "theorie" | "exercice" | "match" | "retour";
  title: string; duration: number; note?: string; exerciseId?: string; lessonId?: string;
  /** Conseillé mais pas obligatoire : à écourter ou sauter si la séance est trop chargée. */
  optional?: boolean;
}
export interface Plan {
  id?: string; plan_date: string; duration_min: number; title: string; focus_lesson_ids: string[]; blocks: PlanBlock[]; done?: boolean;
}

/** Schéma de terrain d'un exercice : une ou plusieurs étapes (installation, puis déroulé). */
export interface ExoSchemaStep { legende: string; scene: import("./scene").Scene }
