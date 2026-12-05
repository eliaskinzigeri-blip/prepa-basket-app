// Mode dessin : on trace des flèches sur le terrain, les joueurs bougent, la balle circule, la défense réagit.
import { useCallback, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { Court } from "../components/Court";
import { Icon } from "../components/Icon";
import { BackButton, Chip } from "../components/ui";
import {
  appliquerTrait, ATTAQUES, choisirAttaque, choisirDefense, choisirTransition, DEFENSES, effacerTraits, initialState,
  pousser, retour, TRANSITIONS, versScene, type Cote, type DrawMode, type DrawState, type Historique, type Outil,
} from "../lib/draw";
import { ARROW_NAME, ARROW_STYLE } from "../lib/arrows";
import type { FlecheType, Scene } from "../lib/scene";
import type { Systeme } from "../lib/tactics";

interface Entree { scene?: Scene; mode?: DrawMode; systeme?: Systeme; titre?: string; retour?: string }
const MODES: { id: DrawMode; label: string; aide: string }[] = [
  { id: "attaque", label: "Attaque", aide: "Demi-terrain : tu diriges l'attaque, la défense choisie te suit sans flèches." },
  { id: "defense", label: "Défense", aide: "Terrain retourné : tu dessines l'attaque adverse, ta défense réagit et ses déplacements sont expliqués par des flèches." },
  { id: "transition", label: "Transition", aide: "Terrain complet : tu diriges les deux équipes, rien ne bouge tout seul." },
];
const OUTILS: FlecheType[] = ["passe", "coupe", "dribble", "ecran"];

export function Dessin() {
  const entree = (useLocation().state ?? {}) as Entree;
  const [etat, setEtat] = useState<DrawState>(() => initialState(entree.mode ?? "attaque", { scene: entree.scene, systeme: entree.systeme }));
  const [hist, setHist] = useState<Historique>([]);
  const [libre, setLibre] = useState(true);
  const [outil, setOutil] = useState<FlecheType>("passe");
  const [cote, setCote] = useState<Cote>("attaque");

  const change = useCallback((n: DrawState) => { setHist((h) => pousser(h, etat)); setEtat(n); }, [etat]);
  const trait = useCallback((pts: [number, number][]) => {
    const n = appliquerTrait(etat, pts, libre ? "libre" : (outil as Outil), cote);
    if (n === etat) return;
    if (n.scene !== etat.scene || n.annotations !== etat.annotations) setHist((h) => pousser(h, etat));
    setEtat(n);
  }, [etat, libre, outil, cote]);
  const scene = useMemo(() => versScene(etat), [etat]);
  const mode = MODES.find((m) => m.id === etat.mode)!;
  const nouveau = (m: DrawMode) => { setHist([]); setEtat(initialState(m, { systeme: etat.systeme })); };

  return (
    <main className="pb-page screen">
      <div className="hdr">{entree.retour ? <BackButton to={entree.retour} /> : null}<h1 className="t" style={{ margin: 0 }}>Dessin{entree.titre ? ` · ${entree.titre}` : ""}</h1></div>
      <div className="row" style={{ gap: 6, flexWrap: "wrap", margin: "10px 0" }}>
        {MODES.map((m) => <Chip key={m.id} active={etat.mode === m.id} onClick={() => nouveau(m.id)}>{m.label}</Chip>)}
      </div>
      <p className="muted-s" style={{ margin: "0 2px 8px" }}>{mode.aide}</p>

      <div className="dz">
      <div className="dz-court" style={{ display: "flex", gap: 8, alignItems: "stretch" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Court scene={scene} terrain={etat.terrain} onStroke={trait} annotations={etat.annotations} explain={false} stepKey={`dessin-${etat.mode}-${etat.fleches.length}-${etat.auto.length}`} />
        </div>
        {!libre ? (
          <div role="radiogroup" aria-label="Type de flèche" style={{ display: "flex", flexDirection: "column", gap: 6, justifyContent: "center" }}>
            {OUTILS.map((o) => (
              <button key={o} type="button" role="radio" aria-checked={outil === o} className={`pb-btn${outil === o ? " primary" : ""}`} style={{ padding: "8px 10px", fontSize: 12, borderLeft: `4px solid ${ARROW_STYLE[o].color}` }} onClick={() => setOutil(o)}>{ARROW_NAME[o].replace(" (drive)", "")}</button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="dz-side">
      <p className="muted-s" style={{ minHeight: 20, margin: "6px 2px", color: etat.message ? "#ffd54a" : undefined }} aria-live="polite">
        {etat.message ?? (libre ? "Trace au doigt : passe, écran, drive sont reconnus ; le reste reste en annotation." : `Prochain trait = ${ARROW_NAME[outil]}.`)}
      </p>

      <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
        <Chip active={libre} onClick={() => setLibre(true)}>Dessin libre</Chip>
        <Chip active={!libre} onClick={() => setLibre(false)}>Flèches</Chip>
        {etat.mode === "transition" ? (<>
          <Chip active={cote === "attaque"} swatch="#7a63ff" onClick={() => setCote("attaque")}>Mon équipe</Chip>
          <Chip active={cote === "defense"} swatch="#ff6b6b" onClick={() => setCote("defense")}>Adversaire</Chip>
        </>) : null}
      </div>

      {etat.mode === "transition" ? (
        <><div className="lbl" style={{ margin: "12px 0 6px" }}>Placements de transition</div>
          <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>{TRANSITIONS.map((t) => <Chip key={t.id} onClick={() => { setHist((h) => pousser(h, etat)); setEtat(choisirTransition(etat, t.id)); }}>{t.label}</Chip>)}</div></>
      ) : (<>
        <div className="lbl" style={{ margin: "12px 0 6px" }}>Placement de l'attaque</div>
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>{ATTAQUES.map((a) => <Chip key={a.id} onClick={() => change(choisirAttaque(etat, a.id))}>{a.label}</Chip>)}</div>
        <div className="lbl" style={{ margin: "12px 0 6px" }}>{etat.mode === "defense" ? "Ta défense" : "Défense adverse"}</div>
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>{DEFENSES.map((d) => <Chip key={d.id} active={etat.systeme === d.id} onClick={() => change(choisirDefense(etat, d.id))}>{d.label}</Chip>)}</div>
      </>)}

      <div className="grid2" style={{ margin: "16px 0 0" }}>
        <button type="button" className="pb-btn" disabled={!hist.length} onClick={() => { const r = retour(hist); if (r.etat) { setHist(r.historique); setEtat(r.etat); } }}><Icon name="left" size="sm" /> Annuler</button>
        <button type="button" className="pb-btn" onClick={() => change(effacerTraits(etat))}>Effacer les traits</button>
      </div>
      </div>
      </div>
      <div style={{ height: 96 }} />
    </main>
  );
}
