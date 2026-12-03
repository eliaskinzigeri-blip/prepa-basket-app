// Texte de leçon avec astérisques sur le premier emploi de chaque mot de vocabulaire.
import { useState, type ReactNode } from "react";
import { findWord, type VocabEntry } from "../lib/lessons";

/** Numérotation des notes dans l'ordre d'apparition à l'écran. Recréée à chaque rendu de la leçon. */
export class Footnotes {
  readonly order: VocabEntry[] = [];
  constructor(private readonly entries: VocabEntry[]) {}
  /** Découpe `text` : le premier emploi (dans tout l'écran) de chaque mot reçoit un astérisque numéroté. */
  mark(text: string): ReactNode[] {
    type Hit = { at: number; entry: VocabEntry };
    const hits: Hit[] = [];
    for (const entry of this.entries) {
      if (this.order.includes(entry)) continue;
      const at = findWord(text, entry.mot);
      if (at >= 0) hits.push({ at, entry });
    }
    hits.sort((a, b) => a.at - b.at);
    const out: ReactNode[] = [];
    let from = 0;
    for (const { at, entry } of hits) {
      if (at < from) continue; // deux mots qui se chevauchent : le second sera marqué ailleurs
      this.order.push(entry);
      const end = at + entry.mot.length, n = this.order.length;
      out.push(text.slice(from, end));
      out.push(<a key={`${entry.mot}-${at}`} href={`#note-${n}`} className="vocab-star" aria-label={`Note ${n} : ${entry.mot}`}
        onClick={(e) => { e.preventDefault(); document.getElementById(`note-${n}`)?.scrollIntoView({ behavior: "smooth", block: "center" }); }}>*{n}</a>);
      from = end;
    }
    out.push(text.slice(from));
    return out;
  }
}

export function VocabNotes({ notes }: { notes: Footnotes }) {
  if (!notes.order.length) return null;
  return (
    <section aria-label="Vocabulaire">
      <div className="lbl section">Vocabulaire</div>
      <div className="pb-glass" style={{ padding: "4px 0" }}>
        {notes.order.map((v, i) => <Note key={v.mot} n={i + 1} v={v} />)}
      </div>
    </section>
  );
}

function Note({ n, v }: { n: number; v: VocabEntry }) {
  const [open, setOpen] = useState(false);
  return (
    <div id={`note-${n}`} className="pb-li" style={{ display: "block", scrollMarginTop: 80 }}>
      <div style={{ fontSize: 15, lineHeight: "22px" }}><strong>*{n} {v.mot}</strong> : {v.definition}</div>
      <button type="button" className="pb-btn ghost" style={{ padding: "4px 0", minHeight: 36 }} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Masquer la situation" : "Situation explicative"}
      </button>
      {open ? <p style={{ margin: "4px 0 8px", fontSize: 15, lineHeight: "22px", padding: "10px 12px", borderRadius: 12, background: "rgba(255,255,255,.06)" }}>{v.situation}</p> : null}
    </div>
  );
}
