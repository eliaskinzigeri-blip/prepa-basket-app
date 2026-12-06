// Exercice pas à pas, comme une leçon : à chaque étape un terrain animé + l'explication, bouton Continuer.
// À tout moment (même en plein entraînement) : « Plus simple » / « Plus dur » change le niveau sans perdre l'étape.
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Court } from "../components/Court";
import { Icon } from "../components/Icon";
import { BackButton, BottomAction, Sheet, Spinner } from "../components/ui";
import { DIFF_LABEL, TYPE_LABEL, loadExerciseSchemas, loadExercisesOf } from "../lib/content";
import type { Scene } from "../lib/scene";
import { useStore } from "../lib/store";
import type { Difficulty, Exercise, ExoSchemaStep, Feedback } from "../lib/types";

const ORDER: Difficulty[] = ["facile", "normal", "difficile"];
const FB: { id: Feedback; label: string }[] = [
  { id: "compris", label: "Compris" },
  { id: "moyen", label: "Moyen" },
  { id: "difficile", label: "Trop dur" },
];

interface Stage { label: string; title: string; body: React.ReactNode; scene?: Scene; caption?: string; bilan?: boolean }

const Lines = ({ items }: { items: string[] }) => <>{items.map((x) => <p key={x} className="body" style={{ margin: "0 0 6px" }}>• {x}</p>)}</>;

/** Exercice voisin dans l'échelle de difficulté (même numéro de variante si possible). */
function neighbour(sibs: Exercise[], exo: Exercise, dir: -1 | 1): Exercise | undefined {
  const idx = ORDER.indexOf(exo.difficulte) + dir;
  if (idx < 0 || idx >= ORDER.length) return undefined;
  const same = sibs.filter((e) => e.difficulte === exo.difficulte);
  const rank = Math.max(0, same.findIndex((e) => e.id === exo.id));
  const target = sibs.filter((e) => e.difficulte === ORDER[idx]);
  return target[rank] ?? target[0];
}

