// Schémas tactiques renvoyés par l'assistant : on valide tout avant de dessiner (une réponse mal formée ne doit jamais casser l'écran).
import { SPOTS, dist, resolve, type FlecheType, type Pos, type Pt, type Scene, type SceneUnit } from "./scene";

export interface TacticFrame { legende: string; scene: Scene }
/** `etapes` : images successives du schéma (départ, puis chaque déplacement) ; `scene` = la dernière image. */
export interface TacticSchema { titre: string; phase: "attaque" | "defense" | "transition" | "special"; explication: string; scene: Scene; etapes?: TacticFrame[] }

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

/** Une scène de l'IA devient une scène valide : 5 joueurs par équipe au maximum (10 sur le terrain, jamais plus). */
function sanitizeScene(s: any): Scene | null {
  if (!s || typeof s !== "object") return null;
  const attaque = units(s.attaque, false), defense = units(s.defense, true);
  if (!attaque.length && !defense.length) return null;
  let withBall = false;
  for (const u of attaque) { if (u.balle) { if (withBall) delete u.balle; withBall = true; } }
  const ids = new Set([...attaque, ...defense].map((u) => u.id));
  const ref = (v: unknown): Pos | null => (typeof v === "string" && ids.has(v) ? v : pos(v));
  const fleches = (Array.isArray(s.fleches) ? s.fleches : []).slice(0, 8).flatMap((f: any) => {
    const de = ref(f?.de), vers = ref(f?.vers);
    if (!de || !vers || !ARROWS.includes(f?.type)) return [];
    const via = (Array.isArray(f.via) ? f.via : []).map(pos).filter((x: Pos | null): x is Pos => x !== null).slice(0, 3);
    return [{ type: f.type as FlecheType, de, vers, ...(via.length ? { via } : {}) }];
  });
  const etiquettes = (Array.isArray(s.etiquettes) ? s.etiquettes : []).slice(0, 3).flatMap((e: any) => {
    const p = pos(e?.pos);
    return p && typeof e?.texte === "string" && e.texte.trim() ? [{ pos: p, texte: e.texte.trim().slice(0, 28) }] : [];
  });
  return { attaque, defense, fleches, etiquettes };
}
/** Notre équipe est dans « defense » pour un schéma de défense, dans « attaque » sinon. */
const withSide = (sc: Scene, phase: string): Scene => ({ ...sc, equipe: phase === "defense" ? "defense" : "attaque" });

/**
 * Image suivante = résultat des flèches de l'image précédente : celui qui coupe, dribble ou pose l'écran
 * se retrouve au bout de sa flèche, et la passe donne la balle au receveur. Ainsi le terrain évolue vraiment
 * à chaque « Continuer », même si l'IA a redessiné presque les mêmes positions.
 */
export function advanceFrame(prev: Scene, next: Scene): Scene {
  const byId = new Map([...prev.attaque, ...prev.defense].map((u) => [u.id, u]));
  const target = (v: Pos): Pt | null => {
    if (typeof v === "string") { const u = [...prev.attaque, ...prev.defense].find((x) => x.id === v); return u ? resolve(u.pos) : v in SPOTS ? SPOTS[v] : null; }
    return v;
  };
  const moved = new Map<string, Pt>();
  let holder: string | null = prev.attaque.find((u) => u.balle)?.id ?? null;
  for (const f of prev.fleches ?? []) {
    const from = typeof f.de === "string" && byId.has(f.de) ? f.de : null;
    if (!from) continue;
    if (f.type === "passe") {
      if (typeof f.vers === "string" && byId.has(f.vers)) holder = f.vers;
      continue;
    }
    const end = target(f.vers ?? (f.via ?? [])[0]);
    if (end && dist(resolve(byId.get(from)!.pos), end) >= 5) moved.set(from, [end[0], end[1]]);
  }
  if (!moved.size && holder === (prev.attaque.find((u) => u.balle)?.id ?? null)) return next;
  const nextIds = new Set(next.attaque.map((u) => u.id));
  const nextDef = next.defense.map((u) => (moved.has(u.id) ? { ...u, pos: moved.get(u.id) as Pos } : u));
  const base = next.attaque.length >= prev.attaque.length ? next.attaque : [...next.attaque, ...prev.attaque.filter((u) => !nextIds.has(u.id))];
  const attaque = base.map((u) => {
    const { balle: _b, ...rest } = u;
    const at = moved.get(u.id);
    return { ...rest, pos: (at ?? u.pos) as Pos, ...(u.id === holder ? { balle: true } : {}) };
  });
  return { ...next, attaque, defense: nextDef };
}

