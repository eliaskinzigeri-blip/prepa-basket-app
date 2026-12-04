// Planificateur d'entraînement : choisit les leçons à travailler et les exercices, selon le temps du créneau,
// les leçons vues, les axes d'amélioration du coach et ses retours sur les exercices déjà faits.
import { lessonLevelFor, themeMatchesObjectives } from "./level";
import type { CoachLesson, Difficulty, Exercise, ExerciseLog, Plan, PlanBlock, Slot, Team } from "./types";

const TIERS: Difficulty[] = ["facile", "normal", "difficile"];
const TYPE_ORDER = { analytique: 0, situation: 1, jeu_reduit: 2, match_a_theme: 3 } as const;

export const pad = (n: number) => String(n).padStart(2, "0");
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Lundi = 0 … dimanche = 6. */
export const dayIndex = (d: Date) => (d.getDay() + 6) % 7;

/** Prochaines séances à venir selon les créneaux hebdomadaires. */
export function upcomingSessions(slots: Slot[], from: Date, count: number): { date: string; slot: Slot }[] {
  const out: { date: string; slot: Slot }[] = [];
  for (let i = 0; i < 60 && out.length < count; i++) {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    for (const slot of slots.filter((s) => s.day === dayIndex(d)).sort((a, b) => a.start.localeCompare(b.start))) {
      const [h, m] = slot.start.split(":").map(Number);
      if (i === 0 && h * 60 + m + slot.duration <= from.getHours() * 60 + from.getMinutes()) continue;
      out.push({ date: isoDate(d), slot });
    }
  }
  return out.slice(0, count);
}

/** Difficulté visée pour une leçon, d'après les retours du coach (le plus récent d'abord). */
export function targetTier(lessonExos: Exercise[], logs: ExerciseLog[], levelScore: number): Difficulty {
  const ids = new Set(lessonExos.map((e) => e.id));
  const mine = logs.filter((l) => ids.has(l.exercise_id)).sort((a, b) => b.done_at.localeCompare(a.done_at));
  if (!mine.length) return levelScore >= 3 ? "normal" : "facile";
  const last = mine[0];
  const tier = lessonExos.find((e) => e.id === last.exercise_id)?.difficulte ?? "facile";
  const i = TIERS.indexOf(tier);
  if (last.feedback === "difficile") return TIERS[Math.max(0, i - 1)];
  if (last.feedback === "moyen") return tier;
  return TIERS[Math.min(2, i + 1)];
}

function lessonScore(l: CoachLesson, exos: Exercise[], team: Team, logs: ExerciseLog[], seen: Set<string>): number {
  let s = 0;
  if (themeMatchesObjectives(l.theme, team.objectives)) s += 3;
  if (seen.has(l.id)) s += 2;
  if (l.level === lessonLevelFor(team.level_score)) s += 1;
  const ids = new Set(exos.map((e) => e.id));
  const mine = logs.filter((x) => ids.has(x.exercise_id));
  s += mine.filter((x) => x.feedback !== "compris").length * 1.5;
  const done = new Set(mine.map((x) => x.exercise_id)).size;
  if (done >= exos.length && mine.every((x) => x.feedback === "compris")) s -= 4;
  return s;
}

const WARMUP = "Échauffement progressif : mobilité, courses, puis passes en mouvement avec ballon (jeu à thème léger lié à la séance).";

export interface PlanInput { team: Team; slot: Slot; date: string; lessons: CoachLesson[]; exercises: Exercise[]; seen: Set<string>; logs: ExerciseLog[] }

