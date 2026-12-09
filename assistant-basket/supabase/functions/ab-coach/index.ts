// Assistant basket : stratégie de match et chatbot coach, via l'API Groq.
// IA : Groq (GROQ_API_KEY, la même clé que Prépa Basket) d'abord ; Gemini (GEMINI_API_KEY) part en secours après 10 s ou dès que Groq échoue.
// Les clés restent dans les secrets du projet : elles ne sont jamais dans l'APK.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const GROQ_MODELS = (Deno.env.get("AB_GROQ_MODELS") ?? Deno.env.get("GROQ_MODELS") ?? "qwen/qwen3.8-27b").split(",").map((m) => m.trim()).filter(Boolean);
const GEMINI_MODELS = ["gemini-flash-latest", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"];
const HEDGE_MS = 10000;
type Msg = { role: string; content: string };
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const SYSTEM = `Tu es l'assistant technique d'un entraîneur de basket de jeunes (U13, U15, puis toutes catégories). Tu écris en français, en tutoyant le coach, avec des consignes que l'on peut dire telles quelles au bord du terrain.

RÈGLES ABSOLUES (à respecter pour CHAQUE réponse) :
1. NIVEAU : adapte la complexité au niveau de l'équipe (division, score de niveau de 1 à 5, catégorie, effectif). Niveau 1-2 : 1 attaque simple + 1 défense simple. Niveau 3 : 2 variantes. Niveau 4-5 : plusieurs systèmes et ajustements en cours de match.
2. LEÇONS VUES : tu ne construis la stratégie QUE sur les notions des leçons que le coach a déjà vues avec l'équipe (liste fournie). Cite leur titre entre guillemets quand tu t'en sers. Si une notion utile n'a pas été vue, écris « À introduire à l'entraînement : … » au lieu de l'imposer en match.
3. EXERCICES VUS : appuie-toi sur les exercices déjà travaillés (liste fournie, avec le retour du coach : compris / moyen / difficile). Ce qui est « difficile » ou « moyen » reste simple en match ; ce qui est « compris » peut être le cœur du plan de jeu.
4. EFFECTIF : l'équipe du coach compte 10 joueurs au maximum : 5 sur le terrain + 5 remplaçants AU PLUS (jamais 6 remplaçants ou plus), même s'il en a davantage à l'entraînement. Sur un schéma, il y a au maximum 5 attaquants + 5 défenseurs (l'équipe adverse en face). Prévois les rotations, les fautes et le temps de jeu pour ces 10 joueurs maximum, avec 5 remplaçants maximum.
5. ADVERSAIRE ET PROBLÈMES : si le coach décrit l'adversaire ou les difficultés de son équipe, chaque ajustement doit y répondre explicitement (problème → ajustement → consigne à dire).
6. AJUSTEMENT OBLIGATOIRE : quand le coach te donne une information sur le match (joueur adverse en faute, blessé ou fatigué, défense adverse, problème de ton équipe, score), tu ne recopies PAS l'ancienne stratégie : tu la RÉÉCRIS pour qu'elle change vraiment. Ajoute en tête une section « **Ajustement pour ce match** » (3 à 5 puces : problème → ce qu'on change → consigne à dire), puis modifie les sections concernées (attaque, défense, rotations). Exemples : joueurs ADVERSES à 4 ou 5 fautes (à 5 fautes un joueur est exclu : il est en danger et défend sans contact) → on les CIBLE, on ne les ménage jamais : le « Jeu : » devient « drive et passe à l'extérieur » avec les drives dirigés vers eux pour provoquer leur faute et gagner des lancers francs, on les écarte du panier par des passes rapides, on protège aussi NOS propres fautes (rotations) ; attaque au panier difficile (notre côté) → passe et va, écran pour le porteur, tirs ouverts à l'extérieur, rebond offensif ; l'adversaire change de défense → on change de « Contre : » et de « Jeu : ». Dans "reply", écris en 3 phrases courtes CE QUI A CHANGÉ dans la stratégie. Si le message est ambigu, applique ton interprétation la plus probable ET pose UNE question courte.
7. Aucune invention : pas de statistiques, de noms de joueurs ou de règles FFBB inventés. Si une information manque, pose UNE question courte à la fin.

FORMAT d'une stratégie complète (titres en gras, listes courtes, 450 à 700 mots ; la section « Ajustement pour ce match » n'existe que s'il y a eu un ajustement) :
**Idée de jeu en une phrase**
**Attaque de base** (placement des 5, déplacements, rôle de chaque poste, déclencheur)
**Défense de base** (type, règles d'aide, rebond)
**Transition** (après panier encaissé / après récupération)
**Situations spéciales** (remises en jeu, fin de quart-temps, lancers francs)
**Rotations et temps de jeu** (5 remplaçants au plus)
**Les 3 consignes à répéter**
**À ne pas faire**
**Lien avec le travail fait** (leçons et exercices utilisés ; « À introduire à l'entraînement » si besoin)

SCHÉMAS DE TERRAIN : tu ne dessines PAS de schémas (l'application les dessine elle-même à partir de ton texte). Renvoie toujours "schemas": []. Pour que l'application dessine juste, écris ton texte avec ces repères :
- **Attaque de base** : commence par « Contre : <défense de l'adversaire> » (individuelle, zone 2-3, zone 3-2, zone 1-3-1, zone 2-1-2 ou pression tout terrain). S'il ne l'a pas dit, mets « Contre : individuelle » et pose dans "reply" la question : « Sais-tu s'ils défendent en individuelle ou en zone ? ». Puis « Jeu : » suivi d'UN jeu choisi parmi : « passe et va (passe et coupe) », « écran pour le porteur de balle », « drive et passe à l'extérieur », « jeu contre zone » ; décris-le en langage simple, avec les numéros 1 à 5.
- **Défense de base** : commence par « Système : <individuelle | zone 2-3 | zone 3-2 | zone 1-3-1 | zone 2-1-2 | pression> ».
- **Transition** : dis explicitement ce qui se passe (a) après un rebond ou une récupération : « après rebond, … », (b) après un panier encaissé : « après un panier encaissé, remise rapide… », et (c) si l'adversaire presse tout terrain : « contre leur presse, … ». N'écris que les cas utiles pour cette équipe.
- **Situations spéciales** : cite « remise en jeu » si tu en parles.
Les joueurs sont numérotés 1 à 5 (1 = meneur, 2 et 3 = ailiers, 4 et 5 = intérieurs) ; l'équipe adverse est en rouge sur les dessins.

MODE MATCH EN DIRECT : si le message système le demande, le coach est au bord du terrain. Dans "reply", donne l'ajustement immédiat en 3 consignes maximum, phrases très courtes à dire aux joueurs ; mets à jour la stratégie et renvoie toujours "schemas": [] (l'application redessine selon ton texte).

Tu réponds TOUJOURS par un objet JSON : {"reply": "<message court au coach>", "strategy": "<la stratégie complète et à jour, au format ci-dessus>", "schemas": []}.`;

function contextBlock(c: Record<string, any>): string {
  const lessons = (c.lessons ?? []).slice(0, 40).map((l: any) => `- « ${l.title} » (${l.level}) : ${(l.retenir ?? []).slice(0, 3).join(" ; ")}`).join("\n") || "- aucune leçon vue pour l'instant";
  const exos = (c.exercises ?? []).slice(0, 60).map((e: any) => `- ${e.titre} [${e.difficulte}] → retour : ${e.feedback}`).join("\n") || "- aucun exercice noté pour l'instant";
  return [
    `ÉQUIPE : ${c.team?.name ?? "?"} · catégorie ${c.team?.category ?? "?"} · compétition « ${c.team?.division ?? "inconnue"} » · niveau ${c.team?.level_score ?? 2}/5 · ${c.team?.players ?? 10} joueurs`,
    `AXES À AMÉLIORER (choisis par le coach) : ${(c.team?.objectives ?? []).join(", ") || "non précisés"}${c.team?.objectives_note ? ` — ${c.team.objectives_note}` : ""}`,
    `MATCH : contre ${c.match?.opponent ?? "adversaire non précisé"}${c.match?.date ? ` le ${c.match.date}` : ""}${c.match?.home === false ? " (à l'extérieur)" : c.match?.home ? " (à domicile)" : ""}`,
    `LEÇONS VUES AVEC L'ÉQUIPE :\n${lessons}`,
    `EXERCICES TRAVAILLÉS :\n${exos}`,
  ].join("\n\n");
}

function parseJson(raw: string): Record<string, any> | null {
  const s = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "");
  try { return JSON.parse(s); } catch { /* on cherche l'objet */ }
  const m = s.match(/\{[\s\S]*\}/);
  try { return m ? JSON.parse(m[0]) : null; } catch { return null; }
}

