import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Court } from "../components/Court";
import { BackButton, Chip, Spinner } from "../components/ui";
import { DIFF_LABEL, TYPE_LABEL, loadExerciseSchemas, loadExercisesOf, loadLessons } from "../lib/content";
import { useStore } from "../lib/store";
import type { CoachLesson, Difficulty, Exercise, ExoSchemaStep, Feedback } from "../lib/types";

const FB: { id: Feedback; label: string; hint: string }[] = [
  { id: "compris", label: "Compris", hint: "Les joueurs ont réussi : on peut monter d'un cran." },
  { id: "moyen", label: "Moyen", hint: "À refaire à ce niveau." },
  { id: "difficile", label: "Trop dur", hint: "On redescend d'un cran." },
];

export function ExerciseDetail() {
  const { id = "" } = useParams();
  const { team, logs, logExercise } = useStore();
  const [exo, setExo] = useState<Exercise | null | undefined>(undefined);
  const [lesson, setLesson] = useState<CoachLesson | undefined>();
  const nav = useNavigate();
  const [sibs, setSibs] = useState<Exercise[]>([]);
  const [steps, setSteps] = useState<ExoSchemaStep[]>([]);
  const [k, setK] = useState(0);
  const [saved, setSaved] = useState(false);
  const [note, setNote] = useState("");
  const lessonId = id.split("-")[0];
  useEffect(() => { void loadExercisesOf(lessonId).then((l) => { setSibs(l); setExo(l.find((e) => e.id === id) ?? null); setK(0); setSaved(false); }); void loadExerciseSchemas(lessonId).then((m) => setSteps(m[id] ?? [])); void loadLessons().then((l) => setLesson(l.find((x) => x.id === lessonId))); }, [id, lessonId]);
  if (exo === undefined) return <main className="pb-page screen"><Spinner /></main>;
  if (!exo) return <main className="pb-page screen"><BackButton /><p className="lead">Exercice introuvable.</p></main>;
  const last = logs.find((l) => l.exercise_id === exo.id);
  const players = team?.players ?? 10;
  const adapt = players < exo.effectif.min ? exo.adaptation_effectif.moins_de_joueurs : players > exo.effectif.max ? exo.adaptation_effectif.plus_de_joueurs : null;
  const P = ({ t, c }: { t: string; c: React.ReactNode }) => <div className="pb-glass" style={{ padding: 16 }}><h3 className="s" style={{ marginBottom: 6 }}>{t}</h3>{c}</div>;
  const List = ({ items }: { items: string[] }) => <>{items.map((x) => <p key={x} className="body" style={{ margin: "0 0 6px" }}>• {x}</p>)}</>;
  return (
    <main className="pb-page screen">
      <div className="hdr"><BackButton /></div>
      <div className="row" style={{ gap: 6, flexWrap: "wrap", marginTop: 8 }}><span className={`tag ${exo.difficulte}`}>{DIFF_LABEL[exo.difficulte]}</span><span className="tag">{TYPE_LABEL[exo.type]}</span><span className="tag">{exo.duree_min} min</span><span className="tag">{exo.effectif.min} à {exo.effectif.max} joueurs</span></div>
      <h1 className="t" style={{ margin: "10px 0 4px" }}>{exo.titre}</h1>
      <div className="lbl" style={{ margin: "10px 0 6px" }}>Changer la difficulté</div>
      <div className="tabs" role="group" aria-label="Difficulté de l'exercice">
        {(["facile", "normal", "difficile"] as Difficulty[]).map((d) => {
          const same = sibs.filter((e) => e.difficulte === d);
          const target = same.find((e) => e.id === exo.id) ?? same[0];
          return <Chip key={d} active={exo.difficulte === d} onClick={() => target && nav(`/exercice/${target.id}`, { replace: true })}>{DIFF_LABEL[d]}</Chip>;
        })}
      </div>
      {sibs.filter((e) => e.difficulte === exo.difficulte).length > 1 ? (
        <div className="tabs" aria-label="Autre exercice du même niveau">
          {sibs.filter((e) => e.difficulte === exo.difficulte).map((e, i) => <Chip key={e.id} active={e.id === exo.id} onClick={() => nav(`/exercice/${e.id}`, { replace: true })}>Variante {i + 1}</Chip>)}
        </div>) : null}
      {lesson ? <Link to={`/lecons/${lesson.id}`} className="link">Leçon : {lesson.title}</Link> : null}
      <Link to={`/exercice/${exo.id}/jouer`} className="pb-btn primary lg" style={{ display: "flex", justifyContent: "center", margin: "12px 0 0" }}>Lancer l'exercice pas à pas</Link>
      <div className="stack" style={{ marginTop: 12 }}>
        {adapt ? <div className="pb-glass acc-match" style={{ padding: 14 }}><div className="lbl">Avec tes {players} joueurs</div><p className="body" style={{ margin: "4px 0 0" }}>{adapt}</p></div> : null}
        {steps.length ? (
          <div className="pb-glass" style={{ padding: 14 }}>
            <div className="lbl">Schéma · étape {Math.min(k, steps.length - 1) + 1}/{steps.length}</div>
            <div style={{ margin: "8px 0" }}><Court scene={steps[Math.min(k, steps.length - 1)].scene} stepKey={`${id}-${k}`} /></div>
            <p className="body" style={{ margin: "0 0 10px" }}>{steps[Math.min(k, steps.length - 1)].legende}</p>
            {steps.length > 1 ? <div className="grid2"><button type="button" className="pb-btn" disabled={k === 0} onClick={() => setK(k - 1)}>Précédent</button><button type="button" className="pb-btn primary" disabled={k >= steps.length - 1} onClick={() => setK(k + 1)}>Suivant</button></div> : null}
          </div>) : null}
        <P t="Organisation" c={<p className="body" style={{ margin: 0 }}>{exo.organisation}</p>} />
        <P t="Matériel" c={<p className="body" style={{ margin: 0 }}>{exo.materiel.join(", ")}</p>} />
        <P t="Déroulement" c={<>{exo.deroulement.map((d) => <p key={d.etape} className="body" style={{ margin: "0 0 8px" }}><strong>{d.etape} ({d.duree_min} min) :</strong> {d.description}</p>)}</>} />
        <P t="Règles et score" c={<p className="body" style={{ margin: 0 }}>{exo.regles_et_score}</p>} />
        <P t="Ce que tu dis aux joueurs" c={<List items={exo.consignes_coach} />} />
        <P t="Critères de réussite" c={<List items={exo.criteres_reussite} />} />
        <P t="Erreurs à corriger" c={<List items={exo.erreurs_frequentes} />} />
        <P t="Si c'est trop facile ou trop dur" c={<><p className="body" style={{ margin: "0 0 6px" }}><strong>Plus facile :</strong> {exo.variante_plus_facile}</p><p className="body" style={{ margin: 0 }}><strong>Plus difficile :</strong> {exo.variante_plus_difficile}</p></>} />
        <P t="Pour la suite" c={<p className="body" style={{ margin: 0 }}>{exo.progression}</p>} />
        <div className="pb-glass acc-primary" style={{ padding: 16 }}>
          <h3 className="s" style={{ marginBottom: 4 }}>Comment ça s'est passé ?</h3>
          <p className="muted-s" style={{ margin: "0 0 10px" }}>Ton retour adapte la difficulté des prochains entraînements et la stratégie de match.{last ? ` Dernier retour : ${last.feedback}.` : ""}</p>
          <div className="grid3">{FB.map((f) => <button key={f.id} type="button" className="pb-btn" onClick={async () => { await logExercise(exo.id, exo.lesson_id, f.id, note); setSaved(true); }}>{f.label}</button>)}</div>
          <input className="input" style={{ marginTop: 10 }} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (facultatif)…" aria-label="Note" />
          {saved ? <p className="tag seen" style={{ marginTop: 10, display: "inline-flex" }}>Retour enregistré</p> : null}
        </div>
      </div>
    </main>
  );
}
