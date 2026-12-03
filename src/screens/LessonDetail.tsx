// Les trois cases d'une unité du parcours : Théorie, Pratique, Aller plus loin (facultatif).
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { useApp } from "../state/app";
import { BackButton, BottomAction, Notice, Spinner } from "../components/ui";
import { Practice } from "../components/Practice";
import { Court } from "../components/Court";
import { useVocab } from "../components/VocabText";
import { bonusSet, loadEtapes, loadLessons, loadPlus, loadVocab, markBonus, markRead, POSTE_LABEL, type Etape, type EtapeType, type Lesson, type LessonVisuelle, type PlusSituation, type VocabEntry } from "../lib/lessons";
import type { Position } from "../lib/types";

const ORDER: Position[] = ["meneur", "arriere", "ailier", "ailier_fort", "pivot"];
type Step = "theorie" | "pratique" | "plus";

function useLesson() {
  const { id } = useParams();
  const [all, setAll] = useState<Lesson[] | null>(null);
  const [vocab, setVocab] = useState<Record<string, VocabEntry[]>>({});
  const [visuel, setVisuel] = useState<Record<string, LessonVisuelle>>({});
  useEffect(() => {
    Promise.all([loadVocab().then(setVocab), loadEtapes().then(setVisuel)]).catch(() => undefined).finally(() => loadLessons().then(setAll).catch(() => setAll([])));
  }, []);
  return { id: id ?? "", all, lesson: all?.find((l) => l.id === id), vocab, visuel };
}

function Shell({ id, step, children }: { id: string; step: Step; children: ReactNode }) {
  const tabs: [Step, string, string][] = [["theorie", "Théorie", `/lecons/${id}`], ["pratique", "Pratique", `/lecons/${id}/pratique`], ["plus", "Aller plus loin", `/lecons/${id}/plus`]];
  return (
    <main className="pb-page screen no-nav">
      <div className="hdr"><BackButton to="/lecons" label="Parcours" /></div>
      <nav className="pb-chips" aria-label="Étapes de l'unité" style={{ marginTop: 8 }}>
        {tabs.map(([s, label, to]) => <Link key={s} to={to} replace style={{ textDecoration: "none" }} className={`pb-chip${s === step ? " active" : ""}`} aria-current={s === step ? "step" : undefined}>{label}</Link>)}
      </nav>
      {children}
    </main>
  );
}

const Missing = ({ loading }: { loading: boolean }) => (
  <main className="pb-page screen no-nav"><div className="hdr"><BackButton to="/lecons" label="Parcours" /></div>{loading ? <Spinner /> : <Notice>Leçon introuvable.</Notice>}</main>
);

function Title({ l }: { l: Lesson }) {
  return (
    <>
      <div className="wrap" style={{ marginTop: 14 }}><span className="pill-sm">{l.theme}</span></div>
      <h1 className="t" style={{ margin: "12px 0 6px" }}>{l.title}</h1>
    </>
  );
}

const ETAPE_LABEL: Record<EtapeType, string> = { idee: "L'idée", mecanique: "Pas à pas", role: "Ton rôle", erreur: "L'erreur classique", retenir: "À retenir" };

/** Case 1 : la théorie, en écrans successifs sur un terrain (les joueurs bougent à chaque « Continuer »). */
export default function LessonDetail() {
  const { id, all, lesson: l, vocab, visuel } = useLesson();
  const nav = useNavigate();
  const [i, setI] = useState(0);
  const v = visuel[id];
  const { words, sheet } = useVocab(vocab[id] ?? [], v?.schemas);
  useEffect(() => { setI(0); }, [id]);
  if (!l) return <Missing loading={!all} />;
  const etapes: Etape[] = v?.etapes ?? [];
  const e = etapes[Math.min(i, etapes.length - 1)];
  const last = i >= etapes.length - 1;
  const toPractice = () => { markRead(l.id); nav(`/lecons/${l.id}/pratique`, { replace: true }); };
  return (
    <Shell id={id} step="theorie">
      <h1 className="t" style={{ margin: "14px 0 10px", fontSize: 22 }}>{l.title}</h1>
      {e ? (
        <>
          <div className="lp-progress" role="progressbar" aria-valuemin={1} aria-valuemax={etapes.length} aria-valuenow={i + 1} aria-label={`Écran ${i + 1} sur ${etapes.length}`}>
            {etapes.map((_, k) => <span key={k} className={k <= i ? "on" : ""} />)}
          </div>
          <Court scene={e.scene} stepKey={i} />
          <div className="pb-glass lp-text" aria-live="polite">
            <small className="lbl">{ETAPE_LABEL[e.type] ?? ""}</small>
            <p>{words(e.texte)}</p>
          </div>
          <p className="pb-subtle" style={{ fontSize: 12.5, margin: "8px 4px 0" }}>Touche un mot en violet pour son explication.</p>
          <div style={{ height: 96 }} />
          <BottomAction>
            <div style={{ display: "flex", gap: 10 }}>
              {i > 0 ? <button className="pb-btn lg" aria-label="Écran précédent" onClick={() => setI(i - 1)}><Icon name="left" size="sm" /></button> : null}
              {last
                ? <button className="pb-btn primary lg" style={{ flex: 1 }} onClick={toPractice}>Passer à la pratique</button>
                : <button className="pb-btn primary lg" style={{ flex: 1 }} onClick={() => setI(i + 1)}>Continuer</button>}
            </div>
          </BottomAction>
        </>
      ) : (
        <>
          <p className="lead">{l.resume}</p>
          <button className="pb-btn primary lg block" style={{ marginTop: 18 }} onClick={toPractice}>Passer à la pratique</button>
        </>
      )}
      {sheet}
    </Shell>
  );
}