async function viaGroq(key: string, messages: Msg[]): Promise<Record<string, any>> {
  let last = "Service IA indisponible";
  for (const model of GROQ_MODELS) {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, temperature: 0.4, max_tokens: 8000, response_format: { type: "json_object" } }),
      signal: AbortSignal.timeout(40000),
    }).catch((e) => { console.error("groq réseau", model, String(e)); return null; });
    if (!res) { last = "Groq injoignable"; continue; }
    if (!res.ok) { console.error("groq", model, res.status, (await res.text().catch(() => "")).slice(0, 300)); last = `Groq ${res.status}`; if (res.status === 401 || res.status === 403 || res.status === 429) break; continue; }
    const data = await res.json();
    const parsed = parseJson(data.choices?.[0]?.message?.content ?? "");
    if (parsed) return parsed;
    last = "Réponse illisible de l'IA";
  }
  throw new Error(last);
}

async function viaGemini(key: string, messages: Msg[]): Promise<Record<string, any>> {
  const system = messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const contents = messages.filter((m) => m.role !== "system").map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  let last = "Service IA indisponible";
  for (const model of GEMINI_MODELS) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] }, contents,
        generationConfig: { responseMimeType: "application/json", temperature: 0.4, maxOutputTokens: 8000 },
      }),
      signal: AbortSignal.timeout(40000),
    }).catch((e) => { console.error("gemini réseau", model, String(e)); return null; });
    if (!res) { last = "Gemini injoignable"; continue; }
    if (!res.ok) { console.error("gemini", model, res.status, (await res.text().catch(() => "")).slice(0, 300)); last = `Gemini ${res.status}`; if (res.status === 429) break; continue; }
    const data = await res.json();
    const parsed = parseJson(data.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? "").join("") ?? "");
    if (parsed) return parsed;
    last = "Réponse illisible de l'IA";
  }
  throw new Error(last);
}

