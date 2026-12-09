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

/** U9 à U15 : la séance se termine par un match à conditions (conseillé, jamais imposé). */
export const isYouth = (category: string | null) => /U\s?(9|1[0-5])\b/i.test(category ?? "");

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
  const youth = isYouth(team.category) && slot.duration >= 40;
  const matchMin = youth ? Math.min(20, Math.max(10, Math.round(slot.duration * 0.2))) : 0;
  let budget = slot.duration - warm - cool - matchMin;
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
    const cand = [...exos].filter((e) => !youth || e.type !== "match_a_theme").sort((a, b) => dist(a) - dist(b) || Number(doneIds.has(a.id)) - Number(doneIds.has(b.id)) || TYPE_ORDER[a.type] - TYPE_ORDER[b.type]);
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
  if (youth) {
    const usedIds = new Set(blocks.map((b) => b.exerciseId));
    let pick: Exercise | undefined; let pickLesson: CoachLesson | undefined;
    for (const l of focus) {
      const exos = byLesson.get(l.id)!.filter((e) => e.type === "match_a_theme" && !usedIds.has(e.id));
      if (!exos.length) continue;
      const tier = targetTier(byLesson.get(l.id)!, logs, team.level_score);
      const e = [...exos].sort((a, b) => Math.abs(TIERS.indexOf(a.difficulte) - TIERS.indexOf(tier)) - Math.abs(TIERS.indexOf(b.difficulte) - TIERS.indexOf(tier)))[0];
      pick = e; pickLesson = l; break;
    }
    const tight = slot.duration < 60 || blocks.some((b) => b.kind === "theorie");
    const advice = tight ? "Conseillé, mais la séance est chargée : écourte-le ou saute-le si le temps manque." : "Conseillé pour finir la séance : les joueurs remettent en jeu ce qu'ils viennent de travailler.";
    const free = Math.max(0, budget) ;
    const duration = matchMin + free;
    blocks.push(pick && pickLesson
      ? { kind: "match", title: pick.titre, duration, exerciseId: pick.id, lessonId: pickLesson.id, optional: true, note: `${advice} Pour marquer : ${pick.regles_et_score}` }
      : { kind: "match", title: "Match à thème", duration, optional: true, note: `${advice} Joue en 5 contre 5 avec une condition liée à la séance : un panier ne compte que si l'équipe a réussi la notion du jour (ex. 2 passes avant de tirer, ou un panier marqué après un écran).` });
    budget = 0;
  }
  blocks.push({ kind: "retour", title: "Retour au calme et bilan", duration: cool, note: "Étirements, une question à l'équipe sur la notion du jour, puis note le retour sur chaque exercice dans l'app." });
  const total = blocks.reduce((s, b) => s + b.duration, 0);
  if (total < slot.duration) { const ex = [...blocks].reverse().find((b) => b.kind === "match" || b.kind === "exercice"); if (ex) ex.duration += Math.min(slot.duration - total, 5); }
  return {
    plan_date: date, duration_min: slot.duration,
    title: focus.length ? `Séance : ${focus.map((f) => f.title).join(" + ")}` : "Séance libre",
    focus_lesson_ids: focus.map((f) => f.id), blocks,
  };
}

/** Remplace l'exercice d'un bloc par un exercice de la même leçon, un cran plus facile ou plus difficile. */
export function swapExercise(plan: Plan, blockIndex: number, direction: -1 | 1, exercises: Exercise[], players: number): Plan | null {
  const b = plan.blocks[blockIndex];
  if (!b || (b.kind !== "exercice" && b.kind !== "match") || !b.exerciseId || !b.lessonId) return null;
  const sibs = exercises.filter((e) => e.lesson_id === b.lessonId && (b.kind === "match" ? e.type === "match_a_theme" : true));
  const cur = sibs.find((e) => e.id === b.exerciseId);
  if (!cur) return null;
  const tier = TIERS.indexOf(cur.difficulte) + direction;
  if (tier < 0 || tier > 2) return null;
  const used = new Set(plan.blocks.map((x) => x.exerciseId));
  const matchIdx = plan.blocks.findIndex((x) => x.kind === "match");
  const shrink = b.kind === "exercice" && matchIdx >= 0 ? Math.max(0, plan.blocks[matchIdx].duration - 10) : 0; // le match rend du temps si besoin
  const slack = plan.duration_min - plan.blocks.reduce((t, x) => t + x.duration, 0) + b.duration + shrink;
  const cands = sibs.filter((e) => e.difficulte === TIERS[tier] && !used.has(e.id) && (b.kind === "match" || e.duree_min <= slack));
  const next = cands.sort((a, c) => Math.abs(a.duree_min - b.duration) - Math.abs(c.duree_min - b.duration))[0];
  if (b.kind === "match" && !next) return null;
  if (!next) return null;
  return replaceExercise(plan, blockIndex, next, players);
}

/** Exercices que l'IA peut proposer pour remplacer le bloc : même niveau de leçon, pas déjà dans la séance, et un match à thème pour un bloc match. */
export function replaceCandidates(plan: Plan, blockIndex: number, exercises: Exercise[], lessons: CoachLesson[]): Exercise[] {
  const b = plan.blocks[blockIndex];
  if (!b || (b.kind !== "exercice" && b.kind !== "match") || !b.exerciseId) return [];
  const level = lessons.find((l) => l.id === b.lessonId)?.level;
  const levelOf = new Map(lessons.map((l) => [l.id, l.level]));
  const used = new Set(plan.blocks.map((x) => x.exerciseId));
  return exercises.filter((e) => !used.has(e.id) && (!level || levelOf.get(e.lesson_id) === level) && (b.kind === "match" ? e.type === "match_a_theme" : e.type !== "match_a_theme"));
}

/** Met l'exercice choisi à la place de celui du bloc, en gardant la séance dans la durée du créneau. */
export function replaceExercise(plan: Plan, blockIndex: number, next: Exercise, players: number): Plan | null {
  const b = plan.blocks[blockIndex];
  if (!b || (b.kind !== "exercice" && b.kind !== "match")) return null;
  const adapt = players < next.effectif.min ? next.adaptation_effectif.moins_de_joueurs : players > next.effectif.max ? next.adaptation_effectif.plus_de_joueurs : undefined;
  const blocks = plan.blocks.map((x, i) => (i === blockIndex ? { ...x, title: next.titre, duration: b.kind === "match" ? b.duration : next.duree_min, exerciseId: next.id, lessonId: next.lesson_id, note: b.kind === "match" ? `${b.note?.split(" Pour marquer :")[0] ?? ""} Pour marquer : ${next.regles_et_score}` : adapt ? `Avec ${players} joueurs : ${adapt}` : next.resume } : x));
  let over = blocks.reduce((t, x) => t + x.duration, 0) - plan.duration_min;
  const matchIdx = blocks.findIndex((x, i) => x.kind === "match" && i !== blockIndex);
  if (over > 0 && matchIdx >= 0) { const cut = Math.min(over, Math.max(0, blocks[matchIdx].duration - 10)); blocks[matchIdx] = { ...blocks[matchIdx], duration: blocks[matchIdx].duration - cut }; over -= cut; }
  if (over > 0) blocks[blockIndex] = { ...blocks[blockIndex], duration: Math.max(5, blocks[blockIndex].duration - over) };
  return { ...plan, blocks };
}
