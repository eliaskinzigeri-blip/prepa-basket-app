import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ReplaceSheet } from "../components/ReplaceSheet";
import { fmtDate, Notice, Spinner } from "../components/ui";
import { loadExercises, loadLessons } from "../lib/content";
import { buildPlan, replaceCandidates, replaceExercise, swapExercise, upcomingSessions } from "../lib/planner";
import { useStore } from "../lib/store";
import type { CoachLesson, Exercise, Plan } from "../lib/types";

const KIND: Record<string, string> = { echauffement: "Échauffement", theorie: "Leçon", exercice: "Exercice", match: "Match · conseillé", retour: "Bilan" };

export function Trainings() {
  const { team, seen, logs, plans, savePlan, togglePlanDone } = useStore();
  const [lessons, setLessons] = useState<CoachLesson[]>([]);
  const [exos, setExos] = useState<Exercise[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [replacing, setReplacing] = useState<{ date: string; index: number } | null>(null);
  const pressTimer = useRef<number | undefined>(undefined);
  const pressFired = useRef(false);
  useEffect(() => { void loadLessons().then(setLessons); void loadExercises().then(setExos); }, []);
  const sessions = useMemo(() => (team ? upcomingSessions(team.trainings, new Date(), 6) : []), [team]);
  if (!team) return null;

  const generate = (date: string, slot: (typeof sessions)[number]["slot"]) => {
    if (!exos) return;
    const p: Plan = buildPlan({ team, slot, date, lessons, exercises: exos, seen, logs });
    void savePlan(p);
    setOpen(date);
  };
  const byId = new Map((exos ?? []).map((e) => [e.id, e]));
  const startPress = (date: string, index: number) => { pressFired.current = false; window.clearTimeout(pressTimer.current); pressTimer.current = window.setTimeout(() => { pressFired.current = true; setReplacing({ date, index }); }, 550); };
  const endPress = () => window.clearTimeout(pressTimer.current);
  const repPlan = replacing ? plans.find((p) => p.plan_date === replacing.date) : undefined;
  const repBlock = repPlan && replacing ? repPlan.blocks[replacing.index] : undefined;
  const repCur = repBlock?.exerciseId ? byId.get(repBlock.exerciseId) : undefined;
  return (
    <main className="pb-page screen">
      <h1 className="t">Entraînements</h1>
      <p className="lead" style={{ margin: "4px 0 12px" }}>Le plan s'appuie sur les leçons vues, tes axes d'amélioration, le temps du créneau et tes retours sur les exercices.</p>
      {!exos ? <Spinner label="Préparation des exercices…" /> : null}
      {!sessions.length ? <Notice>Ajoute des horaires d'entraînement dans l'onglet Équipe.</Notice> : null}
      <div className="stack">
        {sessions.map(({ date, slot }) => {
          const plan = plans.find((p) => p.plan_date === date);
          const isOpen = open === date || (open === null && plan && date === sessions[0].date);
          return (
            <div key={`${date}-${slot.start}`} className="pb-glass" style={{ padding: 14 }}>
              <div className="row between">
                <div><h4 style={{ margin: 0, font: "600 16px/22px var(--font-sans)" }}>{fmtDate(date)}</h4><p className="muted-s" style={{ margin: 0 }}>{slot.start} · {slot.duration} min{plan?.done ? " · fait" : ""}</p></div>
                {plan ? <button type="button" className="pb-btn" onClick={() => setOpen(isOpen ? "" : date)}>{isOpen ? "Masquer" : "Voir"}</button>
                  : <button type="button" className="pb-btn primary" disabled={!exos} onClick={() => generate(date, slot)}>Préparer</button>}
              </div>
              {plan && isOpen ? (<div style={{ marginTop: 12 }}>
                <p className="body-strong" style={{ margin: "0 0 2px" }}>{plan.title}</p>
                <p className="muted-s" style={{ margin: "0 0 8px" }}>Appui long sur un exercice pour le remplacer avec l'IA.</p>
                {plan.blocks.map((b, i) => {
                  const inner = (<div className="block-row"><div className="min">{b.duration}<small>min</small></div><div style={{ flex: 1 }}><div className="lbl">{KIND[b.kind]}</div><p className="body-strong" style={{ margin: "2px 0" }}>{b.title}</p>{b.note ? <p className="muted-s" style={{ margin: 0 }}>{b.note}</p> : null}{b.exerciseId && byId.get(b.exerciseId) ? <p className="muted-s" style={{ margin: "4px 0 0" }}>{byId.get(b.exerciseId)!.difficulte} · {byId.get(b.exerciseId)!.type.replace("_", " ")}</p> : null}</div></div>);
                  const to = b.exerciseId ? `/exercice/${b.exerciseId}` : b.lessonId ? `/lecons/${b.lessonId}` : null;
                  const swap = (dir: -1 | 1) => { const np = exos ? swapExercise(plan, i, dir, exos, team.players) : null; if (np) void savePlan(np); };
                  const cur = b.exerciseId ? byId.get(b.exerciseId) : undefined;
                  const can = (dir: -1 | 1) => Boolean(exos && swapExercise(plan, i, dir, exos, team.players));
                  return (
                    <div key={i} style={{ marginBottom: 8, WebkitTouchCallout: "none", userSelect: "none" }}
                      {...(cur ? { onPointerDown: () => startPress(date, i), onPointerUp: endPress, onPointerLeave: endPress, onPointerCancel: endPress, onContextMenu: (ev: React.MouseEvent) => ev.preventDefault(), onClickCapture: (ev: React.MouseEvent) => { if (pressFired.current) { ev.preventDefault(); ev.stopPropagation(); pressFired.current = false; } } } : {})}>
                      {to ? <Link to={to} className="pb-glass inset" style={{ display: "block", color: "inherit", textDecoration: "none" }}>{inner}</Link> : <div className="pb-glass inset">{inner}</div>}
                      {cur ? <Link to={`/exercice/${cur.id}/jouer`} className="pb-btn primary" style={{ display: "flex", justifyContent: "center", marginTop: 6 }}>Lancer pas à pas</Link> : null}
                      {cur ? <div className="grid2" style={{ marginTop: 6 }}>
                        <button type="button" className="pb-btn" disabled={!can(-1)} onClick={() => swap(-1)}>Plus facile</button>
                        <button type="button" className="pb-btn" disabled={!can(1)} onClick={() => swap(1)}>Plus difficile</button>
                      </div> : null}
                    </div>);
                })}
                <div className="grid2" style={{ marginTop: 10 }}>
                  <button type="button" className="pb-btn" onClick={() => generate(date, slot)}>Régénérer</button>
                  <button type="button" className="pb-btn primary" onClick={() => togglePlanDone(plan)}>{plan.done ? "Marquer à faire" : "Séance faite"}</button>
                </div>
              </div>) : null}
            </div>
          );
        })}
      </div>
      {replacing && repPlan && repCur && exos ? (
        <ReplaceSheet current={repCur} candidates={replaceCandidates(repPlan, replacing.index, exos, lessons)} onClose={() => setReplacing(null)}
          onPick={(e) => { const np = replaceExercise(repPlan, replacing.index, e, team.players); if (np) void savePlan(np); setReplacing(null); }} />
      ) : null}
    </main>
  );
}
