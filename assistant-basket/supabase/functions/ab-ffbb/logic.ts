// Logique pure du connecteur FFBB de l'Assistant basket (sans API Deno, testée avec vitest).
// Une équipe = catégorie + sexe + nom d'équipe dans le club (« U15 · M · CHERENG ABC »), et NON une poule :
// la phase la plus récente est choisie automatiquement, et les matchs des autres catégories ne se mélangent jamais.
export type M = Record<string, any>;

export const catOf = (comp: string): string => {
  const u = /\b(U\s?\d{1,2})\b/i.exec(comp)?.[1];
  return u ? u.toUpperCase().replace(/\s/g, "") : comp.trim() ? "SENIORS" : ""; // sans « U15 » dans le nom (Pré-régionale, Départementale seniors…) : seniors
};
export const sexeOf = (comp: string): "M" | "F" | "X" | "" => (/f[ée]minin/i.test(comp) ? "F" : /masculin/i.test(comp) ? "M" : /mixte/i.test(comp) ? "X" : "");
export const phaseOf = (comp: string): number => Number(/phase\s*(\d+)/i.exec(comp)?.[1] ?? 0);
const rank = (cat: string) => (cat === "SENIORS" ? 99 : Number(/\d+/.exec(cat)?.[0] ?? 0));
const keyOf = (m: M) => `${catOf(String(m.competition ?? ""))}|${sexeOf(String(m.competition ?? ""))}|${m.team ?? ""}`;
const valid = (m: M) => /^\d{4}-\d{2}-\d{2}$/.test(String(m.dateISO ?? "")) && !(/adversaire inconnu/i.test(String(m.opponent)) && m.scoreLocal == null);

/** Compétition la plus récente d'une liste de matchs : phase la plus haute, puis dernier match. */
function latest(ms: M[]): { phase: number; competition: string } | null {
  let best: { phase: number; competition: string; date: string } | null = null;
  for (const m of ms) {
    const p = phaseOf(String(m.competition ?? "")), d = String(m.dateISO ?? "");
    if (!best || p > best.phase || (p === best.phase && d > best.date)) best = { phase: p, competition: String(m.competition ?? ""), date: d };
  }
  return best ? { phase: best.phase, competition: best.competition } : null;
}

const labelOf = (cat: string, sexe: string, competition: string) => `${cat === "SENIORS" ? "Seniors" : cat} ${sexe === "X" ? "mixte" : sexe}`.trim() + (competition ? ` · ${competition}` : "");

export function buildTeams(all: M[], engagements: M[] = []): { id: string; label: string }[] {
  const groups = new Map<string, M[]>();
  for (const m of all.filter(valid)) {
    const cat = catOf(String(m.competition ?? ""));
    if (!cat) continue;
    const k = keyOf(m);
    groups.set(k, [...(groups.get(k) ?? []), m]);
  }
  const rows = [...groups].map(([id, ms]) => {
    const [cat, sexe, team] = id.split("|");
    return { id, cat, sexe, team, label: labelOf(cat, sexe, latest(ms)!.competition) };
  });
  // Équipes engagées mais sans match publié pour l'instant
  for (const e of engagements) {
    const comp = String(e.competition ?? ""), cat = catOf(comp), sexe = sexeOf(comp);
    if (!cat || !sexe || rows.some((r) => r.cat === cat && r.sexe === sexe)) continue;
    rows.push({ id: `${cat}|${sexe}|`, cat, sexe, team: "", label: labelOf(cat, sexe, comp) });
  }
  rows.sort((a, b) => rank(b.cat) - rank(a.cat) || a.sexe.localeCompare(b.sexe) || a.team.localeCompare(b.team, "fr"));
  return rows.map((r, i) => {
    const same = rows.filter((x) => x.cat === r.cat && x.sexe === r.sexe);
    const n = same.indexOf(rows[i]) + 1;
    return { id: r.id, label: same.length > 1 ? `${r.label} (équipe ${n})` : r.label };
  });
}

/** Retrouve l'identifiant d'équipe à partir de l'ancien libellé « U15 M · … » (équipes enregistrées avant ce connecteur). */
export function keyFromLabel(all: M[], label: string): string | null {
  const head = label.split(" · ")[0] ?? "";
  const cat = catOf(head), sexe = /mixte/i.test(head) ? "X" : /\bF\b/.test(head) ? "F" : /\bM\b/.test(head) ? "M" : "";
  const ms = all.filter((m) => valid(m) && catOf(String(m.competition ?? "")) === cat && (!sexe || sexeOf(String(m.competition ?? "")) === sexe));
  if (!ms.length) return null;
  const count = new Map<string, number>();
  for (const m of ms) count.set(keyOf(m), (count.get(keyOf(m)) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1])[0][0];
}

export function toMatch(m: M) {
  const [h, mi] = String(m.time ?? "").split(":").map(Number);
  const start = Number.isFinite(h) && Number.isFinite(mi) ? h * 60 + mi : null;
  return {
    external_id: String(m.ffbbMatchId), date: String(m.dateISO), start_min: start || null,
    opponent: String(m.opponent ?? "Adversaire"), home: !!m.isHome,
    venue: m.location ? String(m.location).split(",")[0] : null, competition: m.competition ?? null,
    score: m.scoreLocal != null && m.scoreOpponent != null ? { us: Number(m.scoreLocal), them: Number(m.scoreOpponent) } : {},
  };
}

/** Matchs de l'équipe pour sa phase la plus récente, et la compétition correspondante. */
export function selectMatches(all: M[], teamId: string): { matches: ReturnType<typeof toMatch>[]; competition: string | null } {
  const [cat, sexe, team] = teamId.split("|");
  const mine = all.filter((m) => {
    const comp = String(m.competition ?? "");
    return valid(m) && catOf(comp) === cat && sexeOf(comp) === sexe && (!team || m.team === team);
  });
  const best = latest(mine);
  if (!best) return { matches: [], competition: null };
  const matches = mine.filter((m) => phaseOf(String(m.competition ?? "")) === best.phase).map(toMatch)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.start_min ?? 0) - (b.start_min ?? 0));
  return { matches, competition: best.competition };
}
