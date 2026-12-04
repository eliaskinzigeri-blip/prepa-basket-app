// Lecteur de leçon visuelle : un terrain animé + un court texte par écran, bouton Continuer.
// Sert à la théorie et à « Aller plus loin » ; les mots du vocabulaire sont en violet, cliquables.
import { useEffect, useState } from "react";
import { Court } from "./Court";
import { Icon } from "./Icon";
import { BottomAction } from "./ui";
import { useVocab } from "./VocabText";
import type { Etape, EtapeType, VocabEntry } from "../lib/lessons";
import type { Scene } from "../lib/practice";

export const ETAPE_LABEL: Record<EtapeType, string> = {
  idee: "L'idée", mecanique: "Pas à pas", role: "Ton rôle", erreur: "L'erreur classique", retenir: "À retenir",
  probleme: "Mauvaise situation", sortie: "Comment t'en sortir", meneur: "Si tu joues meneur", pivot: "Si tu joues pivot", ailier: "Si tu joues ailier", autre: "Autre poste", conseil: "Le conseil",
};

interface Props {
  /** Change quand on passe à une autre leçon : le lecteur repart du premier écran. */
  resetKey: string;
  etapes: Etape[];
  vocab: VocabEntry[];
  schemas?: Record<string, Scene>;
  finishLabel: string;
  onFinish: () => void;
}

export function LessonPlayer({ resetKey, etapes, vocab, schemas, finishLabel, onFinish }: Props) {
  const [i, setI] = useState(0);
  const { words, sheet } = useVocab(vocab, schemas);
  useEffect(() => { setI(0); }, [resetKey]);
  const e = etapes[Math.min(i, etapes.length - 1)];
  if (!e) return null;
  const last = i >= etapes.length - 1;
  return (
    <>
      <div className="lp-progress" role="progressbar" aria-valuemin={1} aria-valuemax={etapes.length} aria-valuenow={i + 1} aria-label={`Écran ${i + 1} sur ${etapes.length}`}>
        {etapes.map((_, k) => <span key={k} className={k <= i ? "on" : ""} />)}
      </div>
      <Court scene={e.scene} stepKey={i} />
      <div className="pb-glass lp-text" aria-live="polite">
        <small className="lbl">{ETAPE_LABEL[e.type] ?? ""}</small>
        <p>{words(e.texte)}</p>
      </div>
      <p className="pb-subtle" style={{ fontSize: 12.5, margin: "8px 4px 0" }}>Touche un mot en violet ou une flèche pour son explication.</p>
      <div style={{ height: 170 }} />
      <BottomAction aboveNav>
        <div style={{ display: "flex", gap: 10 }}>
          {i > 0 ? <button className="pb-btn lg" aria-label="Écran précédent" onClick={() => setI(i - 1)}><Icon name="left" size="sm" /></button> : null}
          <button className="pb-btn primary lg" style={{ flex: 1 }} onClick={last ? onFinish : () => setI(i + 1)}>{last ? finishLabel : "Continuer"}</button>
        </div>
      </BottomAction>
      {sheet}
    </>
  );
}
