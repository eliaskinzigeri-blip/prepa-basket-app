// Stratégie de match pas à pas : un écran par partie (terrain animé si un schéma existe + texte), bouton Continuer.
import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Court } from "./Court";
import { Icon } from "./Icon";
import { RichText } from "./ui";
import { buildStrategyScreens, type TacticSchema } from "../lib/tactics";

export function StrategyPlayer({ strategy, schemas, focusTitle }: { strategy: string; schemas: TacticSchema[]; focusTitle?: string }) {
  const screens = useMemo(() => buildStrategyScreens(strategy, schemas), [strategy, schemas]);
  const nav = useNavigate();
  const loc = useLocation();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!focusTitle) { setI(0); return; }
    const k = screens.findIndex((s) => s.schema?.titre === focusTitle);
    setI(k >= 0 ? k : 0);
  }, [focusTitle]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!screens.length) return null;
  const k = Math.min(i, screens.length - 1);
  const s = screens[k];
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
      {s.scene ? (
        <button type="button" className="pb-btn block" style={{ marginTop: 8 }} onClick={() => nav("/dessin", { state: { scene: s.scene, mode: s.schema?.phase === "defense" || (s.scene?.equipe === "defense") ? "defense" : (s.schema?.phase === "transition" || s.terrain === "complet") ? "transition" : "attaque", systeme: s.schema?.systeme, titre: s.title, retour: loc.pathname } })}><Icon name="pen" size="sm" /> Dessiner cette situation</button>
      ) : null}
      <div className="pb-glass lp-text" aria-live="polite">
        <small className="lbl">{s.label}</small>
        <h2 className="s" style={{ margin: "0 0 8px" }}>{s.title}</h2>
        <RichText text={s.text} />
      </div>
      <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
        {k > 0 ? <button type="button" className="pb-btn lg" aria-label="Écran précédent" onClick={() => setI(k - 1)}><Icon name="left" size="sm" /></button> : null}
        <button type="button" className="pb-btn primary lg" style={{ flex: 1 }} disabled={k >= screens.length - 1} onClick={() => setI(k + 1)}>{k >= screens.length - 1 ? "Fin de la stratégie" : "Continuer"}</button>
      </div>
    </div>
  );
}
