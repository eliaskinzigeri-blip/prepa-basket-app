// Connecteur FFBB de l'Assistant basket : recherche de club, équipes (une par catégorie), matchs de la phase la plus récente.
// API publique tierce ffbb-data-client (ffbb-api.desimone.fr). Indépendant de la fonction « ffbb » de Prépa Basket.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { buildTeams, keyFromLabel, selectMatches, type M } from "./logic.ts";

const API = "https://ffbb-api.desimone.fr/api/v1";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

async function get(path: string, timeoutMs = 25000): Promise<any> {
  const res = await fetch(API + path, { signal: AbortSignal.timeout(timeoutMs) });
  if (!res.ok) throw new Error(`FFBB ${res.status}`);
  return res.json();
}
const clubMatches = async (clubId: string): Promise<M[]> => {
  const d = await get(`/club/${encodeURIComponent(clubId)}/matches?limit=500`, 30000);
  return Array.isArray(d.matches) ? d.matches : [];
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json();
    if (body.action === "clubs") {
      const q = String(body.q ?? "").trim();
      if (q.length < 2) return json({ clubs: [] });
      const res: M[] = await get(`/search?query=${encodeURIComponent(q)}`, 12000);
      const hits = res.find((r) => r.index_uid === "ffbbserver_organismes")?.hits ?? [];
      return json({ clubs: hits.slice(0, 15).map((o: M) => ({ id: String(o.id), name: o.nom, city: o.cartographie?.ville ?? o.commune?.libelle ?? "" })) });
    }
    if (body.action === "teams") {
      const clubId = String(body.clubId);
      const [all, eng] = await Promise.all([clubMatches(clubId), get(`/club/${encodeURIComponent(clubId)}/teams`, 12000).then((t) => (t.teams ?? []) as M[]).catch(() => [] as M[])]);
      return json({ teams: buildTeams(all, eng) });
    }
    if (body.action === "preview") {
      const all = await clubMatches(String(body.clubId));
      let id = String(body.teamId ?? "");
      if (!id.includes("|")) id = keyFromLabel(all, String(body.teamLabel ?? "")) ?? "";
      if (!id) return json({ matches: [], competition: null, teamId: null });
      return json({ ...selectMatches(all, id), teamId: id });
    }
    return json({ error: "Action inconnue" }, 400);
  } catch (e) {
    return json({ error: "Le service FFBB ne répond pas. Réessaie plus tard ou ajoute ton match à la main.", detail: String(e) }, 502);
  }
});