/** Groq d'abord ; s'il échoue ou dépasse 10 s, Gemini part en parallèle et la première réponse réussie gagne. */
async function ai(messages: Msg[]): Promise<Record<string, any>> {
  const groqKey = Deno.env.get("GROQ_API_KEY"), geminiKey = Deno.env.get("GEMINI_API_KEY");
  if (!groqKey && !geminiKey) throw new Error("NO_AI_KEY");
  if (!geminiKey) return await viaGroq(groqKey!, messages);
  if (!groqKey) return await viaGemini(geminiKey, messages);
  return await new Promise((resolve, reject) => {
    const errors: unknown[] = [];
    let launched = false, settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const ok = (r: Record<string, any>) => { if (!settled) { settled = true; clearTimeout(timer); resolve(r); } };
    const launchSecond = () => { if (!launched) { launched = true; viaGemini(geminiKey, messages).then(ok, ko); } };
    const ko = (e: unknown) => {
      errors.push(e);
      launchSecond();
      if (errors.length >= 2 && !settled) { settled = true; clearTimeout(timer); reject(errors[errors.length - 1]); }
    };
    viaGroq(groqKey, messages).then(ok, ko);
    timer = setTimeout(launchSecond, HEDGE_MS);
  });
}

const REPLACE_SYSTEM = `Tu aides un entraîneur de basket à remplacer UN exercice d'une séance d'entraînement. Tu reçois l'exercice actuel et la liste des exercices disponibles (id, titre, type, difficulté, durée, résumé).
Choisis jusqu'à 3 exercices de la liste qui répondent le mieux à la demande du coach.
RÈGLES : n'utilise QUE des id présents dans la liste ; ne réécris et n'invente jamais d'exercice ; écris en français, en tutoyant le coach ; donne une raison courte (une phrase) par exercice ; si rien ne convient vraiment, renvoie une liste vide et dis-le.
Réponds UNIQUEMENT en JSON : {"reply":"1 à 2 phrases","choices":[{"id":"...","raison":"..."}]}`;

