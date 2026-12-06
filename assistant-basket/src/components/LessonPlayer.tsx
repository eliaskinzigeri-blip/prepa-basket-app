// Lecteur de leçon visuelle : un terrain animé + un court texte par écran, bouton Continuer.
// Sert à la théorie et à « Aller plus loin » ; les mots du vocabulaire sont en bleu, cliquables.
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Court } from "./Court";
import { Icon } from "./Icon";
import { BottomAction } from "./ui";
import { useVocab } from "./VocabText";
import { ETAPE_LABEL, type Etape, type VocabEntry } from "../lib/interactive";
import type { Scene } from "../lib/scene";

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
  const [qs, setQs] = useSearchParams();
  const nav = useNavigate();
  const loc = useLocation();
  // L'écran en cours est gardé dans l'adresse (?e=) : en revenant du dessin, on retrouve la bonne étape
  const [i, setI] = useState(Math.max(0, Number(qs.get("e")) || 0));
  const { words, sheet } = useVocab(vocab, schemas);
  const premiere = useRef(true);
  useEffect(() => { if (premiere.current) { premiere.current = false; return; } setI(0); }, [resetKey]);
  useEffect(() => { setQs((q) => { const n = new URLSearchParams(q); n.set("e", String(i)); return n; }, { replace: true }); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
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
      <p className="pb-subtle" style={{ fontSize: 12.5, margin: "8px 4px 0" }}>Touche un mot en bleu ou une flèche pour son explication.</p>
      <div style={{ height: 96 }} />
      <BottomAction>
        <div style={{ display: "flex", gap: 10 }}>
          {i > 0 ? <button className="pb-btn lg" aria-label="Écran précédent" onClick={() => setI(i - 1)}><Icon name="left" size="sm" /></button> : null}
          <button className="pb-btn lg" aria-label="Dessiner cette situation" title="Dessiner cette situation" onClick={() => nav("/dessin", { state: { scene: e.scene, mode: e.scene.equipe === "defense" ? "defense" : "attaque", titre: ETAPE_LABEL[e.type] ?? "Leçon", retour: `${loc.pathname}?e=${i}` } })}><Icon name="pen" size="sm" /></button>
          <button className="pb-btn primary lg" style={{ flex: 1 }} onClick={last ? onFinish : () => setI(i + 1)}>{last ? finishLabel : "Continuer"}</button>
        </div>
      </BottomAction>
      {sheet}
    </>
  );
}
