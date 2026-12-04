import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Chip, Notice, Spinner, Stepper } from "../components/ui";
import { categoryFromLabel, levelFromCompetition, OBJECTIVES } from "../lib/level";
import { ffbb, useStore } from "../lib/store";
import type { MatchInfo, Slot, Team } from "../lib/types";

const DAYS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
const DURATIONS = [60, 75, 90, 105, 120];
type Club = { id: string; name: string; city?: string };
type FTeam = { id: string; label: string };

export function Onboarding({ edit }: { edit?: boolean }) {
  const { team, saveTeam } = useStore();
  const nav = useNavigate();
  const [step, setStep] = useState(edit ? 5 : 1);
  const [q, setQ] = useState("");
  const [clubs, setClubs] = useState<Club[]>([]);
  const [club, setClub] = useState<Club | null>(team?.club ?? null);
  const [teams, setTeams] = useState<FTeam[]>([]);
  const [ft, setFt] = useState<FTeam | null>(team?.ffbb_team ?? null);
  const [matches, setMatches] = useState<MatchInfo[]>(team?.matches ?? []);
  const [category, setCategory] = useState(team?.category ?? "");
  const [division, setDivision] = useState(team?.division ?? "");
  const [players, setPlayers] = useState(team?.players ?? 10);
  const [slots, setSlots] = useState<Slot[]>(team?.trainings?.length ? team.trainings : [{ day: 1, start: "18:00", duration: 90 }]);
  const [objectives, setObjectives] = useState<string[]>(team?.objectives ?? []);
  const [note, setNote] = useState(team?.objectives_note ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [manual, setManual] = useState(false);

  useEffect(() => {
    if (step !== 1 || q.trim().length < 2) { setClubs([]); return; }
    const t = setTimeout(() => { setBusy(true); ffbb<{ clubs: Club[] }>({ action: "clubs", q }).then((r) => { setClubs(r.clubs); setErr(null); }).catch((e) => setErr(e.message)).finally(() => setBusy(false)); }, 450);
    return () => clearTimeout(t);
  }, [q, step]);

  async function pickClub(c: Club) {
    setClub(c); setStep(2); setBusy(true); setErr(null);
    try { setTeams((await ffbb<{ teams: FTeam[] }>({ action: "teams", clubId: c.id, clubName: c.name })).teams); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  async function pickTeam(t: FTeam) {
    setFt(t); setBusy(true); setErr(null);
    const [cat, ...rest] = t.label.split(" · ");
    setCategory(categoryFromLabel(cat) ?? ""); setDivision(rest.join(" · ").replace(/ \(équipe \d+\)$/, ""));
    try {
      const r = await ffbb<{ matches: MatchInfo[]; competition: string | null; teamId: string | null }>({ action: "preview", clubId: club!.id, teamId: t.id, teamLabel: t.label });
      setMatches(r.matches);
      if (r.competition) setDivision(r.competition); // compétition de la phase la plus récente
      if (r.teamId) setFt({ id: r.teamId, label: t.label });
    } catch (e) { setErr((e as Error).message); }
    setBusy(false); setStep(3);
  }

  const upSlot = (i: number, p: Partial<Slot>) => setSlots((s) => s.map((x, j) => (j === i ? { ...x, ...p } : x)));
  async function finish() {
    setBusy(true);
    const lvl = levelFromCompetition(division);
    const patch: Partial<Team> = {
      name: ft ? `${club?.name ?? ""} ${category}`.trim() : (team?.name ?? "Mon équipe"), category: category || null, division: division || null, level_score: lvl.score,
      club, ffbb_team: ft, matches, ffbb_synced_at: ft ? new Date().toISOString() : null, players, trainings: slots, objectives, objectives_note: note || null,
    };
    const e = await saveTeam(patch);
    setBusy(false);
    if (e) return setErr("Enregistrement impossible : " + e);
    nav("/", { replace: true });
  }

  const lvl = levelFromCompetition(division);
  return (
    <main className="pb-page screen no-nav">
      <div className="pb-steps" style={{ margin: "8px 0 20px" }} role="progressbar" aria-valuemin={1} aria-valuemax={5} aria-valuenow={step}>
        {[1, 2, 3, 4, 5].map((i) => <i key={i} className={i < step ? "on" : i === step ? "cur" : ""} />)}
      </div>
      {err ? <Notice tone="error">{err}</Notice> : null}

      {step === 1 && (<>
        <h1 className="t">Ton club</h1>
        <p className="lead" style={{ margin: "6px 0 16px" }}>Cherche ton club dans la base FFBB : on récupère le calendrier des matchs et la division de ton équipe.</p>
        {!manual ? (<>
          <div className="field"><label className="lbl" htmlFor="club">Nom du club</label>
            <input id="club" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ex. Basket Club de…" autoComplete="off" /></div>
          {busy ? <Spinner label="Recherche…" /> : null}
          <div className="stack" style={{ marginTop: 12 }}>
            {clubs.map((c) => <button key={c.id} type="button" className="pb-glass list-card" onClick={() => pickClub(c)}><h4>{c.name}</h4><p>{c.city}</p></button>)}
          </div>
          <button type="button" className="link" style={{ marginTop: 16 }} onClick={() => setManual(true)}>Je saisis mon équipe à la main</button>
        </>) : (<div className="col">
          <div className="field"><label className="lbl" htmlFor="cat">Catégorie</label><input id="cat" className="input" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="U13, U15…" /></div>
          <div className="field"><label className="lbl" htmlFor="div">Compétition / division</label><input id="div" className="input" value={division} onChange={(e) => setDivision(e.target.value)} placeholder="Ex. Départementale U15 - Division 2" /></div>
          <p className="muted-s">Niveau estimé : {lvl.label} ({lvl.score}/5).</p>
          <button type="button" className="pb-btn primary lg block" onClick={() => setStep(3)}>Continuer</button>
          <button type="button" className="link" onClick={() => setManual(false)}>Chercher dans la FFBB</button>
        </div>)}
      </>)}

      {step === 2 && (<>
        <h1 className="t">Ton équipe</h1>
        <p className="lead" style={{ margin: "6px 0 16px" }}>{club?.name}</p>
        {busy ? <Spinner label="Chargement des équipes…" /> : null}
        <div className="stack">{teams.map((t) => <button key={t.id} type="button" className="pb-glass list-card" onClick={() => pickTeam(t)}><h4>{t.label}</h4></button>)}</div>
        {!busy && !teams.length ? <p className="muted-s">Aucune équipe trouvée. Réessaie ou saisis ton équipe à la main.</p> : null}
        <button type="button" className="link" style={{ marginTop: 16 }} onClick={() => setStep(1)}>Changer de club</button>
      </>)}

      {step === 3 && (<>
        <h1 className="t">Ton effectif</h1>
        <div className="pb-glass" style={{ padding: 16, margin: "12px 0" }}>
          <p className="body-strong" style={{ margin: 0 }}>{category || "Équipe"} · {lvl.label}</p>
          <p className="muted-s" style={{ margin: "4px 0 0" }}>{division || "Division non précisée"}{matches.length ? ` · ${matches.length} matchs au calendrier` : ""}</p>
        </div>
        <p className="lead">Combien de joueurs viennent en général à l'entraînement ? Les exercices sont adaptés à ce nombre.</p>
        <div style={{ display: "grid", placeItems: "center", margin: "24px 0" }}><Stepper value={players} unit="joueurs" min={3} max={30} onChange={setPlayers} label="Nombre de joueurs" /></div>
        <button type="button" className="pb-btn primary lg block" onClick={() => setStep(4)}>Continuer</button>
      </>)}

      {step === 4 && (<>
        <h1 className="t">Tes entraînements</h1>
        <p className="lead" style={{ margin: "6px 0 16px" }}>Jours, heure de début et durée : le plan s'adapte au temps dont tu disposes.</p>
        <div className="stack">
          {slots.map((s, i) => (
            <div key={i} className="pb-glass" style={{ padding: 14 }}>
              <div className="day-grid">{DAYS.map((d, k) => <button key={d} type="button" className={`pb-chip${s.day === k ? " active" : ""}`} style={{ padding: 0, justifyContent: "center", height: 40 }} aria-pressed={s.day === k} onClick={() => upSlot(i, { day: k })}>{d}</button>)}</div>
              <div className="row" style={{ marginTop: 12 }}>
                <input className="input" type="time" aria-label="Heure de début" value={s.start} onChange={(e) => upSlot(i, { start: e.target.value })} style={{ flex: 1 }} />
                <select className="input" aria-label="Durée" value={s.duration} onChange={(e) => upSlot(i, { duration: Number(e.target.value) })} style={{ flex: 1 }}>
                  {DURATIONS.map((d) => <option key={d} value={d}>{d} min</option>)}
                </select>
              </div>
              {slots.length > 1 ? <button type="button" className="link" onClick={() => setSlots(slots.filter((_, j) => j !== i))}>Supprimer ce créneau</button> : null}
            </div>
          ))}
        </div>
        <button type="button" className="pb-btn block" style={{ marginTop: 12 }} onClick={() => setSlots([...slots, { day: 3, start: "18:00", duration: 90 }])}>Ajouter un créneau</button>
        <button type="button" className="pb-btn primary lg block" style={{ marginTop: 16 }} onClick={() => setStep(5)}>Continuer</button>
      </>)}

      {step === 5 && (<>
        <h1 className="t">Que veux-tu améliorer ?</h1>
        <p className="lead" style={{ margin: "6px 0 16px" }}>Choisis un ou plusieurs axes : ils orientent les leçons et les entraînements proposés.</p>
        <div className="pb-chips chips-wrap">{OBJECTIVES.map((o) => <Chip key={o.id} active={objectives.includes(o.id)} onClick={() => setObjectives(objectives.includes(o.id) ? objectives.filter((x) => x !== o.id) : [...objectives, o.id])}>{o.label}</Chip>)}</div>
        <div className="field" style={{ marginTop: 16 }}><label className="lbl" htmlFor="note">Précisions (facultatif)</label>
          <textarea id="note" className="input" style={{ height: 96, padding: 14 }} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. on perd trop de ballons sous pression…" /></div>
        <button type="button" className="pb-btn primary lg block" style={{ marginTop: 20 }} disabled={busy || !objectives.length} onClick={finish}>{busy ? "Enregistrement…" : edit ? "Enregistrer" : "Terminer"}</button>
        {edit ? <button type="button" className="link" onClick={() => setStep(1)}>Modifier club, équipe, effectif et horaires</button> : null}
      </>)}
    </main>
  );
}
