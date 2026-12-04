// Mots de vocabulaire en violet dans le texte : un toucher ouvre l'explication (avec un terrain si utile).
import { useState, type ReactNode } from "react";
import { Court } from "./Court";
import { Sheet } from "./ui";
import { findWord, type VocabEntry } from "../lib/lessons";
import type { Scene } from "../lib/practice";

/** Découpe `text` : chaque occurrence d'un mot du vocabulaire devient un bouton violet. */
export function VocabWords({ text, entries, onOpen }: { text: string; entries: VocabEntry[]; onOpen: (e: VocabEntry) => void }): ReactNode {
  const hits: { at: number; end: number; entry: VocabEntry }[] = [];
  for (const entry of entries) {
    for (let at = findWord(text, entry.mot); at >= 0; at = findWord(text, entry.mot, at + entry.mot.length)) hits.push({ at, end: at + entry.mot.length, entry });
  }
  hits.sort((a, b) => a.at - b.at || b.end - a.end); // à position égale, le mot le plus long gagne
  const out: ReactNode[] = [];
  let from = 0;
  for (const h of hits) {
    if (h.at < from) continue; // chevauchement : on garde le premier
    out.push(text.slice(from, h.at));
    out.push(<button key={h.at} type="button" className="vocab-word" onClick={() => onOpen(h.entry)}>{text.slice(h.at, h.end)}</button>);
    from = h.end;
  }
  out.push(text.slice(from));
  return out;
}

function Explanation({ entry, scene, onClose }: { entry: VocabEntry; scene?: Scene; onClose: () => void }) {
  const [more, setMore] = useState(false);
  return (
    <Sheet title={entry.mot} onClose={onClose}>
      <p style={{ margin: "0 0 12px", fontSize: 15.5, lineHeight: "23px" }}>{entry.definition}</p>
      {scene ? <div style={{ marginBottom: 12 }}><Court scene={scene} explain={false} /></div> : null}
      <button type="button" className="pb-btn block" aria-expanded={more} onClick={() => setMore(!more)}>{more ? "Masquer la situation" : "Situation explicative"}</button>
      {more ? <p style={{ margin: "12px 0 0", fontSize: 15, lineHeight: "22px", padding: "10px 12px", borderRadius: 12, background: "rgba(255,255,255,.06)" }}>{entry.situation}</p> : null}
    </Sheet>
  );
}

/** Colore les mots de `entries` et gère la fenêtre d'explication. `words(texte)` à placer dans le JSX, `sheet` à la fin. */
export function useVocab(entries: VocabEntry[], schemas?: Record<string, Scene>) {
  const [open, setOpen] = useState<VocabEntry | null>(null);
  return {
    words: (text: string) => <VocabWords text={text} entries={entries} onOpen={setOpen} />,
    sheet: open ? <Explanation entry={open} scene={schemas?.[open.mot]} onClose={() => setOpen(null)} /> : null,
  };
}
