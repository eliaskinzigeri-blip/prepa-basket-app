// Une leçon : explication, rôle selon le poste du joueur (arrière par défaut), erreurs fréquentes, à retenir.
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { useApp } from "../state/app";
import { BackButton, Notice, Spinner } from "../components/ui";
import { Practice } from "../components/Practice";
import { loadLessons, loadVocab, markRead, POSTE_LABEL, type Lesson, type VocabEntry } from "../lib/lessons";
import { Footnotes, VocabNotes } from "../components/VocabText";
import type { Position } from "../lib/types";

const ORDER: Position[] = ["meneur", "arriere", "ailier", "ailier_fort", "pivot"];

export default function LessonDetail() {
  const { id } = useParams();
  const { profile } = useApp();
  const [all, setAll] = useState<Lesson[] | null>(null);
  const [vocab, setVocab] = useState<Record<string, VocabEntry[]>>({});
  useEffect(() => {
    loadVocab().then(setVocab).catch(() => undefined).finally(() => loadLessons().then(setAll).catch(() => setAll([])));
  }, []);
  useEffect(() => { if (id) markRead(id); }, [id]);

  if (!all) return <main className="pb-page screen no-nav"><div className="hdr"><BackButton to="/lecons" /></div><Spinner /></main>;
  const i = all.findIndex((l) => l.id === id);
  const l = all[i];
  if (!l) return <main className="pb-page screen no-nav"><div className="hdr"><BackButton to="/lecons" /></div><Notice>Leçon introuvable.</Notice></main>;

  const mine: Position = profile?.position && l.postes[profile.position] ? profile.position : "arriere";
  const others = ORDER.filter((p) => p !== mine && l.postes[p]);
  const next = all[i + 1]?.level === l.level ? all[i + 1] : null;
  // Les astérisques sont posés dans l'ordre d'affichage : sections, rôle, autres postes, erreurs, à retenir.
  const notes = new Footnotes(vocab[l.id] ?? []);

  return (
    <main className="pb-page screen no-nav">
      <div className="hdr"><BackButton to="/lecons" /></div>
      <div className="wrap" style={{ marginTop: 8 }}><span className="pill-sm">{l.theme}</span></div>
      <h1 className="t" style={{ margin: "12px 0 6px" }}>{l.title}</h1>
      <p className="lead" style={{ margin: 0 }}>{l.resume}</p>

      {l.sections.map((s) => (
        <section key={s.titre}>
          <div className="lbl section">{s.titre}</div>
          <p style={{ margin: 0, fontSize: 15, lineHeight: "23px", whiteSpace: "pre-line" }}>{notes.mark(s.texte)}</p>
        </section>
      ))}

      <div className="lbl section">Ton rôle · {POSTE_LABEL[mine]}</div>
      <div className="pb-glass" style={{ padding: "14px 16px", fontSize: 15, lineHeight: "22px", whiteSpace: "pre-line" }}>{notes.mark(l.postes[mine]!)}</div>

      {others.length ? (
        <>
          <div className="lbl section">Si tu joues à un autre poste</div>
          <div className="pb-glass" style={{ padding: "4px 0" }}>
            {others.map((p) => <div key={p} className="pb-li"><div className="t">{POSTE_LABEL[p]}<small style={{ whiteSpace: "pre-line", lineHeight: "20px" }}>{notes.mark(l.postes[p]!)}</small></div></div>)}
          </div>
        </>
      ) : null}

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

      <Practice lessonId={l.id} next={next} />

      {next ? (
        <Link to={`/lecons/${next.id}`} replace className="pb-glass pb-li" style={{ marginTop: 18, borderRadius: 16 }}>
          <div className="t">Leçon suivante<small>{next.title}</small></div>
          <Icon name="right" size="sm" className="pb-muted" />
        </Link>
      ) : null}
    </main>
  );
}
