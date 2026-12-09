import { describe, expect, it } from "vitest";
import { buildPlan, replaceCandidates, replaceExercise, swapExercise, targetTier, upcomingSessions } from "./planner";
import type { CoachLesson, Exercise, ExerciseLog, Team } from "./types";

const lesson = (id: string, theme = "Attaque"): CoachLesson => ({ id, level: "debutant", theme, title: `Leçon ${id}`, resume: "r", objectif_equipe: "o", sections: [], vue_terrain: [], roles: {}, points_observation: [], erreurs: [], retenir: [], quiz: [], indicateurs_match: [], duree_presentation_min: 8 });
const exo = (lid: string, n: number, difficulte: Exercise["difficulte"], type: Exercise["type"], duree = 10): Exercise => ({
  id: `${lid}-e${n}`, lesson_id: lid, difficulte, type, titre: `Exo ${lid}-${n}`, resume: "r", duree_min: duree, effectif: { min: 6, ideal: 10, max: 14 }, categories: ["U13", "U15"], materiel: [], organisation: "", deroulement: [],
  consignes_coach: [], regles_et_score: "", criteres_reussite: [], erreurs_frequentes: [], adaptation_effectif: { moins_de_joueurs: "moins", plus_de_joueurs: "plus" }, variante_plus_facile: "", variante_plus_difficile: "", progression: "",
});
const exosOf = (lid: string) => [exo(lid, 1, "facile", "analytique", 8), exo(lid, 2, "facile", "jeu_reduit", 10), exo(lid, 3, "normal", "situation", 12), exo(lid, 4, "normal", "jeu_reduit", 12), exo(lid, 5, "difficile", "jeu_reduit", 14), exo(lid, 6, "difficile", "match_a_theme", 18)];
const team: Team = { id: "t", name: "U15", category: "U15", division: null, level_score: 1, club: null, ffbb_team: null, matches: [], players: 10, objectives: [], objectives_note: null, trainings: [], ffbb_synced_at: null };
const slot = { day: 1, start: "18:00", duration: 90 };
const lessons = [lesson("d01"), lesson("d02", "Défense")];
const exercises = [...exosOf("d01"), ...exosOf("d02")];