export function buildPlan({ team, slot, date, lessons, exercises, seen, logs }: PlanInput): Plan {
  const byLesson = new Map<string, Exercise[]>();
  for (const e of exercises) byLesson.set(e.lesson_id, [...(byLesson.get(e.lesson_id) ?? []), e]);
  const usable = lessons.filter((l) => (byLesson.get(l.id)?.length ?? 0) > 0);
  const seenUsable = usable.filter((l) => seen.has(l.id));
  const pool = seenUsable.length ? seenUsable : usable.filter((l) => l.level === lessonLevelFor(team.level_score));
  const ranked = [...(pool.length ? pool : usable)].sort((a, b) => lessonScore(b, byLesson.get(b.id)!, team, logs, seen) - lessonScore(a, byLesson.get(a.id)!, team, logs, seen));

  const warm = Math.min(10, Math.max(5, Math.round(slot.duration * 0.12)));
  const cool = slot.duration >= 60 ? 5 : 3;
  const blocks: PlanBlock[] = [{ kind: "echauffement", title: "Échauffement", duration: warm, note: WARMUP }];
  let budget = slot.duration - warm - cool;
  const focus: CoachLesson[] = [];
  const nFocus = slot.duration >= 90 ? 2 : 1;

  for (const l of ranked) {
    if (focus.length >= nFocus || budget < 8) break;
    const exos = byLesson.get(l.id)!;
    const lessonBudget = Math.floor(focus.length === nFocus - 1 ? budget : budget / (nFocus - focus.length));
    let left = lessonBudget;
    if (!seen.has(l.id)) {
      const t = Math.min(l.duree_presentation_min || 8, 10, Math.max(5, Math.floor(left / 4)));
      blocks.push({ kind: "theorie", title: `Présente la leçon « ${l.title} »`, duration: t, lessonId: l.id, note: l.resume });
      left -= t;
    }
    const tier = targetTier(exos, logs, team.level_score);
    const doneIds = new Set(logs.map((x) => x.exercise_id));
    const dist = (e: Exercise) => Math.abs(TIERS.indexOf(e.difficulte) - TIERS.indexOf(tier));
    const cand = [...exos].sort((a, b) => dist(a) - dist(b) || Number(doneIds.has(a.id)) - Number(doneIds.has(b.id)) || TYPE_ORDER[a.type] - TYPE_ORDER[b.type]);
    const chosen: Exercise[] = [];
    for (const e of cand) {
      if (e.duree_min <= left - (chosen.length ? 0 : 0) && dist(e) <= 1) { chosen.push(e); left -= e.duree_min; }
      if (left < 6) break;
    }
    if (!chosen.length) { const e = cand.find((x) => x.duree_min <= left) ?? cand[0]; if (e) { chosen.push(e); left -= e.duree_min; } }
    chosen.sort((a, b) => TYPE_ORDER[a.type] - TYPE_ORDER[b.type]);
    for (const e of chosen) {
      const adapt = team.players < e.effectif.min ? e.adaptation_effectif.moins_de_joueurs : team.players > e.effectif.max ? e.adaptation_effectif.plus_de_joueurs : undefined;
      blocks.push({ kind: "exercice", title: e.titre, duration: e.duree_min, exerciseId: e.id, lessonId: l.id, note: adapt ? `Avec ${team.players} joueurs : ${adapt}` : e.resume });
    }
    budget -= lessonBudget - left;
    focus.push(l);
  }
  blocks.push({ kind: "retour", title: "Retour au calme et bilan", duration: cool, note: "Étirements, une question à l'équipe sur la notion du jour, puis note le retour sur chaque exercice dans l'app." });
  const total = blocks.reduce((s, b) => s + b.duration, 0);
  if (total < slot.duration) { const ex = [...blocks].reverse().find((b) => b.kind === "exercice"); if (ex) ex.duration += Math.min(slot.duration - total, 5); }
  return {
    plan_date: date, duration_min: slot.duration,
    title: focus.length ? `Séance : ${focus.map((f) => f.title).join(" + ")}` : "Séance libre",
    focus_lesson_ids: focus.map((f) => f.id), blocks,
  };
}

/** Remplace l'exercice d'un bloc par un exercice de la même leçon, un cran plus facile ou plus difficile. */
export function swapExercise(plan: Plan, blockIndex: number, direction: -1 | 1, exercises: Exercise[], players: number): Plan | null {
  const b = plan.blocks[blockIndex];
  if (!b || b.kind !== "exercice" || !b.exerciseId || !b.lessonId) return null;
  const sibs = exercises.filter((e) => e.lesson_id === b.lessonId);
  const cur = sibs.find((e) => e.id === b.exerciseId);
  if (!cur) return null;
  const tier = TIERS.indexOf(cur.difficulte) + direction;
  if (tier < 0 || tier > 2) return null;
  const used = new Set(plan.blocks.map((x) => x.exerciseId));
  const slack = plan.duration_min - plan.blocks.reduce((t, x) => t + x.duration, 0) + b.duration;
  const cands = sibs.filter((e) => e.difficulte === TIERS[tier] && !used.has(e.id) && e.duree_min <= slack);
  const next = cands.sort((a, c) => Math.abs(a.duree_min - b.duration) - Math.abs(c.duree_min - b.duration))[0];
  if (!next) return null;
  const adapt = players < next.effectif.min ? next.adaptation_effectif.moins_de_joueurs : players > next.effectif.max ? next.adaptation_effectif.plus_de_joueurs : undefined;
  const blocks = plan.blocks.map((x, i) => (i === blockIndex ? { ...x, title: next.titre, duration: next.duree_min, exerciseId: next.id, note: adapt ? `Avec ${players} joueurs : ${adapt}` : next.resume } : x));
  return { ...plan, blocks };
}
