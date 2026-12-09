import { useEffect, useRef, useState } from "react";
import { askReplace, type ExoChoice, type ExoMsg } from "../lib/exoai";
import type { Exercise } from "../lib/types";

interface Props { current: Exercise; candidates: Exercise[]; onPick: (e: Exercise) => void; onClose: () => void }

/** Chat plein écran : le coach décrit ce qu'il veut, l'IA propose jusqu'à 3 exercices pour remplacer l'exercice actuel. */
export function ReplaceSheet({ current, candidates, onPick, onClose }: Props) {
  const [chat, setChat] = useState<ExoMsg[]>([]);
  const [choices, setChoices] = useState<ExoChoice[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const byId = new Map(candidates.map((c) => [c.id, c]));
  useEffect(() => { bottom.current?.scrollIntoView({ block: "end" }); }, [chat, choices, busy]);

  async function send() {
    const t = text.trim(); if (!t || busy) return;
    const msgs: ExoMsg[] = [...chat, { role: "user", content: t }];
    setText(""); setChat(msgs); setBusy(true); setErr(null); setChoices([]);
    try {
      const out = await askReplace(current, candidates, msgs);
      setChat([...msgs, { role: "assistant", content: out.reply || (out.choices.length ? "Voilà ce que je te propose." : "Je n'ai rien trouvé de mieux dans les exercices disponibles. Précise ton besoin ?") }]);
      setChoices(out.choices);
    } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }

  return (
    <div className="sheet" role="dialog" aria-label="Remplacer l'exercice">
      <div className="row between" style={{ marginBottom: 8 }}>
        <h3 style={{ margin: 0 }}>Remplacer l'exercice</h3>
        <button type="button" className="pb-btn" onClick={onClose}>Fermer</button>
      </div>
      <p className="muted-s" style={{ margin: "0 0 8px" }}>Actuel : {current.titre} · {current.duree_min} min</p>
      <div className="sheet-body">
        <div className="chat">
          {chat.length ? null : <p className="muted-s">Dis ce que tu veux (ex. « plus de vitesse », « un exercice pour les pivots », « plus facile pour des débutants »).</p>}
          {chat.map((m, i) => <div key={i} className={`bubble ${m.role === "user" ? "me" : "ai"}`}>{m.content}</div>)}
          {busy ? <div className="bubble ai">L'assistant cherche…</div> : null}
          {choices.map((c) => { const e = byId.get(c.id); return e ? (
            <div key={c.id} className="pb-glass inset" style={{ padding: 12 }}>
              <p className="body-strong" style={{ margin: 0 }}>{e.titre}</p>
              <p className="muted-s" style={{ margin: "2px 0 6px" }}>{e.difficulte} · {e.type.replace("_", " ")} · {e.duree_min} min</p>
              {c.raison ? <p style={{ margin: "0 0 8px" }}>{c.raison}</p> : null}
              <button type="button" className="pb-btn primary" onClick={() => onPick(e)}>Choisir cet exercice</button>
            </div>) : null; })}
          {err ? <p className="muted-s" role="alert" style={{ color: "var(--danger, #ff8a8a)" }}>{err}</p> : null}
          <div ref={bottom} />
        </div>
      </div>
      <div className="composer">
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Ce que tu cherches…" aria-label="Ce que tu cherches" rows={1}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} />
        <button type="button" className="pb-btn primary" disabled={busy || !text.trim()} onClick={() => void send()}>Envoyer</button>
      </div>
    </div>
  );
}
