import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { LessonPlayer } from "../components/LessonPlayer";
import { loadInteractive, type Interactive } from "../lib/interactive";
import { BackButton, Chip, Spinner } from "../components/ui";
import { DIFF_LABEL, LEVEL_LABEL, POSTE_LABEL, TYPE_LABEL, loadExercisesOf, loadLessons } from "../lib/content";
import { lessonLevelFor, themeMatchesObjectives } from "../lib/level";
import { useStore } from "../lib/store";
import type { CoachLesson, Exercise, LessonLevel } from "../lib/types";

export function Lessons() {
  const { team, seen } = useStore();
  const [lessons, setLessons] = useState<CoachLesson[] | null>(null);
  const [level, setLevel] = useState<LessonLevel>(lessonLevelFor(team?.level_score ?? 2));
  useEffect(() => { void loadLessons().then(setLessons); }, []);
  const themes = useMemo(() => {
    const m = new Map<string, CoachLesson[]>();
    for (const l of (lessons ?? []).filter((x) => x.level === level)) m.set(l.theme, [...(m.get(l.theme) ?? []), l]);
    return [...m.entries()].sort(([a], [b]) => Number(themeMatchesObjectives(b, team?.objectives ?? [])) - Number(themeMatchesObjectives(a, team?.objectives ?? [])));
  }, [lessons, level, team]);
  return (
    <main className="pb-page screen">
      <h1 className="t">Leçons</h1>
      <p className="lead" style={{ margin: "4px 0 12px" }}>Des leçons pensées pour toi, coach : tout le terrain, pas un seul joueur.</p>
      <div className="tabs">{(Object.keys(LEVEL_LABEL) as LessonLevel[]).map((l) => <Chip key={l} active={level === l} onClick={() => setLevel(l)}>{LEVEL_LABEL[l]}</Chip>)}</div>
      {!lessons ? <Spinner /> : themes.map(([theme, list]) => (
        <section key={theme} aria-label={theme}>
          <div className="lbl section">{theme}{themeMatchesObjectives(theme, team?.objectives ?? []) ? " · ton axe" : ""}</div>
          <div className="stack">
            {list.map((l) => (
              <Link key={l.id} to={`/lecons/${l.id}`} className="pb-glass list-card">
                <div className="row between"><h4>{l.title}</h4>{seen.has(l.id) ? <span className="tag seen">Vue</span> : null}</div><p>{l.resume}</p>
              </Link>
            ))}
          </div>
        </section>
      ))}
      {lessons && !themes.length ? <p className="muted-s">Les leçons de ce niveau arrivent bientôt.</p> : null}
    </main>
  );
}

