// Les trois cases d'une unité du parcours : Théorie, Pratique, Aller plus loin (facultatif).
import { IS_AMI } from "../lib/edition";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useApp } from "../state/app";
import { BackButton, BottomNav, Notice, Spinner } from "../components/ui";
import { Practice } from "../components/Practice";
import { LessonPlayer } from "../components/LessonPlayer";
import { useVocab } from "../components/VocabText";
import { bonusSet, loadEtapes, loadLessons, loadPlus, loadPlusEtapes, loadVocab, markBonus, markRead, POSTE_LABEL, type Etape, type Lesson, type LessonVisuelle, type PlusSituation, type VocabEntry } from "../lib/lessons";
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
    <main className="pb-page screen">
      <div className="hdr"><BackButton to="/lecons" label="Parcours" /></div>
      <nav className="pb-chips" aria-label="Étapes de l'unité" style={{ marginTop: 8 }}>
        {tabs.map(([s, label, to]) => <Link key={s} to={to} replace style={{ textDecoration: "none" }} className={`pb-chip${s === step ? " active" : ""}`} aria-current={s === step ? "step" : undefined}>{label}</Link>)}
      </nav>
      {children}
      <BottomNav />
    </main>
  );
}

const Missing = ({ loading }: { loading: boolean }) => (
  <main className="pb-page screen"><div className="hdr"><BackButton to="/lecons" label="Parcours" /></div>{loading ? <Spinner /> : <Notice>Leçon introuvable.</Notice>}<BottomNav /></main>
);

function Title({ l }: { l: Lesson }) {
  return (
    <>
      <div className="wrap" style={{ marginTop: 14 }}><span className="pill-sm">{l.theme}</span></div>
      <h1 className="t" style={{ margin: "12px 0 6px" }}>{l.title}</h1>
    </>
  );
}

/** Case 1 : la théorie, en écrans successifs sur un terrain (les joueurs bougent à chaque « Continuer »). */
export default function LessonDetail() {
  const { id, all, lesson: l, vocab, visuel } = useLesson();
  const nav = useNavigate();
  if (!l) return <Missing loading={!all} />;
  const etapes: Etape[] = visuel[id]?.etapes ?? [];
  const toPractice = () => { markRead(l.id); nav(`/lecons/${l.id}/pratique`, { replace: true }); };
  return (
    <Shell id={id} step="theorie">
      <h1 className="t" style={{ margin: "14px 0 10px", fontSize: 22 }}>{l.title}</h1>
      {etapes.length ? (
        <LessonPlayer resetKey={id} etapes={etapes} vocab={vocab[id] ?? []} schemas={visuel[id]?.schemas} finishLabel="Passer à la pratique" onFinish={toPractice} />
      ) : (
        <>
          <p className="lead">{l.resume}</p>
          <button className="pb-btn primary lg block" style={{ marginTop: 18 }} onClick={toPractice}>Passer à la pratique</button>
        </>
      )}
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
  const [pe, setPe] = useState<Etape[] | null | undefined>(undefined);
  const [done, setDone] = useState(() => bonusSet().has(id));
  const nav = useNavigate();
  useEffect(() => { loadPlus().then((p) => setPlus(p[id] ?? null)).catch(() => setPlus(null)); }, [id]);
  useEffect(() => { loadPlusEtapes().then((p) => setPe(p[id]?.etapes ?? null)).catch(() => setPe(null)); }, [id]);
  if (!l) return <Missing loading={!all} />;
  const mine: Position = profile?.position && l.postes[profile.position] ? profile.position : (IS_AMI ? "ailier_fort" : "arriere");
  const others = ORDER.filter((p) => p !== mine && l.postes[p]);
  const finish = () => { markBonus(l.id); setDone(true); nav("/lecons"); };
  if (pe === undefined) return <Shell id={id} step="plus"><Spinner /></Shell>;
  if (pe) {
    return (
      <Shell id={id} step="plus">
        <h1 className="t" style={{ margin: "14px 0 10px", fontSize: 22 }}>{l.title}</h1>
        <LessonPlayer resetKey={id} etapes={pe} vocab={vocab[id] ?? []} schemas={visuel[id]?.schemas} finishLabel={done ? "Retour au parcours" : "Terminé : retour au parcours"} onFinish={finish} />
      </Shell>
    );
  }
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

      <button className="pb-btn primary lg block" style={{ marginTop: 22 }} onClick={finish}>
        {done ? "Retour au parcours" : "Terminé : retour au parcours"}
      </button>
    </Shell>
  );
}