export function ExercisePlayer() {
  const { id = "" } = useParams();
  const [qs, setQs] = useSearchParams();
  const nav = useNavigate();
  const { team, logExercise } = useStore();
  const [sibs, setSibs] = useState<Exercise[] | undefined>(undefined);
  const [steps, setSteps] = useState<ExoSchemaStep[]>([]);
  const [i, setI] = useState(Math.max(0, Number(qs.get("e")) || 0));
  useEffect(() => { setQs((q) => { const n = new URLSearchParams(q); n.set("e", String(i)); return n; }, { replace: true }); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  const [tip, setTip] = useState(false);
  const [saved, setSaved] = useState<Feedback | null>(null);
  const lessonId = id.split("-")[0];
  useEffect(() => {
    void loadExercisesOf(lessonId).then(setSibs);
    void loadExerciseSchemas(lessonId).then((m) => setSteps(m[id] ?? []));
    setSaved(null);
  }, [id, lessonId]);
  const exo = sibs?.find((e) => e.id === id);
  const players = team?.players ?? 10;

  const stages = useMemo<Stage[]>(() => {
    if (!exo) return [];
    const n = steps.length;
    const sc = (k: number) => (n ? steps[Math.max(0, Math.min(n - 1, k))] : undefined);
    const adapt = players < exo.effectif.min ? exo.adaptation_effectif.moins_de_joueurs : players > exo.effectif.max ? exo.adaptation_effectif.plus_de_joueurs : null;
    const D = exo.deroulement.length;
    const out: Stage[] = [{
      label: "Mise en place", title: exo.titre, scene: sc(0)?.scene, caption: sc(0)?.legende,
      body: <><p className="body" style={{ margin: "0 0 8px" }}>{exo.organisation}</p><p className="body" style={{ margin: 0 }}><strong>Matériel :</strong> {exo.materiel.join(", ")}.</p>{adapt ? <p className="body" style={{ margin: "8px 0 0" }}><strong>Avec tes {players} joueurs :</strong> {adapt}</p> : null}</>,
    }];
    exo.deroulement.forEach((d, j) => {
      // une image de mise en place + une image par étape : l'image j+1 illustre l'étape j (sinon, répartition proportionnelle)
      const s = sc(n === D + 1 ? j + 1 : D <= 1 ? n - 1 : Math.round(((j + 1) / D) * (n - 1)));
      out.push({
        label: `Étape ${j + 1} sur ${D} · ${d.duree_min} min`, title: d.etape, scene: s?.scene, caption: s?.legende,
        body: <><p className="body" style={{ margin: 0 }}>{d.description}</p>{exo.consignes_coach[j] ? <p className="body" style={{ margin: "10px 0 0" }}><strong>Tu dis :</strong> « {exo.consignes_coach[j]} »</p> : null}</>,
      });
    });
    const rest = exo.consignes_coach.slice(D);
    out.push({
      label: "Règles et consignes", title: "Ce que tu fais respecter", scene: sc(n - 1)?.scene,
      body: <><p className="body" style={{ margin: "0 0 8px" }}>{exo.regles_et_score}</p>{rest.length ? <Lines items={rest} /> : null}</>,
    });
    out.push({
      label: "Réussite et erreurs", title: "Comment savoir que c'est réussi",
      body: <><div className="lbl" style={{ marginBottom: 4 }}>Critères de réussite</div><Lines items={exo.criteres_reussite} /><div className="lbl" style={{ margin: "10px 0 4px" }}>Erreurs à corriger</div><Lines items={exo.erreurs_frequentes} /></>,
    });
    out.push({ label: "Bilan", title: "Comment ça s'est passé ?", body: null, bilan: true });
    return out;
  }, [exo, steps, players]);

  if (sibs === undefined) return <main className="pb-page screen no-nav"><Spinner /></main>;
  if (!exo) return <main className="pb-page screen no-nav"><BackButton /><p className="lead">Exercice introuvable.</p></main>;
  const k = Math.min(i, stages.length - 1);
  const st = stages[k];
  const last = k >= stages.length - 1;
  const easier = neighbour(sibs, exo, -1), harder = neighbour(sibs, exo, 1);
  const go = (to: Exercise | undefined, stage = k) => { if (to) { setI(stage); nav(`/exercice/${to.id}/jouer?e=${stage}`, { replace: true }); } };

  return (
    <main className="pb-page screen no-nav">
      <div className="hdr"><BackButton to={`/exercice/${exo.id}`} /><span className="sp" /></div>
      <div className="row" style={{ gap: 6, flexWrap: "wrap", margin: "4px 0 10px" }}>
        <span className={`tag ${exo.difficulte}`}>{DIFF_LABEL[exo.difficulte]}</span><span className="tag">{TYPE_LABEL[exo.type]}</span><span className="tag">{exo.duree_min} min</span>
      </div>
      <div className="lp-progress" role="progressbar" aria-valuemin={1} aria-valuemax={stages.length} aria-valuenow={k + 1} aria-label={`Étape ${k + 1} sur ${stages.length}`}>
        {stages.map((_, n) => <span key={n} className={n <= k ? "on" : ""} />)}
      </div>
      <div className="grid2" style={{ margin: "0 0 10px" }}>
        <button type="button" className="pb-btn" disabled={!easier} onClick={() => go(easier)}>Plus simple</button>
        <button type="button" className="pb-btn" onClick={() => (harder ? go(harder) : setTip(true))}>{harder ? "Plus dur" : "Encore plus dur"}</button>
      </div>
      {st.scene ? <><Court scene={st.scene} stepKey={`${id}-${k}`} />{st.caption ? <p className="pb-subtle" style={{ fontSize: 13, margin: "6px 4px 0" }}>{st.caption}</p> : null}<button type="button" className="pb-btn block" style={{ marginTop: 8 }} onClick={() => nav("/dessin", { state: { scene: st.scene, mode: "attaque", titre: st.title, retour: `/exercice/${id}/jouer?e=${k}` } })}><Icon name="pen" size="sm" /> Dessiner cette situation</button></> : null}
      <div className="pb-glass lp-text" aria-live="polite">
        <small className="lbl">{st.label}</small>
        <h2 className="s" style={{ margin: "0 0 8px" }}>{st.title}</h2>
        {st.bilan ? (
          <>
            <p className="muted-s" style={{ margin: "0 0 10px" }}>Ton retour adapte les prochains entraînements et la stratégie de match.</p>
            <div className="grid3">{FB.map((f) => <button key={f.id} type="button" className={`pb-btn${saved === f.id ? " primary" : ""}`} onClick={async () => { await logExercise(exo.id, exo.lesson_id, f.id, ""); setSaved(f.id); }}>{f.label}</button>)}</div>
            {saved ? <p className="tag seen" style={{ marginTop: 10, display: "inline-flex" }}>Retour enregistré</p> : null}
            <div className="lbl" style={{ margin: "14px 0 6px" }}>Et maintenant ?</div>
            <div className="grid2">
              <button type="button" className="pb-btn" disabled={!easier} onClick={() => go(easier, 0)}>Refaire plus simple</button>
              <button type="button" className="pb-btn" onClick={() => (harder ? go(harder, 0) : setTip(true))}>{harder ? "Refaire plus dur" : "Idée pour durcir"}</button>
            </div>
          </>
        ) : st.body}
      </div>
      <div style={{ height: 96 }} />
      <BottomAction>
        <div style={{ display: "flex", gap: 10 }}>
          {k > 0 ? <button className="pb-btn lg" aria-label="Étape précédente" onClick={() => setI(k - 1)}><Icon name="left" size="sm" /></button> : null}
          <button className="pb-btn primary lg" style={{ flex: 1 }} onClick={last ? () => nav(`/lecons/${exo.lesson_id}?tab=exos`) : () => setI(k + 1)}>{last ? "Terminer" : "Continuer"}</button>
        </div>
      </BottomAction>
      {tip ? (
        <Sheet title="Rendre l'exercice plus difficile" onClose={() => setTip(false)}>
          <p className="body">{exo.variante_plus_difficile}</p>
          <p className="muted-s">Tu es déjà au niveau le plus dur de cet exercice : applique cette variante sur le terrain.</p>
        </Sheet>
      ) : null}
    </main>
  );
}
