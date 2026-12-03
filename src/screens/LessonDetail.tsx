// Les trois cases d'une unité du parcours : Théorie, Pratique, Aller plus loin (facultatif).
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { useApp } from "../state/app";
import { BackButton, Notice, Spinner } from "../components/ui";
import { Practice } from "../components/Practice";
import { Footnotes, VocabNotes } from "../components/VocabText";
import { bonusSet, loadLessons, loadPlus, loadVocab, markBonus, markRead, POSTE_LABEL, theoryTexts, findWord, type Lesson, type PlusSituation, type VocabEntry } from "../lib/lessons";
import type { Position } from "../lib/types";

const ORDER: Position[] = ["meneur", "arriere", "ailier", "ailier_fort", "pivot"];
type Step = "theorie" | "pratique" | "plus";

function useLesson() {
  const { id } = useParams();
  const [all, setAll] = useState<Lesson[] | null>(null);
  const [vocab, setVocab] = useState<Record<string, VocabEntry[]>>({});
  useEffect(() => {
    loadVocab().then(setVocab).catch(() => undefined).finally(() => loadLessons().then(setAll).catch(() => setAll([])));
  }, []);
  return { id: id ?? "", all, lesson: all?.find((l) => l.id === id), vocab };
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

/** Case 1 : la théorie (idée, rôle de l'arrière, erreurs, à retenir, vocabulaire). */
export default function LessonDetail() {
  const { id, all, lesson: l, vocab } = useLesson();
  const { profile } = useApp();
  const nav = useNavigate();
  if (!l) return <Missing loading={!all} />;
  const mine: Position = profile?.position && l.postes[profile.position] ? profile.position : "arriere";
  const notes = new Footnotes(vocab[l.id] ?? []);
  return (
    <Shell id={id} step="theorie">
      <Title l={l} />
      <p className="lead" style={{ margin: 0 }}>{l.resume}</p>
      {l.sections.map((s) => (
        <section key={s.titre}>
          <div className="lbl section">{s.titre}</div>
          <p style={{ margin: 0, fontSize: 15, lineHeight: "23px", whiteSpace: "pre-line" }}>{notes.mark(s.texte)}</p>
        </section>
      ))}

      <div className="lbl section">Ton rôle · {POSTE_LABEL[mine]}</div>
      <div className="pb-glass" style={{ padding: "14px 16px", fontSize: 15, lineHeight: "22px", whiteSpace: "pre-line" }}>{notes.mark(l.postes[mine]!)}</div>

      {l.erreurs.length ? (
        <>
          <div className="lbl section">Erreurs fréquentes</div>
          <ul className="pb-glass" style={{ margin: 0, padding: "14px 16px 14px 34px", display: "grid", gap: 8, fontSize: 15, lineHeight: "22px" }}>
            {l.erreurs.map((e, k) => <li key={k}>{notes.mark(e)}</li>)}
          </ul>
        </>
      ) : null}

      <div className="lbl section">À retenir</div>
      <ul className="pb-glass" style={{ margin: 0, padding: "14px 16px 14px 34px", display: "grid", gap: 8, fontSize: 15, lineHeight: "22px" }}>
        {l.retenir.map((e, k) => <li key={k}>{notes.mark(e)}</li>)}
      </ul>

      <VocabNotes notes={notes} />

      <button className="pb-btn primary lg block" style={{ marginTop: 22 }} onClick={() => { markRead(l.id); nav(`/lecons/${l.id}/pratique`, { replace: true }); }}>
        J'ai compris : passer à la pratique <Icon name="right" size="sm" />
      </button>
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
  const { id, all, lesson: l, vocab } = useLesson();
  const { profile } = useApp();
  const [plus, setPlus] = useState<PlusSituation | null | undefined>(undefined);
  const [done, setDone] = useState(() => bonusSet().has(id));
  const nav = useNavigate();
  useEffect(() => { loadPlus().then((p) => setPlus(p[id] ?? null)).catch(() => setPlus(null)); }, [id]);
  if (!l) return <Missing loading={!all} />;
  const mine: Position = profile?.position && l.postes[profile.position] ? profile.position : "arriere";
  const others = ORDER.filter((p) => p !== mine && l.postes[p]);
  // Mots de vocabulaire déjà expliqués dans la théorie : on ne les répète pas ici.
  const th = theoryTexts(l, mine);
  const notes = new Footnotes((vocab[l.id] ?? []).filter((v) => !th.some((t) => findWord(t, v.mot) >= 0)));
  return (
    <Shell id={id} step="plus">
      <Title l={l} />
      <p className="lead" style={{ margin: 0 }}>Pour aller plus loin : les autres postes et un cas où ça tourne mal. Facultatif.</p>

      {others.length ? (
        <>
          <div className="lbl section">Si tu joues à un autre poste</div>
          <div className="pb-glass" style={{ padding: "4px 0" }}>
            {others.map((p) => <div key={p} className="pb-li"><div className="t">{POSTE_LABEL[p]}<small style={{ whiteSpace: "pre-line", lineHeight: "21px", fontSize: 14, color: "var(--ink)", opacity: .9 }}>{notes.mark(l.postes[p]!)}</small></div></div>)}
          </div>
        </>
      ) : null}

      {plus ? (
        <>
          <div className="lbl section">Se sortir d'une mauvaise situation</div>
          <div className="pb-glass" style={{ padding: "14px 16px", display: "grid", gap: 10 }}>
            <strong style={{ fontSize: 16, lineHeight: "22px" }}>{plus.titre}</strong>
            <p style={{ margin: 0, fontSize: 15, lineHeight: "22px" }}>{notes.mark(plus.probleme)}</p>
          </div>
          <div className="lbl section">Comment t'en sortir</div>
          <ol className="pb-glass" style={{ margin: 0, padding: "14px 16px 14px 34px", display: "grid", gap: 8, fontSize: 15, lineHeight: "22px" }}>
            {plus.sortie.map((s, k) => <li key={k}>{notes.mark(s)}</li>)}
          </ol>
          <div style={{ marginTop: 12 }}><Notice>{plus.conseil}</Notice></div>
        </>
      ) : plus === null ? <p className="pb-muted">Pas de contenu supplémentaire pour cette unité.</p> : null}

      <VocabNotes notes={notes} />

      <button className="pb-btn primary lg block" style={{ marginTop: 22 }} onClick={() => { markBonus(l.id); setDone(true); nav("/lecons"); }}>
        {done ? "Retour au parcours" : "Terminé : retour au parcours"}
      </button>
    </Shell>
  );
}
