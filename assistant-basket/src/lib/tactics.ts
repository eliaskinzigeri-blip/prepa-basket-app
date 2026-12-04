// Schémas tactiques renvoyés par l'assistant : on valide tout avant de dessiner (une réponse mal formée ne doit jamais casser l'écran).
import { SPOTS, type FlecheType, type Pos, type Scene, type SceneUnit } from "./scene";

export interface TacticSchema { titre: string; phase: "attaque" | "defense" | "transition" | "special"; explication: string; scene: Scene }

const PHASES = ["attaque", "defense", "transition", "special"] as const;
const ARROWS: FlecheType[] = ["passe", "coupe", "dribble", "ecran"];
const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

function pos(p: unknown): Pos | null {
  if (typeof p === "string") return p in SPOTS ? p : null;
  if (Array.isArray(p) && p.length === 2 && num(p[0]) && num(p[1])) return [Math.max(3, Math.min(97, p[0])), Math.max(3, Math.min(90, p[1]))];
  return null;
}
function units(raw: unknown, defense: boolean): SceneUnit[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: SceneUnit[] = [];
  for (const u of raw.slice(0, 5)) {
    const o = u as Record<string, unknown>;
    let id = String(o?.id ?? "").trim();
    if (defense && id && !id.startsWith("D")) id = `D${id}`;
    const p = pos(o?.pos);
    if (!id || !p || seen.has(id)) continue;
    seen.add(id);
    out.push({ id, pos: p, ...(o.balle === true && !defense ? { balle: true } : {}) });
  }
  return out;
}

export function sanitizeSchemas(raw: unknown): TacticSchema[] {
  if (!Array.isArray(raw)) return [];
  const out: TacticSchema[] = [];
  for (const r of raw.slice(0, 4)) {
    const o = r as Record<string, any>;
    const s = o?.scene;
    if (!s) continue;
    const attaque = units(s.attaque, false), defense = units(s.defense, true);
    if (!attaque.length && !defense.length) continue;
    let withBall = false;
    for (const u of attaque) { if (u.balle) { if (withBall) delete u.balle; withBall = true; } }
    const ids = new Set([...attaque, ...defense].map((u) => u.id));
    const ref = (v: unknown): Pos | null => (typeof v === "string" && ids.has(v) ? v : pos(v));
    const fleches = (Array.isArray(s.fleches) ? s.fleches : []).slice(0, 12).flatMap((f: any) => {
      const de = ref(f?.de), vers = ref(f?.vers);
      if (!de || !vers || !ARROWS.includes(f?.type)) return [];
      const via = (Array.isArray(f.via) ? f.via : []).map(pos).filter((x: Pos | null): x is Pos => x !== null).slice(0, 3);
      return [{ type: f.type as FlecheType, de, vers, ...(via.length ? { via } : {}) }];
    });
    const etiquettes = (Array.isArray(s.etiquettes) ? s.etiquettes : []).slice(0, 4).flatMap((e: any) => {
      const p = pos(e?.pos);
      return p && typeof e?.texte === "string" && e.texte.trim() ? [{ pos: p, texte: e.texte.trim().slice(0, 28) }] : [];
    });
    out.push({
      titre: String(o.titre ?? "Schéma").slice(0, 80),
      phase: (PHASES as readonly string[]).includes(o.phase) ? o.phase : "attaque",
      explication: String(o.explication ?? "").slice(0, 500),
      scene: { attaque, defense, fleches, etiquettes },
    });
  }
  return out;
}

/** Les schémas d'une réponse « en direct » remplacent ceux de même phase ; les autres sont conservés. */
export function mergeSchemas(old: TacticSchema[], fresh: TacticSchema[]): TacticSchema[] {
  if (!fresh.length) return old;
  const phases = new Set(fresh.map((s) => s.phase));
  return [...fresh, ...old.filter((s) => !phases.has(s.phase))].slice(0, 6);
}

export interface StrategyScreen { label: string; title: string; text: string; schema?: TacticSchema }

const PHASE_OF = (t: string): TacticSchema["phase"] | null => {
  const s = t.toLowerCase();
  if (s.includes("attaque")) return "attaque";
  if (s.includes("défense") || s.includes("defense")) return "defense";
  if (s.includes("transition")) return "transition";
  if (s.includes("situation")) return "special";
  return null;
};

/** Découpe la stratégie (titres en **gras**) en écrans ; chaque schéma s'affiche avec la section de sa phase. */
export function buildStrategyScreens(strategy: string, schemas: TacticSchema[]): StrategyScreen[] {
  const sections: { title: string; text: string }[] = [];
  for (const line of strategy.split("\n")) {
    const m = /^\s*\*\*([^*]+)\*\*\s*:?\s*(.*)$/.exec(line);
    if (m && (m[2] === "" || /^\(/.test(m[2]) || m[1].length < 60)) sections.push({ title: m[1].replace(/\s*:\s*$/, "").trim(), text: m[2] });
    else if (sections.length) sections[sections.length - 1].text += `\n${line}`;
    else if (line.trim()) sections.push({ title: "Plan de jeu", text: line });
  }
  if (!sections.length && strategy.trim()) sections.push({ title: "Plan de jeu", text: strategy });
  const used = new Set<TacticSchema>();
  const screens: StrategyScreen[] = [];
  const total = sections.length;
  sections.forEach((s, i) => {
    const phase = PHASE_OF(s.title);
    const mine = phase ? schemas.filter((x) => x.phase === phase && !used.has(x)) : [];
    mine.forEach((x) => used.add(x));
    const label = `Partie ${i + 1} sur ${total}`;
    if (!mine.length) { screens.push({ label, title: s.title, text: s.text.trim() }); return; }
    screens.push({ label, title: s.title, text: s.text.trim(), schema: mine[0] });
    for (const x of mine.slice(1)) screens.push({ label, title: x.titre, text: x.explication, schema: x });
  });
  // Schémas dont la phase n'a pas de section : écrans en plus, avant la fin
  const extra = schemas.filter((x) => !used.has(x)).map((x) => ({ label: "Schéma", title: x.titre, text: x.explication, schema: x }));
  screens.splice(Math.max(0, screens.length - 2), 0, ...extra);
  return screens;
}
