import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { fmtDate, Notice, Spinner } from "../components/ui";
import { loadExercises, loadLessons } from "../lib/content";
import { buildPlan, upcomingSessions } from "../lib/planner";
import { useStore } from "../lib/store";
import type { CoachLesson, Exercise, Plan } from "../lib/types";

const KIND: Record<string, string> = { echauffement: "Échauffement", theorie: "Leçon", exercice: "Exercice", retour: "Bilan" };

export function Trainings() {
  const { team, seen, logs, plans, savePlan, togglePlanDone } = useStore();
  const [lessons, setLessons] = useState<CoachLesson[]>([]);
  const [exos, setExos] = useState<Exercise[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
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
                <p className="body-strong" style={{ margin: "0 0 8px" }}>{plan.title}</p>
                {plan.blocks.map((b, i) => {
                  const inner = (<div className="block-row"><div className="min">{b.duration}<small>min</small></div><div style={{ flex: 1 }}><div className="lbl">{KIND[b.kind]}</div><p className="body-strong" style={{ margin: "2px 0" }}>{b.title}</p>{b.note ? <p className="muted-s" style={{ margin: 0 }}>{b.note}</p> : null}{b.exerciseId && byId.get(b.exerciseId) ? <p className="muted-s" style={{ margin: "4px 0 0" }}>{byId.get(b.exerciseId)!.difficulte} · {byId.get(b.exerciseId)!.type.replace("_", " ")}</p> : null}</div></div>);
                  const to = b.exerciseId ? `/exercice/${b.exerciseId}` : b.lessonId ? `/lecons/${b.lessonId}` : null;
                  return to ? <Link key={i} to={to} className="pb-glass inset" style={{ display: "block", marginBottom: 8, color: "inherit", textDecoration: "none" }}>{inner}</Link> : <div key={i} className="pb-glass inset" style={{ marginBottom: 8 }}>{inner}</div>;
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
    </main>
  );
}
