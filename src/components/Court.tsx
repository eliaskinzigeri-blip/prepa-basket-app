// Demi-terrain SVG : joueurs, balle, tracé au doigt et route attendue.
import { useRef, useState } from "react";
import { dist, resolve, type Pt, type Scene } from "../lib/practice";

const PATH = (pts: Pt[]) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");

interface Props {
  scene: Scene;
  /** Dessin libre du joueur « toi » (exercice trace). */
  drawing?: { path: Pt[]; onChange: (p: Pt[]) => void; locked: boolean; onBadStart: () => void };
  /** Joueur touché (exercice joueur). */
  pick?: { value: string | null; onPick: (id: string) => void; locked: boolean };
  /** Route attendue, affichée après la correction. */
  solution?: Pt[];
  marks?: { ok?: string; ko?: string };
}

export function Court({ scene, drawing, pick, solution, marks }: Props) {
  const ref = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState(false);
  const me = [...scene.attaque, ...scene.defense].find((u) => u.toi);
  const meAt = me ? resolve(me.pos) : null;

  const toCourt = (e: React.PointerEvent): Pt => {
    const svg = ref.current!, m = svg.getScreenCTM()!.inverse();
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
    return [Math.max(0, Math.min(100, p.x)), Math.max(0, Math.min(94, p.y))];
  };
  const down = (e: React.PointerEvent) => {
    if (!drawing || drawing.locked || !meAt) return;
    const p = toCourt(e);
    if (dist(p, meAt) > 14) { drawing.onBadStart(); return; }
    ref.current!.setPointerCapture(e.pointerId);
    setActive(true);
    drawing.onChange([meAt, p]);
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing || !active) return;
    const p = toCourt(e), last = drawing.path[drawing.path.length - 1];
    if (!last || dist(p, last) > 1.2) drawing.onChange([...drawing.path, p]);
  };
  const up = () => setActive(false);

  const unit = (u: Scene["attaque"][number], def: boolean) => {
    const [x, y] = resolve(u.pos);
    const picked = pick?.value === u.id;
    const state = marks?.ok === u.id ? "ok" : marks?.ko === u.id ? "ko" : picked ? "sel" : "";
    const fill = u.toi ? "var(--primary-bright, #7a63ff)" : def ? "none" : u.toi ? "var(--primary-bright, #7a63ff)" : "rgba(255,255,255,.16)";
    const stroke = state === "ok" ? "#2ecc71" : state === "ko" ? "#ff5c5c" : state === "sel" ? "#fff" : u.toi ? "#fff" : def ? "#ff7a7a" : "rgba(255,255,255,.7)";
    return (
      <g key={u.id} transform={`translate(${x} ${y})`} onClick={pick && !pick.locked ? () => pick.onPick(u.id) : undefined}
        style={{ cursor: pick && !pick.locked ? "pointer" : "default" }}>
        {pick ? <circle r="7" fill="transparent" /> : null}
        <circle r={def ? 3.2 : 3.8} fill={fill} stroke={stroke} strokeWidth={state ? 1.2 : 0.8} />
        <text textAnchor="middle" dy="1.2" fontSize={def ? 3 : 3.6} fontWeight="700" fill={u.toi || !def ? "#fff" : "#ff9a9a"} style={{ pointerEvents: "none" }}>{def ? u.id.replace("D", "") : u.id}</text>
        {u.balle ? <circle cx="3.6" cy="-3.6" r="1.8" fill="#ff9b3d" stroke="#7a3b00" strokeWidth=".4" /> : null}
      </g>
    );
  };

  return (
    <svg ref={ref} viewBox="0 0 100 94" role="img" aria-label="Demi-terrain de basket vu du dessus, panier en haut"
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      style={{ width: "100%", display: "block", touchAction: drawing && !drawing.locked ? "none" : "auto", borderRadius: 16, background: "rgba(255,255,255,.05)" }}>
      <g fill="none" stroke="rgba(255,255,255,.35)" strokeWidth=".6">
        <rect x=".3" y=".3" width="99.4" height="93.4" />
        <rect x="34" y="0" width="32" height="39" />
        <path d="M38 39 A12 12 0 0 0 62 39" /><path d="M38 39 A12 12 0 0 1 62 39" strokeDasharray="2 2" />
        <path d="M6 0 V19.4 A45 45 0 0 0 94 19.4 V0" />
        <path d="M42 10 A8 8 0 0 0 58 10" />
        <path d="M44 6 H56" strokeWidth="1" /><circle cx="50" cy="10" r="1.8" stroke="#ff9b3d" />
      </g>
      {solution ? <path d={PATH(solution)} fill="none" stroke="#2ecc71" strokeWidth="1.3" strokeDasharray="3 2" strokeLinecap="round" strokeLinejoin="round" /> : null}
      {drawing && drawing.path.length > 1 ? <path d={PATH(drawing.path)} fill="none" stroke="#7ad7ff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /> : null}
      {scene.defense.map((u) => unit(u, true))}
      {scene.attaque.map((u) => unit(u, false))}
    </svg>
  );
}
