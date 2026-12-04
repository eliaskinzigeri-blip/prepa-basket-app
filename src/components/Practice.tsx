// Mise en pratique après une leçon : choix d'action, passe au bon joueur, coupe dessinée au doigt.
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Court } from "./Court";
import { Icon } from "./Icon";
import { Notice } from "./ui";
import { loadPractice } from "../lib/lessons";
import { judgeTrace, resolve, savePractice, type Exercise, type Pt } from "../lib/practice";

type Verdict = { ok: boolean; picked?: number | string } | null;

export function Practice({ lessonId, plusTo, backTo }: { lessonId: string; plusTo: string; backTo: string }) {
  const [list, setList] = useState<Exercise[] | null | undefined>(undefined);
  const [i, setI] = useState(0);
  const [score, setScore] = useState(0);
  const [verdict, setVerdict] = useState<Verdict>(null);
  const [path, setPath] = useState<Pt[]>([]);
  const [hint, setHint] = useState(false);
  const [badStart, setBadStart] = useState(false);

  useEffect(() => { loadPractice().then((p) => setList(p[lessonId] ?? null)).catch(() => setList(null)); }, [lessonId]);
  useEffect(() => { setI(0); setScore(0); setVerdict(null); setPath([]); setHint(false); }, [lessonId]);

  const ex = list?.[i];
  const solution = useMemo(() => {
    if (!ex || ex.type !== "trace") return undefined;
    const me = [...ex.scene.attaque, ...ex.scene.defense].find((u) => u.toi);
    return me ? [resolve(me.pos), ...ex.reponse.map(resolve)] : undefined;
  }, [ex]);

  if (!list) return null;
  const done = i >= list.length;

  const answer = (ok: boolean, picked?: number | string) => { setVerdict({ ok, picked }); if (ok) setScore((s) => s + 1); };
  const advance = () => {
    const last = i + 1 >= list.length;
    if (last) savePractice(lessonId, score, list.length);
    setI(i + 1); setVerdict(null); setPath([]); setHint(false); setBadStart(false);
  };
  const restart = () => { setI(0); setScore(0); setVerdict(null); setPath([]); setHint(false); };

  if (done) {
    return (
      <section aria-live="polite">
        <div className="lbl section">Pratique terminée</div>
        <div className="pb-glass acc-success" style={{ padding: "18px 16px", textAlign: "center" }}>
          <div className="pb-num" style={{ fontSize: 34, fontWeight: 800 }}>{score} / {list.length}</div>
          <p className="pb-muted" style={{ margin: "6px 0 14px" }}>{score === list.length ? "Sans faute : tu as bien assimilé la leçon." : "Relis « Ton rôle » puis retente pour tout réussir."}</p>
          <div style={{ display: "grid", gap: 10 }}>
            <Link to={backTo} replace className="pb-btn primary lg block">Retour au parcours</Link>
            <Link to={plusTo} replace className="pb-btn lg block">Aller plus loin (facultatif)</Link>
            <button className="pb-btn ghost" onClick={restart}>Recommencer</button>
          </div>
        </div>
      </section>
    );
  }

  const joueurMarks = ex!.type === "joueur" && verdict ? { ok: ex!.reponse, ko: verdict.ok ? undefined : String(verdict.picked) } : undefined;

  return (
    <section>
      <div className="lbl section">À toi de jouer · {i + 1}/{list.length}</div>
      <div className="pb-glass acc-primary" style={{ padding: "14px 14px 16px", display: "grid", gap: 12, gridTemplateColumns: "minmax(0, 1fr)" }}>
        <p style={{ margin: 0, fontSize: 16, lineHeight: "23px", fontWeight: 600 }}>{ex!.consigne}</p>

        {ex!.type === "choix" ? (
          <>
            {ex!.scene ? <Court scene={ex!.scene} /> : null}
            <div style={{ display: "grid", gap: 8 }} role="group" aria-label="Réponses">
              {ex!.options.map((o, k) => {
                const good = verdict && k === ex!.bonne, bad = verdict && !verdict.ok && verdict.picked === k;
                return (
                  <button key={k} className="pb-btn block" disabled={Boolean(verdict)} onClick={() => answer(k === ex!.bonne, k)}
                    style={{ justifyContent: "flex-start", textAlign: "left", height: "auto", minHeight: 48, padding: "12px 14px", opacity: 1, whiteSpace: "normal", lineHeight: "21px", minWidth: 0,
                      borderColor: good ? "#2ecc71" : bad ? "#ff5c5c" : undefined, background: good ? "rgba(46,204,113,.15)" : bad ? "rgba(255,92,92,.15)" : undefined }}>
                    {o}
                  </button>
                );
              })}
            </div>
          </>
        ) : null}

        {ex!.type === "joueur" ? (
          <>
            <Court scene={ex!.scene} pick={{ value: verdict ? String(verdict.picked) : null, locked: Boolean(verdict), onPick: (id) => answer(id === ex!.reponse, id) }} marks={joueurMarks} />
            {!verdict ? <p className="pb-subtle" style={{ margin: 0, fontSize: 13 }}>Touche le joueur de ton choix.</p> : null}
          </>
        ) : null}

        {ex!.type === "trace" ? (
          <>
            <Court scene={ex!.scene} solution={verdict ? solution : undefined}
              drawing={{ path, onChange: (p) => { setPath(p); setBadStart(false); }, locked: Boolean(verdict), onBadStart: () => setBadStart(true) }} />
            {!verdict ? (
              <>
                <p className="pb-subtle" style={{ margin: 0, fontSize: 13 }}>{badStart ? "Pose ton doigt sur ton joueur (le violet) puis glisse." : "Pose ton doigt sur ton joueur (le violet) et dessine son déplacement."}</p>
                <div style={{ display: "flex", gap: 10 }}>
                  <button className="pb-btn lg" style={{ flex: 1 }} onClick={() => setPath([])} disabled={!path.length}>Effacer</button>
                  <button className="pb-btn primary lg" style={{ flex: 1 }} disabled={path.length < 3}
                    onClick={() => { const me = [...ex!.scene.attaque, ...ex!.scene.defense].find((u) => u.toi); answer(Boolean(me) && judgeTrace(path, resolve(me!.pos), [ex!.reponse, ...(ex!.autres ?? [])])); }}>Valider</button>
                </div>
              </>
            ) : null}
          </>
        ) : null}

        {!verdict && ex!.indice ? (
          hint ? <Notice>{ex!.indice}</Notice> : <button className="pb-btn ghost" onClick={() => setHint(true)}><Icon name="info" size="sm" />Un indice</button>
        ) : null}

        {verdict ? (
          <>
            <Notice tone={verdict.ok ? "ok" : "error"}><strong>{verdict.ok ? "Bien joué. " : "Pas tout à fait. "}</strong>{ex!.explication}</Notice>
            {ex!.type === "trace" && !verdict.ok ? <p className="pb-subtle" style={{ margin: 0, fontSize: 13 }}>En vert : la route attendue.</p> : null}
            <button className="pb-btn primary lg block" onClick={advance}>{i + 1 >= list.length ? "Voir mon score" : "Exercice suivant"}</button>
          </>
        ) : null}
      </div>
    </section>
  );
}