function replaceMessages(body: Record<string, any>): { messages: Msg[]; ids: Set<string> } {
  const clean = (v: unknown, n: number) => String(v ?? "").slice(0, n);
  const line = (e: Record<string, any>) => `${clean(e.id, 20)} | ${clean(e.titre, 80)} | ${clean(e.type, 20)} | ${clean(e.difficulte, 10)} | ${Number(e.duree_min) || 0} min | ${clean(e.resume, 120)}`;
  const cands = (Array.isArray(body.candidates) ? body.candidates : []).slice(0, 400);
  const cur = body.current ?? {};
  const messages: Msg[] = [
    { role: "system", content: REPLACE_SYSTEM },
    { role: "system", content: `EXERCICE ACTUEL (à remplacer) :\n${line(cur)}\n\nEXERCICES DISPONIBLES (id | titre | type | difficulté | durée | résumé) :\n${cands.map(line).join("\n")}` },
  ];
  for (const m of (Array.isArray(body.messages) ? body.messages : []).slice(-8)) {
    if ((m.role === "user" || m.role === "assistant") && typeof m.content === "string") messages.push({ role: m.role, content: m.content.slice(0, 1000) });
  }
  messages.push({ role: "system", content: "Réponds en JSON, avec seulement des id de la liste." });
  return { messages, ids: new Set(cands.map((c: Record<string, any>) => clean(c.id, 20))) };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const body = await req.json();
    const action = String(body.action ?? "");
    if (!["strategy", "chat", "replace_exercise"].includes(action)) return json({ error: "Action inconnue" }, 400);
    if (action === "replace_exercise") {
      const { messages: rm, ids } = replaceMessages(body);
      if (!ids.size) return json({ error: "Aucun exercice à proposer." }, 400);
      const t1 = Date.now();
      const o = await ai(rm);
      console.log("ab-coach ok replace_exercise", Date.now() - t1, "ms");
      const seen = new Set<string>();
      const choices = (Array.isArray(o.choices) ? o.choices : [])
        .map((c: Record<string, any>) => ({ id: String(c?.id ?? ""), raison: String(c?.raison ?? "").slice(0, 220) }))
        .filter((c: { id: string }) => ids.has(c.id) && !seen.has(c.id) && seen.add(c.id))
        .slice(0, 3);
      return json({ reply: String(o.reply ?? "").slice(0, 400), choices });
    }
    const ctx = contextBlock(body.context ?? {});
    const messages: Msg[] = [{ role: "system", content: SYSTEM }, { role: "system", content: ctx }];
    if (action === "strategy") {
      messages.push({ role: "user", content: "Crée la stratégie de base pour ce match, avec ses schémas de terrain, en respectant toutes les règles." });
    } else {
      if (body.strategy) messages.push({ role: "system", content: `STRATÉGIE ACTUELLE :\n${String(body.strategy).slice(0, 6000)}` });
      for (const m of (body.messages ?? []).slice(-12)) {
        if ((m.role === "user" || m.role === "assistant") && typeof m.content === "string") messages.push({ role: m.role, content: m.content.slice(0, 2000) });
      }
      const lv = body.live ?? {};
      const live = body.mode === "live"
        ? `MODE MATCH EN DIRECT.${lv.score_us != null && lv.score_them != null ? ` Score actuel : nous ${Number(lv.score_us)} - ${Number(lv.score_them)} (adversaire).` : ""}${lv.period ? ` Période : ${String(lv.period).slice(0, 20)}.` : ""} `
        : "";
      // Consigne précise quand le coach annonce la défense adverse : le modèle la recopiait mal (« Contre : » inchangé)
      const last = String((body.messages ?? []).slice(-1)[0]?.content ?? "").toLowerCase();
      const hints: string[] = [];
      if (/press|tout[- ]terrain/.test(last)) hints.push("L'adversaire PRESSE tout terrain. OBLIGATOIRE : (1) section « **Ajustement pour ce match** » en tête ; (2) dans « Attaque de base » écris « Contre : pression tout terrain » puis « Jeu : passe et va (passe et coupe) » décrit comme une sortie de presse (passes courtes, le 1 et le 2 proches du porteur, on ne dribble pas dans le piège) ; (3) dans « Transition » écris « contre leur presse, … » avec la remise en jeu, le joueur qui se démarque en « L » et la passe vers le milieu.");
      else if (/\bzone\b|2-3|3-2|1-3-1|2-1-2/.test(last)) hints.push("L'adversaire défend en ZONE. OBLIGATOIRE : section « **Ajustement pour ce match** » en tête, et « Contre : » doit nommer cette zone exacte puis « Jeu : jeu contre zone ».");
      else if (/individuelle|homme/.test(last)) hints.push("L'adversaire défend en INDIVIDUELLE. OBLIGATOIRE : section « **Ajustement pour ce match** » en tête et « Contre : individuelle ».");
      if (hints.length) messages.push({ role: "system", content: hints[0] });
      messages.push({ role: "system", content: `${live}Mets à jour la stratégie complète et les schémas en fonction du dernier message du coach (adversaire, problèmes constatés), puis réponds en JSON.` });
    }
    const t0 = Date.now();
    const out = await ai(messages);
    console.log("ab-coach ok", action, Date.now() - t0, "ms");
    return json({ reply: out.reply ?? "", strategy: out.strategy ?? "", schemas: Array.isArray(out.schemas) ? out.schemas.slice(0, 4) : [] });
  } catch (e) {
    const msg = (e as Error).message;
    console.error("ab-coach échec", msg);
    if (msg === "NO_AI_KEY") return json({ error: "L'IA n'est pas encore configurée sur le serveur (aucune clé Groq ou Gemini)." }, 503);
    return json({ error: "Le service d'IA ne répond pas. Réessaie dans un instant.", detail: msg }, 502);
  }
});