type Tab = "lecon" | "terrain" | "exos" | "quiz";
export function LessonDetail() {
  const { id = "" } = useParams();
  const { seen, markSeen, logs } = useStore();
  const [lesson, setLesson] = useState<CoachLesson | null | undefined>(undefined);
  const [exos, setExos] = useState<Exercise[]>([]);
  const [sp] = useSearchParams();
  const [tab, setTab] = useState<Tab>((sp.get("tab") as Tab) || "lecon");
  const [answers, setAnswers] = useState<Record<number, number>>({});
  useEffect(() => { void loadLessons().then((l) => setLesson(l.find((x) => x.id === id) ?? null)); void loadExercisesOf(id).then(setExos); }, [id]);
  if (lesson === undefined) return <main className="pb-page screen"><Spinner /></main>;
  if (!lesson) return <main className="pb-page screen"><BackButton to="/lecons" /><p className="lead">Leçon introuvable.</p></main>;
  const done = new Set(logs.map((l) => l.exercise_id));
  return (
    <main className="pb-page screen">
      <div className="hdr"><BackButton to="/lecons" /><span className="sp" /><span className="tag">{LEVEL_LABEL[lesson.level]}</span></div>
      <div className="lbl" style={{ marginTop: 8 }}>{lesson.theme}</div>
      <h1 className="t" style={{ margin: "4px 0 8px" }}>{lesson.title}</h1>
      <div className="pb-glass acc-success" style={{ padding: 14 }}><div className="lbl">Objectif pour l'équipe</div><p className="body" style={{ margin: "4px 0 0" }}>{lesson.objectif_equipe}</p></div>
      <Link to={`/lecons/${lesson.id}/interactif`} className="pb-btn primary lg block" style={{ marginTop: 12 }}>Lancer la leçon interactive</Link>
      <div className="tabs" style={{ marginTop: 12 }}>
        {([["lecon", "Fiche"], ["terrain", "Sur le terrain"], ["exos", "Exercices"], ["quiz", "Quiz"]] as [Tab, string][]).map(([t, l]) => <Chip key={t} active={tab === t} onClick={() => setTab(t)}>{l}</Chip>)}
      </div>

      {tab === "lecon" && (<div className="stack">
        {lesson.sections.map((s) => <div key={s.titre} className="pb-glass" style={{ padding: 16 }}><h3 className="s" style={{ marginBottom: 6 }}>{s.titre}</h3><p className="body" style={{ margin: 0 }}>{s.texte}</p></div>)}
        <div className="pb-glass" style={{ padding: 16 }}><h3 className="s" style={{ marginBottom: 8 }}>Ce que tu demandes à chaque poste</h3>
          {Object.entries(lesson.roles).map(([p, t]) => <p key={p} className="body" style={{ margin: "0 0 8px" }}><strong>{POSTE_LABEL[p] ?? p} :</strong> {t}</p>)}</div>
        <div className="pb-glass" style={{ padding: 16 }}><h3 className="s" style={{ marginBottom: 8 }}>Erreurs fréquentes</h3>
          {lesson.erreurs.map((e) => <div key={e.erreur} style={{ marginBottom: 10 }}><p className="body-strong" style={{ margin: 0 }}>{e.erreur}</p><p className="muted-s" style={{ margin: "2px 0" }}>Cause : {e.cause}</p><p className="body" style={{ margin: 0 }}>Ta correction : {e.correction_coach}</p></div>)}</div>
        <div className="pb-glass acc-match" style={{ padding: 16 }}><h3 className="s" style={{ marginBottom: 6 }}>À retenir</h3>{lesson.retenir.map((r) => <p key={r} className="body" style={{ margin: "0 0 6px" }}>• {r}</p>)}</div>
      </div>)}

      {tab === "terrain" && (<div className="stack">
        {lesson.vue_terrain.map((v) => (
          <div key={v.temps} className="pb-glass" style={{ padding: 16 }}>
            <div className="lbl">Temps {v.temps}</div>
            <p className="body" style={{ margin: "6px 0" }}><strong>Attaque :</strong> {v.attaque}</p>
            <p className="body" style={{ margin: "0 0 6px" }}><strong>Défense :</strong> {v.defense}</p>
            <p className="body" style={{ margin: 0, color: "var(--cat-match)" }}><strong>Ton regard :</strong> {v.regard_du_coach}</p>
          </div>))}
        <div className="pb-glass" style={{ padding: 16 }}><h3 className="s" style={{ marginBottom: 8 }}>Points à observer depuis le banc</h3>{lesson.points_observation.map((p) => <p key={p} className="body" style={{ margin: "0 0 6px" }}>☐ {p}</p>)}</div>
        <div className="pb-glass" style={{ padding: 16 }}><h3 className="s" style={{ marginBottom: 8 }}>À relever en match</h3>{lesson.indicateurs_match.map((p) => <p key={p} className="body" style={{ margin: "0 0 6px" }}>• {p}</p>)}</div>
      </div>)}

      {tab === "exos" && (<div className="stack">
        {!exos.length ? <p className="muted-s">Les exercices de cette leçon arrivent bientôt.</p> : exos.map((e) => (
          <Link key={e.id} to={`/exercice/${e.id}`} className="pb-glass list-card">
            <div className="row" style={{ gap: 6, flexWrap: "wrap", marginBottom: 6 }}><span className={`tag ${e.difficulte}`}>{DIFF_LABEL[e.difficulte]}</span><span className="tag">{TYPE_LABEL[e.type]}</span><span className="tag">{e.duree_min} min</span>{done.has(e.id) ? <span className="tag seen">Fait</span> : null}</div>
            <h4>{e.titre}</h4><p>{e.resume}</p>
          </Link>))}
      </div>)}

      {tab === "quiz" && (<div className="stack">
        {lesson.quiz.map((q, qi) => (
          <div key={qi} className="pb-glass" style={{ padding: 16 }}>
            <p className="body-strong" style={{ margin: "0 0 10px" }}>{q.question}</p>
            {q.options.map((o, oi) => { const a = answers[qi]; const cls = a === undefined ? "" : oi === q.bonne ? " ok" : a === oi ? " ko" : ""; return <button key={oi} type="button" className={`opt${cls}`} disabled={a !== undefined} onClick={() => setAnswers({ ...answers, [qi]: oi })}>{o}</button>; })}
            {answers[qi] !== undefined ? <p className="muted-s" style={{ margin: "4px 0 0" }}>{q.explication}</p> : null}
          </div>))}
      </div>)}

      <div style={{ marginTop: 20 }}>
        {seen.has(lesson.id) ? <p className="tag seen" style={{ display: "inline-flex" }}>Leçon vue avec l'équipe</p> :
          <button type="button" className="pb-btn primary lg block" onClick={() => markSeen(lesson.id)}>J'ai vu cette leçon avec l'équipe</button>}
      </div>
    </main>
  );
}

export function LessonInteractive() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const { markSeen } = useStore();
  const [data, setData] = useState<Interactive | null | undefined>(undefined);
  useEffect(() => { void loadInteractive(id).then(setData); }, [id]);
  return (
    <main className="pb-page screen no-nav">
      <div className="hdr"><BackButton to={`/lecons/${id}`} /><span className="sp" /></div>
      {data === undefined ? <Spinner /> : !data ? <p className="lead">Cette leçon n'a pas encore de version interactive.</p> : (
        <LessonPlayer resetKey={id} etapes={data.etapes} vocab={data.vocab} schemas={data.schemas} finishLabel="Voir les exercices"
          onFinish={() => { void markSeen(id); nav(`/lecons/${id}?tab=exos`); }} />
      )}
    </main>
  );
}