export function sanitizeSchemas(raw: unknown): TacticSchema[] {
  if (!Array.isArray(raw)) return [];
  const out: TacticSchema[] = [];
  for (const r of raw.slice(0, 4)) {
    const o = r as Record<string, any>;
    const frames: TacticFrame[] = (Array.isArray(o?.etapes) ? o.etapes : []).slice(0, 4).flatMap((e: any) => {
      const sc = sanitizeScene(e?.scene);
      return sc ? [{ legende: String(e?.legende ?? "").slice(0, 400), scene: sc }] : [];
    });
    for (let k = 1; k < frames.length; k++) frames[k] = { ...frames[k], scene: advanceFrame(frames[k - 1].scene, frames[k].scene) };
    const press = /pression|tout.terrain|presse|piège|piege/i.test([o?.titre, o?.explication, ...frames.map((f) => f.legende)].join(" "));
    if (o?.phase === "defense" && !press) {
      // défense installée : nos défenseurs restent dans la zone du panier (jamais au-delà du haut de la raquette)
      const hold = (sc: Scene): Scene => ({ ...sc, defense: sc.defense.map((u) => { const [x, y] = resolve(u.pos); return y > 46 ? { ...u, pos: [x, 46] as Pt } : u; }) });
      for (let k = 0; k < frames.length; k++) frames[k] = { ...frames[k], scene: hold(frames[k].scene) };
    }
    const ph = (PHASES as readonly string[]).includes(o?.phase) ? (o.phase as string) : "attaque";
    for (let k = 0; k < frames.length; k++) frames[k] = { ...frames[k], scene: withSide(frames[k].scene, ph) };
    const single = sanitizeScene(o?.scene);
    const scene = frames.length ? frames[frames.length - 1].scene : single ? withSide(single, ph) : null;
    if (!scene) continue;
    out.push({
      titre: String(o.titre ?? "Schéma").slice(0, 80),
      phase: (PHASES as readonly string[]).includes(o.phase) ? o.phase : "attaque",
      explication: String(o.explication ?? "").slice(0, 500),
      scene, ...(frames.length ? { etapes: frames } : {}),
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

export interface StrategyScreen { label: string; title: string; text: string; schema?: TacticSchema; scene?: Scene }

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
  /** Un schéma = un écran par image (départ, puis chaque déplacement), chacune avec sa légende. */
  const framesOf = (x: TacticSchema, label: string): StrategyScreen[] => {
    const fr = x.etapes?.length ? x.etapes : [{ legende: x.explication, scene: x.scene }];
    return fr.map((f, k) => ({ label: fr.length > 1 ? `${label} · image ${k + 1} sur ${fr.length}` : label, title: x.titre, text: f.legende, schema: x, scene: f.scene }));
  };
  sections.forEach((s, i) => {
    const phase = PHASE_OF(s.title);
    const mine = phase ? schemas.filter((x) => x.phase === phase && !used.has(x)) : [];
    mine.forEach((x) => used.add(x));
    const label = `Partie ${i + 1} sur ${total}`;
    // 1) le texte de la partie (avec le terrain de départ du premier schéma) ; 2) chaque image des schémas
    screens.push({ label, title: s.title, text: s.text.trim(), ...(mine[0] ? { schema: mine[0], scene: (mine[0].etapes?.[0] ?? mine[0]).scene } : {}) });
    for (const x of mine) {
      const fr = framesOf(x, label);
      screens.push(...(x.etapes?.length ? fr.slice(0) : mine[0] === x ? [] : fr));
    }
  });
  // Schémas dont la phase n'a pas de section : écrans en plus, avant la fin
  const extra = schemas.filter((x) => !used.has(x)).flatMap((x) => framesOf(x, "Schéma"));
  screens.splice(Math.max(0, screens.length - 2), 0, ...extra);
  return screens;
}
