import { Link } from "react-router-dom";
import { OBJECTIVES, levelFromCompetition } from "../lib/level";
import { supabase } from "../lib/supabase";
import { useStore } from "../lib/store";
import { Notice } from "../components/ui";

const DAYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
export function TeamScreen() {
  const { team, session, refreshMatches, syncing } = useStore();
  if (!team) return null;
  const lvl = levelFromCompetition(team.division);
  return (
    <main className="pb-page screen">
      <h1 className="t">Équipe</h1>
      <div className="pb-glass hero acc-club" style={{ padding: 18, margin: "12px 0" }}>
        <h3 className="s">{team.name}</h3>
        <p className="muted-s" style={{ margin: "4px 0 0" }}>{team.category ?? "Catégorie ?"} · {team.division ?? "division non précisée"}</p>
        <p className="body" style={{ margin: "8px 0 0" }}>Niveau {team.level_score}/5 ({lvl.label}) · {team.players} joueurs</p>
      </div>
      <div className="pb-glass" style={{ padding: 16 }}><h3 className="s" style={{ marginBottom: 6 }}>Entraînements</h3>
        {team.trainings.map((s, i) => <p key={i} className="body" style={{ margin: "0 0 4px" }}>{DAYS[s.day]} {s.start} · {s.duration} min</p>)}</div>
      <div className="pb-glass" style={{ padding: 16, marginTop: 10 }}><h3 className="s" style={{ marginBottom: 6 }}>À améliorer</h3>
        <p className="body" style={{ margin: 0 }}>{team.objectives.map((o) => OBJECTIVES.find((x) => x.id === o)?.label).filter(Boolean).join(" · ") || "—"}</p>
        {team.objectives_note ? <p className="muted-s" style={{ margin: "6px 0 0" }}>{team.objectives_note}</p> : null}</div>
      <div className="stack" style={{ marginTop: 16 }}>
        <Link to="/equipe/modifier" className="pb-btn block">Modifier l'équipe</Link>
        {team.ffbb_team ? <button type="button" className="pb-btn block" disabled={syncing} onClick={() => refreshMatches(true)}>{syncing ? "Synchronisation…" : "Actualiser le calendrier FFBB"}</button> : <Notice>Équipe saisie à la main : pas de calendrier FFBB.</Notice>}
        <button type="button" className="pb-btn danger block" onClick={() => supabase.auth.signOut()}>Me déconnecter</button>
      </div>
      <p className="muted-s" style={{ textAlign: "center", marginTop: 16 }}>{session?.user.email}</p>
    </main>
  );
}