describe("planificateur", () => {
  it("ne dépasse jamais la durée du créneau et garde échauffement + retour au calme", () => {
    for (const duration of [45, 60, 90, 120]) {
      const p = buildPlan({ team, slot: { ...slot, duration }, date: "2026-12-08", lessons, exercises, seen: new Set(["d01"]), logs: [] });
      expect(p.blocks.reduce((s, b) => s + b.duration, 0)).toBeLessThanOrEqual(duration);
      expect(p.blocks[0].kind).toBe("echauffement");
      expect(p.blocks.at(-1)!.kind).toBe("retour");
    }
  });
  it("travaille les leçons vues et propose la présentation d'une leçon non vue", () => {
    const seen = buildPlan({ team, slot, date: "2026-12-08", lessons, exercises, seen: new Set(["d02"]), logs: [] });
    expect(seen.focus_lesson_ids[0]).toBe("d02");
    expect(seen.blocks.some((b) => b.kind === "theorie")).toBe(false);
    const none = buildPlan({ team, slot, date: "2026-12-08", lessons, exercises, seen: new Set(), logs: [] });
    expect(none.blocks.some((b) => b.kind === "theorie")).toBe(true);
  });
  it("favorise l'axe choisi par le coach", () => {
    const p = buildPlan({ team: { ...team, objectives: ["defense"] }, slot: { ...slot, duration: 60 }, date: "2026-12-08", lessons, exercises, seen: new Set(["d01", "d02"]), logs: [] });
    expect(p.focus_lesson_ids[0]).toBe("d02");
  });
  it("adapte la difficulté aux retours du coach", () => {
    const e = exosOf("d01");
    const log = (id: string, feedback: ExerciseLog["feedback"], at: string): ExerciseLog => ({ id: at, exercise_id: id, lesson_id: "d01", feedback, note: null, done_at: at });
    expect(targetTier(e, [], 1)).toBe("facile");
    expect(targetTier(e, [log("d01-e1", "compris", "2026-01-02")], 1)).toBe("normal");
    expect(targetTier(e, [log("d01-e3", "difficile", "2026-01-02")], 1)).toBe("facile");
    expect(targetTier(e, [log("d01-e3", "moyen", "2026-01-02")], 1)).toBe("normal");
  });
  it("adapte au nombre de joueurs", () => {
    const p = buildPlan({ team: { ...team, players: 4 }, slot, date: "2026-12-08", lessons, exercises, seen: new Set(["d01"]), logs: [] });
    expect(p.blocks.some((b) => b.note?.startsWith("Avec 4 joueurs"))).toBe(true);
  });
  it("liste les prochaines séances", () => {
    const s = upcomingSessions([{ day: 1, start: "18:00", duration: 90 }, { day: 4, start: "19:00", duration: 90 }], new Date(2026, 11, 7, 10), 3);
    expect(s.map((x) => x.date)).toEqual(["2026-12-08", "2026-12-11", "2026-12-15"]);
  });
  it("remplace un exercice par un cran plus facile ou plus difficile, sans dépasser le créneau", () => {
    const p = buildPlan({ team, slot, date: "2026-12-08", lessons, exercises, seen: new Set(["d01"]), logs: [] });
    const i = p.blocks.findIndex((b) => b.kind === "exercice");
    const cur = exercises.find((e) => e.id === p.blocks[i].exerciseId)!;
    const harder = swapExercise(p, i, 1, exercises, 10);
    if (cur.difficulte === "difficile") expect(harder).toBeNull();
    else {
      const nb = harder!.blocks[i];
      expect(exercises.find((e) => e.id === nb.exerciseId)!.difficulte).not.toBe(cur.difficulte);
      expect(harder!.blocks.reduce((t, b) => t + b.duration, 0)).toBeLessThanOrEqual(90);
    }
    expect(swapExercise(p, 0, 1, exercises, 10)).toBeNull();
  });
  it("U13/U15 : la séance finit par un match conseillé, avec les conditions pour marquer", () => {
    const p = buildPlan({ team, slot, date: "2026-12-08", lessons, exercises, seen: new Set(["d01"]), logs: [] });
    const m = p.blocks.at(-2)!;
    expect(m.kind).toBe("match");
    expect(m.optional).toBe(true);
    expect(m.exerciseId).toBeTruthy();
    expect(exercises.find((e) => e.id === m.exerciseId)!.type).toBe("match_a_theme");
    expect(m.duration).toBeGreaterThanOrEqual(10);
    expect(p.blocks.filter((b) => b.kind === "exercice").every((b) => exercises.find((e) => e.id === b.exerciseId)!.type !== "match_a_theme")).toBe(true);
  });
  it("séance courte ou chargée : le match reste conseillé mais peut être sauté", () => {
    const p = buildPlan({ team, slot: { ...slot, duration: 45 }, date: "2026-12-08", lessons, exercises, seen: new Set(), logs: [] });
    expect(p.blocks.some((b) => b.kind === "match" && /chargée/.test(b.note ?? ""))).toBe(true);
  });
  it("catégorie adulte : pas de match imposé", () => {
    const p = buildPlan({ team: { ...team, category: "Seniors" }, slot, date: "2026-12-08", lessons, exercises, seen: new Set(["d01"]), logs: [] });
    expect(p.blocks.some((b) => b.kind === "match")).toBe(false);
  });
  it("remplacement choisi avec l'IA : l'exercice change, la séance reste dans le créneau", () => {
    const p = buildPlan({ team, slot, date: "2026-12-08", lessons, exercises, seen: new Set(["d01", "d02"]), logs: [] });
    const i = p.blocks.findIndex((b) => b.kind === "exercice");
    const cands = replaceCandidates(p, i, exercises, lessons);
    expect(cands.length).toBeGreaterThan(0);
    expect(cands.some((c) => c.id === p.blocks[i].exerciseId)).toBe(false);
    expect(cands.every((c) => c.type !== "match_a_theme")).toBe(true);
    const next = cands.find((c) => c.lesson_id !== p.blocks[i].lessonId) ?? cands[0];
    const np = replaceExercise(p, i, next, 10)!;
    expect(np.blocks[i].exerciseId).toBe(next.id);
    expect(np.blocks[i].lessonId).toBe(next.lesson_id);
    expect(np.blocks.reduce((t, b) => t + b.duration, 0)).toBeLessThanOrEqual(90);
    expect(replaceExercise(p, 0, next, 10)).toBeNull();
  });
  it("remplacement d'un bloc match : seulement des matchs à thème", () => {
    const p = buildPlan({ team, slot, date: "2026-12-08", lessons, exercises, seen: new Set(["d01"]), logs: [] });
    const i = p.blocks.findIndex((b) => b.kind === "match");
    expect(replaceCandidates(p, i, exercises, lessons).every((c) => c.type === "match_a_theme")).toBe(true);
  });
});
