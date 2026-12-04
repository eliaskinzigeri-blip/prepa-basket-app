import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../components/Icon";
import { fmtDate } from "../components/ui";
import { loadLessons } from "../lib/content";
import { lessonLevelFor } from "../lib/level";
import { isoDate, upcomingSessions } from "../lib/planner";
import { useStore } from "../lib/store";
import type { CoachLesson } from "../lib/types";

export function Home() {
  const { team, seen, plans, syncing } = useStore();
  const [lessons, setLessons] = useState<CoachLesson[]>([]);
  useEffect(() => { void loadLessons().then(setLessons); }, []);
  if (!team) return null;
  const today = isoDate(new Date());
  const nextMatch = team.matches.find((m) => m.date >= today && m.score.us == null);
  const nextSession = upcomingSessions(team.trainings, new Date(), 1)[0];
  const plan = nextSession ? plans.find((p) => p.plan_date === nextSession.date) : undefined;
  const lvl = lessonLevelFor(team.level_score);
  const suggestion = lessons.find((l) => l.level === lvl && !seen.has(l.id));
  return (
    <main className="pb-page screen">
      <div className="hdr"><div><div className="lbl">Coach</div><h1 className="t">{team.name}</h1></div></div>
      <p className="muted-s" style={{ margin: "4px 0 0" }}>{team.category ?? "Équipe"} · {team.division ?? "division non précisée"} · {team.players} joueurs{syncing ? " · synchro FFBB…" : ""}</p>

      <div className="lbl section">Prochain entraînement</div>
      {nextSession ? (
        <Link to="/entrainements" className="pb-glass hero acc-primary list-card" style={{ padding: 18 }}>
          <div className="row"><span className="pb-bump"><Icon name="cal" /></span>
            <div style={{ flex: 1 }}><h4>{fmtDate(nextSession.date)} · {nextSession.slot.start}</h4><p>{nextSession.slot.duration} min{plan ? ` · ${plan.title}` : " · plan à générer"}</p></div><Icon name="right" /></div>
        </Link>
      ) : <Link to="/equipe" className="pb-glass list-card"><h4>Aucun horaire d'entraînement</h4><p>Ajoute tes créneaux dans l'onglet Équipe.</p></Link>}

      <div className="lbl section">Prochain match</div>
      {nextMatch ? (
        <Link to={`/match/${nextMatch.external_id}`} className="pb-glass acc-match list-card">
          <div className="row"><span className="pb-bump"><Icon name="trophy" /></span>
            <div style={{ flex: 1 }}><h4>{nextMatch.home ? "vs" : "à"} {nextMatch.opponent}</h4><p>{fmtDate(nextMatch.date)} · {nextMatch.competition ?? ""}</p></div><Icon name="right" /></div>
        </Link>
      ) : <div className="pb-glass list-card"><h4>Pas de match à venir</h4><p>Le calendrier FFBB se met à jour automatiquement.</p></div>}

      <div className="lbl section">Leçons</div>
      <div className="grid2">
        <div className="pb-glass pb-stat acc-success"><span className="k">Vues</span><span className="v">{seen.size}<small>/{lessons.length || 84}</small></span></div>
        <div className="pb-glass pb-stat acc-club"><span className="k">Niveau</span><span className="v">{team.level_score}<small>/5</small></span></div>
      </div>
      {suggestion ? <Link to={`/lecons/${suggestion.id}`} className="pb-glass list-card" style={{ marginTop: 10 }}><div className="lbl">Prochaine leçon conseillée</div><h4 style={{ marginTop: 4 }}>{suggestion.title}</h4><p>{suggestion.resume}</p></Link> : null}
    </main>
  );
}
