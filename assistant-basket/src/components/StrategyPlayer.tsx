// Stratégie de match pas à pas : un écran par partie (terrain animé si un schéma existe + texte), bouton Continuer.
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Court } from "./Court";
import { Icon } from "./Icon";
import { RichText } from "./ui";
import { buildStrategyScreens, type TacticSchema } from "../lib/tactics";

export function StrategyPlayer({ strategy, schemas, focusTitle }: { strategy: string; schemas: TacticSchema[]; focusTitle?: string }) {
  const screens = useMemo(() => buildStrategyScreens(strategy, schemas), [strategy, schemas]);
  const nav = useNavigate();
  const loc = useLocation();
  const [qs, setQs] = useSearchParams();
  const [i, setI] = useState(Math.max(0, Number(qs.get("e")) || 0));
  const [ouvert, setOuvert] = useState<Record<number, boolean>>({});
  useEffect(() => {
    if (!focusTitle) return;
    const k = screens.findIndex((s) => s.schema?.titre === focusTitle);
    setI(k >= 0 ? k : 0);
  }, [focusTitle]); // eslint-disable-line react-hooks/exhaustive-deps
  // Une nouvelle stratégie repart du premier écran (sauf si un schéma précis est demandé)
  const premiere = useRef(true);
  useEffect(() => { if (premiere.current) { premiere.current = false; return; } if (!focusTitle) setI(0); }, [strategy]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setQs((q) => { const n = new URLSearchParams(q); n.set("e", String(i)); return n; }, { replace: true }); }, [i]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!screens.length) return null;
  const k = Math.min(i, screens.length - 1);
  const s = screens[k];
  // Description visible par défaut seulement quand il n'y a pas de terrain ; le bouton garde le choix pour chaque écran
  const desc = ouvert[k] ?? !s.scene;
  const setDesc = (v: boolean) => setOuvert((o) => ({ ...o, [k]: v }));
  return (
    <div style={{ marginTop: 12 }}>
      <div className="lp-progress" role="progressbar" aria-valuemin={1} aria-valuemax={screens.length} aria-valuenow={k + 1} aria-label={`Écran ${k + 1} sur ${screens.length}`}>
        {screens.map((_, n) => <span key={n} className={n <= k ? "on" : ""} />)}
      </div>
      {s.scene ? <Court scene={s.scene} terrain={s.terrain} stepKey={`${s.title}-${k}`} /> : null}
      {s.scene ? (
        <p className="lbl" style={{ margin: "8px 2px 0", display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <strong style={{ padding: "3px 10px", borderRadius: 999, background: s.scene.equipe === "defense" ? "rgba(255,120,120,.2)" : "rgba(122,99,255,.3)", color: "#fff" }}>
            {s.scene.equipe === "defense" ? "🛡 Ton équipe DÉFEND" : "🏀 Ton équipe ATTAQUE"}
          </strong>
          <span>Violet = ton équipe · Rouge = l'adversaire · {s.terrain === "complet" ? "Terrain complet : ton panier est en BAS, tu attaques vers le HAUT" : s.scene.equipe === "defense" ? "Terrain retourné : ton panier est en BAS" : "Ton panier d'attaque est en HAUT"}</span>
        </p>
      ) : null}
      <div style={{ margin: "8px 2px 0" }}>
        <small className="lbl">{s.label}</small>
        <h2 className="s" style={{ margin: "2px 0 0" }}>{s.title}</h2>
      </div>
      {desc ? (
        <div className="pb-glass lp-text" aria-live="polite" style={{ marginTop: 8 }}>
          <RichText text={s.text} />
        </div>
      ) : null}
      <div className="sp-bar">
        <div className="sp-row">
          <button type="button" className={`pb-btn${desc ? " primary" : ""}`} aria-pressed={desc} onClick={() => setDesc(!desc)}>{desc ? "Masquer la description" : "Description"}</button>
          {s.scene ? <button type="button" className="pb-btn lg" aria-label="Dessiner cette position" title="Dessiner cette position" onClick={() => nav("/dessin", { state: { scene: s.scene, mode: s.schema?.phase === "defense" || (s.scene?.equipe === "defense") ? "defense" : (s.schema?.phase === "transition" || s.terrain === "complet") ? "transition" : "attaque", systeme: s.schema?.systeme, titre: s.title, retour: `${loc.pathname}?e=${k}` } })}><Icon name="pen" size="sm" /></button> : null}
        </div>
        <div className="sp-row">
          <button type="button" className="pb-btn lg" aria-label="Écran précédent" disabled={k <= 0} onClick={() => setI(k - 1)}><Icon name="left" size="sm" /></button>
          <button type="button" className="pb-btn primary lg" style={{ flex: 1 }} disabled={k >= screens.length - 1} onClick={() => setI(k + 1)}>{k >= screens.length - 1 ? "Fin de la stratégie" : "Continuer"}</button>
        </div>
      </div>
    </div>
  );
}