/** Case 2 : la pratique (choix, passe, tracé). */
export function LessonPractice() {
  const { id, all, lesson: l } = useLesson();
  if (!l) return <Missing loading={!all} />;
  return (
    <Shell id={id} step="pratique">
      <Title l={l} />
      <Practice lessonId={l.id} plusTo={`/lecons/${l.id}/plus`} backTo="/lecons" />
    </Shell>
  );
}

/** Case 3, facultative : les autres postes et comment se sortir d'une mauvaise situation. */
export function LessonPlus() {
  const { id, all, lesson: l, vocab, visuel } = useLesson();
  const { profile } = useApp();
  const { words, sheet } = useVocab(vocab[id] ?? [], visuel[id]?.schemas);
  const [plus, setPlus] = useState<PlusSituation | null | undefined>(undefined);
  const [done, setDone] = useState(() => bonusSet().has(id));
  const nav = useNavigate();
  useEffect(() => { loadPlus().then((p) => setPlus(p[id] ?? null)).catch(() => setPlus(null)); }, [id]);
  if (!l) return <Missing loading={!all} />;
  const mine: Position = profile?.position && l.postes[profile.position] ? profile.position : "arriere";
  const others = ORDER.filter((p) => p !== mine && l.postes[p]);
  return (
    <Shell id={id} step="plus">
      <Title l={l} />
      <p className="lead" style={{ margin: 0 }}>Pour aller plus loin : les autres postes et un cas où ça tourne mal. Facultatif.</p>

      {others.length ? (
        <>
          <div className="lbl section">Si tu joues à un autre poste</div>
          <div className="pb-glass" style={{ padding: "4px 0" }}>
            {others.map((p) => <div key={p} className="pb-li"><div className="t">{POSTE_LABEL[p]}<small style={{ whiteSpace: "pre-line", lineHeight: "21px", fontSize: 14, color: "var(--ink)", opacity: .9 }}>{words(l.postes[p]!)}</small></div></div>)}
          </div>
        </>
      ) : null}

      {plus ? (
        <>
          <div className="lbl section">Se sortir d'une mauvaise situation</div>
          <div className="pb-glass" style={{ padding: "14px 16px", display: "grid", gap: 10 }}>
            <strong style={{ fontSize: 16, lineHeight: "22px" }}>{plus.titre}</strong>
            <p style={{ margin: 0, fontSize: 15, lineHeight: "22px" }}>{words(plus.probleme)}</p>
          </div>
          <div className="lbl section">Comment t'en sortir</div>
          <ol className="pb-glass" style={{ margin: 0, padding: "14px 16px 14px 34px", display: "grid", gap: 8, fontSize: 15, lineHeight: "22px" }}>
            {plus.sortie.map((s, k) => <li key={k}>{words(s)}</li>)}
          </ol>
          <div style={{ marginTop: 12 }}><Notice>{plus.conseil}</Notice></div>
        </>
      ) : plus === null ? <p className="pb-muted">Pas de contenu supplémentaire pour cette unité.</p> : null}

      {sheet}

      <button className="pb-btn primary lg block" style={{ marginTop: 22 }} onClick={() => { markBonus(l.id); setDone(true); nav("/lecons"); }}>
        {done ? "Retour au parcours" : "Terminé : retour au parcours"}
      </button>
    </Shell>
  );
}
